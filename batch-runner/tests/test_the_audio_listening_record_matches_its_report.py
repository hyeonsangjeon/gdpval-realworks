"""docs/run_records/audio_listening_test_20261222/: its README says what its report.json holds.

The report is checked against the probe that wrote it: the same form, and the same judgement when the saved replies are
judged again. Then each figure the README takes from the report is recomputed and looked for in its text. The README
names the facts that come from elsewhere (a measured tempo, exp050's edit notes, the task texts, records 324 and 331);
they are not checked against their sources here. Offline.
"""

from __future__ import annotations

import hashlib
import json
import statistics
import sys
from pathlib import Path

BATCH_RUNNER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BATCH_RUNNER / "scripts"))

import probe_audio_listening as probe  # noqa: E402

RECORD = BATCH_RUNNER / "docs/run_records/audio_listening_test_20261222"
RAW = (RECORD / "report.json").read_bytes()
REPORT = json.loads(RAW)
README = " ".join((RECORD / "README.md").read_text(encoding="utf-8").split())
ROWS = {row["request"]: row for row in REPORT["results"]}
#: The requests with five clips that hold sound; request 7 is the control.
SOUND = (3, 4, 5, 6, 8)


def _answers(request: int) -> list[tuple[dict, dict]]:
    """Each clip of a request with what the model wrote about it."""
    reply = json.loads(ROWS[request]["reply"])
    return [(clip, reply[f"clip_{clip['clip']}"]) for clip in ROWS[request]["clips"]]


def _clip(task: str, file: str) -> dict:
    (clip,) = [clip for clip in REPORT["clips"][task] if clip["file"] == file]
    return clip


def _level(task: str, file: str) -> list[float]:
    return _clip(task, file)["dbfs_per_10_seconds"]


def _says(text: str) -> None:
    assert text in README, text


def test_the_report_is_the_probes_own_output_and_judges_the_same_again():
    assert hashlib.sha256(RAW).hexdigest() in README
    assert json.dumps(REPORT, indent=1, sort_keys=True) + "\n" == RAW.decode("utf-8")
    assert (REPORT["schema"], REPORT["dry_run"], REPORT["requests_used"], REPORT["max_requests"]) == (
        probe.SCHEMA, False, 8, 10)
    for request in (*SOUND, 7):
        row = ROWS[request]
        sent = REPORT["clips"]["control" if request == 7 else row["task"]]
        assert probe.judge(row["reply"], sent) == row["clips"]
        assert probe.outcome(row, row["clips"]) == row["outcome"]
    assert probe.summary(REPORT["results"]) == REPORT["summary"] and REPORT["summary"]["answers_count"] is True


def test_the_table_is_the_report():
    own, said = {}, {}
    for request in (*SOUND, 7):
        clips = ROWS[request]["clips"]
        own[request] = f"{sum(c['right'] for c in clips if c['own'])} of {sum(c['own'] for c in clips)}"
        said[request] = f"{sum(c['right'] for c in clips)} of 5"
    assert (ROWS[1]["accepted"], ROWS[1]["error_code"], ROWS[2]["accepted"]) == (False, "unsupported_format", True)
    for line in ("| 1 | 38889c3b | the drum file as it is | - | - | refused, `unsupported_format` |",
                 "| 2 | 38889c3b | the same samples, correct header | - | - | answered |",
                 f"| 7 | 4b894ae3 | five silent clips | - | {said[7]} | the control holds |",
                 *(f"| {n} | {ROWS[n]['task']} | {'request 4 again' if n == 8 else 'five clips'} | {own[n]} | {said[n]} "
                   f"| {ROWS[n]['outcome']} |" for n in SOUND)):
        assert line in README, line


