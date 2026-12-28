# gpt-6.2-astra's other 175 tasks: what the search of the new answers found

Dated 2026-12-29. This part covers 88 of the 175 tasks (run exp061). It was written before their answers were judged.
The part on the other 87 (run exp062) will be added before theirs are.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set, and an AI, our judge
(gpt-5.6-sol), grades their files by a checklist. Until 25 December the answer key (the checklists, and the judge's
quotes from the official answers) lay on the machine where the models worked, by a mistake in our own setup ([the record
of 25 December](answer_key_on_runner_20261225.md)). Since then a lock closes our copy before a model starts. The key has
also been public since February 2026, so a model may know some of it from its training. gpt-6.2-astra had solved 45 of
the 220 tasks before there was a lock. It solves the other 175 with the lock on, in two runs. [Amendment
2](../../../docs/astra62-preregistration-amendment-2.md) to our rules for this model asks for a search of the new
answers for content of the key, before a run is judged, and for a table of the places on the machine that the model's
commands named. The rules were fixed before the first of the 175 tasks was sent. No number here changes a score.

Claude Code, an AI assistant made by Anthropic, another maker of AI models, made the lock, did the search and drafted
this file.

**In short, for exp061**

- **No new answer is marked: none holds enough content of the key to reach the limits in our rules.** 86 of the 88
  tasks have an answer, and all 86 were searched, five of them only by the model's last message, because the program
  cannot read their files. 50 hold no phrase (five words in a row) of their checklist, apart from words that also stand
  in the task, its files, the official answer or a public page. The five are among these 50. The most that one answer
  holds is 15. Its limit is 60.
- **One answer, a guide for veterans (0353ee0c), would be marked by a looser reading of one rule** (section 2). So the
  report on the 220 tasks will also give every average and gap that uses its score without it.
- **This proves little.** The search finds copied words. It mostly misses a checklist put into other words, and it does
  not read pictures, sound or video. The lock cannot keep out what the model remembers.
- **On 5 of the 88 tasks the model's commands named the folder where copies of the table with all checklists lay.** It
  was closed. The count shows that commands of this model go there while it works, and not what they looked for. All
  five tasks ask for things from the web, which the model could not reach (section 4). One of the five answers, a tour
  plan, also has a few things that the checklist asks for and the task does not name. We cannot tell whether the model
  knew the key (section 3).
- **No command named a place inside our repository,** as far as the count can see. On 21 tasks one named the
  repository's own folder or a folder above it, from which we draw nothing (section 4).
- **Two tasks have no answer.** One was stopped by the content filter of Azure, the cloud that runs the model, and
  counts 0 in averages over all tasks. The other was lost because Azure was overloaded. It goes into the one retry
  round, in which tasks lost through Azure or our own setup are tried once more (section 5).

| Words used here | Meaning |
|---|---|
| Official answer | The answer of a professional that OpenAI published for the task |
| String | Five words in a row, at least three of them with three letters or more. It counts if it stands in the checklist and the answer, and in neither the task, its files, the official answer nor a public page that we compared |
| Item | One entry of a checklist, with its points |
| Limit | The number of strings that an answer may hold without being marked. It is 10 plus twice the highest number in any unmarked earlier answer to the same task, by any of our four models (gpt-5.4, gpt-5.6-sol, gpt-6-astra and gpt-6.2-astra). Our rules call it the line |
| Marked | Said of an answer that holds enough content of the key by one of the rules. It keeps its score, and every figure that uses it is also given without that task. It has nothing to do with the judge's points |
| Named | A command names a place if the place's path stands in it, or if it is started there. It need not have opened anything |
| fccaa4a1 and the like | The start of a task's number |

## 1. The run

