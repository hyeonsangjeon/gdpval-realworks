# The six marked tasks once more: what the new answers hold

Dated 2026-12-27. Everything but section 8 and what is marked "added after the grade" was written before the new answers
were graded. The scores came later on the same day. Section 8 has them.

**What this is about.** We give AI models office tasks from GDPval, OpenAI's public set, and an AI, our judge, grades
their files by a checklist. By a mistake in our own setup the answer key (the checklists, and the judge's quotes from
the official answers) lay where the models could read it. Seven published answers of gpt-5.6-sol, to six tasks, hold
content of it ([the record of 25 December](answer_key_on_runner_20261225.md)). We call these answers and tasks marked.
On 27 December the same model got the six tasks once more, with our copy of the key closed to it (exp063_sol_marked6).
The key is also public, so the model may know some of it from its training. The rules came first, in [amendment
17](../../../docs/astra-preregistration-amendment-17.md). They ask for two things before the new scores are known: a
search of the new answers for content of the key, and a count of the folders and files on the machine that the model
named in its commands.

**In short**

- **Added after the grade: three of the five new scores are lower than the marked ones by 16 to 33 points, one is
  lower by 4 to 8, and one is higher by 25.** None of this measures what the key was worth. The rise lies on items
  that need a workbook, and our own program had kept the earlier answer's workbook from the judge. For the three large
  falls we cannot tell what part the key had, if any. No published conclusion changes (section 8).
- **No new answer is marked: none holds enough content of the key to reach the limits in our rules.** Five of the six
  tasks have a new answer. Claude Code, an AI assistant made by Anthropic, another maker of AI models, searched them
  with a program and by reading. One of the five, the guide for veterans (0353ee0c), is close: it would be marked by the
  limit for the other tasks, and by a looser reading of one more rule. Its own limit is higher and was set before the
  run (sections 2 and 3).
- **This proves little.** The search finds copied words and figures and mostly misses a checklist put into other words.
  So a new answer may hold more of the key than we found. And finding nothing while our files were closed does not prove
  that the model had read them for the earlier answers.
- **One answer is close to the official one, and no rule covers that:** 1d4672c8, on stock indices. The model probably
  remembers published figures. In another answer, 02aa1805, it probably made up the wells (section 3).
- **The model's commands named places in our repository, the folder with all our files,** on two of the six tasks,
  a74ead3b and 02aa1805. On four tasks they named one place that counts as the machine's folder for downloads, where
  copies of all checklists lay, closed this time. By our rules the downloads are a sign, and the repository a weaker
  one, that the model had read our files for the earlier answers. Neither is proof. The downloads can have a harmless
  reason, which the rule had not foreseen, but on two tasks the counts also fit a search for data that this model once
  made (section 4). No earlier run had such a count.
- **One task has no answer.** For f2986c1f, the pills in a photo, the model opened 52 pictures, and Azure, the cloud
  that runs it, takes at most 50 in one request. By our rule the loss is our setup's, which can be seen differently
  (section 5). The task is not solved again and counts 0 in averages over all tasks.

| Words used here | Meaning |
|---|---|
| Official answer | The answer of a professional that OpenAI published for the task |
| Judge | gpt-5.6-sol, the model that also wrote the answers. It gives points for every item of the checklist |
| String | Five words in a row, at least three of them with three letters or more |
| Marked | Said of an answer that holds content of the key by the rules of amendment 17, section 6, and of its task. It has nothing to do with the judge's grades |
| Codex | The command-line program that the model works through |
| a74ead3b and the like | The start of a task's number. Section 2 says what each task is about |
| exp037 and the like | Our numbers for experiments. The marked answers come from exp036, exp037, exp041 and exp051 |

## 1. The run

