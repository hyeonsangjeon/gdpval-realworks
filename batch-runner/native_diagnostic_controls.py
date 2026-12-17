"""Model controls of the native Foundry diagnostic beyond Sol: Astra and the tool probe.

scripts/diagnose_codex_foundry_connection.py re-exports what is here, so its
own registered hunks stay small; Sol's reservation, controls and connectivity
prompt stay in that script, byte for byte.

* the native diagnostic models (a stdlib copy of
  gpt56_native_response_capture.NATIVE_DIAGNOSTIC_MODELS, so a plan never
  imports the response capture) and the controls each one requests, read
  from sol_batch_controls.PROFILES;
* the tool probe: a prompt that writes a file, runs one shell command and
  replies, and the file check that decides whether it ran;
* Astra's one-attempt USD reservation on its own list basis
  (astra_list_20261216), sized by the shared native caps; and
* the record-only rollout audit (repo-root scripts/codex_rollout_audit.py).

None of this registers an Astra run or approves any spend: the workflow's
paid allowlist and source guard, and a reviewed main commit, are still what
a paid Astra diagnostic needs.
"""

from __future__ import annotations

import hashlib
import importlib.util
import json
import os
import re
import stat
from decimal import Decimal
from pathlib import Path
from types import MappingProxyType
from typing import Any, Mapping

ROOT = Path(__file__).resolve().parents[1]
ASTRA_DIAGNOSTIC_RESERVATION = "codex-foundry-astra-diagnostic-reservation.json"
ASTRA_DIAGNOSTIC_DEPLOYMENT = "gpt-6-astra"

TOOL_PROBE_PROMPT_ID = "tool-probe/write-run-return/1"
TOOL_PROBE_FILE = "tool_probe.txt"
TOOL_PROBE_EXPECTED_REPLY = "TOOLS-OK"
TOOL_PROBE_PROMPT = (
    f"Create a file named {TOOL_PROBE_FILE} in the current directory containing exactly "
    f"{TOOL_PROBE_EXPECTED_REPLY}. Then run the shell command `cat {TOOL_PROBE_FILE}`. "
    f"Then reply with exactly {TOOL_PROBE_EXPECTED_REPLY} and nothing else."
)
#: The tool probe's turn: a few tool round trips at effort max. The job's
#: 20-minute ceiling still bounds setup plus this.
TOOL_PROBE_TIMEOUT_SECONDS = 600
#: At most this much of tool_probe.txt is read.
TOOL_PROBE_READ_BYTES = 64

_ROLLOUT_AUDIT = ROOT / "scripts" / "codex_rollout_audit.py"
_AUDIT_KEYS = ("exit", "files", "models", "unknown_types", "findings")
#: The finding keys the workflow's leak check admits; the audit makes only
#: these, and the projection folds any other into ``other_finding``.
_FINDING_KEY = re.compile(r"[a-z0-9_.]{1,64}\Z")


#: Requested deployment -> the served model names its responses may carry;
#: gpt56_native_response_capture.NATIVE_DIAGNOSTIC_MODELS, repeated here so a
#: plan (Sol, gpt-5.4, a legacy probe) reads it without importing the response
#: capture and, through it, the dataset stack. A test holds the two equal.
NATIVE_DIAGNOSTIC_MODELS: Mapping[str, frozenset] = MappingProxyType({
    "gpt-5.6-sol": frozenset({"gpt-5.6-sol"}),
    "gpt-6-astra": frozenset({"gpt-6-astra", "gpt-6-astra-2026-09-03"}),
})


def native_diagnostic_models() -> Mapping[str, frozenset]:
    """The native diagnostic models; standard library only, never an import."""
    return NATIVE_DIAGNOSTIC_MODELS


def requested_controls(deployment: str) -> dict[str, Any]:
    """The effort and window a runnable profile requests; ``{}`` for any other name.

    An exact PROFILES key: a dated or differently cased name gets no profile
    and so no controls (and no native path).
    """
    import sol_batch_controls

    profile = sol_batch_controls.PROFILES.get(deployment.strip())
    if profile is None or not profile.runnable:
        return {}
    return {"reasoning_effort": sol_batch_controls.REASONING_EFFORT,
            "model_context_window": profile.requested_window}


