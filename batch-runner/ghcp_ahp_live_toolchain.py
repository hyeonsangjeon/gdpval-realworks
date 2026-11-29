"""Toolchain record and probe for the live task job, run BEFORE any credential step.

The agent's commands run inside Codex's sandbox. On Linux it reads only
``:minimal``, the workspace and TMPDIR (bwrap.rs@83086188:53-62,
codexLaunchConfig.ts:25-33), and the host PATH is /usr/bin:/bin
(probe.py:297). So the deliverable toolchain is installed for /usr/bin/python3
and checked from INSIDE the pinned ``codex sandbox`` with the host's own
permission arguments (codexLaunchConfig.ts:39-53, Linux branch):

- ``record``: pip freeze of /usr/bin/python3 and ``soffice --version``.
- ``probe``: imports of the main deliverable libraries and one real
  ``soffice --headless --convert-to pdf`` under ``codex sandbox -c ...``.

Both write a JSON receipt and exit 0; the controller refuses the task at $0
(``live_toolchain_probe_failed``) unless the probe passed. No credential,
network request or model call is involved.

Recorded deviation: Python 3.12 (ubuntu-24.04 /usr/bin/python3) here, 3.11 on
Foundry (batch-run.yml:70, :470-472). requirements.txt is never edited.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from ghcp_ahp_probe import Refused, strict_json

SCHEMA = "ghcp-ahp-live-toolchain-v1"
PYTHON = "/usr/bin/python3"
SOFFICE = "/usr/bin/soffice"
PROBE_SECONDS = 240
RECORD_SECONDS = 120
TAIL = 8192
REQUIRED_IMPORTS = ("docx", "reportlab", "matplotlib", "pandas", "numpy", "PyPDF2", "pdfplumber", "fpdf", "PIL")
OPTIONAL_IMPORTS = ("openpyxl", "pptx", "xlsxwriter", "scipy")
PERMISSION_PROFILE = "vscode-workspace"
RUNTIME_PROFILE = "vscode-runtime"

PROBE_SCRIPT = r'''
import importlib, json, os, subprocess, sys
required, optional, soffice = json.loads(sys.argv[1]), json.loads(sys.argv[2]), sys.argv[3]
result = {"python": sys.version.split()[0], "imports": {}, "optional_imports": {}}
for group, names in (("imports", required), ("optional_imports", optional)):
    for name in names:
        try:
            module = importlib.import_module(name)
            result[group][name] = str(getattr(module, "__version__", "present"))
        except Exception as error:
            result[group][name] = "error:" + type(error).__name__
with open("toolchain-probe.txt", "w") as stream:
    stream.write("GHCP live toolchain probe\n")
profile = "file://" + os.path.join(os.environ["TMPDIR"], "lo-profile")
try:
    done = subprocess.run([soffice, "--headless", "-env:UserInstallation=" + profile, "--convert-to", "pdf",
                           "--outdir", ".", "toolchain-probe.txt"], capture_output=True, text=True, timeout=180)
    head = open("toolchain-probe.pdf", "rb").read(5) if os.path.exists("toolchain-probe.pdf") else b""
    result["soffice"] = {"returncode": done.returncode, "pdf": head == b"%PDF-",
                         "stderr_tail": done.stderr[-2048:]}
except Exception as error:
    result["soffice"] = {"returncode": None, "pdf": False, "error": type(error).__name__}
print(json.dumps(result, sort_keys=True))
'''


def _filesystem_permissions(binary):
    """codexWorkspaceFileSystemPermissions('linux', binaryPath)."""
    return {":minimal": "read", ":workspace_roots": {".": "write", ".git": "read", ".agents": "read", ".codex": "read"},
            ":tmpdir": "write", ":slash_tmp": "read", str(binary): "read"}


def _serialize(permissions):
    """serializeFileSystemPermissions: TOML inline tables with JSON-quoted keys."""
    return "{ " + ", ".join(f"{json.dumps(path)} = {json.dumps(access) if isinstance(access, str) else _serialize(access)}"
                            for path, access in permissions.items()) + " }"


def host_permission_overrides(binary):
    """codexPermissionProfileOverrides(binaryPath, 'linux'), the host's -c values."""
    base = f"filesystem = {_serialize(_filesystem_permissions(binary))}"
    return [
        f'default_permissions="{PERMISSION_PROFILE}"',
        f"permissions.{RUNTIME_PROFILE}={{ {base}, network = {{ enabled = false }} }}",
        f'permissions.{PERMISSION_PROFILE}={{ extends = "{RUNTIME_PROFILE}" }}',
        f'permissions.vscode-workspace-network={{ extends = "{PERMISSION_PROFILE}", network = {{ enabled = true }} }}',
        f'permissions.vscode-workspace-read-only={{ extends = "{PERMISSION_PROFILE}", '
        'filesystem = { ":workspace_roots" = { "." = "read" } } }',
    ]


def probe_command(binary):
    command = [str(binary), "sandbox"]
    for value in host_permission_overrides(binary):
        command += ["-c", value]
    return command + ["--", PYTHON, "-I", "-c", PROBE_SCRIPT, json.dumps(list(REQUIRED_IMPORTS)),
                      json.dumps(list(OPTIONAL_IMPORTS)), SOFFICE]


def _tail(text):
    return (text or "")[-TAIL:]


