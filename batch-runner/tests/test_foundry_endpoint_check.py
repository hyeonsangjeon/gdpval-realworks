"""The second Foundry address is checked for free first, then by exactly one request, and is never named.

The fake sits below the real OpenAI client and its own HTTP client, so what is counted here is HTTP requests.
Model-free and offline.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys
from types import SimpleNamespace

import httpx
import pytest
import yaml

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "batch-runner/scripts"))

import check_foundry_endpoint as check  # noqa: E402
from core import azure_ai_clients as clients  # noqa: E402

SCRIPT = ROOT / "batch-runner/scripts/check_foundry_endpoint.py"
WORKFLOW = ROOT / ".github/workflows/foundry-endpoint-check.yml"
MODEL, ACCOUNT = "gpt-6.2-astra", "example-account"
ADDRESS = f"https://{ACCOUNT}.openai.azure.com/openai/v1/"
PINNED, OTHER = check.host_fingerprint(ADDRESS), "sha256:0123456789abcdef"
#: Words of a request or an answer that name the resource or the session. No log line may hold one.
PRIVATE = (ACCOUNT, "header.payload.signature", "private-request-id", "resp_private")
HEADERS = {"x-ms-region": "East US", "x-ms-served-model": f"{MODEL}-2026-11-17",
           "apim-request-id": "private-request-id", "x-request-id": "private-request-id"}


def reply(text="CONNECTED", **changes):
    body = {"id": "resp_private", "object": "response", "status": "completed", "model": MODEL,
            "output": [{"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": text}]}],
            "usage": {"input_tokens": 13, "output_tokens": 21, "output_tokens_details": {"reasoning_tokens": 12}}}
    return httpx.Response(200, json={**body, **changes}, headers=HEADERS)


def refusal(status, headers=HEADERS, **error):
    error = {"code": "SomeCode", "message": f"{ACCOUNT} at {ADDRESS} says no", **error}
    return httpx.Response(status, json={"error": error}, headers=headers)


class Run:
    """main() with this secret and pin: its exit code, what it printed, and every HTTP request it sent."""

    def __init__(self, monkeypatch, capfd, *argv, secret=ADDRESS, pin=PINNED, answer=None):
        self.sent, self.scopes = [], []

        def wire(_transport, request):
            self.sent.append(request)
            if isinstance(answer, Exception):
                raise answer
            return answer

        def token_provider(_credential, scope):
            self.scopes.append(scope)
            return lambda: "header.payload.signature"

        monkeypatch.setattr(httpx.HTTPTransport, "handle_request", wire)
        monkeypatch.setattr(clients, "DefaultAzureCredential", lambda: SimpleNamespace(close=lambda: None))
        monkeypatch.setattr(clients, "get_bearer_token_provider", token_provider)
        monkeypatch.setenv("AZURE_AI_ROUTE_PROFILE", "direct-v1")
        monkeypatch.setenv("AZURE_OPENAI_V1_ENDPOINT", secret)
        monkeypatch.setenv("EXPECTED_HOST_FINGERPRINT", pin)
        capfd.readouterr()
        self.code = check.main(list(argv))
        self.text = "".join(capfd.readouterr())
        assert not [word for word in PRIVATE if word in self.text]
        self.printed = [json.loads(block) for block in re.findall(r"^\{.*?^\}", self.text, re.M | re.S)]


@pytest.fixture
def run(monkeypatch, capfd):
    return lambda *argv, **options: Run(monkeypatch, capfd, *argv, **options)


# --- the free run ---

@pytest.mark.parametrize("secret, pin, code, facts, says", [
    (ADDRESS, "", 0, (True, True, PINNED, False), f"Put {PINNED} in EXPECTED_HOST_FINGERPRINT"),
    (ADDRESS, PINNED, 0, (True, True, PINNED, True), ""),
    (ADDRESS.rstrip("/") + "\n", PINNED, 0, (True, True, PINNED, True), ""),
    (ADDRESS, OTHER, 1, (True, True, PINNED, False), "not the host pinned"),
    ("", "", 1, (False, False, None, False), "FOUNDRY_ENDPOINT_EASTUS is not set"),
    # The bare host is the dated route, which core refuses for direct-v1.
    (f"https://{ACCOUNT}.openai.azure.com/", "", 1, (True, False, None, False), check.RIGHT_FORM),
    (f"http://{ACCOUNT}.openai.azure.com/openai/v1/", "", 1, (True, False, None, False), check.RIGHT_FORM),
    (f"https://{ACCOUNT}.services.ai.azure.com/api/projects/p", "", 1, (True, False, None, False), check.RIGHT_FORM),
])
def test_the_free_run_says_what_the_secret_holds_and_calls_nothing(run, secret, pin, code, facts, says):
    free = run(secret=secret, pin=pin)
    assert free.code == code and free.sent == free.scopes == []
    assert free.printed == [dict(zip(("secret_set", "right_form", "host_fingerprint", "pinned"), facts))]
    assert says in free.text and ("::error::" in free.text) is (code == 1)
    assert ("::notice::" in free.text) is (code == 0 and pin == "")


# --- the one request ---

@pytest.mark.parametrize("secret, pin", [
    (ADDRESS, ""), (ADDRESS, OTHER), ("", PINNED), (f"https://{ACCOUNT}.openai.azure.com/", PINNED)])
def test_a_paid_run_without_the_pinned_address_asks_for_no_token_and_sends_nothing(run, secret, pin):
    paid = run("--ask", MODEL, secret=secret, pin=pin)
    assert paid.code == 1 and paid.sent == paid.scopes == [] and "Nothing was sent." in paid.text


def test_the_paid_run_sends_one_small_request_and_reports_the_answer(run):
    paid = run("--ask", MODEL, answer=reply())
    (sent,) = paid.sent
    assert (sent.method, str(sent.url)) == ("POST", ADDRESS + "responses")
    assert json.loads(sent.content) == {"model": MODEL, "input": check.QUESTION, "max_output_tokens": 200,
                                        "reasoning": {"effort": "max"}}
    assert sent.headers["authorization"] == "Bearer header.payload.signature"
    assert sent.extensions["timeout"]["read"] == check.REQUEST_SECONDS
    assert paid.scopes == ["https://ai.azure.com/.default"]
    facts, report = paid.printed
    assert facts["pinned"] is True and isinstance(report.pop("seconds"), float)
    assert paid.code == 0 and "::" not in paid.text and report == {
        "deployment": MODEL, "ok": True, "status": 200, "region": "East US", "served_model": f"{MODEL}-2026-11-17",
        "finished": "completed", "stopped_by": None, "as_asked": True,
        "usage": {"input_tokens": 13, "output_tokens": 21, "reasoning_tokens": 12}}


def test_another_deployment_can_be_asked_too(run):
    answer = reply(model="gpt-6.3-astra")
    del answer.headers["x-ms-served-model"]
    paid = run("--ask", "gpt-6.3-astra", answer=answer)
    assert paid.code == 0 and json.loads(paid.sent[0].content)["model"] == "gpt-6.3-astra"
    assert paid.printed[1]["served_model"] == "gpt-6.3-astra"


@pytest.mark.parametrize("status, points_to", [
    (400, "a parameter"), (401, "role on the resource"), (401, "token's audience"), (403, "role on the resource"),
    (403, "network rules"), (404, "the deployment name"), (408, "dispatch it again"), (409, "dispatch it again"),
    (429, "dispatch it again"), (500, "dispatch it again"), (503, "dispatch it again")])
def test_a_refusal_is_one_request_and_points_to_its_fix(run, status, points_to):
    paid = run("--ask", MODEL, answer=refusal(status, param="reasoning.effort"))
    report = paid.printed[1]
    assert paid.code == 1 and len(paid.sent) == 1
    assert (report["status"], report["refusal"], report["error_param"], report["region"]) == (
        status, f"http {status}, code SomeCode", "reasoning.effort", "East US")
    assert points_to in report["points_to"]
    assert f"::error::http {status}, code SomeCode. This points to {report['points_to']}." in paid.text


@pytest.mark.parametrize("status", [302, 307, 308])
def test_a_redirect_is_one_request_too(run, status):
    paid = run("--ask", MODEL, answer=httpx.Response(status, headers={**HEADERS, "location": ADDRESS}))
    assert paid.code == 1 and len(paid.sent) == 1 and paid.printed[1]["refusal"] == f"http {status}"


@pytest.mark.parametrize("error, points_to", [
    (httpx.ConnectError(f"no such host {ACCOUNT}"), "the host in the secret or the network"),
    (httpx.ReadTimeout(ADDRESS), "dispatch it again")])
def test_no_answer_at_all_is_one_request_too(run, error, points_to):
    paid = run("--ask", MODEL, answer=error)
    assert paid.code == 1 and len(paid.sent) == 1
    assert paid.printed[1]["status"] is None and points_to in paid.printed[1]["points_to"]


def test_a_failed_sign_in_is_named_and_its_message_stays_out_of_the_log(tmp_path):
    """The script as the workflow runs it, with the real SDKs. Only az is a stand-in: it gives no token."""
    az = tmp_path / "az"
    az.write_text(f"#!/bin/sh\necho 'AADSTS700016: not found in the directory {ACCOUNT}' >&2\nexit 1\n")
    az.chmod(0o755)
    failed = subprocess.run(
        [sys.executable, str(SCRIPT), "--ask", MODEL], capture_output=True, text=True, timeout=60,
        env={**os.environ, "PATH": str(tmp_path), "AZURE_TOKEN_CREDENTIALS": "AzureCliCredential",
             "AZURE_AI_ROUTE_PROFILE": "direct-v1", "AZURE_OPENAI_V1_ENDPOINT": ADDRESS,
             "EXPECTED_HOST_FINGERPRINT": PINNED})
    log = failed.stdout + failed.stderr
    assert failed.returncode == 1 and "This points to the sign-in: no token came, so nothing was sent." in log
    assert "AADSTS" not in log and ACCOUNT not in log


def served_by(model):
    return httpx.Response(200, json=reply().json(), headers={**HEADERS, "x-ms-served-model": model})


@pytest.mark.parametrize("answer", [
    reply(status="incomplete"), reply("Not connected."), reply(output=[]), served_by("gpt-6-astra-2026-09-03"),
    served_by(f"{MODEL}-pro-2026-11-17"), httpx.Response(200, text=f"<html>{ACCOUNT}</html>", headers=HEADERS)])
def test_a_200_that_is_not_the_answer_is_not_green(run, answer):
    paid = run("--ask", MODEL, answer=answer)
    assert paid.code == 1 and len(paid.sent) == 1 and paid.printed[1]["status"] == 200
    assert "::error::Not answered as asked. This points to the answer: it is not the word asked for" in paid.text


def cut_off(reason, **options):
    body = {**reply(output=[], status="incomplete").json(), "incomplete_details": {"reason": reason}}
    return httpx.Response(200, json=body, headers={**HEADERS, **options})


def test_an_answer_cut_off_by_our_own_token_limit_still_proves_the_address(run):
    """At effort max the model may think through all 200 tokens. Sign-in, deployment, model and effort held."""
    paid = run("--ask", MODEL, answer=cut_off("max_output_tokens"))
    assert paid.code == 0 and paid.printed[1]["stopped_by"] == "max_output_tokens"
    for other in (cut_off("content_filter"), cut_off("max_output_tokens", **{"x-ms-served-model": "gpt-6-astra"})):
        assert run("--ask", MODEL, answer=other).code == 1


@pytest.mark.parametrize("text", ["CONNECTED", "Connected.", "**CONNECTED**\n"])
def test_the_word_counts_however_it_is_written(run, text):
    assert run("--ask", MODEL, answer=reply(text)).code == 0


@pytest.mark.parametrize("secret", [ADDRESS, ADDRESS + "\n"])
def test_a_name_inside_a_reported_field_is_taken_out(run, secret):
    named = refusal(401, code=f"Denied by {ACCOUNT}", param=ADDRESS, headers={"x-ms-region": ACCOUNT.upper()})
    report = run("--ask", MODEL, secret=secret, answer=named).printed[1]
    assert (report["refusal"], report["error_param"], report["region"]) == (
        "http 401", "<url redacted>", "<name redacted>")


def test_it_costs_less_than_one_cent():
    record = (ROOT / "docs/astra-preregistration-amendment-4.md").read_text(encoding="utf-8")
    (row,) = re.findall(r"^\| gpt-6\.2-astra list, for reference \|(.*)\|$", record, re.M)
    _new, _cached, cache_write, output = (float(price) for price in row.split("|"))
    # At most one token per character, and 50 for what surrounds the question.
    most = check.MAX_OUTPUT_TOKENS * output + (len(check.QUESTION) + 50) * cache_write
    assert most / 1_000_000 < 0.01


# --- the workflow ---

def test_the_paid_job_needs_a_confirmation_a_pin_main_a_first_attempt_and_azure():
    workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    assert set(workflow[True]) == {"workflow_dispatch"}
    inputs = workflow[True]["workflow_dispatch"]["inputs"]
    assert {name: value["default"] for name, value in inputs.items()} == {"dry_run": True, "paid_confirmed": False}
    assert workflow["permissions"] == {"contents": "read"}
    free, paid = workflow["jobs"]["dry-run"], workflow["jobs"]["ask"]

    first = free["steps"][0]
    assert first["if"] == ("${{ !inputs.dry_run && (!inputs.paid_confirmed || github.ref != 'refs/heads/main' "
                           "|| env.EXPECTED_HOST_FINGERPRINT == '') }}")
    assert "exit 1" in first["run"]
    dumped = yaml.safe_dump(free)
    assert "permissions" not in free and "azure/login" not in dumped and "--ask" not in dumped
    assert paid["needs"] == "dry-run" and paid["permissions"] == {"contents": "read", "id-token": "write"}
    assert paid["if"] == "${{ !inputs.dry_run && inputs.paid_confirmed && github.ref == 'refs/heads/main' }}"

    steps = paid["steps"]
    # A skipped job counts as a success, so a re-run has to fail in here.
    assert steps[0]["if"] == "${{ github.run_attempt != '1' }}" and "exit 1" in steps[0]["run"]
    place = next(i for i, step in enumerate(steps) if step.get("id") == "place")
    assert all(step["if"] == "${{ steps.place.outputs.cloud == 'azure' }}" for step in steps[place + 1:])
    login, identity, send = steps[-3:]
    assert login["uses"].startswith("azure/login@") and "--verify-session" in identity["run"]
    assert send["run"].count("check_foundry_endpoint.py") == 1 and '--ask "$DEPLOYMENT"' in send["run"]
    assert send["env"] == {"AZURE_AI_ROUTE_PROFILE": "direct-v1", **free["steps"][-1]["env"]}
    assert check.REQUEST_SECONDS < send["timeout-minutes"] * 60


def test_the_pin_is_a_fingerprint_or_empty_and_no_file_names_the_host():
    workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    assert set(workflow["env"]) == {"DEPLOYMENT", "EXPECTED_HOST_FINGERPRINT"}
    assert re.fullmatch(r"(sha256:[0-9a-f]{16})?", workflow["env"]["EXPECTED_HOST_FINGERPRINT"])
    text = WORKFLOW.read_text(encoding="utf-8")
    assert set(re.findall(r"AZURE_OPENAI_V1_ENDPOINT: (.*)", text)) == {"${{ secrets.FOUNDRY_ENDPOINT_EASTUS }}"}
    assert set(re.findall(r"vars\.(\w+)", text)) == {
        f"AZURE_AI_EXPECTED_{name}_ID" for name in ("CLIENT", "TENANT", "SUBSCRIPTION")}
    assert not re.findall(r"[\w-]+\.(?:openai|services\.ai|cognitiveservices)\.azure\.com",
                          text + SCRIPT.read_text(encoding="utf-8"))