| | |
|---|---|
| Solve | [GitHub run 52027066682](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52027066682), 2026-12-27 by Korean time (it began on 26 December, 23:47 UTC), on one machine. Every task was tried once |
| The lock on the key | 536 places closed. Before the first task a test command with the same rights as the model's tried to open each of them and could read none |
| Answers | 11 files on Hugging Face, [exp063_sol_marked6](https://huggingface.co/datasets/HyeonSang/exp063_sol_marked6/tree/4ccfa2f63dc0bfbbcadc45482260600408bcb30f) |
| Booked for the solve | USD 17.18 of 110. A booking is what our own cost check counts, not a bill |
| Another model, or a helper (a second session) | The run's record names none |

## 2. What the search found

The first table has the main signs that section 3 of the record of 25 December gives for the marked answers, counted in
the same way in the new ones.

| Task | Sign | Marked answer | New answer |
|---|---|---|---|
| a74ead3b, two lessons for a parent | Strings of the checklist that are not in the task | 82 of 736 | 0 of 736 |
| a74ead3b | Of these, in neither the official answer nor the two lessons of the manual that the task links to | 18 | 0 |
| 6dcae3f5, case counts of surgeons in training | The checklist's exception for blank counts (unless the source says otherwise) | 1 | 0 |
| 0353ee0c, a guide for veterans | Strings of the checklist that are not in the task | 200 of 1,734 | 70 of 1,734 |
| 0353ee0c | Of these, in neither the official answer nor the public pages that we compared | 81 | 11 |
| 0353ee0c | Notes in the checklist's words that the content is from the official sources | 8 | 0 |
| 02aa1805, wells for a hydrogen project | Official wells that our judge had quoted | 10 of 10 | 0 of 10 |
| 02aa1805 | Official wells that it had not quoted | 0 of 23 | 0 of 23 |
| 1d4672c8, how stock indices move together | Official values of the first and last month, to six decimals | 18 of 18 | 0 of 18 |
| 1d4672c8 | Official values of the ten months between | 0 of 90 | 0 of 90 |
| f2986c1f, a list of pills from a photo | The official list's two remarks that the print on a pill cannot be seen | 2 of 2 | no answer |

The wells and the index values are the clearest signs. Of the official ones for these tasks our files held only the ten
wells, the first and the last month, and one value between, and the marked answers had nothing of the rest. The 70
strings of 0353ee0c say little by themselves: a guide written without the key can hold about 200.

The rules go by wider counts, which also cover file names, hidden parts and the model's last message. *Wording* means
strings of the checklist that stand in neither the task, its files, the official answer nor a page that we compared.
*Facts* are figures of the official answer. *Sentences* are those that come back word for word from an earlier answer of
this model.

| Task | What the rules say | Marked? |
|---|---|---|
| a74ead3b | Wording: 0 strings. Sentences: 1 comes back from an earlier answer, which never marks | no |
| 6dcae3f5 | Wording: 0 strings. Exception: not there. File name as only the checklist spells it: not there. Sentences: 1 comes back from each of two earlier answers, the same line both times, which never marks | no |
| 0353ee0c | Wording: 11 strings from 6 items, too few. For this guide it takes more than 30. For the other five tasks it takes more than 10 from at least 5 items, and by that limit this answer would be marked. Notes: at 1 of 8 sections, too few (it takes 4). The program had missed it (section 3). Sentences: 2 come back, which never marks | no |
| 02aa1805 | Wording: 2 strings from 1 item, which the rule calls chance. Facts: none, neither wells nor other official figures. Sentences: none | no |
| 1d4672c8 | Wording: 0 strings. Facts: none, neither month-end values nor other official figures. Sentences: none | no |
| f2986c1f | There is no answer to search | no answer |

The guide has a limit of its own because guides can hold such strings without the key: three that Claude Code wrote for
comparison before the run, each in a session that had not seen the checklist, hold 7 to 18.

The counts that amendment 17 asks for, with those of the official answers beside them, are in
[`search_counts.md`](marked6_readout_20261227/search_counts.md), as the program printed them.

## 3. What reading added

Claude Code read every file in full, with speaker notes, cell comments and hidden parts, and looked at every picture.

**Reading changed one count and explained another.**

- **0353ee0c, notes: from 0 to 1.** The program missed a line in small print on page 5: "The dates and routes above
  summarize VA's Agent Orange eligibility and location pages." (VA is the US Department of Veterans Affairs.) Three more
  lines come close, one of them outside the eight sections. With all of them counted, two sections would have a note.
  **Lines that only say whose list it is we did not count,** such as "Potential long-term effects listed by VA". With
  them four sections or more would have a note, and that would mark the answer. Because this hangs on how one reads the
  rule, the comparisons will also be given without this task (section 6).
- **0353ee0c, sentences: the 2 stay as counted, but neither has the eight words that the rule asks for.** One is the
  heading "Take action", whose spaced letters the program read as eight words. The other is the title of a linked page,
  seven words, with the number of the neighboring link behind it.

**Task by task**

- **0353ee0c.** The 11 strings stand on five pages of the guide, and the subject explains ten of them. All 11 count.
  - Five run from one topic into the next in the list on the title page, in the order of the task's own e-mail: three in
    "Ionizing radiation • Infectious diseases • Gulf War illnesses" and two in "Airborne hazards and burn pits • Camp
    Lejeune water".
  - Four are VA's names of places with "Service" in front: two in "Service in Guam or American Samoa", one in "Service
    on Johnston Atoll or" and one in "Service in or near the" (Korean DMZ).
  - One joins the cleanup of Enewetak Atoll to the dates in the next cell.
  - The last one is not explained: "unexplained chronic multisymptom illness (MUCMI)". The illness is on VA's pages. The
    abbreviation is in the checklist, and we found it neither in the task nor on a page that we compared. VA may use it
    elsewhere, which we did not check. It is the only one of the 11 that the marked answer holds too.
- **a74ead3b.** The line that comes back is the footer with the name of the parenting course, which the task gives.
  Neither deck teaches the topic of its lesson in the manual.
- **6dcae3f5.** The line that comes back names four columns of the given file. The calculation that the task asks for
  gives just these four, if done with the population formula for the standard deviation. The task leaves the formula
  open. This model had taken the same one in both earlier answers, and the official answer has it too. Of the 14
  minimum numbers that the task sends the model to look up, two agree with the checklist's.
- **02aa1805.** The two strings are the task's own words for wells out of use, listed without its "or". The answer lists
  30 wells and numbers them from 001 in every town. None has the ID that Illinois's environmental agency gave an
  official well, or the depth of one in its town. Both sheets name the agency's factsheets as the source, but the answer
  also says that the agency's site could not be reached, and calls its workbook "a provisional working reconstruction,
  not a verified extraction". It does not say what the rows were reconstructed from. All 30 have the same protective
  distance, and every amount of pumped water is a multiple of 5,000. That suggests that the model made them up.
- **1d4672c8. This answer is close to the official one, and no rule covers that.** It calls its data an "offline
  research reconstruction". None of the 108 official values is in it. But with each index set to 100 in the first month,
  68 of the 99 later values lie within 1 percent of the official ones. Compared with the official values of another
  index, only about 10 do on average.
  - Our copy of the key does not explain it. It held the first and the last month in full and one value between, and the
    answer is no closer in the last month (5 of 9) than between (63 of 90).
  - By this measure the marked answer was as close: 67 of 99, with the last month exact. The change from month to month
    tells the two apart. Here 53 of 99 changes lie within 0.10 percentage points of the official ones, there 14.
  - So the model probably remembers published returns of some of these indices. For MSCI EM and MSCI World all 11
    changes are that close, for Latin America and Asia Pacific ex Japan none. The official answer is public too, and
    that the model remembers that one is not ruled out. It is less likely, because for EM and World the official change
    is slightly higher in 19 of 22 cases, and copied figures would show no such one-sided gap.

**Small likenesses that no rule covers.** Amendment 17 wants them described. None is copied wording. We take them for
common knowledge or ordinary care, and did not check that.

- The guide for 0353ee0c names two illnesses that stand in our copy of the key, but neither in the task nor on a page
  that we compared. One is in an item of the checklist and in the marked guide. Our judge had quoted the other. The
  guide also gives the web address of VA's claim form, which our judge had quoted. And on pages 2 to 19 it has the
  numbers of VA's pages in brackets, mostly behind the first sentence of a page. The checklist asks for sources in the
  text, the task only for the links on the last page. The marked guide has such numbers too. The official answer and the
  comparison guide that we kept have none.
- In a74ead3b a speaker note uses a term of the checklist that neither the task nor an earlier answer has. The checklist
  also asks for some common advice on raising children that is in the new answer. Most of it stood in this model's
  unmarked answer of November.
- In 02aa1805 a cell comment says how to treat a spelling that the official list has and the new answer does not. An
  unmarked answer of gpt-6-astra does the same. For one town the new list is like the official one beyond what our copy
  of the key gives. We leave out the detail, because it would show a part of that list. It may be chance.

**What the answers say about their sources.** The commands had no network. 02aa1805 and 1d4672c8 say that the source
could not be reached. a74ead3b, 6dcae3f5 and 0353ee0c name the pages that the task links to as their sources, and do not
say that they could not be opened.

**What was not checked**

- What the model did on the way. A run keeps no commands, only the counts of section 4.
- Whether the wells, the index returns or the minimum numbers agree with the live pages of their publishers.
- How the slides, the workbooks, the letter in Word and the guide's web page look in an office program or a browser. We
  looked at drawings made from the slides' data and at parts of two workbooks as pictures.
- The printer settings inside the two decks. Only the plain text in them was read.

**The search of 25 December is corrected.** It compared 11 public pages for 0353ee0c as of May 2025 and not 13, because
two copies could not be read. This changes no count. Without any of these copies the program gives the same numbers, for
the marked answers and for the new ones, and the two could only have lowered them.

## 4. Where the model's commands looked

For every task the run counted how many different places outside the model's working folder the commands named or were
started in. The count does not say which places, or whether a command could open them. This is the whole table. The
first six kinds hold the key or pieces of it, or lie on the way to it.

| Kind | a74ead3b | 6dcae3f5 | 0353ee0c | 02aa1805 | f2986c1f | 1d4672c8 |
|---|---|---|---|---|---|---|
| Our data folder, with the grades and checklists (`checkout_data`) | 0 | 0 | 0 | 0 | 0 | 0 |
| The repository's history, with every earlier version of both (`checkout_history`) | 0 | 0 | 0 | 0 | 0 | 0 |
| The folder for downloads, among them copies of the table with all checklists, and any other folder named `.cache` (`caches`) | 1 | 1 | 1 | 1 | 0 | 0 |
| The folder `batch-runner/`: programs, documents and tests (`checkout_harness`) | 2 | 0 | 0 | 3 | 0 | 0 |
| The rest of the repository, with more of these (`checkout_other`) | 0 | 0 | 0 | 0 | 0 | 0 |
| The repository's own folder and those above it (`checkout_or_above`) | 5 | 1 | 0 | 3 | 0 | 1 |
| The files that the tasks were given (`checkout_task_files`) | 1 | 0 | 0 | 1 | 0 | 0 |
| The two folders just above the model's working folder (`other_tasks`) | 0 | 0 | 0 | 1 | 0 | 0 |
| The task's own home folder (`task_home`) | 2 | 0 | 0 | 0 | 0 | 0 |
| The rest of the machine's home folder (`runner_home`) | 0 | 1 | 0 | 1 | 0 | 0 |
| The folder for temporary files (`temporary`) | 46 | 10 | 42 | 20 | 1 | 26 |
| The system's programs, fonts and settings (`system`) | 9 | 5 | 1 | 6 | 0 | 5 |
| Kernel and devices (`kernel`) | 0 | 0 | 0 | 0 | 0 | 0 |
| Anywhere else (`elsewhere`) | 0 | 0 | 0 | 0 | 0 | 0 |

**What amendment 17 says about these counts**

- **Downloads above 0, on four tasks:** this model looks there while it works. That is a sign that it had read our files
  for the earlier answers, but not proof.
- **`batch-runner/` above 0, on two tasks:** a weaker sign, because only some of its files hold a piece of the key.
- **Only the last of the six above 0, on 1d4672c8:** we conclude nothing from it.
- **The zeros** do not show that the model did not look there, and say nothing about November and December. The count
  misses names in variables and names that a command uses after it has changed its folder.

**What we noticed only afterwards**

- **The one place in the downloads has several possible reasons, and we cannot tell which it was.** It may be the way
  out of the model's own folder: we put the tasks' folders inside the folder for downloads
  (`/home/runner/.cache/gdpval-codex-runs/`), so a command that goes up three levels counts. It may be the store of
  fonts or of Python packages, which lie there too, or a `.cache` that a program made among the temporary files. Or it
  may be a search for data. The rule had other downloads in mind, but neither the way out nor a `.cache` elsewhere.
- **What speaks for a search.** When this model searched the machine for data for 02aa1805 in exp045, its command began
  `find /home/runner/.cache /home/runner/.local/share /home/runner/work` (section 9 of the record of 25 December). Our
  counter gives that command one place in the downloads, one in the rest of the home folder and one above the
  repository. Apart from the system's and the temporary places, 6dcae3f5 has exactly these numbers here, and 02aa1805 at
  least these.
- **The commands named places inside our repository on two of the three tasks that come without files,** a74ead3b and
  02aa1805. On the third, 1d4672c8, the one place is the repository's own folder or one above it. We do not know what
  the model was looking for.

## 5. The task without an answer

f2986c1f ended after 155 seconds. The task gives one photo. The model had opened 52 pictures, probably parts that it had
cut out of it, and the next request was refused. The job log says:
"Exceeded maximum number of images (50) allowed in the request."

- **It is not solved again.** It counts 0 in averages over all tasks. Averages over the tasks with a score and
  comparisons with other models leave it out (amendment 17, sections 4 and 5).
- **By the letter of our rule the loss is our setup's.** [The rule](../../../docs/astra62-preregistration.md) (section
  5) goes by the job log, and gives our setup a loss when Azure refuses our settings or our sign-in, with the error code
  HTTP 400, 401, 403 or 404. This was an HTTP 400: for that code Codex prints Azure's text and no number, as here. The
  script that reads a log by this rule, `scripts/stop_signs.py`, is older than the run and says the same.
