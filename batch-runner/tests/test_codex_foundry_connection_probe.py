"""What the Foundry connection diagnostic may and may not say.

The script's job is to turn one request into a finding, and there are two ways
it could fail at that without failing loudly. It could say more than the
request supports — call a one-word text answer proof that the run place works.
Or it could write down something it must not: the endpoint, the account name,
the project name, a token. Both are checked here.

None of these tests make a request. The classification, the redaction and the
record shape are all decidable without one, which is the point of separating
them from the call.
"""

from __future__ import annotations

import json
import os
import re
import shlex
import socket
import subprocess
import sys
from enum import Enum
from itertools import product
from pathlib import Path
from types import SimpleNamespace

import pytest

pytestmark = pytest.mark.usefixtures("native_hosted_runner")
import yaml

from scripts.diagnose_codex_foundry_connection import (
    CLOSING_SWEEP_SCHEMA,
    EXPECTED_REPLY,
    IDENTITY_ENV_NAMES,
    MESSAGE_LIMIT,
    NOT_ESTABLISHED_BY_A_TEXT_TURN,
    PROMPT,
    SCHEMA,
    VERDICT_AUTH_COMMAND_FAILED,
    VERDICT_AUTHENTICATION_REJECTED,
    VERDICT_CONNECTED,
    VERDICT_CONTENT_FILTERED,
    VERDICT_CONTEXT_WINDOW_EXCEEDED,
    VERDICT_DEPLOYMENT_NOT_FOUND,
    VERDICT_NOT_SENT,
    VERDICT_PROVIDER_SERVER_ERROR,
    VERDICT_PROVIDER_UNREACHABLE,
    VERDICT_QUOTA_EXHAUSTED,
    VERDICT_RATE_LIMITED,
    VERDICT_REQUEST_SHAPE_REJECTED,
    VERDICT_RUNTIME_UNAVAILABLE,
    VERDICT_SANDBOX_FAILED,
    VERDICT_SETTINGS_INCOMPLETE,
    VERDICT_UNCLASSIFIED_FAILURE,
    VERDICTS,
    VERDICTS_THE_PROVIDER_ANSWERED,
    _empty_observation,
    _record,
    build_redactor,
    classify_turn_error,
    describe_settings,
    host_fingerprint,
    main,
    read_codex_error_info,
    request_plan,
    settings_fingerprint,
    settings_from_environment,
    verdict_for_http_status,
)

ACCOUNT = "some-account-name"
PROJECT = "some-project-name"
ENDPOINT = f"https://{ACCOUNT}.services.ai.azure.com/openai/v1/"
# The other shape the same secret takes. It is the one the workflow hands the
# redaction check, and the only one that carries the project name — so a
# redactor built from `ENDPOINT` above has never been told what the project is
# called and will leave it standing. Tests that redact and then check must use
# this one for both halves, or they are grading two different secrets.
PROJECT_ENDPOINT = f"https://{ACCOUNT}.services.ai.azure.com/api/projects/{PROJECT}"
DEPLOYMENT = "gpt-5.4"


def _settings(**overrides):
    from core.codex_runtime_config import CodexProviderSettings

    values = {"endpoint": ENDPOINT, "model": DEPLOYMENT}
    values.update(overrides)
    return CodexProviderSettings(**values)


# ── Stand-ins for the SDK's error types ─────────────────────────────────────
#
# Shaped like the real ones rather than imported, so these tests describe the
# contract the script reads — a root model over an enum or a one-field model —
# and keep working if the SDK is not installed.


class _ErrorName(Enum):
    unauthorized = "unauthorized"
    bad_request = "badRequest"
    cyber_policy = "cyberPolicy"
    usage_limit_exceeded = "usageLimitExceeded"
    context_window_exceeded = "contextWindowExceeded"
    sandbox_error = "sandboxError"
    other = "other"


class _Root:
    def __init__(self, root):
        self.root = root


class _Inner:
    def __init__(self, http_status_code=None):
        self.http_status_code = http_status_code


class HttpConnectionFailedCodexErrorInfo:
    model_fields = {"http_connection_failed": None}

    def __init__(self, status=None):
        self.http_connection_failed = _Inner(status)


class ResponseStreamDisconnectedCodexErrorInfo:
    model_fields = {"response_stream_disconnected": None}

    def __init__(self, status=None):
        self.response_stream_disconnected = _Inner(status)


class SomethingNewCodexErrorInfo:
    """A variant this SDK version does not have. Later ones might."""

    model_fields = {"something_new": None}

    def __init__(self):
        self.something_new = _Inner(None)


class _TurnError:
    def __init__(self, message="", info=None, additional_details=None):
        self.message = message
        self.codex_error_info = info
        self.additional_details = additional_details


# ── Reading the structured error ────────────────────────────────────────────


def test_the_enum_form_reports_its_name_and_no_status():
    name, status = read_codex_error_info(_Root(_ErrorName.unauthorized))
    assert name == "unauthorized"
    assert status is None


def test_the_variant_form_reports_the_forwarded_http_status():
    """This is the number the SDK's own collector throws away.

    ``TurnHandle.run`` raises ``RuntimeError(turn.error.message)`` and drops
    ``codex_error_info`` with it, so recovering the status after the fact would
    cost a second paid request to learn what the first one already said.
    """
    name, status = read_codex_error_info(
        _Root(HttpConnectionFailedCodexErrorInfo(status=401))
    )
    assert name == "http_connection_failed"
    assert status == 401


def test_a_variant_this_sdk_does_not_have_reports_its_name_rather_than_other():
    """A later SDK's new error must not be classified as one we understand."""
    name, status = read_codex_error_info(_Root(SomethingNewCodexErrorInfo()))
    assert name == "something_new"
    assert status is None


def test_no_error_information_at_all_reads_as_nothing():
    assert read_codex_error_info(None) == (None, None)


# ── Turning it into a verdict ───────────────────────────────────────────────


@pytest.mark.parametrize(
    "status,expected",
    [
        (401, VERDICT_AUTHENTICATION_REJECTED),
        (403, VERDICT_AUTHENTICATION_REJECTED),
        (404, VERDICT_DEPLOYMENT_NOT_FOUND),
        (429, VERDICT_RATE_LIMITED),
        (400, VERDICT_REQUEST_SHAPE_REJECTED),
        (422, VERDICT_REQUEST_SHAPE_REJECTED),
        (500, VERDICT_PROVIDER_SERVER_ERROR),
        (503, VERDICT_PROVIDER_SERVER_ERROR),
    ],
)
def test_each_http_status_maps_to_the_verdict_that_names_its_cause(
    status, expected
):
    assert verdict_for_http_status(status) == expected


def test_a_sign_in_failure_and_a_payload_failure_stay_apart():
    """The distinction the whole diagnostic exists to draw.

    ``core.execution_environment_readiness`` lists "the sign-in has never been
    accepted" and "which API contract this deployment serves Codex on is
    unmeasured" as two separate blockers, and they are fixed in different
    files. A verdict that merged a 401 with a 400 would clear neither and would
    read as if it had cleared both.
    """
    unauthorized = classify_turn_error(
        _TurnError(info=_Root(_ErrorName.unauthorized))
    )
    bad_request = classify_turn_error(
        _TurnError(info=_Root(_ErrorName.bad_request))
    )
    assert unauthorized[0] == VERDICT_AUTHENTICATION_REJECTED
    assert bad_request[0] == VERDICT_REQUEST_SHAPE_REJECTED
    assert unauthorized[0] != bad_request[0]


def test_the_http_status_wins_over_the_name_when_both_are_present():
    """The name is Codex's summary; the status is what the provider said.

    A ``httpConnectionFailed`` carrying 404 is a deployment that does not
    exist, which is a different fix from a connection that failed.
    """
    verdict, name, status = classify_turn_error(
        _TurnError(info=_Root(HttpConnectionFailedCodexErrorInfo(status=404)))
    )
    assert verdict == VERDICT_DEPLOYMENT_NOT_FOUND
    assert name == "http_connection_failed"
    assert status == 404


def test_a_connection_that_never_got_a_status_is_unreachable_not_rejected():
    verdict, _name, status = classify_turn_error(
        _TurnError(info=_Root(ResponseStreamDisconnectedCodexErrorInfo()))
    )
    assert verdict == VERDICT_PROVIDER_UNREACHABLE
    assert status is None


@pytest.mark.parametrize(
    "name,expected",
    [
        (_ErrorName.cyber_policy, VERDICT_CONTENT_FILTERED),
        (_ErrorName.usage_limit_exceeded, VERDICT_QUOTA_EXHAUSTED),
        (_ErrorName.context_window_exceeded, VERDICT_CONTEXT_WINDOW_EXCEEDED),
        (_ErrorName.sandbox_error, VERDICT_SANDBOX_FAILED),
    ],
)
def test_the_remaining_named_errors_keep_their_own_verdicts(name, expected):
    assert classify_turn_error(_TurnError(info=_Root(name)))[0] == expected


def test_an_unexplained_failure_stays_unexplained():
    """No guessing a cause out of the message text.

    Reading prose to decide what went wrong is exactly what the structured
    error replaces, and a wrong guess here would send somebody to fix the
    wrong file.
    """
    verdict, name, status = classify_turn_error(
        _TurnError(message="401 Unauthorized: token rejected by the gateway")
    )
    assert verdict == VERDICT_UNCLASSIFIED_FAILURE
    assert (name, status) == (None, None)


def test_every_verdict_the_classifier_can_produce_is_in_the_vocabulary():
    produced = {
        classify_turn_error(_TurnError(info=_Root(value)))[0]
        for value in _ErrorName
    }
    produced |= {verdict_for_http_status(code) for code in (400, 401, 404, 429, 500)}
    assert produced <= set(VERDICTS)


def test_only_verdicts_that_mean_the_provider_spoke_are_marked_as_such():
    """A missing setting and a refused token are not the same kind of fact.

    One says something about the deployment; the other says something about
    us. Only the first can settle a readiness blocker, so the record carries
    the difference rather than leaving a reader to infer it.
    """
    assert VERDICT_CONNECTED in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICT_AUTHENTICATION_REJECTED in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICT_AUTH_COMMAND_FAILED in VERDICTS
    assert VERDICT_AUTH_COMMAND_FAILED not in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICT_SETTINGS_INCOMPLETE not in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICT_NOT_SENT not in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICT_PROVIDER_UNREACHABLE not in VERDICTS_THE_PROVIDER_ANSWERED
    assert VERDICTS_THE_PROVIDER_ANSWERED <= set(VERDICTS)


# ── Keeping the resource out of the record ──────────────────────────────────


def test_the_endpoint_never_appears_in_a_message_that_is_written_down():
    redact = build_redactor({})
    message = f"POST {ENDPOINT}responses failed with 400"
    assert ENDPOINT not in redact(message)
    assert "<url redacted>" in redact(message)


def test_a_token_shaped_string_is_blanked_even_though_it_should_not_be_there():
    """Defence in depth: nothing is supposed to put a token in a message.

    ``core/codex_azure_token.py`` never prints one, not even a prefix. This
    exists because the message being redacted comes from the runtime rather
    than from us, and a rule that only holds while every other component
    behaves is not a rule.
    """
    redact = build_redactor({})
    token = "eyJhbGciOiJSUzI1NiJ9.eyJhdWQiOiJodHRwcyJ9.c2lnbmF0dXJl"
    cleaned = redact(f"authorization: Bearer {token}")
    assert token not in cleaned
    assert "redacted" in cleaned


def test_the_identity_variables_are_blanked_because_actions_will_not_mask_them():
    """They are repository *variables*, so they reach a public log verbatim.

    Which means the discipline has to live here rather than in the runner's
    secret masking, and it has to cover the account and the project name
    separately: a message can quote either.
    """
    environ = {
        "AZURE_AI_EXPECTED_PROJECT_ACCOUNT": ACCOUNT,
        "AZURE_AI_EXPECTED_PROJECT_NAME": PROJECT,
    }
    redact = build_redactor(environ)
    cleaned = redact(f"resource {ACCOUNT} project {PROJECT} refused the request")
    assert ACCOUNT not in cleaned
    assert PROJECT not in cleaned


def test_redaction_covers_every_identity_variable_the_script_knows_about():
    values = {name: f"value-for-{index}" for index, name in enumerate(IDENTITY_ENV_NAMES)}
    redact = build_redactor(values)
    cleaned = redact(" ".join(values.values()))
    for value in values.values():
        assert value not in cleaned


def test_the_names_are_recovered_from_the_endpoint_the_run_was_given():
    """So the workflow does not have to pass the identity variables at all.

    It must not pass them: a step's ``env:`` block is reprinted verbatim in the
    log, a repository variable is not masked, and the endpoint is a secret. So
    the names are mined back out of the secret, which is what
    ``azure_rbac_diagnostic.py`` does for the same reason.
    """
    redact = build_redactor(
        {
            "FOUNDRY_PROJECT_ENDPOINT": (
                f"https://{ACCOUNT}.services.ai.azure.com/api/projects/{PROJECT}"
            )
        }
    )
    cleaned = redact(f"deployment on {ACCOUNT} in project {PROJECT} was not found")
    assert ACCOUNT not in cleaned
    assert PROJECT not in cleaned


def test_an_endpoint_that_cannot_be_parsed_does_not_stop_the_redactor():
    redact = build_redactor({"FOUNDRY_PROJECT_ENDPOINT": "not a url at all"})
    assert redact("something went wrong") == "something went wrong"


def test_a_name_is_blanked_however_it_was_capitalised():
    redact = build_redactor({"AZURE_AI_EXPECTED_PROJECT_ACCOUNT": ACCOUNT})
    cleaned = redact(f"resource {ACCOUNT.upper()} refused")
    assert ACCOUNT.upper() not in cleaned


def test_a_long_message_is_truncated_rather_than_pasted_whole():
    redact = build_redactor({})
    cleaned = redact("x" * (MESSAGE_LIMIT * 3))
    assert len(cleaned) <= MESSAGE_LIMIT + 1


def test_nothing_stays_nothing():
    assert build_redactor({})(None) is None


def test_the_host_fingerprint_identifies_a_run_without_naming_the_resource():
    fingerprint = host_fingerprint(ENDPOINT)
    assert fingerprint.startswith("sha256:")
    assert ACCOUNT not in fingerprint
    # Same resource, same fingerprint; different resource, different one.
    assert fingerprint == host_fingerprint(ENDPOINT.replace("/openai/v1/", "/"))
    assert fingerprint != host_fingerprint(
        ENDPOINT.replace(ACCOUNT, "another-account")
    )


def test_the_written_description_carries_no_url_and_no_account():
    description = describe_settings(_settings())
    text = json.dumps(description)
    assert ACCOUNT not in text
    assert "services.ai.azure.com" not in text
    # ...and still says enough to know what was measured.
    assert description["deployment"] == DEPLOYMENT
    assert description["endpoint_kind"] == "direct-v1"
    assert description["endpoint_path"] == "/openai/v1/"
    assert description["wire_api"] == "responses"
    assert description["sandbox"] == "workspace-write"
    assert description["approval_mode"] == "deny-all"


# ── The fingerprint ─────────────────────────────────────────────────────────


def test_the_same_settings_fingerprint_the_same_way():
    assert settings_fingerprint(describe_settings(_settings())) == (
        settings_fingerprint(describe_settings(_settings()))
    )


