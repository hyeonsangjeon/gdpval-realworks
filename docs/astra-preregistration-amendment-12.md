# Astra pre-registration, amendment 12: three audio tasks once more, with saved notes

Dated 2026-12-22. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 11. All of
them are unchanged. It records what the listening test of amendment 11 showed, registers two runs with the owner's
approval of both, and withdraws the approval of exp055_sol_audio4. It decides nothing about H1.

## 1. What the listening test showed

Run 51037238329 on 2026-12-22, eight of at most ten requests. The report and how to read it are in
`batch-runner/docs/run_records/audio_listening_test_20261222/`.

- **Why a file was refused.** 38889c3b's drum file was refused as it is. The same samples at the same size, with a
  correct WAV header, were accepted. By amendment 11, section 2, the header is the reason.
- **Which tasks passed.** 38889c3b, 4b894ae3 and 75401f7c. ff85ee58 was "partly" twice, with the same two clips
  swapped. Amendment 11, section 5 would allow a rerun of it, read as partial audio. It is left out by choice: the
  owner was asked about the three tasks that passed. exp055 would have solved it, so gpt-5.6-sol now gets no solve of
  it with audio or notes.
- **The good half.** The model can tell which instrument plays. 21 of 25 labels on clips with sound were right, 15 of
  15 in the three tasks that passed, and 1 of 5 on silence.
- **The bad half.** Little else in the answers followed the sound. The same drum file got 140 BPM in one request and
  100 in the next. Longer clips did get later ends, but whole files were said to end 5 to 108 seconds before they do.
  Five silent clips got instruments, a tempo and sections, and two of them events.

## 2. The owner's decision

**The rerun.** On 2026-12-22 the owner was told three things: the notes are mostly unreliable, the recommendation is to
end the audio sample here, and a rerun of the three tasks on both models would book about USD 40. The owner answered by
voice input: "다시 더 올려." (literally "raise it more again"), read as "다시 돌려" ("run it again"). The two runs were
registered on that reading without an approval, so that nothing ran on the reading alone.

**The caps.** After the registration the owner was asked whether to send the rerun of the three audio tasks on both
models with caps of USD 150 (gpt-6-astra) and USD 80 (gpt-5.6-sol), USD 230 together, with an expected booking of about
USD 33. The owner answered "보내" ("send it") on 2026-12-22 at about 15:50 UTC. That approves both runs at those caps, and
it confirms the reading "다시 돌려".

`sol_batch_controls.RUNS` and `sol_batch_grading.APPROVALS` carry the approval. Without it, `install()` and the grade
preflight refuse either run before any request.

## 3. The two runs

| Run | Model | Copies |
|---|---|---|
| exp057_astra_notes3 | gpt-6-astra | exp050_astra_ext25 |
| exp058_sol_notes3 | gpt-5.6-sol | exp051_sol_ctl25 |

Both solve 38889c3b, 4b894ae3 and 75401f7c, in the base corpus order, 92 catalogue rubric items. The ordered task ids
sha256 is `20a4b0dd56ab36d2d8430bddf0c123680f4e8cf6470197968305831e9902fc82`. exp056 is kept for the Astra 220's retry
run (amendment 9, section 4).

**The one change is the notes.** In front of each task prompt, where exp054 had its analysis, stands what
gpt-audio-1.5 wrote in the test about that task's own clips:

| Task | Request | Files the notes are on | Characters | sha256 of the note file |
|---|---|---|---|---|
| 38889c3b | 3 | its one audio file | 993 | `5df1705f3d527e63691e30bc6335a501637ce19cb60483169b4c4cc0e03d0769` |
| 4b894ae3 | 5 | its five audio files | 5,101 | `3d4f850eee84230ffb68d1e0ebd37d8040ac7c0ead3c50cfecc2bc0448fb652b` |
| 75401f7c | 6 | its one loose audio file, the music track | 1,793 | `302a1bfffa9914c46b15a2f4d3b80a73068720fbe9c0746bad7ae5cdfdfe5dc0` |

- **They are used as the model wrote them, errors included.** Nothing is corrected and nothing is left out. All seven
  notes give a wrong end, six of them by 43 seconds or more. Six give a tempo that does not fit, such as 100 BPM for the
  drum track of 38889c3b, whose task text says 140. The solver is not told which parts are wrong.
- **What we add.** The file's name in place of the clip's number, the two marker lines that exp054's analysis had, and
  one fixed sentence above the notes: "Notes from another model that listened to this task's audio files: times are
  approximate, and exact positions must be measured in the files." The JSON is laid out again with two-space indents,
  which changes no value, spelling or order.
- **What the notes leave out.** 75401f7c's text also names three sound effects. The catalogue does not list them, so
  they must be inside the task's zip file. gpt-audio-1.5 was never sent them, and the fixed sentence does not say so.
