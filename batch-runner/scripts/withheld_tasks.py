#!/usr/bin/env python3
"""Keep a withheld task's content out of everything grade-run.yml publishes.

exp044_ghcp_net5's task 0818571f fetched third-party web pages. On 2026-12-09
the repository owner chose to grade all five tasks from a private dataset and
to publish nothing derived from that task's content
(ghcp_ahp_live_publish.EXP044_PRIVATE_GRADING). Its scores, verdicts, counts,
status and numbers stay public; its judge evidence, child and vision evidence
and reasoning, deliverable file names, paths, stems and target ids, selected
deliverables and any error text that embeds them do not.

Subcommands, all run by .github/workflows/grade-run.yml's paid ``grade`` job:

  resolve     Which tasks this dispatch withholds. Writes active= and
              task_ids= to GITHUB_OUTPUT. Refuses a scope this file does not
              cover, and refuses when an earlier commit already published a
              withheld row unredacted or a withheld task's checkpoint.
  filter-log  Prints the allowlisted lines of a captured log and counts the
              rest. Always exits 0.
  redact      Stops any grader process still alive in the container, then
              rewrites the grade file in place and deletes a withheld task's
              checkpoint. Writes checkpoint_dropped= and redacted= to
              GITHUB_OUTPUT. Exit 1 means nothing from this run's grade may be
              committed or uploaded; the cost-ledger artifact, which holds no
              text, still is.

scripts/verify_published_grades.py imports withheld_for_payload() and
row_problems() for its post-publish check.

Prints task ids, counts, exception type names and fixed sentences only: never
exception text, a file name, a target id or evidence.

Outside the grader source hash (step8_grade.py:250-259) and the 153-file
grader seal, like every batch-runner/scripts file except
download_inference_from_hf.py. Inside GRADING_INPUT_PATHS (grade-run.yml),
so a dispatch grades with the copy on main.
"""

from __future__ import annotations

import argparse
import ast
import functools
import json
import os
import re
import signal
import sys
import tempfile
import time
from pathlib import Path

BATCH_RUNNER_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BATCH_RUNNER_ROOT.parent
if str(BATCH_RUNNER_ROOT) not in sys.path:
    sys.path.insert(0, str(BATCH_RUNNER_ROOT))

#: One entry per owner decision. Kept equal to ghcp_ahp_live_publish.PROFILES'
#: private_grading blocks by tests/test_withheld_tasks.py; a copy rather than an
#: import, because the publisher is outside GRADING_INPUT_PATHS.
REGISTRY = (
    {
        "experiment_ids": ("exp044_ghcp_net5",),
        "source_repo_ids": ("HyeonSang/exp044_ghcp_net5_private",),
        "task_ids": ("0818571f-5ff7-4d39-9d2c-ced5ae44299e",),
        "decided_on": "2026-12-09",
    },
)
#: Run 1 and the preregistered judge-noise repeat
#: (docs/ghcp-network-rerun-preregistration.md, section 5.2 "Judge noise").
RUN_ORDINALS = frozenset({"1", "2"})

TEXT = "withheld"
ZERO_SHA256 = "0" * 64
FILE_TOKEN = "withheld-file-{:02d}"
TARGET_TOKEN = "withheld-target-{:02d}"
#: scripts/selection-outcome.mjs PLACEHOLDER_STEM: step 2's failed_to_generate.txt.
PLACEHOLDER_STEM = "failed_to_generate"
MARKER_KEY = "public_redaction"
MARKER = {
    "schema": "withheld-task-content-v1",
    "decided_on": "2026-12-09",
    "text": TEXT,
    "file_names": "withheld-file-NN",
    "target_ids": "withheld-target-NN",
    "source_sha256": ZERO_SHA256,
}
PLACEHOLDER = re.compile(
    r"withheld|(?:failed_to_generate-)?withheld-file-\d{2,}|withheld-target-\d{2,}|0{64}"
)

# --- vocabularies: a kept string must belong to one, else it becomes TEXT --------------------------
IDENTIFIER = re.compile(r"[a-z_][a-z0-9_]*")
RULE_SHAPE = re.compile(r"[a-z_]+(?:\+[a-z_]+)*")  # a selection_rule: selector words, '+'-joined
WORD = re.compile(r"[a-z_]+")
EXCEPTION_NAME = re.compile(r"[A-Za-z][A-Za-z0-9_]*(?:Error|Exception)")  # core/public_error.py:8-10
PUBLIC_ERROR = re.compile(r"(?:provider_error|task_execution_error):[A-Za-z][A-Za-z0-9_]*(?:Error|Exception)")
BUDGET = re.compile(r"task_visual_budget_exceeded:required_calls=\d+,cap=\d+")
WRONG_FORMAT = re.compile(
    r"generated files exist but none match requested primary formats: \.[a-z0-9]+(?:, \.[a-z0-9]+)*"
)
SELECTION_MESSAGES = frozenset({  # core/deliverable_selector.py:275, 320, 396, 436, 469
    "no generated deliverable after reference set-diff",
    "no requested format among format variants",
    "could not identify primary deliverable among support artifacts",
    "could not identify separate primary deliverables",
    "generated candidates exist but selector could not choose deterministically",
})
SELECTION_STATUSES = frozenset({"ok", "no_generated_candidate", "wrong_format_primary", "selection_error"})
TASK_ERRORS = frozenset({  # core/grader.py:876, 881, 1970; step8_grade.py:1462-1496
    "selection_error", "no_deliverables", "all_items_score_excluded",
    "invalid_items", "invalid_item", "invalid_score_exclusion",
})
ROLES = frozenset({"primary", "support"})
#: Declared tools only. tools_used records the name the model asked for before
#: dispatch checks it (core/tool_calling_judge.py:996-998), so an undeclared name
#: is model text.
TOOL_NAMES = frozenset({
    "read_deliverable", "audio_judge", "harness_render_to_image", "harness_vision_perception",
})
#: judge_error evidence heads the harness writes. A head outside this set (for
#: instance a target id before a colon, core/grader.py:1130-1134) is withheld.
#: tests/test_withheld_tasks.py checks that every literal label in core/ is here.
JUDGE_ERROR_LABELS = frozenset({
    "selection_error", "wrong_format_primary", "task_visual_budget_exceeded",
    "required_visual_bad_path", "required_visual_cap_preflight_failed",
    "required_visual_file_cap_exceeded", "required_visual_hash_failed",
    "required_visual_perception_failed", "required_visual_perception_unconfigured",
    "required_visual_prepass_incomplete", "required_visual_prepass_incomplete_for_split_children",
    "required_visual_render_failed", "required_visual_render_target_unavailable",
    "audio_perception_failed", "audio_unavailable", "audio_payload_too_large", "audio_call_cap",
    "final_json_parse_failed", "empty_final_text", "invalid_final_envelope",
    "unexpected_tool_call_during_finalization", "perception_exception",
    "max_iterations_exceeded", "tool_cap_exceeded",  # core/tool_calling_judge.py:644, 1061
    "cap_exceeded", "bad_image", "invalid_vision_envelope",  # core/perception/vision.py:293, 312, 382
    "format_error", "sub_judge_declined",  # core/perception/audio.py:974 (format_error:<kind>), 948
    "RateLimitError", "BadRequestError",
})


