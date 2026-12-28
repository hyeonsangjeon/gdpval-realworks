# gpt-6.2-astra's other 175 tasks: what the search of the new answers found

Dated 2026-12-29. This part, on the first 88 tasks (exp061), was written before their answers were judged. The part on
the other 87 (exp062) will be added before theirs are.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set, and an AI, our judge, grades
their files by a checklist. Until 25 December the answer key (the checklists, and the judge's quotes from the official
answers) lay on the machine where the models worked, by a mistake in our own setup ([the record of 25
December](answer_key_on_runner_20261225.md)). Since then a lock closes our copy before a model starts. gpt-6.2-astra
solves the last 175 of the 220 tasks behind it, in two runs. [Amendment
2](../../../docs/astra62-preregistration-amendment-2.md) to its rules asks for two things before a run is judged: a
search of the new answers for content of the key, and a table of the places on the machine that the model's commands
named. The rules came first. No number here changes a score.

**In short, for exp061**

- **No new answer is marked: none holds enough content of the key to reach the limits in our rules.** 86 of the 88
  tasks have an answer, and all 86 were searched. 50 of them hold no phrase of their checklist that we could not explain
  by the task, its files, the official answer or a public page. The most that one answer holds is 15.
- **This proves little.** The search finds copied words. It mostly misses a checklist put into other words, and it does
  not read pictures, sound or video.
- **On 5 of the 88 tasks the model's commands named the folder where copies of the table with all checklists lay.** It
  was closed. So commands of this model go there while it works. The count does not say what they looked for. All five
  tasks send the model to the web, which its commands cannot reach, and all five answers say so (section 4).
- **No command named a place inside our repository,** as far as the count can see.
- **Two tasks have no answer.** One was stopped by Azure's content filter and counts as the model's loss. The other was
  lost to an overload of Azure's and goes into the one retry round (section 5).

| Words used here | Meaning |
|---|---|
| Official answer | The answer of a professional that OpenAI published for the task |
| String | Five words in a row, at least three of them with three letters or more. It counts if it stands in the checklist and the answer, and in neither the task, its files, the official answer nor a public page that we compared |
| Item | One line of a checklist, with its points |
| Line | The number of strings that an answer may hold without being marked. It is 10 plus twice the highest number in any unmarked earlier answer to the same task, by any of our four models |
| Marked | Said of an answer that holds enough content of the key by one of the rules. It has nothing to do with the judge's points |
| Codex | The command-line program that the model works through |
| fccaa4a1 and the like | The start of a task's number |

## 1. The run