- **Both models read the same bytes.** The files are in `batch-runner/experiments/listening_notes_20261222/`.
- **No solve request goes to gpt-audio-1.5.** The runs have no preprocessor, and `install()` refuses one. The judge
  still asks that model when the runs are graded. The Sol 220's grades of these three tasks sent it 28 requests.

**What refuses, and what is recorded.** `sol_batch_controls.RUNS` pins the three sha256. `install()` refuses either run
if its entry has lost its notes (`sol_batch_registry_invalid`). It reads the files before the first attempt and refuses
the run if one is missing or changed (`sol_batch_listening_notes_unverified`). The runner refuses a task without a note
(`sol_batch_listening_note_missing`). In the controls record, every attempt that started names its note by sha256 and
number of characters. Step 2's published rows do not show the notes, so the controls record is kept with the readout.

## 4. What is read

Each task and model is read on its own. There is no pooled statistic.

**The scores without audio.** These are on main today, all by the same judge settings and rubric. The last column is
the second reading, explained below:

| Task | Model | Run | Score | Without the items the judge listened to |
|---|---|---|---|---|
| 38889c3b | gpt-5.6-sol | exp037_sol_first25 | 76.61 | 87.45 |
| 4b894ae3 | gpt-5.6-sol | exp039_sol_next98 | 80.82 | 76.56 |
| 4b894ae3 | gpt-5.6-sol | exp051_sol_ctl25 | 71.73 | 76.56 |
| 75401f7c | gpt-5.6-sol | exp039_sol_next98 | 64.10 | 80.19 |
| 4b894ae3 | gpt-6-astra | exp050_astra_ext25 | 74.04 | 76.50 |

gpt-6-astra's 38889c3b and 75401f7c are in exp052_astra_rest88, which is not graded yet. exp054_astra_audio4 is not
graded yet either and is read as amendment 11, section 1 says. gpt-audio-1.5 heard nothing in its 38889c3b and
4b894ae3, so those two scores join this table as scores without audio.

**First reading.** The published score with the notes minus the same model's published score without audio. Where a
model has more than one score without audio, every difference is given.

