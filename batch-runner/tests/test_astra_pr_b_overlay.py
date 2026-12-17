"""PR-B's exact byte delta to five registered roles, reversible and nothing else.

``restore_pre_astra_pr_b_bytes(role, data)`` undoes exactly PR-B's hunks in
one role and requires the bytes c2475f7e held. A later change to a role is
undone first by its own overlay (``test_astra_ratelimit_key_overlay.py``:
the response capture's x-ratelimit-key fix). Tests that pin those bytes
(the Sol source registration, the diagnostic workflow pins, the grader
seals, the exp037 grade hash) apply it first, so PR-B's change is proved to be
the only one, and is not authority for anything else: one byte outside a hunk
still fails. Every other role is returned unchanged.

The hunks are ``(new, old)`` pairs, applied in order; each ``new`` must occur
exactly once.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest

from .test_astra_ratelimit_key_overlay import restore_pre_ratelimit_key_fix_bytes

ROOT = Path(__file__).resolve().parents[2]

#: The bytes each role held at c2475f7eb05a, before PR-B.
PRE_PR_B_SHA256 = {
    "batch-runner/core/codex_runner.py":
        "b5f29c5aef7fc594ed3f042085a078e9e13c3f3754f5840c1df19bae75235c34",
    "batch-runner/gpt56_pilot_wire_receipt.py":
        "47b805864031edc2671d3ac04c7763600d574ca6b9e2a0e473f1f16ac4583e06",
    "batch-runner/gpt56_native_response_capture.py":
        "40e24a58637d6ee2176129c3c10870e76a9f4a527ae4fb0d22e736ff58651637",
    "batch-runner/scripts/diagnose_codex_foundry_connection.py":
        "ad5717222091f38d38e734ac92cf7a68c20508cd2df64b3584939d28026eb2de",
    # PR-A's placement guard is still live under it; PR-A's restore then
    # reaches the registered 2b8f15df... (test_workflow_ubuntu_runner_pins.py).
    ".github/workflows/codex-foundry-connection-diagnostic.yml":
        "247f288f92f2f9ccb893d9320428d9864c251b00a7ad70bef75f3d4e7dee573a",
}


def _role(role: str) -> str:
    """Accept a repository path or the bare workflow file name the pins tests use."""
    if role in PR_B_HUNKS:
        return role
    matches = [name for name in PR_B_HUNKS if name.endswith("/" + role)]
    return matches[0] if len(matches) == 1 else role


def restore_pre_astra_pr_b_bytes(role: str, data: bytes) -> bytes:
    """Undo exactly PR-B's hunks in ``role``, requiring the pre-PR-B sha; identity for any other role."""
    role = _role(role)
    if role not in PR_B_HUNKS:
        return data
    data = restore_pre_ratelimit_key_fix_bytes(role, data)
    text = data.decode("utf-8")
    for new, old in PR_B_HUNKS[role]:
        assert text.count(new) == 1, role
        text = text.replace(new, old, 1)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == PRE_PR_B_SHA256[role], role
    return restored