@pytest.mark.parametrize(
    "overrides",
    [
        {"model": "gpt-5.3"},
        {"endpoint": ENDPOINT.replace(ACCOUNT, "another-account")},
        {"provider_id": "another-provider"},
        # Thirty requests and one request are different experiments, so a
        # verdict measured with the counters pinned must not fingerprint the
        # same as one measured without them.
        {"request_max_retries": 4},
        {"stream_max_retries": 5},
    ],
)
def test_changing_what_was_measured_changes_the_fingerprint(overrides):
    """A verdict is only about the settings it was measured under.

    Without this, an old record could be read as evidence for a configuration
    it never saw — which is how a run place gets called connected on the
    strength of a request to something else.
    """
    baseline = settings_fingerprint(describe_settings(_settings()))
    assert settings_fingerprint(describe_settings(_settings(**overrides))) != baseline


# ── The record ──────────────────────────────────────────────────────────────


def test_the_request_is_fixed_before_it_is_sent():
    """One turn, no retries, and a prompt pinned by its hash.

    Fixing the call count and the prompt before the request exists is what
    makes the cost of this diagnostic a known quantity rather than a discovered
    one.

    It does not make the *body* a known quantity, and this docstring used to
    say "no tools", which was never true of the request. The runtime attaches
    ten tool definitions to every turn whatever the prompt says; see
    ``test_what_one_codex_turn_actually_sends.py``. What is pinned here is the
    plan, and the plan does not reach into the runtime's own request assembly.
    """
    plan = request_plan(describe_settings(_settings()))
    assert plan["turns_sent"] == 1
    assert plan["retries_configured"] == {
        "request_max_retries": 0,
        "stream_max_retries": 0,
    }
    assert plan["tools_requested"] is False
    assert plan["prompt_characters"] == len(PROMPT)
    assert len(plan["prompt_sha256"]) == 64


def test_the_plan_reports_the_retries_the_provider_table_will_carry():
    """Not a literal zero written in the plan.

    The number that decides how many requests leave this machine is the one in
    the provider table. A plan that hard-coded its own zero would keep saying
    zero after somebody set the counters to four, and the record would be
    wrong in the direction that costs money.
    """
    loud = _settings(request_max_retries=4, stream_max_retries=5)
    plan = request_plan(describe_settings(loud))
    assert plan["retries_configured"] == {
        "request_max_retries": 4,
        "stream_max_retries": 5,
    }


def test_a_plan_without_settings_records_no_retry_number_rather_than_zero():
    """A run that could not be configured did not configure zero retries.

    Reading an absent setting as 0 is the reading that lets a record claim a
    bound nothing established.
    """
    assert request_plan()["retries_configured"] is None
    assert request_plan(None)["retries_configured"] is None


def test_the_plan_states_the_retry_pinning_does_not_remove():
    """Measured, and stated next to the pin rather than smoothed into it.

    With both counters at 0 a 401 still costs two requests, because the
    runtime re-runs the auth command once and retries with the fresh token.
    ``test_codex_retry_pins_are_enforced.py`` measures it against the real
    binary; this asserts the record admits it.
    """
    residue = request_plan(describe_settings(_settings()))[
        "retries_not_removed_by_pinning"
    ]
    assert residue["on_authentication_failure_requests"] == 2
    assert "auth" in residue["reason"]


def test_the_prompt_forbids_the_tools_it_is_not_testing():
    """So that a success cannot be read as the agent having done anything.

    If the prompt allowed a command, a green verdict would be ambiguous
    between "the model answered" and "the model answered after running
    something", and the second is a claim this probe is not entitled to make.
    """
    lowered = PROMPT.lower()
    assert "do not run any command" in lowered
    assert "do not read any file" in lowered
    assert "do not write any file" in lowered
    assert EXPECTED_REPLY in PROMPT


def test_a_record_always_says_what_it_did_not_establish():
    record = _record(
        verdict=VERDICT_CONNECTED,
        description=describe_settings(_settings()),
        observed=_empty_observation(),
    )
    assert record["schema"] == SCHEMA
    assert record["not_established"] == list(NOT_ESTABLISHED_BY_A_TEXT_TURN)
    joined = " ".join(record["not_established"])
    for missing in ("tool leg", "deliverable leg", "batch leg", "cost leg"):
        assert missing in joined


def test_a_connected_record_still_reports_no_tool_execution():
    """The one claim this probe must never make by accident.

    The directive it was built under is explicit: a single text success is not
    execution success. So the field that would say otherwise is false in the
    record's own default, and the observation that sets it looks for command,
    exec and patch items rather than for the turn having succeeded.
    """
    record = _record(
        verdict=VERDICT_CONNECTED,
        description=describe_settings(_settings()),
        observed=_empty_observation(),
    )
    assert record["observed"]["tool_execution_observed"] is False


def test_the_served_model_is_left_empty_rather_than_filled_in_with_the_request():
    """We asked for a deployment; that is not the same as being served it.

    The pinned SDK exposes no field carrying what the provider reported
    serving, so the honest record is an empty one with the reason attached.
    Copying the requested deployment into it would manufacture a confirmation.
    """
    observed = _empty_observation()
    assert observed["served_model"] is None
    assert "left unrecorded" in observed["served_model_note"]


def test_a_record_with_no_settings_carries_no_fingerprint():
    record = _record(
        verdict=VERDICT_SETTINGS_INCOMPLETE,
        description=None,
        observed=_empty_observation(),
        note="nothing was configured",
    )
    assert record["settings"] is None
    assert record["settings_fingerprint"] is None
    assert record["provider_answered"] is False


def test_a_record_cannot_carry_a_verdict_outside_the_vocabulary():
    with pytest.raises(ValueError):
        _record(
            verdict="looks_fine",
            description=None,
            observed=_empty_observation(),
        )


# ── Refusing to measure something else ──────────────────────────────────────


def test_no_deployment_is_refused_rather_than_defaulted():
    with pytest.raises(ValueError):
        settings_from_environment("", {})


def test_the_endpoint_is_derived_from_the_project_endpoint_already_configured():
    """No new variable and no new secret, which is the point.

    ``AzureAIRouteSettings.from_env`` builds the direct ``/openai/v1/`` URL
    from the Foundry project endpoint the existing OIDC jobs already set, so
    this diagnostic needs nothing granted to it that the repository does not
    already have.
    """
    settings = settings_from_environment(
        DEPLOYMENT,
        {
            "AZURE_AI_ROUTE_PROFILE": "direct-v1",
            "FOUNDRY_PROJECT_ENDPOINT": (
                f"https://{ACCOUNT}.services.ai.azure.com/api/projects/{PROJECT}"
            ),
        },
    )
    assert settings.model == DEPLOYMENT
    assert settings.endpoint.endswith("/openai/v1/")
    assert describe_settings(settings)["endpoint_kind"] == "direct-v1"


def test_an_environment_that_describes_nothing_raises_rather_than_guessing():
    with pytest.raises(ValueError):
        settings_from_environment(DEPLOYMENT, {})


@pytest.mark.parametrize("change,allowed", [
    (None, True), ("missing", False), ("head", False), ("workflow", False),
    ("legacy", False), ("valid-request", False), ("closing-sweep", False), ("plan-only", True),
])
def test_paid_sol_requires_reviewed_main_source_and_single_native_scope(change, allowed):
    steps = _steps()
    guard = steps["Guard paid Sol source and native-only scope"]
    ordered = list(steps)
    assert ordered.index("Guard paid Sol source and native-only scope") < ordered.index("Check out")
    assert guard["env"]["EXPECTED_SOURCE_SHA"] == "${{ inputs.expected_source_sha }}"
    assert guard["env"]["ACTUAL_WORKFLOW_SHA"] == "${{ github.workflow_sha }}"
    environment = {"PATH": os.defpath, "DEPLOYMENT": "gpt-5.6-sol", "NATIVE_ONLY": "true",
                   "SEND_REQUEST": "true", "SEND_VALID_REQUEST": "false", "SEND_CLOSING_SWEEP": "false",
                   "EXPECTED_SOURCE_SHA": "a" * 40, "GITHUB_SHA": "a" * 40, "ACTUAL_WORKFLOW_SHA": "a" * 40}
    if change == "missing": environment["EXPECTED_SOURCE_SHA"] = ""
    elif change == "head": environment["GITHUB_SHA"] = "b" * 40
    elif change == "workflow": environment["ACTUAL_WORKFLOW_SHA"] = "b" * 40
    elif change == "legacy": environment["NATIVE_ONLY"] = "false"
    elif change == "valid-request": environment["SEND_VALID_REQUEST"] = "true"
    elif change == "closing-sweep": environment["SEND_CLOSING_SWEEP"] = "true"
    elif change == "plan-only": environment.update(SEND_REQUEST="false", EXPECTED_SOURCE_SHA="")
    result = subprocess.run(["/bin/bash", "--noprofile", "--norc", "-c", guard["run"]],
                            env=environment, capture_output=True, text=True, timeout=5)
    assert (result.returncode == 0) is allowed, result.stdout + result.stderr


def test_sol_diagnostic_requests_and_fingerprints_the_registered_max_1m_controls():
    settings = settings_from_environment("gpt-5.6-sol", {
        "AZURE_AI_ROUTE_PROFILE": "direct-v1", "FOUNDRY_PROJECT_ENDPOINT": PROJECT_ENDPOINT,
    })
    assert settings.reasoning_effort == "max" and settings.model_context_window == 1_000_000
    assert "model_reasoning_effort=\"max\"" in settings.config_overrides()
    assert "model_context_window=1000000" in settings.config_overrides()
    description = describe_settings(settings)
    assert description["requested_controls"] == {
        "reasoning_effort": "max", "model_context_window": 1_000_000,
        "web_search": "disabled",
    }
    assert request_plan(description)["tool_definitions_sent"] is None
    assert settings_fingerprint(description) != settings_fingerprint(
        describe_settings(_settings(model="gpt-5.6-sol")))
    # Requested controls do not fill any provider-response evidence.
    assert _empty_observation()["served_model"] is None


@pytest.mark.parametrize("change,allowed", [
    (None, True), ("missing", False), ("head", False), ("workflow", False),
    ("legacy", False), ("valid-request", False), ("closing-sweep", False), ("plan-only", True),
    ("sol", True), ("gpt-5.4", True),
])
def test_paid_astra_requires_reviewed_main_source_and_single_native_scope(change, allowed):
    """Astra's source guard is Sol's, for gpt-6-astra; other deployments and plans pass it."""
    steps = _steps()
    guard = steps["Guard paid Astra source and native-only scope"]
    ordered = list(steps)
    assert ordered.index("Guard paid Sol source and native-only scope") + 1 == ordered.index(
        "Guard paid Astra source and native-only scope") < ordered.index("Check out")
    assert guard["env"] == steps["Guard paid Sol source and native-only scope"]["env"]
    assert guard["run"] == steps["Guard paid Sol source and native-only scope"]["run"].replace(
        "gpt-5.6-sol", "gpt-6-astra").replace("Paid Sol", "Paid Astra")
    environment = {"PATH": os.defpath, "DEPLOYMENT": "gpt-6-astra", "NATIVE_ONLY": "true",
                   "SEND_REQUEST": "true", "SEND_VALID_REQUEST": "false", "SEND_CLOSING_SWEEP": "false",
                   "EXPECTED_SOURCE_SHA": "a" * 40, "GITHUB_SHA": "a" * 40, "ACTUAL_WORKFLOW_SHA": "a" * 40}
    if change == "missing": environment["EXPECTED_SOURCE_SHA"] = ""
    elif change == "head": environment["GITHUB_SHA"] = "b" * 40
    elif change == "workflow": environment["ACTUAL_WORKFLOW_SHA"] = "b" * 40
    elif change == "legacy": environment["NATIVE_ONLY"] = "false"
    elif change == "valid-request": environment["SEND_VALID_REQUEST"] = "true"
    elif change == "closing-sweep": environment["SEND_CLOSING_SWEEP"] = "true"
    elif change == "plan-only": environment.update(SEND_REQUEST="false", EXPECTED_SOURCE_SHA="")
    elif change in ("sol", "gpt-5.4"):
        environment.update(DEPLOYMENT="gpt-5.6-sol" if change == "sol" else "gpt-5.4",
                           EXPECTED_SOURCE_SHA="", NATIVE_ONLY="false")
    result = subprocess.run(["/bin/bash", "--noprofile", "--norc", "-c", guard["run"]],
                            env=environment, capture_output=True, text=True, timeout=5)
    assert (result.returncode == 0) is allowed, result.stdout + result.stderr
    if not allowed:
        assert result.returncode == 2 and "Paid Astra" in result.stdout


ASTRA = "gpt-6-astra"
#: describe_settings at c2475f7e for this endpoint, with the installed versions
#: pinned to 0.147.0: Sol's connectivity description and plan do not move.
FIXED_ENDPOINT = "https://fixture-account.openai.azure.com/openai/v1/"
SOL_CONNECTIVITY_FINGERPRINT = "sha256:04876536d2232158248ca90706fdb1de693757a388b513da363b2529ed421005"
SOL_CONNECTIVITY_PLAN_SHA256 = "c55bea50224131e5e30701fb55ac53085ed808aee6a995e45ca214374bcdda30"
LEGACY_CONNECTIVITY_FINGERPRINT = "sha256:cb47ddaf1b8bfdc71a0e00a603f9cbbfb170a49ae87361f3e7689afcf3731e73"
LEGACY_CONNECTIVITY_PLAN_SHA256 = "a45e12844c254182aa64937d6a33ac9410951c54e6866da94fdfc9837097ce93"


def _pinned_versions(monkeypatch):
    import scripts.diagnose_codex_foundry_connection as module

    monkeypatch.setattr(module, "installed_sdk_version", lambda: "0.147.0")
    monkeypatch.setattr(module, "installed_cli_version", lambda: "0.147.0")


def _canonical_sha256(value) -> str:
    import hashlib

    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def test_sol_and_legacy_connectivity_descriptions_and_plans_are_the_ones_c2475f7e_wrote(monkeypatch):
    _pinned_versions(monkeypatch)
    sol = describe_settings(_settings(endpoint=FIXED_ENDPOINT, model="gpt-5.6-sol", reasoning_effort="max",
                                      model_context_window=1_000_000))
    assert "prompt" not in sol and "held_catalog" not in sol
    assert settings_fingerprint(sol) == SOL_CONNECTIVITY_FINGERPRINT
    assert _canonical_sha256(request_plan(sol)) == SOL_CONNECTIVITY_PLAN_SHA256
    legacy = describe_settings(_settings(endpoint=FIXED_ENDPOINT, model="gpt-5.4"))
    assert settings_fingerprint(legacy) == LEGACY_CONNECTIVITY_FINGERPRINT
    assert _canonical_sha256(request_plan(legacy)) == LEGACY_CONNECTIVITY_PLAN_SHA256


def test_astra_diagnostic_requests_and_fingerprints_max_1m_and_the_held_catalog():
    import sol_batch_controls as controls

    settings = settings_from_environment(ASTRA, ROUTED)
    assert settings.model == ASTRA
    assert settings.reasoning_effort == "max" and settings.model_context_window == 1_000_000
    assert (settings.request_max_retries, settings.stream_max_retries) == (0, 0)
    assert "model_reasoning_effort=\"max\"" in settings.config_overrides()
    assert "model_context_window=1000000" in settings.config_overrides()
    description = describe_settings(settings)
    assert description["requested_controls"] == {
        "reasoning_effort": "max", "model_context_window": 1_000_000, "web_search": "disabled",
    }
    assert description["held_catalog"] == {
        "path": "batch-runner/codex_catalogs/codex-0.147.0-models-astra-1m.json",
        "sha256": controls.ASTRA_CATALOG_SHA256,
    }
    assert "prompt" not in description
    plan = request_plan(description)
    assert plan["tool_definitions_sent"] is None and plan["tools_requested"] is False
    sol = describe_settings(settings_from_environment("gpt-5.6-sol", ROUTED))
    assert settings_fingerprint(description) != settings_fingerprint(sol)
    assert {key: value for key, value in description.items() if key not in ("deployment", "held_catalog")} == {
        key: value for key, value in sol.items() if key != "deployment"}
    # The fingerprint binds the catalog pin.
    moved = {**description, "held_catalog": {**description["held_catalog"], "sha256": "0" * 64}}
    assert settings_fingerprint(moved) != settings_fingerprint(description)


