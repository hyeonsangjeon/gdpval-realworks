# gpt-6-astra on all 220 tasks: the record

Dated 2026-12-24. This is the record behind the dashboard entry `exp059_astra_full220`. exp059 is not a run. It reads
five runs as one measurement. The rules were fixed in `docs/astra-preregistration.md` and its amendments, and this file
changes none of them and no published score.

**Corrected on 2026-12-25.** By a mistake in our own setup, the answer key lay on the machine that the models worked on.
Four of gpt-5.6-sol's answers hold content of it. That the model read it there is very likely, but we did not see it.
And neither model's main session was offered a web search. The passages that changed say so with this date: in "In
short" and in sections 3, 7, 9 and 10. Section 9 also has a remark in brackets about the two figures of -1.31, and
section 14 has a new line and a new link. No score and no figure of a table changed. The evidence is in [a record of its
own](answer_key_on_runner_20261225.md).

**In short**

- Between 18 and 24 December 2026 the AI model gpt-6-astra worked on all 220 tasks of GDPval, OpenAI's public set of
  work tasks. Another AI model, gpt-5.6-sol, marked the answers.
- **gpt-6-astra scored 84.49 out of 100 on the 205 tasks that have a score.** Counted as 0, the 15 tasks without a
  score bring the average over all 220 to 78.73.
- **Seven of those zeros can only make the 78.73 too low, and we do not know by how much.** For these 7 tasks gpt-6-astra
  handed in files, but our grader gave no score. By our rules these zeros are our grader's. The other 8 tasks ended
  without files.
- **Some of the 205 scores were given without a file that the checklist asks for.** Our grader had kept it from the
  judge. We found this in 14 answers of gpt-6-astra and in 5 of gpt-5.6-sol (section 9).
- **Beside gpt-5.6-sol**, which did the same 220 tasks in November: on the 202 tasks that have a score for both,
  gpt-6-astra got 2.04 points less on average (84.48 against 86.52). We had set no threshold for this comparison, so it
  decides nothing.
- **Almost all of that difference lies on 37 tasks where gpt-6-astra wrote that it could not reach the web.** On the
  other 165 the two are level. We looked at this after we had seen the scores (section 9).
- **Corrected on 2026-12-25: part of that difference rests on content of the answer key.** We had left the key (the
  checklists, and quotes from the official answers) on the machine that the models worked on, and their commands could
  read it. Nothing told them not to. That was our mistake. We found content of it in four of gpt-5.6-sol's answers, and
  in none of gpt-6-astra's. Without these four tasks gpt-6-astra got 1.31 points less, not 2.04. This record had also
  said that we found no word from gpt-5.6-sol about a missing web. It does say so, on 13 tasks. Neither model's main
  session was offered a web search (sections 7 and 9).
- **Do not compare the two averages over all 220** (78.73 against 83.71). The plan was to set them side by side. When
  the scores were in, we found that this is not even-handed: five of our grader's 7 zeros hit only gpt-6-astra.
  gpt-5.6-sol has a score on those five tasks.
- Twelve tasks ended when a request to Azure broke off, timed out or was refused. Our rules count that as Azure's loss,
  so they were solved once more. Without that retry gpt-6-astra has 195 scores, 84.62 on average, and 75.01 over all 220.

**Words used here**

| Word | Meaning |
|---|---|
| Task | A piece of office work with a checklist. The model gets the text and the files, works alone for at most 30 minutes and hands in files. |
| Judge | gpt-5.6-sol. It reads the files that were handed in and marks every item of the checklist. |
| Our grader | The program around the judge. It picks the files the judge reads, turns them into text and pictures, and adds up the marks. |
| Score | The points a task got, as a percentage of the points on the items that got a mark. |
| Azure | Microsoft's cloud. Both models and the judge ran there. |
| Codex | The command-line program that the models work through. It reads and writes files and runs commands. |
| First attempt, retry | Every task was solved once. The twelve that ended when a request to Azure broke off, timed out or was refused were solved once more. The new answer counts, whatever it scored. |
| Difference | gpt-6-astra's score minus gpt-5.6-sol's, averaged over the tasks. |
| Lower bound | The true average difference on tasks of this kind lies above this with about 95% confidence. It covers no other source of error. |
| Booked dollars | What our own cost check counts to keep a run inside its limit. It is not the bill. |

## 1. What was run

| Run | Tasks | Left files | Have a score | Worked on, December (UTC) | Judged, December (UTC) |
|---|---|---|---|---|---|
| exp048 | 20 | 19 | 19 | 18 and 19 | 19 |
| exp050 | 25 | 24 | 24 | 19 and 20 | 20 |
| exp052 | 88 | 75 | 72 | 21 and 22 | 22 and 23 |
| exp053 | 87 | 82 | 80 | 22 | 23 |
| exp056, the retry | 12 | 12 | 10 | 24 | 24 |

- exp048 and exp050 were solved for an earlier test (amendments [6](../../../docs/astra-preregistration-amendment-6.md)
  and [8](../../../docs/astra-preregistration-amendment-8.md)). Section 3 says how it ended. Their 45 tasks are harder
  than the rest: an older model, gpt-5.4, had scored below 85 on each. exp052 and exp053 hold the other 175 tasks in
  their usual order. Together the four runs hold each of the 220 tasks once.
