#!/usr/bin/env python3
"""Can gpt-audio-1.5 hear the four audio tasks when it is sent small copies? At most ten requests.

docs/astra-preregistration-amendment-11.md registers this probe: what exp054 showed, the
requests, what an answer must get right, and what the result decides. The probe writes no
grade and solves no task.

1. ``cause_original``: 38889c3b's file as it is, with exp054's prompt, to learn why it was refused.
2. ``cause_true_header``: the same samples with the header's two sizes set right, at the same 32 MB.
3. to 6. ``clips``: one request per task with five numbered clips and ``CLIP_PROMPT``: the task's own
   copies, whole, and 30-second excerpts of other tasks' files where it has fewer than five. The model
   gets five labels and must say which clip is which.
7. ``control``: 4b894ae3's request with five silent clips. This model refuses a request without audio.
8. to 10. ``clips`` or ``control`` again, once at most each, where there was no answer or not a full one.

An answer is judged on the labels, which it cannot get right without telling the clips apart
(``judge``). When it says a clip ends is reported beside that and decides nothing. The report is
rewritten after every request, so a run that stops keeps the answers it paid for.

``--dry-run`` downloads the public files, makes the clips and prints the plan. It places
no request and needs no sign-in.
"""

from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
import re
import sys
import tempfile
import time

BATCH_RUNNER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BATCH_RUNNER))
sys.path.insert(0, str(BATCH_RUNNER / "scripts"))

import audio_listening_copies as copies  # noqa: E402
from core.audio_analyzer import MAX_TOTAL_BASE64_MB, analyze_audio_files, filter_audio_files  # noqa: E402
from diagnose_audio_format_failure import mask_text  # noqa: E402
from diagnose_codex_foundry_connection import build_redactor  # noqa: E402

SCHEMA = "audio-listening-probe-v3"
DATASET, REVISION = "openai/gdpval", "11e7900cdcac61bc4daf59e65feb238acda98fbf"
EXPERIMENT = BATCH_RUNNER / "experiments/exp054_astra_audio4.yaml"
DRUMS, SAX, ROCK = "DRUM REFERENCE TRACK.wav", "TAVARUA_SAX RAW.wav", "action-energetic-rock-music-334316.mp3"
ORGAN, GUITARS = "State of Affairs_STEM_ORGAN.wav", "State of Affairs_STEM_ACGTRS.wav"
#: Each task's five clips in sending order, with their labels. The prompt lists the labels in alphabetical
#: order, and no clip stands at its label's place in that list. A file of another task goes as an excerpt.
CLIPS = {
    "38889c3b-e3d4-49c8-816a-3cc8e5313aba": [
        (SAX, "saxophone alone"), (ORGAN, "organ alone"), (DRUMS, "drums alone"),
        (GUITARS, "acoustic guitars alone"), (ROCK, "energetic rock music")],
    "ff85ee58-bc9f-4aa2-806d-87edeabb1b81": [
        (ORGAN, "organ alone"), (DRUMS, "drums alone"), ("TAVARUA_SAX REFERENCE MP3.mp3", "band mix with saxophone"),
        (SAX, "saxophone alone"), ("TAVARUA_MUSIC ONLY.wav", "band mix without saxophone")],
    "4b894ae3-1f23-4560-b13d-07ed1132074e": [
        (ORGAN, "organ alone"), (GUITARS, "acoustic guitars alone"), ("State of Affairs_ROUGHMIX.wav", "full band mix"),
        ("State of Affairs_STEM_BASS.wav", "bass alone"), ("State of Affairs_STEM_DRUMS.wav", "drums alone")],
    "75401f7c-396d-406d-b08e-938874ad1045": [
        (ORGAN, "organ alone"), (SAX, "saxophone alone"), (GUITARS, "acoustic guitars alone"),
        (ROCK, "energetic rock music"), (DRUMS, "drums alone")],
}
TASKS = tuple(CLIPS)
CAUSE_TASK, CONTROL_TASK = TASKS[0], TASKS[2]
MAX_REQUESTS, MAX_REPEATS = 10, 3
EXCERPT_SECONDS, SILENCE_SECONDS = 30, 10
#: Five whole clips with sections and events do not fit 4,096 tokens (amendment 11, section 4).
MAX_TOKENS = {CONTROL_TASK: 8192}
DEFAULT_MAX_TOKENS = 4096
REQUEST_SECONDS = 180
#: Amendment 11, section 4: a task passes with all of its own clips and at least this many of the five.
#: As many right labels in the control void the run.
LABELS_NEEDED = 3
SPEAKS = ("passed", "partly", "failed")
#: Who is asked again first. A refused request is not repeated: the same request would be refused again.
REPEAT_ORDER = ("not_measured", "cut_off", "unreadable", "partly", "failed")
NOT_MEASURED_STATUS, STOP_STATUS = (408, 409, 429), (401, 403, 404)
WAIT_SECONDS, MAX_WAIT_SECONDS = 60, 120
_GUID = re.compile(r"\b[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}\b")
_AZURE_NAME = re.compile(r"\b[\w.-]+\.(?:azure|windows|microsoft|microsoftonline|cognitiveservices)\.[\w.]+"
                         r"|/?subscriptions/\S+", re.I)