@pytest.mark.parametrize("deployment", ["gpt-6-astra-2026-09-03", "GPT-6-ASTRA", "gpt-6.3-astra", "gpt-5.4"])
def test_a_name_that_is_not_an_exact_runnable_profile_gets_no_controls(deployment):
    settings = settings_from_environment(deployment, ROUTED)
    assert settings.reasoning_effort is None and settings.model_context_window is None
    description = describe_settings(settings)
    assert "requested_controls" not in description and "held_catalog" not in description


def test_gpt_6_2_astra_has_a_batch_profile_and_no_native_diagnostic():
    """Its plan names the batch path's effort and window, and it stays outside the native models: no response
    capture, no held catalog, no tool probe. The workflow refuses to pay for it (REFUSED_PAID in
    test_a_read_off_azure_is_sent_again.py)."""
    import native_diagnostic_controls as helper

    settings = settings_from_environment("gpt-6.2-astra", ROUTED)
    description = describe_settings(settings)
    assert description["requested_controls"] == {"reasoning_effort": "max", "model_context_window": 1_000_000}
    assert "held_catalog" not in description and helper.held_catalog("gpt-6.2-astra") is None
    assert "gpt-6.2-astra" not in helper.native_diagnostic_models()
    with pytest.raises(ValueError, match="tool probe"):
        describe_settings(settings, prompt="tool-probe")


def test_the_tool_probe_plan_asks_for_tools_and_is_fingerprinted_apart():
    import scripts.diagnose_codex_foundry_connection as module

    settings = settings_from_environment(ASTRA, ROUTED)
    connectivity = describe_settings(settings)
    probe = describe_settings(settings, prompt="tool-probe")
    assert probe == {**connectivity, "prompt": "tool-probe"}
    assert settings_fingerprint(probe) != settings_fingerprint(connectivity)
    plan = request_plan(probe)
    assert plan["prompt_id"] == module.TOOL_PROBE_PROMPT_ID == "tool-probe/write-run-return/1"
    assert plan["expected_reply"] == module.TOOL_PROBE_EXPECTED_REPLY == "TOOLS-OK"
    assert plan["tools_requested"] is True and plan["tool_definitions_sent"] is None
    assert "tool_probe.txt" in plan["tools_note"] and "record-only" in plan["tools_note"]
    assert "tool_probe.txt" in module.TOOL_PROBE_PROMPT and "cat tool_probe.txt" in module.TOOL_PROBE_PROMPT
    assert module.prompt_timeout_seconds("tool-probe") == module.TOOL_PROBE_TIMEOUT_SECONDS == 600
    assert module.prompt_timeout_seconds("connectivity") == module.DEFAULT_TIMEOUT_SECONDS == 120
    assert request_plan(connectivity)["prompt_id"] == module.PROMPT_ID
    record = _record(verdict=VERDICT_NOT_SENT, description=probe, observed=_empty_observation())
    assert record["not_established"] == list(module.NOT_ESTABLISHED_BY_A_TOOL_PROBE)
    assert _record(verdict=VERDICT_NOT_SENT, description=connectivity,
                   observed=_empty_observation())["not_established"] == list(NOT_ESTABLISHED_BY_A_TEXT_TURN)
    # Sol may run it too; the legacy deployment and the non-native ones may not.
    describe_settings(settings_from_environment("gpt-5.6-sol", ROUTED), prompt="tool-probe")
    for deployment in ("gpt-5.4", "gpt-6-astra-2026-09-03", "gpt-5.4-mini"):
        with pytest.raises(ValueError):
            describe_settings(settings_from_environment(deployment, ROUTED), prompt="tool-probe")
    with pytest.raises(ValueError):
        describe_settings(settings, prompt="tool_probe")


def test_an_astra_plan_sends_nothing_and_reserves_nothing(monkeypatch, capsys, tmp_path):
    import scripts.diagnose_codex_foundry_connection as module

    def _refuse(*args, **kwargs):  # pragma: no cover - must not be reached
        raise AssertionError("the probe placed a request it was not asked to")

    monkeypatch.setattr(module, "probe", _refuse)
    monkeypatch.chdir(tmp_path)
    for prompt, prompt_id in (("connectivity", module.PROMPT_ID), ("tool-probe", module.TOOL_PROBE_PROMPT_ID)):
        out = tmp_path / f"plan-{prompt}.json"
        code, record = _run(["--deployment", ASTRA, "--prompt", prompt, "--out", str(out)],
                            ROUTED, monkeypatch, capsys)
        assert code == 0
        assert record["verdict"] == VERDICT_NOT_SENT
        assert record["request"]["prompt_id"] == prompt_id
        assert record["settings"]["requested_controls"]["reasoning_effort"] == "max"
        assert record["settings"]["requested_controls"]["model_context_window"] == 1_000_000
        assert record["observed"]["turn_sent"] is False
        assert record["observed"]["tool_probe"] is None and record["observed"]["rollout_audit"] is None
    assert sorted(path.name for path in tmp_path.iterdir()) == ["plan-connectivity.json", "plan-tool-probe.json"]
    assert not list(tmp_path.glob("**/codex-foundry-*-diagnostic-reservation.json"))


def test_the_tool_probe_is_refused_for_a_deployment_that_cannot_run_it(monkeypatch, capsys):
    code, record = _run(["--deployment", "gpt-5.4", "--prompt", "tool-probe"], ROUTED, monkeypatch, capsys)
    assert code == 2
    assert record["verdict"] == VERDICT_SETTINGS_INCOMPLETE


@pytest.mark.parametrize("argv,timeout,prompt", [
    ([], None, None), (["--prompt", "tool-probe"], None, "tool-probe"), (["--timeout", "30"], 30, None),
])
def test_a_send_passes_the_prompt_and_leaves_the_timeout_to_it(monkeypatch, capsys, tmp_path, argv, timeout, prompt):
    import scripts.diagnose_codex_foundry_connection as module

    seen = {}

    def fake_probe(settings, *, timeout=None, redact=None, **options):
        seen.update(timeout=timeout, **options)
        return _record(verdict=VERDICT_NOT_SENT, description=describe_settings(settings),
                       observed=_empty_observation())

    monkeypatch.setattr(module, "probe", fake_probe)
    monkeypatch.chdir(tmp_path)
    _run(["--deployment", ASTRA, "--send-request", *argv], ROUTED, monkeypatch, capsys)
    assert seen["timeout"] == timeout
    assert seen.get("prompt") == prompt
    assert "response_artifact_parent" in seen  # every native diagnostic model keeps response artifacts


# ── The command ─────────────────────────────────────────────────────────────


ROUTED = {
    "AZURE_AI_ROUTE_PROFILE": "direct-v1",
    "FOUNDRY_PROJECT_ENDPOINT": (
        f"https://{ACCOUNT}.services.ai.azure.com/api/projects/{PROJECT}"
    ),
    "AZURE_AI_EXPECTED_PROJECT_ACCOUNT": ACCOUNT,
    "AZURE_AI_EXPECTED_PROJECT_NAME": PROJECT,
}


#: What the sign-in preflight would say, for the tests that are not about the
#: sign-in. Stubbed by default in :func:`_run` because the real one starts a
#: subprocess that talks to the Azure identity platform, and a unit test that
#: reaches the network is a unit test that can fail for a reason it was never
#: written to detect. The tests below that *are* about the sign-in say so.
STUB_AUTH_PROBE = {
    "ran": True,
    "exit_code": 0,
    "produced_a_token": True,
    "reason": None,
    "azure_config_dir": "/home/somebody/.azure",
    "ok": True,
}


def _run(argv, environ, monkeypatch, capsys, auth_probe=STUB_AUTH_PROBE):
    import scripts.diagnose_codex_foundry_connection as module

    monkeypatch.setattr(
        module, "_plan_auth_command", lambda _settings_: auth_probe
    )
    for name in (
        "AZURE_AI_ROUTE_PROFILE",
        "AZURE_OPENAI_V1_ENDPOINT",
        "FOUNDRY_PROJECT_ENDPOINT",
        "AZURE_OPENAI_LEGACY_ENDPOINT",
        "AZURE_OPENAI_ENDPOINT",
        *IDENTITY_ENV_NAMES,
    ):
        monkeypatch.delenv(name, raising=False)
    for name, value in environ.items():
        monkeypatch.setenv(name, value)
    code = main(argv)
    return code, json.loads(capsys.readouterr().out)


def test_without_send_request_the_command_sends_nothing(monkeypatch, capsys):
    code, record = _run(
        ["--deployment", DEPLOYMENT], ROUTED, monkeypatch, capsys
    )
    assert code == 0
    assert record["verdict"] == VERDICT_NOT_SENT
    assert record["provider_answered"] is False
    assert record["observed"]["turn_sent"] is False
    assert record["settings_fingerprint"].startswith("sha256:")


def test_sending_is_something_you_have_to_ask_for(monkeypatch, capsys):
    """A missing flag must not be the difference between free and paid.

    The default is the direction that costs nothing, so forgetting the flag
    produces a plan rather than a charge.
    """
    import scripts.diagnose_codex_foundry_connection as module

    def _refuse(*args, **kwargs):  # pragma: no cover - must not be reached
        raise AssertionError("the probe placed a request it was not asked to")

    monkeypatch.setattr(module, "probe", _refuse)
    code, _record_ = _run(["--deployment", DEPLOYMENT], ROUTED, monkeypatch, capsys)
    assert code == 0


def test_the_plan_can_be_kept_as_a_file(monkeypatch, capsys, tmp_path):
    out = tmp_path / "plan.json"
    code, _record_ = _run(
        ["--deployment", DEPLOYMENT, "--out", str(out)],
        ROUTED,
        monkeypatch,
        capsys,
    )
    assert code == 0
    written = json.loads(out.read_text(encoding="utf-8"))
    assert written["verdict"] == VERDICT_NOT_SENT
    assert ACCOUNT not in out.read_text(encoding="utf-8")


def test_a_run_that_could_not_be_configured_still_leaves_a_record(
    monkeypatch, capsys, tmp_path
):
    """Otherwise the artifact is empty, and empty reads as "never ran".

    Which is the one confusion this whole diagnostic exists to remove: a run
    that was refused before it started and a run that never happened look
    identical from the outside unless the first one says so.
    """
    out = tmp_path / "record.json"
    code, record = _run(
        ["--deployment", DEPLOYMENT, "--out", str(out)], {}, monkeypatch, capsys
    )
    assert code == 2
    assert record["verdict"] == VERDICT_SETTINGS_INCOMPLETE
    assert json.loads(out.read_text(encoding="utf-8"))["verdict"] == (
        VERDICT_SETTINGS_INCOMPLETE
    )


def test_a_deployment_must_be_named(capsys):
    with pytest.raises(SystemExit):
        main([])


# ── The sign-in, which the free plan can ask about ──────────────────────────
#
# The 401 this diagnostic was built to explain turned out to be ours: Codex
# reads its bearer from an auth command's stdout, the command could neither
# import its package nor find the Azure CLI sign-in from inside the isolated
# environment, and an empty bearer came back as "invalid subscription key".
#
# Minting an Entra token is a call to the identity platform, not to the
# deployment — no model runs and nothing is billed. So the plan runs it, and
# the question "can this host mint from where Codex runs it?" is answered by a
# dispatch that spends nothing instead of by a paid one that stops early.


def _probe(**overrides):
    from core.codex_runner import AuthCommandProbe

    fields = {
        "ran": True,
        "exit_code": 0,
        "produced_a_token": True,
        "reason": None,
        "azure_config_dir": "/home/somebody/.azure",
    }
    fields.update(overrides)
    return AuthCommandProbe(**fields)


class _FakeRunner:
    """Stands in for the runner, so no subprocess and no network."""

    def __init__(self, probe):
        self._probe = probe
        self.workspaces = []

    def __call__(self, settings, verify_runtime=True, timeout=None):
        self.verify_runtime = verify_runtime
        self.timeout = timeout
        return self

    def preflight_auth_command(self, workspace):
        self.workspaces.append(workspace)
        return self._probe


@pytest.fixture
def auth_command_failure_output_boundary(monkeypatch, tmp_path):
    """Keep real workspace cleanup and reporting, but forbid every live boundary."""
    import core.codex_runner as runner_module
    import core.codex_runtime_config as runtime_config

    calls = {name: 0 for name in (
        "runtime", "thread", "subprocess", "network", "credential_discovery",
    )}

    def forbidden(name):
        def refuse(*args, **kwargs):
            calls[name] += 1
            raise AssertionError(f"offline auth-report test reached {name}")

        return refuse

    monkeypatch.setattr(subprocess, "run", forbidden("subprocess"))
    monkeypatch.setattr(subprocess, "Popen", forbidden("subprocess"))
    monkeypatch.setattr(socket, "socket", forbidden("network"))
    monkeypatch.setattr(socket, "create_connection", forbidden("network"))
    monkeypatch.setattr(
        runtime_config, "discover_azure_cli_config_dir", forbidden("credential_discovery")
    )
    monkeypatch.setattr(runner_module, "resolve_run_root_base", lambda: tmp_path / "workspaces")

    def install(auth_probe):
        fake = _FakeRunner(auth_probe)
        fake.open_runtime = forbidden("runtime")
        fake.start_thread = forbidden("thread")
        monkeypatch.setattr(runner_module, "CodexAgentRunner", fake)
        return fake

    yield install, calls
    assert not any(calls.values()), calls


@pytest.mark.parametrize(
    "exit_code,produced_a_token",
    [
        pytest.param(1, False, id="failed_command"),
        pytest.param(0, False, id="empty_stdout"),
        pytest.param(None, False, id="preflight_timeout"),
        pytest.param(2, True, id="nonzero_with_stdout"),
    ],
)
def test_auth_command_failure_output_preserves_probe_and_redacts_reason(
    monkeypatch, capsys, tmp_path, auth_command_failure_output_boundary,
    exit_code, produced_a_token,
):
    """Exercise main -> probe -> _record -> _emit without constructing a runtime."""
    install, calls = auth_command_failure_output_boundary
    token = "eyJhbGciOiJSUzI1NiJ9.eyJhdWQiOiJodHRwcyJ9.c2lnbmF0dXJl"
    raw_reason = (
        f"failed for {PROJECT_ENDPOINT} resource {ACCOUNT.upper()} project {PROJECT}; "
        f"token {token}; Authorization: Bearer synthetic-access-token"
    )
    auth_probe = _probe(
        exit_code=exit_code, produced_a_token=produced_a_token, reason=raw_reason,
    )
    fake = install(auth_probe)
    out = tmp_path / "diagnostic.json"
    assert not out.exists()

    code, record = _run(
        ["--deployment", DEPLOYMENT, "--send-request", "--timeout", "120", "--out", str(out)],
        ROUTED, monkeypatch, capsys,
    )

    written = out.read_text(encoding="utf-8")
    assert json.loads(written) == record
    assert code == 1
    assert record["schema"] == SCHEMA
    assert record["verdict"] == VERDICT_AUTH_COMMAND_FAILED
    assert record["provider_answered"] is False
    observed = record["observed"]
    assert observed["thread_started"] is False
    assert observed["turn_sent"] is False
    assert observed["usage"] is None
    assert observed["auth_command"] == {
        **auth_probe.as_record(), "reason": build_redactor(ROUTED)(raw_reason),
    }
    assert observed["auth_command"]["ran"] is True
    assert observed["auth_command"]["ok"] is False
    assert observed["auth_command"]["exit_code"] == exit_code
    assert observed["auth_command"]["produced_a_token"] is produced_a_token
    for value in (ENDPOINT, PROJECT_ENDPOINT, ACCOUNT, PROJECT, token, "synthetic-access-token"):
        assert value.lower() not in written.lower()
    for marker in ("<url redacted>", "<name redacted>", "<token redacted>", "bearer <token redacted>"):
        assert marker in observed["auth_command"]["reason"]
    assert auth_probe.reason == raw_reason
    assert fake.timeout == 120
    assert len(fake.workspaces) == 1
    assert not fake.workspaces[0].root.exists()
    assert not any(calls.values()), calls