- The model's working folder had no network, in any run and for either model. Section 7 says more.
- All five runs had the same version of Codex (0.147.0), the same prompt, the same 30-minute limit and the same setting
  for how much the model thinks (`max`). The judge had the same instructions and checklists every time. A check that
  one and the same grader marked all five runs passed.
- Our records show no answer from another model than the one we asked for. All five runs were checked for it.

## 2. The scores

| Average | gpt-6-astra, first attempts | gpt-6-astra, with the retry | gpt-5.6-sol, first attempts | gpt-5.6-sol, with its retry |
|---|---|---|---|---|
| over the tasks with a score | 84.62 (195 tasks) | 84.49 (205 tasks) | 86.30 (203 tasks) | 86.46 (213 tasks) |
| over all 220, a task without a score as 0 | 75.01 | 78.73 | 79.63 | 83.71 |
| over all 220, items without a mark as 0 too | 74.84 | 78.56 | 79.00 | 83.07 |

- **Read the second and third lines with section 4 beside them.** They hold zeros that our grader gave to answers that
  nobody marked: 7 for gpt-6-astra with the retry, 2 for gpt-5.6-sol. So 78.73 is too low by an unknown amount, and the
  two models are not treated alike.
- The two averages of the first line are not over the same tasks, because each model lacks a score on different ones.
  Section 3 compares task by task.
- The dashboard's headline is 84.49, the first line with the retry.

## 3. Beside gpt-5.6-sol

gpt-5.6-sol's 220 are the entry `exp042_sol_full220` ([record](sol220_readout_20261128.md), in Korean). Its own retry
is counted here too.

| Over | gpt-6-astra | gpt-5.6-sol | Difference | One-sided 95% lower bound |
|---|---|---|---|---|
| the 202 tasks with a score for both | 84.48 | 86.52 | -2.04 | -3.39 |
| all 220, a task without a score as 0 | 78.73 | 83.71 | -4.98 | not computed |

- **There was no threshold, so this decides nothing.** The pre-registration fixed how to compute the first line. It
  gives only a lower bound. Section 9 gives both ends. The pre-registration also has a rule for choosing a default model
  from this number (section 8: at least 3 points more). It was not in force here (amendments 8 and 9), and -2.04 would
  not have met it.
- **An earlier test of the same two models went the other way.** gpt-5.6-sol solved the 45 tasks of exp048 and exp050
  again in December (exp049 and exp051). On the 42 tasks with a score for both, gpt-6-astra was 1.32 points ahead, with
  a lower bound of -1.15. It needed 3 points and a bound above 0, so that test ended with a no ([amendment
  8](../../../docs/astra-preregistration-amendment-8.md)). The other 175 tasks were then solved as a measurement, with
  no threshold ([amendment 9](../../../docs/astra-preregistration-amendment-9.md)). (Added on 2026-12-25: gpt-5.6-sol's
  December answers to 6dcae3f5 and a74ead3b hold content of the answer key too. Without both tasks gpt-6-astra was 2.52
  points ahead over 40 tasks, with a lower bound of +0.76. The 2.52 is still less than 3, so the no stands.)
- On the 202 tasks gpt-6-astra scored higher on 87, lower on 103 and the same on 12.
- **The -2.04 is not free of our grader's faults either.** The largest case we know is a45bc83b, where gpt-6-astra scored
  32.53 points less: our grader kept from the judge the two Word files that the task asks for. Without this task the
  difference is -1.89 over 201 tasks.
- The -4.98 is not even-handed. Our grader gave no score to five answers of gpt-6-astra on tasks where gpt-5.6-sol has
  one (section 4). There is no task where it is the other way round.
- **Added on 2026-12-25: four of gpt-5.6-sol's scores in this comparison are not comparable.** Its answers to 0353ee0c,
  02aa1805, 1d4672c8 and f2986c1f hold content of the answer key. Without these tasks the difference is -1.31 over 198
  tasks, with a lower bound of -2.43. Over all tasks that remain, a task without a score as 0, it is -4.37 over 216.
  These figures were worked out after the scores were seen, and stand beside the table, not in its place.
- The first line leaves out what each model lost by itself. gpt-6-astra has no files on 6 tasks where gpt-5.6-sol has a
  score. gpt-5.6-sol lost 3 tasks to the content filter where gpt-6-astra has a score.
- **We cannot tell whether the judging moved between the two.** gpt-5.6-sol was judged in November and gpt-6-astra in
  December. In December the same 20 answers of gpt-5.6-sol got 0.62 points more on average than in November, but 9 went
  up and 11 went down, so this can be chance. If December's judging does give more, the real gap is wider than 2.04
  points.
- The judge is gpt-5.6-sol, so it marked its own answers.

## 4. The tasks without a score

**Eight ended without files.** The rules count these as the model's own loss, so none was solved again.