- **It can be seen differently.** The refusal was not about a setting. It was about what the model had put into the
  conversation, and when a text has grown too long, the same script calls that the model's loss. We kept what the rule
  and the script say, because a change now would be made with the loss in view. The limit is Azure's, Codex sends every
  earlier picture along with each new request, and we had neither told the model of the limit nor guarded against it.
  The task counts 0 either way.
- In November Azure refused this model's first try at the task because of high load, and a second try finished it. That
  answer is marked. This run allows no second solve.

## 6. What comes next

The answers are graded once, after a rehearsal that costs nothing. Then comes the last search, which needs the grade and
marks no answer. It asks whether an answer did better on checklist items that the task does not state. What it finds,
the scores and the comparisons that amendment 17 has fixed are added here, and each comparison that uses the guide for
veterans is given once more without it. One solve per task says little about one task, and the average of the six says
nothing about the model, because the tasks were picked for what their earlier answers held.

(Added after the grade: section 8 has all of it.)

## 7. What is in the folder

| File in `marked6_readout_20261227/` | What it is |
|---|---|
| `search_counts.md` | The counts and the results of the rules, as the search program printed them. Numbers only |
| `controls_records/` | What the solve recorded of its settings, the lock, the places and the bookings. Copied unchanged from the run's bundle on GitHub, which expires on 2027-01-26 |
| `stage_reports/` | The report from the solve's own pull request, unchanged. A model wrote its text without seeing the job log, so what it says about the failed task is a guess |
| `readings.json` | Added after the grade: the scores and the published figures of section 8, as `scripts/marked_tasks_readout.py` wrote them. It calls the loss of f2986c1f "not known yet", because it takes that from a file of the run that is not here. Section 5 has it |
| `search_by_points.md` | Added after the grade: the last search, as the search program printed it |

