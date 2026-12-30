# 📊 GDPVal RealWorks Dashboard

> Interactive experiment analytics for the GDPVal benchmark.
> **[→ Live Dashboard](https://hyeonsangjeon.github.io/gdpval-realworks/)**

---

## What This Is

A React dashboard that visualizes LLM experiment results on **220 real-world expert tasks** across 9 industry sectors and 44 occupations. Compare prompt strategies, track sector-level performance, and drill into individual task outcomes — all without a backend server.

- **Static JSON** generated at build time → zero API calls at runtime
- **GitHub Pages** auto-deployed on every push to `main`
- **HuggingFace** lazy-loads per-task data on the Experiment Detail page

---

## Data Flow

<p align="center">
  <img src="https://mermaid.ink/img/Zmxvd2NoYXJ0IFRECiAgICBzdWJncmFwaCBTMV9bIlNvdXJjZXMiXQogICAgICAgIFJbInJlc3VsdHMvcmVwb3J0X2RhdGEuanNvbiJdCiAgICAgICAgRVsiZXhwZXJpbWVudHMvKi55YW1sIl0KICAgICAgICBQWyJwcm9tcHRzLyoueWFtbCJdCiAgICAgICAgR1siZGF0YS9ncmFkZXMvKi5qc29uIl0KICAgIGVuZAogICAgc3ViZ3JhcGggUzJfWyJucG0gcnVuIGFnZ3JlZ2F0ZSJdCiAgICAgICAgQTFbImFnZ3JlZ2F0ZS1yZXBvcnRzLm1qcyJdCiAgICAgICAgQTJbImFnZ3JlZ2F0ZS1ncmFkZXMubWpzIl0KICAgICAgICBBM1siYWdncmVnYXRlLWV4cGVyaW1lbnRzLm1qcyJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFMzX1sicHVibGljL2dlbmVyYXRlZC8iXQogICAgICAgIEoxWyJyZXBvcnRzLWluZGV4Lmpzb24iXQogICAgICAgIEoyWyJncmFkZXMtaW5kZXguanNvbiJdCiAgICAgICAgSjNbInByb21wdC1hcmNoaXRlY3R1cmUuanNvbiJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFM0X1siUmVhY3QgSG9va3MiXQogICAgICAgIEgxWyJ1c2VSZXBvcnRzIl0KICAgICAgICBIMlsidXNlR3JhZGVzIl0KICAgICAgICBIM1sidXNlRXhwZXJpbWVudFByb21wdCJdCiAgICBlbmQKICAgIHN1YmdyYXBoIFM1X1siRGFzaGJvYXJkIl0KICAgICAgICBEWyJEYXNoYm9hcmQudHN4Il0KICAgICAgICBYWyJFeHBlcmltZW50RGV0YWlsLnRzeCJdCiAgICBlbmQKICAgIFIgJiBFIC0tPiBBMSAtLT4gSjEKICAgIEcgLS0-IEEyIC0tPiBKMgogICAgRSAmIFAgLS0-IEEzIC0tPiBKMwogICAgSjEgLS0-IEgxIC0tPiBEICYgWAogICAgSjIgLS0-IEgyIC0tPiBECiAgICBKMyAtLT4gSDMgLS0-IFg=" alt="Data Flow" width="700" />
</p>

> Task-level data (220 rows per experiment) is **not** bundled — it is fetched from HuggingFace on demand when you open an experiment detail page.

---

## Features

### Results

<p align="center">
  <img src="../docs/images/dashboard-results.png" alt="Results — one row for each judged run over the 220 tasks, every judged task as a dot" width="640" />
</p>

### Runs

<p align="center">
  <img src="../docs/images/dashboard-leaderboard.png" alt="Runs — two charts by date and the list of all runs, newest first" width="640" />
</p>

### The Page of a Run

<p align="center">
  <img src="../docs/images/dashboard-experiment-top.png" alt="The page of a run — the judged score with its base, then what the run did" width="640" />
</p>

<p align="center">
  <img src="../docs/images/dashboard-experiment-sectors.png" alt="The page of a run — every task as a square, the reasons, the times and the scores" width="640" />
</p>

### What the Model Was Told

<p align="center">
  <img src="../docs/images/dashboard-prompt-architecture.png" alt="What the model was told — the instructions, word for word" width="640" />
</p>

| Feature | Tab / Page | What you see |
|---------|-----------|-------------|
| **Results** | `/` | The runs over all 220 tasks and their judged scores: one row for each model in the order of their dates, every task as a dot, the average in each sector, the reasons for tasks without a score, all 220 tasks as squares, and how far the two newest models lie apart |
| **All runs** | Runs (`/?tab=runs`) | Every public run, the full ones apart from the smaller ones: the model, what was different, date, finished tasks, judged score with its base, the model's own score, time. Sort, filters and search stand in the address (`&model=…&judged=1&full=1&sort=-score&q=…`) |
| **Charts by date** | Runs | How many tasks each full run finished, what the judged runs scored, and how far a test of five tasks moves from run to run |
| **By kind of work** | Runs, folded | The runs of the list down, 9 sectors across: finished tasks, or the score the model gave itself |
| **Tasks without an answer** | Errors (`/?tab=errors`) | Why tasks did not finish (one square for each, one colour for each of seven reasons), whether another try helped, in which kinds of work, which tasks fail again and again, and a line for each run |
| **Grading** | Grading (`/?tab=grading`) | How the answers are judged, step by step, with one real checklist. How far a score can be trusted: the same answers in six gradings, how far one score moves when the same or another judge marks it again, what the answers of experts score. Every grading in one list with its judge, days, average and base. Search and model stand in the address (`&model=…&q=…`) |
| **The page of a run** | `/experiments/:id` | The judged score first, with its base and the way to the grading. Then finished tasks, second tries, time and cost, a square for every task, the recorded reasons, the times, time against score, and all tasks in a list to sort, filter and search. A task opens with its files, reason, cost and both scores (`?task=…`). Notes, settings and the texts that an AI wrote are folded |
| **What the model was told** | `/experiments/:id`, folded | The instructions of the run word for word: the system message, the frame around the task, the question about its own answer, the settings |
| **On a phone** | every page | The pages stand in a bar at the bottom of the screen |
| **RealWorks Field Notes** | /notes | Responsive SVG/video heroes, evidence-caveated charts, question tracks, timeline events, and task reviews, in Korean (`?lang=ko`) or English (`?lang=en`) |
| **Dark / Light Theme** | global | Toggle in header |

---

## Tech Stack

```
React 18 · TypeScript · Vite · Tailwind CSS · D3 · three.js · Framer Motion
```

- **Build-time** aggregate scripts turn YAML + JSON into static data
- **Runtime** is pure client-side React — no Node server, no database
- **Deployment** via GitHub Actions → GitHub Pages

---

## Project Structure

```
src/
├── pages/
│   ├── Dashboard.tsx              # Main dashboard (every tab has an address)
│   ├── ExperimentDetail.tsx       # The page of a run
│   └── GradeDetail.tsx            # External grading detail
├── components/
│   ├── results/                   # The first page: judged scores of the full runs
│   ├── runs/                      # The list of all runs and its charts
│   ├── errors/                    # The page of the tasks that ended without an answer
│   ├── run/                       # The page of a run: figures, charts, the list of tasks, the window of a task, records. readRun.ts holds the rules
│   ├── PageFrame.tsx              # The frame of every page: header, bar at the bottom of a phone, the way back
│   ├── NotFound.tsx               # An address that leads nowhere
│   ├── charts/                    # Drawing kit, shared with the Notes
│   ├── gradings/                  # The page Grading: how answers are judged, how far a score can be trusted, all gradings. readJudging.ts holds the rules
│   ├── ExperimentCard.tsx         # Experiment summary card
│   └── ui/                        # shadcn/ui primitives
├── hooks/
│   ├── useResults.ts              # Fetch results.json
│   ├── useRuns.ts                 # Fetch runs.json
│   ├── useGenerated.ts            # Fetch one small file of a page, such as errors.json or judging.json
│   ├── useReports.ts              # Fetch reports-index.json
│   ├── useRun.ts                  # Fetch the one small file of a run (generated/runs/<id>.json)
│   ├── useKeptPlace.ts            # The way back leads to the place in the list
│   ├── useGrades.ts               # Fetch grades-index.json
│   ├── useGradeDetail.ts          # Fetch one grade's whole record (generated/grades/<id>.json)
│   ├── useExperimentPrompt.ts     # Fetch prompt-architecture.json
│   ├── useExperiments.ts          # Fetch experiments-index.json
│   └── useIsMobile.ts             # Responsive breakpoint
├── types/
│   └── report.ts                  # TypeScript interfaces
├── contexts/
│   └── ThemeContext.tsx            # Dark / Light theme state
├── data/
│   ├── tooltipTexts.ts            # UI tooltip strings
│   └── runDifferences.json        # What was different about each run, one line per run
├── lib/
│   ├── numbers.js                 # Sum, mean and middle, for the build scripts and the pages
│   ├── scoreBasis.js              # What an average counts, and which tasks count as 0 without the judge
│   └── whyNotFinished.js          # Why a task did not finish: one table of reasons for the errors and for the page of a run
├── notes/
│   ├── language.ts                # Which language a reader of the Field Notes gets
│   ├── text.ts                    # What the pages say and what the list needs of every note, once per language
│   ├── pages/                     # What each note's page fetches when it is opened: its charts, and its text if it has files of its own
│   ├── charts/                    # Where each chart of the notes hangs and how it is drawn; its numbers come from scripts/note-charts/
│   ├── ko/                        # Korean. The first six articles are in data/journal.ts, every later one is a file here, with its card in cards/
│   └── en/                        # English, typed from the Korean: one file per note
└── utils/
```

---

## Local Development

```bash
# Install dependencies
npm install

# Generate build-time data (required before first run)
npm run aggregate

# Dev server with hot reload
npm run dev
# → http://localhost:5173/gdpval-realworks/

# Production build
npm run build
npm run preview
```

> `npm run dev` automatically runs all aggregate scripts via the `predev` hook.

---

## How New Experiments Appear

The entire flow from experiment to dashboard is automated:

```
1. GitHub Actions runs batch experiment (triggered manually from Actions tab)
2. Pipeline completes → results uploaded to HuggingFace → PR auto-created
3. You review and merge the PR
4. deploy.yml auto-triggers on main push → aggregate scripts regenerate JSON → GitHub Pages redeploys
5. Dashboard shows new experiment on next page load
```

> No manual deploy button needed. Merging the PR is the only human step after triggering the experiment.

---

## Design System

For contributors working on dashboard UI:

| Element | Value |
|---------|-------|
| Colours | By name only, such as `bg-dash-page`, `bg-dash-card`, `border-dash-border` and `text-dash-text-secondary`. `index.css` has their values for both themes. Text needs a contrast of at least 4.5 to 1 |
| Colour of a model | `modelColour()` in `lib/modelColour.ts`: one colour for one model on every page. What is no model is grey |
| Type | Headings in Source Serif 4 (`font-serif`), the rest in IBM Plex Sans, numbers in columns with `tabular-nums`. No text below 12 px |
| Charts | Own SVG drawings in `components/charts/Plot.tsx`. It gives the mouse, a finger and the keyboard the same box with the numbers of a mark |
| Card of a chart | `components/results/ResultCard.tsx`: a question, what is drawn, the chart, what to keep in mind, and the numbers as a table |
| Rules and counts of a page | In a `.ts` file beside its parts, such as `gradings/readJudging.ts`, with a test in `scripts/__tests__/` |
| Charts in the Field Notes | Own SVG forms in `components/notes/charts/`; colours go by meaning (`--chart-*` in `index.css`) |
| Animations | Framer Motion — fade-in + slide-up |
| Theme toggle | `ThemeContext.tsx` · class-based dark mode |