| Task | Whose work it is | Run | What happened | gpt-5.6-sol's score on its own answer |
|---|---|---|---|---|
| 2696757c | Compliance Officers | exp052 | No file. The model wrote that it could not open the handbook it needed, because it had no network, and asked for the text | 100.00 |
| d025a41c | Customer Service Representatives | exp052 | Reached our 30-minute limit | 82.46 |
| 3a4c347c | Editors | exp052 | Reached our 30-minute limit | 85.20 |
| 5e2b6aab | Mechanical Engineers | exp052 | Reached our 30-minute limit | 48.53 |
| ef8719da | News Analysts, Reporters, and Journalists | exp053 | Reached our 30-minute limit | 95.83 |
| 0e386e32 | Software Developers | exp053 | Reached our 30-minute limit | 91.60 |
| e4f664ea | Producers and Directors | exp053 | Azure's content filter stopped the answer | none: the content filter |
| 1bff4551 | Recreation Workers | exp053 | Azure's content filter stopped the answer | none: the content filter |

**Seven left files, and our grader gave no score.** By our rules these zeros are our grader's. They can only make the
78.73 too low, by an unknown amount. The first five hit only gpt-6-astra, so the comparison over all 220 is not
even-handed.

| Task | Whose work it is | Run | Why there is no score | gpt-5.6-sol's score on its own answer |
|---|---|---|---|---|
| 8079e27d | Financial and Investment Analysts | exp052 | The file picker gave up | 97.27 |
| 46fc494e | Mechanical Engineers | exp052 | The file picker gave up | 82.18 |
| 8077e700 | Mechanical Engineers | exp052 | The file picker gave up | 96.19 |
| 9a8c8e28 | Editors | exp056 | The file picker gave up | 86.05 |
| a941b6d8 | Film and Video Editors | exp056 | It would have needed 294 looks at pictures, and the limit is 112 a task | 71.93 |
| 7de33b48 | Software Developers | exp053 | The file picker gave up | none: the file picker gave up |
| 5d0feb24 | News Analysts, Reporters, and Journalists | exp053 | The Word file could not be turned into pictures | none: its Word file failed in the same way |

- **The file picker** chooses which of the files handed in the judge reads. When two files have the same name in
  different formats, such as a drawing as PDF and as SVG, it takes the answer for one document in several formats and
  looks for the one to judge. When it cannot tell which, it gives up rather than guess.
- **The looks.** The answer to a941b6d8 holds six video files, and our grader planned to look at all six for each of
  the 49 items. The plan was over the limit, so every item was left out. For a73fbc98 gpt-5.6-sol's answer was over the
  limit as well (136 looks). That cost it the marks on 34 items, but the task has a score.
- **The Word file.** Every item of 5d0feb24 needs pictures of the pages. LibreOffice, the program that makes them,
  failed on the file, so all 46 items were left out. We have not checked whether the file itself is damaged.
- **We do not know what these seven answers are worth.** A file is not proof of a good answer: the workbook of 8079e27d
  has INCOMPLETE in its own name.
- gpt-5.6-sol's scores stand here to show which zeros hit only gpt-6-astra. They belong to other answers and say nothing
  about these.
- 9a8c8e28 and a941b6d8 were first lost on Azure's side, then solved in the retry, and still have no score. There is no
  third try, because the rules allow one retry round. To judge the seven again after a repair of our grader would be a
  paid step of its own, and none is registered.

## 5. The twelve tasks that were solved again

Each of these ended when a request to Azure broke off, timed out or was refused. Our rules count that as Azure's loss,
and such a task gets one new attempt with the full time. All twelve left files this time, and ten have a score, 81.82 on
average.

| Task | First run | GitHub run | The words in the job log | Score with the retry |
|---|---|---|---|---|
| be830ca0 | exp048 | 50391863819 | stream disconnected before completion: Transport error: network error: error decoding response body | 78.13 |
| 61f546a8 | exp050 | 50541641769 | stream disconnected before completion: Transport error: network error: error decoding response body | 65.13 |
| 99ac6944 | exp052 | 50756267197 | stream disconnected before completion: Transport error: network error: error decoding response body | 89.37 |
| 24d1e93f | exp052 | 50756267197 | unexpected status 408 Request Timeout: The operation was timeout. | 95.73 |
| dfb4e0cd | exp052 | 50785610103 | stream disconnected before completion: idle timeout waiting for SSE | 85.35 |
| a45bc83b | exp052 | 50785610103 | unexpected status 408 Request Timeout: The operation was timeout. | 65.98 |
| 2fa8e956 | exp052 | 50785610103 | stream disconnected before completion: Transport error: network error: error decoding response body | 80.15 |
| 9a8c8e28 | exp052 | 50818404897 | request timed out | none (section 4) |
| c94452e4 | exp052 | 50854748317 | We're currently experiencing high demand, which may cause temporary errors. | 79.64 |
| a941b6d8 | exp052 | 50854748317 | request timed out | none (section 4) |
| e996036e | exp052 | 50891061259 | We're currently experiencing high demand, which may cause temporary errors. | 93.38 |
| 6d2c8e55 | exp053 | 50991320966 | stream disconnected before completion: The system is currently experiencing high demand and cannot process your request. Your request exceeds the maximum usage size allowed during peak load. For improved capacity reliability, consider switching to Provisioned Throughput. | 85.30 |