class Refused(Exception):
    """A structure this file cannot withhold safely. Nothing is published."""


SELECTOR = BATCH_RUNNER_ROOT / "core" / "deliverable_selector.py"


@functools.lru_cache(maxsize=None)
def selector_words() -> frozenset[str]:
    """Every snake_case word core/deliverable_selector.py spells out.

    The selector builds task_class, selection_rule and evidence_rule from its own
    string literals only (task_class= and selection_rule= at lines 272-461,
    568-571 and 925, '+'-joined at 359 and 925; _target_for_path's call sites at
    305, 381, 405, 421, 456 and 919, on main 1fc2a99f), so a value made of any
    other word did not come from it and is withheld. 72 words on that commit, and
    every value of those three fields in the public grades is made of them.
    """
    words: set[str] = set()
    for node in ast.walk(ast.parse(SELECTOR.read_text(encoding="utf-8"))):
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            words.update(part for part in node.value.split("+") if WORD.fullmatch(part))
    return frozenset(words)


def selector_value(value: str) -> bool:
    """A task_class, selection_rule or evidence_rule made only of the selector's words."""
    return bool(RULE_SHAPE.fullmatch(value)) and all(p in selector_words() for p in value.split("+"))


# --- registry ---------------------------------------------------------------------------------------
def _entries_for(names: set[str]) -> tuple[str, ...]:
    out: list[str] = []
    for entry in REGISTRY:
        if names & set(entry["experiment_ids"]) or names & set(entry["source_repo_ids"]):
            out.extend(t for t in entry["task_ids"] if t not in out)
    return tuple(out)


def _yaml(path: Path) -> dict:
    import yaml

    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    return data if isinstance(data, dict) else {}


def withheld_for_dispatch(experiment: str, config_name: str, batch_root: Path = BATCH_RUNNER_ROOT):
    """(experiment ids the dispatch answers to, withheld task ids)."""
    experiments = (batch_root / "experiments").resolve()
    path = (experiments / f"{experiment}.yaml").resolve()
    path.relative_to(experiments)  # ValueError on an escape
    data = _yaml(path)
    block = data.get("experiment") if isinstance(data.get("experiment"), dict) else {}
    source = data.get("data") if isinstance(data.get("data"), dict) else {}
    names = {experiment, str(block.get("id") or ""), str(source.get("source") or "").strip()}
    if config_name:
        configs = (batch_root / "grading_configs").resolve()
        config_path = (configs / config_name).resolve()
        config_path.relative_to(configs)
        identity = _yaml(config_path).get("rerun_identity")
        if isinstance(identity, dict) and identity.get("experiment_id"):
            names.add(str(identity["experiment_id"]))
    names.discard("")
    return names, _entries_for(names)


def withheld_for_payload(payload: dict) -> tuple[str, ...]:
    """The withheld task ids of a grade payload, by the identity step 8 wrote into it."""
    if not isinstance(payload, dict):
        return ()
    names = {
        str(payload.get(key) or "")
        for key in ("experiment_id", "experiment_yaml_name", "source_inference_experiment_id",
                    "source_inference_repo_id")
    }
    names.discard("")
    return _entries_for(names)


def registry_experiment_ids() -> tuple[str, ...]:
    return tuple(e for entry in REGISTRY for e in entry["experiment_ids"])


def all_withheld_task_ids() -> tuple[str, ...]:
    return tuple(t for entry in REGISTRY for t in entry["task_ids"])


def _safe(task_id: str) -> str:  # core/task_checkpoint.py:199
    return "".join(ch if (ch.isalnum() or ch in "-_") else "_" for ch in task_id)


def is_withheld_checkpoint(name: str, extra_experiments=()) -> bool:
    """A _progress file name (core/task_checkpoint.py:190-200) of a withheld task.

    The stem starts with step 8's experiment path slug (step8_grade.py:367-406:
    '/' becomes '__') and ends with the task id.
    """
    for entry in REGISTRY:
        slugs = {e.replace("/", "__") for e in (*entry["experiment_ids"], *extra_experiments)}
        if name.startswith(tuple(f"{s}__" for s in slugs)) and any(
            name.endswith(f"__{_safe(t)}.json") for t in entry["task_ids"]
        ):
            return True
    return False


