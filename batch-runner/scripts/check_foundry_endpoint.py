#!/usr/bin/env python3
"""Does the second Foundry address take our GitHub sign-in and answer? At most one request, under one cent.

gpt-6.2-astra will solve on a second Foundry resource, in East US. The repository secret
``FOUNDRY_ENDPOINT_EASTUS`` holds its address, and .github/workflows/foundry-endpoint-check.yml runs this
script before the first solve there.

Without ``--ask`` nothing is called: the script says whether the secret is set and has the right form, and
prints the fingerprint of its host. ``--ask DEPLOYMENT`` sends one short Responses request, and only to the
host whose fingerprint the workflow pins.

The repository is public, so nothing here prints the address, the resource's name, a request id or a
provider's message.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from pathlib import Path
import re
import sys
import time

BATCH_RUNNER = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BATCH_RUNNER))
sys.path.insert(0, str(BATCH_RUNNER / "scripts"))

from core.azure_ai_clients import DIRECT_ENDPOINT_ENV, AzureAIWorkload, EndpointKind, classify_endpoint  # noqa: E402
from core.llm_client import create_typed_azure_client  # noqa: E402
from core.provider_refusal import classify_provider_refusal  # noqa: E402
from diagnose_codex_foundry_connection import build_redactor, host_fingerprint  # noqa: E402

SECRET, PIN = "FOUNDRY_ENDPOINT_EASTUS", "EXPECTED_HOST_FINGERPRINT"
RIGHT_FORM = "https://<account>.openai.azure.com/openai/v1/"
QUESTION, ANSWER = "Reply with the single word CONNECTED.", "CONNECTED"
#: The effort the solves ask for, so that the check shows that Azure takes it from this model.
EFFORT = "max"
#: Thinking counts too. 200 tokens cost USD 0.008 at gpt-6.2-astra's list price
#: (docs/astra-preregistration-amendment-4.md, section 3). At effort max the model may spend all of them on
#: thinking. An answer cut off by this limit of ours is a pass too: sign-in, deployment, model and effort held.
MAX_OUTPUT_TOKENS = 200
REQUEST_SECONDS = 120
SIGN_IN = ("the app's role on the resource (Cognitive Services OpenAI User) "
           "or the token's audience (https://ai.azure.com)")
#: Where to look, by HTTP status or, when nothing answered, by the error's name.
POINTS_TO = {
    "ClientAuthenticationError": "the sign-in: no token came, so nothing was sent",
    "APIConnectionError": "the host in the secret or the network",
    200: "the answer: it is not the word asked for, stopped for another reason than MAX_OUTPUT_TOKENS, or came "
         "from another model",
    400: "a parameter (error_param, if Azure names it)",
    401: SIGN_IN,
    403: f"{SIGN_IN}, or the resource's network rules",
    404: "the deployment name",
}
#: Any other status, and no answer within REQUEST_SECONDS.
OTHERWISE = "no setting of ours: Azure may be busy or failing, so dispatch it again later"


def read_address(environ, asking):
    """What the secret says without a call, and why to stop, if there is a reason."""
    secret, pin = (environ.get(name, "").strip() for name in (DIRECT_ENDPOINT_ENV, PIN))
    try:
        endpoint = classify_endpoint(secret)
    except ValueError:
        endpoint = None
    right_form = endpoint is not None and endpoint.kind is EndpointKind.DIRECT_V1
    measured = host_fingerprint(endpoint.url) if right_form else None
    facts = {"secret_set": bool(secret), "right_form": right_form, "host_fingerprint": measured,
             "pinned": right_form and measured == pin}
    if not secret:
        return facts, f"The repository secret {SECRET} is not set."
    if not right_form:
        return facts, f"{SECRET} does not have the right form ({RIGHT_FORM})."
    if pin and measured != pin:
        return facts, f"{SECRET} is not the host pinned in the workflow."
    if asking and not pin:
        return facts, f"{PIN} is empty in the workflow, so no host is pinned."
    return facts, None


def ask(deployment):
    """Send the one request. What came back, without anything that names the resource. seconds counts the sign-in."""
    # Stripped, as core reads it: the redactor finds no name in an address that ends with a line break.
    redact = build_redactor({**os.environ, DIRECT_ENDPOINT_ENV: os.environ[DIRECT_ENDPOINT_ENV].strip()})

    def shown(value):
        return redact(value)[:80] if isinstance(value, str) else None

    # No SDK retry and no redirect: one request means one.
    managed = create_typed_azure_client(AzureAIWorkload.INFERENCE, deployment, timeout=REQUEST_SECONDS, max_retries=0)
    managed.client._client.follow_redirects = False
    report, started = {"deployment": deployment, "ok": False}, time.monotonic()
    try:
        raw = managed.client.responses.with_raw_response.create(
            model=deployment, input=QUESTION, reasoning={"effort": EFFORT}, max_output_tokens=MAX_OUTPUT_TOKENS)
        report.update(status=raw.status_code, region=shown(raw.headers.get("x-ms-region")))
        reply = raw.parse()
        usage = getattr(reply, "usage", None)
        details = getattr(usage, "output_tokens_details", None)
        report.update(
            # The body may only repeat the deployment's name. The header adds the model's date.
            served_model=shown(raw.headers.get("x-ms-served-model") or reply.model),
            finished=shown(reply.status),
            stopped_by=shown(getattr(getattr(reply, "incomplete_details", None), "reason", None)), as_asked=re.sub(r"\W", "", reply.output_text).upper() == ANSWER,
            usage={"input_tokens": getattr(usage, "input_tokens", None),
                   "output_tokens": getattr(usage, "output_tokens", None),
                   "reasoning_tokens": getattr(details, "reasoning_tokens", None)})
        # The model asked for, or its dated name.
        same_model = re.fullmatch(re.escape(deployment) + r"(-\d{4}-\d\d-\d\d)?", str(report["served_model"]))
        whole = report["finished"] == "completed" and report["as_asked"]
        at_our_limit = report["finished"] == "incomplete" and report["stopped_by"] == "max_output_tokens"
        report["ok"] = (whole or at_our_limit) and same_model is not None
    except Exception as error:  # A refusal, or no answer at all, is a result here.
        headers = getattr(getattr(error, "response", None), "headers", None) or {}
        report.setdefault("status", getattr(error, "status_code", None))
        report.setdefault("region", shown(headers.get("x-ms-region")))
        report.update(error_type=type(error).__name__, refusal=classify_provider_refusal(error),
                      error_param=shown(getattr(error, "param", None)))
    finally:
        managed.close()
    if not report["ok"]:
        report["points_to"] = POINTS_TO.get(report["status"] or report["error_type"], OTHERWISE)
    return {**report, "seconds": round(time.monotonic() - started, 1)}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--ask", metavar="DEPLOYMENT", help="send it one request (paid, less than one cent)")
    args = parser.parse_args(argv)
    facts, stop = read_address(os.environ, asking=args.ask is not None)
    print(json.dumps(facts, indent=1))
    if stop:
        print(f"::error::{stop} Nothing was sent.")
        return 1
    if args.ask is None:
        if not facts["pinned"]:
            print(f"::notice::No host is pinned yet. Put {facts['host_fingerprint']} in {PIN} in the workflow. "
                  "Until then a paid run is refused.")
        return 0
    report = ask(args.ask)
    print(json.dumps(report, indent=1))
    if not report["ok"]:
        print(f"::error::{report.get('refusal') or 'Not answered as asked'}. This points to {report['points_to']}.")
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    logging.disable(logging.CRITICAL)  # azure-identity logs everything Azure says about a failed sign-in.
    raise SystemExit(main())