- For be830ca0, 61f546a8, 99ac6944 and 2fa8e956 the run itself recorded a broken connection (`transport_error`). The
  other eight were looked up in the job log. `docs/astra-lost-tasks.json` holds their lines, and `looked_up` in
  [first_attempt.json](astra220_readout_20261224/first_attempt.json) repeats them.
- **Four of the twelve rest on a rule that was written after the losses were known:** 24d1e93f, a45bc83b, 9a8c8e28 and
  a941b6d8. They are the requests that timed out before our own limit (amendments 13 and 14). Two of the four now have a
  score, and those two make up 0.74 of the 78.73. The other eight are Azure's by section 6 of the pre-registration.
- **That a loss counts as Azure's is a rule and not a finding.** For "request timed out" and "error decoding response
  body" the log does not say which end of the connection gave up.
- Two of the ten scores were given to a part of the answer only. For a45bc83b the judge did not get the two Word files.
  For c94452e4 it got a PDF of notes and not the film (section 9).
- The average over all 220 rose from 75.01 to 78.73 because ten zeros became scores. It does not mean that the model got
  better. The average over the tasks with a score fell from 84.62 to 84.49, because the ten are a little below it.
- No task of the retry was lost, so there was nothing to look up in its job log.

## 6. What the runs booked

| Run | Solving, USD | Judging, USD |
|---|---|---|
| exp048 | 95.86 | 61.13 |
| exp050 | 118.14 | 72.22 |
| exp052 | 434.26 | 171.27 |
| exp053 | 357.71 | 172.73 |
| exp056 | 57.47 | 21.93 |

- **These are booked dollars, not a bill, and the two columns must not be added.** Solving is booked at Azure's list
  price plus 5% (`astra_list_20261216`), judging at the rates Azure had billed us plus 5% (`tenant_observed_20261126`).
- Each run also set aside 2.00 for a short text about itself.
- An attempt that is cut off books more than it may have used, because the request it may have left open is booked too.
  Every attempt is in this table, the twelve that were replaced included.

## 7. What was not the same

| | gpt-6-astra, all five runs | gpt-5.6-sol, its four runs |
|---|---|---|
| Runs started, 2026 | 18 to 24 December | 10 to 27 November |
| Judged, 2026 | 19 to 24 December | 12 to 27 November |
| GitHub's machine image, solving and judging | 20261129.29.1 | exp037: 20261101.360.1. exp039 and exp040: 20261116.376.1. exp041: 20261122.23.1 |
| Instructions that Codex adds | gpt-6-astra's own | gpt-5.6-sol's own |
| Codex's list of models | gpt-6-astra only | gpt-5.6-sol and seven others |

- The same in all nine runs: Codex 0.147.0, the prompt, the setting for how much the model thinks, the time limit, the
  judge and its instructions, and the two programs that make pictures of the files.
- **Web access (corrected on 2026-12-25).** The same for both: the working folder had no network, and Codex offered
  neither model's main session a web search. This record had said that Codex has a web search of its own, and that we
  did not know whether gpt-6-astra did not use it or Azure did not serve it. Codex has one, but it did not offer it to
  either model's main session. We built the first request of every run again offline, and none holds a web search. One
  thing stays open: in exp037, exp039 and exp040 a helper on an older model would have been offered one, and our records
  do not say whether gpt-5.6-sol started any. [Amendment 16](../../../docs/astra-preregistration-amendment-16.md)
  corrects [amendment 3](../../../docs/astra-preregistration-amendment-3.md), section 2.
- **The answer key (added on 2026-12-25).** The same for both here too: we had left the checklists and our judge's
  quotes from the official answers on the runner, and the commands of both models could read them. Nothing told them not
  to. Four of gpt-5.6-sol's answers hold their content. We found none by gpt-6-astra. Section 9 shows how much of the
  difference lies there.
- Codex's list of models names the helpers that a model may start. None of gpt-6-astra's 232 attempts started one.
- Between gpt-6-astra's five runs we know of no difference that could reach an answer, apart from the day and how busy
  Azure was. We did not compare the versions of the Python packages that we do not pin.
- Codex's own list of models asks for version 0.153.0 or later for gpt-6-astra. Ours is older. That may hold gpt-6-astra
  back, and we have not measured it.

## 8. The tasks judged by ear

The judge cannot hear, so gpt-audio-1.5 listened to sound files for it. Its listening is unsteady: in a test the same
file got two different speeds ([amendment 12](../../../docs/astra-preregistration-amendment-12.md)). Read these scores
with care. An item without a mark is left out of the score. The table counts only the items that were heard.

| Task | Whose work it is | gpt-6-astra: score | Items heard | Heard, without a mark | gpt-5.6-sol: score | Items heard | Heard, without a mark |
|---|---|---|---|---|---|---|---|
| 38889c3b | Audio and Video Technicians | 78.77 | 7 | 3 | 76.61 | 7 | 2 |
| 4b894ae3 | Audio and Video Technicians | 74.04 | 6 | 3 | 80.82 | 6 | 4 |
| 75401f7c | Film and Video Editors | 73.12 | 11 | 2 | 64.10 | 12 | 1 |
| c94452e4 | Film and Video Editors | 79.64 | 0 | 0 | 78.56 | 5 | 1 |
| e222075d | Film and Video Editors | 56.95 | 5 | 0 | 54.00 | 5 | 1 |
| ff85ee58 | Audio and Video Technicians | 54.26 | 19 | 4 | 71.85 | 22 | 12 |