# --- redaction --------------------------------------------------------------------------------------
def _basename(path: str) -> str:
    return re.split(r"[\\/]", path)[-1]


def _withhold_tree(value):
    """Every string in an unknown subtree becomes TEXT; numbers, booleans and nulls stay."""
    if isinstance(value, str):
        return TEXT
    if isinstance(value, list):
        return [_withhold_tree(v) for v in value]
    if isinstance(value, dict):
        out = {}
        for key, inner in value.items():
            if not IDENTIFIER.fullmatch(key):
                raise Refused("non-identifier key")
            out[key] = _withhold_tree(inner)
        return out
    return value


def error_label(value):
    """A judge_error evidence string reduced to the harness's label, else TEXT."""
    if not isinstance(value, str):
        return _withhold_tree(value)
    text = value.strip()
    for prefix in ("provider_error:", "task_execution_error:"):
        if text.startswith(prefix):
            sub = text[len(prefix):].split(":", 1)[0].strip()
            return prefix + sub if EXCEPTION_NAME.fullmatch(sub) else TEXT
    head = text.split(":", 1)[0].strip()
    return head if head in JUDGE_ERROR_LABELS else TEXT


def _vocab(value, allowed) -> object:
    """value if it belongs to allowed (a set, a predicate or a pattern), else TEXT."""
    if not isinstance(value, str):
        return _withhold_tree(value)
    if isinstance(allowed, (set, frozenset)):
        ok = value in allowed
    elif callable(allowed):
        ok = bool(allowed(value))
    else:
        ok = bool(allowed.fullmatch(value))
    return value if ok else TEXT


def _selection_error(value):
    if isinstance(value, str) and (value in SELECTION_MESSAGES or WRONG_FORMAT.fullmatch(value)):
        return value
    return _withhold_tree(value)


class _Tokens:
    def __init__(self, template: str) -> None:
        self.template, self.seen = template, {}

    def __call__(self, value: str) -> str:
        if value not in self.seen:
            self.seen[value] = self.template.format(len(self.seen) + 1)
        return self.seen[value]


def redact_row(row: dict) -> dict:
    """One withheld task's row with every content-derived string replaced."""
    if not isinstance(row, dict):
        raise Refused("task row is not an object")
    files, targets = _Tokens(FILE_TOKEN), _Tokens(TARGET_TOKEN)

    def file_token(path):
        if not isinstance(path, str):
            return _withhold_tree(path)
        if PLACEHOLDER.fullmatch(path):
            return path  # already a token: a resumed chunk's row, kept as it was published
        token = files(path)
        return f"{PLACEHOLDER_STEM}-{token}" if _basename(path).lower().startswith(PLACEHOLDER_STEM) else token

    def target_token(value):
        if not isinstance(value, str):
            return _withhold_tree(value)
        return value if PLACEHOLDER.fullmatch(value) else targets(value)

    def files_of(value):
        return [file_token(v) for v in value] if isinstance(value, list) else file_token(value)

    def targets_of(value):
        return [target_token(v) for v in value] if isinstance(value, list) else target_token(value)

    # Number from the selection first, so withheld-file-01 is the first primary target's file.
    selection = row.get("selected_deliverables")
    if isinstance(selection, dict):
        for target in selection.get("primary_targets") or []:
            if isinstance(target, dict):
                target_token(target.get("target_id"))
                for path in target.get("paths") or []:
                    file_token(path)
        for key in ("support_artifacts", "reference_files_excluded"):
            for path in selection.get(key) or []:
                file_token(path)

    def walk(obj, rules: dict, what: str) -> dict:
        if not isinstance(obj, dict):
            raise Refused(f"{what} is not an object")
        out = {}
        for key, value in obj.items():
            if not IDENTIFIER.fullmatch(key):
                raise Refused("non-identifier key")
            if value is None:
                out[key] = None
            elif key in rules:
                out[key] = rules[key](value)
            else:
                out[key] = _withhold_tree(value)
        return out

    keep = lambda v: v  # noqa: E731
    keep_tree = lambda v: json.loads(json.dumps(v))  # noqa: E731

    def tools(value):
        return [_vocab(v, TOOL_NAMES) for v in value] if isinstance(value, list) else _withhold_tree(value)

    def vision(value):
        return walk(value, {"verdict": keep, "confidence": keep, "judge_error": error_label}, "vision")

    def provenance(value):
        rules = {"path": files_of, "source_sha256": lambda v: ZERO_SHA256 if isinstance(v, str) else _withhold_tree(v),
                 "scope": keep_tree, "renderer_metadata": keep_tree, "coverage_metadata": keep_tree,
                 "vision": vision}
        return [walk(v, rules, "provenance entry") for v in value]

    def evidence_for(obj):
        return error_label if obj.get("verdict") == "judge_error" else (lambda v: _withhold_tree(v))

    def child(obj):
        rules = {"target_id": targets_of, "selected_paths": files_of, "tools_used": tools,
                 "visual_provenance": provenance, "evidence": evidence_for(obj),
                 **{k: keep for k in ("verdict", "routing_modality")}}
        return walk(obj, rules, "child grade")

    def item(obj):
        rules = {"evidence": evidence_for(obj), "tools_used": tools, "target_ids": targets_of,
                 "selected_paths": files_of, "support_paths_visible": files_of,
                 "selection_status": lambda v: _vocab(v, SELECTION_STATUSES),
                 "selection_error": _selection_error,
                 "visual_provenance": provenance,
                 "child_grades": lambda v: [child(c) for c in v],
                 **{k: keep for k in ("rubric_item_id", "criterion", "verdict", "decided_by",
                                      "precheck_pattern_id", "routing_modality", "target_scope",
                                      "aggregation_rule")}}
        return walk(obj, rules, "item")

    def target(obj):
        rules = {"target_id": targets_of, "paths": files_of,
                 "role": lambda v: _vocab(v, ROLES), "evidence_rule": lambda v: _vocab(v, selector_value)}
        return walk(obj, rules, "target")  # kind is the raw file extension (deliverable_selector._kind): withheld

    def selected(obj):
        rules = {"task_id": keep, "selection_status": lambda v: _vocab(v, SELECTION_STATUSES),
                 "task_class": lambda v: _vocab(v, selector_value),
                 "selection_rule": lambda v: _vocab(v, selector_value),
                 "selection_error": _selection_error, "support_artifacts": files_of,
                 "reference_files_excluded": files_of,
                 "primary_targets": lambda v: [target(t) for t in v]}
        return walk(obj, rules, "selection")

    task_rules = {
        **{k: keep for k in ("task_id", "sector", "occupation", "graded_at")},
        "error": lambda v: _vocab(v, TASK_ERRORS),
        "selection_status": lambda v: _vocab(v, SELECTION_STATUSES),
        "selection_rule": lambda v: _vocab(v, selector_value),
        "selection_error": _selection_error,
        "visual_budget_fallback": lambda v: _vocab(v, BUDGET),
        "visual_budget_unmet": lambda v: _vocab(v, BUDGET),
        "grading_cost": keep_tree,
        "reference_files_excluded": files_of,
        "selected_deliverables": selected,
        "items": lambda v: [item(i) for i in v],
        MARKER_KEY: lambda v: dict(MARKER),
    }
    redacted = walk(row, task_rules, "task row")
    redacted[MARKER_KEY] = dict(MARKER)
    return redacted


