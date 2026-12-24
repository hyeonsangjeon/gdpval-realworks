"""Find text of the answer key in files, without ever printing any of it.

The answer key is two things: the checklists a task is graded by, and the lines
our judge quoted from the official answers. :func:`collect` takes short pieces
of both for the tasks of one run ("needles"), and :class:`Finder` looks for all
of them at once. :func:`search_file` opens the containers a copy could hide in:
zip (which every Office file is), gzip, bzip2, xz, a Parquet table and a loose
git object, and a container inside one of those. One that it cannot open is
noted, so the caller can stop on it.

What leaves this module is numbers and file names. A needle is never printed,
logged or put into an exception.
"""

from __future__ import annotations

import bz2
import gzip
import io
import json
import lzma
import re
import zipfile
import zlib
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, BinaryIO, Iterable, Iterator, Mapping, Sequence

#: A needle is this long, or as long as its sentence when that is a little shorter.
NEEDLE_LENGTH = 48
SHORTEST_NEEDLE = 36
#: Wording that this many tasks share says nothing about any of them: "a Word
#: document is provided", or a fixed sentence our own grader writes.
GENERIC_FROM_TASKS = 3
CHECKLIST = "checklist"
QUOTE = "quote"

#: Characters that JSON, YAML, CSV, XML and SQLite all store as they are, so a
#: needle is found whatever the file around it is.
_PLAIN = re.compile(r"[A-Za-z0-9 ,.;:()%$+=\-]+")
_WORD = re.compile(r"[A-Za-z]{3}")
_CHUNK = 8 << 20
_LOOSE_OBJECT = re.compile(r"/[0-9a-f]{2}/[0-9a-f]{38}\Z")
#: What a container holds is searched as a stream; only a container inside it
#: has to be held whole.
_NESTED_LIMIT = 512 << 20

GIT_PACK = "git_pack"
UNSUPPORTED = "unsupported_compression"
BROKEN = "unreadable_container"
#: A container inside containers, further down or larger than is opened here.
TOO_DEEP = "container_too_deep"


@dataclass
class Needle:
    text: str
    kind: str
    tasks: set[str] = field(default_factory=set)


def pieces_of(text: Any) -> list[str]:
    """At most two needles from one sentence of the key: its longest plain run, from both ends."""
    if not isinstance(text, str):
        return []
    runs = [run.strip() for run in _PLAIN.findall(text)]
    longest = max(runs, key=len, default="")
    if len(longest) < SHORTEST_NEEDLE:
        return []
    found = dict.fromkeys((longest[:NEEDLE_LENGTH], longest[-NEEDLE_LENGTH:]))
    # A row of dots, dashes or counted numbers is long and means nothing, and stands in many files.
    return [piece for piece in found if len(set(piece)) >= 10 and _WORD.search(piece)]


def checklist_sentences(row: Mapping[str, Any]) -> Iterator[str]:
    """Every checklist item of one row of the dataset's table, from either column."""
    try:
        items = json.loads(row.get("rubric_json") or "[]")
    except (TypeError, ValueError):
        items = []
    for item in items if isinstance(items, list) else ():
        if isinstance(item, dict):
            yield str(item.get("criterion") or "")
    for line in str(row.get("rubric_pretty") or "").splitlines():
        yield re.sub(r"\A\s*\[[^\]]*\]\s*", "", line)


def official_quotes(grades: Path) -> Iterator[tuple[str, str]]:
    """``(task_id, sentence)`` for what the judge wrote down about the official answers."""
    if not grades.is_dir():
        return
    for path in sorted(grades.rglob("*.json")):
        if "gold_baseline" not in path.relative_to(grades).as_posix():
            continue
        try:
            document = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        tasks = document.get("tasks") if isinstance(document, dict) else None
        for task in tasks if isinstance(tasks, list) else ():
            for item in task.get("items") or ():
                yield str(task.get("task_id")), str(item.get("evidence") or "")


