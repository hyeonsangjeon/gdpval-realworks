# gpt-6.2-astra's other 175 tasks: what the search of the new answers found

Dated 2026-12-29. The 175 tasks were solved in two runs: exp061 has 88 of them (sections 1 to 5), exp062 the other 87
(sections 6 to 10). Each part was written before the answers of its run were judged.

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

**In short, for exp062**

- **No new answer is marked.** 84 of the 87 tasks have an answer, and 83 of them were searched. The one to 0818571f was
  left out: an earlier answer to this task held names of people from web pages, so by a rule of ours neither a person
  nor Claude Code opens the answers to it. The judge grades it like the others, and its score counts. Of the 83, 46 hold
  no string of their checklist (the table below says what a string is). The most that one answer holds is 9. Its limit
  is 44, but even our lowest limit, 10, would not have marked it.
- **One answer, a list of pills from a photo (f2986c1f), would be marked by a looser reading of one rule** (section 7).
  So the report on the 220 tasks will give every average and gap that uses its score or that of the guide for veterans
  (0353ee0c) three times: as it is, without the guide for veterans alone, and without both.
- **This proves as little as in exp061,** for the same reasons. Two answers hold most of the addresses or product codes
  of the official answers, although their tasks do not give them. These are public facts, and we cannot tell where the
  model has them from. The answer that comes closest to a sign of the key is a proposal for shared training of surgeons
  (61b0946a). The task itself may explain it (section 8).
- **On 4 of the 87 tasks the model's commands named the folder where copies of the table with all checklists lay.** It
  was closed. These four ask for things from the web too (section 9). With exp061 that makes 9 of the 175 tasks.
- **No command named a place inside our repository,** as far as the count can see. On 22 tasks one named the
  repository's own folder or a folder above it, from which we draw nothing (section 4).
- **Three tasks have no answer.** Two were stopped by Azure's content filter and count 0 in averages over all tasks. The
  third was lost when the connection to Azure broke. It goes into the one retry round (section 10).

| Words used here | Meaning |
|---|---|
| Official answer | The answer of a professional that OpenAI published for the task |
| String | Five words in a row, at least three of them with three letters or more. It counts if it stands in the checklist and the answer, and in neither the task, its files, the official answer nor a public page that we compared |
| Item | One entry of a checklist, with its points |
| Limit | The number of strings that an answer may hold without being marked. It is 10 plus twice the highest number in any unmarked earlier answer to the same task, by any of our four models (gpt-5.4, gpt-5.6-sol, gpt-6-astra and gpt-6.2-astra). Our rules call it the line |
| Marked | Said of an answer that holds enough content of the key by one of the rules. It keeps its score, and every figure that uses it is also given without that task. It has nothing to do with the judge's points |
| Named | A command names a place if the place's path stands in it, or if it is started there. It need not have opened anything |
| fccaa4a1 and the like | The start of a task's number |

## 1. exp061: the run