def redact_payload(payload: dict, ids) -> int:
    tasks = payload.get("tasks") if isinstance(payload, dict) else None
    if not isinstance(tasks, list):
        raise Refused("no tasks array")
    count = 0
    for index, row in enumerate(tasks):
        if isinstance(row, dict) and row.get("task_id") in ids:
            tasks[index] = redact_row(row)
            count += 1
    return count


# --- the independent check: what may survive, re-derived without the rules above --------------------
VERBATIM = {
    "task": {"task_id", "sector", "occupation", "graded_at"},
    "selection": {"task_id"},
    "item": {"rubric_item_id", "criterion", "verdict", "decided_by", "precheck_pattern_id",
             "routing_modality", "target_scope", "aggregation_rule"},
    "child": {"verdict", "routing_modality"},
    "vision": {"verdict"},
}
KEPT_TREES = {("task", "grading_cost"), ("provenance", "scope"),
              ("provenance", "renderer_metadata"), ("provenance", "coverage_metadata")}


def _is_label(value: str) -> bool:
    return value in JUDGE_ERROR_LABELS or bool(PUBLIC_ERROR.fullmatch(value))


def _selection_ok(value: str) -> bool:
    return value in SELECTION_MESSAGES or bool(WRONG_FORMAT.fullmatch(value))


VOCAB = {
    ("task", "error"): lambda v: v in TASK_ERRORS,
    ("task", "selection_status"): lambda v: v in SELECTION_STATUSES,
    ("selection", "selection_status"): lambda v: v in SELECTION_STATUSES,
    ("item", "selection_status"): lambda v: v in SELECTION_STATUSES,
    ("task", "selection_rule"): selector_value,
    ("selection", "selection_rule"): selector_value,
    ("task", "selection_error"): _selection_ok,
    ("selection", "selection_error"): _selection_ok,
    ("item", "selection_error"): _selection_ok,
    ("task", "visual_budget_fallback"): lambda v: bool(BUDGET.fullmatch(v)),
    ("task", "visual_budget_unmet"): lambda v: bool(BUDGET.fullmatch(v)),
    ("selection", "task_class"): selector_value,
    ("target", "role"): lambda v: v in ROLES,
    ("target", "evidence_rule"): selector_value,
    ("item", "evidence"): _is_label,
    ("child", "evidence"): _is_label,
    ("vision", "judge_error"): _is_label,
    ("item", "tools_used"): lambda v: v in TOOL_NAMES,
    ("child", "tools_used"): lambda v: v in TOOL_NAMES,
}
CHILD_CONTEXT = {
    ("task", "selected_deliverables"): "selection", ("selection", "primary_targets"): "target",
    ("task", "items"): "item", ("item", "child_grades"): "child",
    ("item", "visual_provenance"): "provenance", ("child", "visual_provenance"): "provenance",
    ("provenance", "vision"): "vision",
}


def _skeleton(value):
    if isinstance(value, str):
        return "<str>"
    if isinstance(value, list):
        return [_skeleton(v) for v in value]
    if isinstance(value, dict):
        return {k: _skeleton(v) for k, v in value.items()}
    return value


def _string_leaves(value, context, path=()):
    """(context, key, string, path) for every string leaf outside a kept tree."""
    if not isinstance(value, dict):
        return
    for key, inner in value.items():
        if (context, key) in KEPT_TREES:
            continue
        nested = CHILD_CONTEXT.get((context, key), "other")
        yield from _leaves(inner, context, key, nested, path + (key,))