def test_auth_command_failure_output_does_not_invent_an_unrun_auth_failure(
    monkeypatch, capsys, tmp_path, auth_command_failure_output_boundary,
):
    """ran=False retains its meaning; a synthetic runtime stop remains separate."""
    install, calls = auth_command_failure_output_boundary
    auth_probe = _probe(
        ran=False, exit_code=None, produced_a_token=False, reason=None,
        azure_config_dir=None,
    )
    fake = install(auth_probe)
    runtime_boundary = []

    def unavailable(workspace):
        runtime_boundary.append(workspace)
        raise RuntimeError("synthetic runtime unavailable; no process started")

    fake.open_runtime = unavailable
    out = tmp_path / "diagnostic.json"
    code, record = _run(
        ["--deployment", DEPLOYMENT, "--send-request", "--out", str(out)],
        ROUTED, monkeypatch, capsys,
    )

    assert code == 1
    assert json.loads(out.read_text(encoding="utf-8")) == record
    assert record["verdict"] == VERDICT_RUNTIME_UNAVAILABLE
    assert record["provider_answered"] is False
    assert record["observed"]["auth_command"] == auth_probe.as_record()
    assert record["observed"]["error"]["stage"] == "runtime"
    assert record["observed"]["thread_started"] is False
    assert record["observed"]["turn_sent"] is False
    assert record["observed"]["usage"] is None
    assert len(fake.workspaces) == 1
    assert runtime_boundary == fake.workspaces
    assert not fake.workspaces[0].root.exists()
    assert not any(calls.values()), calls


def test_the_free_plan_says_whether_the_sign_in_can_mint(monkeypatch, capsys):
    code, record = _run(["--deployment", DEPLOYMENT], ROUTED, monkeypatch, capsys)
    assert code == 0
    assert record["verdict"] == VERDICT_NOT_SENT
    assert record["observed"]["turn_sent"] is False
    assert record["observed"]["auth_command"] == STUB_AUTH_PROBE
    assert "costs nothing" in record["note"]


def test_a_sign_in_that_cannot_mint_still_leaves_the_plan_green(
    monkeypatch, capsys
):
    """The free step reports; it does not gate.

    A red plan would be read as "the diagnostic broke", and the thing it is
    reporting is the opposite: it worked, and the answer is no.
    """
    failed = _probe(
        exit_code=1,
        produced_a_token=False,
        reason="codex-azure-token: could not acquire an access token",
    ).as_record()
    code, record = _run(
        ["--deployment", DEPLOYMENT], ROUTED, monkeypatch, capsys, auth_probe=failed
    )
    assert code == 0
    assert record["verdict"] == VERDICT_NOT_SENT
    assert record["observed"]["auth_command"]["ok"] is False


def test_a_preflight_that_could_not_run_at_all_leaves_the_field_empty(
    monkeypatch, capsys
):
    """``null`` is "not asked", and it must not be confused with "asked, no"."""
    code, record = _run(
        ["--deployment", DEPLOYMENT], ROUTED, monkeypatch, capsys, auth_probe=None
    )
    assert code == 0
    assert record["observed"]["auth_command"] is None
    assert "costs nothing" not in record["note"]


def test_a_preflight_that_raised_is_swallowed_rather_than_reported(monkeypatch):
    """A host without the pinned runtime keeps getting the plan it used to get.

    The plan ran on every host before this was added, and the only acceptable
    way to add a step that cannot run everywhere is for the places it cannot
    run to be unchanged by it.
    """
    import core.codex_runner as runner_module
    import scripts.diagnose_codex_foundry_connection as module

    def _explode(*args, **kwargs):
        raise RuntimeError("no runtime here")

    monkeypatch.setattr(runner_module, "CodexAgentRunner", _explode)
    assert module._plan_auth_command(_settings()) is None


def test_the_workspace_the_preflight_opened_is_cleaned_up(monkeypatch):
    """Otherwise a plan leaves a directory behind every time it is run."""
    import core.codex_runner as runner_module
    import scripts.diagnose_codex_foundry_connection as module

    fake = _FakeRunner(_probe())
    monkeypatch.setattr(runner_module, "CodexAgentRunner", fake)
    record = module._plan_auth_command(_settings())

    assert record["ok"] is True
    assert fake.verify_runtime is False, (
        "the preflight needs the settings and a workspace, not the Codex "
        "binary, and requiring the binary would make the free plan stop "
        "running on hosts where it used to run"
    )
    assert len(fake.workspaces) == 1
    assert not os.path.exists(fake.workspaces[0].workspace)


def test_what_the_sign_in_said_is_redacted_like_every_other_message(monkeypatch):
    """``reason`` is a subprocess's words, and this artifact is published.

    The command's own failure line is short and safe, but it is not the only
    line that can reach that field, and every other runtime message in this
    script goes through the redactor before it is written down.
    """
    import core.codex_runner as runner_module
    import scripts.diagnose_codex_foundry_connection as module

    for name, value in ROUTED.items():
        monkeypatch.setenv(name, value)
    talkative = _probe(
        exit_code=1,
        produced_a_token=False,
        reason=(
            f"failed for https://{ACCOUNT}.services.ai.azure.com/ as {ACCOUNT}"
        ),
    )
    monkeypatch.setattr(runner_module, "CodexAgentRunner", _FakeRunner(talkative))

    record = module._plan_auth_command(_settings())

    assert ACCOUNT not in json.dumps(record)
    assert "<url redacted>" in record["reason"]
    assert "<name redacted>" in record["reason"]


# ── The workflow that runs it ───────────────────────────────────────────────
#
# The script's own discipline is checked above. This section checks the one
# place it is actually invoked, because a careful script called carelessly is
# not careful.


WORKFLOW_PATH = Path("../.github/workflows/codex-foundry-connection-diagnostic.yml")


def _workflow() -> tuple[str, dict]:
    text = WORKFLOW_PATH.read_text(encoding="utf-8")
    return text, yaml.safe_load(text)


def _steps() -> dict:
    _text, parsed = _workflow()
    job = parsed["jobs"]["diagnose"]
    return {step["name"]: step for step in job["steps"] if step.get("name")}


#: What the #810 placement guard adds right after ``always()`` in each status
#: step, so a runner refused for being outside Azure runs none of them.
PLACED = " && steps.placement.outcome == 'success'"


def _unplaced(condition: str) -> str:
    """A status step's condition without its one placement suffix, which must be there."""
    assert condition.count(PLACED) == 1 and condition.startswith("always()" + PLACED), condition
    return condition.replace(PLACED, "", 1)


def test_the_workflow_exists_and_only_a_person_can_start_it():
    _text, parsed = _workflow()
    triggers = parsed.get("on", parsed.get(True))
    assert set(triggers) == {"workflow_dispatch"}
    assert triggers["workflow_dispatch"]["inputs"]["deployment"]["required"] is True
    assert "default" not in triggers["workflow_dispatch"]["inputs"]["deployment"]


def test_sending_is_off_unless_it_is_asked_for():
    """The costed path is opt-in in the workflow as well as in the script.

    Two independent defaults rather than one, because the flag and the input
    are edited by different hands at different times.
    """
    _text, parsed = _workflow()
    triggers = parsed.get("on", parsed.get(True))
    assert triggers["workflow_dispatch"]["inputs"]["send_request"]["default"] is False
    send = _steps()["Send the one turn"]
    assert "inputs.send_request" in send["if"]
    assert "--send-request" in send["run"]


def test_only_the_step_that_was_asked_to_send_passes_that_flag():
    for name, step in _steps().items():
        if name == "Send the one turn":
            continue
        assert "--send-request" not in step.get("run", ""), name


def test_the_workflow_never_asks_for_a_variable_that_would_name_the_resource():
    """A repository variable is reprinted verbatim in the step's env header.

    So the two that carry the account and project names are not requested
    anywhere in this file — not to redact with, not to verify with. The script
    recovers what it needs from the endpoint secret, which Actions does mask.
    """
    text, _parsed = _workflow()
    assert "AZURE_AI_EXPECTED_PROJECT_ACCOUNT" not in text
    assert "AZURE_AI_EXPECTED_PROJECT_NAME" not in text
    assert "AZURE_AI_EXPECTED_DIRECT_ACCOUNT" not in text
    assert "AZURE_AI_EXPECTED_LEGACY_ACCOUNT" not in text


def test_the_request_is_planned_before_it_can_be_sent():
    steps = list(_steps())
    assert steps.index("Fix the request before anything is sent") < steps.index(
        "Send the one turn"
    )


def test_the_run_is_pinned_to_one_resource_by_a_hash_that_is_safe_to_print():
    """The identity check that does not cost a public account name.

    ``AZURE_AI_REQUIRE_EXPECTED_IDENTITIES`` would do this by comparing against
    a repository variable, which cannot be read without printing it. A sha256
    of the host answers the same question — is this the resource we mean — and
    is safe to write into a public workflow file.
    """
    _text, parsed = _workflow()
    assert "EXPECTED_HOST_FINGERPRINT" in parsed["jobs"]["diagnose"]["env"]
    check = _steps()["Confirm the plan is about the resource this job is pinned to"]
    assert "endpoint_host_fingerprint" in check["run"]
    assert "exit 1" in check["run"]


# ── That the pin is a gate and not a note ───────────────────────────────────
#
# The test above passed for as long as the fingerprint was empty, because it
# asks whether the key exists and whether the word `exit 1` occurs somewhere
# in the step. Both were true of a step that let an unpinned send straight
# through: the empty branch printed a NOTE and `exit 0`, and the only thing
# standing between that and a paid request was an input a person had already
# said yes to.
#
# So these run the step's own script instead of reading it. The four states
# that matter are (empty, mismatch, match) x (dry, send), and the shell is the
# only thing that knows which of them stops.

CONFIRM_STEP = "Confirm the plan is about the resource this job is pinned to"


def _run_confirm(tmp_path, *, expected: str, measured: str, send_request: str):
    """Execute the confirm step's shell against a planted plan file.

    The plan path is the one substitution: everything else — the branches, the
    comparison, the exit codes, the line that writes the go-ahead — is the
    workflow's own text, so an edit to the workflow is what these assert on.
    """
    script = _steps()[CONFIRM_STEP]["run"].replace(
        "/tmp/codex-foundry-plan.json", str(tmp_path / "plan.json")
    )
    (tmp_path / "plan.json").write_text(
        json.dumps({"settings": {"endpoint_host_fingerprint": measured}}),
        encoding="utf-8",
    )
    github_output = tmp_path / "github_output"
    github_output.write_text("", encoding="utf-8")
    proc = subprocess.run(
        ["bash", "-c", script],
        env={
            "PATH": os.environ["PATH"],
            "EXPECTED_HOST_FINGERPRINT": expected,
            "SEND_REQUEST": send_request,
            "GITHUB_OUTPUT": str(github_output),
        },
        capture_output=True,
        text=True,
    )
    return proc, github_output.read_text(encoding="utf-8")


PINNED = "sha256:69057d59166a82e3"


def test_the_fingerprint_is_actually_pinned_and_shaped_like_a_fingerprint():
    """An empty value is the state this whole section exists to forbid."""
    _text, parsed = _workflow()
    pinned = parsed["jobs"]["diagnose"]["env"]["EXPECTED_HOST_FINGERPRINT"]
    assert pinned, "EXPECTED_HOST_FINGERPRINT must not be empty"
    assert re.fullmatch(r"sha256:[0-9a-f]{16}", pinned), pinned
    assert pinned == PINNED


def test_an_empty_fingerprint_refuses_a_run_that_was_asked_to_send(tmp_path):
    """The defect, pinned as a test.

    Nothing is compared when the expected value is empty, so a send would be a
    paid request to whatever the endpoint secret points at that day. That is
    the one combination that must not reach the next step.
    """
    proc, output = _run_confirm(
        tmp_path, expected="", measured=PINNED, send_request="true"
    )
    assert proc.returncode != 0
    assert "FATAL" in proc.stdout
    assert "confirmed" not in output


def test_an_empty_fingerprint_still_lets_a_dry_run_discover_it(tmp_path):
    """Because that is how the value gets found in the first place.

    Refusing here too would make the pin unbootstrappable: the fingerprint is
    only knowable by running the plan against the real secret. A dry run sends
    nothing, so tolerating it costs nothing.
    """
    proc, output = _run_confirm(
        tmp_path, expected="", measured=PINNED, send_request="false"
    )
    assert proc.returncode == 0
    assert "NOTE" in proc.stdout
    assert "confirmed" not in output


@pytest.mark.parametrize("send_request", ["true", "false"])
def test_a_mismatch_refuses_whether_or_not_a_send_was_asked_for(
    tmp_path, send_request
):
    """A repointed secret is a finding even on a free run."""
    proc, output = _run_confirm(
        tmp_path,
        expected=PINNED,
        measured="sha256:0000000000000000",
        send_request=send_request,
    )
    assert proc.returncode != 0
    assert "FATAL" in proc.stdout
    assert "confirmed" not in output


def test_only_a_full_match_writes_the_go_ahead(tmp_path):
    proc, output = _run_confirm(
        tmp_path, expected=PINNED, measured=PINNED, send_request="true"
    )
    assert proc.returncode == 0
    assert "resource=pinned" in proc.stdout
    assert "confirmed=yes" in output


def test_the_measured_value_is_printed_on_every_path(tmp_path):
    """Whatever it decides, it says what it saw.

    The pin was recoverable in the first place only because the step printed
    the measurement before judging it, and the next repointing will need the
    same.
    """
    for expected, measured, send in (
        ("", PINNED, "false"),
        (PINNED, "sha256:0000000000000000", "false"),
        (PINNED, PINNED, "true"),
    ):
        proc, _output = _run_confirm(
            tmp_path, expected=expected, measured=measured, send_request=send
        )
        assert f"measured host fingerprint: {measured}" in proc.stdout


def test_the_send_needs_the_confirmation_and_not_only_the_input():
    """Defence in depth against the next edit of the step above.

    `confirmed` is written on the matched path alone. Gating the request on it
    as well as on the person's input means that softening one of the refusals
    back into an `exit 0` — which is exactly what used to be there — still does
    not buy a request.
    """
    send = _steps()["Send the one turn"]
    assert "steps.pinned.outputs.confirmed" in send["if"]
    assert "inputs.send_request" in send["if"]
    assert _steps()[CONFIRM_STEP]["id"] == "pinned"


def test_the_workflow_runs_on_the_host_where_the_sandbox_starts():
    """24.04 is the selected target; its pre-call sandbox proof is mandatory."""
    _text, parsed = _workflow()
    assert parsed["jobs"]["diagnose"]["runs-on"] == "ubuntu-24.04"