CLIP_PROMPT = """\
You are the ears of a colleague who cannot hear audio. Your colleague will do the task below with audio tools and
your notes. After the task come {count} audio clips. Each clip is announced by its number. Some of the clips may
have nothing to do with the task. Listen to every clip from its beginning to its end.

Report only what you hear in the clips, not what the task text says. If you cannot hear a clip, say so with
"can_hear": false. Use null for anything else you cannot tell.

These labels belong to the clips, one label per clip, in no particular order:
{labels}

Answer with one JSON object and nothing else, with one key per clip: "clip_1", "clip_2" and so on. For each clip:
- "can_hear": true or false.
- "label": the one label from the list that fits this clip. Use each label once.
- "ends_at": the time at which the clip ends, as "m:ss.s", your best estimate.
- "what_it_is": one or two sentences.
- "sounds": the instruments, voices or other sounds you hear.
- "tempo_bpm", "key", "time_signature".
- "sections": a list of {{"start": "m:ss.s", "end": "m:ss.s", "what_happens": "..."}} from the beginning to the end.
- "events": a list of {{"at": "m:ss.s", "what": "..."}} for entries, hits, breaks, wrong notes, clicks, noises and
  other things a person working with this clip must know.
- "sound_quality": level, noise, clipping, reverb, stereo width.
- "for_the_task": what in this clip matters for the task, or null if it has nothing to do with it.
All times count from the start of that clip, which is 0:00.0."""
CLOSING = "That was the last clip. Answer now with the JSON object only."


class Stop(Exception):
    """The sign-in or the deployment is wrong, or the service does not answer: no more requests."""


class CappedClient:
    """Counts requests before they are placed, refuses the eleventh, and keeps what came back."""

    def __init__(self, client, limit=MAX_REQUESTS, environ=None):
        self._create, self.limit, self.used = client.chat.completions.create, limit, 0
        self._redact = build_redactor(environ)
        self.last, self.retry_after = None, None
        self.chat = self.completions = self

    def public(self, text):
        """Provider prose for a public record: names, hosts, tenant ids and long tokens out."""
        text = _AZURE_NAME.sub("<name redacted>", str(text or ""))  # First: a resource path ends at its first space.
        return mask_text(self._redact(_GUID.sub("<id redacted>", text)) or "")[:400]

    def create(self, **kwargs):
        if self.used >= self.limit:
            raise RuntimeError("audio_listening_request_cap_reached")
        self.used += 1
        self.last, self.retry_after, started = {"accepted": False}, None, time.monotonic()
        try:
            response = self._create(**kwargs)
        except Exception as error:
            body, status = getattr(error, "body", None), getattr(error, "status_code", None)
            headers = getattr(getattr(error, "response", None), "headers", None) or {}
            self.retry_after = headers.get("retry-after")
            self.last.update(
                error_type=type(error).__name__, status=status,
                error_code=self.public((body or {}).get("code")) if isinstance(body, dict) else None,
                error_message=self.public(getattr(error, "message", None)),
                measured=status is not None and status < 500 and status not in NOT_MEASURED_STATUS + STOP_STATUS)
            raise
        usage = getattr(response, "usage", None)
        choice = (getattr(response, "choices", None) or [None])[0]
        message = getattr(choice, "message", None)
        content = getattr(message, "content", None)
        self.last = {"accepted": True, "measured": choice is not None,
                     "finish_reason": getattr(choice, "finish_reason", None),
                     "refusal": bool(getattr(message, "refusal", None)),
                     "prompt_tokens": getattr(usage, "prompt_tokens", None),
                     "completion_tokens": getattr(usage, "completion_tokens", None),
                     "audio_tokens": getattr(getattr(usage, "prompt_tokens_details", None), "audio_tokens", None),
                     "seconds": round(time.monotonic() - started, 1),
                     "reply": content if isinstance(content, str) else ""}
        return response


