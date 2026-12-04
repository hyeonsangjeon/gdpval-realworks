"""Toolchain record and probe for the live task job, run BEFORE any credential step.

The agent's commands run inside Codex's sandbox. On Linux it reads only
``:minimal``, the workspace and TMPDIR (bwrap.rs@83086188:53-62,
codexLaunchConfig.ts:25-33), and the host PATH is /usr/bin:/bin
(probe.py:297). So the deliverable toolchain is installed for /usr/bin/python3
and checked from INSIDE the pinned ``codex sandbox`` with the host's own
permission arguments (codexLaunchConfig.ts:39-53, Linux branch):

- ``record``: the installed distributions of /usr/bin/python3, read from
  their dist-info metadata by ``/usr/bin/python3 -I -S`` (no site, so no
  installed ``.pth`` file runs), and ``soffice --version``. Every command
  gets only PATH=/usr/bin:/bin and LANG, never the step environment
  (GITHUB_ENV and GITHUB_PATH stay out of reach). It also records the install
  path the workflow took (``only_binary`` or ``prefer_binary_fallback``) and,
  from pip's ``--report`` file (read as data), every distribution that was
  built from a source archive rather than installed from a wheel.
- ``probe``: imports of the main deliverable libraries and one real
  ``soffice --headless -env:UserInstallation=... --convert-to pdf`` under
  ``codex sandbox -c ...``, with the host's environment layout
  (ghcp_ahp_probe.child_environment): HOME and XDG directories outside every
  sandbox root, TMPDIR the only writable temp. A bare ``soffice --headless
  --convert-to pdf`` (no UserInstallation, profile under HOME, as a model
  would usually type it) is run too and recorded as ``soffice_bare``; it does
  not gate, because the product's sandbox hides HOME the same way.
  The product's default sandbox also leaves /tmp read-only (``:slash_tmp`` =
  read), and LibreOffice puts its pipe only in /tmp or /var/tmp, so inside it
  ``soffice`` stops with "no valid pipe path found". That is a limit of the
  product as shipped (option 3), not of this job: the first rehearsal (run
  46398656135) hit it with every library import passing. That one failure is
  recorded as ``soffice_in_sandbox: "sandbox_pipe_unavailable"`` and does not
  gate; any other conversion failure still does. When that happens the same
  probe runs once more with only ``:slash_tmp`` set to "write" and the result
  is recorded as ``ab_slash_tmp_write`` (never gating, never the agent's
  policy), so the receipt shows whether the read-only /tmp alone is the cause.
  That second arm runs only with ``--mode rehearsal``, which also records the
  top-level /tmp names before and after it (``slash_tmp_entries``): its
  soffice writes to the runner's real /tmp, which a paid agent can read. With
  ``--mode paid`` it never runs and is recorded as ``skipped_paid``.
  ``--network`` picks the host's permission profile for both arms
  (``NETWORK_PROFILES``); the receipt records it, and the controller refuses
  a receipt for another profile (``live_toolchain_probe_profile_mismatch``)
  or another mode (``live_toolchain_probe_mode_mismatch``).
- ``shadow-snapshot`` / ``shadow-check``: before and after the unpinned
  requirements install, the executables in /usr/local/bin and /usr/local/sbin
  under every name a later step of the job, or sudo's secure_path, resolves
  by name (``SENSITIVE_NAMES``). A new, changed or removed one fails the job
  at $0 (exit 3) before the credential step.
- ``shadow-flagged``: the paths a failed check flagged, one per line, only
  from those fixed lists, so the workflow can delete them before ``exit 3``
  (defense in depth; the checkout's git metadata is already gone, so its post
  step never looks up ``git``).

All write a JSON receipt; the controller refuses the task at $0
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
import re
import shutil
import subprocess
import tempfile

from ghcp_ahp_probe import Refused, child_environment, strict_json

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
# The two profiles the first -c value (default_permissions) may name: the host's default
# and its network profile, which the fourth -c value defines. The LibreOffice diagnostics
# (ghcp_ahp_live_lo_diag.py) use the second; the default output below is unchanged.
PROFILE_NAMES = (PERMISSION_PROFILE, "vscode-workspace-network")
# The live job's --network choice and the profile the host selects for it.
NETWORK_PROFILES = {"disabled": PERMISSION_PROFILE, "enabled": "vscode-workspace-network"}
MODES = ("rehearsal", "paid")
SLASH_TMP = "/tmp"
MAX_SLASH_TMP_NAMES = 64
MINIMAL_ENV = {"PATH": "/usr/bin:/bin", "LANG": "C.UTF-8"}
SHADOW_DIRECTORIES = ("/usr/local/bin", "/usr/local/sbin")
INSTALL_PATHS = ("only_binary", "prefer_binary_fallback")
MAX_PIP_REPORT_BYTES = 64 * 1024 * 1024
# Names a later step of the task job, or sudo -n <name> through secure_path
# (ghcp_ahp_runner_userns.py: aa-status, cat, apparmor_parser), resolves by
# name. /usr/local/bin and /usr/local/sbin come first on both search paths.
SENSITIVE_NAMES = ("aa-status", "apparmor_parser", "bash", "bwrap", "cat", "date", "env", "git", "id", "ip",
                   "libreoffice", "node", "python", "python3", "readlink", "setpriv", "sh", "soffice", "sudo",
                   "sysctl", "tar", "timeout", "unshare")
FREEZE_SCRIPT = r'''
import json, sys
from importlib import metadata
version = "%d.%d" % sys.version_info[:2]
paths = ["/usr/local/lib/python%s/dist-packages" % version, "/usr/lib/python3/dist-packages",
         "/usr/lib/python%s/dist-packages" % version]
rows = set()
for dist in metadata.distributions(path=paths):
    name = dist.metadata["Name"] if dist.metadata is not None else None
    if name:
        rows.add("%s==%s" % (name, dist.version))
print(json.dumps({"python": sys.version.split()[0], "freeze": sorted(rows), "paths": paths}))
'''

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
def convert(key, extra, outdir):
    os.makedirs(outdir, exist_ok=True)
    try:
        done = subprocess.run([soffice, "--headless", *extra, "--convert-to", "pdf", "--outdir", outdir,
                               "toolchain-probe.txt"], capture_output=True, text=True, timeout=180)
        target = os.path.join(outdir, "toolchain-probe.pdf")
        head = open(target, "rb").read(5) if os.path.exists(target) else b""
        result[key] = {"returncode": done.returncode, "pdf": head == b"%PDF-", "stderr_tail": done.stderr[-2048:]}
    except Exception as error:
        result[key] = {"returncode": None, "pdf": False, "error": type(error).__name__}
convert("soffice", ["-env:UserInstallation=" + profile], ".")
convert("soffice_bare", [], "bare")
result["home_writable"] = os.access(os.environ.get("HOME", "/nonexistent"), os.W_OK)
print(json.dumps(result, sort_keys=True))
'''


def _filesystem_permissions(binary, slash_tmp="read"):
    """codexWorkspaceFileSystemPermissions('linux', binaryPath).

    ``slash_tmp`` is "read" as the host sets it on Linux (codexLaunchConfig.ts:30);
    only the recorded A/B comparison below passes "write".
    """
    return {":minimal": "read", ":workspace_roots": {".": "write", ".git": "read", ".agents": "read", ".codex": "read"},
            ":tmpdir": "write", ":slash_tmp": slash_tmp, str(binary): "read"}


def _serialize(permissions):
    """serializeFileSystemPermissions: TOML inline tables with JSON-quoted keys."""
    return "{ " + ", ".join(f"{json.dumps(path)} = {json.dumps(access) if isinstance(access, str) else _serialize(access)}"
                            for path, access in permissions.items()) + " }"


def host_permission_overrides(binary, slash_tmp="read", profile=PERMISSION_PROFILE):
    """codexPermissionProfileOverrides(binaryPath, 'linux'), the host's -c values.

    ``profile`` changes only the first value, ``default_permissions``; the other four stay as they are.
    """
    if profile not in PROFILE_NAMES:
        raise Refused("live_toolchain_profile_refused")
    base = f"filesystem = {_serialize(_filesystem_permissions(binary, slash_tmp))}"
    return [
        f'default_permissions="{profile}"',
        f"permissions.{RUNTIME_PROFILE}={{ {base}, network = {{ enabled = false }} }}",
        f'permissions.{PERMISSION_PROFILE}={{ extends = "{RUNTIME_PROFILE}" }}',
        f'permissions.vscode-workspace-network={{ extends = "{PERMISSION_PROFILE}", network = {{ enabled = true }} }}',
        f'permissions.vscode-workspace-read-only={{ extends = "{PERMISSION_PROFILE}", '
        'filesystem = { ":workspace_roots" = { "." = "read" } } }',
    ]


def probe_command(binary, slash_tmp="read", profile=PERMISSION_PROFILE):
    command = [str(binary), "sandbox"]
    for value in host_permission_overrides(binary, slash_tmp, profile):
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


# What LibreOffice's launcher (oosplash, desktop/unx/source/start.c) prints when
# neither /tmp nor /var/tmp is writable for its pipe. The product's default
# sandbox makes /tmp read-only. That is only the first failure: with /tmp made
# writable (ab_slash_tmp_write), soffice still exits 1 with no PDF.
SANDBOX_PIPE_LIMIT = "no valid pipe path found"
_HEX_RUN = re.compile(r"[0-9a-fA-F]{16,}")


def soffice_in_sandbox(office):
    """``converted``, ``sandbox_pipe_unavailable`` (the product's read-only /tmp), or ``failed``."""
    if type(office) is not dict:
        return "failed"
    if office.get("returncode") == 0 and office.get("pdf") is True:
        return "converted"
    stderr = office.get("stderr_tail")
    if (office.get("returncode") not in (0, None) and office.get("pdf") is False
            and isinstance(stderr, str) and SANDBOX_PIPE_LIMIT in stderr):
        return "sandbox_pipe_unavailable"
    return "failed"


def verdict(observed):
    """Reasons the probe output fails; empty means it passed."""
    reasons = []
    if type(observed) is not dict:
        return ["live_toolchain_probe_unreadable"]
    imports = observed.get("imports") or {}
    reasons += [f"live_toolchain_import_failed:{name}" for name in REQUIRED_IMPORTS
                if not isinstance(imports.get(name), str) or imports[name].startswith("error:")]
    if soffice_in_sandbox(observed.get("soffice")) == "failed":
        reasons.append("live_toolchain_soffice_convert_failed")
    return reasons


def _slash_tmp_names():
    """Sorted top-level names in /tmp, or "error:<type>"."""
    try:
        return sorted(os.listdir(SLASH_TMP))
    except OSError as error:
        return "error:" + type(error).__name__


def _sanitized(names):
    """At most 64 names, each cut to 80 characters, hex runs of 16 or more replaced by ``<hex>``."""
    if not isinstance(names, list):
        return names
    return [_HEX_RUN.sub("<hex>", str(name))[:80] for name in names[:MAX_SLASH_TMP_NAMES]]


def run_probe(prepared, *, discover=None, run=_run, scratch=None, profile=PERMISSION_PROFILE, mode):
    """One sandboxed probe with the host's permission arguments for ``profile``.

    ``mode`` "paid" never runs the A/B arm; "rehearsal" runs it as before and
    records the /tmp names around it.
    """
    if mode not in MODES:
        raise Refused("live_toolchain_mode_refused")
    if discover is None:
        import ghcp_ahp_probe as probe
        import ghcp_ahp_wire_capture as wire

        def discover():
            binary, expected, _ = wire.discover_native_binary(Path(prepared), probe.load_manifest())
            return binary, expected
    binary, expected = discover()
    owned = scratch is None
    # Not under /tmp, which the sandbox can read (:slash_tmp): RUNNER_TEMP on the runner.
    base = os.environ.get("RUNNER_TEMP") if os.path.isabs(os.environ.get("RUNNER_TEMP", "")) else None
    root = Path(tempfile.mkdtemp(prefix="ghcp-live-toolchain-", dir=base)) if owned else Path(scratch)
    try:
        work = root / "workspace"
        work.mkdir(mode=0o700, parents=True, exist_ok=True)
        # The host's layout: HOME and XDG under the state directory (outside every
        # sandbox root), TMPDIR the writable temp (ghcp_ahp_probe.child_environment).
        state = root / "state"
        state.mkdir(mode=0o700, parents=True, exist_ok=True)
        env = child_environment(root, state)
        env = {key: env[key] for key in ("PATH", "LANG", "HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME",
                                         "XDG_DATA_HOME", "TMPDIR")}
        command = probe_command(binary, profile=profile)
        row = run(command, cwd=str(work), env=env, timeout=PROBE_SECONDS)
        try:
            observed = strict_json(row["stdout"].strip().splitlines()[-1]) if row["stdout"].strip() else None
        except (ValueError, Refused, IndexError):
            observed = None
        reasons = verdict(observed)
        if row.get("returncode") != 0:
            reasons.insert(0, "live_toolchain_sandbox_failed")
        # Recorded A/B, never gating: the same probe with only /tmp made writable.
        # It shows whether the host's read-only /tmp alone stops LibreOffice.
        # Rehearsals only: its soffice writes to the runner's real /tmp.
        ab = slash_tmp_entries = "not_run"
        if mode == "paid":
            ab = slash_tmp_entries = "skipped_paid"
        elif (isinstance(observed, dict)
              and soffice_in_sandbox(observed.get("soffice")) == "sandbox_pipe_unavailable"):
            ab_work = root / "workspace-ab"
            ab_work.mkdir(mode=0o700, parents=True, exist_ok=True)
            before = _slash_tmp_names()
            ab_row = run(probe_command(binary, slash_tmp="write", profile=profile), cwd=str(ab_work), env=env,
                         timeout=PROBE_SECONDS)
            after = _slash_tmp_names()
            both = isinstance(before, list) and isinstance(after, list)
            slash_tmp_entries = {
                "before": _sanitized(before), "after": _sanitized(after),
                "added": _sanitized(sorted(set(after) - set(before))) if both else "not_reported",
                "removed": _sanitized(sorted(set(before) - set(after))) if both else "not_reported"}
            try:
                ab_observed = (strict_json(ab_row["stdout"].strip().splitlines()[-1])
                               if ab_row["stdout"].strip() else None)
            except (ValueError, Refused, IndexError):
                ab_observed = None
            ab_office = ab_observed.get("soffice") if isinstance(ab_observed, dict) else None
            ab = {"slash_tmp": "write", "returncode": ab_row.get("returncode"), "error": ab_row.get("error"),
                  "soffice": ab_office if isinstance(ab_office, dict) else "not_reported",
                  "soffice_in_sandbox": soffice_in_sandbox(ab_office), "stderr_tail": _tail(ab_row["stderr"])}
        return {"schema": SCHEMA, "kind": "probe", "passed": not reasons, "reason_codes": reasons,
                "native_binary_sha256": expected, "profile": profile,
                "permission_overrides": host_permission_overrides(binary, profile=profile),
                "sandbox_subcommand": "codex sandbox -c <host permission overrides> -- /usr/bin/python3 -I -c <probe>",
                "required_imports": list(REQUIRED_IMPORTS), "observed": observed,
                "environment_layout": "child_environment: HOME/XDG outside the sandbox roots, TMPDIR writable",
                "soffice_bare": (observed or {}).get("soffice_bare", "not_reported") if isinstance(observed, dict)
                else "not_reported",
                "soffice_in_sandbox": soffice_in_sandbox(observed.get("soffice")) if isinstance(observed, dict)
                else "not_reported",
                "ab_slash_tmp_write": ab, "slash_tmp_entries": slash_tmp_entries,
                "returncode": row.get("returncode"), "error": row.get("error"),
                "stdout_tail": _tail(row["stdout"]), "stderr_tail": _tail(row["stderr"])}
    finally:
        if owned:
            shutil.rmtree(root, ignore_errors=True)


def source_builds(report):
    """Sorted ``name==version`` of every item pip's install report did not take from a wheel."""
    if type(report) is not dict or type(report.get("install")) is not list:
        raise Refused("live_toolchain_pip_report_unreadable")
    names = set()
    for item in report["install"]:
        info = item.get("download_info") if type(item) is dict else None
        metadata = item.get("metadata") if type(item) is dict else None
        url = info.get("url") if type(info) is dict else None
        if not isinstance(url, str) or type(metadata) is not dict:
            raise Refused("live_toolchain_pip_report_unreadable")
        if not url.split("?", 1)[0].split("#", 1)[0].rsplit("/", 1)[-1].endswith(".whl"):
            names.add("%s==%s" % (metadata.get("name"), metadata.get("version")))
    return sorted(names)


def read_pip_report(path):
    """pip's --report JSON (data only); None when absent or unreadable."""
    try:
        path = Path(path)
        if path.is_symlink() or not path.is_file() or path.stat().st_size > MAX_PIP_REPORT_BYTES:
            return None
        return strict_json(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, UnicodeDecodeError, Refused):
        return None


def install_record(install_path, report):
    """The install path taken and the distributions built from source."""
    if install_path not in INSTALL_PATHS:
        raise Refused("live_toolchain_install_path_refused")
    try:
        built = source_builds(report)
    except Refused as error:
        built = str(error)
    return {"install_path": install_path, "source_built_distributions": built,
            "source_built_count": len(built) if isinstance(built, list) else "not_reported"}


def record_toolchain(run=_run, *, install=None):
    """Installed distributions and versions, without running any installed code."""
    freeze = run([PYTHON, "-I", "-S", "-c", FREEZE_SCRIPT], env=dict(MINIMAL_ENV), timeout=RECORD_SECONDS)
    office = run([SOFFICE, "--version"], env=dict(MINIMAL_ENV), timeout=RECORD_SECONDS)
    try:
        value = strict_json((freeze["stdout"] or "").strip().splitlines()[-1])
    except (ValueError, Refused, IndexError):
        value = {}
    lines = sorted(line for line in value.get("freeze", []) if isinstance(line, str) and line.strip())
    return {"schema": SCHEMA, "kind": "record", "python": "Python " + str(value.get("python", "not_reported")),
            "pip_freeze": lines, "pip_freeze_sha256": hashlib.sha256("\n".join(lines).encode()).hexdigest(),
            "pip_freeze_source": "dist-info metadata via /usr/bin/python3 -I -S (no site, no .pth)",
            "pip_returncode": freeze["returncode"], "soffice_version": (office["stdout"] or "").strip()[:512],
            "soffice_returncode": office["returncode"], "deviation": "python_3_12_here_vs_3_11_on_foundry",
            **(install or {"install_path": "not_reported", "source_built_distributions": "not_reported",
                           "source_built_count": "not_reported"})}


def shadow_snapshot(directories=SHADOW_DIRECTORIES, names=SENSITIVE_NAMES):
    """sha256 (or None) of each sensitive name in each directory; links are recorded by target."""
    rows = {}
    for directory in directories:
        for name in names:
            path = Path(directory) / name
            key = str(path)
            if not os.path.lexists(path):
                rows[key] = None
            elif path.is_symlink():
                rows[key] = "symlink:" + os.readlink(path)
            elif path.is_file():
                rows[key] = hashlib.sha256(path.read_bytes()).hexdigest()
            else:
                rows[key] = "not_a_regular_file"
    return {"schema": SCHEMA, "kind": "shadow-snapshot", "directories": list(directories), "names": list(names),
            "entries": rows}


def shadow_check(before, after):
    """Reason codes for any sensitive executable that appeared, changed or vanished."""
    if (type(before) is not dict or before.get("kind") != "shadow-snapshot"
            or before.get("names") != after.get("names") or before.get("directories") != after.get("directories")):
        return ["live_toolchain_shadow_snapshot_refused"]
    changed = sorted(key for key in set(before["entries"]) | set(after["entries"])
                     if before["entries"].get(key) != after["entries"].get(key))
    return ["live_toolchain_shadowed_command:" + key for key in changed]


def flagged_paths(check):
    """Paths a failed shadow-check receipt flags, only from the fixed directory and name lists."""
    allowed = {str(Path(directory) / name) for directory in SHADOW_DIRECTORIES for name in SENSITIVE_NAMES}
    if type(check) is not dict or check.get("kind") != "shadow-check" or type(check.get("reason_codes")) is not list:
        return []
    prefix = "live_toolchain_shadowed_command:"
    found = [code[len(prefix):] for code in check["reason_codes"] if type(code) is str and code.startswith(prefix)]
    return sorted(set(path for path in found if path in allowed))


def verify_probe(path, *, profile=PERMISSION_PROFILE, mode):
    """The controller's check: a passed probe receipt for ``profile`` and ``mode``, or a refusal at $0.

    A paid task needs a receipt whose A/B arm was skipped ("skipped_paid"), so no
    soffice run with a writable /tmp came before its turn; a rehearsal needs one
    that was not.
    """
    if mode not in MODES:
        raise Refused("live_toolchain_mode_refused")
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
    overrides = value.get("permission_overrides")
    if (value.get("profile") != profile or type(overrides) is not list or not overrides
            or overrides[0] != f'default_permissions="{profile}"'):
        raise Refused("live_toolchain_probe_profile_mismatch")
    arms = (value.get("ab_slash_tmp_write"), value.get("slash_tmp_entries"))
    matches = arms == ("skipped_paid", "skipped_paid") if mode == "paid" else "skipped_paid" not in arms
    if not matches:
        raise Refused("live_toolchain_probe_mode_mismatch")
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
    record.add_argument("--install-path", choices=INSTALL_PATHS, required=True)
    record.add_argument("--pip-report", type=Path, required=True)
    probe = sub.add_parser("probe")
    probe.add_argument("--prepared", type=Path, required=True)
    probe.add_argument("--output", type=Path, required=True)
    probe.add_argument("--network", choices=tuple(NETWORK_PROFILES), required=True)
    probe.add_argument("--mode", choices=MODES, required=True)
    snapshot = sub.add_parser("shadow-snapshot")
    snapshot.add_argument("--output", type=Path, required=True)
    check = sub.add_parser("shadow-check")
    check.add_argument("--snapshot", type=Path, required=True)
    check.add_argument("--output", type=Path, required=True)
    flagged = sub.add_parser("shadow-flagged")
    flagged.add_argument("--check", type=Path, required=True)
    args = parser.parse_args(argv)
    if args.command == "shadow-flagged":
        try:
            check = strict_json(Path(args.check).read_text())
        except (OSError, ValueError, Refused):
            check = None
        for path in flagged_paths(check):
            print(path)
        return 0
    if args.command == "shadow-snapshot":
        value = shadow_snapshot()
    elif args.command == "shadow-check":
        after = shadow_snapshot()
        try:
            before = strict_json(Path(args.snapshot).read_text())
        except (OSError, ValueError, Refused):
            before = None
        reasons = shadow_check(before, after)
        value = {"schema": SCHEMA, "kind": "shadow-check", "passed": not reasons, "reason_codes": reasons,
                 "after": after}
        _write(args.output, value)
        print(json.dumps({"kind": value["kind"], "passed": value["passed"], "reason_codes": reasons}))
        return 0 if not reasons else 3
    elif args.command == "record":
        value = record_toolchain(install=install_record(args.install_path, read_pip_report(args.pip_report)))
    else:
        try:
            value = run_probe(args.prepared, profile=NETWORK_PROFILES[args.network], mode=args.mode)
        except Exception as error:
            code = str(error) if isinstance(error, Refused) else "live_toolchain_probe_error"
            value = {"schema": SCHEMA, "kind": "probe", "passed": False, "reason_codes": [code]}
    _write(args.output, value)
    print(json.dumps({"kind": value["kind"], "passed": value.get("passed", True),
                      "reason_codes": value.get("reason_codes", [])}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