def test_the_python_matches_the_one_the_licence_check_pins():
    setup = _steps()["Setup Python"]
    assert setup["with"]["python-version"] == "3.10.12"


def test_every_action_is_pinned_to_a_commit():
    text, _parsed = _workflow()
    for use in re.findall(r"uses:\s*(\S+)", text):
        assert re.search(r"@[0-9a-f]{40}\Z", use), use


def test_it_signs_in_as_the_identity_the_paid_runs_use():
    """Otherwise a green answer is about somebody else's token.

    Blocker (a) is that *this* identity's token has never been accepted. A
    probe authenticated as anything else could not settle it.
    """
    login = _steps()["Azure Login (OIDC)"]
    assert login["uses"].startswith("azure/login@")
    assert login["with"]["client-id"] == "${{ secrets.AZURE_CLIENT_ID }}"
    _text, parsed = _workflow()
    assert parsed["permissions"]["id-token"] == "write"
    assert parsed["permissions"]["contents"] == "read"


def test_it_runs_from_the_reviewed_branch_only():
    _text, parsed = _workflow()
    assert parsed["jobs"]["diagnose"]["if"] == "github.ref == 'refs/heads/main'"


def test_two_paid_runs_cannot_overlap():
    _text, parsed = _workflow()
    assert parsed["concurrency"]["cancel-in-progress"] is False


def test_the_script_the_workflow_runs_is_in_the_repository():
    """Asks git, not the allowlist, because the allowlist is what goes stale.

    ``batch-runner/scripts/*`` is ignored with a ``!`` list of exceptions. A
    file missing from that list is skipped by ``git add`` without a word, and
    the first sign of it is a job calling a path the checkout does not have.
    """
    text, _parsed = _workflow()
    referenced = set(re.findall(r"scripts/[A-Za-z0-9_./-]+\.py", text))
    assert "scripts/diagnose_codex_foundry_connection.py" in referenced
    for relative in sorted(referenced):
        path = Path(relative)
        assert path.exists(), relative
        tracked = subprocess.run(
            ["git", "ls-files", "--error-unmatch", "--", str(path)],
            cwd=Path.cwd(),
            capture_output=True,
            text=True,
        )
        assert tracked.returncode == 0, (
            f"the workflow runs {relative}, but git is not tracking it, so a "
            "clone does not have it and the job cannot run. Add a '!' line for "
            f"it in .gitignore. git said: {tracked.stderr.strip()!r}"
        )


def _redaction_check() -> str:
    """The leak check's script, selected by the step's id.

    This used to be "the first step containing a heredoc", which was true right
    up until a second heredoc step was added ahead of it — at which point every
    test below silently changed subject and started asserting redaction rules
    about a step that has none. Pin it to the id.
    """
    for step in _steps().values():
        if step.get("id") == "leak_check":
            run = step.get("run", "")
            return run.split("<<'PY'", 1)[1].split("\nPY", 1)[0]
    raise AssertionError("the workflow has no redaction check")


def _run_redaction_check(tmp_path, plan, endpoint=None):
    script = tmp_path / "check.py"
    plan_path = tmp_path / "plan.json"
    if plan is not None:
        plan_path.write_text(json.dumps(plan), encoding="utf-8")
    # Every path the check reads has to point somewhere this test owns.
    # Left alone they read whatever a real dispatch happened to leave in /tmp
    # on this machine, which would make the result depend on it. Rewritten by
    # pattern rather than one at a time, so a path added to the check later
    # cannot quietly reintroduce that.
    body = re.sub(
        r'"/tmp/(codex-foundry-[a-z-]+\.json)"',
        lambda match: json.dumps(str(tmp_path / f"absent-{match.group(1)}")),
        _redaction_check(),
    ).replace(
        json.dumps(str(tmp_path / "absent-codex-foundry-plan.json")),
        json.dumps(str(plan_path)),
    )
    assert "/tmp/codex-foundry" not in body, "a checked path still reads real /tmp"
    script.write_text(body, encoding="utf-8")
    environment = dict(os.environ)
    environment["FOUNDRY_PROJECT_ENDPOINT"] = endpoint or PROJECT_ENDPOINT
    return subprocess.run(
        [sys.executable, str(script)],
        capture_output=True,
        text=True,
        env=environment,
        # The step runs from the repository root, and the check reads a file
        # out of the checkout. Running it from anywhere else would test a
        # different program.
        cwd=Path("..").resolve(),
    )


CLEAN_RECORD = {
    # The check picks its rules by schema and refuses a record whose schema it
    # does not know, so a stand-in without one is not a stand-in for anything.
    "schema": SCHEMA,
    "observed": {"tool_execution_observed": False},
    "settings": {"endpoint_host_fingerprint": "sha256:0123456789abcdef"},
}


def test_the_workflows_own_check_passes_a_clean_record(tmp_path):
    result = _run_redaction_check(tmp_path, CLEAN_RECORD)
    assert result.returncode == 0, result.stdout + result.stderr
    assert "record=clean" in result.stdout


@pytest.mark.parametrize(
    "label,record",
    [
        (
            "the account name",
            {
                "schema": SCHEMA,
                "observed": {"tool_execution_observed": False},
                "note": f"account {ACCOUNT} refused the request",
            },
        ),
        (
            "the project name",
            {
                "schema": SCHEMA,
                "observed": {"tool_execution_observed": False},
                "note": f"project {PROJECT} is not visible",
            },
        ),
        (
            "a url",
            {
                "schema": SCHEMA,
                "observed": {"tool_execution_observed": False},
                "note": "POST https://elsewhere.example/responses failed",
            },
        ),
        (
            "a token",
            {
                "schema": SCHEMA,
                "observed": {"tool_execution_observed": False},
                "note": "eyJhbGciOiJSUzI1NiJ9.eyJhdWQiOiJodHRwcyJ9",
            },
        ),
        (
            "a claim of tool execution",
            {"schema": SCHEMA, "observed": {"tool_execution_observed": True}},
        ),
    ],
)
def test_the_workflows_own_check_catches_what_must_not_be_published(
    tmp_path, label, record
):
    """The script redacts; this is the step that checks it did.

    Held here rather than only in the workflow so the check itself cannot rot
    into a step that greps for nothing and reports clean.

    Each record carries a schema the check recognises, so what catches it is
    the rule named in the label. Without one they would all be caught by the
    unknown-schema rule instead and every case here would pass while testing
    nothing.
    """
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, f"{label} was not caught: {result.stdout}"


def test_a_record_whose_schema_the_check_does_not_know_is_refused(tmp_path):
    """Fail closed. A check written for one record vouches only for that one.

    The rules differ per schema -- a free probe must say it sent nothing, the
    paid one must say it sent something -- so there is no rule left to apply
    to a shape the check has never heard of. Passing it would mean reporting
    clean on the strength of checks that were never run against it.
    """
    result = _run_redaction_check(
        tmp_path, {"schema": "something_new/1", "observed": {}}
    )
    assert result.returncode == 1
    assert "no check here" in result.stdout


def _sweep_record(**overrides):
    """The closing sweep's record, in the shape the check reads it."""
    return {
        "schema": CLOSING_SWEEP_SCHEMA,
        "inference_requested": True,
        "requests_planned": 9,
        "requests_sent": 9,
        **overrides,
    }


def test_the_check_knows_the_closing_sweeps_schema(tmp_path):
    result = _run_redaction_check(tmp_path, _sweep_record())
    assert result.returncode == 0, result.stdout + result.stderr
    assert "record=clean" in result.stdout


def test_the_closing_sweep_may_not_deny_that_it_bought_anything(tmp_path):
    """It sends nine paid requests, so `false` here is the worst lie available.

    A paid record that claims to be free is one a reader skips, which is how a
    spend goes unnoticed. Required to be `true`, not merely allowed to be.
    """
    result = _run_redaction_check(
        tmp_path, _sweep_record(inference_requested=False)
    )
    assert result.returncode == 1, result.stdout
    assert "denies sending a request" in result.stdout


def test_a_closing_sweep_that_sent_more_than_it_planned_is_caught(tmp_path):
    """Nine ceilings, and this is the check that they held."""
    result = _run_redaction_check(tmp_path, _sweep_record(requests_sent=11))
    assert result.returncode == 1, result.stdout
    assert "more requests than it planned" in result.stdout


def test_a_run_with_no_record_is_not_reported_as_clean(tmp_path):
    """The check runs on failure too, and "clean" about nothing is a lie."""
    result = _run_redaction_check(tmp_path, None)
    assert result.returncode == 0
    assert "record=clean" not in result.stdout
    assert "no record exists" in result.stdout


# ── The check against the record that actually gets written ─────────────────
#
# Everything above feeds the check hand-made dictionaries. That is how a real
# plan came to be rejected by it: the plan carries the Entra token scope, which
# is a URL, and the rule was "any URL at all". Nothing had leaked — the scope
# is a tenant-independent constant already sitting in this public repository's
# source — but the run failed, and the upload step ran anyway, which is the
# defect that actually mattered.


def _real_record(**setting_overrides):
    """The record the script builds, not a stand-in shaped like one."""
    return _record(
        verdict=VERDICT_NOT_SENT,
        description=describe_settings(_settings(**setting_overrides)),
        observed=_empty_observation(),
        note="planned only; no request was sent",
    )


def test_the_check_passes_the_record_the_script_actually_writes(tmp_path):
    """The regression. A hand-made record is not the thing being published."""
    result = _run_redaction_check(tmp_path, _real_record())
    assert result.returncode == 0, result.stdout + result.stderr
    assert "record=clean" in result.stdout


def test_the_check_passes_a_record_carrying_the_sign_ins_answer(tmp_path):
    """The auth block is new, and this check is what stands between it and a
    public artifact — including the home directory the sign-in was found in."""
    record = _real_record()
    record["observed"]["auth_command"] = _probe(
        exit_code=1,
        produced_a_token=False,
        reason="codex-azure-token: could not acquire an access token",
        azure_config_dir="/home/runner/.azure",
    ).as_record()
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 0, result.stdout + result.stderr


def test_the_one_url_allowed_through_is_the_repositorys_own_constant():
    """Not a string in the workflow file — the constant, read from source.

    Written into the workflow instead, the exception would keep passing after
    somebody pointed the scope at a resource-specific audience, which is
    exactly the case a URL rule exists to catch.
    """
    from core.azure_ai_clients import DIRECT_TOKEN_SCOPE

    check = _redaction_check()
    assert "DIRECT_TOKEN_SCOPE" in check
    assert "batch-runner/core/azure_ai_clients.py" in check
    assert DIRECT_TOKEN_SCOPE not in check, (
        "the allowed URL is written into the workflow, so changing the "
        "constant no longer changes what the check allows"
    )


def test_a_scope_pointing_somewhere_else_is_still_caught(tmp_path):
    record = _real_record()
    record["settings"]["auth"]["scope"] = "https://elsewhere.example/.default"
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_a_second_url_beside_the_allowed_one_is_caught(tmp_path):
    """The allowance is for one string, not for the presence of that string."""
    record = _real_record()
    record["note"] = "POST https://elsewhere.example/responses failed"
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_a_scope_that_names_the_resource_is_caught_by_the_other_rule(tmp_path):
    """Two independent rules, so neither has to be the whole answer.

    If the constant itself became resource-specific, the URL rule would allow
    it — it allows whatever the constant says. The needle search does not.
    """
    record = _real_record()
    record["settings"]["auth"]["scope"] = f"https://{ACCOUNT}.example/.default"
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_an_unreadable_source_refuses_rather_than_allowing_every_url(tmp_path):
    """Fail closed. The check cannot establish what is allowed, so nothing is."""
    script = tmp_path / "check.py"
    plan_path = tmp_path / "plan.json"
    plan_path.write_text(json.dumps(_real_record()), encoding="utf-8")
    body = _redaction_check().replace(
        '"/tmp/codex-foundry-plan.json"', json.dumps(str(plan_path))
    ).replace(
        '"/tmp/codex-foundry-connection.json"',
        json.dumps(str(tmp_path / "absent.json")),
    )
    script.write_text(body, encoding="utf-8")
    environment = dict(os.environ)
    environment["FOUNDRY_PROJECT_ENDPOINT"] = ENDPOINT
    result = subprocess.run(
        [sys.executable, str(script)],
        capture_output=True,
        text=True,
        env=environment,
        cwd=tmp_path,  # no checkout here, so the source file is not readable
    )
    assert result.returncode == 1
    assert "FATAL" in result.stdout


# ── A rejected record does not get published ────────────────────────────────


def test_every_record_that_is_checked_is_also_uploaded_and_the_reverse():
    """The two lists are written separately, so they can drift apart.

    Both directions are failures and they are different ones. A record checked
    but not uploaded is evidence that was paid for and thrown away. A record
    uploaded but not checked is the one this job publishes without looking at
    it -- on a public repository, which is the whole reason the check exists.
    """
    steps = _steps()
    checked = set(
        re.findall(
            r"/tmp/codex-foundry-[a-z-]+\.json",
            steps["Confirm the record names no resource and carries no token"]["run"],
        )
    )
    # The reservation is a receipt-bound sidecar, not another probe schema.
    # Require both its exact validator call and orphan refusal before adding
    # it to the checked set; the real check is exercised with tampered files.
    check = _redaction_check()
    assert "verify_sol_diagnostic_reservation(Path(path).parent, record[\"settings\"], budget)" in check
    assert '"codex-foundry-sol-diagnostic-reservation.json") and not diagnostic_budget_checked' in check
    checked.add("/tmp/codex-foundry-sol-diagnostic-reservation.json")
    # Astra's reservation is the same kind of sidecar, with its own validator.
    assert "verify_astra_diagnostic_reservation(Path(path).parent, record[\"settings\"], budget)" in check
    assert '"codex-foundry-astra-diagnostic-reservation.json") and not astra_budget_checked' in check
    checked.add("/tmp/codex-foundry-astra-diagnostic-reservation.json")
    uploaded = set(
        re.findall(
            r"/tmp/codex-foundry-[a-z-]+\.json",
            steps["Keep the record"]["with"]["path"],
        )
    )
    assert checked, "the check reads no record at all"
    assert checked == uploaded, (
        f"only checked: {sorted(checked - uploaded)}; "
        f"only uploaded: {sorted(uploaded - checked)}"
    )


def test_every_record_a_step_writes_is_one_of_those():
    """And the list is the records the job can actually produce, not a subset.

    A new probe whose `--out` nobody added to the two lists above writes a file
    that is neither checked nor kept, and the run still goes green.
    """
    steps = _steps()
    written = set()
    for name, step in steps.items():
        if name.startswith(("Confirm the record", "Keep the record")):
            continue
        written.update(
            re.findall(r"--out (/tmp/codex-foundry-[a-z-]+\.json)", step.get("run", ""))
        )
    checked = set(
        re.findall(
            r"/tmp/codex-foundry-[a-z-]+\.json",
            steps["Confirm the record names no resource and carries no token"]["run"],
        )
    )
    assert written, "no step writes a record"
    assert written <= checked, sorted(written - checked)


def test_a_record_the_check_rejected_is_not_uploaded():
    """The defect the first real dispatch found.

    The check failed, and ``Keep the record`` uploaded the record anyway,
    because it was ``if: always()``. On a public repository an artifact is
    world-readable the moment it exists, and deleting it afterwards is a
    different fact from never having uploaded it. Nothing had leaked that
    time. The step ordering was the reason it did not matter, and step
    ordering is not a control.
    """
    steps = _steps()
    guard = steps["Confirm the record names no resource and carries no token"]
    assert guard.get("id"), "the guard has no id, so nothing can depend on it"
    upload = steps["Keep the record"]
    condition = upload["if"]
    assert guard["id"] in condition, condition