def _leaves(value, context, key, nested, path):
    if isinstance(value, str):
        yield context, key, value, path
    elif isinstance(value, list):
        for index, element in enumerate(value):
            yield from _leaves(element, context, key, nested, path + (index,))
    elif isinstance(value, dict):
        yield from _string_leaves(value, nested, path)


def _at(value, path):
    for step in path:
        value = value[step]
    return value


def _allowed(context, key, value, old_body, path) -> bool:
    if PLACEHOLDER.fullmatch(value):
        return True
    if key in VERBATIM.get(context, ()):
        try:
            return _at(old_body, path) == value
        except (KeyError, IndexError, TypeError):
            return False
    check = VOCAB.get((context, key))
    return bool(check and check(value))


def check(before: dict, after: dict, ids) -> None:
    """Refuse unless the only change is withheld rows losing their strings."""
    if {k: v for k, v in before.items() if k != "tasks"} != {k: v for k, v in after.items() if k != "tasks"}:
        raise Refused("top level changed")
    if len(before["tasks"]) != len(after["tasks"]):
        raise Refused("task count changed")
    for old, new in zip(before["tasks"], after["tasks"]):
        if not (isinstance(old, dict) and old.get("task_id") in ids):
            if old != new:
                raise Refused("a published task changed")
            continue
        if new.get(MARKER_KEY) != MARKER:
            raise Refused("marker missing")
        old_body = {k: v for k, v in old.items() if k != MARKER_KEY}
        new_body = {k: v for k, v in new.items() if k != MARKER_KEY}
        if _skeleton(old_body) != _skeleton(new_body):
            raise Refused("a number, flag, null or length changed")
        for context, key, value, path in _string_leaves(new_body, "task"):
            if not _allowed(context, key, value, old_body, path):
                raise Refused("a string survived outside the allowlist")


def row_problems(payload: dict, ids) -> list[str]:
    """Withheld task ids whose published row is not already redacted."""
    problems = []
    for row in payload.get("tasks") or []:
        if not (isinstance(row, dict) and row.get("task_id") in ids):
            continue
        try:
            ok = row.get(MARKER_KEY) == MARKER and redact_row(row) == row
        except Exception:  # noqa: BLE001 - a row this file cannot re-derive is not shown redacted
            ok = False
        if not ok:
            problems.append(str(row.get("task_id")))
    return problems


def _validate(payload: dict) -> None:
    from core.grade_payload import validate_grade_payload  # noqa: E402

    schema = json.loads((BATCH_RUNNER_ROOT / "schemas" / "grade.schema.json").read_text(encoding="utf-8"))
    validate_grade_payload(payload, schema)


def _write_atomic(path: Path, text: str) -> None:
    fd, temp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.", suffix=".withheld.tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def _output(**values) -> None:
    lines = "".join(f"{key}={value}\n" for key, value in values.items())
    target = os.environ.get("GITHUB_OUTPUT")
    if target:
        with open(target, "a", encoding="utf-8") as handle:
            handle.write(lines)
    else:
        sys.stdout.write(lines)


def _summary(text: str) -> None:
    target = os.environ.get("GITHUB_STEP_SUMMARY")
    if target:
        with open(target, "a", encoding="utf-8") as handle:
            handle.write(text + "\n")


def _progress_path_ok(value: str) -> bool:  # the path test "Commit grade result" applies to a checkpoint
    return (not value.startswith("/") and "\n" not in value and ".." not in value
            and value.startswith("data/grades/") and "/_progress/" in value and value.endswith(".json"))


#: What a refusal leaves public. "Upload cost ledger" does not wait on the
#: redaction; its rows hold ids, counts, cost and request hashes, no text.
REFUSED_TAIL = ("nothing from this run's grade is committed or uploaded; the cost-ledger artifact, "
                "which holds no text, still is")

#: The processes that write the grade file: step 8, or sol_batch_grading.py
#: running it (grade-run.yml "Run grading").
GRADER_SCRIPTS = frozenset({"step8_grade.py", "sol_batch_grading.py"})


def _grader_pids(proc: Path) -> list[int]:
    me = os.getpid()
    pids = []
    for entry in proc.iterdir():
        if not entry.name.isdigit() or int(entry.name) == me:
            continue
        try:
            argv = (entry / "cmdline").read_bytes().split(b"\0")
            state = (entry / "stat").read_text(encoding="utf-8", errors="replace").rsplit(")", 1)[1].split()[0]
        except (OSError, IndexError):
            continue  # gone since the listing
        if state in {"Z", "X", "x"}:
            continue  # a zombie runs nothing
        if any(os.path.basename(arg.decode("utf-8", "replace")) in GRADER_SCRIPTS for arg in argv):
            pids.append(int(entry.name))
    return pids


def stop_graders(proc: Path = Path("/proc"), wait_sec: float = 30.0) -> int:
    """SIGKILL every grader process still alive in this container; returns how many there were.

    The grade job runs in a container, so each step is a `docker exec` client.
    A cancel or the job timeout kills that client, not the processes inside the
    container, and step 8 can outlive its step and save its unredacted rows
    over the redacted file. Raises Refused if one outlives wait_sec.
    """
    if not proc.is_dir():
        raise Refused("no /proc")
    found: set[int] = set()
    deadline = time.monotonic() + wait_sec
    while True:
        pids = _grader_pids(proc)
        if not pids:
            return len(found)
        found.update(pids)
        for pid in pids:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            except PermissionError as exc:
                raise Refused("a grader process cannot be stopped") from exc
        if time.monotonic() > deadline:
            raise Refused("a grader process outlived SIGKILL")
        time.sleep(0.2)


