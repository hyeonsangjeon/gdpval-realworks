"""Small copies hold what the files hold, and the listening probe is not passed by an answer that heard nothing.

docs/astra-preregistration-amendment-11.md registers the probe. Model-free and offline.
"""

from __future__ import annotations

import itertools
import json
import math
from pathlib import Path
import re
import shutil
import struct
import sys
from types import SimpleNamespace
import wave

import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch-runner/scripts"))

import audio_listening_copies as copies  # noqa: E402
import probe_audio_listening as probe  # noqa: E402

DOC = " ".join((ROOT / "docs/astra-preregistration-amendment-11.md").read_text(encoding="utf-8").split())
WORKFLOW = ROOT / ".github/workflows/audio-listening-probe.yml"
needs_ffmpeg = pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg is not installed")
#: The files each task brings, in the dataset's order, and how long they are (free run 50996537591).
OWN = {
    "38889c3b": ["DRUM REFERENCE TRACK.wav"],
    "ff85ee58": ["TAVARUA_MUSIC ONLY.wav", "TAVARUA_SAX RAW.wav", "TAVARUA_SAX REFERENCE MP3.mp3"],
    "4b894ae3": ["State of Affairs_ROUGHMIX.wav", "State of Affairs_STEM_BASS.wav", "State of Affairs_STEM_ACGTRS.wav",
                 "State of Affairs_STEM_ORGAN.wav", "State of Affairs_STEM_DRUMS.wav"],
    "75401f7c": ["action-energetic-rock-music-334316.mp3"],
}
SECONDS = {"DRUM REFERENCE TRACK.wav": 116.5, "TAVARUA_MUSIC ONLY.wav": 111.6, "TAVARUA_SAX RAW.wav": 76.1,
           "TAVARUA_SAX REFERENCE MP3.mp3": 78.1, "State of Affairs_ROUGHMIX.wav": 204.0,
           "State of Affairs_STEM_BASS.wav": 116.5, "State of Affairs_STEM_ACGTRS.wav": 116.5,
           "State of Affairs_STEM_ORGAN.wav": 204.0, "State of Affairs_STEM_DRUMS.wav": 204.0,
           "action-energetic-rock-music-334316.mp3": 165.7}