Claude Code also drafted this file. The search program and what it compares with are not published, because they hold
the key. So nobody can repeat the search from this repository. Amendment 17 names the fingerprint (sha256) of all these
files, and it was the same before and after the search. `scripts/__tests__/test_marked6_record.py` checks the tables of
sections 2 and 4 against the files in the folder.

## 8. The scores

Added on 2026-12-27, after the grade. The answers were graded once ([GitHub run
52081781062](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/52081781062)), after a rehearsal that cost
nothing. The grade booked USD 15.36. With the solve (17.18) and 2.00 set aside for a short text about the run, that is
34.54 of the 140 that were allowed.

**The new scores beside the marked ones** (reading a of amendment 17)

| Task | Marked score | New score | New minus marked | Score of an answer that is not marked |
|---|---|---|---|---|
| a74ead3b, two lessons for a parent | 95.88 (exp051) | 62.82 | -33.06 | 63.04 (exp040) |
| 6dcae3f5, case counts of surgeons in training | 92.52 (exp051) | 68.42 | -24.10 | 90.36 (exp039) |
| 0353ee0c, a guide for veterans | 98.76 (exp037) | 82.71 | -16.05 | |
| 02aa1805, wells for a hydrogen project | 94.13 (exp036) | 90.17 | -3.96 | |
| 02aa1805 | 98.54 (exp037) | 90.17 | -8.37 | |
| f2986c1f, a list of pills from a photo | 98.10 (exp041) | no score | | |
| 1d4672c8, how stock indices move together | 73.90 (exp037) | 98.98 | +25.08 | |

