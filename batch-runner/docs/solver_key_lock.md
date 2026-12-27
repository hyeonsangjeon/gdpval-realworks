# The answer key is closed while a model works

Every task is graded against a checklist. The checklists, our judge's notes on the official answers and the git history of both lie on the machine where a run solves its tasks, because the steps after the solve need them there. Codex's `workspace_write` sandbox stops a command from writing outside its folder and from opening a connection. It does not stop it from reading: a command in it can open every file the runner's user can open.

So a score only counts for the model's own work if the key is out of reach while the model works. `batch-run.yml` now closes it before the first model call, proves that it is closed, and puts everything back after the solve. The proof calls no model and costs nothing.

## The steps in `batch-run.yml`

| Step | What it does |
|---|---|
| Answer key: close everything a solve does not need | Takes short pieces of the key for this run's tasks and keeps them in a folder only root can open. Then it hands every place a solve does not need to root, with no rights for anyone else. |
| Answer key: refuse to continue if a model command can read any of it | Starts the pinned Codex runtime with this run's own settings against a scripted server on the same machine. One command runs where the model's commands will run. It tries every closed place and lists every file it can open. Those files are then searched, outside the sandbox, for the pieces of the key. The pieces are deleted when the search is done, and so is the list of closed places that the runner's user could read. |
| Step 2a | Starts only if this job's proof passed and every place is still closed (`solver_key_lock.py require`). |
| Answer key: put everything back | Runs whatever happened before, a cancelled run included. First it ends everything the runner's user started since the lock. When a run is cancelled or a step runs out of time, GitHub stops only the step's own shell. Step 2, Codex and the command the model is running go on until the job ends, and would find the key open. If one of them cannot be ended, nothing is put back. |

Every relay leg does all of it, because every leg is a new machine. The first paid call comes after the proof, so a leg that is refused costs nothing. A later leg runs the first leg's `batch-runner/`, and with it the first leg's lock. So if the lock refuses a later leg every time, a repair on `main` does not reach that run, and the run cannot go on.

The list in `solver_key_lock.py` names what stays **open**, not what is closed: the harness's own code and requirements, its catalogs, prompts, prices and skills, `workspace/`, the files this run's tasks were given, and the listening notes if the run is registered with them. A file nobody thought of is closed. The judge's own modules under `core/` are closed as well, since no solve imports them, and so is a helper that only they use. So is `answer_key_card_notes.py`: no solve imports it either, and it names tasks whose published answers held content of the key.

What the later steps need, and so has to come back:

| Later step | Needs |
|---|---|
| Relay status, checkpoint upload | `scripts/relay_checkpoint.py` and `workspace/`, which stay open all the time. The upload checks itself with a download, and has a cache of its own for that. So a place that cannot be put back does not cost a leg the tasks it finished. |
| Starting the next relay leg | Nothing from the disk |
| Steps 3 to 6 | Their own scripts, the dataset's table, step 0's manifest, `results/` |
| Result pull request | `.git` and `results/` |
| Step 7 and the checks after it | `workspace/`, their scripts, the Hugging Face cache |
| Artifacts | `workspace/` and `results/`. If the key could not be put back, a step of its own keeps `workspace/` without the one closed file in it. |
| The end of the job | `.git` for the checkout action, `~/.cache/pip` for the Python action |

## Where copies were looked for