def held_catalog(model: str) -> tuple[Path, str] | None:
    """The held catalog a native diagnostic of ``model`` hands Codex itself, or None (Sol)."""
    import sol_batch_controls

    if model == sol_batch_controls.ASTRA_MODEL:
        return sol_batch_controls.ASTRA_CATALOG_PATH, sol_batch_controls.ASTRA_CATALOG_SHA256
    return None


def held_catalog_description(model: str) -> dict[str, str] | None:
    import sol_batch_controls

    if model == sol_batch_controls.ASTRA_MODEL:
        return {"path": sol_batch_controls.ASTRA_CATALOG_RELATIVE,
                "sha256": sol_batch_controls.ASTRA_CATALOG_SHA256}
    return None


def _settings_fingerprint(description: Mapping[str, Any]) -> str:
    # diagnose_codex_foundry_connection.settings_fingerprint, repeated so this
    # module does not import the script; a test holds the two equal.
    canonical = json.dumps(description, sort_keys=True, separators=(",", ":"))
    return "sha256:" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _astra_diagnostic_budget(description: Mapping[str, Any]) -> dict[str, Any]:
    """Reserve one full bounded Astra attempt at the long-tier list rates x margin.

    Every input token of the per-attempt cap is reserved as uncached, above
    the short-tier bound (input plus cache write), with the output cap at the
    long output rate. Not the effective Foundry tariff, not a launch right
    and not an owner approval.
    """
    import sol_batch_controls as controls
    from gpt56_pilot_wire_receipt import NATIVE_CAPS_SHA256, _native_caps

    controls_requested = description.get("requested_controls") or {}
    if (description.get("deployment") != ASTRA_DIAGNOSTIC_DEPLOYMENT
            or description.get("retries") != {"request_max_retries": 0, "stream_max_retries": 0}
            or controls_requested.get("reasoning_effort") != controls.REASONING_EFFORT
            or controls_requested.get("model_context_window") != controls.ASTRA_PROFILE.requested_window):
        raise ValueError("astra_diagnostic_settings_unverified")
    caps = _native_caps()["per_attempt"]
    pricing = controls.load_astra_list_pricing()
    in_rate, out_rate = controls.reservation_usd_per_million(pricing, caps["input_tokens"])
    reserve = (Decimal(caps["input_tokens"]) * in_rate
               + Decimal(caps["output_tokens"]) * out_rate) / Decimal(1_000_000)
    booked = controls.booked_price_usd(
        input_tokens=caps["input_tokens"], cached_input_tokens=0, output_tokens=caps["output_tokens"],
        request_input_tokens=caps["input_tokens"], rates=pricing)
    bound = controls.ASTRA_PROFILE.solve_bases[controls.BASIS_ASTRA_LIST_20261216].attempt_reserve_usd
    if booked is None or booked != reserve:
        raise ValueError("astra_diagnostic_reserve_unverified")
    if not Decimal(0) < reserve <= bound:
        raise ValueError("usd_ceiling_exceeded")
    return {
        "record_version": "astra-native-diagnostic-reservation-v1",
        "purpose": "one_connection_diagnostic_not_a_benchmark_task",
        "currency": "USD",
        "booking_basis": controls.BASIS_ASTRA_LIST_20261216,
        "rates_source": {"path": pricing.source_relative, "sha256": pricing.source_sha256},
        "rates_usd_per_million": {"input_plus_cache_write": format(in_rate, "f"),
                                  "output": format(out_rate, "f")},
        "full_attempt_reference_reserve_usd": format(reserve, "f"),
        "attempt_reserve_bound_usd": format(bound, "f"),
        "caps_record_sha256": NATIVE_CAPS_SHA256,
        "attempt_caps": caps,
        "settings_fingerprint": _settings_fingerprint(description),
        "retries": dict(description["retries"]),
        "owner_approval": None,
        "shared_pilot_ledger_updated": False, "pilot_progression_allowed": False,
        "requires_reconciliation_before_pilot": True, "actual_billing_hard_limit_verified": False,
    }