def _dropped_note(task_id: str, environ, redacted: bool) -> None:
    """Says what deleting a withheld task's checkpoint means for this run, once its outcome is known."""
    rc = environ.get("GRADE_RC", "")
    print(f"::warning::[withheld] step 8 stopped inside withheld task {task_id}. Its checkpoint was deleted, "
          "not committed, and the next chunk is not dispatched.")
    lines = [
        "### Withheld task: checkpoint deleted",
        "",
        f"Step 8 stopped inside `{task_id}`. Its checkpoint holds that task's judge evidence, so it was deleted "
        "and not committed, and the next chunk was not dispatched.",
        "",
    ]
    if redacted and rc == "7":
        chunk = environ.get("GRADE_RESUME_CHUNK", "")
        next_chunk = str(int(chunk) + 1) if chunk.isdigit() else "this run's resume_chunk + 1"
        lines.append(
            "Once \"Commit grade result\" has pushed this chunk, continue by dispatching grade-run.yml with this "
            f"run's inputs and: `resume=true`, `resume_chunk={next_chunk}`, `force=false`, "
            f"`inference_revision={environ.get('REDACT_INFERENCE_REVISION', '')}`, "
            f"`run_ordinal={environ.get('GRADE_RUN_ORDINAL', '')}`, `placement_attempt=1`. "
            "The task is graded again from its first item.")
    else:
        lines.append(f"Step 8 exited with rc={rc or 'unknown'}"
                     f"{'' if redacted else ' and the redaction refused'}, so this run leaves no chunk to resume.")
    _summary("\n".join(lines))


def redact(grade_file: str, progress_file: str, ids, environ=os.environ, proc: Path = Path("/proc")) -> int:
    if not ids:
        print(f"::error::[withheld] redact was called with no task ids; {REFUSED_TAIL}")
        return 1
    # 0. Nothing may write the grade file after it is read.
    try:
        stopped = stop_graders(proc)
    except Refused as exc:
        print(f"::error::[withheld] {exc}; {REFUSED_TAIL}")
        return 1
    if stopped:
        print(f"::warning::[withheld] {stopped} grader process(es) outlived the grading step; stopped before redacting")
    # 1. The checkpoint first. A withheld task's checkpoint holds its finished
    #    items' evidence, so it is deleted, never committed, and the next chunk
    #    is not dispatched (the task would restart at item one every chunk).
    dropped = None
    for task_id in ids:
        if progress_file and progress_file.endswith(f"__{_safe(task_id)}.json"):
            dropped = task_id
    if dropped:
        path = Path(progress_file)
        if not _progress_path_ok(progress_file) or path.is_symlink() or (path.exists() and not path.is_file()):
            print(f"::error::[withheld] the checkpoint path step 8 published is not a progress file; {REFUSED_TAIL}")
            return 1
        path.unlink(missing_ok=True)
    _output(checkpoint_dropped="true" if dropped else "false")
    rc = _redact_grade_file(grade_file, ids)
    if dropped:
        _dropped_note(dropped, environ, redacted=rc == 0)
    return rc


def _redact_grade_file(grade_file: str, ids) -> int:
    if not grade_file:
        print("[withheld] step 8 published no grade file; nothing to redact")
        _output(redacted="0")
        return 0
    path = Path(grade_file)
    if not path.exists() and not path.is_symlink():
        # step 8 names its grade file before grading starts (step8_grade.py:2702),
        # so a run that stopped before its first save names a file that is not there.
        print("[withheld] step 8 saved no grade file; nothing to redact")
        _output(redacted="0")
        return 0
    if path.is_symlink() or not path.is_file():
        print(f"::error::[withheld] the grade file step 8 named is not a regular file; {REFUSED_TAIL}")
        return 1
    try:
        raw = path.read_bytes()
        payload = json.loads(raw)
        before = json.loads(raw)
        count = redact_payload(payload, ids)
        check(before, payload, ids)
        _validate(payload)
    except Exception as exc:  # noqa: BLE001 - the type name only; the text can quote the task
        print(f"::error::[withheld] redaction refused ({type(exc).__name__}); {REFUSED_TAIL}")
        return 1
    text = json.dumps(payload, indent=2, ensure_ascii=False)  # step8_grade._save_json's format
    if text.encode("utf-8") != raw:
        _write_atomic(path, text)
    _output(redacted=str(count))
    print(f"[withheld] {count} withheld task row(s) redacted ({', '.join(ids)}); the grade validates")
    return 0


# --- resolve ----------------------------------------------------------------------------------------
def _published_problems(repo: Path, experiment_ids, ids) -> list[str]:
    """Grade files and checkpoints already in the tree that publish a withheld task."""
    grades = repo / "data" / "grades"
    problems: list[str] = []
    if not grades.is_dir():
        return problems
    for path in sorted(grades.rglob("*.json")):
        rel = path.relative_to(repo).as_posix()
        if "_progress" in path.parts:
            if is_withheld_checkpoint(path.name, experiment_ids):
                problems.append(f"{rel} is a withheld task's checkpoint")
            continue
        try:
            payload = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue  # not this check's business; verify-published owns unreadable files
        if not isinstance(payload, dict) or not withheld_for_payload(payload):
            continue
        bad = row_problems(payload, withheld_for_payload(payload))
        if bad:
            problems.append(f"{rel} carries withheld task(s) {', '.join(bad)} unredacted")
    return problems