PR_B_HUNKS = {
    'batch-runner/core/codex_runner.py': (
        ((
            '                    or native_response_observer.native_budget is not None\n'
            '                    or self.provider.model != native_response_observer.response_artifacts.expected_model\n'
            '                    or native_response_observer.requested["deployment"] != self.provider.model):\n'
        ),
         (
             '                    or native_response_observer.native_budget is not None\n'
             '                    or self.provider.model != "gpt-5.6-sol"\n'
             '                    or native_response_observer.requested["deployment"] != self.provider.model):\n'
         )),
    ),
    'batch-runner/gpt56_pilot_wire_receipt.py': (
        ((
            '\n'
            'def bounded_provider_observation(raw: Any, *, allowed: frozenset | None = None) -> dict:\n'
            '    """A closed projection shared by the wire receipt and persisted Step 2 row.\n'
            '\n'
            "    ``allowed`` (a native diagnostic's served-model set) replaces the Sol\n"
            '    pattern; the Step 2 row keeps the default.\n'
            '    """\n'
            '    invalid = _provider_summary("invalid_observation")\n'
        ),
         (
             '\n'
             'def bounded_provider_observation(raw: Any) -> dict:\n'
             '    """A closed projection shared by the wire receipt and persisted Step 2 row."""\n'
             '    invalid = _provider_summary("invalid_observation")\n'
         )),
        ((
            '        return invalid\n'
            '    if not (model is None or type(model) is str\n'
            '            and (_MODEL.fullmatch(model) if allowed is None else model in allowed)):\n'
            '        return invalid\n'
        ),
         (
             '        return invalid\n'
             '    if not (model is None or type(model) is str and _MODEL.fullmatch(model)):\n'
             '        return invalid\n'
         )),
        ((
            '\n'
            '_REPLAYED_REASONING_KEYS = frozenset({"type", "id", "summary", "content", "encrypted_content"})\n'
            '_REPLAYED_REASONING_PARTS = frozenset({"summary_text", "reasoning_text"})\n'
            '\n'
            '\n'
            'def _replayed_text_parts(parts, kinds):\n'
            '    return type(parts) is list and all(\n'
            '        type(part) is dict and set(part) == {"type", "text"} and part["type"] in kinds\n'
            '        and type(part["text"]) is str for part in parts)\n'
            '\n'
            '\n'
            'def _text_input(value, *, replayed=False):\n'
            '    """Visible text/definitions only. Remote/opaque multimodal context is unknown.\n'
            '\n'
            '    ``replayed`` (a native diagnostic, never the pilot or a budget) also\n'
            '    admits what Codex 0.147.0 replays after a tool turn: tool output as a\n'
            '    list of input_text parts, and reasoning items whose opaque\n'
            "    encrypted_content is bounded by the re-encoded body's bytes like\n"
            '    everything else.\n'
            '    """\n'
            '    if type(value) is str:\n'
        ),
         (
             '\n'
             'def _text_input(value):\n'
             '    """Visible text/definitions only. Remote/opaque multimodal context is unknown."""\n'
             '    if type(value) is str:\n'
         )),
        ((
            '            return False\n'
            '        kind = item.get("type")\n'
            '        if replayed and kind == "reasoning":\n'
            '            if (not set(item) <= _REPLAYED_REASONING_KEYS\n'
            '                    or any(item.get(key) is not None\n'
            '                           and not _replayed_text_parts(item[key], _REPLAYED_REASONING_PARTS)\n'
            '                           for key in ("summary", "content"))\n'
            '                    or "encrypted_content" in item and type(item["encrypted_content"]) is not str\n'
            '                    or "id" in item and type(item["id"]) is not str):\n'
            '                return False\n'
            '            continue\n'
            '        if any(item.get(key) is not None for key in\n'
        ),
         (
             '            return False\n'
             '        if any(item.get(key) is not None for key in\n'
         )),
        ((
            '            return False\n'
            '        if kind in (None, "message"):\n'
        ),
         (
             '            return False\n'
             '        kind = item.get("type")\n'
             '        if kind in (None, "message"):\n'
         )),
        ((
            '        elif kind in ("function_call_output", "custom_tool_call_output"):\n'
            '            output = item.get("output")\n'
            '            if type(output) is not str and not (replayed and _replayed_text_parts(output, {"input_text"})):\n'
            '                return False\n'
        ),
         (
             '        elif kind in ("function_call_output", "custom_tool_call_output"):\n'
             '            if type(item.get("output")) is not str:\n'
             '                return False\n'
         )),
        ((
            '\n'
            '    def __init__(self, content_type: str, encoding: str, status: int, *, allowed: frozenset | None = None):\n'
            '        self.allowed = allowed\n'
            '        self.sse = content_type.split(";", 1)[0].strip().lower() == "text/event-stream"\n'
        ),
         (
             '\n'
             '    def __init__(self, content_type: str, encoding: str, status: int):\n'
             '        self.sse = content_type.split(";", 1)[0].strip().lower() == "text/event-stream"\n'
         )),
        ((
            '                    self.reason = "response_model_not_returned"\n'
            '            elif type(model) is not str or not (_MODEL.fullmatch(model) if self.allowed is None\n'
            '                                                else model in self.allowed):\n'
            '                self.reason = "response_model_not_allowlisted"\n'
        ),
         (
             '                    self.reason = "response_model_not_returned"\n'
             '            elif type(model) is not str or not _MODEL.fullmatch(model):\n'
             '                self.reason = "response_model_not_allowlisted"\n'
         )),
        ((
            '        self.artifacts = artifacts\n'
            '        # The pilot and its budget only ever request Sol; a native diagnostic\n'
            "        # requests its artifacts' model and admits that model's served names.\n"
            '        self.request_model = "gpt-5.6-sol" if artifacts is None else artifacts.expected_model\n'
            '        self.served_models = (None if self.request_model == "gpt-5.6-sol"\n'
            '                              else response_capture.NATIVE_DIAGNOSTIC_MODELS[self.request_model])\n'
            '        self.limits = _native_caps()\n'
        ),
         (
             '        self.artifacts = artifacts\n'
             '        self.limits = _native_caps()\n'
         )),
        ((
            '            _require(type(budget) is _NativeRequestBudget and budget.limits == self.limits\n'
            '                     and self.request_model == "gpt-5.6-sol"\n'
            '                     and task_id in budget.counts and self.budget is None\n'
        ),
         (
             '            _require(type(budget) is _NativeRequestBudget and budget.limits == self.limits\n'
             '                     and task_id in budget.counts and self.budget is None\n'
         )),
        ((
            '                                  parse_constant=_finite_json)\n'
            '            replayed = self.budget is None and self.artifacts is not None\n'
            '            if (type(document) is not dict or not _text_input(document.get("input"), replayed=replayed)\n'
            '                    or any(document.get(key) is not None for key in\n'
        ),
         (
             '                                  parse_constant=_finite_json)\n'
             '            if (type(document) is not dict or not _text_input(document.get("input"))\n'
             '                    or any(document.get(key) is not None for key in\n'
         )),
        ((
            '            raise _TokenPrecheckRefused(NATIVE_OUTPUT_PRECHECK_EXCEEDED)\n'
            '        if (self.budget is not None or self.artifacts is not None) and document.get("model") != self.request_model:\n'
            '            raise _TokenPrecheckRefused(NATIVE_TOKEN_REQUEST_UNVERIFIED)\n'
        ),
         (
             '            raise _TokenPrecheckRefused(NATIVE_OUTPUT_PRECHECK_EXCEEDED)\n'
             '        if (self.budget is not None or self.artifacts is not None) and document.get("model") != "gpt-5.6-sol":\n'
             '            raise _TokenPrecheckRefused(NATIVE_TOKEN_REQUEST_UNVERIFIED)\n'
         )),
        ((
            '            parser = _ResponseModel(response.getheader("Content-Type", ""),\n'
            '                                    response.getheader("Content-Encoding", ""), response.status,\n'
            '                                    allowed=self.served_models)\n'
            '\n'
        ),
         (
             '            parser = _ResponseModel(response.getheader("Content-Type", ""),\n'
             '                                    response.getheader("Content-Encoding", ""), response.status)\n'
             '\n'
         )),
        ((
            '                result["response_evidence"] = self.artifacts.report()\n'
            '            return bounded_provider_observation(result, allowed=self.served_models)\n'
            '\n'
        ),
         (
             '                result["response_evidence"] = self.artifacts.report()\n'
             '            return bounded_provider_observation(result)\n'
             '\n'
         )),
        ((
            '\n'
            'def _long_context_catalog(overrides, *, model="gpt-5.6-sol", held=None) -> tuple[str, ...]:\n'
            '    """Hand Codex the held 1M Sol catalog when the run asks above its bundled maximum.\n'
        ),
         (
             '\n'
             'def _long_context_catalog(overrides) -> tuple[str, ...]:\n'
             '    """Hand Codex the held 1M Sol catalog when the run asks above its bundled maximum.\n'
         )),
        ((
            '    It is a client setting, not proof of what the provider serves.\n'
            '\n'
            '    Any other model (a native diagnostic) brings its own ``held`` catalog as\n'
            '    ``(path, sha256)``. The pinned runtime bundles no entry for it, so the\n'
            '    catalog is handed over at every window.\n'
            '    """\n'
        ),
         (
             '    It is a client setting, not proof of what the provider serves.\n'
             '    """\n'
         )),
        ((
            '    _require(len(windows) <= 1 and not any(item.startswith("model_catalog_json=") for item in overrides))\n'
            '    if model != "gpt-5.6-sol":\n'
            '        _require(type(held) is tuple and len(held) == 2 and isinstance(held[0], Path) and type(held[1]) is str)\n'
            '        try:\n'
            '            _read_bytes(held[0], sha256=held[1])\n'
            '        except Exception:\n'
            '            raise PilotWireReceiptRefused() from None\n'
            '        return ("model_catalog_json=" + _toml_literal(str(held[0])),)\n'
            '    _require(held is None)\n'
            '    if not windows:\n'
        ),
         (
             '    _require(len(windows) <= 1 and not any(item.startswith("model_catalog_json=") for item in overrides))\n'
             '    if not windows:\n'
         )),
        ((
            '        self.response_artifacts = None\n'
            '        # A native diagnostic of a model other than Sol sets (path, sha256).\n'
            '        self.held_catalog = None\n'
            '        self.provider_runtime = None\n'
        ),
         (
             '        self.response_artifacts = None\n'
             '        self.provider_runtime = None\n'
         )),
        ((
            '            _require([item for item in overrides if item.startswith(key)] == [expected])\n'
            '            catalog = _long_context_catalog(overrides, model=self.requested["model"], held=self.held_catalog)\n'
            '            try:\n'
        ),
         (
             '            _require([item for item in overrides if item.startswith(key)] == [expected])\n'
             '            catalog = _long_context_catalog(overrides)\n'
             '            try:\n'
         )),
    ),
    'batch-runner/gpt56_native_response_capture.py': (
        ((
            '_ATOM = re.compile(r"[A-Za-z0-9._:-]{1,128}\\Z")\n'
            '# Requested deployment -> the served model names its responses may carry. The\n'
            "# dated Astra form is K1's model_version (astra_list_rates_20261216.json).\n"
            'NATIVE_DIAGNOSTIC_MODELS = {\n'
            '    "gpt-5.6-sol": frozenset({"gpt-5.6-sol"}),\n'
            '    "gpt-6-astra": frozenset({"gpt-6-astra", "gpt-6-astra-2026-09-03"}),\n'
            '}\n'
            '\n'
        ),
         (
             '_ATOM = re.compile(r"[A-Za-z0-9._:-]{1,128}\\Z")\n'
             '\n'
         )),
        ((
            '        if (not re.fullmatch(r"[a-z0-9-]{1,96}", directory)\n'
            '                or type(expected_model) is not str or expected_model not in NATIVE_DIAGNOSTIC_MODELS\n'
            '                or required_effort != "max"\n'
            '                or type(required_context) is not int or required_context != 1_000_000):\n'
        ),
         (
             '        if (not re.fullmatch(r"[a-z0-9-]{1,96}", directory)\n'
             '                or expected_model != "gpt-5.6-sol" or required_effort != "max"\n'
             '                or type(required_context) is not int or required_context != 1_000_000):\n'
         )),
        ((
            '        self.expected_model, self.required_effort, self.required_context = expected_model, required_effort, required_context\n'
            '        self.served_models = NATIVE_DIAGNOSTIC_MODELS[expected_model]\n'
            '        self.lock = threading.RLock()\n'
        ),
         (
             '        self.expected_model, self.required_effort, self.required_context = expected_model, required_effort, required_context\n'
             '        self.lock = threading.RLock()\n'
         )),
        ((
            '        for key, expected, missing, mismatch in (\n'
            '            ("served_model", self.served_models, "served_model_unverified", "served_model_mismatch"),\n'
            '            ("reasoning_effort", self.required_effort, "reasoning_effort_unverified", "reasoning_effort_mismatch"),\n'
        ),
         (
             '        for key, expected, missing, mismatch in (\n'
             '            ("served_model", self.expected_model, "served_model_unverified", "served_model_mismatch"),\n'
             '            ("reasoning_effort", self.required_effort, "reasoning_effort_unverified", "reasoning_effort_mismatch"),\n'
         )),
        ((
            '                return missing\n'
            '            if (fields[key] not in expected) if key == "served_model" else (fields[key] != expected):\n'
            '                return mismatch\n'
        ),
         (
             '                return missing\n'
             '            if fields[key] != expected:\n'
             '                return mismatch\n'
         )),
    ),
    'batch-runner/scripts/diagnose_codex_foundry_connection.py': (
        ((
            'from core import runner_environment\n'
            "# Astra's reservation and the tool probe live in a helper; Sol's are below.\n"
            'from native_diagnostic_controls import (  # noqa: E402,F401\n'
            '    ASTRA_DIAGNOSTIC_RESERVATION,\n'
            '    TOOL_PROBE_EXPECTED_REPLY,\n'
            '    TOOL_PROBE_PROMPT,\n'
            '    TOOL_PROBE_PROMPT_ID,\n'
            '    TOOL_PROBE_TIMEOUT_SECONDS,\n'
            '    _astra_diagnostic_budget,\n'
            '    _reserve_astra_diagnostic,\n'
            '    verify_astra_diagnostic_reservation,\n'
            ')\n'
            'import native_diagnostic_controls  # noqa: E402\n'
            '\n'
        ),
         (
             'from core import runner_environment\n'
             '\n'
         )),
        ((
            '\n'
            '#: The prompts --prompt selects. connectivity is the one-word turn above;\n'
            '#: tool-probe (native diagnostic models only) asks for a file, one shell\n'
            '#: command and a fixed reply, and the file itself decides whether it ran.\n'
            'PROMPTS: dict[str, dict[str, Any]] = {\n'
            '    "connectivity": {"id": PROMPT_ID, "text": PROMPT, "expected_reply": EXPECTED_REPLY},\n'
            '    "tool-probe": {"id": TOOL_PROBE_PROMPT_ID, "text": TOOL_PROBE_PROMPT,\n'
            '                   "expected_reply": TOOL_PROBE_EXPECTED_REPLY},\n'
            '}\n'
            '\n'
            '\n'
            'def prompt_timeout_seconds(prompt: str) -> int:\n'
            '    """The prompt\'s own default turn timeout, read when the turn is sent."""\n'
            '    return TOOL_PROBE_TIMEOUT_SECONDS if prompt == "tool-probe" else DEFAULT_TIMEOUT_SECONDS\n'
            '\n'
            '\n'
            'def connected_note(prompt: str) -> str:\n'
            '    """A connected record\'s note. A connected tool probe is one whose file matched.\n'
            '\n'
            "    probe() replaces a tool probe's connected record when tool_probe.txt did\n"
            '    not hold the expected reply, so this text is only ever kept beside a\n'
            '    matched file check.\n'
            '    """\n'
            '    if prompt == "tool-probe":\n'
            '        return ("the model leg answered under these settings and the tool leg "\n'
            '                "ran: tool_probe.txt held the expected reply (observed.tool_probe)")\n'
            '    return "the model leg answered under these settings; the tool leg was not exercised"\n'
            '\n'
            '\n'
        ),
         (
             '\n'
             '\n'
         )),
        ((
            '            retries = dict(configured)\n'
            '    if description is not None and description.get("prompt", "connectivity") == "tool-probe":\n'
            '        return _tool_probe_plan(retries)\n'
            '    plan = {\n'
        ),
         (
             '            retries = dict(configured)\n'
             '    plan = {\n'
         )),
        ((
            '\n'
            'def _tool_probe_plan(retries: dict[str, Any] | None) -> dict[str, Any]:\n'
            '    selected = PROMPTS["tool-probe"]\n'
            '    return {\n'
            '        "prompt_id": selected["id"],\n'
            '        "prompt_sha256": hashlib.sha256(selected["text"].encode("utf-8")).hexdigest(),\n'
            '        "prompt_characters": len(selected["text"]),\n'
            '        "expected_reply": selected["expected_reply"],\n'
            '        "turns_sent": TURNS_SENT,\n'
            '        "retries_configured": retries,\n'
            '        "retries_not_removed_by_pinning": {\n'
            '            "on_authentication_failure_requests": AUTH_RETRY_REQUESTS_NOT_REMOVED_BY_PINNING,\n'
            '            "reason": (\n'
            '                "the runtime re-runs the provider auth command once after an "\n'
            '                "authentication failure and retries with the fresh token; "\n'
            '                "neither retry counter binds it"\n'
            '            ),\n'
            '        },\n'
            '        "tools_requested": True,\n'
            '        "tool_definitions_sent": None,\n'
            '        "tools_note": (\n'
            '            "The prompt asks the agent to write tool_probe.txt, run one shell "\n'
            '            "command and reply. Whether a tool ran is decided after the turn by "\n'
            '            "reading that file in the turn\'s working directory "\n'
            '            "(observed.tool_probe), not by the item types; the Codex rollout "\n'
            '            "audit (observed.rollout_audit) is record-only. web_search stays "\n'
            '            "disabled and the HTTP token precheck still bounds every request."\n'
            '        ),\n'
            '    }\n'
            '\n'
            '\n'
            '# ── The settings, described without naming the resource ─────────────────────\n'
        ),
         (
             '\n'
             '# ── The settings, described without naming the resource ─────────────────────\n'
         )),
        ((
            '\n'
            'def describe_settings(settings: CodexProviderSettings, *, prompt: str = "connectivity") -> dict[str, Any]:\n'
            '    """Everything that decides the answer, minus everything that identifies it.\n'
        ),
         (
             '\n'
             'def describe_settings(settings: CodexProviderSettings) -> dict[str, Any]:\n'
             '    """Everything that decides the answer, minus everything that identifies it.\n'
         )),
        ((
            '        }\n'
            '    if prompt not in PROMPTS:\n'
            '        raise ValueError(f"unknown prompt {prompt!r}")\n'
            '    if prompt == "tool-probe":\n'
            '        if settings.model not in native_diagnostic_controls.native_diagnostic_models():\n'
            '            raise ValueError("the tool probe runs only on a native diagnostic model")\n'
            '        description["prompt"] = prompt\n'
            '    if settings.model in native_diagnostic_controls.native_diagnostic_models():\n'
            '        description.setdefault("requested_controls", {})["web_search"] = "disabled"\n'
            '    held = native_diagnostic_controls.held_catalog_description(settings.model)\n'
            '    if held is not None:\n'
            '        description["held_catalog"] = held\n'
            '    return description\n'
        ),
         (
             '        }\n'
             '    if settings.model == "gpt-5.6-sol":\n'
             '        description.setdefault("requested_controls", {})["web_search"] = "disabled"\n'
             '    return description\n'
         )),
        ((
            '        )\n'
            '    controls = native_diagnostic_controls.requested_controls(deployment)\n'
            '    return CodexProviderSettings(endpoint=route.direct_v1.url, model=deployment.strip(), **controls)\n'
        ),
         (
             '        )\n'
             '    controls = ({"reasoning_effort": "max", "model_context_window": 1_000_000}\n'
             '                if deployment.strip() == "gpt-5.6-sol" else {})\n'
             '    return CodexProviderSettings(endpoint=route.direct_v1.url, model=deployment.strip(), **controls)\n'
         )),
        ((
            '\n'
            'NOT_ESTABLISHED_BY_A_TOOL_PROBE: tuple[str, ...] = (\n'
            '    "long-context behaviour: the probe\'s requests are a few tens of thousands "\n'
            '    "of tokens; the 1,000,000 window is a client setting it does not exercise",\n'
            '    "sub-agent behaviour: the prompt asks for none, and the rollout audit is "\n'
            '    "record-only",\n'
            '    "the served model of each turn beyond the provider response artifacts",\n'
            '    "any benchmark claim: one probe on one deployment says nothing about "\n'
            '    "task quality, cost at scale or the batch path",\n'
            ')\n'
            '\n'
            'NOT_ESTABLISHED_BY_A_TEXT_TURN: tuple[str, ...] = (\n'
        ),
         (
             '\n'
             'NOT_ESTABLISHED_BY_A_TEXT_TURN: tuple[str, ...] = (\n'
         )),
        ((
            '        "tool_execution_observed": False,\n'
            "        # The tool probe's file check and the record-only rollout audit;\n"
            '        # None for every other turn.\n'
            '        "tool_probe": None,\n'
            '        "rollout_audit": None,\n'
            '        "error": None,\n'
        ),
         (
             '        "tool_execution_observed": False,\n'
             '        "error": None,\n'
         )),
        ((
            '        "runner_evidence": observed.get("runner_evidence") or runner_environment.receipt("diagnostic"),\n'
            '        "not_established": list(\n'
            '            NOT_ESTABLISHED_BY_A_TOOL_PROBE\n'
            '            if description is not None and description.get("prompt") == "tool-probe"\n'
            '            else NOT_ESTABLISHED_BY_A_TEXT_TURN),\n'
            '    }\n'
        ),
         (
             '        "runner_evidence": observed.get("runner_evidence") or runner_environment.receipt("diagnostic"),\n'
             '        "not_established": list(NOT_ESTABLISHED_BY_A_TEXT_TURN),\n'
             '    }\n'
         )),
        ((
            '    codex: Any, workspace: Any, handle: Any, worker: Any, state: dict[str, Any] | None,\n'
            '    *, response_observer: Any = None, before_cleanup: Callable[[], None] | None = None,\n'
            ') -> bool:\n'
        ),
         (
             '    codex: Any, workspace: Any, handle: Any, worker: Any, state: dict[str, Any] | None,\n'
             '    *, response_observer: Any = None,\n'
             ') -> bool:\n'
         )),
        ((
            '            try:\n'
            "                # Reads the turn's files after the runtime closed and before\n"
            '                # the workspace goes; record-only, inside the same grace bound.\n'
            '                if before_cleanup is not None:\n'
            '                    before_cleanup()\n'
            '            except Exception:  # noqa: BLE001\n'
            '                failures.append(True)\n'
            '            try:\n'
            '                workspace.cleanup()\n'
        ),
         (
             '            try:\n'
             '                workspace.cleanup()\n'
         )),
        ((
            '    *,\n'
            '    timeout: int | None = None,\n'
            '    redact: Callable[[Any], str | None] | None = None,\n'
            '    response_artifact_parent: Path | None = None,\n'
            '    prompt: str = "connectivity",\n'
            ') -> dict[str, Any]:\n'
        ),
         (
             '    *,\n'
             '    timeout: int = DEFAULT_TIMEOUT_SECONDS,\n'
             '    redact: Callable[[Any], str | None] | None = None,\n'
             '    response_artifact_parent: Path | None = None,\n'
             ') -> dict[str, Any]:\n'
         )),
        ((
            '\n'
            '    description = describe_settings(settings, prompt=prompt)\n'
            '    selected = PROMPTS[prompt]\n'
            '    if timeout is None:\n'
            '        timeout = prompt_timeout_seconds(prompt)\n'
            '    observed = _empty_observation()\n'
        ),
         (
             '\n'
             '    description = describe_settings(settings)\n'
             '    observed = _empty_observation()\n'
         )),
        ((
            '    response_observer = None\n'
            '    if settings.model in native_diagnostic_controls.native_diagnostic_models():\n'
            '        from gpt56_native_response_capture import NativeResponseArtifacts, empty_evidence\n'
        ),
         (
             '    response_observer = None\n'
             '    if settings.model == "gpt-5.6-sol":\n'
             '        from gpt56_native_response_capture import NativeResponseArtifacts, empty_evidence\n'
         )),
        ((
            '                raise ValueError("a persistent artifact parent is required")\n'
            '            requested = native_diagnostic_controls.requested_controls(settings.model)\n'
            '            artifacts = NativeResponseArtifacts(response_artifact_parent, "codex-foundry-connection-responses",\n'
            '                                                expected_model=settings.model)\n'
            '            response_observer = _TransportObservation({"provider_id": settings.provider_id,\n'
            '                "deployment": settings.model, "model": settings.model,\n'
            '                "reasoning_effort": requested["reasoning_effort"],\n'
            '                "context_tokens": requested["model_context_window"]})\n'
            '            response_observer.approved_base_url = settings.base_url\n'
            '            response_observer.response_artifacts = artifacts\n'
            '            response_observer.held_catalog = native_diagnostic_controls.held_catalog(settings.model)\n'
            '            observed["provider_response_evidence"] = empty_evidence()\n'
        ),
         (
             '                raise ValueError("a persistent artifact parent is required")\n'
             '            artifacts = NativeResponseArtifacts(response_artifact_parent, "codex-foundry-connection-responses")\n'
             '            response_observer = _TransportObservation({"provider_id": settings.provider_id,\n'
             '                "deployment": settings.model, "model": settings.model,\n'
             '                "reasoning_effort": "max", "context_tokens": 1_000_000})\n'
             '            response_observer.approved_base_url = settings.base_url\n'
             '            response_observer.response_artifacts = artifacts\n'
             '            observed["provider_response_evidence"] = empty_evidence()\n'
         )),
        ((
            '                           observed=observed, note="native_response_artifact_failed; nothing was sent")\n'
            '        if (settings.reasoning_effort != requested["reasoning_effort"]\n'
            '                or settings.model_context_window != requested["model_context_window"]):\n'
            '            return _record(verdict=VERDICT_SETTINGS_INCOMPLETE, description=description,\n'
        ),
         (
             '                           observed=observed, note="native_response_artifact_failed; nothing was sent")\n'
             '        if settings.reasoning_effort != "max" or settings.model_context_window != 1_000_000:\n'
             '            return _record(verdict=VERDICT_SETTINGS_INCOMPLETE, description=description,\n'
         )),
        ((
            '        try:\n'
            '            reserve = (_reserve_sol_diagnostic if settings.model == "gpt-5.6-sol"\n'
            '                       else _reserve_astra_diagnostic)\n'
            '            observed["diagnostic_budget"] = reserve(response_artifact_parent, description)\n'
            '        except Exception:\n'
        ),
         (
             '        try:\n'
             '            observed["diagnostic_budget"] = _reserve_sol_diagnostic(response_artifact_parent, description)\n'
             '        except Exception:\n'
         )),
        ((
            '        try:\n'
            '            handle = thread.turn(selected["text"])\n'
            '        except Exception as exc:  # noqa: BLE001\n'
        ),
         (
             '        try:\n'
             '            handle = thread.turn(PROMPT)\n'
             '        except Exception as exc:  # noqa: BLE001\n'
         )),
        ((
            '            observed["final_response_matched_instruction"] = (\n'
            '                text.strip().strip(".").upper() == selected["expected_reply"]\n'
            '                if text\n'
        ),
         (
             '            observed["final_response_matched_instruction"] = (\n'
             '                text.strip().strip(".").upper() == EXPECTED_REPLY\n'
             '                if text\n'
         )),
        ((
            '        )\n'
            '    def before_cleanup() -> None:\n'
            '        # Record-only reads of what the turn left behind, before the\n'
            '        # workspace is removed. Neither decides the verdict by itself.\n'
            '        if prompt == "tool-probe":\n'
            '            observed["tool_probe"] = native_diagnostic_controls.read_tool_probe(workspace.workspace)\n'
            '        if response_observer is not None and settings.model != "gpt-5.6-sol":\n'
            '            observed["rollout_audit"] = native_diagnostic_controls.audit_rollouts(\n'
            '                workspace.codex_home, model=settings.model)\n'
            '\n'
            '    record = None\n'
        ),
         (
             '        )\n'
             '    record = None\n'
         )),
        ((
            '    finally:\n'
            '        cleanup_options: dict[str, Any] = {}\n'
            '        if response_observer is not None:\n'
            '            cleanup_options["response_observer"] = response_observer\n'
            '        if prompt == "tool-probe" or (response_observer is not None and settings.model != "gpt-5.6-sol"):\n'
            '            cleanup_options["before_cleanup"] = before_cleanup\n'
            '        cleaned = _cleanup_native_session(\n'
            '            codex, workspace, handle, stream_worker, stream_state, **cleanup_options,\n'
            '        )\n'
        ),
         (
             '    finally:\n'
             '        cleaned = _cleanup_native_session(\n'
             '            codex, workspace, handle, stream_worker, stream_state,\n'
             '            **({"response_observer": response_observer} if response_observer is not None else {}),\n'
             '        )\n'
         )),
        ((
            '            raise RuntimeError("native session cleanup failed") from None\n'
            '    if record is not None:\n'
            '        for key in ("tool_probe", "rollout_audit"):\n'
            '            record["observed"][key] = observed[key]\n'
            '    if (record is not None and prompt == "tool-probe" and record["verdict"] == VERDICT_CONNECTED\n'
            '            and (observed["tool_probe"] or {}).get("matched") is not True):\n'
            '        # The model answered but the file the prompt asked for is not there:\n'
            '        # the tool leg is unproven, so the probe is not connected.\n'
            '        record = _record(verdict=VERDICT_UNCLASSIFIED_FAILURE, description=description, observed=observed,\n'
            '                         note="tool_probe_file_not_matched; the model answered but the tool leg is unproven")\n'
            '    if stream_state is not None:\n'
        ),
         (
             '            raise RuntimeError("native session cleanup failed") from None\n'
             '    if stream_state is not None:\n'
         )),
        ((
            '        type=int,\n'
            '        default=None,\n'
            '        help="wall-clock seconds for the turn; by default the prompt\'s own "\n'
            '        f"({DEFAULT_TIMEOUT_SECONDS} for connectivity, {TOOL_PROBE_TIMEOUT_SECONDS} for tool-probe).",\n'
            '    )\n'
            '    parser.add_argument(\n'
            '        "--prompt",\n'
            '        choices=tuple(PROMPTS),\n'
            '        default="connectivity",\n'
            '        help="the native turn\'s prompt: connectivity (one word, no tools) or "\n'
            '        "tool-probe (write a file, run one shell command, reply; native "\n'
            '        "diagnostic models only).",\n'
            '    )\n'
        ),
         (
             '        type=int,\n'
             '        default=DEFAULT_TIMEOUT_SECONDS,\n'
             '        help="wall-clock seconds for the turn.",\n'
             '    )\n'
         )),
        ((
            '\n'
            '    try:\n'
            '        description = describe_settings(settings, prompt=args.prompt)\n'
            '    except ValueError as exc:\n'
            '        _emit(_record(verdict=VERDICT_SETTINGS_INCOMPLETE, description=None,\n'
            '                      observed=_empty_observation(), note=redact(exc)), args.out)\n'
            '        return 2\n'
            '\n'
        ),
         (
             '\n'
             '    description = describe_settings(settings)\n'
             '\n'
         )),
        ((
            '    options = ({"response_artifact_parent": Path(args.out).absolute().parent if args.out else None}\n'
            '               if settings.model in native_diagnostic_controls.native_diagnostic_models() else {})\n'
            '    if args.prompt != "connectivity":\n'
            '        options["prompt"] = args.prompt\n'
            '    record = probe(settings, timeout=args.timeout, redact=redact, **options)\n'
        ),
         (
             '    options = ({"response_artifact_parent": Path(args.out).absolute().parent if args.out else None}\n'
             '               if settings.model == "gpt-5.6-sol" else {})\n'
             '    record = probe(settings, timeout=args.timeout, redact=redact, **options)\n'
         )),
        ((
            'It is not proof that the run place works. The connectivity prompt asks for\n'
            'one word and forbids the agent to run anything, so a success there says the\n'
            'model leg answered — and says nothing whatever about the tool leg. Those are\n'
            'separate facts and the record keeps them separate: ``tool_execution_observed``\n'
            'is ``false`` in every connectivity record, and only the tool probe\n'
            '(``--prompt tool-probe``, native diagnostic models only) may record a tool\n'
            'run, which its own file check (``observed.tool_probe``) decides.\n'
            '``not_established`` spells out what a green verdict still does not buy. The\n'
            'sandbox leg is proven somewhere else, by\n'
            '``tests/test_codex_runtime_end_to_end.py`` under ``CODEX_SANDBOX_MUST_RUN=1``,\n'
            'and neither result substitutes for the other.'
        ),
         (
             'It is not proof that the run place works. The prompt asks for one word and\n'
             'forbids the agent to run anything, so a success here says the model leg\n'
             'answered — and says nothing whatever about the tool leg. Those are separate\n'
             'facts and the record keeps them separate: ``tool_execution_observed`` is\n'
             '``false`` in every record this script writes, and ``not_established`` spells out\n'
             'what a green verdict still does not buy. The sandbox leg is proven somewhere\n'
             'else, by ``tests/test_codex_runtime_end_to_end.py`` under\n'
             '``CODEX_SANDBOX_MUST_RUN=1``, and neither result substitutes for the other.'
         )),
        ((
            '                observed=observed,\n'
            '                note=connected_note(prompt),\n'
            '            )\n'
        ),
         (
             '                observed=observed,\n'
             '                note=(\n'
             '                    "the model leg answered under these settings; the tool "\n'
             '                    "leg was not exercised"\n'
             '                ),\n'
             '            )\n'
         )),
    ),
    '.github/workflows/codex-foundry-connection-diagnostic.yml': (
        ((
            '        required: true\n'
            '        type: string\n'
            '      expected_source_sha:\n'
            '        description: Exact reviewed main commit required for a paid Sol or Astra native diagnostic\n'
            '        required: false\n'
            "        default: ''\n"
            '        type: string\n'
        ),
         (
             '        required: true\n'
             '        type: string\n'
             '      expected_source_sha:\n'
             '        description: Exact reviewed main commit required for a paid Sol native diagnostic\n'
             '        required: false\n'
             "        default: ''\n"
             '        type: string\n'
         )),
        ((
            '        required: false\n'
            '        default: false\n'
            '        type: boolean\n'
            '      prompt:\n'
            '        description: >-\n'
            '          Native turn prompt: connectivity (one word, no tools) or tool-probe\n'
            '          (write a file, run one shell command, reply TOOLS-OK).\n'
            '        required: false\n'
            '        type: choice\n'
            '        options:\n'
            '          - connectivity\n'
            '          - tool-probe\n'
            '        default: connectivity\n'
            '      placement_attempt:\n'
            "        description: 'Internal, set by placement-reroll: which placement of this same dispatch this is, 1 to 20; it rises each time the diagnostic lands outside Azure and is sent again. Leave 1.'\n"
            '        required: false\n'
        ),
         (
             '        required: false\n'
             '        default: false\n'
             '        type: boolean\n'
             '      placement_attempt:\n'
             "        description: 'Internal, set by placement-reroll: which placement of this same dispatch this is, 1 to 20; it rises each time the diagnostic lands outside Azure and is sent again. Leave 1.'\n"
             '        required: false\n'
         )),
        ((
            '            exit 1\n'
            '          fi\n'
            '\n'
            '      # A hand-kept paid allowlist: a paid request goes only to gpt-5.6-sol\n'
            "      # or gpt-6-astra, whose source guards follow (Astra's is a copy of\n"
            "      # Sol's), or to the legacy gpt-5.4. Each guard lets every other\n"
            '      # deployment through, and the script would send it with no controls and\n'
            '      # no reservation. A model profile alone (sol_batch_controls.PROFILES)\n'
            '      # does not lift this: a reviewed pull request adds a model here once\n'
            '      # its profile can run. A plan (every send flag off) sends nothing and\n'
            '      # passes.\n'
            '      - name: Refuse a paid call to a model not on the paid allowlist\n'
            '        env:\n'
            '          DEPLOYMENT: ${{ inputs.deployment }}\n'
        ),
         (
             '            exit 1\n'
             '          fi\n'
             '\n'
             '      # A hand-kept paid allowlist: a paid request goes only to gpt-5.6-sol,\n'
             '      # whose source guard follows, or to the legacy gpt-5.4. The Sol guard\n'
             '      # below lets every other deployment through, and the script would send\n'
             '      # it with no controls and no reservation. A model profile alone\n'
             '      # (sol_batch_controls.PROFILES; gpt-6-astra has one) does not lift this:\n'
             '      # a reviewed pull request adds a model here once its profile can run.\n'
             '      # A plan (every send flag off) sends nothing and passes.\n'
             '      - name: Refuse a paid call to a model not on the paid allowlist\n'
             '        env:\n'
             '          DEPLOYMENT: ${{ inputs.deployment }}\n'
         )),
        ((
            '          if [[ "$SEND_REQUEST" != true && "$SEND_VALID_REQUEST" != true && "$SEND_CLOSING_SWEEP" != true ]]; then\n'
            '            exit 0\n'
            '          fi\n'
            '          if [[ "$DEPLOYMENT" != gpt-5.6-sol && "$DEPLOYMENT" != gpt-5.4 && "$DEPLOYMENT" != gpt-6-astra ]]; then\n'
            "            echo '::error::Paid diagnostics are limited to the paid allowlist: gpt-5.6-sol, gpt-6-astra and the legacy gpt-5.4.'\n"
            '            exit 2\n'
            '          fi\n'
            '\n'
        ),
         (
             '          if [[ "$SEND_REQUEST" != true && "$SEND_VALID_REQUEST" != true && "$SEND_CLOSING_SWEEP" != true ]]; then\n'
             '            exit 0\n'
             '          fi\n'
             '          if [[ "$DEPLOYMENT" != gpt-5.6-sol && "$DEPLOYMENT" != gpt-5.4 ]]; then\n'
             "            echo '::error::Paid diagnostics are limited to the paid allowlist: gpt-5.6-sol and the legacy gpt-5.4.'\n"
             '            exit 2\n'
             '          fi\n'
             '\n'
         )),
        ((
            '          fi\n'
            '          if [[ ! "$EXPECTED_SOURCE_SHA" =~ ^[0-9a-f]{40}$ || "$GITHUB_SHA" != "$EXPECTED_SOURCE_SHA" || "$ACTUAL_WORKFLOW_SHA" != "$EXPECTED_SOURCE_SHA" ]]; then\n'
            "            echo '::error::Paid Sol source is not the explicitly reviewed main commit.'\n"
            '            exit 2\n'
            '          fi\n'
            '\n'
            '      - name: Guard paid Astra source and native-only scope\n'
            '        env:\n'
            '          DEPLOYMENT: ${{ inputs.deployment }}\n'
            '          NATIVE_ONLY: ${{ inputs.native_only }}\n'
            '          SEND_REQUEST: ${{ inputs.send_request }}\n'
            '          SEND_VALID_REQUEST: ${{ inputs.send_valid_request }}\n'
            '          SEND_CLOSING_SWEEP: ${{ inputs.send_closing_sweep }}\n'
            '          EXPECTED_SOURCE_SHA: ${{ inputs.expected_source_sha }}\n'
            '          ACTUAL_WORKFLOW_SHA: ${{ github.workflow_sha }}\n'
            '        run: |\n'
            '          set -euo pipefail\n'
            '          if [[ "$DEPLOYMENT" != gpt-6-astra ]] || {\n'
            '            [[ "$SEND_REQUEST" != true && "$SEND_VALID_REQUEST" != true && "$SEND_CLOSING_SWEEP" != true ]];\n'
            '          }; then\n'
            '            exit 0\n'
            '          fi\n'
            '          if [[ "$NATIVE_ONLY" != true || "$SEND_REQUEST" != true || "$SEND_VALID_REQUEST" != false || "$SEND_CLOSING_SWEEP" != false ]]; then\n'
            "            echo '::error::Paid Astra diagnostics require the single native-only path.'\n"
            '            exit 2\n'
            '          fi\n'
            '          if [[ ! "$EXPECTED_SOURCE_SHA" =~ ^[0-9a-f]{40}$ || "$GITHUB_SHA" != "$EXPECTED_SOURCE_SHA" || "$ACTUAL_WORKFLOW_SHA" != "$EXPECTED_SOURCE_SHA" ]]; then\n'
            "            echo '::error::Paid Astra source is not the explicitly reviewed main commit.'\n"
            '            exit 2\n'
            '          fi\n'
            '\n'
            '      # The tool probe runs only on the native path of a native diagnostic\n'
            '      # model (gpt-5.6-sol, gpt-6-astra). The script refuses any other pair\n'
            '      # too, but only at the plan step, after Azure Login: refused here, a bad\n'
            '      # pair mints no credential and checks nothing out. Plans included.\n'
            '      - name: Refuse a tool probe outside the native diagnostic path\n'
            '        env:\n'
            '          DEPLOYMENT: ${{ inputs.deployment }}\n'
            '          NATIVE_ONLY: ${{ inputs.native_only }}\n'
            '          PROMPT: ${{ inputs.prompt }}\n'
            '        run: |\n'
            '          set -euo pipefail\n'
            '          if [[ "$PROMPT" == connectivity ]]; then\n'
            '            exit 0\n'
            '          fi\n'
            '          if [[ "$PROMPT" != tool-probe ]]; then\n'
            "            echo '::error::The prompt is connectivity or tool-probe.'\n"
            '            exit 2\n'
            '          fi\n'
            '          if [[ "$DEPLOYMENT" != gpt-5.6-sol && "$DEPLOYMENT" != gpt-6-astra ]]; then\n'
            "            echo '::error::The tool probe runs only on gpt-5.6-sol or gpt-6-astra.'\n"
            '            exit 2\n'
            '          fi\n'
            '          if [[ "$NATIVE_ONLY" != true ]]; then\n'
            "            echo '::error::The tool probe runs only with native_only on.'\n"
            '            exit 2\n'
            '          fi\n'
            '\n'
        ),
         (
             '          fi\n'
             '          if [[ ! "$EXPECTED_SOURCE_SHA" =~ ^[0-9a-f]{40}$ || "$GITHUB_SHA" != "$EXPECTED_SOURCE_SHA" || "$ACTUAL_WORKFLOW_SHA" != "$EXPECTED_SOURCE_SHA" ]]; then\n'
             "            echo '::error::Paid Sol source is not the explicitly reviewed main commit.'\n"
             '            exit 2\n'
             '          fi\n'
             '\n'
         )),
        ((
            '          AZURE_AI_ROUTE_PROFILE: direct-v1\n'
            '          FOUNDRY_PROJECT_ENDPOINT: ${{ secrets.FOUNDRY_PROJECT_ENDPOINT }}\n'
            '          DEPLOYMENT: ${{ inputs.deployment }}\n'
            '          PROMPT: ${{ inputs.prompt }}\n'
            '        run: |\n'
            '          set -euo pipefail\n'
            '          python3 scripts/diagnose_codex_foundry_connection.py \\\n'
            '            --deployment "${DEPLOYMENT}" \\\n'
            '            --prompt "${PROMPT}" \\\n'
            '            --out /tmp/codex-foundry-plan.json\n'
            '\n'
            '      - name: Confirm the plan is about the resource this job is pinned to\n'
        ),
         (
             '          AZURE_AI_ROUTE_PROFILE: direct-v1\n'
             '          FOUNDRY_PROJECT_ENDPOINT: ${{ secrets.FOUNDRY_PROJECT_ENDPOINT }}\n'
             '          DEPLOYMENT: ${{ inputs.deployment }}\n'
             '        run: |\n'
             '          set -euo pipefail\n'
             '          python3 scripts/diagnose_codex_foundry_connection.py \\\n'
             '            --deployment "${DEPLOYMENT}" \\\n'
             '            --out /tmp/codex-foundry-plan.json\n'
             '\n'
             '      - name: Confirm the plan is about the resource this job is pinned to\n'
         )),
        ((
            '          AZURE_AI_ROUTE_PROFILE: direct-v1\n'
            '          FOUNDRY_PROJECT_ENDPOINT: ${{ secrets.FOUNDRY_PROJECT_ENDPOINT }}\n'
            '          DEPLOYMENT: ${{ inputs.deployment }}\n'
            '          PROMPT: ${{ inputs.prompt }}\n'
            '        run: |\n'
            '          set -euo pipefail\n'
            '          # `|| true` because a refusal is a finding, not a broken job: the\n'
        ),
         (
             '          AZURE_AI_ROUTE_PROFILE: direct-v1\n'
             '          FOUNDRY_PROJECT_ENDPOINT: ${{ secrets.FOUNDRY_PROJECT_ENDPOINT }}\n'
             '          DEPLOYMENT: ${{ inputs.deployment }}\n'
             '        run: |\n'
             '          set -euo pipefail\n'
             '          # `|| true` because a refusal is a finding, not a broken job: the\n'
         )),
        ((
            '          # it was. The verdict is read out of the file below.\n'
            '          python3 scripts/diagnose_codex_foundry_connection.py \\\n'
            '            --deployment "${DEPLOYMENT}" \\\n'
            '            --prompt "${PROMPT}" \\\n'
            '            --send-request \\\n'
            '            --out /tmp/codex-foundry-connection.json || true\n'
            '          test -s /tmp/codex-foundry-connection.json\n'
        ),
         (
             '          # it was. The verdict is read out of the file below.\n'
             '          python3 scripts/diagnose_codex_foundry_connection.py \\\n'
             '            --deployment "${DEPLOYMENT}" \\\n'
             '            --send-request \\\n'
             '            --out /tmp/codex-foundry-connection.json || true\n'
             '          test -s /tmp/codex-foundry-connection.json\n'
         )),
        ((
            '          checked = 0\n'
            '          response_artifacts_checked = False\n'
            '          diagnostic_budget_checked = False\n'
            '          astra_budget_checked = False\n'
            '          endpoint = os.environ.get("FOUNDRY_PROJECT_ENDPOINT", "").strip()\n'
            '          needles = []\n'
            '          if endpoint:\n'
        ),
         (
             '          checked = 0\n'
             '          response_artifacts_checked = False\n'
             '          diagnostic_budget_checked = False\n'
             '          endpoint = os.environ.get("FOUNDRY_PROJECT_ENDPOINT", "").strip()\n'
             '          needles = []\n'
             '          if endpoint:\n'
         )),
        ((
            '                  if record["requests_sent"] > record["requests_planned"]:\n'
            '                      leaked.append(f"{path}: sent more requests than it planned")\n'
            '              elif schema.startswith("codex_foundry_connection/"):\n'
            '                  # Only the tool probe asks for a tool, so only its record may\n'
            '                  # say one ran.\n'
            '                  tool_probe = (record.get("request") or {}).get("prompt_id") == "tool-probe/write-run-return/1"\n'
            '                  if record["observed"]["tool_execution_observed"] is not False and not (\n'
            '                          tool_probe and record["observed"]["tool_execution_observed"] is True):\n'
            '                      leaked.append(f"{path}: claims tool execution outside the tool probe, "\n'
            '                                    "the only prompt that can observe it")\n'
            '                  audit = record["observed"].get("rollout_audit")\n'
            '                  if audit is not None and not (\n'
            '                          type(audit) is dict\n'
            '                          and set(audit) == {"exit", "files", "models", "unknown_types", "findings"}\n'
            '                          and type(audit["exit"]) is int and type(audit["files"]) is int\n'
            '                          and type(audit["unknown_types"]) is int\n'
            '                          and type(audit["models"]) is dict\n'
            '                          and set(audit["models"]) == {"slugs", "unrecognised"}\n'
            '                          and type(audit["models"]["slugs"]) is list\n'
            '                          and all(slug in ("gpt-6-astra", "gpt-5.6-sol", "gpt-5.5", "gpt-5.4", "gpt-5.4-mini",\n'
            '                                           "codex-auto-review") for slug in audit["models"]["slugs"])\n'
            '                          and type(audit["models"]["unrecognised"]) is int\n'
            '                          and type(audit["findings"]) is dict\n'
            '                          and all(type(key) is str and re.fullmatch(r"[a-z0-9_.]{1,64}", key)\n'
            '                                  and type(value) is int for key, value in audit["findings"].items())):\n'
            '                      leaked.append(f"{path}: rollout_audit is not the closed projection")\n'
            '                  evidence = record["observed"].get("provider_response_evidence")\n'
            '                  if evidence is not None:\n'
            '                      # No raw response is published without the receipt-bound\n'
        ),
         (
             '                  if record["requests_sent"] > record["requests_planned"]:\n'
             '                      leaked.append(f"{path}: sent more requests than it planned")\n'
             '              elif schema.startswith("codex_foundry_connection/"):\n'
             '                  if record["observed"]["tool_execution_observed"] is not False:\n'
             '                      leaked.append(f"{path}: claims tool execution, which this probe cannot observe")\n'
             '                  evidence = record["observed"].get("provider_response_evidence")\n'
             '                  if evidence is not None:\n'
             '                      # No raw response is published without the receipt-bound\n'
         )),
        ((
            '                      except Exception:\n'
            '                          leaked.append(f"{path}: response artifacts failed verification")\n'
            '                  budget = record["observed"].get("diagnostic_budget")\n'
            '                  if budget is not None and (record.get("settings") or {}).get("deployment") == "gpt-6-astra":\n'
            '                      sys.path.insert(0, str(Path(scope_source).resolve().parents[1]))\n'
            '                      from scripts.diagnose_codex_foundry_connection import verify_astra_diagnostic_reservation\n'
            '                      try:\n'
            '                          verify_astra_diagnostic_reservation(Path(path).parent, record["settings"], budget)\n'
            '                          astra_budget_checked = True\n'
            '                      except Exception:\n'
            '                          leaked.append(f"{path}: diagnostic reservation failed verification")\n'
            '                  elif budget is not None:\n'
            '                      sys.path.insert(0, str(Path(scope_source).resolve().parents[1]))\n'
            '                      from scripts.diagnose_codex_foundry_connection import verify_sol_diagnostic_reservation\n'
            '                      try:\n'
        ),
         (
             '                      except Exception:\n'
             '                          leaked.append(f"{path}: response artifacts failed verification")\n'
             '                  budget = record["observed"].get("diagnostic_budget")\n'
             '                  if budget is not None:\n'
             '                      sys.path.insert(0, str(Path(scope_source).resolve().parents[1]))\n'
             '                      from scripts.diagnose_codex_foundry_connection import verify_sol_diagnostic_reservation\n'
             '                      try:\n'
         )),
        ((
            '              leaked.append("response artifact directory has no verified connection receipt")\n'
            '          if os.path.lexists(Path(path).parent / "codex-foundry-sol-diagnostic-reservation.json") and not diagnostic_budget_checked:\n'
            '              leaked.append("diagnostic reservation has no verified connection receipt")\n'
            '          if os.path.lexists(Path(path).parent / "codex-foundry-astra-diagnostic-reservation.json") and not astra_budget_checked:\n'
            '              leaked.append("Astra diagnostic reservation has no verified connection receipt")\n'
            '          if leaked:\n'
            '              print("FATAL:")\n'
            '              for item in sorted(set(leaked)):\n'
        ),
         (
             '              leaked.append("response artifact directory has no verified connection receipt")\n'
             '          if os.path.lexists(Path(path).parent / "codex-foundry-sol-diagnostic-reservation.json") and not diagnostic_budget_checked:\n'
             '              leaked.append("diagnostic reservation has no verified connection receipt")\n'
             '          if leaked:\n'
             '              print("FATAL:")\n'
             '              for item in sorted(set(leaked)):\n'
         )),
        ((
            '            /tmp/codex-foundry-closing-sweep.json\n'
            '            /tmp/codex-foundry-connection.json\n'
            '            /tmp/codex-foundry-sol-diagnostic-reservation.json\n'
            '            /tmp/codex-foundry-astra-diagnostic-reservation.json\n'
            '            /tmp/codex-foundry-connection-responses/*.json\n'
            '          if-no-files-found: warn\n'
            '          retention-days: 90\n'
        ),
         (
             '            /tmp/codex-foundry-closing-sweep.json\n'
             '            /tmp/codex-foundry-connection.json\n'
             '            /tmp/codex-foundry-sol-diagnostic-reservation.json\n'
             '            /tmp/codex-foundry-connection-responses/*.json\n'
             '          if-no-files-found: warn\n'
             '          retention-days: 90\n'
         )),
        ((
            '        env:\n'
            '          SEND_REQUEST: ${{ inputs.send_request }}\n'
            '          LEAK_CHECK: ${{ steps.leak_check.conclusion }}\n'
            '          PROMPT: ${{ inputs.prompt }}\n'
            '        run: |\n'
            '          set -euo pipefail\n'
            "          python3 - <<'PY'\n"
        ),
         (
             '        env:\n'
             '          SEND_REQUEST: ${{ inputs.send_request }}\n'
             '          LEAK_CHECK: ${{ steps.leak_check.conclusion }}\n'
             '        run: |\n'
             '          set -euo pipefail\n'
             "          python3 - <<'PY'\n"
         )),
        ((
            '          from pathlib import Path\n'
            '\n'
            '          sending = os.environ["SEND_REQUEST"] == "true"\n'
            '          prompt = "tool-probe" if os.environ.get("PROMPT") == "tool-probe" else "connectivity"\n'
            '          lines = [\n'
            '              "### Native-only connection diagnostic", "",\n'
            '              f"Prompt: {prompt}.",\n'
            '              "Legacy listing, bearer discrimination, transmission/header probes, "\n'
            '              "plain-urllib requests and closing sweep: intentionally skipped.",\n'
            '              f"Native send requested: {str(sending).lower()}.",\n'
            '              f"Script/runner timeout argument: {600 if prompt == \'tool-probe\' else 120} seconds "\n'
            '              "(the prompt\'s default); job ceiling: 20 minutes.",\n'
            '              "The diagnostic keeps its own settings, without benchmark effort/context overrides.",\n'
            '          ]\n'
            '          record = {}\n'
        ),
         (
             '          from pathlib import Path\n'
             '\n'
             '          sending = os.environ["SEND_REQUEST"] == "true"\n'
             '          lines = [\n'
             '              "### Native-only connection diagnostic", "",\n'
             '              "Legacy listing, bearer discrimination, transmission/header probes, "\n'
             '              "plain-urllib requests and closing sweep: intentionally skipped.",\n'
             '              f"Native send requested: {str(sending).lower()}.",\n'
             '              "Script/runner timeout argument: 120 seconds (default); job ceiling: 20 minutes.",\n'
             '              "The diagnostic keeps its own settings, without benchmark effort/context overrides.",\n'
             '          ]\n'
             '          record = {}\n'
         )),
        ((
            '          for key in ("thread_started", "turn_sent", "final_response_present",\n'
            '                      "final_response_matched_instruction", "tool_execution_observed"):\n'
            '              lines.append(f"{key}: {boolean(observed.get(key))}.")\n'
            '          probe = mapping(observed.get("tool_probe"))\n'
            '          lines.append(f"tool_probe.matched: {boolean(probe.get(\'matched\'))}.")\n'
            '          status = observed.get("turn_status")\n'
            '          lines.append("turn_status: " + (status if status in\n'
            '                       ("completed", "failed", "interrupted", "inProgress") else "unknown") + ".")\n'
        ),
         (
             '          for key in ("thread_started", "turn_sent", "final_response_present",\n'
             '                      "final_response_matched_instruction", "tool_execution_observed"):\n'
             '              lines.append(f"{key}: {boolean(observed.get(key))}.")\n'
             '          status = observed.get("turn_status")\n'
             '          lines.append("turn_status: " + (status if status in\n'
             '                       ("completed", "failed", "interrupted", "inProgress") else "unknown") + ".")\n'
         )),
        ((
            '          SEND_REQUEST_INPUT: ${{ inputs.send_request }}\n'
            '          SEND_VALID_REQUEST_INPUT: ${{ inputs.send_valid_request }}\n'
            '          SEND_CLOSING_SWEEP_INPUT: ${{ inputs.send_closing_sweep }}\n'
            '          PROMPT_INPUT: ${{ inputs.prompt }}\n'
            '          PLACEMENT_ATTEMPT_INPUT: ${{ inputs.placement_attempt }}\n'
            "          MAX_PLACEMENTS: '20'\n"
            '        run: |\n'
        ),
         (
             '          SEND_REQUEST_INPUT: ${{ inputs.send_request }}\n'
             '          SEND_VALID_REQUEST_INPUT: ${{ inputs.send_valid_request }}\n'
             '          SEND_CLOSING_SWEEP_INPUT: ${{ inputs.send_closing_sweep }}\n'
             '          PLACEMENT_ATTEMPT_INPUT: ${{ inputs.placement_attempt }}\n'
             "          MAX_PLACEMENTS: '20'\n"
             '        run: |\n'
         )),
        ((
            '            -f send_request="$SEND_REQUEST_INPUT" \\\n'
            '            -f send_valid_request="$SEND_VALID_REQUEST_INPUT" \\\n'
            '            -f send_closing_sweep="$SEND_CLOSING_SWEEP_INPUT" \\\n'
            '            -f prompt="$PROMPT_INPUT" \\\n'
            '            -f placement_attempt="$NEXT_ATTEMPT"\n'
            '          {\n'
            '            echo "### Sent again: runner was outside Azure"\n'
        ),
         (
             '            -f send_request="$SEND_REQUEST_INPUT" \\\n'
             '            -f send_valid_request="$SEND_VALID_REQUEST_INPUT" \\\n'
             '            -f send_closing_sweep="$SEND_CLOSING_SWEEP_INPUT" \\\n'
             '            -f placement_attempt="$NEXT_ATTEMPT"\n'
             '          {\n'
             '            echo "### Sent again: runner was outside Azure"\n'
         )),
        ((
            '#   * It does not prove the run place works. The connectivity prompt forbids\n'
            '#     commands, files and tools on purpose, so a green verdict cannot be\n'
            '#     misread as the agent having done anything: `tool_execution_observed` is\n'
            '#     false in every connectivity record, including the connected ones. Only\n'
            '#     the tool probe (prompt: tool-probe, native diagnostic models only) may\n'
            '#     record a tool run, and its file check (observed.tool_probe) decides it.\n'
        ),
         (
             '#   * It does not prove the run place works. The prompt forbids commands, files\n'
             '#     and tools on purpose, so a green verdict cannot be misread as the agent\n'
             '#     having done anything. `tool_execution_observed` is false in every record\n'
             '#     this produces, including the connected ones.\n'
         )),
        ((
            '                  from scripts.diagnose_codex_foundry_connection import (\n'
            '                      RESPONSE_CAPTURE_SCHEMA, SCHEMA, VERDICTS)\n'
            '\n'
            '                  # A Sol or Astra send writes /4 (provider response evidence);\n'
            '                  # a plan and every other send write /3.\n'
            '                  if (isinstance(candidate, dict)\n'
            '                          and candidate.get("schema") in (SCHEMA, RESPONSE_CAPTURE_SCHEMA)\n'
        ),
         (
             '                  from scripts.diagnose_codex_foundry_connection import SCHEMA, VERDICTS\n'
             '\n'
             '                  if (isinstance(candidate, dict) and candidate.get("schema") == SCHEMA\n'
         )),
        ((
            '              "This diagnostic establishes no benchmark recovery or graded quality; tool execution "\n'
            '              "is observed only by the tool probe\'s file check.",\n'
        ),
         (
             '              "This diagnostic establishes no benchmark recovery, tool execution or graded quality.",\n'
         )),
    ),
}