def _astra_reservation_bytes(budget: Mapping[str, Any]) -> bytes:
    return (json.dumps(budget, sort_keys=True, separators=(",", ":")) + "\n").encode()


def _reserve_astra_diagnostic(parent: Path, description: Mapping[str, Any]) -> dict[str, Any]:
    from gpt54_codex_input_capture import _write_no_clobber

    budget = _astra_diagnostic_budget(description)
    raw = _astra_reservation_bytes(budget)
    _write_no_clobber(Path(parent) / ASTRA_DIAGNOSTIC_RESERVATION, raw)
    return {**budget, "reservation_file": {
        "path": ASTRA_DIAGNOSTIC_RESERVATION, "sha256": hashlib.sha256(raw).hexdigest(),
    }}


def verify_astra_diagnostic_reservation(parent: Path, description: Mapping[str, Any],
                                        budget: Mapping[str, Any]) -> None:
    from gpt54_v2_grading_input import _read_bytes

    try:
        expected = _astra_diagnostic_budget(description)
        raw = _astra_reservation_bytes(expected)
        bound = {**expected, "reservation_file": {
            "path": ASTRA_DIAGNOSTIC_RESERVATION, "sha256": hashlib.sha256(raw).hexdigest(),
        }}
        if budget != bound or _read_bytes(Path(parent) / ASTRA_DIAGNOSTIC_RESERVATION,
                                          sha256=bound["reservation_file"]["sha256"]) != raw:
            raise ValueError("mismatch")
    except Exception:
        raise ValueError("diagnostic_budget_unverified") from None


def read_tool_probe(cwd: Path) -> dict[str, Any]:
    """Whether the turn left tool_probe.txt holding TOOLS-OK; never its text."""
    path = Path(cwd) / TOOL_PROBE_FILE
    try:
        descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | getattr(os, "O_NONBLOCK", 0))
    except OSError:
        return {"present": False, "matched": False, "bytes": 0}
    try:
        if not stat.S_ISREG(os.fstat(descriptor).st_mode):
            return {"present": False, "matched": False, "bytes": 0}
        data = os.read(descriptor, TOOL_PROBE_READ_BYTES)
    except OSError:
        return {"present": False, "matched": False, "bytes": 0}
    finally:
        os.close(descriptor)
    return {"present": True, "matched": data.strip() == TOOL_PROBE_EXPECTED_REPLY.encode(),
            "bytes": len(data)}


def _empty_audit(exit_code: int = 2) -> dict[str, Any]:
    return {"exit": exit_code, "files": 0, "models": {"slugs": [], "unrecognised": 0},
            "unknown_types": 0, "findings": {}}


def audit_rollouts(codex_home: Path, *, model: str) -> dict[str, Any]:
    """The closed projection of the rollout audit over CODEX_HOME's sessions. Record-only."""
    try:
        spec = importlib.util.spec_from_file_location("_native_diagnostic_rollout_audit", _ROLLOUT_AUDIT)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        files = sorted(path for path in (Path(codex_home) / "sessions").glob("**/*.jsonl") if path.is_file())
        result = module.audit(files, model=model)
        projection = {
            "exit": int(result["exit"]),
            "files": int(result["files"]),
            "models": {"slugs": sorted(slug for slug in result["models"]["seen"] if slug in module.SLUGS),
                       "unrecognised": int(result["models"]["unrecognised"])},
            "unknown_types": int(sum(result["unknown_types"].values())),
            "findings": {},
        }
        for kind, count in sorted(result["findings"].items()):
            key = kind if type(kind) is str and _FINDING_KEY.fullmatch(kind) else "other_finding"
            projection["findings"][key] = projection["findings"].get(key, 0) + int(count)
        projection["findings"] = dict(sorted(projection["findings"].items()))
    except Exception:  # noqa: BLE001 - record-only: an audit failure is exit 2, never a verdict
        return _empty_audit()
    assert tuple(projection) == _AUDIT_KEYS
    return projection