def resolve(environ=os.environ, repo: Path = REPO_ROOT, batch_root: Path = BATCH_RUNNER_ROOT) -> int:
    experiment = environ.get("GRADE_EXPERIMENT_YAML", "")
    try:
        names, ids = withheld_for_dispatch(experiment, environ.get("GRADE_CONFIG", ""), batch_root)
    except Exception as exc:  # noqa: BLE001
        print(f"::error::[withheld] cannot read the experiment or grading config ({type(exc).__name__}); "
              "the download would fail on the same file")
        return 1
    if not ids:
        _output(active="false", task_ids="")
        print(f"[withheld] {experiment}: no task is withheld")
        return 0
    problems = []
    if environ.get("GRADE_SHARD_COUNT", "1") != "1":
        problems.append("shard_count must be 1")
    if environ.get("GRADE_TASKS_LIMIT", "0") != "0":
        problems.append("tasks_limit must be 0")
    if environ.get("GRADE_TASKS", ""):
        problems.append("tasks must be empty")
    if environ.get("GRADE_RUN_ORDINAL", "1") not in RUN_ORDINALS:
        problems.append("run_ordinal must be 1 or 2")
    if environ.get("GRADE_DRY_RUN", "false") != "false":
        problems.append("dry_run must be false")
    if problems:
        print("::error::[withheld] refused: " + "; ".join(problems))
        return 2
    experiment_ids = sorted(set(registry_experiment_ids()) | {experiment})
    published = _published_problems(repo, experiment_ids, ids)
    if published:
        for line in published:
            print(f"::error::[withheld] refused: {line}")
        return 1
    _output(active="true", task_ids=",".join(ids))
    print(f"[withheld] {experiment}: task(s) {', '.join(ids)} are withheld from everything this run "
          "publishes (owner decision 2026-12-09)")
    return 0


# --- log filter -------------------------------------------------------------------------------------
_UUID = r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
_NOTE = rf"(?:between tasks|inside {_UUID})"
_GRADE_PATH = r"(?:\.\./)?data/grades/[A-Za-z0-9_./-]+\.json"
_LEDGER = r"[A-Za-z0-9_.-]+\.cost_ledger\.jsonl"
_TYPE = r"[A-Za-z_][A-Za-z0-9_]*"
PUBLIC_LINES = {
    "step8": tuple(re.compile(p) for p in (
        r"\[\d+/\d+\] [0-9a-f]{8} -> -?\d+\.\d% \(-?\d+\.\d/-?\d+(?:\.\d+)?\)",            # step8_grade.py:3524-3527
        rf"Completed grading: tasks=\d+, avg_pct=(?:unscored|-?\d+\.\d\d), out={_GRADE_PATH}",  # :3572-3575
        rf"\[time-guard\] {_NOTE}: elapsed \d+\.\dmin > budget \d+min; graded=\d+/\d+ remaining=\d+\. "
        r"Saving partial and requesting resume\.",                                           # :3394-3399
        rf"\[time-guard\] {_NOTE}; no new task completed in this chunk; refusing to request another paid resume",
        rf"\[time-guard\] {_NOTE}; no task finished, but \d+ more rubric items are on disk than this chunk started with",
        rf"\[time-guard\] partial saved → {_GRADE_PATH}",                                   # :3402
        rf"\[time-guard\] grading deadline reached during {_UUID} while starting item [A-Za-z0-9_.:-]{{1,80}}",
        rf"\[progress\] {_UUID}: resuming after \d+/\d+ items",                              # :3447-3450
        rf"\[progress\] {_UUID}: \d+/\d+ items kept \(\+\d+ this chunk\) → [A-Za-z0-9_.-]+__{_UUID}\.json",
        rf"\[progress\] {_UUID}: refusing to file a complete rubric as progress",
        rf"\[progress\] {_UUID}: could not save progress \([A-Za-z_][A-Za-z0-9_]*\); the task will be graded whole next chunk",
        rf"WARNING: {_UUID} reported incomplete token usage; its grades stand, but this run's cost total "
        r"is no longer complete\.",                                                           # :3516-3520
        r"!! PARTIAL SAVE FAILED at idx=\d+ task=[0-9a-f]{8} !!",                            # :3555-3557
        r"runner_stop_checkpoint_failed",                                                     # :3463
        r"ERROR: budget-stop checkpoint failed: [A-Za-z_][A-Za-z0-9_]*",                     # :3473
        r"ERROR: --source hf is not implemented in Phase A\. Use scripts/download_inference_from_hf\.py first\.",
        r"SHARD \d+/\d+: grading \d+ of \d+ tasks",                                      # :2750
        rf"SKIP - exists: {_GRADE_PATH}\. Use --force to overwrite or --resume to continue\.",  # :2814
        rf"\[resume\] loaded \d+ previously graded tasks from {_GRADE_PATH}",              # :2883
        rf"\[cost\] recovered \d+ records from {_LEDGER}",                                 # :2929, :2935
        rf"\[cost\] ledger recovery from {_LEDGER} failed \({_TYPE}\); this chunk's receipts will cover this chunk only",
        rf"\[cost\] (?:final )?ledger export failed \({_TYPE}\)",                            # :2982, :3030
        rf"\[cost\] ledger → {_LEDGER} sha256=[0-9a-f]{{64}}",                               # :3040
        rf"\[cost\] could not publish the ledger pointer \({_TYPE}\)",                     # :3050
        r"\[progress\] no pointer means no commit; this chunk does not count as having moved",  # :3160
    )),
    "download": tuple(re.compile(p) for p in (
        r"Resolved inference revision: [0-9a-f]{40}",                                        # downloader:950
        r"Downloaded inference from [A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+ at [0-9a-f]{40}",        # :1015
        r"(?:dataset_info|step2_inference_results\.json|inference_provenance\.json|train parquet|"
        r"deliverable_files snapshot|gold corpus parquet|gold deliverable_files snapshot): "
        r"[A-Za-z_][A-Za-z0-9_]* -- retry \d+/\d+ in \d+\.\ds",                             # :211-216
        r"Staggering shard \d+ of \d+ by \d+s before the first hub request",                 # :245-249
    )),
}
#: Lines whose head is shown and whose detail (an exception's text) is not. step8_grade.py line numbers.
PUBLIC_HEADS = {
    "step8": (
        "ERROR: experiment yaml load failed",                      # 2525
        "ERROR: inference results unavailable or invalid",         # 2561
        "ERROR: inference identity validation failed",             # 2579
        "ERROR: grader source hash failed",                        # 2585
        "ERROR: rubric loader init failed",                        # 2597
        "ERROR: invalid grading task selection",                   # 2610
        "ERROR: grade output path resolution failed",              # 2705
        "ERROR: Azure AI route validation failed",                 # 2731
        "ERROR: deliverable tree validation failed",               # 2738
        "ERROR: Track 2 renderer fingerprint failed",              # 2761
        "ERROR: grade cache identity validation failed",           # 2811
        "ERROR: --resume",                                         # 2821, 2841, 2878
        "ERROR: judge initialization failed",                      # 3178
        "ERROR: judge cleanup failed",                             # 3199
        "ERROR: cost ledger export failed",                        # 3216
        "ERROR: cost ledger cleanup failed",                       # 3224
        "ERROR: grader route verification failed",                 # 3238
        "ERROR: grader client route differs from preflight provenance",  # 3249
        "ERROR: Track 2 runtime diagnostic save failed",           # 3534
        "ERROR: Track 2 grading stopped after runtime failure",    # 3539
        "[time-guard] partial save FAILED",                        # 3405
        "ERROR:",                                                  # any other ERROR line
        "WARNING:",                                                # judge warnings name items and errors
    ),
    "download": (),
}
PUBLIC_HEAD_PATTERNS = {
    "step8": (
        re.compile(rf"\[progress\] {_UUID}:"),                    # e.g. a refused checkpoint's reason
        re.compile(rf"\[time-guard\] grading deadline reached during {_UUID}"),  # the child variant names a target
    ),
    "download": (),
}
_ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
#: A class name as Python prints it: lowercase module path, CamelCase class. A file
#: name or a snake_case target id that lands where the exception line belongs
#: (thread output interleaving a traceback) does not fit, so it is never named.
_EXCEPTION_TYPE = re.compile(r"((?:[a-z_][a-z0-9_]*\.)*_?[A-Z][A-Za-z0-9]*)(?::|$)")


