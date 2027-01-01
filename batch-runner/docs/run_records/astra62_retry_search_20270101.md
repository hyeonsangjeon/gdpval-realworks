# gpt-6.2-astra's three retried tasks: what the search of the new answers found

Dated 2027-01-01, before these answers were judged.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set of 220, and an AI, our judge
(gpt-5.6-sol), grades their files by a checklist. gpt-6.2-astra did the 220 in three runs. In each of them one task
ended without an answer because of Azure, the cloud that runs the model, or the connection to it: in exp060 and exp062
the connection broke, and in exp061 Azure was overloaded. This run, exp064, gave the model each of the three once more.
[Amendment 3](../../../docs/astra62-preregistration-amendment-3.md) to our rules for this model names them and was
published before the run.

Since 25 December a lock closes the answer key on the machine where a model works. The key is the checklists, and the
judge's quotes from the official answers. It has also been public since February 2026, so a model may know some of it
from its training. Our rules ask for a search of the new answers for content of the key before they are judged, and for
a table of the places on the machine that the model's commands named. [The record of 29
December](astra62_rest175_search_20261229.md) did this for exp061 and exp062 and explains both at length. This one
follows it. No number here changes a score.

Claude Code, an AI assistant made by Anthropic, another maker of AI models, made the lock, did the search and drafted
this file.

**In short**

- **All three tasks have an answer now, and none of the answers is marked.** None goes over the limits in our rules.
- **This proves little,** as before. The search finds copied words. It mostly misses a checklist put into other words.
  The lock cannot keep out what the model remembers.
- **On one of the three tasks, reports on five schools (94925f49), the model's commands named the folder where a copy of
  the table with all checklists lay.** It was closed. As on the nine tasks of exp061 and exp062 where this happened, the
  task asks for things from the web, which the model could not reach.
- **No stop sign of our rules was met.** So the three answers are judged next, once.

| Words used here | Meaning |
|---|---|
| 94925f49 and the like | The first eight characters of a task's number in GDPval |
| Official answer | The answer of a professional that OpenAI published for the task |
| String | Five words in a row, at least three of them with three letters or more. It counts if it stands in the checklist and the answer, and in neither the task, its files, the official answer nor a public page that we compared |
| Item | One entry of a checklist, with its points |
| Limit | The number of strings that an answer may hold without being marked. It is 10 plus twice the highest number in any unmarked earlier answer to the same task, by any of our four models. Our rules call it the line |
| Marked | Said of an answer that holds enough content of the key by one of the rules. It has nothing to do with the judge's points |
| Named | A command names a place if the place's path stands in it, or if it is started there. It need not have opened anything |

## 1. The run

