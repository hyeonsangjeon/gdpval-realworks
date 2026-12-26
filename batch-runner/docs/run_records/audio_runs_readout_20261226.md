# Did a listening model's words help on the audio tasks? The readout of exp054, exp057 and exp058

Four of the 220 tasks give the solver audio files. On Foundry, gpt-6-astra and gpt-5.6-sol take text and images, not
audio, so they get those files without hearing them. Three small runs in December 2026 put another model's words about
the sound in front of the task: first an answer that gpt-audio-1.5 gave during the run, then notes saved from
[a test of that model](audio_listening_test_20261222/README.md). No solver heard anything itself.

- **No effect of the saved notes shows.** No result reaches the line of 10 points that was set before the grades. One of
  the three tasks, 75401f7c, could not be read on either model, because our grader did not pick the right file.
- **One score of exp054 is 14 points higher than the same model's score without audio, and we do not call that an
  effect.** All of it comes from items that our judge left to gpt-audio-1.5, because the judge cannot hear either. We
  chose this reason after we had seen the score.
- **This does not show that hearing would not help.** All seven times that the notes give for the end of a file are
  wrong, six of the seven tempos do not fit (the seventh was not checked), and one solve per task can only show a large
  effect.

The rules are those of `docs/astra-preregistration-amendment-10.md`, `-11.md` and `-12.md`. The last of them was written
when the notes and five of the scores without audio were known, and before any of the three runs was graded. All scores
are by gpt-5.6-sol at max with the same settings.

## The three runs

| Run | Model | Tasks | In front of the task | Solve | Grade |
|---|---|---|---|---|---|
| exp054_astra_audio4 | gpt-6-astra | 4 | gpt-audio-1.5's answer, asked during the run | [50975833136](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50975833136) | [51248541324](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51248541324) |
| exp057_astra_notes3 | gpt-6-astra | 3 | the saved notes | [51242374047](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51242374047) | [51453642719](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51453642719) |
| exp058_sol_notes3 | gpt-5.6-sol | 3 | the same saved notes | [51256012230](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51256012230) | [51458580839](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51458580839) |

Every task was solved at the first attempt. exp055_sol_audio4, the second half of the first plan, never ran, so
gpt-5.6-sol has no solve of ff85ee58 with anything about its sound.

| Task | What it asks for |
|---|---|
| 38889c3b | Write an instrumental track over a given drum recording |
| ff85ee58 | Put a saxophone recording back in its place in a song, and mix it |
| 4b894ae3 | Repair the mistakes in a song's bass part, and mix the song |
| 75401f7c | Cut a showreel from 13 film clips |

**What reached the solver in exp054.** Seven of the ten audio files that lie open in the tasks were sent to
gpt-audio-1.5. The other three, all of 4b894ae3, were too large. 75401f7c's three sound effects lie in its zip file and
were not sent.

| Task | Answers that came, of files sent | What stood in front of the task | Read as |
|---|---|---|---|
| 38889c3b | 0 of 1, refused | nothing | a solve without audio |
| ff85ee58 | 3 of 3, of 12, 336 and 72 tokens | the three answers | a solve with audio |
| 4b894ae3 | 0 of 2, both refused | nothing | a solve without audio |
| 75401f7c | 1 of 1, of 15 tokens | 94 characters, markers included | with audio by the rule, but too short to say anything |

The three refused files are cut off in the public dataset and carry a wrong header. A test showed for 38889c3b's file
that the header was the reason (amendment 12, section 1). For the two of 4b894ae3 we take it to be the same.

The numbers of answers are those of the run's controls record. Its `preprocessing` list has the seven calls and what
each booked. `refused` is empty there, because it speaks of our own money gate. The three refusals and the tokens are
from the run's log.