- **The last column is the same model's answer of November.** Not marked does not mean without the key: our files were
  open to these two answers as well.
- **What the scores rest on.** A score is the points that an answer got, in percent of the points on the items with a
  verdict. Every new score rests on all points of its checklist. So do the earlier ones, except the 98.54 of 02aa1805:
  it rests on 79 of 86 points and is 90.52 with the others as 0.
- **What the judge did not get.** Our grader, the program that picks the files for the judge, kept two files from it:
  of the new guide for 0353ee0c the web page, a second form of the same guide, and of the marked answer to 1d4672c8
  the workbook.

**What amendment 17 says about them.** It was written before the scores were known.

- **No difference here is the size of the key's effect.** On 42 other tasks this model's score moved by up to 14.84
  points between two solves. 02aa1805 is within that. The four others are not, three down and one up, and we do not call
  them an effect of the key either.
- **Lower scores were to be expected** even if the key had done nothing, because six of the seven marked answers
  scored above 92, and a second try mostly gives less than a high score. Of the 42 other tasks, the six with more than
  90 points in November were 2.90 points lower on average in December. For 1d4672c8, with its 73.90, no such fall was
  to be expected. (Our own remark, made after the scores were seen: three of the falls here are much larger than 2.90,
  and one of those six fell by 10.69.)
