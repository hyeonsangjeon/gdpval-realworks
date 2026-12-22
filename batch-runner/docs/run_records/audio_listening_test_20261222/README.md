# Does gpt-audio-1.5 hear the audio tasks? The listening test of 2026-12-22

Four of the 220 tasks give the solver audio files. gpt-6-astra and gpt-5.6-sol take text and images on Foundry, not
audio, so exp054 let gpt-audio-1.5 listen first. That model refused three of the seven files it was sent, and three of
its four answers were very short. This test asked it what it hears before another audio solve was paid for. The rules
are in `docs/astra-preregistration-amendment-11.md`. No task was solved and nothing was graded.

## What was asked

Run [51037238329](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51037238329), eight requests of at
most ten:

- **Requests 1 and 2.** One of the refused files as it is, then the same samples with a correct WAV header.
- **Requests 3 to 6.** One per task, with five numbered clips and five labels in alphabetical order. The task's own
  files went as whole MP3 copies, and 30-second excerpts of other tasks' files made up the five. Which clip is which?
  When does it end? What are its tempo, key, sections and events?
- **Request 7, the control.** The same questions about five silent clips of 10 seconds.
- **Request 8.** Request 4 once more, because its answer was only partly right.

## What came out

| Request | Task | What was sent | Own clips right | Labels right | Outcome |
|---|---|---|---|---|---|
| 1 | 38889c3b | the drum file as it is | - | - | refused, `unsupported_format` |
| 2 | 38889c3b | the same samples, correct header | - | - | answered |
| 3 | 38889c3b | five clips | 1 of 1 | 5 of 5 | passed |
| 4 | ff85ee58 | five clips | 1 of 3 | 3 of 5 | partly |
| 5 | 4b894ae3 | five clips | 5 of 5 | 5 of 5 | passed |
| 6 | 75401f7c | five clips | 1 of 1 | 5 of 5 | passed |
| 7 | 4b894ae3 | five silent clips | - | 1 of 5 | the control holds |
| 8 | ff85ee58 | request 4 again | 1 of 3 | 3 of 5 | partly |

A task passes when all of its own clips and at least three of the five are labelled right. Three right labels on
silence would have voided the run.

## How to read it

**The wrong header caused the refusal.** 38889c3b's drum file is cut off in the public dataset: its header promises
137.1 seconds of sound, and the file holds 116.5. The same samples at the same size, with a correct header, were
accepted.

**The model can tell which instrument plays.** 21 of 25 labels on clips with sound are right, 15 of 15 in the three
tasks that passed, and 1 of 5 on silence. All four misses are ff85ee58's two mixes. Both times the mix with the
saxophone was called the one without it, and the other way round. The mix without it opens with 30 silent seconds, and
the two answers end it at 29.5 and 29.3 seconds. So the misses do not show that the model cannot tell the mixes apart.

**Beyond the labels, little in the answers follows the sound.**

- **Tempo.** The same drum file got 140 BPM in request 2 and 100 in request 3. One 30-second excerpt of it got 50, 95
  and 50 in requests 4, 6 and 8. In requests 4 and 8 all five clips got 50, the tempo ff85ee58's task text names. Of 22
  tempos that can be checked, 7 fit, and all 7 repeat the number in their own task text.
- **Length.** Whole files were said to end 5 to 108 seconds before they do, and 30-second excerpts 4 to 20 seconds
  before. Longer clips did get later ends, but the claimed length is typically about half the real one. Silent clips
  were said to run 2 to 10 seconds past their end.
- **Sections.** Where a clip got more than one section, the borders lie within 3 seconds of equal parts of the claimed,
  wrong length.
- **Silence.** No answer mentions the long silences in the files. 4b894ae3's drum stem is silent for its first 10
  seconds, and its notes have a steady groove from 0:00. 38889c3b's drum file is almost silent for its first 10 seconds,
  and its notes have the full kit from 0:00.
- **Key.** The raw saxophone got C major twice and B-flat major once.
- **Events.** 75401f7c's track is said to end "abruptly on a final chord" at 1:34.0. It goes on at the same level and
  lasts 2:45.7.
- **The control.** The model said it could hear all five silent clips. It gave each of them instruments, 92 BPM and two
  sections, gave four of them a key, and described a string noise at 0:13.5 and a drum fill at 0:11.5. Both times are
  after the clips end.

**The notes add little that is both new and true.** The test took its labels from the file names, such as
State of Affairs_STEM_BASS.wav, and the solver sees those anyway. The three tasks that passed have seven notes on their
own files. All seven give a wrong end, six of them by 43 seconds or more. Six give a tempo that does not fit, and the
seventh is unchecked. In 4b894ae3 the task is to repair a bass track at places the artist lists. The notes name two
bass events, one 0.8 seconds from a listed place and one 5 seconds from the nearest, and miss the other four places.
All seven event times in that answer are whole tens of seconds, so the near one may be chance.

Three facts come from outside `report.json`: the tempo of 4b894ae3's song (about 67 to 69 BPM, measured on the mix that
exp050 delivered), the artist's five places (0:35.1, 0:50.8, 1:17.6, 1:33.4 and 1:45.7, from exp050's edit notes), and
the tempos in the task texts (140 bpm in 38889c3b, 50 BPM in ff85ee58).

## What stays unknown

- Whether another prompt would do better. The test changed the files and the prompt together and ran once. It is a
  result about gpt-audio-1.5 with these prompts, not about audio in general.
- The tempo of 75401f7c's track. It has not been measured. Both answers say 140 BPM, but the first came with 38889c3b's
  task text, which names 140 bpm.
- The keys, time signatures, sound quality and most events in the seven notes. They were not compared with the files.
- How well the judge hears. For audio criteria it asks the same model, one criterion per request, with 30 seconds of
  sound at 16 kHz mono. This test did not use that setup. The repository tested it in September, and by the main tests
  it did no better than guessing: 28 of 54 answers right on tones and 12 of 20 claims on speech (records 324 and 331 in
  `tasks/rebuilding_grading_task/`).

## The record

`report.json` is what the script printed, taken from the job log (sha256
`d2189ef3a827e1d5dd11c60474049d93017088b0dcb015900999fd80b7743786`). The run also uploaded it as the artifact
`audio-listening` (zip sha256 `a27d3336ed62c24d9486ae6c786602720522c0a54b35d6d9dfffa46d328895c9`), which GitHub deletes
in time. `batch-runner/tests/test_the_audio_listening_record_matches_its_report.py` recomputes the numbers above that
come from `report.json` and looks for each in this text. What follows from them is in
`docs/astra-preregistration-amendment-12.md`.