Amendment 10 asks to match each answer that stood in front of a task with its entry in the controls record, by a
fingerprint. Both match. The table has the fingerprints from the run's published
[`self_report.json`](https://huggingface.co/datasets/HyeonSang/exp054_astra_audio4/blob/564ff3a06fa40294cd64cda8e21859d86b4ad676/self_report.json),
and the controls record has the same two. The other two tasks have none in either file. The published file is not copied
here; its own sha256 is `a2016d0546b6199a41c190ecb905db126fce92c2ebc7dba7b88cc170fffd2cfb`.

| Task | Characters of the answer | sha256 of the answer |
|---|---|---|
| ff85ee58 | 1,865 | `01bc7e70f479e60b08b064d277e67d04e5b55863ffd34557ceaf6f4d3e588bec` |
| 75401f7c | 94 | `d24c2fca84fb3fb2f6897f04baf4075752ba93918a5ead5b099cc45fc54399c0` |

**What reached the solver in exp057 and exp058.** The notes as registered: 993 characters for 38889c3b, 5,101 for
4b894ae3 and 1,793 for 75401f7c. Both controls records name them with the fingerprints of the files in
`batch-runner/experiments/listening_notes_20261222/`. The notes name the right instrument or kind of music for each
file. But the test had taken those names from the file names, which the solver sees anyway. The notes for 75401f7c leave
out the task's three sound effects.

## With the saved notes

A score is the percentage of a task's checklist points that the judge gave, counted over the items with a verdict. Each
difference is the score with the notes minus the same model's score without audio. The run in brackets is the one that
the score without audio comes from: November for exp037 and exp039, December for the others.

- **First reading:** the published scores.
- **Second reading:** without the items that the judge heard through gpt-audio-1.5, or gave no verdict on, in any of
  the grades compared for the task. That listening is unsteady, so a difference that shows only in the first reading
  does not count.

| Task | Model | With notes | Without audio | First reading | Second reading |
|---|---|---|---|---|---|
| 38889c3b | gpt-6-astra | 77.37 | 78.77 (exp052) | -1.40 | +2.55 |
| 38889c3b | gpt-6-astra | 77.37 | 70.51 (exp054) | +6.86 | +3.19 |
| 38889c3b | gpt-5.6-sol | 75.26 | 76.61 (exp037) | -1.35 | -2.55 |
| 4b894ae3 | gpt-6-astra | 79.19 | 74.04 (exp050) | +5.15 | +4.82 |
| 4b894ae3 | gpt-6-astra | 79.19 | 79.12 (exp054) | +0.07 | +4.76 |
| 4b894ae3 | gpt-5.6-sol | 76.88 | 80.82 (exp039) | -3.94 | +4.76 |
| 4b894ae3 | gpt-5.6-sol | 76.88 | 71.73 (exp051) | +5.15 | +4.76 |
| 75401f7c | gpt-6-astra | no score | 73.12 (exp052) | - | - |
| 75401f7c | gpt-5.6-sol | 58.93 | 64.10 (exp039) | -5.17 | +6.67 |

**The line.** A result is worth a second run only if every difference of the model on that task is larger than 10
points, all in one direction, in both readings. The largest here is 6.86. So the four results of 38889c3b and 4b894ae3
are "no effect shown". By the letter of the rule gpt-5.6-sol's 75401f7c is a fifth, but its score cannot be read
(below). gpt-6-astra's 75401f7c has no result.

**The second reading of 4b894ae3 shows the judge, not the mixes.** All of it comes from one item, eec14662, which asks
for a mix without digital clipping. Both answers with notes got its 2 points, and all four without got 1.18. But the
judge had measured the same peak, 0.9502, in one with notes and in three without. It gave the same number two verdicts.

**75401f7c cannot be read in the runs with notes**, because our own program did not pick the right file to judge. The
solvers made that harder: each left many files in the folder, where the earlier answers held the film alone.

- **gpt-6-astra (exp057)** delivered the film among 116 files. The program refused to choose, so no item was judged. The
  published grade shows 0.0, with 0 of 0 points. That is no score. The pre-registration calls it `grader_side`, and
  only a paid regrade with its own yes could give one.
- **gpt-5.6-sol (exp058)** left 57 files. The program took 15 films for answers: the film, a preview and the 13 source
  clips. That is more than the 10 that the judge may be shown, so 18 items got no verdict, and 3 more failed in the
  listening. The 58.93 stands on 28 of the task's 59 points.

**What is left in the second reading.** New grades took more items away from two of the tasks, as amendment 12 said they
could, so their scores without audio that it printed have changed:

| Task | Items left | Points left | Without audio, as printed in amendment 12 | Now |
|---|---|---|---|---|
| 38889c3b | 26 of 35 | 47 | 87.45 (exp037) | 87.45 |
| 4b894ae3 | 9 of 17 | 17 | 76.56 (exp039), 76.56 (exp051), 76.50 (exp050) | 81.06, 81.06, 81.00 |
| 75401f7c | 10 of 40 | 15 | 80.19 (exp039) | 70.00 |

exp057's grade of 75401f7c has no verdict on any item. Counted by the letter of the rule, it would leave nothing for
gpt-5.6-sol either. We left that grade out. The amendment does not name this case.

## With gpt-audio-1.5's own answer (exp054)

Amendment 10 asks for the difference on each task, beside the model's own spread. The second reading was registered for
the runs with notes only. Here it is an addition of ours, over the two grades of each row.

| Task | exp054 | Without audio | First reading | Second reading | What it compares |
|---|---|---|---|---|---|
| ff85ee58 | 68.33 | 54.26 (exp052) | +14.07 | 0.00 | with audio and without |
| 75401f7c | 72.46 | 73.12 (exp052) | -0.66 | -1.43 | 94 characters and nothing |
| 38889c3b | 70.51 | 78.77 (exp052) | -8.26 | -2.60 | two solves without audio |
| 4b894ae3 | 79.12 | 74.04 (exp050) | +5.08 | +0.06 | two solves without audio |

**ff85ee58.** The 14 points are more than any gap between two of gpt-6-astra's
solves without audio (below). We still do not call them an effect:

- On the 12 items that the judge decided without gpt-audio-1.5 in both grades, both answers got the same 20 of 21
  points.
- Among the others, the verdicts move both ways. The largest is e0484b24, which takes 10 of the checklist's points off
  for clipping that can be heard, 16.4 points of the score here. It took them from exp052's answer only. Without that
  item the two stand at 70.66 (exp052) and 68.33.
- exp054 lost the 5 points for the saxophone being in the mix. The reason given: "No saxophone sounds were heard in the
  30s clip." So one clip decided whether an instrument is in the song.
- The judge also saw different sets of files: three for exp052 and one for exp054.

We did not measure which verdicts are right.

## How much a score moves by itself

Differences between two solves of a task by one model, without audio:

- **gpt-6-astra:** 0.07, 0.86, 1.52 and 1.88 points on the four tasks with two scores that amendment 10 had named. A
  fifth, 2ea2e5b5, has only one, because exp047 delivered no file. The two audio tasks above moved more: 5.08 and 8.26.
- **gpt-5.6-sol:** 44 tasks. Half differ by 2.7 points or less, 40 by 10 or less, and one by 32.84. The 45th, 4c18ebae,
  has no file in exp051. Two of the 44 have an answer that holds content of the answer key, the one with 32.84 among
  them ([`answer_key_on_runner_20261225.md`](answer_key_on_runner_20261225.md)). Without those two, 39 of 42 differ by
  10 or less, and the largest gap is 14.84. The line of 10 points stands.

## What was booked

| Run | Cap | Solve | Grade | Together |
|---|---|---|---|---|
| exp054_astra_audio4 | 305 | 73.18 | 7.28 | 80.46 |
| exp057_astra_notes3 | 150 | 12.51 | 4.07 | 16.58 |
| exp058_sol_notes3 | 80 | 7.59 | 4.81 | 12.40 |

US dollars, booked by the rules of the runs and not billed. 53.74 of exp054's solve is the most that its seven calls to
gpt-audio-1.5 could have cost by those rules, which count three requests for each call. 49.03 of it is for the three
refused ones. The grade column also holds 2.00 for each run, for the text that a model wrote in the solve's own report.

## Limits

- **One solve per task and model.** Only a large effect could have shown.
- **The notes were poor.** The runs say what these notes did, not what good ones or real hearing would do.
- **The judge cannot hear either.** It asks gpt-audio-1.5, the model whose hearing is in question.
- **The answer key was within reach.** By a mistake in our setup the solvers of these runs could have read it, and so
  could those of the runs they are compared with
  ([`answer_key_on_runner_20261225.md`](answer_key_on_runner_20261225.md)). Our search found none of its content in the
  text of the answers to these four tasks. It cannot see sound or video, which is most of what the tasks ask for.
- **The scores without audio have different ages.** exp037 and exp039 are from November and ran with another list of
  models in Codex's settings. Of gpt-5.6-sol's, only exp051 matches exp058 in that.

No other audio run is approved. A new one needs its own amendment, its own cap and the owner's yes.

## What is in the folder

| File in `audio_runs_readout_20261226/` | What it is |
|---|---|
| `readout.json` | The scores, differences and spreads above. `python batch-runner/scripts/read_audio_runs.py` works them out again from the published grades, offline |
| `controls_records/` | What each solve recorded of its own settings, bookings and notes. Copied unchanged from the runs' bundles on GitHub, which expire on 2027-01-21 and 2027-01-22 |
| `stage_reports/` | The report that each solve's own pull request held, unchanged. A model wrote its text before the grade. In exp057's and exp058's reports it takes the saved notes for files that the runs made; they were an input |

`batch-runner/tests/test_the_audio_runs_readout_matches_the_grades.py` checks the numbers in the tables and most of
those in the text against the published grades, the booking journals and the controls records. It does not check the
wording or the figures from the log.
