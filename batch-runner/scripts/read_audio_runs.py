"""Read exp054, exp057 and exp058 as amendments 10 to 12 fixed it. Offline: only the published grade files are read.

    python batch-runner/scripts/read_audio_runs.py            # compare with the committed readout.json
    python batch-runner/scripts/read_audio_runs.py --write    # write it

First reading: the published score with audio or notes minus the same model's published score without. Second reading
(amendment 12, section 4): the same without the rubric items that the judge heard through gpt-audio-1.5 in any of the
grades compared for the task, and without those that have no verdict in any of them. A grade without a single verdict
is no score: its answer has no difference, and it takes no item from the others. The amendment does not name that case.
"""

from __future__ import annotations

import argparse
import json
import statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GRADES = ROOT / "data/grades"
READOUT = ROOT / "batch-runner/docs/run_records/audio_runs_readout_20261226/readout.json"

#: More than this, in every difference of a model on a task, in one direction and in both readings (amendment 12).
LINE = 10.0
SOL, ASTRA = "gpt-5.6-sol", "gpt-6-astra"

#: Per task: every score without audio that a model has, then the solves with the saved notes. exp054 is without audio
#: on the first two tasks, because gpt-audio-1.5 refused their files (amendment 12, section 4).
NOTES = {
    "38889c3b": {
        "without": {SOL: ["exp037_sol_first25"], ASTRA: ["exp052_astra_rest88", "exp054_astra_audio4"]},
        "with": {SOL: "exp058_sol_notes3", ASTRA: "exp057_astra_notes3"},
    },
    "4b894ae3": {
        "without": {
            SOL: ["exp039_sol_next98", "exp051_sol_ctl25"],
            ASTRA: ["exp050_astra_ext25", "exp054_astra_audio4"],
        },
        "with": {SOL: "exp058_sol_notes3", ASTRA: "exp057_astra_notes3"},
    },
    "75401f7c": {
        "without": {SOL: ["exp039_sol_next98"], ASTRA: ["exp052_astra_rest88"]},
        "with": {SOL: "exp058_sol_notes3", ASTRA: "exp057_astra_notes3"},
    },
}
#: exp054's four tasks and gpt-6-astra's earlier solve of each, read by amendment 10. gpt-audio-1.5 heard nothing of
#: 38889c3b and 4b894ae3, so those two are two solves without audio.
AUDIO = {
    "38889c3b": "exp052_astra_rest88", "ff85ee58": "exp052_astra_rest88",
    "4b894ae3": "exp050_astra_ext25", "75401f7c": "exp052_astra_rest88",
}
#: gpt-6-astra's five tasks that amendment 10, section 6 registered for its spread. One has no file in exp047.
ASTRA_TWICE = ("exp047_astra_fixed5", ("exp052_astra_rest88", "exp053_astra_rest87"))
#: gpt-5.6-sol's 45, with the Sol 220's own later solve where the first had delivered nothing. One has no file in
#: exp051.
SOL_TWICE = (
    ("exp049_sol_ctl20", "exp051_sol_ctl25"),
    ("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97", "exp041_sol_retry10"),
)


#: The two of those 45 whose exp051 answer holds content of the answer key (answer_key_on_runner_20261225.md).
MARKED = ("6dcae3f5", "a74ead3b")


def grade(run: str) -> dict[str, dict]:
    """The tasks of a run's published grade, by the first eight characters of their ids."""
    # exp036's Sol grades and every second-judge grade have other config names, so the name decides.
    config = f"{run.split('_')[0]}_v2_sol_max"
    (path,) = [p for p in GRADES.glob(f"{run}__judge_gpt-5_6-sol__{config}__*.json") if p.name.endswith("__v2.2.json")]
    document = json.loads(path.read_text(encoding="utf-8"))
    if document["run_status"] != "final":
        raise SystemExit(f"{path.name} is not final")
    return {task["task_id"][:8]: task for task in document["tasks"]}


def judged(task: dict) -> bool:
    return any(item["verdict"] != "judge_error" for item in task["items"])


def heard(task: dict) -> set[str]:
    return {item["rubric_item_id"] for item in task["items"] if "audio_judge" in (item.get("tools_used") or [])}


def without_verdict(task: dict) -> set[str]:
    return {item["rubric_item_id"] for item in task["items"] if item["verdict"] == "judge_error"}