def collect(
    rows: Iterable[Mapping[str, Any]], quotes: Iterable[tuple[str, str]], task_ids: Iterable[str]
) -> tuple[list[Needle], dict[str, int]]:
    """The needles of ``task_ids``, and how many were left out as common wording.

    Every task of the table is read, not only the run's, because a sentence is
    common wording when many tasks share it.
    """
    wanted = set(task_ids)
    needles: dict[str, Needle] = {}

    def add(task_id: str, sentence: str, kind: str) -> None:
        for piece in pieces_of(sentence):
            needles.setdefault(piece, Needle(piece, kind)).tasks.add(task_id)

    for row in rows:
        for sentence in checklist_sentences(row):
            add(str(row.get("task_id")), sentence, CHECKLIST)
    for task_id, sentence in quotes:
        add(task_id, sentence, QUOTE)
    ours = [needle for needle in needles.values() if needle.tasks & wanted]
    kept = [needle for needle in ours if len(needle.tasks) < GENERIC_FROM_TASKS]
    return kept, {"left_out_as_common": len(ours) - len(kept)}


class Finder:
    """Looks for many fixed strings in one pass.

    Each needle is filed under its rarest eight bytes. A block of data is read
    as eight-byte numbers at all eight offsets; numpy says where one of the
    filed numbers stands, and only there the whole needle is compared.
    """

    _BITS = 22
    _MULTIPLIER = 0x9E3779B97F4A7C15

    def __init__(self, needles: Sequence[bytes]) -> None:
        import numpy as np

        self._np = np
        self.needles = tuple(needles)
        if any(len(needle) < 8 for needle in self.needles):
            raise ValueError("a needle is too short")
        self.longest = max((len(needle) for needle in self.needles), default=8)
        common: Counter[bytes] = Counter()
        for needle in self.needles:
            common.update(needle[at:at + 8] for at in range(len(needle) - 7))
        self._filed: dict[int, list[tuple[int, int]]] = {}
        for index, needle in enumerate(self.needles):
            at = min(range(len(needle) - 7), key=lambda place: common[needle[place:place + 8]])
            key = int.from_bytes(needle[at:at + 8], "little")
            self._filed.setdefault(key, []).append((index, at))
        self._keys = np.array(sorted(self._filed), dtype=np.uint64)
        self._maybe = np.zeros(1 << self._BITS, dtype=bool)
        if len(self._keys):
            self._maybe[self._slot(self._keys)] = True

    def _slot(self, numbers: Any) -> Any:
        np = self._np
        with np.errstate(over="ignore"):
            return (numbers * np.uint64(self._MULTIPLIER)) >> np.uint64(64 - self._BITS)

    def find(self, data: bytes) -> set[int]:
        """The index of every needle that stands in ``data``."""
        np = self._np
        found: set[int] = set()
        if not len(self._keys):
            return found
        for offset in range(8):
            count = (len(data) - offset) // 8
            if count <= 0:
                break
            numbers = np.frombuffer(data, dtype="<u8", count=count, offset=offset)
            places = np.flatnonzero(self._maybe[self._slot(numbers)])
            if not len(places):
                continue
            values = numbers[places]
            nearest = np.minimum(np.searchsorted(self._keys, values), len(self._keys) - 1)
            for place in places[self._keys[nearest] == values].tolist():
                start = place * 8 + offset
                for index, at in self._filed[int(numbers[place])]:
                    needle = self.needles[index]
                    if index not in found and start >= at and data[start - at:start - at + len(needle)] == needle:
                        found.add(index)
        return found


@dataclass
class FileResult:
    found: set[int] = field(default_factory=set)
    searched_bytes: int = 0
    notes: Counter[str] = field(default_factory=Counter)

    def add(self, other: "FileResult") -> None:
        self.found |= other.found
        self.searched_bytes += other.searched_bytes
        self.notes.update(other.notes)


def _search_stream(finder: Finder, stream: BinaryIO, result: FileResult) -> None:
    tail = b""
    while True:
        block = stream.read(_CHUNK)
        if not block:
            return
        result.searched_bytes += len(block)
        data = tail + block
        result.found |= finder.find(data)
        tail = data[-(finder.longest - 1):]