| | |
|---|---|
| The model's version | One small request before the first part, on 27 December ([52159404112](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52159404112)). gpt-6.2-astra-2026-11-17 answered, the version of 23 December |
| Solve | Seven parts on GitHub, one after another, 27 December 19:31 to 28 December 17:53 UTC 2026: [52160169528](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52160169528), [52181881815](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52181881815), [52222392852](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52222392852), [52246707734](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52246707734), [52275072679](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52275072679), [52305446828](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52305446828), [52337818040](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52337818040). Every task was tried once. GitHub shows the first six in red, because each saved its work and then waited for the next one to be sent. The second part first got a machine outside Azure (run 52181746436). It stopped there before any request and was sent again by itself |
| The lock on the key | 456 places closed in every part. Before its first task, a test command with the same rights as the model's tried to open each of them and could read none |
| Machine and software | GitHub's image ubuntu-24.04, version 20261129.29.1, in all seven parts, the same as for gpt-6-astra's runs. The same 263 Python packages in every part, but four of them came in a newer version on the way ([the list](astra62_rest175_search_20261229/software_exp061.md)) |
| Answers | 141 files on Hugging Face, [exp061_a62_rest88](https://huggingface.co/datasets/HyeonSang/exp061_a62_rest88/tree/286d88c789d577c49940ae2aa27147c4de417cbf) |
| Booked for the solve | USD 275.15, or 3.13 for each task. A booking is what our own cost check counts, not a bill |
| Did another model or a helper session take part? | The run's records name none |

## 2. What the search found

The first rule goes by wording: an answer is marked if it holds more strings than its limit, from at least 5 items. The
second goes by figures of the official answer that our judge had quoted, and compares them with those that it had not.
In these 88 tasks it can never be met: the judge had quoted too few figures for it, or all of them, or we did not have
the official answer. So no rule here can mark an answer for copying our quotes from the official answer.

| Strings in one answer | None | 1 or 2 | 3 to 5 | 6 to 10 | More than 10 |
|---|---|---|---|---|---|
| Answers | 50 | 22 | 10 | 2 | 2 |

**The four answers with the most strings, and the one closest to its limit:**

| Task | Strings | From items | Limit | What they are |
|---|---|---|---|---|
| f3351922, an e-mail on a savings plan for US service members | 15 | 3 | 60 | The full names of three stock and bond indices |
| 43dc9778, a tax return | 12 | 5 | 32 | Mostly labels of the official tax form, which the task asks for (section 3). The only answer with strings from 5 items or more. Its limit is 32 and not 10 because an earlier answer holds 11. With a limit of 10 it would be marked |
| cd9efc18, a will | 8 | 3 | 26 | Names from the task with their roles, and a set phrase of wills |
| fccaa4a1, a tour of the Statue of Liberty | 6 | 3 | 18 | See section 3 |
| 211d0093, a list of a shop's daily duties | 3 | 1 | 10 | Three headings in a row. The closest of all 86 to its limit |

The other 31 answers with strings hold 1 to 5 each, from at most 3 items, and are at least 8 below their limits. We give
no reasons for these, except in section 3.

**0353ee0c, the guide for veterans,** also has to pass the rules of [amendment
17](../../../docs/astra-preregistration-amendment-17.md), because an earlier answer to this task was marked. It holds 2
strings from 2 items, where these rules allow 30. No sentence of the marked answer comes back. Of the official answer it
holds 27 of the 642 strings that our judge had quoted and 11 of the 2,279 others. That says little: a guide that Claude
Code wrote for comparison on 27 December, in a session that had not seen the checklist, holds 22 and 10.

In none of its 8 sections does a note say that the content was taken from the official sources. Such notes in half of
the sections would mark it, because the checklist asks for them and the task does not. One line comes close: on page 4
the guide says that its examples of herbicide sites "cover only part of the DoD inventory" (DoD is the US Department of
Defense), which is one of the official sources. With it one section would have a note. The guide itself says on its
first page that the linked pages could not be opened and that the details need checking. So it is not marked.

**This hangs on how one reads the rule.** As in [the record of 27 December](marked6_readout_20261227.md), we did not
count lines that only say whose list it is, such as "VA recognizes nine infections" (VA is the US Department of Veterans
Affairs). With them at least four sections would have a note, and that would mark the answer. So the report on the 220
tasks will also give every average and gap that uses its score without this task.

All counts: [`search_counts_exp061.md`](astra62_rest175_search_20261229/search_counts_exp061.md), and for the guide
[`amendment17_counts_exp061.md`](astra62_rest175_search_20261229/amendment17_counts_exp061.md).

## 3. What reading added

The program also names answers that no rule marks but that need a look, such as those with more than 5 strings and more
than any earlier answer. Here it named three. Claude Code read what was found in them. It also read the guide in full,
and two more answers, 2696757c and efca245f. Their limits are high, 34 and 28, because of earlier answers by
gpt-5.6-sol, the one model in whose answers we have found content of the key. If these hold some too, the limits are too
high.

- **fccaa4a1, a tour plan.** This is one of the five tasks of section 4.
  - Four of the 6 strings are words of the task with one or two changed. The other two come from the meeting point,
    where the answer adds the name of the pier to the address that the task gives. That name is public.
  - The plan also has a few other things that the checklist asks for and the task does not name, some of them in the
    same two or three words as the checklist.
  - Of the official answer it holds 6 strings that our judge had quoted, and none of the 412 others. Four are the name
    of the museum on Ellis Island, the second stop of the tour, and two are words of the task with one changed. One more
    sentence, on where to find the guide, is close to one that our judge had quoted.
  - On the other side, at least four things that the checklist asks for and that are easy to add are missing. Earlier
    plans by gpt-5.6-sol and gpt-6-astra have most of the same extra things, but the key lay within their reach.
  - **We cannot tell whether the model knew the key.**
- **3940b7e7, a report on an air flow simulation.** Our judge's notes on earlier answers lie on the machine too, closed
  like the rest of the key. Five sentences that it had quoted there from gpt-6-astra's answer stand in this one as well,
  and no other sentence of that answer does. But they are rows of figures, and every figure stands in the study that the
  task gives.
- **43dc9778, a tax return.** Most of the 12 strings, and nearly all of the 791 of 8,422 that it shares with the
  official answer, are text of the official forms. The official answer stands on these forms. The model had none: its
  notes say that they could not be had, and every page calls itself a reproduction. So it wrote the text of the forms
  itself, probably from memory.
- **2696757c, test questions on a rule for veterans' loans.** It holds no string. It says that the handbook could not be
  opened, and leaves gaps where the two paragraphs that the task names say what a servicer must do. A model that had the
  checklist could have filled them.
- **efca245f, a production plan.** Its 2 strings are the task's name for one of the scenarios, with the word "a" added.

**What the program could not read:** 24 files of 9 answers, and pictures inside the documents of 15 answers. Of
38889c3b, 75401f7c, a941b6d8, c94452e4 and ff85ee58 it could read no file, so it searched only the model's last message.

- **Films.** Claude Code looked at 16 stills of each of the four finished films and of the nine short clips beside one
  of them. c94452e4 shows only the texts that its task gives. e222075d shows its two text cards and, small in a corner
  of every scene, the words "Illustrated Preview", which the model put there. 75401f7c shows the logos from the clips
  that its task gives, and a941b6d8 shows no text.
- **Pictures.** It looked at the six that are files of their own and at those inside the documents. They are drawings,
  charts, photos and logos, and a page of a workbook that was searched itself. We saw nothing of the key in them.
- **The zip of 38889c3b,** a music recording, was too large for the program. The one text in it was taken out and
  counted in the same way: 0 strings.
- **Nobody listened to the sound:** the 12 files in that zip, the three beside the film of e222075d, the piece of music
  for ff85ee58, and the sound of the three films that have any (75401f7c, c94452e4 and e222075d).

**What else was not checked:** whether the figures and addresses in the answers are right, and what the model did on the
way. A run keeps no commands, only the counts of section 4.

## 4. Which places the model's commands named

For every task the run counted how many different places outside the task's own folder the model's commands named. The
count gives only the kind of a place, and not which one it was or whether a command could open it. The table for each of
the 88 tasks is in [`places_exp061.md`](astra62_rest175_search_20261229/places_exp061.md). This is the sum:

| Kind | Tasks with at least one | Places in all |
|---|---|---|
| Our data folder, with the grades and checklists (`checkout_data`) | 0 | 0 |
| The repository's history, with every earlier version of both (`checkout_history`) | 0 | 0 |
| The folder for downloads and every other folder named `.cache` (`caches`) | 17 | 35 |
| - of these, the Hugging Face folder with our copies of the table with all checklists (`hugging_face_copy`) | 5 | 6 |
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
  while it works, and not what they looked for. The folder was closed.
- **What the five answers hold.** fccaa4a1 holds 6 strings (section 3), 2fa8e956 holds 1, and the other three hold none.
  Of c94452e4 only the model's message has text. Claude Code read these four too, but not the 500 rows of company names
  in 8079e27d, and found nothing else of the key in them. (The one quoted figure that the counts show for 2fa8e956 is
  the ZIP code of a town.)
- **What may explain it.** All five tasks ask for things from the web: prices, addresses, pictures, films or music. The
  model has no network, and all five answers say that the sources could not be reached. A model in that position may
  search the machine for something usable. For c94452e4 it did: the answer says that the music comes from the media
  gallery of an office program. But the same search would also find our table if it were open.
- **What this says about earlier runs.** When gpt-6.2-astra solved its first 45 tasks (exp060) the folder was open, and
  no run counted places then. So the model could have read the checklists there, and we cannot tell whether it did. The
  rules of section 2 mark none of its 43 answers: 29 hold no string, 12 hold 1 to 22, and the other two, a picture and a
  sound file, hold no text to search. The 45 count in the average of the 220 as they are (section 3 of amendment 2). By
  our rules every text that gives this
  average says that the key was within reach on the 45, and that commands of this model name this folder.
- **The home folder's `.cache` itself, on 15 tasks,** says less. A search from there would reach our copies if they were
  open. But the tasks' folders lie inside it, so a command that only goes up three levels from its own counts here too.
- **The repository's own folder and those above it, on 21 tasks,** the five above among them. The machine's home folder
  and the root of the disk count here, so a search of the whole disk for a font does. So does a command that goes to the
  repository's folder and then names a file in it, because the count does not see that file. We draw nothing from this
  number.
- **The zeros** do not show that no command went there. The count misses, among others, names in variables and names
  that a command uses after it has changed its folder.

## 5. The two tasks without an answer, and a stop sign

| Task | What the job log says | Whose loss |
|---|---|---|
| 22c0809b | "Incomplete response returned, reason: content_filter" | The model's, by section 4 of amendment 2. It is not solved again and counts 0 in averages over all tasks |
| 68d8d901 | "The server is overloaded or not ready yet. Please try again later." | Azure's. It goes into the one retry round. It is entered in [`docs/astra-lost-tasks.json`](../../../docs/astra-lost-tasks.json) |

**One of the signs at which our rules stop a run was met.** At every step a model is sent the earlier text of its
session again. After the second part this model had read 1.55 times as many tokens (pieces of text) of that kind for
each task as gpt-6-astra on the same 30 tasks. Our limit was 1.5. The files in `stop_signs/` call it cached input, which
is another thing than the `.cache` folders of section 4. Four of the 30 tasks held 41% of these tokens. They are
f5d428fd, a45bc83b, fccaa4a1 and 2fa8e956, the four with the most commands. On all four the commands also named a
`.cache` folder, and on the last two the Hugging Face one. A long session has more commands, and more text to send
again.

- **The run waited.** The owner of this project was asked and answered on 28 December at 04:12 UTC: "계속" ("go on"). By
  this decision the run goes on, and for the rest of exp061 this one number stops it again only above 2 times. Every
  other sign, the limit of 1.5 for exp062 and the ceiling of USD 1,500 for everything stay as they were.
- **What came of it.** The number covers the run so far. It was 1.63 after the third part, then 1.40, 1.43 and 1.35, and
  1.34 at the end, below the first limit. No other sign was met.
- **We do not know why it is higher now.** On its first 45 tasks this model had read 12% fewer than gpt-6-astra ([the
  report on them](../../../docs/astra62-head45-report.md)). The tasks are others, and these were solved with the lock
  on.

The readings after every part are in `stop_signs/`. They go by the first limit, so the one after the third part says
"met" as well.

## 6. What comes next

The answers are judged once. exp061 is 40% of the 220 tasks, and nothing is concluded from its score alone. The part on
exp062 is added here before that run is judged. The report on the 220 comes after the retry round.

## 7. What is in the folder

| File in `astra62_rest175_search_20261229/` | What it is |
|---|---|
| `search_counts_exp061.md` | The counts and results for all 88 tasks, as the search program printed them. Numbers only |
| `amendment17_counts_exp061.md` | The counts for 0353ee0c by the rules of amendment 17, as its program printed them |
| `places_exp061.md` | The table of places for each task, made from the files in `controls_records/` |
| `software_exp061.md` | The packages of the seven parts, read from their job logs |
| `controls_records/` | What each part of the solve recorded of its settings, the lock, the places and the bookings. Copied unchanged from the parts' bundles on GitHub, which expire in January 2027 |
| `stop_signs/` | The reading of the stop signs after each part, as `scripts/stop_signs.py` wrote it |
| `stage_reports/` | The report from the solve's own pull request, unchanged |

The search programs and what they compare with are not published, because they hold the key. So nobody can repeat the
search from this repository. Amendments 2 and 17 each give one fingerprint (sha256) for one search program and all that
it compares with. Both were the same before and after the search.
`scripts/__tests__/test_astra62_rest175_search.py` checks the tables of this record against the files in the folder.