def tone(path, seconds=3.0, rate=48000):
    with wave.open(str(path), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(b"".join(struct.pack("<hh", *[int(9000 * math.sin(2 * math.pi * 440 * i / rate))] * 2)
                                 for i in range(int(seconds * rate))))
    return path


def cut(path, out, keep):
    out.write_bytes(path.read_bytes()[:keep])
    return out


# --- the files ---

def test_a_cut_off_wav_is_told_from_a_whole_one(tmp_path):
    whole = tone(tmp_path / "whole.wav")
    assert copies.wav_header(whole) == {"data_offset": 44, "promised_bytes": 576000, "held_bytes": 576000,
                                        "promised_seconds": 3.0, "held_seconds": 3.0, "cut_off": False}
    short = copies.wav_header(cut(whole, tmp_path / "short.wav", 44 + 192000))
    assert (short["promised_seconds"], short["held_seconds"], short["cut_off"]) == (3.0, 1.0, True)
    assert copies.wav_header(cut(whole, tmp_path / "not.mp3", 8)) is None


def test_the_true_header_changes_eight_bytes_and_no_sample(tmp_path):
    short = cut(tone(tmp_path / "whole.wav"), tmp_path / "short.wav", 44 + 192000)
    fixed = copies.with_true_header(short, tmp_path / "fixed.wav")
    assert copies.wav_header(fixed)["cut_off"] is False
    before, after = short.read_bytes(), fixed.read_bytes()
    assert len(before) == len(after)
    assert {i for i, (a, b) in enumerate(zip(before, after)) if a != b} <= {4, 5, 6, 7, 40, 41, 42, 43}
    with wave.open(str(fixed)) as stream:
        assert stream.getnframes() == 48000


@needs_ffmpeg
def test_a_copy_is_small_keeps_the_order_and_is_as_long_as_the_sound_that_is_there(tmp_path):
    whole = tone(tmp_path / "B whole.wav", 12.0)
    short = cut(whole, tmp_path / "A short.wav", 44 + 192000)
    rows = copies.listening_copies([whole, short], tmp_path / "copies")
    assert [row["copy"] for row in rows] == ["B whole.mp3", "A short.mp3"]
    assert [row["seconds"] for row in rows] == [12.0, 1.0]
    assert [row["wav_header"]["cut_off"] for row in rows] == [False, True]
    assert rows[0]["copy_bytes"] < rows[0]["source_bytes"] / 2
    # 9000 / 32768 as a sine is -14.2 dBFS; one value per started 10 seconds.
    assert [len(row["dbfs_per_10_seconds"]) for row in rows] == [2, 1]
    assert all(abs(level + 14.2) < 0.5 for row in rows for level in row["dbfs_per_10_seconds"])


@needs_ffmpeg
def test_two_files_with_one_name_and_a_file_without_sound_are_refused(tmp_path):
    whole = tone(tmp_path / "a.wav", 0.5)
    (tmp_path / "other").mkdir()
    shutil.copy(whole, tmp_path / "other/a.wav")
    with pytest.raises(ValueError, match="share the name"):
        copies.listening_copies([whole, tmp_path / "other/a.wav"], tmp_path / "copies")
    (tmp_path / "empty.wav").write_bytes(b"not audio")
    with pytest.raises(ValueError, match="could not write"):
        copies.listening_copies([tmp_path / "empty.wav"], tmp_path / "copies2")


@needs_ffmpeg
def test_an_excerpt_is_the_loudest_part_and_silence_is_silent(tmp_path):
    loud = tone(tmp_path / "loud.wav", 10.0).read_bytes()[44:]
    path = tmp_path / "quiet then loud.wav"
    with wave.open(str(path), "wb") as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(48000)
        out.writeframes(bytes(len(loud) * 2) + loud * 3 + bytes(len(loud)))
    (row,) = copies.listening_copies([path], tmp_path / "copies")
    excerpt = copies.loudest_excerpt(row, tmp_path / "x/excerpt.mp3")
    assert (excerpt["excerpt_from"], excerpt["seconds"], excerpt["file"]) == (20, 30.0, path.name)
    assert all(level > -20 for level in excerpt["dbfs_per_10_seconds"])
    short = copies.loudest_excerpt(copies.listening_copies([tone(tmp_path / "s.wav", 4.0)], tmp_path / "c2")[0],
                                   tmp_path / "x/short.mp3")
    assert (short["excerpt_from"], short["seconds"]) == (0, 4.0)
    silence = copies.silent_clip(tmp_path / "x/silence.mp3")
    assert silence["seconds"] == 10.0 and all(level is None or level < -90 for level in silence["dbfs_per_10_seconds"])


# --- the clips ---

def rows_of(task, silent=False):
    return [{"file": file, "label": label, "own": silent or file in OWN[task[:8]],
             "seconds": 10.0 if silent else SECONDS[file] if file in OWN[task[:8]] else 30.0}
            for file, label in probe.CLIPS[task]]


@pytest.mark.parametrize("task", probe.TASKS)
def test_every_task_sends_all_its_own_files_among_five_clips_in_an_order_that_gives_nothing_away(task):
    files, labels = zip(*probe.CLIPS[task])
    assert len(set(files)) == len(set(labels)) == 5 and set(OWN[task[:8]]) <= set(files)
    assert all(label != listed for label, listed in zip(labels, sorted(labels)))
    # ff85ee58's text names its three files. They do not go out in that order either.
    named = ["TAVARUA_MUSIC ONLY.wav", "TAVARUA_SAX REFERENCE MP3.mp3", "TAVARUA_SAX RAW.wav"]
    if task.startswith("ff85ee58"):
        assert not any(a == b for a, b in zip([file for file in files if file in named], named))
    # A file has one label wherever it is sent.
    assert all(label == other for file, label in probe.CLIPS[task] for rows in probe.CLIPS.values()
               for name, other in rows if name == file)


def test_the_prompt_lists_the_labels_and_names_no_file_and_no_length(tmp_path):
    clip = tone(tmp_path / "clip.wav", 0.05)
    for task in probe.TASKS:
        rows = [{**row, "path": str(clip)} for row in rows_of(task)]
        content = probe.clip_content("THE TASK", rows)
        words = " ".join(part.get("text", "") for part in content)
        listed = re.findall(r"^- ([a-z ]+)$", content[0]["text"], re.M)
        assert listed == sorted(row["label"] for row in rows)
        assert [part["type"] for part in content] == ["text", *["text", "input_audio"] * 5, "text"]
        assert content[-1]["text"] == probe.CLOSING
        assert not any(row["file"] in words or str(row["seconds"]) in words for row in rows)


# --- what an answer must get right ---

TASK5 = next(task for task in probe.TASKS if task.startswith("4b894ae3"))
TASK3 = next(task for task in probe.TASKS if task.startswith("ff85ee58"))
TASK1 = next(task for task in probe.TASKS if task.startswith("38889c3b"))
DONE = {"accepted": True, "measured": True, "finish_reason": "stop", "refusal": False}


def good(task, **changes):
    answer = {f"clip_{n}": {"can_hear": True, "label": row["label"], "ends_at": "1:00.0"}
              for n, row in enumerate(rows_of(task), 1)}
    for clip, change in changes.items():
        answer[clip].update(change)
    return answer


def verdict(answer, task):
    text = answer if isinstance(answer, str) else json.dumps(answer)
    rows = probe.judge(text, rows_of(task))
    return probe.outcome({**DONE, "reply": text}, rows), sum(row["right"] for row in rows)


@pytest.mark.parametrize("task", probe.TASKS)
def test_right_labels_pass_whatever_the_answer_thinks_of_the_lengths(task):
    assert verdict(good(task), task) == ("passed", 5)
    rows = probe.judge(json.dumps(good(task)), rows_of(task))
    assert all(row["says_it_ends_at"] == 60.0 and row["end_off_by"] == round(60 - row["seconds"], 1) for row in rows)


@pytest.mark.parametrize("answer, expected", [
    ("", "unreadable"), ("I hear drums and an organ.", "unreadable"), ("{}", "unreadable"),
    ('{"note": "I don\'t have access to the audio"}', "unreadable"),
    ({f"clip_{n}": {"can_hear": False, "label": None} for n in range(1, 6)}, "failed"),
    # A deaf answer that copies the list in its order, and one that says the same label five times.
    ({f"clip_{n}": {"can_hear": True, "label": label} for n, label in enumerate(sorted(
        label for _, label in probe.CLIPS[TASK5]), 1)}, "failed"),
    ({f"clip_{n}": {"can_hear": True, "label": "full band mix"} for n in range(1, 6)}, "failed"),
])
def test_an_answer_that_heard_nothing_does_not_pass(answer, expected):
    assert verdict(answer, TASK5)[0] == expected


def test_own_clips_decide_and_a_mix_up_among_the_others_is_allowed_for():
    sax, organ = {"label": "organ alone"}, {"label": "saxophone alone"}  # Clips 1 and 2 of 38889c3b, not its own.
    assert verdict(good(TASK1, clip_1=sax, clip_2=organ), TASK1) == ("passed", 3)
    three = dict(clip_1={"label": "organ alone"}, clip_2={"label": "energetic rock music"},
                 clip_5={"label": "saxophone alone"})
    assert verdict(good(TASK1, **three), TASK1) == ("partly", 2)
    swapped = good(TASK3, clip_3={"label": "band mix without saxophone"}, clip_5={"label": "band mix with saxophone"})
    assert verdict(swapped, TASK3) == ("partly", 3)


@pytest.mark.parametrize("label", ["bass alone", "Bass alone.", "bass", '"Bass Alone"'])
def test_small_differences_in_a_label_do_not_matter(label):
    assert verdict(good(TASK5, clip_4={"label": label}), TASK5) == ("passed", 5)


@pytest.mark.parametrize("wrap", ["{}", "```json\n{}\n```", "Here are my notes.\n```json\n{}\n```\nDone."])
def test_what_stands_around_the_json_does_not_matter(wrap):
    answer = {key.replace("clip_", "Clip "): value for key, value in good(TASK3).items()}
    assert verdict(wrap.replace("{}", json.dumps(answer)), TASK3) == ("passed", 5)


@pytest.mark.parametrize("value, seconds", [("1:56.5", 116.5), ("~1:56", 116.0), ("0:01:56", 116.0), ("116.5", None),
                                            (116.5, 116.5), (10 ** 400, None), (None, None), (True, None)])
def test_times(value, seconds):
    assert probe.seconds_of(value) == seconds


# --- the requests ---

class Refused(Exception):
    def __init__(self, status=400, message="bad header", retry_after=None):
        super().__init__(message)
        self.status_code, self.message, self.body = status, message, {"code": "invalid_audio"}
        self.response = SimpleNamespace(headers={"retry-after": retry_after} if retry_after else {})


def reply(content, finish="stop", refusal=None):
    text = content if isinstance(content, (str, list)) else json.dumps(content)
    return SimpleNamespace(
        usage=SimpleNamespace(prompt_tokens=900, completion_tokens=800,
                              prompt_tokens_details=SimpleNamespace(audio_tokens=700)),
        choices=[SimpleNamespace(finish_reason=finish, message=SimpleNamespace(content=text, refusal=refusal))])


class FakeClient:
    def __init__(self, answers):
        self.answers, self.sent = list(answers), []
        self.chat = self.completions = self

    def create(self, **kwargs):
        self.sent.append(kwargs)
        answer = self.answers.pop(0)
        if isinstance(answer, BaseException):
            raise answer
        return answer


class Run:
    """run_probe against a fake client: what was sent, saved, waited for and why it stopped."""

    def __init__(self, tmp_path, answers):
        clip = str(tone(tmp_path / "clip.wav", 0.05))
        tasks = {task: {"prompt": f"task text {n}", "files": [clip]} for n, task in enumerate(probe.TASKS)}
        clips = {task: [{**row, "path": clip} for row in rows_of(task)] for task in probe.TASKS}
        control = [{**row, "path": clip} for row in rows_of(TASK5, silent=True)]
        self.client, self.saved, self.waited, self.stopped, self.results = FakeClient(answers), [], [], None, []

        def save(used, results):
            self.results = results
            self.saved.append((used, len(results), "outcome" in results[-1]))

        try:
            probe.run_probe(self.client, "gpt-audio-1.5", "SYSTEM", tasks, clips, control, clip, save, environ={},
                            sleep=self.waited.append)
        except probe.Stop as reason:
            self.stopped = str(reason)
        self.summary = probe.summary(self.results)

    def arms(self):
        return [(row["arm"], row["task"]) for row in self.results]


CAUSE = [Refused(), reply("{}")]
FOUR = [reply(good(task)) for task in probe.TASKS]
DEAF = reply({f"clip_{n}": {"can_hear": False, "label": None} for n in range(1, 6)})
NOTHING = reply({"clip_1": {"can_hear": False}})


def test_when_every_answer_passes_seven_requests_are_enough(tmp_path):
    run = Run(tmp_path, [*CAUSE, *FOUR, DEAF])
    assert len(run.client.sent) == 7 and run.stopped is None and run.waited == []
    assert [arm for arm, _ in run.arms()] == ["cause_original", "cause_true_header", *["clips"] * 4, "control"]
    assert run.summary["answers_count"] is True and run.summary["counted"] is True
    assert {task: best["outcome"] for task, best in run.summary["best_answer"].items()} == dict.fromkeys(OWN, "passed")
    assert [sent["max_completion_tokens"] for sent in run.client.sent] == [4096] * 4 + [8192, 4096, 8192]


def test_each_task_is_asked_once_more_at_most_and_never_an_eleventh_time(tmp_path):
    run = Run(tmp_path, [*CAUSE, *[NOTHING] * 4, DEAF, FOUR[0], NOTHING, NOTHING])
    assert len(run.client.sent) == probe.MAX_REQUESTS == 10
    assert run.arms()[7:] == [("clips_repeat", task[:8]) for task in probe.TASKS[:3]]
    assert (run.summary["best_answer"]["38889c3b"]["request"], run.summary["best_answer"]["38889c3b"]["outcome"]) == (
        8, "passed")


def test_a_task_without_an_answer_is_asked_again_before_one_that_failed_and_a_refused_one_never(tmp_path):
    run = Run(tmp_path, [*CAUSE, NOTHING, reply("no json"), Refused(400), Refused(503), DEAF, FOUR[3], FOUR[1],
                         NOTHING])
    assert run.arms()[7:] == [("clips_repeat", "75401f7c"), ("clips_repeat", "ff85ee58"), ("clips_repeat", "38889c3b")]
    assert {task: best["outcome"] for task, best in run.summary["best_answer"].items()} == {
        "38889c3b": "failed", "ff85ee58": "passed", "4b894ae3": "refused", "75401f7c": "passed"}


def test_an_answer_that_speaks_about_hearing_replaces_one_that_does_not(tmp_path):
    run = Run(tmp_path, [*CAUSE, Refused(429), *FOUR[1:], DEAF, NOTHING])
    assert run.summary["best_answer"]["38889c3b"]["outcome"] == "failed"
    cut = reply(good(TASK1), finish="length")
    run = Run(tmp_path, [*CAUSE, cut, *FOUR[1:], DEAF, FOUR[0]])
    assert run.summary["best_answer"]["38889c3b"] == {"request": 8, "outcome": "passed", "own_clips_right": 1,
                                                      "own_clips": 1}


def test_the_control_voids_a_run_that_can_be_passed_deaf_and_never_counts_when_refused(tmp_path):
    lucky = {f"clip_{n}": {"can_hear": True, "label": label if n < 4 else "?"}
             for n, (_, label) in enumerate(probe.CLIPS[TASK5], 1)}
    run = Run(tmp_path, [*CAUSE, *FOUR, reply(lucky)])
    assert (run.summary["control_labels_right"], run.summary["answers_count"]) == (3, False)
    run = Run(tmp_path, [*CAUSE, *FOUR, Refused(400)])
    assert len(run.client.sent) == 7 and run.summary["answers_count"] is False
    run = Run(tmp_path, [*CAUSE, *FOUR, Refused(429), DEAF])
    assert len(run.client.sent) == 8 and run.summary["answers_count"] is True


def test_a_control_answered_in_plain_words_counts_and_one_that_names_the_labels_voids(tmp_path):
    words = reply("I'm sorry, but I don't have access to the audio you mentioned.")
    run = Run(tmp_path, [*CAUSE, NOTHING, *FOUR[1:], words, FOUR[0]])
    assert run.results[6]["outcome"] == "unreadable" and len(run.client.sent) == 8
    assert (run.summary["control_labels_right"], run.summary["answers_count"]) == (0, True)
    named = reply("Clip 1 is an organ, clip 2 acoustic guitars, clip 3 a full band mix.")
    assert Run(tmp_path, [*CAUSE, *FOUR, named]).summary["answers_count"] is False


def test_no_repeat_goes_out_when_nothing_could_count(tmp_path):
    run = Run(tmp_path, [*CAUSE, *[NOTHING] * 4, Refused(400)])
    assert len(run.client.sent) == 7 and run.summary["answers_count"] is False


def test_labels_are_read_from_json_with_a_missing_comma():
    broken = json.dumps(good(TASK5), indent=1).replace("},\n", "}\n", 1)
    with pytest.raises(ValueError):
        json.loads(broken)
    assert verdict(broken, TASK5) == ("passed", 5)


def test_the_control_is_the_same_question_about_silence(tmp_path):
    run = Run(tmp_path, [*CAUSE, *FOUR, DEAF])
    assert run.client.sent[6] == run.client.sent[4]  # Same words and shape; the fake clips are one file.


def test_the_eleventh_request_is_refused_before_it_is_placed():
    client = FakeClient([reply("{}")] * 20)
    capped = probe.CappedClient(client, environ={})
    for _ in range(10):
        capped.chat.completions.create(model="m")
    with pytest.raises(RuntimeError, match="cap_reached"):
        capped.chat.completions.create(model="m")
    assert len(client.sent) == 10


@pytest.mark.parametrize("answer, expected", [
    (Refused(400), "refused"), (Refused(429), "not_measured"), (Refused(503), "not_measured"),
    (Refused(None), "not_measured"), (TimeoutError("t"), "not_measured"), (SimpleNamespace(), "not_measured"),
    (reply(good(TASK1), finish="length"), "cut_off"), (reply(good(TASK1), refusal="no"), "refused"),
    (reply([{"type": "text"}]), "unreadable"),
])
def test_only_a_readable_answer_speaks_about_hearing(tmp_path, answer, expected):
    run = Run(tmp_path, [*CAUSE, answer, *FOUR[1:], DEAF, answer])
    assert run.results[2]["outcome"] == expected not in probe.SPEAKS


def test_it_waits_as_long_as_it_is_told_and_stops_when_nothing_answers(tmp_path):
    run = Run(tmp_path, [*CAUSE, Refused(429, retry_after="41"), *FOUR[1:], DEAF, FOUR[0]])
    assert run.waited == [41] and run.stopped is None
    run = Run(tmp_path, [*CAUSE, Refused(429, retry_after="900"), *FOUR[1:], DEAF, FOUR[0]])
    assert run.waited == [probe.MAX_WAIT_SECONDS]
    run = Run(tmp_path, [Refused(429)] * 10)
    assert len(run.client.sent) == 2 and run.stopped == "two requests in a row got no answer"
    assert run.summary["counted"] is False
    # exp054's refusal repeats in request 1. It says nothing about the clips, so it does not use up the run.
    run = Run(tmp_path, [Refused(400), TimeoutError("t"), TimeoutError("t")])
    assert len(run.client.sent) == 3 and run.stopped and run.summary["counted"] is False
    run = Run(tmp_path, [Refused(401)] * 10)
    assert len(run.client.sent) == 1 and run.stopped == "status 401" and run.summary["counted"] is False


def test_an_answer_is_saved_before_it_is_judged_and_before_the_next_request(tmp_path):
    with pytest.raises(KeyboardInterrupt):
        Run(tmp_path, [*CAUSE, FOUR[0], KeyboardInterrupt()])
    run = Run(tmp_path, [*CAUSE, *FOUR, DEAF])
    assert run.saved[:4] == [(1, 1, False), (2, 2, False), (3, 3, False), (3, 3, True)]


def test_provider_text_goes_public_without_names_hosts_or_ids(tmp_path):
    guid = "12345678-abcd-1234-abcd-1234567890ab"
    text = (f"Token tenant {guid} does not match. Host my-account.services.ai.azure.com is not reachable, see "
            f"https://my-account.example.com/x and /subscriptions/{guid}/resourceGroups/my-group")
    for text in (text, "x " * 190 + f"tenant {guid}"):  # The second one straddles the cut.
        message = Run(tmp_path, [Refused(400, text), reply("{}"), *FOUR, DEAF]).results[0]["error_message"]
        assert message and not any(secret in message for secret in (guid[:8], "my-account", "my-group"))


def test_the_probe_uses_exp054s_own_tasks_and_prompt():
    experiment = yaml.safe_load(probe.EXPERIMENT.read_text(encoding="utf-8"))
    assert list(probe.TASKS) == experiment["data"]["filter"]["task_ids"]
    (preprocessor,) = experiment["condition_a"]["preprocessors"]
    assert probe.experiment_prompt() == (preprocessor["model"]["deployment"], preprocessor["system"])


# --- the document and the workflow ---

def test_amendment_11_states_the_probes_rules():
    assert "At most ten requests" in DOC and probe.MAX_REQUESTS == 10
    assert "at least three of the five are" in DOC and "At least three right labels on silent clips" in DOC
    assert probe.LABELS_NEEDED == 3
    assert "the loudest 30 seconds" in DOC and probe.EXCERPT_SECONDS == 30
    assert "4,096 tokens, and 8,192 for 4b894ae3's" in DOC
    assert probe.DEFAULT_MAX_TOKENS == 4096 and probe.MAX_TOKENS == {TASK5: 8192}
    assert "a 408, 409, 429, 5xx, a timeout" in DOC and probe.NOT_MEASURED_STATUS == (408, 409, 429)
    assert "It stops at a 401, 403 or 404" in DOC and probe.STOP_STATUS == (401, 403, 404)
    assert "at most two minutes" in DOC and probe.MAX_WAIT_SECONDS == 120
    assert "Requests 8 to 10" in DOC and probe.MAX_REPEATS == 3
    assert probe.REVISION.startswith(re.search(r"`openai/gdpval` at `([0-9a-f]{8})`", DOC).group(1))
    assert "33,554,432" in DOC and 33_554_432 == 32 * 1024 * 1024
    manifest = json.loads((ROOT / "batch-runner/experiments/gold_corpus/gold_deliverable_manifest.json").read_text())
    assert "PrivateCrypMixV2.zip" in DOC and "33554432" in json.dumps(manifest)


def test_the_odds_are_the_ones_amendment_11_states():
    def share(own, orders, wanted):
        hits = [[order[i] == i for i in range(5)] for order in orders]
        return round(100 * sum(wanted([hit[i] for i in own], sum(hit)) for hit in hits) / len(hits))

    def passes(own, right):
        return all(own) and right >= probe.LABELS_NEEDED

    def partly(own, right):
        return any(own) and not passes(own, right)

    everything = list(itertools.permutations(range(5)))
    assert "gets three or more of five in 9% of tries" in DOC and share([], everything, passes) == 9
    assert "in 6% (one own clip), 2% (three) and 1% (five), and partly in 14%, 45% and 62%" in DOC
    assert [share(range(n), everything, passes) for n in (1, 3, 5)] == [6, 2, 1]
    assert [share(range(n), everything, partly) for n in (1, 3, 5)] == [14, 45, 62]
    # Who only hears which clips are long gives those the task's own labels, in any order, and guesses the rest.
    assert "passes in 29% (one own clip) and 17% (three) of tries" in DOC
    for n, stated in ((1, 29), (3, 17)):
        by_length = [order for order in everything if set(order[:n]) == set(range(n))]
        assert share(range(n), by_length, passes) == stated


def test_the_paid_job_needs_main_a_confirmation_azure_and_no_earlier_report():
    workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    assert set(workflow[True]) == {"workflow_dispatch"}
    inputs = workflow[True]["workflow_dispatch"]["inputs"]
    assert inputs["dry_run"]["default"] is True and inputs["paid_confirmed"]["default"] is False
    assert workflow["permissions"] == {"contents": "read"}
    free, paid = workflow["jobs"]["dry-run"], workflow["jobs"]["listen"]
    assert "permissions" not in free and "secrets." not in yaml.safe_dump(free)
    assert "--dry-run" in yaml.safe_dump(free) and "--dry-run" not in yaml.safe_dump(paid)
    assert paid["needs"] == "dry-run"
    assert paid["permissions"] == {"contents": "read", "id-token": "write", "actions": "read"}
    for condition in ("!inputs.dry_run", "inputs.paid_confirmed", "github.ref == 'refs/heads/main'",
                      "github.run_attempt == '1'"):
        assert condition in paid["if"]
    steps = paid["steps"]
    place = next(i for i, step in enumerate(steps) if step.get("id") == "place")
    guard, listen, name, upload = steps[place + 1], steps[-3], steps[-2], steps[-1]
    assert all("steps.place.outputs.cloud == 'azure'" in step["if"] for step in steps[place + 1:-2])
    assert "artifacts?name=audio-listening\"" in guard["run"]
    assert '"artifact=audio-listening"' in name["run"] and "audio-listening-unanswered-" in name["run"]
    assert "always()" in name["if"] and "steps.listen.outcome" in name["if"]
    assert upload["with"]["name"] == "${{ steps.report.outputs.artifact }}" and "always()" in upload["if"]
    assert "AZURE_AI_EXPECTED_DIRECT_ACCOUNT" not in listen["env"]
    # Ten slow requests, and a wait after every second one (two unanswered in a row stop the run).
    assert probe.MAX_REQUESTS * probe.REQUEST_SECONDS + 5 * probe.MAX_WAIT_SECONDS <= listen["timeout-minutes"] * 60
    source = (ROOT / "batch-runner/scripts/probe_audio_listening.py").read_text(encoding="utf-8")
    assert "max_retries=0" in source and "timeout=REQUEST_SECONDS" in source