def _search_table(finder: Finder, stream: BinaryIO, result: FileResult) -> None:
    import pyarrow.parquet as parquet

    for batch in parquet.ParquetFile(stream).iter_batches(batch_size=64):
        text = json.dumps(batch.to_pylist(), ensure_ascii=False, default=str)
        _search_stream(finder, io.BytesIO(text.encode("utf-8", "replace")), result)


def _search_zip(finder: Finder, stream: BinaryIO, result: FileResult, depth: int) -> None:
    with zipfile.ZipFile(stream) as archive:
        for member in archive.infolist():
            if member.is_dir():
                continue
            if member.flag_bits & 1:
                result.notes[UNSUPPORTED] += 1
                continue
            with archive.open(member) as source:
                _search_member(finder, source, result, depth)


def _search_member(finder: Finder, source: BinaryIO, result: FileResult, depth: int) -> None:
    """What a container holds: opened once more when it is a container itself, else read as a stream."""
    head = source.read(8)
    rest = io.BufferedReader(_Joined(head, source))
    nested = _container(head) is not None
    held = rest.read(_NESTED_LIMIT + 1) if nested and depth else b""
    if held and len(held) <= _NESTED_LIMIT:
        _search_contents(finder, io.BytesIO(held), result, name="", depth=depth - 1)
        return
    if nested:
        result.notes[TOO_DEEP] += 1
    _search_stream(finder, io.BufferedReader(_Joined(held, rest)), result)


class _Joined(io.RawIOBase):
    """The bytes already read, then the rest of the stream they came from."""

    def __init__(self, head: bytes, rest: BinaryIO) -> None:
        self._head, self._rest = head, rest

    def readable(self) -> bool:
        return True

    def readinto(self, target: Any) -> int:
        block, self._head = self._head[:len(target)], self._head[len(target):]
        if not block:
            block = self._rest.read(len(target))
        target[:len(block)] = block
        return len(block)


def _container(head: bytes) -> str | None:
    for magic, kind in (
        (b"PK\x03\x04", "zip"), (b"\x1f\x8b", "gzip"), (b"BZh", "bzip2"), (b"\xfd7zXZ\x00", "xz"),
        (b"PAR1", "parquet"), (b"\x28\xb5\x2f\xfd", UNSUPPORTED), (b"7z\xbc\xaf\x27\x1c", UNSUPPORTED),
        (b"Rar!", UNSUPPORTED), (b"PACK\x00\x00\x00", GIT_PACK),
    ):
        if head.startswith(magic):
            return kind
    return None


def _search_contents(finder: Finder, stream: BinaryIO, result: FileResult, *, name: str, depth: int) -> None:
    """The file's own bytes first, then what a container holds."""
    head = stream.read(8)
    stream.seek(0)
    _search_stream(finder, stream, result)
    kind = _container(head)
    loose = kind is None and head[:1] == b"\x78" and _LOOSE_OBJECT.search(name)
    if kind is None and not loose:
        return
    stream.seek(0)
    try:
        if kind in {UNSUPPORTED, GIT_PACK}:
            result.notes[kind] += 1
        elif kind == "zip":
            _search_zip(finder, stream, result, depth)
        elif kind == "parquet":
            _search_table(finder, stream, result)
        elif loose:
            _search_stream(finder, io.BytesIO(zlib.decompress(stream.read())), result)
        else:
            opener = {"gzip": gzip.open, "bzip2": bz2.open, "xz": lzma.open}[kind]
            with opener(stream, "rb") as unpacked:
                _search_member(finder, unpacked, result, depth)
    except Exception:  # noqa: BLE001 - a damaged file is counted; its text must not reach a message
        result.notes[BROKEN] += 1


def search_file(finder: Finder, path: str | Path) -> FileResult:
    """Search one file and whatever it contains. Raises ``OSError`` when it cannot be opened."""
    result = FileResult()
    with open(path, "rb") as stream:
        _search_contents(finder, stream, result, name=str(path), depth=2)
    return result