def test_a_check_that_never_ran_does_not_read_as_one_that_passed():
    """`== 'success'`, not `!= 'failure'`.

    A skipped step's conclusion is neither, and under the looser test an
    unrun check would let the upload through — which is the failure mode
    this whole gate exists to remove, arriving by a different door.
    """
    upload = _steps()["Keep the record"]
    assert "== 'success'" in upload["if"], upload["if"]
    assert "!=" not in upload["if"], upload["if"]


def test_the_upload_still_happens_when_something_else_failed():
    """A record of a run that broke is the point of the run.

    The gate is on the redaction check's own verdict, not on the job's, and
    the check runs under `always()` — so a job that died at the request step
    still publishes the record saying so, provided that record is clean.
    """
    guard = _steps()["Confirm the record names no resource and carries no token"]
    assert _unplaced(guard["if"]) == "always()", guard["if"]
    upload = _steps()["Keep the record"]
    assert _unplaced(upload["if"]).startswith("always()"), upload["if"]


def test_a_redacted_failure_record_is_the_kind_that_gets_published(tmp_path):
    """The other half of the gate, as behaviour rather than as a condition.

    Refusing to publish a rejected record is only safe if an *honest* failure
    record still passes. A run that was refused by the provider writes its
    reason through the redactor, and that record is the entire product of the
    run — a gate that swallowed it would trade one silent failure for
    another.
    """
    redact = build_redactor({"FOUNDRY_PROJECT_ENDPOINT": PROJECT_ENDPOINT})
    record = _record(
        verdict=VERDICT_AUTHENTICATION_REJECTED,
        description=describe_settings(_settings()),
        observed={
            **_empty_observation(),
            "thread_started": True,
            "turn_sent": True,
            "turn_status": "failed",
            "error": {
                "name": "unauthorized",
                "http_status": 401,
                "message": redact(
                    f"401 from {PROJECT_ENDPOINT} for project {PROJECT}"
                ),
            },
        },
        note="the deployment refused the token",
    )
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 0, result.stdout + result.stderr
    assert "record=clean" in result.stdout


def test_an_unredacted_failure_record_is_the_kind_that_does_not(tmp_path):
    """The same record with the redactor left out. This is what must not ship."""
    record = _record(
        verdict=VERDICT_AUTHENTICATION_REJECTED,
        description=describe_settings(_settings()),
        observed={
            **_empty_observation(),
            "turn_sent": True,
            "error": {"message": f"401 from {ENDPOINT} for project {PROJECT}"},
        },
        note=None,
    )
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_the_endpoint_itself_is_caught_if_it_ever_replaces_the_fingerprint(
    tmp_path,
):
    """The field designed to carry a hash, carrying the thing it stands for."""
    record = _real_record()
    record["settings"]["endpoint_host_fingerprint"] = ENDPOINT
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_a_token_inside_the_real_record_is_caught(tmp_path):
    """A JWT reaching the record is the failure the fingerprint cannot help with."""
    record = _real_record()
    record["observed"]["error"] = {
        "message": "eyJhbGciOiJSUzI1NiJ9.eyJhdWQiOiJodHRwcyJ9.c2ln"
    }
    result = _run_redaction_check(tmp_path, record)
    assert result.returncode == 1, result.stdout


def test_withholding_the_record_is_said_out_loud():
    """A missing artifact reads as "the run did not get that far"."""
    steps = _steps()
    guard = steps["Confirm the record names no resource and carries no token"]
    withheld = steps["Say that the record was withheld"]
    assert guard["id"] in withheld["if"]
    assert "GITHUB_STEP_SUMMARY" in withheld["run"]


def test_the_two_gates_cover_every_case_between_them():
    """One publishes, one explains, and no conclusion falls through both."""
    steps = _steps()
    upload = _unplaced(steps["Keep the record"]["if"])
    withheld = _unplaced(steps["Say that the record was withheld"]["if"])
    assert upload.replace("==", "!=") == withheld, (
        f"the two conditions are not complements:\n  {upload}\n  {withheld}"
    )



# ── Reading the model's answer ──────────────────────────────────────────────
#
# There was no test here, and that is exactly how run 34461522053 came back
# saying `final_response_present: false` about a turn whose own stream had
# carried an `AgentMessageThreadItem`. The old reader asked the turn for a
# `final_response` attribute. The turn model has no such field and never did,
# so the answer was always the empty string and the record always said the
# model had been silent.
#
# These build real SDK objects rather than stand-ins. A stand-in with a
# `final_response` attribute is precisely the fiction that let the bug live.


def _agent_message(text, phase="final_answer", item_id="i1"):
    from openai_codex.generated.v2_all import AgentMessageThreadItem, MessagePhase

    return AgentMessageThreadItem(
        id=item_id,
        text=text,
        type="agentMessage",
        phase=None if phase is None else MessagePhase(phase),
    )


def _reasoning_item(item_id="r1"):
    from openai_codex.generated.v2_all import ReasoningThreadItem

    return ReasoningThreadItem(id=item_id, type="reasoning", summary=[])


def _turn(items, status="completed", items_view="full"):
    from openai_codex.generated.v2_all import ThreadItem, Turn, TurnItemsView, TurnStatus

    return Turn(
        id="turn-1",
        items=[ThreadItem(item) for item in items],
        status=TurnStatus(status),
        items_view=TurnItemsView[items_view],
    )


def test_the_two_fields_the_old_reader_asked_for_are_not_on_the_turn_model():
    """The bug in one assertion.

    Both names exist in the SDK -- on ``TurnResult`` in ``_run.py``, which is
    what ``core/codex_runner.py`` gets back and which is a different object from
    the ``Turn`` a completion notification carries. Reading one's field names
    off the other is silent: ``getattr`` returns the default and the record
    fills in a confident ``false``.
    """
    from openai_codex.generated.v2_all import Turn

    fields = set(Turn.model_fields)
    assert "final_response" not in fields
    assert "output_text" not in fields
    assert "items" in fields


def test_the_answer_is_read_out_of_the_turns_items():
    import scripts.diagnose_codex_foundry_connection as module

    turn = _turn([_reasoning_item(), _agent_message("CONNECTED")])
    assert module._final_text(turn) == ("CONNECTED", "turn_items")


def test_the_answer_is_read_from_the_stream_when_the_payload_did_not_carry_it():
    """``items_view`` may be ``notLoaded``. An unloaded payload is not a claim
    that nothing was said, and the stream is the record of what arrived."""
    import scripts.diagnose_codex_foundry_connection as module

    turn = _turn([], items_view="not_loaded")
    streamed = [_agent_message("CONNECTED")]
    assert module._final_text(turn, streamed) == ("CONNECTED", "stream_items")


def test_a_marked_final_answer_wins_over_an_unmarked_message():
    import scripts.diagnose_codex_foundry_connection as module

    turn = _turn(
        [
            _agent_message("CONNECTED", phase="final_answer", item_id="a"),
            _agent_message("thinking out loud", phase=None, item_id="b"),
        ]
    )
    assert module._final_text(turn)[0] == "CONNECTED"


def test_commentary_on_its_own_is_not_an_answer():
    """The SDK's rule, and it is the right one: commentary is the model talking
    about the work, not the work. Treating it as the answer would let a turn
    that never answered report a match."""
    import scripts.diagnose_codex_foundry_connection as module

    turn = _turn([_agent_message("let me check that", phase="commentary")])
    assert module._final_text(turn) == ("", None)


def test_a_turn_that_truly_said_nothing_still_reads_as_nothing():
    """The fix must not turn every completed turn into a present answer."""
    import scripts.diagnose_codex_foundry_connection as module

    assert module._final_text(_turn([_reasoning_item()]), []) == ("", None)


def test_whitespace_is_not_an_answer():
    import scripts.diagnose_codex_foundry_connection as module

    assert module._final_text(_turn([_agent_message("   \n ")]), []) == ("", None)


def test_our_reading_rule_matches_the_pinned_sdks_own():
    """``_select_final_answer`` is a copy of a private SDK function. This is
    what keeps the copy honest: if an SDK bump changes which message counts as
    the answer, this fails rather than the two quietly disagreeing."""
    import scripts.diagnose_codex_foundry_connection as module
    from openai_codex._run import _final_assistant_response_from_items
    from openai_codex.generated.v2_all import ThreadItem

    cases = [
        [],
        [_reasoning_item()],
        [_agent_message("only", phase=None)],
        [_agent_message("final", phase="final_answer")],
        [_agent_message("aside", phase="commentary")],
        [
            _agent_message("aside", phase="commentary", item_id="a"),
            _agent_message("final", phase="final_answer", item_id="b"),
        ],
        [
            _agent_message("final", phase="final_answer", item_id="a"),
            _agent_message("later unmarked", phase=None, item_id="b"),
        ],
        [
            _agent_message("first unmarked", phase=None, item_id="a"),
            _agent_message("second unmarked", phase=None, item_id="b"),
        ],
    ]
    for items in cases:
        wrapped = [ThreadItem(item) for item in items]
        assert module._select_final_answer(wrapped) == (
            _final_assistant_response_from_items(wrapped)
        ), f"the rules disagree on {[type(i).__name__ for i in items]}"


def _event(payload, method="codex/event"):
    from types import SimpleNamespace

    return SimpleNamespace(method=method, payload=payload)


def _item_completed(item, turn_id="turn-1"):
    from openai_codex.generated.v2_all import ItemCompletedNotification, ThreadItem

    return ItemCompletedNotification(
        completed_at_ms=0,
        item=ThreadItem(item),
        thread_id="thread-1",
        turn_id=turn_id,
    )


def test_the_stream_keeps_the_agent_messages_it_used_to_throw_away():
    import scripts.diagnose_codex_foundry_connection as module

    events = [
        _event(_item_completed(_reasoning_item())),
        _event(_item_completed(_agent_message("CONNECTED"))),
    ]
    summary, turn, extras = module.observe_stream(events, turn_id="turn-1")
    usage, thread_settings, agent_messages = extras
    assert [m.text for m in agent_messages] == ["CONNECTED"]
    assert summary["item_types"] == ["ReasoningThreadItem", "AgentMessageThreadItem"]


def test_an_item_from_another_turn_is_not_collected():
    """The turn id filter already governed the type list; the messages are held
    to the same rule, or a stray item would answer for a turn that did not."""
    import scripts.diagnose_codex_foundry_connection as module

    events = [_event(_item_completed(_agent_message("elsewhere"), turn_id="turn-9"))]
    _, _, extras = module.observe_stream(events, turn_id="turn-1")
    assert extras[2] == []


def test_the_published_summary_carries_no_answer_text():
    """The summary is what lands in `observed.streaming` in a world-readable
    artifact. What the record says about the answer is whether it arrived and
    whether it matched -- the text itself stays out."""
    import json

    import scripts.diagnose_codex_foundry_connection as module

    secret = "a-sentence-the-model-said"
    events = [_event(_item_completed(_agent_message(secret)))]
    summary, _, _ = module.observe_stream(events, turn_id="turn-1")
    assert secret not in json.dumps(summary)


# ── The opt-in native-only workflow contract ────────────────────────────────
# These execute the actual local shell/CLI/reporting boundaries. Condition
# routing below is a bounded YAML contract check, not a GitHub Actions run.

def _native_only_shell_env(**extra):
    return {
        "PATH": str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"],
        "PYTHONDONTWRITEBYTECODE": "1",
        **extra,
    }


def _native_only_argv(step, tmp_path):
    command = next(
        line.strip() for line in step["run"].replace("\\\n", "").splitlines()
        if line.strip().startswith("python3 scripts/diagnose_codex_foundry_connection.py ")
    )
    words = shlex.split(command)
    if "||" in words:
        words = words[:words.index("||")]
    assert words[:2] == ["python3", "scripts/diagnose_codex_foundry_connection.py"]
    return [
        DEPLOYMENT if word == "${DEPLOYMENT}" else
        # The prompt input's default; the tool probe has its own tests.
        "connectivity" if word == "${PROMPT}" else
        str(tmp_path / Path(word).name) if word.startswith("/tmp/codex-foundry-") else word
        for word in words[2:]
    ]


@pytest.mark.parametrize(
    "native_only,send_request,send_valid_request,send_closing_sweep",
    list(product((False, True), repeat=4)),
)
def test_native_only_all_flag_combinations_route_or_refuse_before_oidc(
    tmp_path, native_only, send_request, send_valid_request, send_closing_sweep,
):
    steps = _steps()
    guard = steps["Reject incompatible native-only inputs"]
    # Only the #810 placement guard comes before it.
    assert list(steps)[:2] == ["Refuse a runner outside Azure", guard["name"]]
    flags = dict(zip(
        ("native_only", "send_request", "send_valid_request", "send_closing_sweep"),
        (native_only, send_request, send_valid_request, send_closing_sweep),
    ))
    assert guard["env"] == {
        name.upper(): "${{ inputs." + name + " }}"
        for name in ("native_only", "send_valid_request", "send_closing_sweep")
    }
    result = subprocess.run(
        ["bash", "-c", guard["run"]], capture_output=True, text=True,
        env=_native_only_shell_env(**{k.upper(): str(v).lower() for k, v in flags.items()}),
    )
    refused = native_only and (send_valid_request or send_closing_sweep)
    assert result.returncode == int(refused), result.stdout + result.stderr
    if refused:
        assert "::error::native_only cannot be combined" in result.stdout
        return  # Ordinary success gating stops before checkout, setup and OIDC.

    # Evaluate only the successful-prior-step conjunctions used by these
    # actual commands. Unknown expression syntax fails, rather than assuming
    # a step runs. This does not emulate the Actions service or OIDC.
    terms = {f"inputs.{key}": value for key, value in flags.items()}
    terms["!inputs.native_only"] = not native_only
    terms["steps.pinned.outputs.confirmed == 'yes'"] = True
    invoked = []
    for step in steps.values():
        if "scripts/diagnose_codex_foundry_connection.py \\" not in step.get("run", ""):
            continue
        condition = step.get("if", "")
        assert "always()" not in condition
        if condition and not all(terms[term.strip()] for term in
                                 condition.removeprefix("${{").removesuffix("}}").split("&&")):
            continue
        argv = _native_only_argv(step, tmp_path)
        modes = [word for word in argv if word in {
            "--read-only-probe", "--auth-discriminator", "--transmission-sweep",
            "--valid-request", "--closing-sweep", "--send-request",
        }]
        invoked.append(modes[0] if modes else "plan")
    expected = ["plan"]
    if not native_only:
        expected += ["--read-only-probe", "--auth-discriminator", "--transmission-sweep"]
        if send_valid_request:
            expected += ["--valid-request"]
        if send_closing_sweep:
            expected += ["--closing-sweep"]
    if send_request:
        expected += ["--send-request"]
    assert invoked == expected