def clip_content(task_text, clips):
    """The message: the words, the task, each clip after its number, and the question once more."""
    labels = "\n".join(f"- {label}" for label in sorted(clip["label"] for clip in clips))
    content = [{"type": "text", "text": f"{CLIP_PROMPT.format(count=len(clips), labels=labels)}\n\n"
                                        f"[TASK]\n{task_text}\n[/TASK]"}]
    for number, clip in enumerate(clips, 1):
        content.append({"type": "text", "text": f"Clip {number} of {len(clips)}:"})
        content.append({"type": "input_audio", "input_audio": {
            "data": base64.b64encode(Path(clip["path"]).read_bytes()).decode("ascii"), "format": "mp3"}})
    return content + [{"type": "text", "text": CLOSING}]


def salvaged(text):
    """The label, can_hear and ends_at of each clip from JSON that does not parse, say for one missing comma."""
    parts = re.split(r'"clip[ _]?(\d)"\s*:', text, flags=re.I)
    value = {}
    for number, part in zip(parts[1::2], parts[2::2]):
        found = {key: re.search(rf'"{key}"\s*:\s*(true|false|null|"[^"]*")', part) for key in (
            "can_hear", "label", "ends_at")}
        value[f"clip_{number}"] = {key: json.loads(match[1]) for key, match in found.items() if match}
    return {key: clip for key, clip in value.items() if clip}


def parsed(reply):
    """The reply's JSON object with a clip in it, whatever stands around it; None when there is none."""
    text = reply or ""
    start, end = text.find("{"), text.rfind("}")
    try:
        value = json.loads(text[start:end + 1]) if 0 <= start < end else None
    except ValueError:
        value = salvaged(text)
    if not isinstance(value, dict):
        return None
    value = {re.sub(r"[^a-z0-9]+", "_", str(key).lower()).strip("_"): item for key, item in value.items()}
    clips = [key for key, item in value.items() if re.fullmatch(r"clip_\d", key) and isinstance(item, dict)]
    return value if clips else None


def plain(label):
    """A label for comparing: case, punctuation and the word "alone" do not matter."""
    words = re.findall(r"[a-z]+", str(label or "").lower())
    return " ".join(word for word in words if word != "alone")


def seconds_of(value):
    """"1:56.5", "0:01:56" or 116.5 as seconds; None for anything else."""
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return float(value) if abs(value) < 1e6 else None
    if not isinstance(value, str):
        return None
    match = re.fullmatch(r"\s*~?(?:(\d{1,2}):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)\s*", value)
    return int(match[1] or 0) * 3600 + int(match[2]) * 60 + float(match[3]) if match else None


def judge(reply, clips):
    """Per clip, whether the answer tells which one it is (amendment 11, section 4)."""
    value = parsed(reply) or {}
    answers = [value.get(f"clip_{number}") for number in range(1, len(clips) + 1)]
    answers = [answer if isinstance(answer, dict) else {} for answer in answers]
    given = [plain(answer.get("label")) for answer in answers]
    rows = []
    for number, (clip, answer, label) in enumerate(zip(clips, answers, given), 1):
        ends = seconds_of(answer.get("ends_at"))
        hears = answer.get("can_hear") is True
        rows.append({"clip": number, "file": clip["file"], "own": clip["own"], "label": clip["label"],
                     "says_it_is": answer.get("label"), "can_hear": hears,
                     "right": hears and label == plain(clip["label"]) and given.count(label) == 1,
                     "seconds": clip["seconds"], "says_it_ends_at": ends,
                     "end_off_by": round(ends - clip["seconds"], 1) if ends is not None else None})
    return rows


def outcome(last, rows):
    """passed, partly or failed speak about hearing; not_measured, refused, cut_off and unreadable do not."""
    if not last.get("measured"):
        return "not_measured"
    if not last["accepted"] or last.get("refusal"):
        return "refused"
    if last.get("finish_reason") != "stop":
        return "cut_off"
    if parsed(last["reply"]) is None:
        return "unreadable"
    own, right = [row["right"] for row in rows if row["own"]], sum(row["right"] for row in rows)
    return "passed" if all(own) and right >= LABELS_NEEDED else "partly" if any(own) else "failed"


