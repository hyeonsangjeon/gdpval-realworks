# Astra pre-registration, amendment 10: the audio sample

Dated 2026-12-21. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 9
(`docs/astra-preregistration-amendment-1.md` to `-9.md`, dated 2026-12-18 to 2026-12-21). All of them are
unchanged. This amendment adds a small measurement beside the Astra 220 completion. It changes no rule,
statistic, threshold, panel, booking basis or earlier run, and it decides nothing about H1.

## 1. The owner's request

Four of the 220 base-corpus tasks give the solver audio reference files. On Foundry, gpt-6-astra and
gpt-5.6-sol take text and images, not audio. Every Codex solve since exp033, the Sol 220 and every Astra run
included, met those files only as bytes in the working directory. The models could still open them with tools,
but neither heard them. exp012 to exp027 ran on other execution modes with gpt-audio-1.5 in front. Since
PR #844, `sol_batch_controls` has refused any preprocessor on the Codex path, because preprocessor calls
bypassed the USD gate.

On 2026-12-21 the owner asked: "오디오를 붙였을 때의 점수만 파이프라인 하나 돌려보자", that is, run both
models on those tasks with the audio attached and compare the scores. The cap in section 4 was put to the owner
with this registration. The owner answered "보내" (09:16 UTC).

## 2. The four tasks

These are the base-corpus tasks whose catalogue reference files include an audio file
(`core/audio_analyzer.AUDIO_EXTENSIONS`), in the base corpus order. The order comes from
`grading_configs/regrade_exp003_v2_sol_max_score_excluded.yaml`, as in amendment 9. The video task a941b6d8
has no audio file and is not among them.

| Task | Occupation | Audio reference files (bytes, on the Hub) | Analyzer calls | Rubric items |
|---|---|---|---|---|
| 38889c3b | Audio and Video Technicians | 1 wav (33,554,432) | 1 (one request) | 35 |
| ff85ee58 | Audio and Video Technicians | 2 wav (32,140,902; 22,031,470), 1 mp3 (1,094,950) | 3 (one per file) | 36 |
| 4b894ae3 | Audio and Video Technicians | 5 wav (2 x 33,554,432; 3 x 58,752,102) | 2 (three files skipped) | 17 |
| 75401f7c | Film and Video Editors | 1 mp3 (5,302,229) | 1 (one request) | 40 |

- Ordered task ids sha256: `cf28e606290cd800e31ce485b56bd3671b51276832cc47a80af33afc5e9f6951`.
- Catalogue rubric items: 128.

The analyzer sends all of a task's audio files in one request when their base64 total is at most 50 MB.
Otherwise it sends one request per file, and it skips any file over 50 MB in base64. The three 58,752,102-byte
files of 4b894ae3 are about 74.7 MB in base64, so gpt-audio-1.5 hears only that task's two smaller files. The
analyzer makes 7 calls over one pass of the four tasks: 1 + 3 + 2 + 1.

## 3. The two runs