def test_the_figures_are_the_reports():
    clips = [(request, clip, answer) for request in SOUND for clip, answer in _answers(request)]
    silent = _answers(7)
    right = [clip["right"] for _, clip, _ in clips]
    passed = [clip["right"] for request, clip, _ in clips if ROWS[request]["outcome"] == "passed"]
    assert (REPORT["requests_used"], REPORT["max_requests"]) == (8, 10)
    _says("eight requests of at most ten")
    header = _clip("38889c3b", "DRUM REFERENCE TRACK.wav")["wav_header"]
    _says(f"its header promises {header['promised_seconds']} seconds of sound, and the file holds "
          f"{header['held_seconds']}")
    _says(f"{sum(right)} of {len(right)} labels on clips with sound are right, {sum(passed)} of {len(passed)} in "
          f"the three tasks that passed, and {sum(clip['right'] for clip, _ in silent)} of 5 on silence")
    assert {clip["file"] for _, clip, _ in clips if not clip["right"]} == {
        "TAVARUA_MUSIC ONLY.wav", "TAVARUA_SAX REFERENCE MP3.mp3"}
    ends = [clip["says_it_ends_at"] for _, clip, _ in clips if clip["file"] == "TAVARUA_MUSIC ONLY.wav"]
    assert max(_level("ff85ee58", "TAVARUA_MUSIC ONLY.wav")[:3]) < -90
    _says(f"opens with 30 silent seconds, and the two answers end it at {ends[0]} and {ends[1]} seconds")

    # Tempo: the drum file and its excerpt, ff85ee58's answers, and how many of the checkable ones fit.
    drums = {request: answer["tempo_bpm"] for request, clip, answer in clips if clip["label"] == "drums alone"}
    drums[2] = json.loads(ROWS[2]["reply"])["drum_track_analysis"]["tempo_bpm"]
    _says(f"The same drum file got {drums[2]} BPM in request 2 and {drums[3]} in request 3. One 30-second excerpt of "
          f"it got {drums[4]}, {drums[6]} and {drums[8]} in requests 4, 6 and 8.")
    (tempo,) = {answer["tempo_bpm"] for request, _, answer in clips if request in (4, 8)}
    _says(f"In requests 4 and 8 all five clips got {tempo}, the tempo ff85ee58's task text names")
    (rock,) = {answer["tempo_bpm"] for _, clip, answer in clips if clip["label"] == "energetic rock music"}
    _says(f"Both answers say {rock} BPM, but the first came with 38889c3b's task text, which names {rock} bpm.")
    given = [answer["tempo_bpm"] for *_, answer in clips if answer["tempo_bpm"] is not None]
    fit = 1 + sum(clip["own"] for request, clip, _ in clips if request in (4, 8))  # Request 2, and ff85ee58's own.
    # Request 2 is one more answer; the rock track's two are unchecked.
    _says(f"Of {1 + len(given) - 2} tempos that can be checked, {fit} fit, and all {fit} repeat")

    # Length: how far each claimed end lies from the real one, and that longer clips got later ends.
    whole, excerpts = ([-clip["end_off_by"] for _, clip, _ in clips if clip["own"] is own] for own in (True, False))
    beyond = [clip["end_off_by"] for clip, _ in silent]
    _says(f"end {min(whole):.0f} to {max(whole):.0f} seconds before they do, and 30-second excerpts "
          f"{min(excerpts):.0f} to {max(excerpts):.0f} seconds before. Longer clips did get later ends, but the "
          "claimed length is typically about half the real one.")
    for number in (3, 4, 6, 8):  # The requests that mixed whole files and excerpts.
        own, other = ([clip["says_it_ends_at"] for clip, _ in _answers(number) if clip["own"] is kind]
                      for kind in (True, False))
        assert min(own) > max(other), number
    assert 0.5 < statistics.median(clip["says_it_ends_at"] / clip["seconds"] for _, clip, _ in clips) < 0.55
    _says(f"run {min(beyond):.0f} to {max(beyond):.0f} seconds past their end")

    # Sections: equal parts of the claimed length.
    off = [abs(probe.seconds_of(section["end"]) - clip["says_it_ends_at"] * number / len(answer["sections"]))
           for clip, answer in [(clip, answer) for _, clip, answer in clips] + silent
           for number, section in enumerate(answer["sections"][:-1], 1)]
    assert 2 < max(off) < 3
    _says("the borders lie within 3 seconds of equal parts of the claimed, wrong length")

    # Silence, key, the false ending, and the control.
    notes = {clip["file"]: answer for request in (3, 5, 6) for clip, answer in _answers(request) if clip["own"]}
    stem, drum = "State of Affairs_STEM_DRUMS.wav", "DRUM REFERENCE TRACK.wav"
    assert _level("4b894ae3", stem)[0] < -90 and notes[stem]["sections"][0]["start"] == "0:00.0"
    _says("4b894ae3's drum stem is silent for its first 10 seconds, and its notes have a steady groove from 0:00.")
    level = _level("38889c3b", drum)
    assert level[0] < -57 and min(level[1:8]) > -31
    assert notes[drum]["events"] == [{"at": "0:00.0", "what": "Groove begins with full kit."}]
    _says("38889c3b's drum file is almost silent for its first 10 seconds, and its notes have the full kit from 0:00.")
    keys = [answer["key"] for _, clip, answer in clips if clip["file"] == "TAVARUA_SAX RAW.wav"]
    assert sorted(filter(None, keys)) == ["B\u266d major", "C major", "C major"]
    _says("The raw saxophone got C major twice and B-flat major once.")
    track = "action-energetic-rock-music-334316.mp3"
    (ending,) = [event["at"] for event in notes[track]["events"]
                 if event["what"] == "Song ends abruptly on a final chord."]
    level, (minutes, seconds) = _level("75401f7c", track), divmod(_clip("75401f7c", track)["seconds"], 60)
    assert abs(level[9] - level[10]) < 0.2  # 90-100 s against 100-110 s.
    _says(f'said to end "abruptly on a final chord" at {ending}. It goes on at the same level and lasts '
          f"{minutes:.0f}:{seconds:.1f}.")
    assert all(answer["can_hear"] and answer["sounds"] for _, answer in silent)
    ((beat, parts),) = {(answer["tempo_bpm"], len(answer["sections"])) for _, answer in silent}
    assert (parts, sum(answer["key"] is not None for _, answer in silent)) == (2, 4)
    string, fill = [event["at"] for _, answer in silent for event in answer["events"]]
    _says(f"instruments, {beat} BPM and two sections, gave four of them a key, and described a string noise at "
          f"{string} and a drum fill at {fill}. Both times are after the clips end.")
    assert {clip["seconds"] for clip, _ in silent} == {10.0}
    _says("five silent clips of 10 seconds")