# -- the overlay itself ----------------------------------------------------------

ROLES = tuple(PRE_PR_B_SHA256)


@pytest.mark.parametrize("role", ROLES)
def test_the_live_bytes_restore_to_the_pre_pr_b_bytes(role):
    live = (ROOT / role).read_bytes()
    assert hashlib.sha256(live).hexdigest() != PRE_PR_B_SHA256[role]
    restored = restore_pre_astra_pr_b_bytes(role, live)
    assert hashlib.sha256(restored).hexdigest() == PRE_PR_B_SHA256[role]
    assert set(PR_B_HUNKS) == set(ROLES)


def test_the_core_change_is_one_line():
    ((new, old),) = PR_B_HUNKS["batch-runner/core/codex_runner.py"]
    changed = [(a, b) for a, b in zip(new.splitlines(), old.splitlines()) if a != b]
    assert len(new.splitlines()) == len(old.splitlines()) and len(changed) == 1
    assert "native_response_observer.response_artifacts.expected_model" in changed[0][0]
    assert '"gpt-5.6-sol"' in changed[0][1]


@pytest.mark.parametrize("role", ["batch-runner/sol_batch_controls.py", "batch-runner/step2_run_inference.py",
                                  ".github/workflows/batch-run.yml", "batch-run.yml"])