Nothing of gpt-6-astra's answer to c94452e4 was heard, because our grader gave the judge a PDF of notes and not the film.
So five of its answers were judged partly by ear, and six of gpt-5.6-sol's.

## 9. Looked at after the scores were seen

Nothing in this section was planned. We chose what to look at when we knew the scores, so it cannot support a claim.

- **Almost all of the main difference lies on tasks where gpt-6-astra wrote that it could not reach the web.** Our
  reports keep the first 300 characters of the last message of each answer. In 41 of gpt-6-astra's 220 they say that a
  website or an online source could not be reached. In gpt-5.6-sol's 220 we found none. On the 37 of these tasks with a
  score for both the difference is -11.02. On the other 165 it is -0.03. This does not prove that the web is the cause,
  because tasks that need it may differ from the rest in other ways too.
- **gpt-5.6-sol wrote it as well (corrected on 2026-12-25).** This record had found no such words, because long links to
  its files often fill its 300 characters. Counting the full last messages and the files, it says on 13 tasks that
  something online was out of reach. gpt-6-astra says so on about 88. On three tasks of each model this is only about
  installing software or about calling a live service. No file in this repository holds these counts.
- **What the gap on these 37 tasks is made of (added on 2026-12-25).** gpt-6-astra has 408 points less on them in all
  (the parts are rounded, so they add up to 407):
  - 110 points lie on three tasks where gpt-5.6-sol's answer holds content of the answer key: 80.50 on 0353ee0c, 23.55
    on 02aa1805 and 6.02 on 1d4672c8. A fourth, f2986c1f, is outside the 37 and makes up 42.20 points.
  - 69 points lie on 0818571f. We did not open the answers to this task.
  - 228 points lie on the other 33 tasks. As AI assistants read them for us, most of them are for items of the checklist
    that ask for facts, sources or pictures from outside. gpt-6-astra left such items open and said so. gpt-5.6-sol
    filled them. For a survey of shop rents (90f37ff3) the task says that the model has access to two listing sites,
    which our setup did not give it. gpt-6-astra wrote "0 verified comparable spaces". gpt-5.6-sol listed five spaces
    with prices and named the two sites as their source. Its own commands could not open them, and we do not know
    whether a helper searched the web (section 7). It got 33.30 points more. Our judge has no web search either, so it
    could not check them.
- **Chance in the choice of tasks alone does not explain the difference.** The calculation of section 3 also gives a 95%
  interval for the -2.04: from -3.67 to -0.59. (Added on 2026-12-25: without the four tasks whose answers hold content
  of the answer key it is -2.67 to -0.09 for the -1.31. That leaves out 0 too, but only just.)
- **Files that our grader kept from the judge.** We looked for items of the checklist that ask for a kind of file and got
  0, although the answer holds such a file and our grader had set it aside. There are 14 such answers of gpt-6-astra with
  a score: 1b9ec237, 27e8912c, 3c19c6d1, 403b9234, 40a99a31, 552b7dd0, 61b0946a, 664a42e5, 9a0d8d36, 9efbcd35, a45bc83b,
  c6269101, c94452e4 and e6429658. There are 5 of gpt-5.6-sol: 1d4672c8, 27e8912c, 40a99a31, 5e2b6aab and e6429658. Some
  of the files kept back are only another format of the one that was judged. Without all these tasks the difference is
  -1.51 over 187 tasks. No score was changed.
- **All 220 without our grader's zeros.** Leave out the 7 tasks of section 4 that our grader gave no score.
  gpt-5.6-sol's two are among them. On the 213 that remain, with every other task without a score as 0,
  gpt-6-astra averages 81.31 and gpt-5.6-sol 84.42. The difference is -3.11 and not -4.98.
- **Two tasks carry more than a third of the main difference.** On 0353ee0c gpt-6-astra scored 18.26 and gpt-5.6-sol
  98.76. On 0818571f it was 19.64 against 88.73. Without these two the difference is -1.31 over 200 tasks (not the
  calculation of the -1.31 over 198 tasks in section 3). Without gpt-6-astra's two largest gains instead it is -2.29,
  and without all four it is -1.55. On both of the first two gpt-6-astra wrote that it could not reach the web. For
  0353ee0c it handed in a checklist that says the guide "remains incomplete". gpt-5.6-sol wrote the guide, with wording
  of the answer key in it (added on 2026-12-25).
- **The harder tasks went better for gpt-6-astra.** On the 45 tasks of the earlier test it is 1.47 points ahead of
  gpt-5.6-sol's November answers, and on the other 157 it is 3.05 behind. (Added on 2026-12-25: all four tasks whose
  answers hold content of the answer key are among the 157. Without them it is 2.13 behind over 153.)