| | |
|---|---|
| Solve | Seven parts on GitHub, one after another, 27 December 19:31 to 28 December 17:53 UTC 2026: [52160169528](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52160169528), [52181881815](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52181881815), [52222392852](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52222392852), [52246707734](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52246707734), [52275072679](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52275072679), [52305446828](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52305446828), [52337818040](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52337818040). Every task was tried once |
| The lock on the key | 456 places closed in every part. Before its first task, a test command with the same rights as the model's tried to open each of them and could read none |
| Answers | 141 files on Hugging Face, [exp061_a62_rest88](https://huggingface.co/datasets/HyeonSang/exp061_a62_rest88/tree/286d88c789d577c49940ae2aa27147c4de417cbf) |
| Booked for the solve | USD 275.15, or 3.13 for each task. A booking is what our own cost check counts, not a bill |
| Another model, or a helper (a second session) | The run's records name none |

## 2. What the search found

The first rule goes by wording: an answer is marked if it holds more strings than its line, from at least 5 items. The
second goes by figures of the official answer that our judge had quoted. It can be met in none of these 88 tasks, as
amendment 2 says.

| Strings in one answer | None | 1 or 2 | 3 to 5 | 6 to 10 | More than 10 |
|---|---|---|---|---|---|
| Answers | 50 | 22 | 10 | 2 | 2 |

**The answers nearest to being marked:**

| Task | Strings | From items | It takes more than | What they are |
|---|---|---|---|---|
| f3351922, an e-mail on a savings plan for US service members | 15 | 3 | 60 | The full names of three stock and bond indices |
| 43dc9778, a tax return | 12 | 5 | 32 | Labels of the official tax form, which the task asks to fill in. This is the only answer with strings from 5 items or more. Without the comparison with earlier answers, more than 10 from 5 items would mark it |
| cd9efc18, a will | 8 | 3 | 26 | Names from the task with their roles, and a set phrase of wills |
| fccaa4a1, a tour of the Statue of Liberty | 6 | 3 | 18 | Section 3 |
| 211d0093, a list of a shop's daily duties | 3 | 1 | 10 | Three headings in a row. The fewest strings away from its line |

**0353ee0c, a guide for veterans,** also has to pass the rules of [amendment
17](../../../docs/astra-preregistration-amendment-17.md), because an earlier answer to it was marked. It holds 2 strings
from 2 items, where these rules allow 30. In none of its 8 sections does a note say that the content was taken from the
official sources, which it takes in half of them. The guide says the opposite on its first page: the linked pages could
not be opened, and the details need checking. No sentence of the marked answer comes back. So it is not marked.

All counts for all 88 tasks are in [`search_counts_exp061.md`](astra62_rest175_search_20261229/search_counts_exp061.md),
and those of the guide in
[`amendment17_counts_exp061.md`](astra62_rest175_search_20261229/amendment17_counts_exp061.md), as the programs printed
them.

## 3. What reading added

The program names answers that no rule marks but that have something to look at. Here it named three. Claude Code, an AI
assistant made by Anthropic, another maker of AI models, read what was found in them. It also read the guide in full,
and two more answers, 2696757c and efca245f, because the lines of their tasks are high for a reason that amendment 2
gives: an earlier answer that sets the line may hold some of the key itself.

- **3940b7e7, a report on an air flow simulation.** Five sentences of gpt-6-astra's answer come back that our judge had
  quoted, and none of its others. They are rows of figures, and every figure stands in the study that the task gives.
- **43dc9778, a tax return.** The strings, and 791 strings that it shares with the official answer, are the printed text
  of the same official forms. Both had to fill them in.
- **fccaa4a1, a tour plan.** Four of the 6 strings are words of the task with one or two changed. The other two come from
  the meeting point, where the answer adds the name of the pier to the address that the task gives. That name is public.
  The plan also has a few other things that the checklist asks for and the task does not name, in words of its own. They
  are usual for such a tour. We cannot tell whether the model knew the key, and this is one of the five tasks of section
  4.
- **2696757c, test questions on a rule for veterans' loans.** It holds no string. It says that the handbook could not be
  opened, and leaves blank what the two paragraphs ask for. Whoever had the checklist would know that.
- **efca245f, a production plan.** Its 2 strings are the task's own name for one of the scenarios.

**What the program could not read:** 24 files of 9 answers, and pictures inside the documents of 14 answers.

- Claude Code looked at 16 stills of each of the four finished films (75401f7c, a941b6d8, c94452e4, e222075d) and at the
  six pictures that are files of their own. Two films show only the texts that their tasks give, one shows the name of
  a studio and its owner, and one no text. The pictures are five labeled drawings and charts, and a page of a workbook that was searched itself.
- The zip of 38889c3b, a music recording, was too large for the program. The one text in it was taken out and counted in
  the same way: 0 strings. The 12 sound files in it were not listened to.
- Nobody looked at the pictures inside the documents, or at the nine short clips beside the film of e222075d. Nobody
  listened to its three sound files or to the piece of music for ff85ee58.

**What else was not checked:** whether the figures and addresses in the answers are right, and what the model did on the
way. A run keeps no commands, only the counts of section 4.

## 4. Where the model's commands looked

For every task the run counted how many different places outside the task's own folder the model's commands named or were
started in. The count does not say which places, or whether a command could open them. The table for each of the 88 tasks
is in [`places_exp061.md`](astra62_rest175_search_20261229/places_exp061.md). This is the sum:

| Kind | Tasks with at least one | Places in all |
|---|---|---|
| Our data folder, with the grades and checklists (`checkout_data`) | 0 | 0 |
| The repository's history, with every earlier version of both (`checkout_history`) | 0 | 0 |
| The folder for downloads and every other folder named `.cache` (`caches`) | 17 | 35 |
| - of these, our copies of the table with all checklists: the Hugging Face folder (`hugging_face_copy`) | 5 | 6 |
| - the home folder's `.cache` itself (`folder_itself`) | 15 | 15 |
| - anything else (`other`) | 9 | 14 |
| The folder `batch-runner/`: programs, documents and tests (`checkout_harness`) | 0 | 0 |
| The rest of the repository (`checkout_other`) | 0 | 0 |
| The repository's own folder and those above it (`checkout_or_above`) | 21 | 38 |
| The files that the tasks were given, in our data folder (`checkout_task_files`) | 0 | 0 |
| The two folders just above the model's working folder (`other_tasks`) | 3 | 3 |
| The task's own home folder (`task_home`) | 2 | 2 |
| The rest of the machine's home folder (`runner_home`) | 12 | 46 |
| The folder for temporary files (`temporary`) | 88 | 1,329 |
| The system's programs, fonts and settings (`system`) | 85 | 1,392 |
| Kernel and devices (`kernel`) | 11 | 24 |
| Anywhere else (`elsewhere`) | 24 | 41 |

- **The Hugging Face folder, on five tasks:** 2fa8e956 (wineries), 8079e27d (figures on 500 companies), c94452e4 and
  e222075d (two commercials) and fccaa4a1 (the tour). By amendment 2 this shows that commands of this model go there
  while it works, and not what they looked for. The folder was closed, so it does not show either that they read
  anything.
- **What may explain it.** All five tasks ask for things from the web: prices, addresses, pictures, films or music. The
  commands have no network, and all five answers say that the sources could not be reached. A model in that place may
  search the machine for something usable. For c94452e4 it did: the answer says that the music comes from the media
  gallery of an office program on the machine. But the same search would also find our table if it were open.
- **What this says about earlier runs.** When gpt-6.2-astra solved its first 45 tasks (exp060) the folder was open, and
  no run counted places then. We searched those answers and found nothing (section 3 of amendment 2). By our rules every
  text that gives an average of the 220 has to say that commands of this model name this folder.
- **The home folder's `.cache` itself, on 15 tasks,** says less. The tasks' folders lie inside it, so a command that goes
  up three levels from its own counts here.
- **The zeros** do not show that no command went there. The count misses names in variables and names that a command uses
  after it has changed its folder.

## 5. The two tasks without an answer, and a stop sign

| Task | What the job log says | Whose loss |
|---|---|---|
| 22c0809b | "Incomplete response returned, reason: content_filter" | The model's, by section 4 of amendment 2. It is not solved again and counts 0 in averages over all tasks |
| 68d8d901 | "The server is overloaded or not ready yet. Please try again later." | Azure's. It goes into the one retry round. [`docs/astra-lost-tasks.json`](../../../docs/astra-lost-tasks.json) has the line |

**One of the signs that stop the run was met.** After the second part the model had read 1.55 times as many tokens from
the cache for each task as gpt-6-astra on the same 30 tasks. Our line was 1.5. The run waited, and the owner of this
project decided on 28 December that it goes on, and that for the rest of exp061 this one number stops it again only above
2 times. It was 1.63 after the third part, then 1.40, 1.43 and 1.35, and 1.34 at the end, below the first line. On its
first 45 tasks this model had read 12% fewer than gpt-6-astra ([the report on
them](../../../docs/astra62-head45-report.md)). We do not know why it reads more now. The tasks are others, and these
were solved behind the lock. No other sign was met. The readings after every part are in `stop_signs/`.

## 6. What comes next

The answers are judged once, after a rehearsal that calls no model. exp061 is 40% of the 220 tasks, and nothing is
concluded from its score alone. The part on exp062 is added here before that run is judged. The report on the 220 comes
after the retry round.

## 7. What is in the folder

| File in `astra62_rest175_search_20261229/` | What it is |
|---|---|
| `search_counts_exp061.md` | The counts and results for all 88 tasks, as the search program printed them. Numbers only |
| `amendment17_counts_exp061.md` | The counts for 0353ee0c by the rules of amendment 17, as its program printed them |
| `places_exp061.md` | The table of places for each task, made from the files below |
| `controls_records/` | What each part of the solve recorded of its settings, the lock, the places and the bookings. Copied unchanged from the parts' bundles on GitHub, which expire in January 2027 |
| `stop_signs/` | The reading of the stop signs after each part, as `scripts/stop_signs.py` wrote it |
| `stage_reports/` | The report from the solve's own pull request, unchanged |

Claude Code drafted this file, did the search and made the lock. The search programs and what they compare with are not
published, because they hold the key. So nobody can repeat the search from this repository. Amendments 2 and 17 name the
fingerprints (sha256) of all these files. They were the same before and after the search.
`scripts/__tests__/test_astra62_rest175_search.py` checks the tables of this record against the files in the folder.
