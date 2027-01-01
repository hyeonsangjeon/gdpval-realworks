# The repair of the grading program, and 68 answers marked once more

Dated 2 January 2027, before the first new mark.

**In short.** We give AI models the 220 office tasks of GDPval, OpenAI's public set. Another AI model, the judge, marks
the files that they hand in by a checklist. Between the two stands our grading program. It picks the files that the
judge is shown, and it reads their text out to the judge. It made mistakes at both. It hid files that a task asks for,
it refused answers that a task allows, and it read some documents only in part. This note says what we repair, which
answers are marked again, and how the new marks are read. The judge itself, its instructions and the checklists do not
change.

**What we knew when we wrote this.** We knew every score. The mistakes came to light because we read the answers and the
marks of these same three models, in December 2026 and on 1 January 2027, and the repair was tried out on these answers.
No score decides which answers are marked again: one rule does, and a program applies it (section 2). But the direction
can partly be foreseen. Of the 68 answers, 9 have no score and 4 count as 0, all through a fault of our program. Over
all 220 tasks these 13 can only gain. If each of them got the average of its model, the averages over all 220 would rise
by 1.2 points for gpt-5.6-sol (3 answers), 2.7 for gpt-6-astra (7) and 1.1 for gpt-6.2-astra (3).

## 1. What was wrong, and what the program does now

- **Files that were not shown.** The program guessed from the words of a task and of its checklist which file is the
  answer. When a task asks for two documents, it could show one and set the other aside. When the checklist names one
  type of file and the task allows another, it could refuse the answer, which then counted as 0. Sometimes it could not
  choose, and the answer got no score. Now a table in the program says for 215 tasks which kinds of file are asked for
  ([asked_files.py](../batch-runner/core/tools/asked_files.py)). The program chooses as before. Each thing that is asked
  for then needs a file of its own. If one of them is not shown yet, the program adds files of that kind, the ones that
  lie outermost in the folders of the answer. A copy in another form, such as the PDF print of slides that are asked for
  as slides, steps back. So do scripts, logs and notes beside the answer, once everything that is asked for is shown.
- **Text that was not read.** In Word files the program passed over tables inside tables, text boxes, form fields of the
  kinds called content controls and simple fields, smart tags, and insertions and moves marked as tracked changes. In
  PDF files it passed over what was filled into a form. In Excel files that were saved without the results of their
  formulas, the results read as blank. A person who opens these files sees all of it, and now the program reads it. It
  works out missing Excel results with LibreOffice, an office program, and tells the judge so. An equation in a Word
  file was passed over too. It is now named in its place, and the judge can look at it on the drawn page: its letters
  alone could say something else. A Word file with none of these things reads exactly as before. In one that has any of
  them, the parts now stand in the order of the page, and a table cell that spans several columns is read once and no
  longer once for each column.
- **Files that could not be drawn.** LibreOffice did not open Word files that write their inner labels in one unusual
  but valid way. Now it does.

**How the table was made.** Two readers went through all 220 tasks. Both were AI models, and neither saw what the other
had written. They had the sentences of the task and the lines of its checklist that speak of files, and no answer and no
score. They agreed on 218 tasks. For the other two the table takes what either of them read. For 29 tasks only the
checklist names the kind of file, so "asked for" means: by the task or by its checklist. Five tasks leave the form open
and have no row. In 28 tasks the readers did not get all of these lines, because long lists were cut off. A program then
searched everything that they had not seen for the names of file types, and we read what it found. It changed no row.

**What is not repaired**

- The headers and footers of Word files are still not read out. Nearly every Word file has them, so nearly every answer
  in Word would have to be marked again. Four tasks have a line that text there can decide, and three of them have
  answers among the 68.
- Nor are the speaker notes of slides. One task has two lines about them.
- The judge still sees stills of a film without the time at which each was taken.
- An Excel file with a sheet that holds nothing but a chart cannot be read as text, because of a fault in the library
  that we use. None of the files that the judge is shown here has one.
- After the repair, 13 of all the answers still have a file of an asked kind that is not shown. These are second copies,
  or single parts beside a whole that is shown, such as the figures of a report.

## 2. Which answers are marked again

**The rule:** an answer is marked again if, and only if, the repaired program shows the judge a file, or text of a file,
that it did not show before. We applied it to every answer with files that counts in the 220 of these three models: 214
of gpt-5.6-sol, 211 of gpt-6-astra and 215 of gpt-6.2-astra. The answers to task 0818571f are left out: we do not open
them.

| Entry on the dashboard | Model | Answers marked again | because of a file | because of text | because of Excel results |
|---|---|---|---|---|---|
| `exp042_sol_full220` | gpt-5.6-sol | 22 | 8 | 6 | 9 |
| `exp059_astra_full220` | gpt-6-astra | 26 | 22 | 5 | 0 |
| `exp065_a62_full220` | gpt-6.2-astra | 20 | 9 | 12 | 0 |