- **A 0 that does count as a score, for both models.** The text of a95a5829 asks for a Word document, and both models
  handed one in. One item of the checklist wants a PDF, and our grader gives 0 for that without asking the judge. It is
  one of the 205 and one of the 213, and it says nothing about either answer.

## 10. What these figures cannot say

- **What the seven answers of section 4 would have scored.**
- **What the answers in section 9 would have scored with all their files.** This record gives no estimate. The search
  there finds only items that name a kind of file, so there may be more such answers.
- **How much of the difference would stand without the key and with every fact checked (corrected on 2026-12-25).** As
  far as our records show, neither model could reach the web, so web access is very likely not the difference. We do not
  know how many of gpt-5.6-sol's points on tasks that need outside facts would stand if somebody checked all the facts.
  One fact or one group of facts was checked in each of 18 of its answers: 5 were right (0353ee0c, 02aa1805, f2986c1f,
  2696757c and 6dcae3f5), 6 mostly or partly right (dd724c67, 1a78e076, f84ea6ac, 105f8ad0, 8384083a and 6d2c8e55), and
  7 wrong, out of date or made up (1d4672c8, 8079e27d, 94925f49, a10ec48c, 8314d1b1, 61e7b9c6 and f1be6436). Three of
  the 5 right ones are among the four answers that hold content of the answer key. Two of the 7 say so themselves:
  8079e27d calls its figures a "reconstruction" to "refresh before use", and f1be6436 says that its captures "are not
  live webpage screenshots". What was wrong in the 7, in the same order: the index values of ten months, a company's
  market value (about an eighth of the real one), a school's test results and its district's web address, a restaurant
  that had closed, a court ruling that a legal memo leaves out, a change of drug warnings that a list of drugs leaves
  out, and a web page of fees that does not open. The ruling is of 27 February 2026, eleven days after the day up to
  which gpt-5.6-sol knows the world, and our setup gave it no web. In 12 answers of gpt-6-astra 8 were right (94925f49,
  0e4fe8cd, f84ea6ac, 8314d1b1, 8384083a, 61e7b9c6, 11e1b169 and 6d2c8e55), 3 mostly or partly right (1a78e076, 6dcae3f5
  and f2986c1f), and 1 out of date (a10ec48c). The one out of date and two of the 3 say themselves that these facts are
  unverified. AI assistants (Claude Code, made by Anthropic, another maker of AI models) picked and checked these
  answers and facts, not at random, so this gives no rate. The full list of the facts, and what they were checked
  against, is not published. We also do not know whether more of gpt-5.6-sol's answers rest on the answer key without
  repeating its words.
- **Which model is better.** The difference is between two setups, some weeks apart, with different instructions from
  Codex.
- **How large a small difference is.** Every task was solved once and judged once. A second try could give another
  score.
- **Whether the judging has changed since November.** It was looked at on 20 answers only.
- **Whether the judge favors its own answers.**
- **Who is cheaper.** The two models were not booked at the same kind of price.

## 11. What else the plan asked for

The [pre-registration](../../../docs/astra-preregistration.md) and amendments 8, 9 and 15 also ask for the readings
below. None of them changes a score.

**How the first attempts ended**

| How it ended | gpt-6-astra | gpt-5.6-sol |
|---|---|---|
| With a score | 195 | 203 |
| Counted as Azure's loss | 12 | 10 |
| At our 30-minute limit | 5 | 0 |
| Stopped by the content filter | 2 | 5 |
| Without a file, for another reason | 1 | 0 |
| With files, but no score from our grader | 5 | 2 |

**The two expectations about the running**

- **H2, the tokens: missed.** We expected gpt-6-astra to use between two thirds and one and a half times of
  gpt-5.6-sol's tokens per task. It read 883,431 cached input tokens per task, and the band starts at 1,229,693. The two
  others are inside: 71,297 of uncached input and 37,046 of output.
- **H3, the failures: not shown false.** Only the stop rules for failures could show it false, and none of those was
  met. But we had expected no attempt to end at our limit, and 5 did.

**The stop rules and the ceilings**

| | exp052 | exp053 | exp056 |
|---|---|---|---|
| Most booked for one attempt, USD (rule: 10.60) | 17.60, met | 20.19, met | 7.27 |
| Cached input tokens per task (band: 1,229,693 to 2,766,808) | 829,418, met | 803,642, met | 1,261,686 |
| Every other rule | not met | not met | not met |
| Booked of the ceiling, USD | 607.53 of 850 | 532.44 of 830 | 81.40 of 610 |

- A rule that is met here asks for a new estimate and a new yes before the next run. The owner gave that yes before
  exp056 was sent ([amendment 15](../../../docs/astra-preregistration-amendment-15.md), sections 3 and 4).
- exp056 took 12.5 minutes per task (the rule: 15.6) and lost no task.
- exp048 booked 158.98 of 225 and exp050 192.35 of 315. Amendments 6 and 8 hold their stop rules.

## 12. Red marks on GitHub