def experiment_prompt():
    import yaml
    (preprocessor,) = yaml.safe_load(EXPERIMENT.read_text(encoding="utf-8"))["condition_a"]["preprocessors"]
    return preprocessor["model"]["deployment"], preprocessor["system"]


def load_tasks(folder):
    """Each task's prompt and local audio paths, from the pinned public revision."""
    from huggingface_hub import hf_hub_download
    import pyarrow.parquet as parquet

    def fetch(name):
        return hf_hub_download(DATASET, name, repo_type="dataset", revision=REVISION, local_dir=folder)

    table = parquet.read_table(fetch("data/train-00000-of-00001.parquet"),
                               columns=["task_id", "prompt", "reference_files"]).to_pylist()
    rows = {row["task_id"]: row for row in table}
    return {task: {"prompt": rows[task]["prompt"],
                   "files": [fetch(name) for name in filter_audio_files(rows[task]["reference_files"])]}
            for task in TASKS}


def make_clips(tasks, folder):
    """Each task's five clips: its own copies whole, other tasks' files as their loudest 30 seconds."""
    own = {task: {row["file"]: row for row in copies.listening_copies(tasks[task]["files"], folder / task[:8])}
           for task in TASKS}
    if any(set(own[task]) - {file for file, _ in CLIPS[task]} for task in TASKS):
        raise SystemExit("a task has an audio file that no clip names")
    everything = {file: row for rows in own.values() for file, row in rows.items()}
    excerpts = {file: copies.loudest_excerpt(everything[file], folder / "excerpts" / f"{number}.mp3", EXCERPT_SECONDS)
                for number, file in enumerate(sorted({file for task in TASKS for file, _ in CLIPS[task]} & {
                    DRUMS, SAX, ROCK, ORGAN, GUITARS}))}
    clips = {task: [{**(own[task].get(file) or excerpts[file]), "label": label, "own": file in own[task]}
                    for file, label in CLIPS[task]] for task in TASKS}
    silence = copies.silent_clip(folder / "silence.mp3", SILENCE_SECONDS)
    control = [{**silence, "label": label, "own": True} for _, label in CLIPS[CONTROL_TASK]]
    for task, rows in clips.items():
        encoded = sum(row["copy_bytes"] for row in rows) * 4 / 3 / 1024 / 1024
        if encoded > MAX_TOTAL_BASE64_MB:
            raise SystemExit(f"{task[:8]}: {encoded:.0f} MB of clips do not fit one request")
    return clips, control


def run_probe(client, deployment, system_prompt, tasks, clips, control, header_path, save=lambda used, results: None,
              environ=None, sleep=time.sleep):
    """The requests in their registered order. Raises :class:`Stop` when more requests would teach nothing."""
    client, results = CappedClient(client, environ=environ), []

    def one(arm, task, send, rows=None):
        client.last, client.retry_after = {"accepted": False, "measured": False, "error_type": "not_sent"}, None
        try:
            send()
        except Exception as error:
            client.last.setdefault("error_type", type(error).__name__)
        row = {"request": client.used, "arm": arm, "task": task[:8], **client.last}
        results.append(row)
        save(client.used, results)  # The answer first, then what we make of it.
        if rows is not None:
            row["clips"] = judge(row.get("reply"), rows)
            row["outcome"] = outcome(client.last, row["clips"])
            save(client.used, results)
        print(f"request {row['request']}: {arm} {task[:8]} accepted={row['accepted']} "
              f"outcome={row.get('outcome')}", file=sys.stderr, flush=True)
        if row.get("status") in STOP_STATUS:
            raise Stop(f"status {row['status']}")
        if not row["measured"]:
            if len(results) > 1 and not results[-2]["measured"]:
                raise Stop("two requests in a row got no answer")
            asked = str(client.retry_after or "")
            sleep(min(int(asked) if asked.isdigit() else WAIT_SECONDS, MAX_WAIT_SECONDS))
        return row

    def as_exp054(path):
        # core/audio_analyzer.py turns a refusal into "" and prints its type only; CappedClient keeps the rest.
        analyze_audio_files(client, deployment, system_prompt, [str(path)], tasks[CAUSE_TASK]["prompt"],
                            redact_provider_errors=True)

    def ask(arm, task, rows):
        return one(arm, task, lambda: client.create(
            model=deployment, messages=[{"role": "user", "content": clip_content(tasks[task]["prompt"], rows)}],
            max_completion_tokens=MAX_TOKENS.get(task, DEFAULT_MAX_TOKENS)), rows)

    one("cause_original", CAUSE_TASK, lambda: as_exp054(tasks[CAUSE_TASK]["files"][0]))
    one("cause_true_header", CAUSE_TASK, lambda: as_exp054(header_path))
    first = {task: ask("clips", task, clips[task]) for task in TASKS}
    left = MAX_REPEATS
    if ask("control", CONTROL_TASK, control)["outcome"] in ("not_measured", "cut_off"):
        ask("control", CONTROL_TASK, control)  # Without a control no answer counts.
        left -= 1
    if not summary(results)["answers_count"]:
        return client.used, results  # Nothing a repeat could add would count.
    again = sorted((task for task in TASKS if first[task]["outcome"] in REPEAT_ORDER),
                   key=lambda task: REPEAT_ORDER.index(first[task]["outcome"]))
    for task in again[:left]:
        ask("clips_repeat", task, clips[task])
    return client.used, results