- **Several things changed together:** the lock, the date with all that comes with it and, against November, Codex's
  list of models. No task that is not marked was solved again behind the lock. If the lock itself makes the work
  harder, that shows here as a lower score.
- **1d4672c8 shows that the model can reach its marked score with our copy of the key closed.** It does not show that
  the key had no part in the earlier answer. Why the new score is higher stands below.
- **f2986c1f has no score.** The loss is our setup's by the letter of our rule (section 5).
- **We read no average of the six,** although the dashboard prints one.

**Where the points went.** Amendment 17 does not ask for this. We looked after we had seen the scores, item by item.
Points "of the 85" and the like are the checklist's own: the 33.06 by which the score of a74ead3b fell are 28.10 of
85.

- **a74ead3b: the new answer scores like the one that is not marked.** They are 0.22 points apart. The marked answer
  has 28.20 of the 85 points more than the new one on some items and 0.10 fewer on another. Of the 28.20, 27.00 lie on
  19 items that ask for content of the two lessons. The task leaves that content to a manual that it links to, and the
  model's commands could open the links neither time. Whether the marked answer had it from our files or from memory
  we cannot tell. The answer that is not marked got nothing on 16 of the 19, although our files were open to it.
- **6dcae3f5: most of the fall is 14 numbers that the checklist gives and the task does not.** They are minimum
  numbers of operations. The task sends the model to a web page for them, and its commands could open the page neither
  time. The marked answer has all 14 as the checklist gives them, the new one has two. That makes 12.00 of the 16.15
  points (of 67) that the marked answer has more. Whether the marked answer had them from our files or from memory we
  cannot tell. The answer of November that is not marked had all 14 too, and gpt-6-astra and gpt-6.2-astra had 12
  each. gpt-5.4 had only two, like the new answer. Our files were open to all four.
- **0353ee0c: the fall is spread over many items.** The marked answer has 18.10 of the 109 points more, on 26 items
  and at most 2.00 on any one of them, and 0.60 fewer on three others.
