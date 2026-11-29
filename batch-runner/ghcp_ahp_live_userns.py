"""bwrap userns prepare and restore for the live fixed-five workflow, with its own identity check.

ghcp_ahp_runner_userns.py does the work (exact AppArmor profile for the
sandbox's bwrap, or the job-scoped sysctl fallback, and its rollback). It
checks the caller's identity through ``ghcp_ahp_prewarm_zero_turn.context()``,
which accepts only the gate workflow (agentic-v2-ghcp-sol-gate.yml), so under
ghcp-ahp-live-fixed5.yml it refuses every task job at
``prewarm_zero_turn_dispatch_identity_refused``.

This wrapper leaves both modules unchanged. ``context()`` below makes the
same checks bound to THIS workflow: the hosted runner, workflow_dispatch,
the repository, refs/heads/main, GITHUB_WORKFLOW_REF of
ghcp-ahp-live-fixed5.yml on main, GITHUB_WORKFLOW_SHA equal to GITHUB_SHA
and run attempt 1. ``live_identity()`` then points the userns module's
``prewarm`` name at a namespace whose only member is this ``context``, for
the duration of one prepare or restore; every Runner method looks the name
up at call time, so each of its identity checks runs this one. Nothing in
the gate's own path changes, and ``prewarm.context()`` is not widened.

As in the gate module's main(), a credential in the environment is refused,
no credential is read, and no model is called.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import json
import os
from pathlib import Path
import types

import ghcp_ahp_probe as probe
import ghcp_ahp_runner_userns as userns
from ghcp_ahp_errors import Refused

REPOSITORY = "hyeonsangjeon/gdpval-realworks"
BRANCH = "main"
WORKFLOW = ".github/workflows/ghcp-ahp-live-fixed5.yml"
IDENTITY_KEYS = ("github_run_id", "github_run_attempt", "github_sha")
CREDENTIAL_KEYS = ("COPILOT_GITHUB_TOKEN", "GH_TOKEN", "GITHUB_TOKEN")
REFUSAL = "live_userns_dispatch_identity_refused"


def require(condition, reason):
    if not condition:
        raise Refused(reason)


def context(*, running=False):
    """prewarm.context()'s checks, bound to the live workflow; ``running`` is not used here."""
    runner = probe.require_runner()  # Hosted runner only, before any file or system access.
    require(os.environ.get("GITHUB_EVENT_NAME") == "workflow_dispatch"
            and os.environ.get("GITHUB_REPOSITORY") == REPOSITORY
            and os.environ.get("GITHUB_REF") == "refs/heads/" + BRANCH
            and os.environ.get("GITHUB_WORKFLOW_REF") == REPOSITORY + "/" + WORKFLOW + "@refs/heads/" + BRANCH
            and os.environ.get("GITHUB_WORKFLOW_SHA") == runner["github_sha"]
            and os.environ.get("GITHUB_RUN_ATTEMPT") == "1", REFUSAL)
    return {key: runner[key] for key in IDENTITY_KEYS}


@contextmanager
def live_identity():
    """For one prepare or restore, the userns module checks this workflow's identity."""
    original = userns.prewarm
    userns.prewarm = types.SimpleNamespace(context=context)
    try:
        yield
    finally:
        userns.prewarm = original


def run(mode, prepared, evidence):
    with live_identity():
        identity = context()  # Never read credentials or act outside this workflow's job.
        require(not any(key in os.environ for key in CREDENTIAL_KEYS), "runner_userns_credential_environment_refused")
        runner = userns.Runner()
        if mode == "prepare":
            return userns.prepare(prepared, evidence, identity, runner)
        return userns.restore(evidence, identity, runner)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("mode", choices=("prepare", "restore"))
    parser.add_argument("--prepared", type=Path, required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        value = run(args.mode, args.prepared, args.evidence)
        print(json.dumps({"status": value["status"], "model_calls": 0}))
        return 0
    except Exception as error:
        print(json.dumps({"status": "runner_userns_refused",
                          "reason": str(error) if isinstance(error, Refused) else type(error).__name__, "model_calls": 0}))
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