def _refusal_reason(line: str) -> str | None:
    """step 8's refusal records are JSON with a fixed reason code; the rest names the runner."""
    if not line.startswith('{"'):
        return None
    try:
        record = json.loads(line)
    except ValueError:
        return None
    if isinstance(record, dict) and record.get("status") == "refused":
        reason = record.get("reason")
        if isinstance(reason, str) and IDENTIFIER.fullmatch(reason) and len(reason) <= 80:
            return reason
    return None


def filter_log(stage: str, log: Path, out=None) -> int:
    out = out or sys.stdout
    shown = withheld = total = 0
    exception_types: list[str] = []
    in_traceback = False
    try:
        text = log.read_text(encoding="utf-8", errors="replace")
    except OSError:
        text = ""
    for raw in text.splitlines():
        for line in raw.split("\r"):
            line = _ANSI.sub("", line).rstrip()
            if not line.strip():
                continue
            total += 1
            if line == "Traceback (most recent call last):":
                in_traceback = True
                withheld += 1
                continue
            if in_traceback:
                if not line[:1].isspace():
                    in_traceback = False
                    match = _EXCEPTION_TYPE.match(line)
                    if match and len(match.group(1)) <= 80 and match.group(1) not in exception_types:
                        exception_types.append(match.group(1))
                withheld += 1
                continue
            refusal = _refusal_reason(line)
            if refusal:
                print(f"[refused] reason={refusal} [detail withheld]", file=out)
                shown += 1
                continue
            if any(p.fullmatch(line) for p in PUBLIC_LINES[stage]):
                print(line, file=out)
                shown += 1
                continue
            head = next((h for h in PUBLIC_HEADS[stage] if line.startswith(h)), None)
            if head is None:
                match = next((m for p in PUBLIC_HEAD_PATTERNS[stage] if (m := p.match(line))), None)
                head = match.group(0) if match else None
            if head is not None:
                print(f"{head} [detail withheld]", file=out)
                shown += 1
                continue
            withheld += 1
    types = f"; exception types: {', '.join(exception_types)}" if exception_types else ""
    print(f"[withheld-log] {stage}: {total} lines, {shown} shown, {withheld} withheld{types}", file=out)
    return 0


# --- cli --------------------------------------------------------------------------------------------
def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n", 1)[0])
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("resolve")
    flt = sub.add_parser("filter-log")
    flt.add_argument("--stage", choices=sorted(PUBLIC_LINES), required=True)
    flt.add_argument("--log", type=Path, required=True)
    red = sub.add_parser("redact")
    red.add_argument("--task-ids", required=True)
    red.add_argument("--grade-file", default="")
    red.add_argument("--progress-file", default="")
    args = parser.parse_args(argv)
    if args.command == "resolve":
        return resolve()
    if args.command == "filter-log":
        try:
            return filter_log(args.stage, args.log)
        except Exception as exc:  # noqa: BLE001 - never echo a log line
            print(f"[withheld-log] {args.stage}: the filter stopped ({type(exc).__name__}); nothing more is shown")
            return 0
    ids = tuple(t for t in args.task_ids.split(",") if t)
    return redact(args.grade_file, args.progress_file, ids)


if __name__ == "__main__":
    sys.exit(main())