def test_native_only_retains_ref_identity_runtime_timeout_and_publication_gates():
    import scripts.diagnose_codex_foundry_connection as module

    text, parsed = _workflow()
    triggers = parsed.get("on", parsed.get(True))
    assert set(triggers) == {"workflow_dispatch"}
    inputs = triggers["workflow_dispatch"]["inputs"]
    for name in ("native_only", "send_request", "send_valid_request", "send_closing_sweep"):
        assert inputs[name]["type"] == "boolean"
        assert inputs[name]["default"] is False
    assert parsed["permissions"] == {"contents": "read", "id-token": "write"}
    assert parsed["concurrency"] == {
        "group": "codex-foundry-connection-diagnostic", "cancel-in-progress": False,
    }
    job = parsed["jobs"]["diagnose"]
    assert job["if"] == "github.ref == 'refs/heads/main'"
    assert job["runs-on"] == "ubuntu-24.04"
    assert job["timeout-minutes"] == 20
    assert job["env"]["EXPECTED_HOST_FINGERPRINT"] == PINNED
    steps = _steps()
    ordered = list(steps)
    required = [
        "Reject incompatible native-only inputs", "Check out", "Setup Python",
        "Refuse to continue unless the pinned runtime is installed", "Azure Login (OIDC)",
        "Verify Azure OIDC session identity", "Fix the request before anything is sent",
        CONFIRM_STEP, "Send the one turn",
        "Confirm the record names no resource and carries no token", "Keep the record",
    ]
    assert [ordered.index(name) for name in required] == sorted(ordered.index(name) for name in required)
    for name in required[1:7]:
        assert "if" not in steps[name]  # Prior failure must stop OIDC/native work.
    assert steps["Check out"]["with"]["persist-credentials"] is False
    assert steps["Setup Python"]["with"]["python-version"] == "3.10.12"
    expected_actions = {
        "Check out": "actions/checkout@fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09",
        "Setup Python": "actions/setup-python@5fda3b95a4ea91299a34e894583c3862153e4b97",
        "Azure Login (OIDC)": "azure/login@f5d393ae46f8fde4be8b75f32e3fc50e654ad0ca",
        "Keep the record": "actions/upload-artifact@043fb46d1a93c77aae656e7c1c64a875d1fc6a0a",
    }
    assert {name: steps[name]["uses"] for name in expected_actions} == expected_actions
    assert steps["Azure Login (OIDC)"]["with"] == {
        "client-id": "${{ secrets.AZURE_CLIENT_ID }}",
        "tenant-id": "${{ secrets.AZURE_TENANT_ID }}",
        "subscription-id": "${{ secrets.AZURE_SUBSCRIPTION_ID }}",
    }
    identity = steps["Verify Azure OIDC session identity"]
    assert "azure_oidc_identity_preflight.py --verify-session" in identity["run"]
    for suffix in ("CLIENT_ID", "TENANT_ID", "SUBSCRIPTION_ID"):
        assert identity["env"]["AZURE_AI_EXPECTED_" + suffix] == (
            "${{ vars.AZURE_AI_EXPECTED_" + suffix + " }}"
        )
    send = steps["Send the one turn"]
    assert send["if"] == "${{ inputs.send_request && steps.pinned.outputs.confirmed == 'yes' }}"
    assert send["env"] == steps["Fix the request before anything is sent"]["env"]
    assert send["env"]["AZURE_AI_ROUTE_PROFILE"] == "direct-v1"
    assert "--timeout" not in send["run"]
    assert module.DEFAULT_TIMEOUT_SECONDS == 120
    assert describe_settings(_settings())["retries"] == {
        "request_max_retries": 0, "stream_max_retries": 0,
    }
    assert describe_settings(_settings())["pinned"] == {
        "openai-codex": "0.147.0", "openai-codex-cli-bin": "0.147.0",
    }
    assert _unplaced(steps["Summary"]["if"]) == "always() && !inputs.native_only"
    assert _unplaced(steps["Native-only summary"]["if"]) == "always() && inputs.native_only"
    leak = steps["Confirm the record names no resource and carries no token"]
    assert _unplaced(leak["if"]) == "always()"
    upload = steps["Keep the record"]
    assert _unplaced(upload["if"]) == "always() && steps.leak_check.conclusion == 'success'"
    assert _unplaced(upload["if"]).replace("==", "!=") == _unplaced(steps["Say that the record was withheld"]["if"])
    assert upload["with"]["path"].splitlines() == [
        f"/tmp/codex-foundry-{name}.json" for name in (
            "plan", "readonly", "auth-discriminator", "transmission-sweep",
            "valid-request", "closing-sweep", "connection",
        )
    ] + ["/tmp/codex-foundry-sol-diagnostic-reservation.json", "/tmp/codex-foundry-astra-diagnostic-reservation.json",
         "/tmp/codex-foundry-connection-responses/*.json"]
    assert upload["with"]["retention-days"] == 90
    assert upload["with"]["if-no-files-found"] == "warn"
    assert "CODEX_HOME" not in upload["with"]["path"]
    assert "AZURE_AI_EXPECTED_PROJECT_ACCOUNT" not in text


@pytest.mark.parametrize("expected,measured,sending,confirmed", [
    (PINNED, PINNED, "true", True),
    (PINNED, "sha256:0000000000000000", "true", False),
    ("", PINNED, "true", False),
    (PINNED, "sha256:0000000000000000", "false", False),
])
def test_native_only_still_requires_the_real_fingerprint_gate(
    tmp_path, expected, measured, sending, confirmed,
):
    result, output = _run_confirm(tmp_path, expected=expected, measured=measured, send_request=sending)
    assert (result.returncode == 0) is confirmed
    assert ("confirmed=yes" in output) is confirmed


@pytest.mark.parametrize("sending,auth_ok", list(product((False, True), repeat=2)))
def test_native_only_workflow_argv_drives_real_main_plan_and_native_entry(
    tmp_path, monkeypatch, capsys, auth_command_failure_output_boundary, sending, auth_ok,
):
    """Real main/plan/probe/record/emit, with only auth/native transport stubbed."""
    from openai_codex.generated.v2_all import TurnCompletedNotification

    install, forbidden_calls = auth_command_failure_output_boundary
    fake = install(_probe(exit_code=0 if auth_ok else 1, produced_a_token=auth_ok))
    calls = []
    settings_seen = []

    def turn(prompt):
        calls.append(("turn", prompt))
        return SimpleNamespace(id="turn-1", stream=lambda: iter([
            _event(TurnCompletedNotification(
                thread_id="thread-1", turn=_turn([_agent_message(EXPECTED_REPLY)]),
            )),
        ]))

    def open_runtime(workspace):
        calls.append(("runtime", workspace))
        return SimpleNamespace(close=lambda: calls.append(("close", workspace)))

    def start_thread(codex, workspace):
        calls.append(("thread", workspace))
        return SimpleNamespace(turn=turn)

    # The fixture still forbids subprocess, sockets and credential discovery.
    fake.open_runtime = open_runtime
    fake.start_thread = start_thread
    import scripts.diagnose_codex_foundry_connection as module

    real_settings = module.settings_from_environment

    def capture_settings(deployment):
        settings = real_settings(deployment, ROUTED)
        settings_seen.append(settings)
        return settings

    monkeypatch.setattr(module, "settings_from_environment", capture_settings)
    sequence = ["Fix the request before anything is sent"]
    if sending:
        sequence += ["Send the one turn"]
    for name in sequence:
        argv = _native_only_argv(_steps()[name], tmp_path)
        code = main(argv)
        record = json.loads(capsys.readouterr().out)
        assert record == json.loads(Path(argv[argv.index("--out") + 1]).read_text())
        is_send = name == "Send the one turn"
        assert code == (1 if is_send and not auth_ok else 0)
        assert record["verdict"] == (
            VERDICT_CONNECTED if is_send and auth_ok else
            VERDICT_AUTH_COMMAND_FAILED if is_send else VERDICT_NOT_SENT
        )
        assert record["observed"]["turn_sent"] is (is_send and auth_ok)
        assert record["observed"]["auth_command"]["ok"] is auth_ok
        assert record["observed"]["usage"] is None
        assert all(not workspace.root.exists() for workspace in fake.workspaces)
    assert [name for name, _ in calls] == (["runtime", "thread", "turn", "close"] if sending and auth_ok else [])
    if calls:
        assert calls[2] == ("turn", PROMPT)
    if sending:
        assert fake.timeout == 120
    assert len(fake.workspaces) == len(sequence)
    assert all(setting.reasoning_effort is None and setting.model_context_window is None
               for setting in settings_seen)
    assert not any(forbidden_calls.values())


@pytest.mark.parametrize("emit_record", [False, True])
def test_native_only_send_shell_preserves_failure_evidence_but_refuses_no_output(tmp_path, emit_record):
    script = _steps()["Send the one turn"]["run"].replace(
        "/tmp/codex-foundry-connection.json", str(tmp_path / "connection.json"),
    )
    shim = """python3() {
      printf '%s\\n' "$*" >> "$CALL_LOG"
      if [ "$EMIT_RECORD" = true ]; then printf '%s\\n' "$FAILURE_RECORD" > "$RESULT_FILE"; fi
      return 1
    }
    """
    record = _record(verdict=VERDICT_AUTH_COMMAND_FAILED, description=describe_settings(_settings()),
                     observed=_empty_observation())
    result = subprocess.run(
        ["bash", "-c", shim + script], capture_output=True, text=True,
        env=_native_only_shell_env(
            DEPLOYMENT=DEPLOYMENT, EMIT_RECORD=str(emit_record).lower(),
            FAILURE_RECORD=json.dumps(record), RESULT_FILE=str(tmp_path / "connection.json"),
            CALL_LOG=str(tmp_path / "calls.txt"), PROMPT="connectivity",
        ),
    )
    assert result.returncode == (0 if emit_record else 1)
    assert len((tmp_path / "calls.txt").read_text().splitlines()) == 1
    if emit_record:
        assert json.loads((tmp_path / "connection.json").read_text()) == record
    else:
        assert not (tmp_path / "connection.json").exists()


def _run_native_only_summary(tmp_path, *, sending=True, record=None, leak="success"):
    # Always retain an earlier plan, so missing send evidence cannot quietly
    # fall back to that plan's confident turn_sent=false.
    plan = tmp_path / "summary-plan.json"
    plan.write_text(json.dumps(_real_record()), encoding="utf-8")
    selected = tmp_path / "summary-connection.json" if sending else plan
    if record is not None:
        selected.write_text(record if isinstance(record, str) else json.dumps(record), encoding="utf-8")
    script = _steps()["Native-only summary"]["run"].replace(
        "/tmp/codex-foundry-plan.json", str(plan),
    ).replace("/tmp/codex-foundry-connection.json", str(tmp_path / "summary-connection.json"))
    summary = tmp_path / "summary.md"
    result = subprocess.run(
        ["bash", "-c", script], cwd=WORKFLOW_PATH.resolve().parents[2],
        capture_output=True, text=True,
        env=_native_only_shell_env(
            SEND_REQUEST=str(sending).lower(), LEAK_CHECK=leak, GITHUB_STEP_SUMMARY=str(summary),
        ),
    )
    assert result.returncode == 0, result.stdout + result.stderr
    return summary.read_text(encoding="utf-8")


@pytest.mark.parametrize("case", [
    "plan_failed_auth", "plan_unobserved_auth", "connected", "completed_without_reply",
    "provider_refusal", "auth_failure", "missing", "malformed", "invalid_shape",
    "leak_failed", "leak_skipped",
])
def test_native_only_summary_keeps_observation_failure_and_unknowns_separate(tmp_path, case):
    observed = _empty_observation()
    observed["auth_command"] = _probe().as_record()
    verdict = VERDICT_CONNECTED
    sending = not case.startswith("plan_")
    if sending:
        observed.update(thread_started=True, turn_sent=True, turn_status="completed", final_response_present=True)
    else:
        verdict = VERDICT_NOT_SENT
        observed["auth_command"] = (
            None if case == "plan_unobserved_auth" else
            _probe(exit_code=1, produced_a_token=False).as_record()
        )
    if case == "completed_without_reply":
        observed["final_response_present"] = False
    if case == "provider_refusal":
        verdict = VERDICT_AUTHENTICATION_REJECTED
        observed.update(turn_status="failed", final_response_present=False)
    if case == "auth_failure":
        verdict = VERDICT_AUTH_COMMAND_FAILED
        observed = _empty_observation()
        observed["auth_command"] = _probe(exit_code=1, produced_a_token=False).as_record()
    if case == "connected":
        observed["usage"] = {
            "thread_total": {"input_tokens": 37, "cache_write_input_tokens": 3, "output_tokens": 7},
            "most_recent_request": {"input_tokens": 11, "output_tokens": 2},
        }
    record = _record(verdict=verdict, description=describe_settings(_settings()), observed=observed)
    # Even the successful leak-check branch prints only controlled fields,
    # never the reason, note, answer, native path, resource or endpoint.
    private = "synthetic-private-value"
    record["note"] = private
    record["observed"]["error"] = {"message": private}
    if case == "missing":
        record = None
    elif case == "malformed":
        record = "{not-json"
    elif case == "invalid_shape":
        record = {"schema": SCHEMA, "verdict": private, "observed": {}}
    leak = "failure" if case == "leak_failed" else "skipped" if case == "leak_skipped" else "success"
    summary = _run_native_only_summary(tmp_path, sending=sending, record=record, leak=leak)
    assert "intentionally skipped" in summary
    assert f"Native send requested: {str(sending).lower()}." in summary
    for value in (private, ACCOUNT, PROJECT, ENDPOINT, "/home/somebody/.azure"):
        assert value not in summary
    unknown = case in ("missing", "malformed", "invalid_shape", "leak_failed", "leak_skipped")
    assert f"turn_sent: {'unknown' if unknown else str(observed['turn_sent']).lower()}." in summary
    assert f"Verdict: {'unknown' if unknown else verdict}." in summary
    if unknown:
        assert "provider_answered: unknown." in summary
        assert "auth_command.ok: unknown." in summary
    else:
        assert f"provider_answered: {str(verdict in VERDICTS_THE_PROVIDER_ANSWERED).lower()}." in summary
        assert f"final_response_present: {str(observed['final_response_present']).lower()}." in summary
    if case == "plan_unobserved_auth":
        assert "auth_command.ran: unknown." in summary
        assert "auth_command.ok: unknown." in summary
    elif case in ("plan_failed_auth", "auth_failure"):
        assert "auth_command.ran: true." in summary
        assert "auth_command.ok: false." in summary
    if case == "connected":
        assert "usage.thread_total.input_tokens: 37." in summary
        assert "usage.most_recent_request.input_tokens: 11." in summary
        assert "usage.thread_total.cache_write_input_tokens: 3." in summary
        assert "usage.most_recent_request.cache_write_input_tokens: unknown." in summary
    else:
        assert "usage.thread_total.input_tokens: unknown." in summary
    assert "not a measured HTTP-request count" in summary
    assert "Missing usage stays unknown, not zero cost" in summary


@pytest.mark.parametrize("unsafe", [False, True])
def test_native_only_evidence_still_runs_the_real_redaction_check(tmp_path, unsafe):
    record = _record(verdict=VERDICT_AUTH_COMMAND_FAILED, description=describe_settings(_settings()),
                     observed=_empty_observation())
    if unsafe:
        record["note"] = ENDPOINT
    checked = _run_redaction_check(tmp_path, record)
    assert checked.returncode == int(unsafe), checked.stdout + checked.stderr
    summary = _run_native_only_summary(tmp_path, record=record, leak="failure" if unsafe else "success")
    assert ENDPOINT not in summary
    assert ("Evidence: withheld" in summary) is unsafe


