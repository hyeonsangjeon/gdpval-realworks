# Astra pre-registration, amendment 11: the audio inputs, and a listening test before any rerun

Dated 2026-12-22. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 10. All of
them are unchanged. It records what exp054_astra_audio4 showed about its audio inputs, holds exp055_sol_audio4, and
registers a listening test of at most ten requests. It changes no score, cap, statistic or earlier run.

## 1. What exp054 showed

exp054 solved its four tasks (run 50975833136). Its log shows what gpt-audio-1.5 answered:

| Task | Files sent | Accepted | Completion tokens | Under amendment 10, section 6 |
|---|---|---|---|---|
| 38889c3b | 1 | 0 | none | none heard: read as a no-audio solve |
| ff85ee58 | 3 | 3 | 12, 336 and 72 | all heard |
| 4b894ae3 | 2 of 5 | 0 | none | none heard: read as a no-audio solve |
| 75401f7c | 1 | 1 | 15 | all heard |

- The three refused requests ended in `BadRequestError`. The log keeps no reason.
- "Heard" in amendment 10 means that an answer arrived. Three of the four answers had 12, 15 and 72 tokens, and
  75401f7c's put 94 characters in front of the solver, markers included. That is too little to describe a track. Its
  score difference will be reported with those 94 characters beside it and not called an audio effect.
- The four answers came from one prompt. Their lengths suggest that the prompt, and not only the files, needs a
  change. The test below changes both together and does not separate their effects.

## 2. The files

The three refused files are cut off in the public dataset itself (`openai/gdpval` at `11e7900c`). Each is exactly
33,554,432 bytes, while its WAV header promises more:

| File | Task | Seconds the header promises | Seconds in the file |
|---|---|---|---|
| DRUM REFERENCE TRACK.wav | 38889c3b | 137.1 | 116.5 |
| State of Affairs_STEM_BASS.wav | 4b894ae3 | 204.0 | 116.5 |
| State of Affairs_STEM_ACGTRS.wav | 4b894ae3 | 204.0 | 116.5 |

- No other reference file has that size. One expert answer does: `PrivateCrypMixV2.zip` of 0e386e32.
- Why they were refused is open. The wrong header is one reason; a size limit is another, because a 32,140,902-byte
  WAV with a correct header was accepted. But two records from July show answers for 38889c3b's file and for at least
  one of 4b894ae3's two, the same bytes, over an older Azure client
  (`tasks/0701_wednesday/sandbox_ab_smoke_pr57.json`, `tasks/0707_tuesday/sandbox_multimodal_capstone_pr57.json`).
  Requests 1 and 2 of the test are read together: the first refused and the second accepted means the header; both
  refused means something the two share, such as the size, unless the message names it; the first accepted means that
  the file is not the reason.
- An earlier dataset revision (`a3848a2a`) lists the complete drum track, 39,497,250 bytes. The two stems are shorter
  there, not longer. This plan keeps the current files, cut-off ones included, because every run so far solved these
  tasks from them. Comparisons between those runs stand.

## 3. The repair

`batch-runner/audio_listening_copies.py` decodes whatever sound a file holds and writes a stereo MP3 (192 kbit/s,
48 kHz). All five files of 4b894ae3 then fit one request, where amendment 10 could send two. Nothing is added: a
cut-off file gives a cut-off copy. The copies are for listening only. The solver's working directory keeps the task's
own files.

## 4. The test

`batch-runner/scripts/probe_audio_listening.py`, run by `.github/workflows/audio-listening-probe.yml`. At most ten
requests to gpt-audio-1.5, with no SDK retry:

1. 38889c3b's file as it is, with exp054's prompt.
2. The same samples with a correct header, at the same size, with the same prompt.
3. Requests 3 to 6: one per task, with five numbered clips and a new prompt. The task's own clips are its whole
   copies. Where a task has fewer than five, the loudest 30 seconds of other tasks' files fill up. The prompt lists
   five labels in alphabetical order, and the model must say which clip is which. No clip stands at its label's place
   in the list.
4. Request 7, the control: 4b894ae3's request with five silent clips. gpt-audio-1.5 refuses a request without audio,
   so a control without any would not be answered.