- **[51403727272](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51403727272), the last part of exp053's
  judging.** The check after publishing failed. The grade counts 162 calls for task 552b7dd0 and the list of paid calls
  holds 161: one look at a picture was counted twice, because two files of the answer got the same short name inside our
  grader. No score and no booking is touched. The grade stays as published, and so does the red mark.
- **[50599556670](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/50599556670), exp050's judging.** One
  call was reported with no tokens at all. [Amendment 8](../../../docs/astra-preregistration-amendment-8.md), section 5
  explains it.
- **[51182428339](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/51182428339), the last part of exp053's
  solving.** A check of its result pull request failed after the answers had been published. It touches no answer.

## 13. How to make it again

From the root of the repository, with Python and the packages of `batch-runner/requirements.txt`. No model is called.

```
REC=batch-runner/docs/run_records/astra220_readout_20261224
compose() { python -I -B scripts/compose_full220.py exp059_astra_full220 \
  --first exp048_astra_head20 exp050_astra_ext25 exp052_astra_rest88 exp053_astra_rest87 \
  --retry exp056_astra_retry --record "$REC" "$@"; }
compose --fetch      # the five published reports, into self_reports/
compose --readouts   # first_attempt.json and with_retry.json
compose --compare-with exp042_sol_full220 \
  --drift-from batch-runner/docs/run_records/astra_p2_readout_20261219/p2_readout.json
python -I -B scripts/compose_full220.py --check      # four lines that start with =
```

The files in `astra220_readout_20261224/`:

| File | sha256 |
|---|---|
| `controls_records/exp052_astra_rest88.run-50756267197-1.sol_batch_controls_condition_a.json` | `becf6759696d56beec0e69ed0559e7233f9149c3c3ba1fdb6cc7ee66cdb1c083` |
| `controls_records/exp052_astra_rest88.run-50785610103-1.sol_batch_controls_condition_a.json` | `26e6d92661306e81531e9c69b1dcf9fa2ed7e122ce4f5ab93e26a2b6dac8ecc5` |
| `controls_records/exp052_astra_rest88.run-50818404897-1.sol_batch_controls_condition_a.json` | `c42e90f4dfde359e9034a540a7d6da3d561c423fdddb2c8b3bdd1484faeb08d5` |
| `controls_records/exp052_astra_rest88.run-50854748317-1.sol_batch_controls_condition_a.json` | `a7fef7954879192d935bd2cbfb1814f37da05320c3673e6161c818f1fd9dc920` |
| `controls_records/exp052_astra_rest88.run-50891061259-1.sol_batch_controls_condition_a.json` | `e02c06745f858db453d68cf8e6fde476187c76be98334ede738a9d20238091d3` |
| `controls_records/exp052_astra_rest88.run-50926105122-1.sol_batch_controls_condition_a.json` | `9c4811433c1757c98ec94af06d49d18e7cde8d0b5572c4ec19b609b256a90916` |
| `controls_records/exp052_astra_rest88.run-50954433855-1.sol_batch_controls_condition_a.json` | `0655e297d15c465ddf002c7e950b69b4151b3a2870710600d6f7b9a3ceedd9fe` |
| `controls_records/exp053_astra_rest87.run-50991320966-1.sol_batch_controls_condition_a.json` | `39549cca7c0e16bc6a10b4a4d7951f04e882743c1ce3e6c87d38b3f81f829a68` |
| `controls_records/exp053_astra_rest87.run-51023646374-1.sol_batch_controls_condition_a.json` | `06acfad1a534c1a60d1f7cbcdb708ec3b64fb2a5794cb143510bd8e7dcb201f7` |
| `controls_records/exp053_astra_rest87.run-51058413565-1.sol_batch_controls_condition_a.json` | `01cb434f29381be6bc7371e2ed922d46af1624fa4625f229f2359f2d84f2d706` |
| `controls_records/exp053_astra_rest87.run-51096342868-1.sol_batch_controls_condition_a.json` | `d234e0f55e18c4d620cfa6872dfbf9965e47ac8d73f9e41778f3acc69e333488` |
| `controls_records/exp053_astra_rest87.run-51144627582-1.sol_batch_controls_condition_a.json` | `6e4585de822904921ed4e437bcdcada9df868260d98a9bff6a028df6cb62baf1` |
| `controls_records/exp053_astra_rest87.run-51182428339-1.sol_batch_controls_condition_a.json` | `7fdf29bc565a7192b8f9239a9e4270089ad2e63ee8c562b2e6c728eb02bc94ba` |
| `controls_records/exp056_astra_retry.run-51499787137-1.sol_batch_controls_condition_a.json` | `85a326d4580feb24ae01a7109c924ffa5500d8065008cf87704c4e81b8ae4594` |
| `first_attempt.json` | `5fed26dc2ee4bcfa95199f0d6cafd6c953e18f5dfeb3e1a4c27e82f66a0be5bd` |
| `self_reports/exp048_astra_head20.self_report.json` | `5fb4dd9749a1c12c37f6dbe581f63c824f8a1d3b8c7b5a815ab1b1ac176ccf6e` |
| `self_reports/exp050_astra_ext25.self_report.json` | `feecabb2027631f6b118a1e79f21fc3b4cc2a75d15fd854229a1ae992e538879` |
| `self_reports/exp052_astra_rest88.self_report.json` | `aeb5b6ede68c32e6f9392620f2fe203f885d9d49042fe6c0411de1ae418442cb` |
| `self_reports/exp053_astra_rest87.self_report.json` | `135f54e9f262515e9aa7f3969d546b389cfa7c690888d76f4dfa1d3c5a5458d8` |
| `self_reports/exp056_astra_retry.self_report.json` | `7011f443a4059dc32315ef4e96d9641f454872094f933c0f33c1eab7c190b041` |
| `stage_reports/exp052_astra_rest88.report.md` | `3170b806c3a3f2a8c3aca91bdd38e56379255d98436078a7e879e5777deb153c` |
| `stage_reports/exp053_astra_rest87.report.md` | `cd92e4b3d0b064a48c06cab40c4b8db055a296ea7f4d59f21e844db22ca00152` |
| `stage_reports/exp056_astra_retry.report.md` | `aef1afaa71c359e613c8ccbacb0332ba42b1b3b7bdb0edc87b9c39f7a6c1479c` |
| `with_retry.json` | `cfe194c863b2e95069de78a30755d679ebeadbca77d737e7d902ab8a3b0b9be3` |