Three answers stand in two columns. The 68 answers have 3,283 lines on their checklists.
[list.json](../batch-runner/docs/run_records/grader_repair_20270102/list.json) names each of them with its run and its
reason. The rule does not ask whether the new text matters. Two answers are on the list only because of page numbers or
empty tick boxes. In every other answer the judge would be shown nothing new, so its mark stays.

**Answers that only lose helper files.** For 34 more answers the repaired program would show fewer files than before:
the same documents, without the scripts, logs or notes beside them. They are not marked again, because the judge has
seen everything there that it would see now. It might still mark some lines otherwise if it saw less, and we do not test
that. One thing we can work out without the judge. A checklist can have a line about the overall look of the work. The
judge marks it for each file, and the program joins these marks into one. We join them again without the helper files.
This concerns 20 of the 34 answers. We already know its effect on the average over the tasks with a score: it adds 0.16
points for gpt-5.6-sol, 0.06 for gpt-6-astra and 0.01 for gpt-6.2-astra. The report shows every average once more
without this step.

**Other runs.** We have not looked at the runs of other models, such as gpt-5.4 (exp035) and gpt-5.2-chat (exp003). The
same program marked them, so their scores can have the same mistakes. They are not repaired here.

## 3. How they are marked

- The judge is the same as before, gpt-5.6-sol at its highest effort, with the same instructions, the same checklists
  and the same limits. It marks the answer as published on Hugging Face, at the same version as the first time.
- Each answer is marked once. Its new mark counts, whatever it is, higher or lower. Nobody looks at a new mark and asks
  for another. If an answer that had a score gets none this time, it counts as lost through our grading program.
- There are twelve gradings, one for each run that the 68 answers come from, each with its own ceiling in dollars
  (`REPAIR_RUNS` in `sol_batch_grading.py`). The owner of this project approved 400 dollars for the twelve together on
  2027-01-02, before the first of them. A grading that is cut off goes on under the same ceiling where it stopped.
- If a grading reaches its ceiling, it is over. Its answers without a new mark keep the published one, and the report
  names them.

## 4. What is published, and how it is read

- **No published mark changes.** The three entries stay as they are, and so do their reports. The new marks go into
  files of their own.
- [grader_repair_readout.py](../scripts/grader_repair_readout.py) puts the new marks in the place of the old ones and
  works out the averages and the gaps. It was written before the first new mark. With no new mark it gives the published
  figures. The report shows both marks of all 68 answers, also where the new one is lower.
- The average over the tasks with a score can then rest on more tasks than before: on up to 215 instead of 213 for
  gpt-5.6-sol, 211 instead of 205 for gpt-6-astra, and 216 instead of 215 for gpt-6.2-astra. So the average over all 220
  always stands beside it. With the averages of gpt-6.2-astra stand those of its first 45 tasks and of the other 175,
  because it did the 175 with the answer key closed.
- There are three gaps: gpt-6.2-astra minus gpt-6-astra, gpt-6.2-astra minus gpt-5.6-sol, and gpt-6-astra minus
  gpt-5.6-sol. They are worked out and worded by [the note on gpt-6.2-astra's
  220](astra62-preregistration-amendment-2.md), the third one too, for which that note makes no rule of its own. One
  model is called higher only if the 95% interval leaves 0 out and the gap over all tasks points the same way. The gaps
  to gpt-5.6-sol leave out the four tasks where its answers hold content of the answer key. One of them, 1d4672c8, is
  among the 68, so its new mark counts in the averages and in no gap to gpt-5.6-sol.
- Beside each gap stand the figures that the same note asks for: with lines without a mark as 0, for the first 45 and
  the other 175 tasks apart, and without 0818571f. We leave out its figure with the later answers of gpt-5.6-sol to the
  marked tasks, because the program from before the repair marked those.
- **The third gap hangs by little.** Its published interval ends 0.09 points below 0, and without task 0818571f it ends
  0.12 above. A change of a few marks can turn the sentence about it. Then the report says so, and does not call it a
  finding about the models.
- **A new mark also differs by chance.** The same judge has marked 20 answers of gpt-5.6-sol twice. 15 scores moved by 2
  points or less, and the other five by up to 6.3. So the report does not explain a small change of a single answer by
  the repair.
- Runs that are judged from now on, among them any later model's, are marked by the repaired program. They are compared
  with the repaired figures of these three models, not with the published ones.
- The readouts of December ask whether the grading program in the repository is the one that marked the grades. Since
  this repair they answer no. To repeat one of them, take the repository as it was before (commit 930a9900).