def test_every_other_role_passes_through(role):
    data = b"any bytes at all\n"
    assert restore_pre_astra_pr_b_bytes(role, data) is data


def _cases():
    for role in ROLES:
        for index in range(len(PR_B_HUNKS[role])):
            for kind in ("mutated", "duplicated", "missing"):
                yield role, index, kind


@pytest.mark.parametrize("role,index,kind", list(_cases()))
def test_a_changed_duplicated_or_missing_hunk_names_the_role(role, index, kind):
    live = (ROOT / role).read_text(encoding="utf-8")
    new, old = PR_B_HUNKS[role][index]
    if kind == "mutated":
        # One byte inside the hunk: the hunk no longer matches.
        middle = len(new) // 2
        changed = new[:middle] + ("#" if new[middle] != "#" else "@") + new[middle + 1:]
        data = live.replace(new, changed, 1)
    elif kind == "duplicated":
        data = live + new
    else:
        data = live.replace(new, old, 1)  # already restored: the hunk is gone
    assert data != live
    with pytest.raises(AssertionError) as raised:
        restore_pre_astra_pr_b_bytes(role, data.encode("utf-8"))
    assert role in str(raised.value)


@pytest.mark.parametrize("role", ROLES)
@pytest.mark.parametrize("where", ["start", "end", "between"])
def test_the_overlay_does_not_authorize_one_byte_outside_it(role, where):
    live = (ROOT / role).read_bytes()
    if where == "start":
        data = b"#" + live
    elif where == "end":
        data = live + b"\n"
    else:
        # A byte in the unchanged text between the first and second hunk (or after the only one).
        first = PR_B_HUNKS[role][0][0].encode("utf-8")
        position = live.index(first) + len(first)
        data = live[:position] + b" " + live[position:]
    with pytest.raises(AssertionError) as raised:
        restore_pre_astra_pr_b_bytes(role, data)
    assert role in str(raised.value)