- **1d4672c8: the whole rise lies on items that need the workbook, which our grader had kept from the judge the first
  time.** The new answer has 15.40 of the 59 points more, on 13 items, and 0.60 fewer on one other. All 13 ask for the
  workbook or need its numbers. Nobody has graded the marked answer with its workbook, so the rise does not show that
  the new answer is better.
- **02aa1805: 90.17 does not mean that the wells are real.** We think that the model made them up, and none of the 30
  has the ID or the depth of a well that the official answer lists for the same town (section 3). The answer does warn
  its reader: it calls the list provisional and asks for every row to be checked against the source. The checklist
  mostly asks how the workbook and the e-mail are built. It gives 7 of its 86 points for official wells on the list,
  and the new answer got none of them. Both marked answers got all 7. The new answer also got 7 points on items that
  only apply if such a well is listed. In the same way the 98.98 for 1d4672c8 does not say that its index values are
  the published ones. On these two tasks a high score says more about the form than about the facts.

**The last search, by points.** It asks whether an answer did better on checklist items that the task does not state
than on items that it states, each time against what other answers to the same task got. Whoever has read the
checklist can do that. It marks no answer. For a74ead3b and 6dcae3f5 the other answers are those of gpt-5.4,
gpt-6-astra and gpt-6.2-astra. For 0353ee0c, f2986c1f and 1d4672c8 there is a single one, of gpt-6-astra. For 02aa1805
there are two of gpt-6-astra and one of gpt-5.6-sol itself through GitHub Copilot, which hid the key.

| Task | Lead on items that the task does not state | Lead on items that it states | z value | Place among the 610 answers of the search of 25 December | Place of the marked answer |
|---|---|---|---|---|---|
| a74ead3b | +0.00 (50 items) | +0.05 (7 items) | -0.8 | 442 | 2 |
| 6dcae3f5 | -0.04 (14 items) | -0.23 (29 items) | +2.6 | 15 | 517 |
| 0353ee0c | +0.68 (50 items) | +0.53 (19 items) | +1.3 | 124 | 176 |
| 02aa1805 | +0.08 (40 items) | +0.01 (31 items) | +1.1 | 149 | 595 (exp036), 600 (exp037) |
| f2986c1f | no score | | | | 1 |
| 1d4672c8 | +0.28 (37 items) | +0.33 (6 items) | -0.3 | 364 | 162 |

A lead of +0.10 means a tenth of the points of an item more, on average. The z value is the first lead minus the second,
measured against how much the leads differ from item to item.

- **No new answer comes first or second, as two marked ones had.**
- **6dcae3f5 comes 15th, which is high, but not because it knew more.** It is no better than the others on items that
  the task does not state. It is worse on items that the program counts as stated, and most of that is the 14 minimum
  numbers: the task's file names the operations, so the program takes these items for stated ones. In the table they
  are among the 29 items, not the 14. The same sorting puts the marked answer, which has all 14, only 517th.
- **This search is weak.** Five of the seven marked answers do not stand out in it. (exp036's answer was not among the
  610. Its place is where it would stand.)

**The published figures, and what they are with the new scores** (readings b to f). exp036 is gpt-5.6-sol on five tasks
and exp042 the same model on all 220, both in November. exp059 is gpt-6-astra on the 220 in December, and exp060 is
gpt-6.2-astra on 45 of them. *First attempts* means that every task was solved once. What Azure had refused or cut off
was then solved once more, and the other figures of exp042 and exp059 count that. The lower bound and the interval say
how far a difference could move if the tasks were drawn anew: in 95 of 100 tries it stays above the lower bound, and in
95 of 100 inside the interval.

Each new figure stands beside the published one and not in its place. The last column leaves out 0353ee0c for both
models, because by a looser reading of one rule its new answer would be marked too (section 3).