def control_labels(row):
    """Right labels in an answer about silence. One in plain words, a common one, has those its words name."""
    if row["outcome"] == "unreadable":
        return sum(plain(clip["label"]) in plain(row.get("reply")) for clip in row["clips"])
    return sum(clip["right"] for clip in row["clips"])


def summary(results):
    """What amendment 11, section 5 reads: whether the control held, and the best answer per task."""
    controls = [row for row in results if row["arm"] == "control" and row.get("outcome") in SPEAKS + ("unreadable",)]
    right = max(map(control_labels, controls), default=None)
    best = {}
    for row in results:
        if row["arm"] in ("clips", "clips_repeat") and "outcome" in row:
            own = [clip["right"] for clip in row["clips"] if clip["own"]]
            rank = (row["outcome"] in SPEAKS, row["outcome"] == "passed", sum(own))
            if row["task"] not in best or rank > best[row["task"]][0]:
                best[row["task"]] = (rank, {"request": row["request"], "outcome": row["outcome"],
                                            "own_clips_right": sum(own), "own_clips": len(own)})
    return {"counted": any(row["measured"] for row in results if "outcome" in row),
            "control_labels_right": right, "answers_count": right is not None and right < LABELS_NEEDED,
            "best_answer": {task: row for task, (_, row) in best.items()}}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)
    deployment, system_prompt = experiment_prompt()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    stopped = None
    with tempfile.TemporaryDirectory(prefix="audio-listening-") as folder:
        root = Path(folder)
        tasks = load_tasks(root / "dataset")
        clips, control = make_clips(tasks, root / "clips")
        header_path = copies.with_true_header(Path(tasks[CAUSE_TASK]["files"][0]), root / "true-header.wav")
        report = {"schema": SCHEMA, "dry_run": args.dry_run, "dataset": DATASET, "revision": REVISION,
                  "deployment": deployment, "max_requests": MAX_REQUESTS, "true_header": copies.wav_header(header_path),
                  "clips": {name: [{key: value for key, value in row.items() if key != "path"} for row in rows]
                            for name, rows in {**{task[:8]: rows for task, rows in clips.items()},
                                               "control": control}.items()}}

        def save(used=0, results=()):
            if results:
                report.update(requests_used=used, results=list(results), summary=summary(results))
            args.out.write_text(json.dumps(report, indent=1, sort_keys=True) + "\n", encoding="utf-8")

        if args.dry_run:
            save()
        else:
            from core.azure_ai_clients import AzureAIWorkload
            from core.llm_client import create_typed_azure_client
            # No SDK retry: ten requests means ten.
            managed = create_typed_azure_client(AzureAIWorkload.INFERENCE, deployment, timeout=REQUEST_SECONDS,
                                                max_retries=0)
            try:
                run_probe(managed.client, deployment, system_prompt, tasks, clips, control, header_path, save)
            except Stop as reason:
                stopped = str(reason)
                report["stopped"] = stopped
                args.out.write_text(json.dumps(report, indent=1, sort_keys=True) + "\n", encoding="utf-8")
            finally:
                managed.close()
    print(args.out.read_text(encoding="utf-8"), end="")
    if stopped:
        print(f"::error::Stopped early: {stopped}", file=sys.stderr)
    return 1 if stopped else 0


if __name__ == "__main__":
    raise SystemExit(main())