| Place | What is there | What happens |
|---|---|---|
| `data/` | The dataset's table with the checklists, the published grades with the judge's notes, the folder for official answers | Closed. Only the folders of the files this run's tasks were given stay open. |
| `.git` | The same, for every earlier commit | Closed. A packed history cannot be searched, so one that the job brought and a command can open stops the run. |
| `tasks/`, `docs/`, `src/`, `scripts/`, `CHANGELOG.md` | Some quote checklist items | Closed, like the rest of the checkout. |
| `batch-runner/tests`, `docs`, `results`, `grading_configs`, `experiments` | Many tests and records quote checklist items; `gold_corpus` names the official files | Closed, except the price files. |
| `batch-runner/experiments/listening_notes_*` | Nothing of the key: one model's notes on the sound files of a few tasks, by task | Closed, except for a run that is registered with them. |
| `batch-runner/core` | Some judge modules hold checklist wording, and one a judge's note, in their comments. So does `media_types.py`, which only the judge uses | These are closed, `core/perception` included. The rest stays open. A test compares every open file with the checklist items, eight words in a row, whatever stands between the words. |
| `workspace/step0_needs_files_manifest.json` | The file names of all official answers | Step 2 reads it once, at its start, and it is opened for that. With `codex_foundry` it is closed again before the first attempt. In the other modes no command of the model runs on this machine, and it stays open until everything is put back. |
| `workspace/step1_tasks_prepared.json` | The tasks as the model gets them | Holds nothing of the key. Stays open. |
| `~/.cache/huggingface`, and wherever `HF_HOME` and its relatives point | The hub's, the datasets library's and the transfer cache's copies of the table | Closed. |
| `~/.cache/pip` and other caches | Nothing of the key was found | Closed, except the folder Codex works in. |
| `RUNNER_TEMP` | Step scripts and the runner's own files | The runner writes here while the job runs, so the folder stays open. Anything the runner did not put there, such as a downloaded artifact, is closed. |
| Other checkouts beside this one | None in this workflow | Closed if there are any. |
| Files a relay leg brings back | The run's own earlier answers and its progress file | Stay open. They were written behind this lock. Text they share with the key is counted apart and is no reason to stop. |
| The tool cache and the runner image | Nothing of the key. The free check searched all 974,041 readable files on 25 December 2026. One, the guide of a program for network devices, shares an ordinary phrase of six words with a checklist item. A solving job only counts the older files | Stay open, because the model's commands use them. |
| Other processes and their environments | The sandbox has its own process list | The probe reads every environment and command line it can see and searches them too. |
| Root rights and local services | The runner's user may use `sudo` and Docker | The probe tries both from inside the sandbox. Either one working stops the run. |
| The web, from a command | The checklists are also public | The probe tries to open a connection. Anything but a refusal inside the sandbox stops the run, also when only the other end does not answer. |
| The web, through the provider | Codex can offer a model a hosted web search. The provider runs it, so no sandbox holds it | The probe looks at the tools Codex offers this run's model. A tool that Codex does not run itself stops the run, and so does a web search of Codex's own, which works outside the sandbox too. A model catalog that lists other models stops it as well, because a helper on one of them could be offered the search. |

## What the search can and cannot find

A piece is up to 48 characters from a checklist item or from one of the judge's notes, at least 36, with at least one word in it. Pieces that also stand in the task's own text or files are left out, and so is wording three or more tasks share. Every task of the run must keep at least one piece of its checklist, or the run stops. Five made-up sentences are planted in readable files, one in each kind of container, and the search must find all five.

It opens Office files, zip, gzip, bzip2, xz, Parquet tables and loose git objects, and a container inside one of those. A file that the job brought and that it recognises but cannot open stops the run: packed git history, Zstandard, 7-Zip, RAR, an archive with a password, a damaged one, or one packed too deep. Four kinds are only counted: files of the runner image, files a system package brought, the files the tasks were given, and the run's own earlier answers. An answer may well be a packed project, and must not end the next relay leg.

It finds copies. It does not find a paraphrase, a translation, a sentence that a line break cuts in two, or text in a picture. It also does not see text in PDF, base64, UTF-16, bare zlib, compressed Arrow files, or a container packed into a tar file, and does not notice that it missed them. Those are kept away by the first half of the lock, the permissions, and not by the search.

A solving job searches the files that arrived or changed since a day before the machine started; the older ones belong to the runner image and are only counted. The kernel sets that time, not the program that writes the file. The free check below searches the image too. There, one piece alone in a file is chance and is only counted, and two stop the check: a copy of the key would hold more than one. In a file that the job brought, one piece stops the run.

## The record

`workspace/solver_key_lock.json` holds counts only: places closed, attempts to read them, pieces taken, files searched, findings, and what the sandbox could reach. The solving model can read it, and also the code of the lock. It can learn from them that it is being checked and which folders are closed. The permissions keep the key out of reach, not a secret about where it lies. `sol_batch_controls` copies it into the header of the run's controls record as `answer_key_lock`, and refuses every `codex_foundry` run in `batch-run.yml` whose job has no passed proof.

Each attempt in the controls record now also carries `codex_items`: how many items of each kind the turn completed (command runs, web searches, helpers, file changes), and how many different paths outside its own folder the commands named or were started in, by kind of place. The checkout and every folder above it, "/" included, are one kind, because a search from there can reach the key. It keeps no command, no path and no output. A 0 does not show that no command looked there: `solver_command_record.py` lists what is not counted.

One of those kinds, `caches`, stands for any folder named `.cache`. The one in the home folder holds the copies of the table with all checklists, but also downloads that have nothing to do with the key, and the tasks' own folders lie in it. So since 28 December 2026 a record also has `caches_by_kind`, which divides that count in three: the Hugging Face folder with the copies of the table (`hugging_face_copy`), the home folder's `.cache` itself (`folder_itself`), and anything else (`other`). A command that only goes up three levels from its own folder counts as `folder_itself`. The sum stays in `caches`. An older record has only the sum.

## Every workflow that signs in to a model provider