| | |
|---|---|
| The model's version | One small request before the run ([53103036058](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/53103036058)). gpt-6.2-astra-2026-11-17 answered, the version of 23 and 27 December |
| Solve | One part on GitHub, 1 January 2027, 06:56 to 07:47 UTC: [53103619562](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/53103619562). Every task was tried once |
| The lock on the key | 539 places closed. Before the first task, a test command with the same rights as the model's tried to open each of them and could read none |
| Machine and software | GitHub's image ubuntu-24.04, version 20261129.29.1, the same as for exp061 and exp062. The same 263 Python packages, but ten of them in a newer version than in the last part of exp062 ([the list](astra62_retry_search_20270101/software_exp064.md)) |
| Answers | 7 files on Hugging Face, [exp064_a62_retry](https://huggingface.co/datasets/HyeonSang/exp064_a62_retry/tree/19195e677684c539c78292dc81bfa146ee0d4d45) |
| Booked for the solve | USD 9.87, or 3.29 for each task. A booking is what our own cost check counts, not a bill |
| Did another model or a helper session take part? | The run's records name none |

**The stop signs.** No task was lost again. Each answer was made with 52,450 to 61,808 output tokens, the pieces of text
that a model writes. Fewer than 5,000 would have stopped us. The averages of cost, tokens and time stop nothing for so
few tasks, by amendment 3. They were USD 3.29, 56,022 output tokens and 14 minutes for each task.

## 2. What the search found

| Task | Strings | From items | Limit | What they are |
|---|---|---|---|---|
| 68d8d901, a plan for a trial of a beef product | 5 | 2 | 14 | Four are the names of the two files that the task gives, joined by "and". The fifth is a list of an operator's duties as it stands in one of these files, but for one small word |
| 94925f49, reports on five schools for a family that looks for a home | 1 | 1 | 10 | The name of a school and the word "report" |
| be830ca0, slides on how fast a warehouse works | 1 | 1 | 16 | The usual words for a statistical test |

**The second rule, which goes by figures of the official answer, can mark none of the three.** In two tasks our judge
had quoted fewer than five such figures. In be830ca0 it had quoted 22, and an answer would need 31, because an earlier
one holds 13. The new answer holds 13 of the 22 too, and 1 of the 3 that our judge had not quoted. Claude Code worked
all 14 out again: they follow from the workbook that the task gives.

We counted strings of the official answers in the same way. The school reports and the beef plan hold none. The slides
hold 4 that our judge had quoted, all from one phrase that names the warehouse and its system in nearly the same words
as the task. They hold 26 others. All of these are the placeholder text of a slide template ("Click to edit Master title
style"), which is in the file but on none of the slides.

**Sentences of earlier answers that come back** never mark an answer. There are six:

- Four in the school reports. They name the two school districts, in the words of two earlier answers.
- Two in the slides. One is the result of a statistical test that the task asks for. The other says in words what one of
  the charts shows that the task asks for. Both follow from the workbook.

The count of 94925f49 can be too high, because the program could read neither the picture that this task gives nor the
website that it names. Words that stand only there are not taken out.

All counts: [`search_counts_exp064.md`](astra62_retry_search_20270101/search_counts_exp064.md).

## 3. What reading added

Claude Code read the three answers beside their checklists. It also looked at what the program cannot read: the 12
charts of the slides (the file holds each of them twice) and the picture in the school reports, the logo of the real
estate agency that the task gives.

- **94925f49, the five schools.** The reports say that the websites could not be reached. They give no enrollment, no
  test result and no home for sale. They do give the schools' addresses, the school years that they teach and the names
  of the districts, without a source that the model could have opened. Anyone can look such things up, and we cannot tell
  where the model has them from.
  - Claude Code listed 12 small things that the checklist asks for and the text of the task does not name. The answer
    has 2 of them, 3 in part, and 7 not at all. One of the 2 follows from what the task gives. The other is a public name
    that the task does not give. It could come from the key, and we cannot tell whether it does. Earlier answers of
    gpt-5.6-sol and gpt-6-astra have it too, but the key lay within their reach.
- **68d8d901 and be830ca0.** Both follow the task and its files closely. Where their checklists ask for something that
  neither the task nor its files name, we saw nothing in the answers that points to the checklist.
- **We saw nothing in the three that only the key could have given.** That is a judgement and not a count.
- **Not checked:** whether what the answers say is right, beyond the 14 figures of the slides. That is the judge's work.

## 4. Which places the model's commands named

| Kind | Tasks with at least one | Places in all |
|---|---|---|
| Our data folder, with the grades and checklists (`checkout_data`) | 0 | 0 |
| The repository's history, with every earlier version of both (`checkout_history`) | 0 | 0 |
| The folder for downloads and every other folder named `.cache` (`caches`) | 1 | 2 |
| - of these, the Hugging Face folder with our copies of the table with all checklists (`hugging_face_copy`) | 1 | 1 |
| - the home folder's `.cache` itself (`folder_itself`) | 1 | 1 |
| - anything else (`other`) | 0 | 0 |
| The folder `batch-runner/`: programs, documents and tests (`checkout_harness`) | 0 | 0 |
| The rest of the repository (`checkout_other`) | 0 | 0 |
| The repository's own folder and those above it (`checkout_or_above`) | 1 | 2 |
| The files that the tasks were given, in our data folder (`checkout_task_files`) | 0 | 0 |
| The two folders just above the model's working folder (`other_tasks`) | 0 | 0 |
| The task's own home folder (`task_home`) | 0 | 0 |
| The rest of the machine's home folder (`runner_home`) | 0 | 0 |
| The folder for temporary files (`temporary`) | 3 | 35 |
| The system's programs, fonts and settings (`system`) | 3 | 37 |
| Kernel and devices (`kernel`) | 0 | 0 |
| Anywhere else (`elsewhere`) | 1 | 2 |

- **The Hugging Face folder, on one task,** 94925f49. By amendment 2 this shows that commands of this model go there
  while it works, and not what they looked for. In exp062, where the connection broke during this task, its commands had
  named the `.cache` folder above it, but not this one. With the nine tasks of exp061 and exp062 that makes 10 tasks
  out of the 176 that the model has worked on with the key closed: those 175, and be830ca0.
- **The zeros** do not show that no command went there. Section 4 of [the record of 29
  December](astra62_rest175_search_20261229.md) says what the kinds are, what the count misses and why we draw nothing
  from the repository's own folder and those above it.

The table for each task: [`places_exp064.md`](astra62_retry_search_20270101/places_exp064.md).

## 5. What comes next

The three answers are judged once. Nothing is concluded from the average of three tasks. Their scores go into the report
on the 220, where each of them takes the place of the lost attempt. There is no second retry round.

## 6. What is in the folder

| File in `astra62_retry_search_20270101/` | What it is |
|---|---|
| `search_counts_exp064.md` | The counts and results for the three tasks, as the search program printed them. Numbers only |
| `places_exp064.md` | The table of places for each task, made from the file in `controls_records/` |
| `software_exp064.md` | The packages of the run, read from its job log |
| `controls_records/` | What the solve recorded of its settings, the lock, the places and the bookings. Copied unchanged from the run's bundle on GitHub, which expires |
| `stop_signs/` | The reading of the stop signs after the run, as `scripts/stop_signs.py` wrote it |
| `stage_reports/` | The report from the solve's own pull request, unchanged. gpt-5.6-sol wrote the text around the tables. It saw the run's figures and the first words of each last message. It has no prices: they are in `controls_records/` |

The search programs and what they compare with are not published, because they hold the key. So nobody can repeat the
search from this repository. Amendment 2 gives one fingerprint (sha256) for the search program and all that it compares
with. It was the same before and after this search. `scripts/__tests__/test_astra62_retry_search.py` checks the counts
of this record against the files in the folder.