def test_the_seven_notes_are_as_wrong_as_the_readme_says():
    notes = [(clip, answer) for request in (3, 5, 6) for clip, answer in _answers(request) if clip["own"]]
    assert len(notes) == 7 and all(clip["end_off_by"] < 0 for clip, _ in notes)
    assert sum(clip["end_off_by"] <= -43 for clip, _ in notes) == 6
    # 38889c3b's text says 140 bpm; 4b894ae3's song runs at about 67 to 69; the rock track is unchecked.
    assert [answer["tempo_bpm"] for _, answer in notes] == [100, 60, 90, 90, 90, 90, 140]
    _says("The three tasks that passed have seven notes on their own files. All seven give a wrong end, six of them by "
          "43 seconds or more. Six give a tempo that does not fit, and the seventh is unchecked.")
    (bass,) = [answer for clip, answer in notes if clip["label"] == "bass alone"]
    places = [35.142, 50.785, 77.571, 93.428, 105.709]  # exp050's edit notes.
    listed = [f"{int(place // 60)}:{place % 60:04.1f}" for place in places]
    _says(f"the artist's five places ({', '.join(listed[:-1])} and {listed[-1]}, from exp050's edit notes)")
    far, near = [min(abs(probe.seconds_of(event["at"]) - place) for place in places) for event in bass["events"]]
    _says(f"The notes name two bass events, one {near:.1f} seconds from a listed place and one {far:.0f} seconds from "
          "the nearest, and miss the other four places.")
    times = [probe.seconds_of(event["at"]) for clip, answer in _answers(5) for event in answer["events"]]
    assert len(times) == 7 and all(time % 10 == 0 for time in times)
    _says("All seven event times in that answer are whole tens of seconds")