5. Requests 8 to 10: the control once more if it got no answer, then tasks, once at most each. First those that were
   not measured, then cut off, unreadable, partly and failed. A refused request is not repeated.

Our own words give no file name and no clip length. The task texts of 38889c3b, ff85ee58 and 75401f7c name their
files, and ff85ee58's says what each holds, but no words say which clip is which.

**A clip is right** when the answer says that it can hear it and gives it the right label, and no other clip has that
label. **A task passes** when all of its own clips are right and at least three of the five are.

**An answer is one of seven things.** Passed, partly (some of its own clips are right) and failed speak about
hearing. Not measured (a 408, 409, 429, 5xx, a timeout or a lost connection), refused, cut off and unreadable (no
JSON object) do not. From JSON that is broken, the labels are read where they can still be found. Of a task's two
answers the one that passed counts, otherwise the one with more own clips right, and only its notes are used. An
answer may use 4,096 tokens, and 8,192 for 4b894ae3's five whole clips.

**The control.** At least three right labels on silent clips void the run: the labels could then be had without
hearing. A finished reply to silence without a JSON object counts as a control too, with the labels its words name.
Without a control that was answered no repeats go out.

**The odds.** A blind guess gets three or more of five in 9% of tries. It gets all of a task's own clips and three of
five in 6% (one own clip), 2% (three) and 1% (five), and partly in 14%, 45% and 62%. So "partly" is weak evidence.
Except in 4b894ae3, a task's own clips are longer than the others, and its text says what they hold. A model that
only notices length passes in 29% (one own clip) and 17% (three) of tries. A task that needed its repeat had two
tries.

**What passing does not say.** The model told the clips apart. When it says a clip ends is reported beside the real
length and decides nothing. Tempo, key, sections and events are not checked by the rule. Before a rerun is proposed,
they are compared with the measured loudness of the clips (`dbfs_per_10_seconds` in the report) and with what the
task's own files show, and what does not fit is reported with them.

**Stopping.** After a request without an answer the probe waits, for as long as the service asks and at most two
minutes. It stops at a 401, 403 or 404, and at two requests in a row without an answer. One paid run is registered.
It counts from its first answer to requests 3 to 10; a run without one may be sent again.

## 5. What the result decides

- A rerun puts the notes on a task's own right clips in front of the solver as saved, with the file names filled in,
  instead of asking gpt-audio-1.5 again. Both models then read the same notes. The notes say that times are
  approximate and that exact positions must be measured in the files.
- Only tasks that passed are read as audio solves. A task with some right clips is reported as partial audio, as in
  amendment 10. A task that failed is left out of a rerun. A task without an answer that speaks about hearing is
  undecided and named as such.
- If every task has an answer that speaks about hearing and none passed, the audio sample ends here, and the owner is
  told that gpt-audio-1.5 did not tell these clips apart. If the control voids the run or never got a finished reply,
  the run decides nothing. A second paid run needs the owner's yes.
- No rerun starts from this file. It needs its own amendment, its own cap and the owner's yes.
- The report is committed under `batch-runner/docs/run_records/` after the run, because GitHub deletes artifacts.

## 6. Money

The owner answered "고쳐서 다시" on 2026-12-22 to repairing the files and first trying them for about USD 1. One pass
over the four tasks is about 28 minutes of sound, about 17,000 audio tokens.

| | At the repo's audio stand-in price | At OpenAI's list price |
|---|---|---|
| USD per million tokens | 40 in, 80 out | audio in 32, text in 2.50, text out 10 |
| Seven requests, answers of 1,500 tokens | about USD 1.9 | about USD 0.8 |
| Every repeat used and every answer at its limit | about USD 6 | about USD 1.7 |

gpt-audio-1.5 has no price in the repo's table and no Azure retail meter, so both columns are estimates. The report
keeps the token counts.

## 7. Order

- exp055_sol_audio4 is held, because it would send the same refused files. The hold is kept by hand: its approval in
  `sol_batch_controls.RUNS` is unchanged, so nobody may dispatch it from this plan's order.
- exp053_astra_rest87's solve started before exp055's, not after it as amendment 10, section 5 has it. exp052's grade
  no longer waits for exp055. The listening test runs while no grade does, because grades use the same deployment.
- exp054's results stay as they are and are read by amendment 10's rule, with the sentence on 75401f7c in section 1.