| Run | Model | Copies | Its earlier solve of the four, without audio |
|---|---|---|---|
| exp054_astra_audio4 | gpt-6-astra | exp050_astra_ext25 | exp050 (4b894ae3) and exp052 (the other three) |
| exp055_sol_audio4 | gpt-5.6-sol | exp051_sol_ctl25 | the Sol 220 (exp042's composite); exp051 also solved 4b894ae3 |

Each run is its source's file with its own identity, the four tasks, and one addition:
`condition_a.preprocessors`, exp013's audio analyzer copied byte for byte. That analyzer uses gpt-audio-1.5,
gets the `has_audio_files` trigger, is injected as a prompt prefix, and receives the task instruction. The
model, prompt, Codex version, held catalog, reasoning effort, window, booking bases and Sol judge are the
source's. exp055's held catalog is exp051's single-slug one, where the Sol 220 ran with the eight-model one, so
its experiment file records `changed: [preprocessors, codex_catalog]` (section 7). The audio files stay in the working directory as before. The only difference is gpt-audio-1.5's JSON
analysis placed in front of the task prompt.

`sol_batch_controls.RUNS` pins the list's sha256,
`390b2be25785e5cdcd84253cf212d46aaccb13da8b254f1d48a7f4d8f3f426dd`. The digest is taken over canonical JSON
(sorted keys, no whitespace). install() allows that list on these two approved runs only. Any other list, and
the same list on any other run, is still refused with `sol_batch_preprocessors_refused`.

## 4. Money

**What one audio call books.** A preprocessor call reaches the run's ledger as a `preprocessing` row of
gpt-audio-1.5. The run's booking basis cannot price that model, and gpt-audio-1.5 has no Azure retail meter. The
gate books it against that model's worst case:

- **Input:** 128,000 tokens, the model's request limit on Foundry's model list
  ([Foundry Models sold directly by Azure](https://learn.microsoft.com/en-us/azure/foundry/foundry-models/concepts/models-sold-directly-by-azure)).
- **Output:** 4,096 tokens, the analyzer's `max_completion_tokens`.
- **Price:** the repo's audio stand-in, USD 40 and 80 per million tokens. This is the stand-in the grade side
  already uses for gpt-audio calls.
- **Requests per call:** three. Step 2's typed client keeps the openai SDK's default of 2 retries, and the row
  records the call, not each request.

That gives `PREPROCESSING_CALL_BOUND_USD` = 3 x (128,000 x 40 + 4,096 x 80) / 1,000,000 = 16.34304. A row
still reserved, refused, abandoned or settled without counts books that bound. A settled row with its reported
input tokens books 3 x (input x 40 + 4,096 x 80) / 1,000,000 (`preprocessing_row_usd`), still a bound. The 7
calls of one pass book at most 114.40128. Real cost is far lower: the Sol 220's grade metered its gpt-audio calls
at about USD 0.03 each. The rows count in the gate's spend and in each task's published `budget_metrics`, so
relay legs and the grade side carry them as they carry every other row.

**Each task's audio pass is admitted whole, before it goes out.** Step 2 runs a task's preprocessors before the
gate admits that task's attempt, on every attempt and every infra retry. install() therefore puts the ledger's
preprocessing reservations behind `SolBatchSession.admit_preprocessing`. `RUNS` pins each task's calls per pass
(`AUDIO_SAMPLE_CALLS`: 1, 3, 2, 1, the analyzer's rule on the committed sizes). A pass's first call goes out only
while booked spend plus that many call bounds is at most the run's admission line; the pass's other calls follow
that decision. A refused pass sends nothing, so the analyzer returns no analysis and that attempt runs without
audio (its observation reads `empty_result`). A later call of an admitted pass is refused on its own only if the
ledger cannot be read, the context window mismatched, or the call would take spend past the solve budget. An
admitted pass never takes booked spend past the line, and the line sits one attempt reserve below the solve
budget, as for every attempt the gate admits.

**What reached the prompt is counted per attempt.** A refused pass sends nothing, but an attempt can still start
on part of its audio: an admitted call can fail at the provider (after the SDK's two retries) or come back empty,
and a later call refused on an unreadable ledger leaves the rest of the pass sent if the ledger reads again by
admission. In a per-file pass with any call heard, the analyzer drops the missing files, returns the rest, and
step 2 records the observation as `success` (a one-call task with its call lost reads `empty_result`). So when an
attempt reaches the runner, `SolBatchSession.note_audio_heard` counts the analyses at the head of its prompt:
the one analysis of a one-call task, or the keys naming an audio file in the per-file object of ff85ee58 and
4b894ae3. It writes the count, the expected count (the task's calls per pass), the block's sha256 and the time
to the controls record's `audio_heard` list, and prints "[sol-batch] <task> attempt N: audio heard on H of E
analyses (partial or no audio)" when H is short. The attempt still runs: refusing it would lose the task from both
comparisons, and section 6 reads it as what it was.

Every decision is written to the controls record's `preprocessing` list (task, attempt in the leg, call id, call n
of the pass, spend before, refusal). When the leg closes, each entry gets its row's booking, and the summary gets
`preprocessing_usd`, so `this_leg_spend_usd` is the attempts' `booked_usd` plus `preprocessing_usd` whenever every
attempt's booking was recorded (an attempt with `booking_error` has rows that no entry names). Admitted passes print
"[sol-batch] <task> audio pass admitted: N calls; solve spend at most X", which the hard-kill recovery rule
(`SolRun.prior_lineage_spend_usd`) reads as a cumulative figure; the lost-booking rule (`lost_booking_usd`) adds
a task's audio calls, which no attempt line holds. A run registered with the list whose prepared condition names
no preprocessors is refused (`sol_batch_preprocessors_missing`).

**The attempt reserve** is the profile's usual one, 60 (Astra) and 30 (Sol), as for every other run.

**The caps.**

- **Solve, Astra:** P2 and P2b's booked solve per task (exp048 95.85844753 + exp050 118.13552368 for 45
  tasks), x 4 x 1.3 = 24.73, plus the 7 calls' 114.40 = 139.13.
- **Solve, Sol:** exp049 38.31708846 + exp051 55.03937817 for 45 tasks, x 4 x 1.3 = 10.79, plus 114.40 =
  125.19.
- **Grading:** the Sol 220's Sol-judge grades of the same four tasks booked 12.610784 in its committed combined
  USD journals: 11.854784 settled, plus two failed requests on 38889c3b (0.40806 and 0.34794) booked as spent.
  That x 1.3 + 2.00 = 18.394, reserve 20 for each run.
- **Ceiling:** the owner approved USD 305 and USD 260, sized under the first version of this registration
  (below). The formula (solve figure + attempt reserve + grading reserve, rounded up to the next USD 5) now gives
  220 and 180. The approved ceilings stand; the room above the formula pays for the audio passes of infra
  retries, which the admission line bounds pass by pass.

| Run | Ceiling | Solve budget | Grading reserve | Attempt reserve | Attempts start while booked solve <= |
|---|---|---|---|---|---|
| exp054_astra_audio4 | 305 | 285 | 20 | 60 | 225 |
| exp055_sol_audio4 | 260 | 240 | 20 | 30 | 210 |

The two together come to USD 305 + USD 260 = USD 565. That is the booked ceiling, not a forecast. At P2 and
P2b's rates the two solves book about 19 and 8 before their audio rows. Real audio spend is cents. The two
grades should cost about 12 each. These runs sit outside the Astra plan's USD 3,000 ceiling, which covers the
plan's own stages.

**Review before any spend.** The first version of this registration booked every audio row at the bound and
covered audio calls by raising the attempt reserve to 142 and 112. A review on 2026-12-21, before any dispatch,
found that preprocessing runs before admission, on every attempt and infra retry, so booked spend could pass the
ceiling, and that a Codex turn reporting no usage would book the raised reserve. This version replaced that with
admission behind the gate. A second review the same day found that a multi-call task could be admitted part-way,
and that the recovery rules and the record did not count the audio rows; this version admits each pass whole and
records and prints its bookings. The approved ceilings did not change.

## 5. Operational order

- exp054's solve starts after exp052's solve ends and before exp053's, and exp055's solve follows it. No two
  solves run at once.
- exp055 shares the judge's deployment, so its solve never runs beside a grade. exp052's grade waits for it.
- After that, exp053's solve and the grades run as amendment 9 orders them, with exp054's and exp055's grades
  after exp052's, one grade at a time.
- Each grade runs a dry run first, then the paid grade.

## 6. What is read

Each task is read on its own. There is no pooled statistic.

- **The difference.** For each model and task: score with the audio analysis minus the same model's earlier
  score without it.
- **Noise.** Each difference is compared with the same model's run-to-run spread on tasks solved twice without
  audio:
  - Sol: exp049 and exp051 against the Sol 220 on the 45 tasks they share.
  - Astra: exp047_astra_fixed5 against exp052 (2ea2e5b5) and exp053 (the other four), five tasks, once
    exp053 is graded. Until then Astra's differences carry no noise figure.
- **What counts as an effect.** A difference inside that spread is not called an effect.
- **Was the audio attached.** For each task, the attempt whose result is graded decides. Its preprocessor
  observation (`status`, `matched_file_count`, `analysis_chars`, `analysis_sha256`) is joined to the
  `audio_heard` entry with the same `analysis_sha256` across the run's controls records (both absent when no
  analysis arrived; among several, the latest by `at_utc`). That entry's `analyses_heard` of
  `analyses_expected` is what reached the prompt, shown with its attempt's `preprocessing` entries. No match (a
  record not written, or a one-call reply that quotes the analyzer's close marker, so the block is cut there)
  is reported as unknown and not read as an audio solve. An observation's `success` is not enough on its own: it
  holds whenever any analysis arrived.
  - All expected analyses heard: read as an audio solve.
  - None heard: reported as such and read as a no-audio solve.
  - Some but not all heard: reported as partial audio, naming the count and any refused or failed call, and
    not read as an audio solve.
  - 4b894ae3 is heard on at most two of its five files (section 2); its full count is those two.

## 7. Disclosures

- Four tasks are a sample. With these four, the run can show a large audio effect or the absence of one. It
  cannot estimate a small effect.
- Sol's no-audio scores come from November's Sol 220 run; Astra's come from this week's exp050 and exp052. The
  Sol comparison spans five weeks of deployment drift.
- gpt-audio-1.5 hears only two of 4b894ae3's five files (section 2).
- exp055 copies exp051, whose held Codex catalog is `sol_single_slug`. The Sol 220 (exp037 to exp040) ran with
  the eight-model catalog. Sol's comparison therefore also spans that catalog change; exp049 and exp051 ran
  with the same change, so the Sol noise figure (section 6) carries it too.
- The preprocessing booking is a bound, not a measurement. The run's booked solve spend overstates its real
  cost by up to about 114 per pass of the four tasks; retried passes add more, up to the admission line
  (225 / 210) in all.
- On both runs' bases (Astra's list basis and Sol's tenant basis, both tiered), each sub-agent thread a Codex
  turn spawns books one more attempt reserve (`sub_agent_bound_usd`: 60 on exp054, 30 on exp055), beyond the one
  the admission line leaves room for. So booked spend can pass the solve budget by that much per thread. That
  predates this amendment and is the same for exp047 to exp053; this amendment does not change it.
- The judge, its prompt and its own audio perception of deliverables are unchanged.
