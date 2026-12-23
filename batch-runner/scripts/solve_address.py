#!/usr/bin/env python3
"""Hand a run's solve the second Azure address, if its registration names it.

gpt-6.2-astra is deployed on a second Azure resource only, in East US. A run
registered for it (sol_batch_controls.RUNS) solves there and nowhere else.
Every other run solves on the first resource, and the narrative and the judge
of every run stay there.

batch-run.yml runs this when the experiment file names that model, before any
remote write and any model request. It exits 1, which ends the job, unless the
run is registered for the second address and the FOUNDRY_ENDPOINT_EASTUS secret
has the form https://<account>.openai.azure.com/openai/v1/ and the host whose
fingerprint sol_batch_controls.EASTUS_HOST_FINGERPRINT pins. Then it writes
``--env-file``, which the workflow's two solve steps source and no other step.
Step 2a deletes it before Codex starts: the agent could read it, and what the
agent writes is published.

The log shows the host's fingerprint, not the host. The host and the account
are also masked for the rest of the job: when a Codex turn fails, step 2 prints
a message that holds the URL.
"""

from __future__ import annotations

import argparse
import os
import shlex
import sys
from pathlib import Path
from typing import NoReturn
from urllib.parse import urlsplit

BATCH_RUNNER_ROOT = Path(__file__).resolve().parents[1]
if str(BATCH_RUNNER_ROOT) not in sys.path:
    sys.path.insert(0, str(BATCH_RUNNER_ROOT))

import sol_batch_controls as controls  # noqa: E402
from core.azure_ai_clients import (  # noqa: E402
    DIRECT_ENDPOINT_ENV,
    EXPECTED_DIRECT_ACCOUNT_ENV,
    PROJECT_ENDPOINT_ENV,
    EndpointKind,
    classify_endpoint,
)
from core.experiment_config import ExperimentConfig  # noqa: E402

SECRET = "FOUNDRY_ENDPOINT_EASTUS"


def _refuse(reason: str) -> NoReturn:
    raise SystemExit(f"::error::Second solve address refused before any request: {reason}")


def solve_environment(config: ExperimentConfig, secret: str) -> str:
    """The shell lines that move a solve step to the second address, or a refusal."""
    run = controls.registered_run(config.experiment_id)
    # install() gates codex_foundry only; in another mode nothing would stand between this address and a request.
    if config.execution.mode != "codex_foundry" or controls.solve_address(run) != controls.SOLVE_ADDRESS_EASTUS:
        _refuse(f"{config.experiment_id} is not a codex_foundry run registered for it")
    if config.condition_a.preprocessors:
        _refuse(f"{config.experiment_id} names preprocessors, and step 2 would send their calls there too")
    if not secret.strip():
        _refuse(f"the {SECRET} secret is missing")
    try:
        endpoint = classify_endpoint(secret)
    except ValueError as exc:  # names the fault in the form, never the value
        _refuse(f"the {SECRET} secret is not usable: {exc}")
    for name in (urlsplit(endpoint.url).hostname, endpoint.account):
        print(f"::add-mask::{name}", flush=True)
    if endpoint.kind is not EndpointKind.DIRECT_V1:
        _refuse(f"the {SECRET} secret must end in /openai/v1/, and this is the {endpoint.kind.value} form")
    print(f"measured host fingerprint: {controls.host_fingerprint(endpoint.url)}", flush=True)
    if not controls.EASTUS_HOST_FINGERPRINT:
        _refuse("sol_batch_controls.EASTUS_HOST_FINGERPRINT is empty; pin the measured value first")
    if not controls.solves_at(run, endpoint.url):
        _refuse(f"the {SECRET} secret is not the pinned host")
    # With the first address gone there is nothing to fall back to. The expected
    # account is the pinned host's; step 2 refuses any other.
    return (
        f"unset {PROJECT_ENDPOINT_ENV}\n"
        f"export {DIRECT_ENDPOINT_ENV}={shlex.quote(endpoint.url)}\n"
        f"export {EXPECTED_DIRECT_ACCOUNT_ENV}={shlex.quote(endpoint.account)}\n"
    )


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("experiment", help="The experiment YAML the run was dispatched with")
    parser.add_argument("--env-file", type=Path, required=True, help="Where the two solve steps look for it")
    args = parser.parse_args(argv)
    lines = solve_environment(ExperimentConfig.from_yaml(args.experiment), os.environ.get(SECRET, ""))
    args.env_file.touch(mode=0o600, exist_ok=False)
    args.env_file.write_text(lines, encoding="utf-8")
    print("the solve steps get the second address")


if __name__ == "__main__":
    main()