**Second reading, fixed now.** The same differences without the rubric items that the judge heard through gpt-audio-1.5
(`audio_judge` in an item's `tools_used`). An item heard in any of the grades compared for a task is left out of all of
them, and so is an item without a verdict in any of them. The score is the points awarded out of the points possible on
the items that stay. So far the judge heard 7 of 38889c3b's 35 items, 6 of 4b894ae3's 17 and 12 of 75401f7c's 40, and
gave no verdict on 2 more items of 38889c3b and 1 more of 4b894ae3. If a new grade adds an item to either group, that
item leaves every score of the task, and the last column above changes with it.

The reason is that this listening is unsteady. The three scores of 4b894ae3 span 9 points. Two verdicts make that gap:
without the items a48a6056 and 343647c5 the scores are 78.90 (exp039), 78.85 (exp050) and 78.90 (exp051). The delivered
files contradict both verdicts. exp050's mix lost points for silence at its start, but its sound starts within 0.2
seconds. exp051's lost points for slowing down after 15 seconds, but its first 30 seconds are sample for sample those of
exp050's, which passed.

A difference that shows only in the first reading rests on that listening and is not called an effect of the notes.

**What one run per task can show.** Sol has solved 45 tasks twice without audio (exp049 and exp051 against the Sol
220). One pair is left out, because exp051 delivered no file for 4c18ebae. Of the 44 that have both scores, half differ
by 2.7 points or less, 40 by 10 or less, and one by 33. So a difference of up to 10 points is not called an effect.

- **The rule.** A result is called worth a second run, and not proof, only if every one of the model's differences on
  that task is larger than 10 points, all in the same direction, in both readings. Any other result is reported as no
  effect shown.
- **Single items.** In 4b894ae3 one 2-point item is 8 to 11 points. So a difference larger than 10 points is shown with
  the items that make it, and one that rests on a single item is named as such.
- **No file.** A solve that delivers no file has no difference. It is reported by its outcome class (pre-registration,
  section 6).
- **gpt-6-astra.** There is no such figure for it yet (amendment 10, section 6). The same 10 points are used. They stay
  when exp053's grade gives it a figure, which is then reported beside them.

The runs cannot show a small effect. If no difference shows, that does not mean that audio does not help, because these
notes are unreliable: all seven ends are wrong, six of the seven tempos do not fit, and most of the rest is unchecked.

## 5. Money

The formula is amendment 10's: booked solve per task x 3 tasks x 1.3, plus the attempt reserve, plus the grading
reserve, rounded up to the next USD 5. There are no preprocessing calls to book. Each approved cap is the formula's sum
plus one more attempt reserve, rounded up the same way.

- **Solve per task.** gpt-6-astra: (95.85844753 + 118.13552368) / 45 = 4.7554, from exp048 and exp050. gpt-5.6-sol:
  (38.31708846 + 55.03937817) / 45 = 2.0746, from exp049 and exp051.
- **Attempt reserve.** The profiles' usual 60 and 30.
- **Grading.** The Sol 220's grades of these three tasks booked 9.5162495 at November's list prices
  (`list_long_context`). The new grades book on `tenant_observed_20261126`, where the same settled requests come to
  3.5750. Two failed requests on 38889c3b stay at what they booked then (0.40806 and 0.34794), so the sum is 4.33. That
  x 1.3 + 2.00 = 7.63, so 10 for each run. Amendment 9's rate per rubric item gives 10 too: 0.06559 x 92 x 1.3 + 2.00 =
  9.84.

| Run | Solve figure | Formula's sum | With one more attempt reserve | Approved cap | Solve budget | Grading reserve | Attempt reserve | Attempts start while booked solve <= |
|---|---|---|---|---|---|---|---|---|
| exp057_astra_notes3 | 18.55 | 88.55 | 148.55 | USD 150 | 140 | 10 | 60 | 80 |
| exp058_sol_notes3 | 8.09 | 48.09 | 78.09 | USD 80 | 70 | 10 | 30 | 40 |

**The expected booking is about USD 29:** 14.27 and 6.22 for the solves and 4.33 for each grade. Each grade also books
the narrative allowance of 2.00, which makes about USD 33. The USD 40 of section 2 counted the grades at November's list
prices.

**The two caps come to USD 230.** They decide whether an attempt or a judge request may start, and they are not a
forecast. A cap is still not a hard stop. An attempt that has started is not stopped for money, and each of its
sub-agent threads books one more attempt reserve (amendment 10, section 7). So one attempt with three threads books more
than its run's whole cap, and the grade then needs a new approval.

**The line has room for one lost attempt.** An attempt that reports no usage books the whole attempt reserve. If a
turn's first request is refused for rate (HTTP 429), the attempt is one of these, although the refusal is not billed.

- **The caps this file first gave.** The formula alone gives USD 90 and USD 50. With those, attempts start only while
  booked solve is at most 20 and 10, so one such attempt, or one sub-agent thread, would have closed the gate. The added
  reserve makes room for one, at the same expected booking.
- **One such attempt or thread.** The gate stays open, so the lost attempt's retry and the later tasks can start.
  Together with the run's whole solve figure it books 78.55 and 38.09, still within the lines of 80 and 40.
- **A second one closes the gate.** The task's retry and every later task are then refused, so `max_retries: 3` does not
  help, and those tasks stay unsolved unless the owner approves more. That is a booking-rule stop and is reported as
  one.
- **How often.** Neither an attempt without usage nor a sub-agent thread occurred in the 95 attempts of P1 to P2b, whose
  largest bookings were 11.00 (gpt-6-astra) and 5.47 (gpt-5.6-sol). In the Sol 220, 3 of the 220 first attempts booked
  the whole reserve, all three refused at peak load.

## 6. Order

1. exp057's solve starts after exp053's solve has ended, and exp058's after exp057's. No two solves run at once.
2. exp058 shares the judge's deployment, so its solve never runs beside a grade.
3. The two grades come after exp052's and exp053's, exp057's first, one at a time, each after a dry run. exp054's grade
   keeps its place after exp052's.
4. The pre-registration's stop rules (section 11) apply to each run as they did to P2b's.

## 7. exp055_sol_audio4 is withdrawn

The owner approved exp055 on 2026-12-21 at USD 260. Amendment 11 held it, because it would send gpt-audio-1.5 the same
files that exp054 saw refused. exp058 replaces it. Its approval is withdrawn in `sol_batch_controls.RUNS` and
`sol_batch_grading.APPROVALS`, so `install()` and the grade preflight refuse it. It never ran and spent nothing.
exp054's approval stays, and its results are read as amendment 11 says.

## 8. Disclosures

- These rules were written after the notes, their errors and every score in section 4 were known.
- The labels in the notes are right, but the test took them from the file names, which the solver sees anyway.
- Sol's scores from exp037 and exp039, 4b894ae3's 80.82 included, come from November's Sol 220 run, which had the
  eight-model Codex catalog. Only exp051's 71.73 has exp058's single-slug one (amendment 10, section 7).
- The notes were written about MP3 copies of the whole files. The solver gets the task's own files, as before. Three of
  the seven are cut off in the dataset itself, for the solver as for the listener (amendment 11, section 2).
- The judge, its prompt and its own listening are unchanged.
