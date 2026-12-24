# Astra pre-registration, amendment 16: web access corrected, and six tasks marked

Dated 2026-12-25. This file names `docs/astra-preregistration.md` (dated 2026-12-17) and amendments 1 to 15, and edits
none of them. It corrects what amendment 3, section 2, says about web access, and it names the tasks on which an answer
of gpt-5.6-sol holds content of the answer key. It changes no rule, threshold, statistic, run or published score. It was
written after every score was seen.

The evidence and the limits are in the record
[answer_key_on_runner_20261225.md](../batch-runner/docs/run_records/answer_key_on_runner_20261225.md).

## 1. Amendment 3, section 2: what was wrong

Amendment 3 said that the records cannot tell what gave gpt-5.6-sol its data on 02aa1805, or whether gpt-6-astra "did
not call Codex's remote web search or the deployment did not serve it". It added that both catalog entries declare
`supports_search_tool` true.

- **No model's main session was offered a web search in the runs that we checked.** We built the first request again,
  offline, for twelve runs that these comparisons rest on: exp037, exp039 to exp041, exp048 to exp053, exp056 and
  exp060. We used the same version of Codex (0.147.0) and the same settings. None of the requests holds a web search of
  any kind: with our settings Codex offers these three models none. So neither model's main session chose not to search,
  and Azure was never asked for one.
- **`supports_search_tool` is not about the web.** In Codex it switches on a tool that finds other tools.
- **gpt-5.6-sol's data on 02aa1805 came very likely from our own files.** Its answers in exp036 and exp037 hold all ten
  official wells that our published grades had quoted at that time for the towns in the task, and none of the 23 others.
  By a mistake in our own setup the repository, with these grades and the checklists, lay on the machine that the model
  worked on, and its commands could read it. Nothing told the model to stay out of it, and the instructions that Codex
  adds say that it may read files. Its answer in exp037 also repeats sentences of its own answer in exp036, and only
  ones that our judge had quoted. They stood in only one file of the repository, our published grade of exp036. We kept
  no list of the files that it opened.

What amendment 3 says about the network stays right: the model's commands had none, for either model.

The first requests were built again for the runs' main sessions. In the four November runs Codex knew seven more models,
and a helper started on one of the older ones would have been offered a web search. Our records show that exp041 and the
December runs started no helper. For exp037, exp039 and exp040 they do not say. exp036 and exp047, the two runs that
section 2 of amendment 3 is about, are not among the twelve. Apart from the list of tasks, and for exp036 how often the
run could be handed on to a fresh machine, they had the settings of exp037 and exp048. So very likely the same holds for
them.

## 2. The marked tasks

The answer key is the checklists and our judge's quotes from the official answers. An answer is marked when it holds
wording or facts of the key that stand in neither the task, its files nor any other public source that we compared, or
when it shows a pattern that only the key explains. All seven are gpt-5.6-sol's. The same searches found none by
gpt-6-astra. The ordinary words that a checklist shares with any good answer do not mark an answer.

| Task | Run | Score | Where this plan uses it |
|---|---|---|---|
| `02aa1805-c658-4069-8a6a-02dec146063a` | exp036 | 94.13 | amendment 3, section 1, for comparison |
| `02aa1805-c658-4069-8a6a-02dec146063a` | exp037 | 98.54 | amendment 3, section 1, for comparison, and the 220 of amendment 9 |
| `0353ee0c-18b5-4ad3-88e8-e001d223e1d7` | exp037 | 98.76 | the 220 of amendment 9 |
| `1d4672c8-b0a7-488f-905f-9ab4e25a19f7` | exp037 | 73.90 | the 220 of amendment 9 |
| `f2986c1f-2bbf-4b83-bc93-624a9d617f45` | exp041 | 98.10 | the 220 of amendment 9 |
| `a74ead3b-f67d-4b1c-9116-f6bb81b29d4f` | exp051 | 95.88 | P2b, amendment 8 |
| `6dcae3f5-bf1c-48e0-8b4b-23e6486a934c` | exp051 | 92.52 | P2b, amendment 8 |

The marked scores stay published. They are not to be used to compare these answers with any other run's, of this model
or of another.

The answer to 6dcae3f5 has an item of the checklist almost word for word. It also repeats sentences of the model's own
November answer (exp039), and only ones that our published grade of that answer had quoted. That grade has the item
and the model's earlier sentence on the same point side by side (section 3 of the record). gpt-5.6-sol's November
answers to 6dcae3f5 and a74ead3b are not marked, so the 220 of amendment 9 still count these two tasks.

## 3. What it does to this plan's readings

These figures were worked out after the scores were seen. They leave the marked tasks out for both models and use the
published rule: the same seed, the same number of draws and the same order of tasks.

| Reading | As published | Without the marked tasks |
|---|---|---|
| P1's rules (amendment 3, section 1) | not triggered by the scores | the same: no rule reads 02aa1805's score |
| P2 (amendment 6, section 2) | 19 pairs, +1.82, lower bound +0.15 | the same: no marked task |
| P2b (amendment 8, section 2) | 42 pairs, +1.32, lower bound -1.15 | 40 pairs, +2.52, lower bound +0.76 |
| The 220 (amendment 9) | 202 pairs, -2.04, lower bound -3.39 | 198 pairs, -1.31, lower bound -2.43 |

- **P2b stays NO-GO.** Section 8 asks for a mean of at least +3 and a lower bound above 0. Without 6dcae3f5 and a74ead3b
  the second holds and the first does not.
- **H1 stays shown false** (amendment 8, section 3), for the same reason.
- The 220 had no threshold and still has none.
- This plan's rule for leaving out a task (section 6 of the pre-registration) knows no such case. So the figures in the
  last column are a second reading beside the registered one, not in its place.

## 4. What follows for later runs

No run is registered here. Whether the marked tasks are solved again, and on what terms, is the owner's decision and
would need its own amendment. Keeping the key out of a model's reach is a separate change (section 7 of the record).