The five grades are named with their sha256 in `data/grades/_composite/exp059_astra_full220.json`. The controls records
of exp048 and exp050 are in the records of [P2](astra_p2_readout_20261219/controls_records) and
[P2b](astra_p2b_readout_20261220/controls_records).

## 14. Where to look

| What | Where |
|---|---|
| The rules | [pre-registration](../../../docs/astra-preregistration.md), and amendments [3](../../../docs/astra-preregistration-amendment-3.md) and [16](../../../docs/astra-preregistration-amendment-16.md) (web access and the answer key), [6](../../../docs/astra-preregistration-amendment-6.md) and [8](../../../docs/astra-preregistration-amendment-8.md) (the earlier test), [9](../../../docs/astra-preregistration-amendment-9.md) (the 220), [13](../../../docs/astra-preregistration-amendment-13.md) and [14](../../../docs/astra-preregistration-amendment-14.md) (requests that timed out) and [15](../../../docs/astra-preregistration-amendment-15.md) (the retry) |
| Every task with its score or the cause of its zero | [with_retry.json](astra220_readout_20261224/with_retry.json) and [first_attempt.json](astra220_readout_20261224/first_attempt.json), under `tasks` |
| The same for gpt-5.6-sol, to compare task by task | [with_retry.json](sol220_readout_20261128/with_retry.json) and [first_attempt.json](sol220_readout_20261128/first_attempt.json) of exp042 |
| The answers that hold content of the answer key | [answer_key_on_runner_20261225.md](answer_key_on_runner_20261225.md) |
| The dashboard entry | [report_data.json](../../results/exp059_astra_full220/report/report_data.json) |
| Every mark of the judge | the files `data/grades/exp048_astra_head20__*`, `exp050_astra_ext25__*`, `exp052_astra_rest88__*`, `exp053_astra_rest87__*` and `exp056_astra_retry__*` |
| Tokens and bookings of every attempt | [controls_records](astra220_readout_20261224/controls_records), one file for each part of a run |
| Each run's own report | [exp048](astra_p2_readout_20261219/stage_reports/exp048_astra_head20.report.md), [exp050](astra_p2b_readout_20261220/stage_reports/exp050_astra_ext25.report.md), [exp052](astra220_readout_20261224/stage_reports/exp052_astra_rest88.report.md), [exp053](astra220_readout_20261224/stage_reports/exp053_astra_rest87.report.md), [exp056](astra220_readout_20261224/stage_reports/exp056_astra_retry.report.md) |
| The answers, on Hugging Face | [exp048](https://huggingface.co/datasets/HyeonSang/exp048_astra_head20/tree/3194c699e9805305dfec291a6bab265d4a985d68), [exp050](https://huggingface.co/datasets/HyeonSang/exp050_astra_ext25/tree/785f585902754e710c289525b10973a41a46c3f0), [exp052](https://huggingface.co/datasets/HyeonSang/exp052_astra_rest88/tree/0a8cb3983277105dd40d705a1baaf36d383da51d), [exp053](https://huggingface.co/datasets/HyeonSang/exp053_astra_rest87/tree/0db02c769faefc0276d100f74b443e8594c08782), [exp056](https://huggingface.co/datasets/HyeonSang/exp056_astra_retry/tree/b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9) |
| The test that holds this record | [test_astra220_record.py](../../../scripts/__tests__/test_astra220_record.py) |

The reports of exp052, exp053 and exp056 are copied byte for byte from their result pull requests
[#862](https://github.com/hyeonsangjeon/gdpval-realworks/pull/862) (at `2cc11647554815bba033d98cbe184c959814f231`),
[#868](https://github.com/hyeonsangjeon/gdpval-realworks/pull/868) (at `7e90043552fb2dfbf062258e527323328ea050aa`) and
[#883](https://github.com/hyeonsangjeon/gdpval-realworks/pull/883) (at `fd14bf1d25ca1d0623e37b8bb677cfe57b1d8ef7`).