@pytest.mark.parametrize("case", [
    "completed", "failed_turn", "no_completion", "stream_failure",
    "stalled", "cumulative_events", "interrupt_failure", "interrupt_stalled",
    "close_failure", "close_stalled", "stream_close_failure",
    "stream_close_stalled", "workspace_cleanup_failure",
    "no_usage_stalled", "unrelated_usage_stalled", "latest_usage_stalled",
    "zero_usage_stalled", "usage_during_cleanup", "usage_after_cleanup_grace",
])
def test_native_stream_deadline_and_cleanup_are_bounded(
    case, monkeypatch, capsys, tmp_path,
):
    """One new offline selector: real script/CLI, local fake SDK streams only.

    Event waits are bounded fixture synchronization, not monitoring. A virtual
    monotonic clock makes three individually sub-limit events exceed the one
    cumulative deadline deterministically; no elapsed-time tolerance proves it.
    """
    import threading
    import time

    import core.codex_runner as runner_module
    import core.codex_runtime_config as runtime_config
    import openai_codex
    import scripts.diagnose_codex_foundry_connection as module
    from openai_codex.generated.v2_all import (
        ThreadTokenUsage,
        ThreadTokenUsageUpdatedNotification,
        TokenUsageBreakdown,
        TurnCompletedNotification,
    )

    effects = {name: 0 for name in (
        "network", "child", "token", "runtime", "legacy_probe", "sleep",
    )}

    def forbidden(name):
        def refuse(*args, **kwargs):
            effects[name] += 1
            raise AssertionError(f"offline native-deadline test reached {name}")
        return refuse

    monkeypatch.setattr(socket, "socket", forbidden("network"))
    monkeypatch.setattr(socket, "create_connection", forbidden("network"))
    monkeypatch.setattr(subprocess, "run", forbidden("child"))
    monkeypatch.setattr(subprocess, "Popen", forbidden("child"))
    for name in ("system", "popen", "fork", "posix_spawn", "posix_spawnp"):
        if hasattr(os, name):
            monkeypatch.setattr(os, name, forbidden("child"))
    monkeypatch.setattr(time, "sleep", forbidden("sleep"))
    monkeypatch.setattr(openai_codex, "Codex", forbidden("runtime"))
    monkeypatch.setattr(runtime_config, "discover_azure_cli_config_dir", forbidden("token"))
    monkeypatch.setattr(module, "mint_token_the_way_codex_does", forbidden("token"))
    for name in (
        "read_only_probe", "auth_discriminator_probe", "transmission_sweep",
        "valid_request_probe", "closing_sweep_probe",
    ):
        monkeypatch.setattr(module, name, forbidden("legacy_probe"))

    stalled = case in {
        "stalled", "interrupt_failure", "interrupt_stalled", "no_usage_stalled",
        "unrelated_usage_stalled", "latest_usage_stalled", "zero_usage_stalled",
        "usage_during_cleanup", "usage_after_cleanup_grace",
    }
    timeout = 0.03 if stalled or case == "stream_close_stalled" else 120
    grace = 0.08
    monkeypatch.setattr(module, "DEFAULT_TIMEOUT_SECONDS", timeout)
    monkeypatch.setattr(runner_module, "CODEX_INTERRUPT_GRACE_SECONDS", grace)
    monkeypatch.setattr(runner_module, "resolve_run_root_base", lambda: tmp_path / "workspaces")
    clock = [1000.0]
    if case == "cumulative_events":
        monkeypatch.setattr(module, "monotonic", lambda: clock[0])

    stream_release = threading.Event()
    interrupt_release = threading.Event()
    stream_close_release = threading.Event()
    close_release = threading.Event()
    workers = []
    joins = []
    counts = {name: 0 for name in (
        "open", "thread", "turn", "stream", "events", "interrupt",
        "stream_close", "runtime_close", "workspace_cleanup",
    )}
    private_error = f"failure at {ENDPOINT} Authorization: Bearer synthetic-private-token"

    class TrackedThread(threading.Thread):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            workers.append(self)

        def join(self, timeout=None):
            assert timeout is not None and timeout >= 0
            joins.append((self.name, timeout))
            return super().join(timeout)

    monkeypatch.setattr(module, "threading", SimpleNamespace(Thread=TrackedThread))
    usage = ThreadTokenUsage(
        total=TokenUsageBreakdown(
            input_tokens=37, cached_input_tokens=3, output_tokens=7,
            reasoning_output_tokens=2, total_tokens=44,
        ),
        last=TokenUsageBreakdown(
            input_tokens=11, cached_input_tokens=0, output_tokens=3,
            reasoning_output_tokens=1, total_tokens=14,
        ),
    )
    latest_usage = ThreadTokenUsage(
        total=TokenUsageBreakdown(
            input_tokens=61, cached_input_tokens=5, output_tokens=13,
            reasoning_output_tokens=4, total_tokens=74,
        ),
        last=TokenUsageBreakdown(
            input_tokens=19, cached_input_tokens=1, output_tokens=5,
            reasoning_output_tokens=2, total_tokens=24,
        ),
    )
    zero_usage = ThreadTokenUsage(**{
        name: TokenUsageBreakdown(
            input_tokens=0, cached_input_tokens=0, output_tokens=0,
            reasoning_output_tokens=0, total_tokens=0,
        ) for name in ("total", "last")
    })

    def usage_event(value, turn_id="turn-1"):
        return _event(ThreadTokenUsageUpdatedNotification(
            thread_id="thread-1", turn_id=turn_id, token_usage=value,
        ), method="thread/tokenUsage/updated")

    completed = _turn([_agent_message("CONNECTED")])
    if case == "failed_turn":
        completed = _turn([], status="failed")
        completed.error = _TurnError(info=_Root(_ErrorName.bad_request))

    class NativeStream:
        def __init__(self):
            self.events = self.notifications()

        def notifications(self):
            if case == "unrelated_usage_stalled":
                yield usage_event(usage, turn_id="turn-other")
            elif case != "no_usage_stalled":
                yield usage_event(usage)
            if case in {"latest_usage_stalled", "zero_usage_stalled"}:
                yield usage_event(latest_usage if case == "latest_usage_stalled" else zero_usage)
            if case == "cumulative_events":
                for _ in range(3):
                    clock[0] += 60  # Each gap <120; the combined180 is >120.
                    yield _event(None, method="synthetic/progress")
            if stalled:
                assert stream_release.wait(0.75), "fake stream was not cancelled/closed"
                if case in {"usage_during_cleanup", "usage_after_cleanup_grace"}:
                    yield usage_event(latest_usage)
                    yield _event(TurnCompletedNotification(
                        thread_id="thread-1", turn=completed,
                    ), method="turn/completed")
                return
            if case == "no_completion":
                return
            if case == "stream_failure":
                raise RuntimeError(private_error)
            yield _event(TurnCompletedNotification(
                thread_id="thread-1", turn=completed,
            ), method="turn/completed")

        def __iter__(self):
            return self

        def __next__(self):
            event = next(self.events)
            counts["events"] += 1
            return event

        def close(self):
            assert threading.current_thread().name == "foundry-native-stream"
            counts["stream_close"] += 1
            self.events.close()
            if case == "stream_close_stalled":
                assert stream_close_release.wait(0.75), "runtime close was not reached"
            if case == "stream_close_failure":
                raise RuntimeError(private_error)

    class NativeHandle:
        id = "turn-1"

        def stream(self):
            counts["stream"] += 1
            return NativeStream()

        def interrupt(self):
            counts["interrupt"] += 1
            if case == "interrupt_failure":
                raise RuntimeError(private_error)
            if case == "interrupt_stalled":
                assert interrupt_release.wait(0.75), "stuck interrupt prevented close"
            if case != "usage_after_cleanup_grace":
                stream_release.set()

    class NativeRuntime:
        def close(self):
            counts["runtime_close"] += 1
            if case != "usage_after_cleanup_grace":
                stream_release.set()
            stream_close_release.set()
            interrupt_release.set()
            if case == "close_stalled":
                assert close_release.wait(0.75), "fixture teardown did not release close"
            if case == "close_failure":
                raise RuntimeError(private_error)

    native = NativeRuntime()
    fake = _FakeRunner(_probe())

    def open_runtime(workspace):
        counts["open"] += 1
        assert workspace in fake.workspaces
        return native

    def start_thread(codex, workspace):
        counts["thread"] += 1
        assert codex is native and workspace in fake.workspaces

        def turn(prompt):
            counts["turn"] += 1
            assert prompt == PROMPT
            return NativeHandle()

        return SimpleNamespace(turn=turn)

    fake.open_runtime = open_runtime
    fake.start_thread = start_thread
    monkeypatch.setattr(runner_module, "CodexAgentRunner", fake)
    original_cleanup = runner_module.CodexWorkspace.cleanup

    def cleanup_workspace(workspace):
        counts["workspace_cleanup"] += 1
        original_cleanup(workspace)
        if case == "workspace_cleanup_failure":
            raise RuntimeError(private_error)

    monkeypatch.setattr(runner_module.CodexWorkspace, "cleanup", cleanup_workspace)
    probe_records = []
    original_probe = module.probe

    def capture_probe(*args, **kwargs):
        result = original_probe(*args, **kwargs)
        probe_records.append(result)
        return result

    monkeypatch.setattr(module, "probe", capture_probe)
    returned_snapshot = None
    out = tmp_path / "native-deadline.json"
    try:
        code, record = _run(
            ["--deployment", DEPLOYMENT, "--send-request", "--out", str(out)],
            ROUTED, monkeypatch, capsys,
        )
        written = out.read_text(encoding="utf-8")
        assert json.loads(written) == record
        assert probe_records == [record]
        returned_snapshot = json.dumps(probe_records[0], sort_keys=True)
        assert not capsys.readouterr().err
        assert record["schema"] == "codex_foundry_connection/3"
        assert record["settings"] == describe_settings(_settings())
        assert record["request"] == request_plan(describe_settings(_settings()))
        assert record["request"]["turns_sent"] == 1
        assert record["request"]["retries_configured"] == {
            "request_max_retries": 0, "stream_max_retries": 0,
        }
        assert record["not_established"] == list(NOT_ESTABLISHED_BY_A_TEXT_TURN)
        assert fake.timeout == timeout
        assert counts["open"] == counts["thread"] == counts["turn"] == counts["stream"] == 1
        assert counts["runtime_close"] == 1
        assert counts["stream_close"] == int(case != "usage_after_cleanup_grace")
        assert counts["interrupt"] == int(stalled or case == "stream_close_stalled")
        assert all(worker.daemon for worker in workers)
        stream_joins = [bound for name, bound in joins if name == "foundry-native-stream"]
        assert len(stream_joins) == 2  # One stream wait, then bounded cleanup; no event resets.
        assert 0 <= stream_joins[0] <= timeout
        assert 0 <= stream_joins[1] <= grace
        assert all(bound <= grace for name, bound in joins if name != "foundry-native-stream")
        assert counts["workspace_cleanup"] == int(case != "close_stalled")
        assert all(not worker.is_alive() for worker in workers) is (
            case not in {"close_stalled", "usage_after_cleanup_grace"}
        )

        cleanup_failure = case in {
            "interrupt_failure", "close_failure", "close_stalled",
            "stream_close_failure", "workspace_cleanup_failure",
            "usage_after_cleanup_grace",
        }
        expected_verdict = (
            VERDICT_UNCLASSIFIED_FAILURE if cleanup_failure or case == "stream_failure"
            else VERDICT_CONNECTED if case == "completed"
            else VERDICT_REQUEST_SHAPE_REJECTED if case == "failed_turn"
            else module.VERDICT_TURN_TIMED_OUT
        )
        assert record["verdict"] == expected_verdict
        assert code == int(case != "completed")
        assert record["provider_answered"] is (case in {"completed", "failed_turn"})
        observed = record["observed"]
        assert set(observed) == set(_empty_observation())
        assert observed["thread_started"] is observed["turn_sent"] is True
        assert observed["served_model"] is None
        assert observed["tool_execution_observed"] is False
        expected_usage = (
            None if case in {"no_usage_stalled", "unrelated_usage_stalled"}
            else latest_usage if case in {"latest_usage_stalled", "usage_during_cleanup"}
            else zero_usage if case == "zero_usage_stalled"
            else usage
        )
        assert observed["usage"] == module._usage_record(expected_usage)
        if expected_usage is not None:
            # These are two observed counters, not a sum, difference or price.
            assert (
                observed["usage"]["thread_total"]["input_tokens"],
                observed["usage"]["most_recent_request"]["input_tokens"],
            ) == (
                (61, 19) if case in {"latest_usage_stalled", "usage_during_cleanup"}
                else (0, 0) if case == "zero_usage_stalled"
                else (37, 11)
            )
        if case == "completed":
            expected_observed = _empty_observation()
            expected_observed.update({
                "auth_command": _probe().as_record(), "thread_started": True,
                "turn_sent": True, "turn_status": "completed",
                "final_response_present": True, "final_response_source": "turn_items",
                "final_response_matched_instruction": True,
                "streaming": {
                    "notifications": 2,
                    "by_method": {"thread/tokenUsage/updated": 1, "turn/completed": 1},
                    "usage_updates": 1, "item_types": [], "thread_settings_seen": False,
                },
                "usage": module._usage_record(usage),
            })
            assert record == _record(
                verdict=VERDICT_CONNECTED, description=describe_settings(_settings()),
                observed=expected_observed,
                note="the model leg answered under these settings; the tool leg was not exercised",
            )
            assert observed["usage"]["thread_total"]["input_tokens"] == 37
            assert observed["usage"]["most_recent_request"]["input_tokens"] == 11
            # The default synchronous parser still returns the same triple.
            assert module.observe_stream([
                usage_event(usage),
                _event(TurnCompletedNotification(thread_id="thread-1", turn=completed),
                       method="turn/completed"),
            ], turn_id="turn-1") == (
                expected_observed["streaming"], completed, (usage, None, []),
            )
        if cleanup_failure:
            assert observed["error"] == {
                "stage": "cleanup",
                "message": "native session cleanup failed or exceeded its grace period",
            }
            assert "cleanup was not established" in record["note"]
        if (stalled or case in {"cumulative_events", "stream_close_stalled"}) and not cleanup_failure:
            assert observed["error"]["stage"] == "turn"
            assert "cumulative timeout" in observed["error"]["message"]
            assert observed["final_response_present"] is False
        if case == "cumulative_events":
            assert counts["events"] == 5 and clock[0] == 1180
            assert observed["turn_status"] is None  # Late completion cannot become success.
        if case in {"usage_during_cleanup", "usage_after_cleanup_grace"}:
            assert observed["turn_status"] is None
            assert observed["final_response_present"] is False
        if case in {"interrupt_failure", "usage_after_cleanup_grace"}:
            assert "native stream deadline expired" in record["note"]
        if case == "stream_failure":
            assert "<url redacted>" in observed["error"]["message"]
            assert "<token redacted>" in observed["error"]["message"]
        for private in (ENDPOINT, ACCOUNT, PROJECT, "synthetic-private-token", private_error):
            assert private not in written
        assert not any(effects.values()), effects
        print(f"native-deadline case={case} verdict={expected_verdict} exit={code} "
              f"fake_turns=1 cleanup_boundary={observed['error']['stage'] if cleanup_failure else 'returned'} "
              f"usage={'missing' if observed['usage'] is None else 'retained'} "
              "live_effects=0")
    finally:
        for release in (stream_release, interrupt_release, stream_close_release, close_release):
            release.set()
        for worker in workers:
            threading.Thread.join(worker, 0.8)
        assert all(not worker.is_alive() for worker in workers), "fake worker survived teardown"
        assert counts["workspace_cleanup"] == 1
        assert counts["stream_close"] == 1
        assert all(not workspace.root.exists() for workspace in fake.workspaces)
        if returned_snapshot is not None:
            # Even a worker that finishes after failed cleanup cannot mutate
            # the returned receipt or revive its late completion as connected.
            assert json.dumps(probe_records[0], sort_keys=True) == returned_snapshot
            assert out.read_text(encoding="utf-8") == written
        assert not any(effects.values()), effects