def second_reading(tasks: dict[str, dict]) -> dict:
    """The points on the items that stay in every one of these grades of one task."""
    by_ear = set().union(*(heard(task) for task in tasks.values()))
    silent = set().union(*(without_verdict(task) for task in tasks.values())) - by_ear
    scores = {}
    for run, task in tasks.items():
        stay = [item for item in task["items"] if item["rubric_item_id"] not in by_ear | silent]
        possible = sum(item["max_score"] for item in stay if item["max_score"] > 0)
        scores[run] = 100 * sum(item["awarded_score"] for item in stay) / possible
    return {
        "items_heard": len(by_ear), "items_without_verdict": len(silent), "items_left": len(stay),
        "points_left": possible, "scores": scores,
    }


def difference(run: str, base: str, tasks: dict[str, dict], second: dict) -> dict:
    return {
        "minus": base,
        "first": round(tasks[run]["pct"] - tasks[base]["pct"], 2),
        "second": round(second["scores"][run] - second["scores"][base], 2),
    }


def worth_a_second_run(rows: list[dict]) -> bool:
    values = [row[reading] for row in rows for reading in ("first", "second")]
    return bool(values) and (min(values) > LINE or max(values) < -LINE)


def read() -> dict:
    grades: dict[str, dict[str, dict]] = {}

    def task_of(run: str, task: str) -> dict:
        return grades.setdefault(run, grade(run))[task]

    notes = {}
    for task, plan in NOTES.items():
        runs = [run for model in (SOL, ASTRA) for run in (*plan["without"][model], plan["with"][model])]
        tasks = {run: task_of(run, task) for run in runs}
        scored = {run: value for run, value in tasks.items() if judged(value)}
        second = second_reading(scored)
        entry = {key: second[key] for key in second if key != "scores"}
        entry["scores"] = {
            run: {"first": value["pct"], "second": round(second["scores"][run], 2)} for run, value in scored.items()
        }
        entry["no_score"] = {run: tasks[run]["selection_error"] for run in runs if run not in scored}
        entry["differences"] = {}
        for model in (SOL, ASTRA):
            run = plan["with"][model]
            rows = [difference(run, base, tasks, second) for base in plan["without"][model]] if run in scored else []
            entry["differences"][model] = {"run": run, "rows": rows, "worth_a_second_run": worth_a_second_run(rows)}
        notes[task] = entry

    audio = {}
    for task, base in AUDIO.items():
        tasks = {run: task_of(run, task) for run in (base, "exp054_astra_audio4")}
        second = second_reading(tasks)
        audio[task] = {
            **{key: second[key] for key in second if key != "scores"},
            "scores": {run: {"first": tasks[run]["pct"], "second": round(second["scores"][run], 2)} for run in tasks},
            "difference": difference("exp054_astra_audio4", base, tasks, second),
        }

    def twice(firsts: tuple[str, ...], others: tuple[str, ...]) -> list[dict]:
        rows = []
        for first in firsts:
            for task in grades.setdefault(first, grade(first)):
                for other in others:
                    again = grades.setdefault(other, grade(other)).get(task)
                    pair = (grades[first][task], again)
                    if again and not any(value["error"] for value in pair):
                        rows.append({"task": task, "runs": [first, other],
                                     "difference": round(pair[0]["pct"] - pair[1]["pct"], 2)})
        return rows

    astra = twice((ASTRA_TWICE[0],), ASTRA_TWICE[1])
    sol = twice(*SOL_TWICE)

    def spread(rows: list[dict]) -> dict:
        sizes = [abs(row["difference"]) for row in rows]
        return {"tasks": len(sizes), "median": round(statistics.median(sizes), 2),
                "within_10": sum(size <= LINE for size in sizes), "largest": max(sizes)}

    return {
        "notes": notes,
        "audio": audio,
        "without_audio_twice": {
            ASTRA: astra,
            SOL: spread(sol),
            f"{SOL} without the two marked answers": spread([row for row in sol if row["task"] not in MARKED]),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--write", action="store_true")
    text = json.dumps(read(), indent=2, ensure_ascii=False) + "\n"
    if parser.parse_args().write:
        READOUT.write_text(text, encoding="utf-8")
    elif READOUT.read_text(encoding="utf-8") != text:
        raise SystemExit(f"{READOUT.name} does not say what the grade files say")
    print(text, end="")


if __name__ == "__main__":
    main()