def _run(command, *, cwd=None, env=None, timeout):
    try:
        done = subprocess.run(command, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
        return {"returncode": done.returncode, "stdout": done.stdout, "stderr": done.stderr}
    except (OSError, subprocess.TimeoutExpired) as error:
        return {"returncode": None, "stdout": "", "stderr": "", "error": type(error).__name__}


def verdict(observed):
    """Reasons the probe output fails; empty means it passed."""
    reasons = []
    if type(observed) is not dict:
        return ["live_toolchain_probe_unreadable"]
    imports = observed.get("imports") or {}
    reasons += [f"live_toolchain_import_failed:{name}" for name in REQUIRED_IMPORTS
                if not isinstance(imports.get(name), str) or imports[name].startswith("error:")]
    office = observed.get("soffice") or {}
    if office.get("returncode") != 0 or office.get("pdf") is not True:
        reasons.append("live_toolchain_soffice_convert_failed")
    return reasons


def run_probe(prepared, *, discover=None, run=_run, scratch=None):
    """One sandboxed probe with the host's permission arguments."""
    if discover is None:
        import ghcp_ahp_probe as probe
        import ghcp_ahp_wire_capture as wire

        def discover():
            binary, expected, _ = wire.discover_native_binary(Path(prepared), probe.load_manifest())
            return binary, expected
    binary, expected = discover()
    owned = scratch is None
    root = Path(tempfile.mkdtemp(prefix="ghcp-live-toolchain-")) if owned else Path(scratch)
    try:
        work, tmp, home = root / "workspace", root / "tmp", root / "home"
        for path in (work, tmp, home):
            path.mkdir(mode=0o700, parents=True, exist_ok=True)
        env = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8", "HOME": str(home), "TMPDIR": str(tmp)}
        command = probe_command(binary)
        row = run(command, cwd=str(work), env=env, timeout=PROBE_SECONDS)
        try:
            observed = strict_json(row["stdout"].strip().splitlines()[-1]) if row["stdout"].strip() else None
        except (ValueError, Refused, IndexError):
            observed = None
        reasons = verdict(observed)
        if row.get("returncode") != 0:
            reasons.insert(0, "live_toolchain_sandbox_failed")
        return {"schema": SCHEMA, "kind": "probe", "passed": not reasons, "reason_codes": reasons,
                "native_binary_sha256": expected, "permission_overrides": host_permission_overrides(binary),
                "sandbox_subcommand": "codex sandbox -c <host permission overrides> -- /usr/bin/python3 -I -c <probe>",
                "required_imports": list(REQUIRED_IMPORTS), "observed": observed,
                "returncode": row.get("returncode"), "error": row.get("error"),
                "stdout_tail": _tail(row["stdout"]), "stderr_tail": _tail(row["stderr"])}
    finally:
        if owned:
            shutil.rmtree(root, ignore_errors=True)


def record_toolchain(run=_run):
    freeze = run([PYTHON, "-m", "pip", "freeze", "--all"], timeout=RECORD_SECONDS)
    office = run([SOFFICE, "--version"], timeout=RECORD_SECONDS)
    version = run([PYTHON, "--version"], timeout=RECORD_SECONDS)
    lines = sorted(line for line in (freeze["stdout"] or "").splitlines() if line.strip())
    return {"schema": SCHEMA, "kind": "record", "python": (version["stdout"] or version["stderr"]).strip(),
            "pip_freeze": lines, "pip_freeze_sha256": hashlib.sha256("\n".join(lines).encode()).hexdigest(),
            "pip_returncode": freeze["returncode"], "soffice_version": (office["stdout"] or "").strip()[:512],
            "soffice_returncode": office["returncode"], "deviation": "python_3_12_here_vs_3_11_on_foundry"}


def verify_probe(path):
    """The controller's check: a passed probe receipt, or a refusal at $0."""
    path = Path(path)
    if not path.is_absolute() or path.is_symlink() or not path.is_file() or path.stat().st_size > 4 * 1024 * 1024:
        raise Refused("live_toolchain_probe_missing")
    try:
        value = strict_json(path.read_text())
    except (ValueError, UnicodeDecodeError, Refused):
        raise Refused("live_toolchain_probe_missing") from None
    if (type(value) is not dict or value.get("schema") != SCHEMA or value.get("kind") != "probe"
            or value.get("passed") is not True or value.get("reason_codes") != [] or verdict(value.get("observed"))):
        raise Refused("live_toolchain_probe_failed")
    return value


def _write(path, value):
    path = Path(path)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "w") as stream:
        json.dump(value, stream, sort_keys=True, allow_nan=False)
        stream.write("\n")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    record = sub.add_parser("record")
    record.add_argument("--output", type=Path, required=True)
    probe = sub.add_parser("probe")
    probe.add_argument("--prepared", type=Path, required=True)
    probe.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    if args.command == "record":
        value = record_toolchain()
    else:
        try:
            value = run_probe(args.prepared)
        except Exception as error:
            code = str(error) if isinstance(error, Refused) else "live_toolchain_probe_error"
            value = {"schema": SCHEMA, "kind": "probe", "passed": False, "reason_codes": [code]}
    _write(args.output, value)
    print(json.dumps({"kind": value["kind"], "passed": value.get("passed", True),
                      "reason_codes": value.get("reason_codes", [])}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