| Workflow | Could its model read the key? | Now |
|---|---|---|
| `batch-run.yml`, `codex_foundry` | Yes, without the lock | Closed and proved, on every leg. A run that Codex offers a hosted web search is refused by the probe. That is every run without a catalog of its own, and every run on `codex-0.147.0-models-gpt56-sol-1m.json`, which lists eight models |
| `batch-run.yml`, `sandbox` with `use_docker: always` | No. The program runs in a container without a network that sees one temporary folder | Closed all the same but for step 0's manifest, and searched |
| `batch-run.yml`, `code_interpreter` and `json_renderer` | No. The program runs at the provider, or there is none | Closed all the same but for step 0's manifest, and searched |
| `batch-run.yml`, `subprocess`, and `sandbox` that may fall back to the host | Yes. The program runs as the runner's user, with its `sudo` and an open network, so permissions cannot hold it | Refused before a credentialed job starts |
| `ghcp-ahp-live-fixed5.yml` | Not on the machine, as far as the published runs show: in one of them the model's commands searched the folder that holds the checkout and the input bundle and saw nothing, because Copilot shows them only the places on a list. But both lie there, the bundle holds the whole table, and with `network: enabled` the public copy is one request away | `mode: paid` is refused. A rehearsal sends no turn and still runs |
| `agentic-v2-ghcp-sol-gate.yml` | Yes. The command line tool runs commands without a sandbox and with a network | Its paid tasks are refused. The free jobs still run |
| `codex-budget-pilot-ci-cell.yml` | Yes. The checkout and the table are there | `execute` is refused. The checks that call no model still run |
| `codex-retention-first-cell.yml` | Yes, for the same reason | `execute` is refused. The modes that read results still run |
| `gpt54-time-budget-first-codex.yml` | Yes, and it makes two more checkouts | Refused |
| `gpt54-time-budget-first-v2.yml`, `agentic-v2-stage-run.yml` | No. A command runs in a guest machine that gets the task's workspace and nothing else, or there is no command tool at all | Unchanged |
| `agentic-v2-stage-a-probe.yml` | No. Its file tools stay inside one folder and it has no command tool | Unchanged |
| `codex-foundry-connection-diagnostic.yml` | The key is on the disk, but the model gets one fixed sentence and no task, and nothing it says is graded | Unchanged |
| `ghcp-ahp-auth-zero-turn-smoke.yml` | No turn is sent | Unchanged |
| `gpt54-time-budget-native-task3-grade.yml`, `grade-run.yml` | These run the judge, which has to read the key | Unchanged |
| `audio-accuracy-probe.yml`, `audio-format-diagnostic.yml`, `audio-listening-probe.yml`, `foundry-endpoint-check.yml` | No task and no command tool: fixed questions about a sound file or a connection | Unchanged |
| `deploy.yml` | It signs in to GitHub Pages only and calls no model | Unchanged |
| `azure-boot-host-survey.yml`, `azure-deployment-capacity.yml`, `azure-rbac-diagnostic.yml` | They call no model | Unchanged |

`gpt56-native-runner-check.yml` signs in to nothing: its server is a script on the same machine.

`tests/test_solver_key_lock_workflow.py` holds the name of every step and job in `batch-run.yml`. A new or renamed one fails it until somebody has looked at it and added it there. A workflow that may sign in anywhere, or gets a secret other than GitHub's and Hugging Face's tokens, fails it until it is in this table.

To bring a refused path back, it needs the same three things: the key closed before the first turn, the probe in the sandbox its model gets, and the key put back afterwards. A run refused for the hosted search needs it switched off in its own settings (Codex: `web_search="disabled"`). One refused for the other models in its catalog needs a catalog that lists its own model alone. For the Copilot workflow the controller also has to drop the dataset table from its bundle before it sends the turn.

## Trying it for free

`solver-key-lock-check.yml` does the closing, the probe and the putting back on a hosted runner, with the pieces of all 220 tasks and, if asked, a search of the runner image's own files. Codex gets the settings of a registered run there. It also leaves a process running, as a cancelled solve does, and shows that it is ended. It has no secret and calls no model. Start it by hand from the Actions list.

On a Linux machine with Docker, `tests/test_solver_key_lock_linux.py` does the same with a small made-up key in the real sandbox. It needs root in a container that may create namespaces:

```
docker run --rm --privileged --network none -v "$PWD":/work:ro -w /work/batch-runner \
  -e SOLVER_KEY_LOCK_SANDBOX_MUST_RUN=1 <image with the requirements> \
  python -m pytest -p no:cacheprovider tests/test_solver_key_lock_linux.py
```

Without `SOLVER_KEY_LOCK_SANDBOX_MUST_RUN` it is skipped where the sandbox cannot start.

## What the lock does not cover

- What a model remembers from training. The dataset is public.
- The run's own earlier answers. A later task's commands can still open them.
- The sign-in of the Azure command line tool in the runner's home folder. Codex needs it for its token, so the runner's user has to be able to read it, and with it the model's commands. They have no network to use it on.
