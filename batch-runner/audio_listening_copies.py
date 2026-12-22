"""Small copies of a task's audio files that gpt-audio-1.5 can be sent whole.

Why (exp054, 2026-12-22): three of the seven files the audio sample sent were refused. All
three are cut off at exactly 33,554,432 bytes in openai/gdpval itself: the WAV header
promises 137 or 204 seconds and 116.5 are there. Three more are over the analyzer's 50 MB
limit and were never sent (docs/astra-preregistration-amendment-11.md).

ffmpeg decodes whatever sound a file really holds and writes a stereo MP3. Nothing is
invented: a cut-off file gives a cut-off copy, and its row says so. The copies are for
listening only. The task's own files in the solver's working directory are never touched.

This module stays outside ``core/``, whose files the grader's source seal hashes.
"""

from __future__ import annotations

from array import array
import hashlib
import math
from pathlib import Path
import struct
import subprocess
from typing import Sequence

BITRATE = "192k"
SAMPLE_RATE = "48000"
FFMPEG_SECONDS = 300


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as stream:
        while part := stream.read(1024 * 1024):
            digest.update(part)
    return digest.hexdigest()


def wav_header(path: Path) -> dict | None:
    """The sizes a RIFF/WAVE header promises against what the file holds; None for another format."""
    size = path.stat().st_size
    with open(path, "rb") as stream:
        head = stream.read(12)
        if len(head) < 12 or head[:4] != b"RIFF" or head[8:] != b"WAVE":
            return None
        rate = None
        while len(chunk := stream.read(8)) == 8:
            name, length = chunk[:4], struct.unpack("<I", chunk[4:])[0]
            start = stream.tell()
            if name == b"fmt ":
                rate = struct.unpack("<HHIIHH", stream.read(16))[3]
            elif name == b"data":
                held = min(length, size - start)
                return {"data_offset": start, "promised_bytes": length, "held_bytes": held,
                        "promised_seconds": round(length / rate, 1) if rate else None,
                        "held_seconds": round(held / rate, 1) if rate else None, "cut_off": held < length}
            stream.seek(start + length + (length & 1))
    return None


def with_true_header(path: Path, out: Path) -> Path:
    """The same samples with the header's two sizes set to what the file holds. Not a listening copy: a test input."""
    header = wav_header(path)
    if header is None:
        raise ValueError("not a WAV file with a data chunk")
    data = bytearray(path.read_bytes()[:header["data_offset"] + header["held_bytes"]])
    data[4:8] = struct.pack("<I", len(data) - 8)
    data[header["data_offset"] - 4:header["data_offset"]] = struct.pack("<I", header["held_bytes"])
    out.write_bytes(data)
    return out


def decoded(path: Path, run=subprocess.run) -> dict:
    """How long the sound in ``path`` really is, and how loud each 10 seconds are, by decoding all of it."""
    done = run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path), "-map", "0:a:0", "-ac", "1", "-ar", "8000",
                "-f", "s16le", "-"], capture_output=True, timeout=FFMPEG_SECONDS)
    if done.returncode != 0:
        raise ValueError(f"ffmpeg could not decode {path.name}")
    samples = array("h", done.stdout[:len(done.stdout) // 2 * 2])
    levels = []
    for start in range(0, len(samples), 80_000):
        part = samples[start:start + 80_000]
        power = sum(value * value for value in part) / len(part) / 32768 ** 2
        levels.append(round(10 * math.log10(power), 1) if power else None)
    return {"seconds": round(len(samples) / 8000, 1), "dbfs_per_10_seconds": levels}


def listening_copies(paths: Sequence[str | Path], out_dir: Path, run=subprocess.run) -> list[dict]:
    """One stereo MP3 per audio file, in the given order, with what each source and copy holds.

    A copy keeps its source's stem, so the file name still names the track. Two sources with one stem are
    refused rather than written over each other. A copy whose sound is not as long as its source's is refused.
    """
    out_dir.mkdir(parents=True, exist_ok=True)
    rows = []
    for source in map(Path, paths):
        copy = out_dir / (source.stem + ".mp3")
        if copy.exists():
            raise ValueError(f"two audio files share the name {copy.name}")
        _encode(["-i", str(source)], copy, run)
        sound, heard = decoded(source, run), decoded(copy, run)["seconds"]
        if abs(sound["seconds"] - heard) > 0.5:
            raise ValueError(f"{source.name}: {sound['seconds']} s in the file, {heard} s in the copy")
        rows.append({"file": source.name, "source_bytes": source.stat().st_size, "source_sha256": sha256(source),
                     "wav_header": wav_header(source), **sound, "copy": copy.name, "path": str(copy),
                     "copy_bytes": copy.stat().st_size, "copy_sha256": sha256(copy)})
    return rows


def loudest_excerpt(row: dict, out: Path, seconds: int = 30, run=subprocess.run) -> dict:
    """The loudest ``seconds`` (whole tens) of a copy made by :func:`listening_copies`, as another small MP3."""
    levels = [level if level is not None else -120.0 for level in row["dbfs_per_10_seconds"]]
    width = seconds // 10
    starts = range(max(1, len(levels) - width))  # The last window may be shorter than 10 seconds: left out.
    start = 10 * max(starts, key=lambda i: sum(10 ** (level / 10) for level in levels[i:i + width]))
    _encode(["-ss", str(start), "-t", str(seconds), "-i", row["path"]], out, run)
    return {"file": row["file"], "excerpt_from": start, **decoded(out, run), "path": str(out),
            "copy_bytes": out.stat().st_size, "copy_sha256": sha256(out)}


def silent_clip(out: Path, seconds: int = 10, run=subprocess.run) -> dict:
    """Digital silence in the same format, for a control that has a clip but nothing to hear."""
    _encode(["-f", "lavfi", "-t", str(seconds), "-i", f"anullsrc=r={SAMPLE_RATE}:cl=stereo"], out, run)
    return {"file": "silence", **decoded(out, run), "path": str(out), "copy_bytes": out.stat().st_size,
            "copy_sha256": sha256(out)}


def _encode(source: list[str], out: Path, run) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    done = run(["ffmpeg", "-nostdin", "-v", "error", *source, "-map", "0:a:0", "-vn", "-map_metadata", "-1", "-ac", "2",
                "-ar", SAMPLE_RATE, "-codec:a", "libmp3lame", "-b:a", BITRATE, str(out)],
               capture_output=True, timeout=FFMPEG_SECONDS)
    if done.returncode != 0 or not out.is_file():
        raise ValueError(f"ffmpeg could not write {out.name}")