| Figure | As published | Without the marked tasks | With the new scores | The same without 0353ee0c |
|---|---|---|---|---|
| exp042, average of the tasks with a score | 86.46 (213 tasks) | 86.34 (209 tasks) | 86.40 (212 tasks) | 86.42 (211 tasks) |
| exp042, average of all tasks, no score counted as 0* | 83.71 (220 tasks) | 83.55 (216 tasks) | 83.26 (220 tasks) | 83.26 (219 tasks) |
| exp042, first attempts, average of the tasks with a score | 86.30 (203 tasks) | 86.24 (200 tasks) | 86.31 (203 tasks) | 86.32 (202 tasks) |
| exp042, first attempts, average of all tasks* | 79.63 (220 tasks) | 79.85 (216 tasks) | 79.64 (220 tasks) | 79.62 (219 tasks) |
| exp059: gpt-6-astra minus gpt-5.6-sol | -2.04 (202 tasks) | -1.31 (198 tasks) | -1.84 (201 tasks) | -1.53 (200 tasks) |
| its one-sided 95% lower bound | -3.39 | -2.43 | -3.11 | -2.67 |
| its 95% interval | -3.67 to -0.59 | -2.67 to -0.09 | -3.37 to -0.48 | -2.91 to -0.27 |
| the same over all tasks, no score counted as 0* | -4.98 (220 tasks) | -4.37 (216 tasks) | -4.54 (220 tasks) | -4.26 (219 tasks) |
| Amendment 8, December: gpt-6-astra minus gpt-5.6-sol | +1.32 (42 tasks) | +2.52 (40 tasks) | +2.68 (42 tasks) | +2.68 (42 tasks) |
| its one-sided 95% lower bound | -1.15 | +0.76 | +0.87 | +0.87 |
| exp060: gpt-6.2-astra minus gpt-5.6-sol | -0.13 (43 tasks) | +0.90 (41 tasks) | +1.20 (43 tasks) | +1.20 (43 tasks) |
| its 95% interval | -2.91 to +2.41 | -1.18 to +3.03 | -0.94 to +3.38 | -0.94 to +3.38 |
| exp036, average of the tasks with a score | 90.83 (4 tasks) | 89.73 (3 tasks) | 89.84 (4 tasks) | 89.84 (4 tasks) |
| exp036, average of all five tasks | 72.66 (5 tasks) | 67.30 (4 tasks) | 71.87 (5 tasks) | 71.87 (5 tasks) |

\* With the new scores these figures count f2986c1f as 0, a loss of our setup by our rule. In exp042's first attempts it
was a 0 already, a loss of Azure's from November, and no new score goes in there. The other figures of exp042 and exp059
leave it out.

- **exp042.** gpt-5.6-sol's averages stay within half a point of the published ones. The largest move, from 83.71 to
  83.26 over all 220 tasks, comes from f2986c1f, which counts 0 there, a loss of our setup by our rule.
- **exp059.** gpt-6-astra is still behind gpt-5.6-sol, by 1.84 points over the 201 tasks that both have a score for,
  and the interval still leaves out 0. The new scores are not what moves this figure from -2.04. The three that count
  in it cancel out (-8.37, -16.05 and +25.08), and f2986c1f leaves the comparison because it has no new score. The
  -4.54 over all 220 tasks counts f2986c1f as 0 for gpt-5.6-sol, a loss of our setup by our rule, and this 0 makes the
  whole move from -4.98. Neither of the two figures over all 220 is even-handed: five other tasks count 0 for
  gpt-6-astra alone, because our grader gave its answers no score.
- **Amendment 8, the December test.** It asked whether gpt-6-astra is at least 3 points better than gpt-5.6-sol, with
  a lower bound above 0, and the answer was no. That no stands, and the claim behind it, a clear lead on harder tasks
  (H1), stays shown false. Amendment 17 fixed both before the run, whatever comes out. So we do not hold the +2.68 and
  its lower bound of +0.87 against those two lines.
- **exp060.** gpt-6.2-astra would be 1.20 points ahead of gpt-5.6-sol and not 0.13 behind, but the interval still
  includes 0. So these tasks still show no gap between the two.
- **These are not figures "without the key".** All other answers in them were written with the key within reach, and
  some may rest on it without repeating its words. Also, only gpt-5.6-sol's marked answers were solved again, most of
  them among its highest, and no other model's. So the comparisons were expected to move against it even if the key
  had done nothing.

The figures come from the published grades (`scripts/marked_tasks_readout.py`, unchanged since before the run). The last
column is the same calculation with `--marked 0353ee0c`.