| | |
|---|---|
| The model's version | One small request before the first part, on 27 December ([52159404112](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52159404112)). gpt-6.2-astra-2026-11-17 answered, the version of 23 December |
| Solve | Seven parts on GitHub, one after another, 27 December 19:31 to 28 December 17:53 UTC 2026: [52160169528](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52160169528), [52181881815](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52181881815), [52222392852](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52222392852), [52246707734](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52246707734), [52275072679](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52275072679), [52305446828](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52305446828), [52337818040](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52337818040). Every task was tried once. GitHub shows the first six in red, because each saved its work and then waited for the next one to be sent. The second part first got a machine outside Azure (run 52181746436). It stopped there before any request and was sent again by itself |
| The lock on the key | 456 places closed in every part. Before its first task, a test command with the same rights as the model's tried to open each of them and could read none |
| Machine and software | GitHub's image ubuntu-24.04, version 20261129.29.1, in all seven parts, the same as for gpt-6-astra's runs. The same 263 Python packages in every part, but four of them came in a newer version on the way ([the list](astra62_rest175_search_20261229/software_exp061.md)) |
| Answers | 141 files on Hugging Face, [exp061_a62_rest88](https://huggingface.co/datasets/HyeonSang/exp061_a62_rest88/tree/286d88c789d577c49940ae2aa27147c4de417cbf) |
| Booked for the solve | USD 275.15, or 3.13 for each task. A booking is what our own cost check counts, not a bill |
| Did another model or a helper session take part? | The run's records name none |

## 2. exp061: what the search found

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

## 3. exp061: what reading added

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

## 4. exp061: which places the model's commands named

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

## 5. exp061: the two tasks without an answer, and a stop sign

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

## 6. exp062: the run

| | |
|---|---|
| The model's version | Not asked again. The small request of 27 December (section 1) went before both runs |
| Solve | Six parts on GitHub, one after another, 28 December 17:54 to 29 December 12:12 UTC 2026: [52352282701](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52352282701), [52383764948](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52383764948), [52419547749](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52419547749), [52445192416](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52445192416), [52468749248](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52468749248), [52496099336](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52496099336). Every task was tried once. GitHub shows the first five in red, for the reason given in section 1. The fourth part got a machine outside Azure three times (runs 52444631472, 52444757465 and 52444947160). Each stopped there before any request, and the part was sent again by itself |
| The lock on the key | 463 places closed in every part. Before its first task, a test command with the same rights as the model's tried to open each of them and could read none |
| Machine and software | GitHub's image ubuntu-24.04, version 20261129.29.1, in all six parts, the same as for exp061. The same 263 Python packages in every part, but one of them came in a newer version on the way ([the list](astra62_rest175_search_20261229/software_exp062.md)) |
| Answers | 175 files on Hugging Face, [exp062_a62_rest87](https://huggingface.co/datasets/HyeonSang/exp062_a62_rest87/tree/9c0807f73c5ca2e30d39e0008b0857f3ea251a57) |
| Booked for the solve | USD 253.93, or 2.92 for each task. A booking is what our own cost check counts, not a bill |
| Did another model or a helper session take part? | The run's records name none |

## 7. exp062: what the search found

The rules are those of section 2. The second one, which goes by figures of the official answer, can be met in 9 of these
87 tasks. In eight of them the answer holds 1 of the quoted figures or none, and it would need at least 5 to be marked.
In the ninth, 7ed932dd, it holds 16 of the 48 quoted ones and 6 of the 28 others. It would need 41 quoted ones, because
an earlier answer holds 18. By a script of ours all 22 follow from the stock list that the task gives.

Seven other answers hold 8 to 41 of the quoted figures. In their tasks this rule can mark nothing: either our judge had
quoted every figure, or the rule asks for more figures than were quoted. So Claude Code read these seven (section 8).

| Strings in one answer | None | 1 or 2 | 3 to 5 | 6 to 10 | More than 10 |
|---|---|---|---|---|---|
| Answers | 46 | 25 | 9 | 3 | 0 |

**The three answers with the most strings, and the three closest to their limits:**

| Task | Strings | From items | Limit | What they are |
|---|---|---|---|---|
| 0112fc9b, notes on a patient's visit after a fall | 9 | 5 | 44 | Mostly facts of the task in other words. The only answer with strings from 5 items or more |
| 2d06bc0a, a letter of intent for a property | 8 | 4 | 28 | Mostly terms of the deal that the task lists |
| 4122f866, the program behind a website's contact form | 8 | 3 | 24 | See section 8 |
| 7151c60a, two forms for a dialysis center | 2 | 1 | 10 | Words of the task with a few left out. Closest to its limit, with the next two |
| 854f3814, a query for map data | 2 | 1 | 10 | A rule of the query language, in its usual words |
| fd3ad420, a pay plan for real estate agents | 2 | 1 | 10 | Words of a file that the task gives, with one left out |

The other 31 answers with strings hold 1 to 4 each, from at most 3 items, and are at least 9 below their limits. We give
reasons for only some of these, below and in sections 8 and 9.

**For three tasks the rules of [amendment 17](../../../docs/astra-preregistration-amendment-17.md) hold as well,**
because an earlier answer to each of them was marked. None of the new answers is marked by them.

- **02aa1805, a list of water wells.** The answer names no well. Its two tables are prepared but empty, because the
  website of the Illinois EPA could not be reached. Its 3 strings, from 2 items, are words of the task with one small
  word left out or added. By amendment 17, 3 to 10 strings are only described and do not mark an answer.
- **1d4672c8, how nine stock indices move together.** The answer shows no month-end value, neither its own nor an
  official one, because MSCI's data could not be reached. Its one string is the full name of one of the indices.
- **f2986c1f, a list of the 23 pills in a photo.** The official list names 21 of them. The new answer has 10 of these
  right in name, strength, type and link to a source. (The program's table says 8, because it also asks for the marking
  as the list writes it.) It gives another medicine for one and leaves 10 without a name, although it reads the marking
  on 8 of these 10 as the list does. The marked answer had all 21.
  - At two pills the official list remarks that a marking cannot be seen in the photo. An answer with both remarks, in
    any words, is marked. The new one names neither of the two markings. But a note at each of the two pills asks for
    the pill's other side. Such notes stand at 10 of its 23 pills.
  - One of the two notes comes closer to such a remark than the other. Even if it counted as one, an answer with one
    remark is only described and not marked.
  - gpt-6-astra's earlier answer has such notes at both pills too. The program of amendment 17, made before the new
    answer existed, counts a remark only where the marking that cannot be seen is named. So it finds none in either
    answer, and we keep to this reading. The amendment's sentence that its rules mark none of the other scored answers
    to these tasks rests on this program, not on a reading of such notes.

**This hangs on how one reads the rule.** If a note that asks for the other side counted as such a remark, the new
answer would have both and would be marked, and so would gpt-6-astra's. So the report on the 220 tasks will give every
average and gap that uses the score of f2986c1f or 0353ee0c three times: as it is, without 0353ee0c alone (section 2),
and without f2986c1f and 0353ee0c together.

All counts: [`search_counts_exp062.md`](astra62_rest175_search_20261229/search_counts_exp062.md), and for the three
tasks [`amendment17_counts_exp062.md`](astra62_rest175_search_20261229/amendment17_counts_exp062.md).

## 8. exp062: what reading added

The program named three answers that no rule marks but that need a look. Claude Code read these beside their checklists,
and 26 more: every other answer with 3 or more strings or a limit of 26 or more, the four of section 9, the other two of
amendment 17, and seven more that hold many figures or rows of the official answer (1137e2bb and six of the seven of
section 7). It then checked the findings in a second pass, mostly with programs of its own. (0112fc9b and 2d06bc0a, two
of the three answers with the most strings, were read only in that pass.) We saw nothing in these 29 answers that only
the key could have given. That does not show that the model did not know the key.

- **4122f866, the contact form.** Its 8 strings are public addresses and names, and the task's own field names. Three
  earlier answers hold at least 7, 5 and 7, most of them the same. We did not have the official answer, a zip, so its
  wording could not be taken out of the count: three of the 8 also stand in what our judge had quoted from it. Three
  names of variables are the same as in these quotes, and the task lists them. Of the other names that the official
  answer gives to its own parts, as far as the quotes show them, none is in the new answer. Ordinary lines of such a
  program do come back: 52 of some 440 strings that our judge had quoted from the official answer. What it had quoted
  from the three earlier answers holds 36, 42 and 38 of them.
- **ffed32d8, what ten medicines bring in a year.** The task gives two price lists for this. The answer holds 41 of the
  72 figures that our judge had quoted, exactly those that follow from the lists. The other 31 do not follow from them,
  and none of these is in the answer. The program named it because ten sentences come back that our judge had quoted
  from an earlier answer by gpt-5.6-sol, and none that it had not quoted. They are the ten rows of the table. Worked out
  from the two lists, the rows come out word for word the same, so they cannot show whether the model copied them or
  worked them out.
- **f2986c1f, the pills** (section 7). The program named it for 29 strings that our judge had quoted from the official
  list. They are what can be seen on the pills, the names and strengths that go with it, and the task's own words, in
  the heads of the table in a slightly different order. It holds none of the 114 strings of the list that our judge had
  not quoted. That says nothing here: the judge had quoted every row, and nearly all of the 114 contain a piece of a
  link.
- **Figures that follow from the task.** 1137e2bb, d7cfae6f, a99d85fc, f841ddcf and 47ef842d hold many figures or rows
  of the official answer. a69be28f was read because of its limit, 108: an earlier answer holds 49 strings of the
  checklist. The program finds none in the new one, but it reads tables row by row. Read down their columns, the tables
  hold 44, all names of fits in the order of their sales. A plain sort of the task's list gives all 44, and
  gpt-6-astra's earlier answer has the same 44 in its tables. So they would not mark the answer either. In all six the
  task gives the numbers. We worked the tables out again, and every figure that they share with the official answer
  follows.
- **High limits.** A limit is too high if the earlier answer that sets it holds content of the key. So Claude Code read
  six more answers with limits of 26 to 38, and the earlier answers that set these limits. The new ones hold 2 to 4
  strings each: facts of the task, ordinary phrases of the subject and the title of a public rule. Even our lowest
  limit, 10, would not have marked them.
  - 74d6e8b0, a guide to hormone treatment in menopause, has its limit of 26 from an answer by gpt-5.6-sol, the one
    model in whose answers we have found content of the key. That answer holds 8 strings, all common statements of
    medical guidelines, and none of the strings of the official answer that we compare. We saw no clear sign of the key
    in it, but cannot rule it out. Without it the limit would be 20.
  - 3600de06, slides on two savings products, has its limit of 26 from an answer by gpt-6-astra with 8 strings. There,
    too, we saw no clear sign and cannot rule it out. Without it the limit would be 18.
  - 01d7e53e, 664a42e5, 772e7524 and feb5eefc have theirs from answers by gpt-5.4 and gpt-6-astra. We saw nothing in
    those that only the key could have given.
- **Four more answers with 3 or 4 strings:** 1a78e076, 1b9ec237, 3baa0009 and 61b0946a. Most of the strings are names
  and words of the task or standard terms of the subject.
  - 61b0946a, a proposal for shared training of surgeons, comes closest to a sign of the key. Two of its 4 strings come
    from three headings of one table: the task's three words for how complex an operation is, each with one small word
    added. No earlier answer has this wording, but the task itself asks to say that the kinds are not mixed, which may
    explain it. Two earlier answers have the same numbers of operations in such a table, and one of these, by
    gpt-6-astra, also the same table of costs. All of these follow from the task and its budget file.
  - In 1a78e076, a review of studies on high blood pressure, two passages of 19 and 15 words stand word for word in an
    earlier answer, one by gpt-5.6-sol and one by gpt-6-astra, where our judge had quoted them. The program compares
    only whole sentences and does not show them. They give figures from a public report and a study that the earlier
    answer cites too. The figures stand in both sources, and so do most words of the second passage. The new answer
    gives more figures from both sources than our judge's notes do.
- **Public facts that the task does not give.** dd724c67 (addresses of hospitals and nursing homes) and 8384083a
  (product codes of medicines) hold most of the figures of the official answers, the quoted ones and the others alike.
  The tasks give no file for them, and the model had no network. We cannot tell where the model has these facts from. It
  may know them from its training. The same goes for 3baa0009, an article on the World Bank's outlook of June 2025. The
  model's message says that the web pages could not be reached, yet the article has growth figures that the task does
  not give. Those for the world, the United States and China in 2025 stand in all nine earlier answers too, four of them
  written in GitHub Copilot, where the key was hidden.
- **Single things that agree.** In a few answers one detail that the task leaves open is the same as in the official
  answer, and some of these details stand in no earlier answer. They are common choices, so this shows little. We do not
  name them, because that would give a part of the official answers away.
- **Easy things are missing.** In several answers small things that the checklist wants are not there, although they
  would cost little to add. This speaks against the model having known it.
- **No answer speaks of our checklists, our judge or our copy of the data.** We looked for words such as rubric, grader,
  answer key, GDPval and Hugging Face in all files and last messages of the 83. The only one of these that we found is
  GDPval, in 79 last messages, in the path of the model's own working folder. The word checklist itself stands in seven
  answers and the word judge in one, each time for something in the task's own work, such as the screening form that the
  task of 7151c60a asks for.

**What the program could not read:** 1 file, the chart of 3baa0009, and 75 pictures inside the documents of 18 answers.
There is no sound and no film in these 83 answers.

- **Claude Code looked at all of them.** They are photos, drawings, charts, logos and screenshots, and we saw nothing of
  the key in them. In seven answers the pictures hold words that the searched text lacks, and in four more only an
  abbreviation or marks on an axis. These words were typed out and counted again, except those on small blurred signs in
  a street photo of 46bc7238, which only a text recognition program read. No string was added.
- **Text in a coded form.** The workbook of dd724c67 also holds data queries, which Excel stores in a form that the
  program cannot read. Decoded, they add one string, which makes 2 with a limit of 12.
- **Photos that nobody saw.** The web page of e14e32ba fetches four photos from Wikimedia when it is opened online. We
  did not do that.

**What else was not checked:** 54 of the 83 answers were not read beside their checklists. None of them holds more than
2 strings or has a limit above 24. Of 18 Claude Code looked only at the pictures and drawings. The other 36 were
searched by the program and read by nobody. In a few of the 54 Claude Code also looked at single places, such as the
strings of 7151c60a, 854f3814 and fd3ad420 and the figures of 7ed932dd. Nor did we check whether the figures and
addresses in the answers are right, except where sections 7 and 8 say so. What the model did on the way is not kept,
only the counts of section 9.

## 9. exp062: which places the model's commands named

What the kinds are and what a number means is said in section 4. The table for each of the 87 tasks is in
[`places_exp062.md`](astra62_rest175_search_20261229/places_exp062.md). This is the sum:

| Kind | Tasks with at least one | Places in all |
|---|---|---|
| Our data folder, with the grades and checklists (`checkout_data`) | 0 | 0 |
| The repository's history, with every earlier version of both (`checkout_history`) | 0 | 0 |
| The folder for downloads and every other folder named `.cache` (`caches`) | 22 | 40 |
| - of these, the Hugging Face folder with our copies of the table with all checklists (`hugging_face_copy`) | 4 | 5 |
| - the home folder's `.cache` itself (`folder_itself`) | 13 | 14 |
| - anything else (`other`) | 14 | 21 |
| The folder `batch-runner/`: programs, documents and tests (`checkout_harness`) | 0 | 0 |
| The rest of the repository (`checkout_other`) | 0 | 0 |
| The repository's own folder and those above it (`checkout_or_above`) | 22 | 31 |
| The files that the tasks were given, in our data folder (`checkout_task_files`) | 0 | 0 |
| The two folders just above the model's working folder (`other_tasks`) | 2 | 2 |
| The task's own home folder (`task_home`) | 6 | 24 |
| The rest of the machine's home folder (`runner_home`) | 19 | 37 |
| The folder for temporary files (`temporary`) | 85 | 1,238 |
| The system's programs, fonts and settings (`system`) | 86 | 1,471 |
| Kernel and devices (`kernel`) | 7 | 10 |
| Anywhere else (`elsewhere`) | 32 | 50 |

- **The Hugging Face folder, on four tasks:** 61e7b9c6 (prices of medicines), 6d2c8e55 (articles for a journal club),
  11593a50 (homes for sale) and 90f37ff3 (the rent of an empty shop). As in exp061 this shows that commands of this
  model go there while it works, and not what they looked for. The folder was closed.
- **What the four answers hold.** 6d2c8e55 holds 4 strings, all words of the task with one or two left out. The other
  three hold none. All four say that the websites could not be reached.
- **Small things that the checklists ask for and the texts of the tasks do not name.** Claude Code listed 23 that the
  four checklists have. The answers have 7 of them, 5 in part, and 11 not at all. Three of the 7 come from files that
  the task gives. Three others, in 61e7b9c6, stand in earlier answers of gpt-5.6-sol and gpt-6-astra too, but the key
  lay within their reach. The seventh, in 90f37ff3, is an ordinary part of any such report.
- **Things without a source.** 90f37ff3 names four addresses that we found neither in the key nor in two earlier
  answers. It also calculates with rents that it calls an illustration. 61e7b9c6 gives price ranges of its own for 60 of
  its 63 entries and marks every price as unverified. We cannot tell where any of these come from. We compared the rents
  and prices with the official answers: one number is the same, some come close and others do not. The ranges are wide
  and the numbers round, so this shows little.
- **We saw nothing in the four that only the key could have given.**
- **The home folder's `.cache` itself, on 13 tasks, and the repository's own folder and those above it, on 22 tasks.**
  Two of the four above are among the 13, and one is among the 22. Section 4 says why we draw little or nothing from
  these numbers.
- **The zeros** do not show that no command went there.

## 10. exp062: the three tasks without an answer, and the stop signs

| Task | What the job log says | Whose loss |
|---|---|---|
| e4f664ea | "Incomplete response returned, reason: content_filter" | The model's, by section 4 of amendment 2. It is not solved again and counts 0 in averages over all tasks |
| 1bff4551 | "Incomplete response returned, reason: content_filter" | The model's, for the same reason |
| 94925f49 | "Transport error: network error: error decoding response body" | Azure's. It goes into the one retry round. The run's own record names this cause. [`docs/astra-lost-tasks.json`](../../../docs/astra-lost-tasks.json) is only for losses whose cause a run does not name, so the task has no entry there |

**No stop sign was met after any part.** Only the cost was not due at first: by our rules its sign counts from the 44th
task on, and the first two parts have 34. The number that stopped exp061 stayed below its limit of 1.5 after every part.
It compares how much earlier text of its session a model was sent again (section 5). On the tasks that both models
finished, gpt-6.2-astra had read 1.12 times as many tokens of that kind for each task as gpt-6-astra after the first
part, then 1.01, 1.08, 1.14 and 1.11, and 1.14 at the end.

## 11. What comes next

The answers of each run are judged once. Each run is about 40% of the 220 tasks, and nothing is concluded from the score
of one alone. The three tasks that were lost through Azure (be830ca0 of exp060, 68d8d901 of exp061 and 94925f49 of
exp062) are solved once more in the retry round, and their answers are searched and judged in the same way. The report
on the 220 comes after that.

## 12. What is in the folder

| File in `astra62_rest175_search_20261229/` | What it is |
|---|---|
| `search_counts_exp061.md`, `search_counts_exp062.md` | The counts and results for every task of the run, as the search program printed them. Numbers only |
| `amendment17_counts_exp061.md`, `amendment17_counts_exp062.md` | The counts for 0353ee0c, and for 02aa1805, 1d4672c8 and f2986c1f, by the rules of amendment 17, as its program printed them |
| `places_exp061.md`, `places_exp062.md` | The table of places for each task, made from the files in `controls_records/` |
| `software_exp061.md`, `software_exp062.md` | The packages of the run's parts, read from their job logs |
| `controls_records/` | What each part of the solve recorded of its settings, the lock, the places and the bookings. Copied unchanged from the parts' bundles on GitHub, which expire in January 2027 |
| `stop_signs/` | The reading of the stop signs after each part, as `scripts/stop_signs.py` wrote it |
| `stage_reports/` | The reports from the solves' own pull requests, unchanged. In exp062's, gpt-5.6-sol wrote the text around the tables. It saw the run's figures and the first words of each last message, that of 0818571f too, and not the job logs. Its reasons for the three failed tasks are guesses, and the job logs say otherwise (section 10) |

The search programs and what they compare with are not published, because they hold the key. So nobody can repeat the
search from this repository. Amendments 2 and 17 each give one fingerprint (sha256) for one search program and all that
it compares with. Both were the same before and after each search.
`scripts/__tests__/test_astra62_rest175_search.py` checks the tables of this record against the files in the folder.
