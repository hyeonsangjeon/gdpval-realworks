"""The pinned agent host server of the live fixed-five job: preseed, checks and records.

The live job prepares the pinned VS Code CLI 1.144.0 and its server from the probe
manifest (ghcp_ahp_probe.prepare). Left alone, that CLI resolves and serves the
latest stable server at start (VS Code 2c33b50b cli/src/commands/agent_host.rs:322-338,
cli/src/tunnels/agent_host.rs:555-561): exp043's recorded jobs were all served by
1.148.0, not 1.144.0. This module pins the server to the build named in
ghcp_ahp_live_host_pin.json, beside the unchanged manifest and CLI:

- ``preseed`` (its own workflow step, after Prepare and before the userns step,
  under /usr/bin/timeout 240 s): verify the prepared tree, download the pinned
  server archive with ghcp_ahp_probe.download, list its members (directories and
  regular files only), extract it with ghcp_ahp_probe.extract_archive as
  ``cli-data/servers/Stable-<pin commit>/server``, add it to ``lru.json`` after the
  manifest's entry, check its product.json and four member hashes, and record the
  runner placement. ``evidence/host-pin.json`` is rewritten after every phase, so a
  timeout leaves the last finished phase on disk. Exit 3 on any refusal.
- ``env``: ``VSCODE_CLI_INITIAL_AH_VERSION=<pin commit>``. The CLI's first
  resolution returns it before any update-service call and logs "Using initial
  agent host version override" (tunnels/agent_host.rs:649-670, :663-666); the
  download is then a cache hit (:608-612).
- ``verify`` (before the host starts) and ``check_handshake`` (at initialize,
  before ``authenticate``) fail closed.
- ``after``, ``override_logged`` and ``codex_processes`` only record; they never
  raise.

Only a download makes ``.locks/`` or ``*.staging-*`` entries in the cache
(cli/src/download_cache.rs:112, :180), so the cache listing before and after the
job shows any download or server switch.
"""

from __future__ import annotations

import argparse
import copy
import errno
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tarfile
import time
import urllib.parse

import ghcp_ahp_live_placement as placement
import ghcp_ahp_probe as probe
from ghcp_ahp_probe import ROOT_CHANNEL, Refused, load_manifest, require_runner, strict_json, verify_prepared

SCHEMA = "ghcp-ahp-live-host-pin-v1"
EVIDENCE_SCHEMA = "ghcp-ahp-live-host-pin-evidence-v1"
PIN_FILE = Path(__file__).with_suffix(".json")
EVIDENCE_FILE = "host-pin.json"
PRESEED_SECONDS = 240                     # == the workflow step's /usr/bin/timeout (tested)
MAX_PROCESSES = 64
ARCHIVE_NAME = "server-{short}.tgz"       # prepared/downloads/server-661626d0.tgz
HASHED_FILES = ("product.json", "node", "bin/code-server", "out/vs/platform/agentHost/node/agentHostMain.js")
INITIAL_VERSION_ENV = "VSCODE_CLI_INITIAL_AH_VERSION"
OVERRIDE_LOG = b"Using initial agent host version override: "   # VS Code 2c33b50b tunnels/agent_host.rs:663-666
ARCHIVE_ROOT = "vscode-server-linux-x64"
SERVERS = "cli-data/servers"
LRU_FILE = "lru.json"
LOCKS = ".locks"
STAGING = ".staging-"
QUALITY = "stable"
SDK_TARGET = "linux-x64"
PHASES = ("download", "extract", "check_product", "hash", "record")
MAX_PIN_BYTES = 64 * 1024
MAX_ARCHIVE_BYTES = 512 * 1024 * 1024     # ghcp_ahp_probe.load_manifest's bound on maximum_bytes
MAX_ARGV0 = 512
DOWNLOAD_HOST = "vscode.download.prss.microsoft.com"
PROC = Path("/proc")
_HEX40 = re.compile(r"[0-9a-f]{40}")
_HEX64 = re.compile(r"[0-9a-f]{64}")
_VERSION = re.compile(r"[0-9]+\.[0-9]+\.[0-9]+")


def _error(error):
    return "error:" + type(error).__name__


# --- the pin file ----------------------------------------------------------------
def _check_pin(value):
    """Every field and type; returns the value or raises live_host_pin_refused."""
    def need(condition):
        if not condition:
            raise Refused("live_host_pin_refused")
    need(type(value) is dict and set(value) == {"schema", "server", "cli", "codex_sdk_version", "env"})
    need(value["schema"] == SCHEMA)
    server, cli = value["server"], value["cli"]
    need(type(server) is dict and set(server) == {"version", "commit", "quality", "url", "bytes", "sha256",
                                                  "maximum_bytes", "hash_source", "files"})
    need(isinstance(server["version"], str) and _VERSION.fullmatch(server["version"]))
    need(isinstance(server["commit"], str) and _HEX40.fullmatch(server["commit"]))
    need(server["quality"] == QUALITY)
    need(isinstance(server["sha256"], str) and _HEX64.fullmatch(server["sha256"]))
    need(type(server["maximum_bytes"]) is int and 0 < server["maximum_bytes"] <= MAX_ARCHIVE_BYTES)
    need(type(server["bytes"]) is int and 0 < server["bytes"] <= server["maximum_bytes"])
    need(isinstance(server["hash_source"], str) and server["hash_source"])
    url = server["url"]
    parsed = urllib.parse.urlsplit(url) if isinstance(url, str) else None
    need(parsed is not None and parsed.scheme == "https" and parsed.hostname == DOWNLOAD_HOST
         and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment
         and f"/{server['commit']}/" in parsed.path)
    files = server["files"]
    need(type(files) is dict and tuple(sorted(files)) == tuple(sorted(HASHED_FILES)))
    for entry in files.values():
        need(type(entry) is dict and set(entry) == {"bytes", "sha256"} and type(entry["bytes"]) is int
             and entry["bytes"] > 0 and isinstance(entry["sha256"], str) and _HEX64.fullmatch(entry["sha256"]))
    need(type(cli) is dict and set(cli) == {"version", "commit"} and isinstance(cli["version"], str)
         and _VERSION.fullmatch(cli["version"]) and isinstance(cli["commit"], str) and _HEX40.fullmatch(cli["commit"]))
    # Two cache entries side by side: the CLI's own server and the pinned one.
    need(cli["commit"] != server["commit"])
    need(isinstance(value["codex_sdk_version"], str) and _VERSION.fullmatch(value["codex_sdk_version"]))
    need(value["env"] == {INITIAL_VERSION_ENV: server["commit"]})
    return value


def load_pin(path=PIN_FILE):
    """The pin file, strict JSON with every field and type checked."""
    raw = Path(path).read_bytes()
    if len(raw) > MAX_PIN_BYTES:
        raise Refused("live_host_pin_refused")
    try:
        value = strict_json(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        raise Refused("live_host_pin_refused") from None
    return _check_pin(value)


def pin_sha256(pin=None):
    """sha256 of the pin file, or of a caller's pin dict (canonical JSON)."""
    if pin is None:
        return hashlib.sha256(PIN_FILE.read_bytes()).hexdigest()
    return hashlib.sha256(json.dumps(pin, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def _pin(pin):
    # PIN_FILE is read at call time, so a test may point it at another file.
    return load_pin(PIN_FILE) if pin is None else _check_pin(copy.deepcopy(pin))


def env(pin=None):
    """The one environment entry that pins the CLI's first server resolution."""
    return {INITIAL_VERSION_ENV: _pin(pin)["server"]["commit"]}


# --- small helpers -----------------------------------------------------------------
def _digest(path):
    total, size = hashlib.sha256(), 0
    with open(path, "rb") as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b""):
            total.update(part)
            size += len(part)
    return total.hexdigest(), size


def _write_json(path, value):
    """Atomic rewrite: a temporary file in the same directory, then os.replace."""
    path = Path(path)
    encoded = (json.dumps(value, indent=2, sort_keys=True, allow_nan=False) + "\n").encode()
    temporary = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    with os.fdopen(os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600), "wb") as out:
        out.write(encoded)
        out.flush()
        os.fsync(out.fileno())
    os.replace(temporary, path)


def _servers(prepared):
    return Path(prepared) / SERVERS


def _entry(commit):
    return "Stable-" + commit


def _read_lru(prepared):
    path = _servers(prepared) / LRU_FILE
    if path.is_symlink() or not path.is_file():
        raise Refused("live_host_cache_lru_refused")
    value = strict_json(path.read_text())
    if type(value) is not list or not all(isinstance(item, str) for item in value):
        raise Refused("live_host_cache_lru_refused")
    return value


def _member(server_root, name):
    """A hashed member: a regular file inside server_root, no symbolic link on the way."""
    root = Path(server_root)
    path = root / name
    for part in (path, *path.parents):
        if part == root.parent:
            break
        if part.is_symlink():
            raise Refused("live_host_pin_member_mismatch")
    if not path.is_file() or not path.resolve().is_relative_to(root.resolve()):
        raise Refused("live_host_pin_member_mismatch")
    sha256, size = _digest(path)
    return {"bytes": size, "sha256": sha256}


def _members(server_root, pin):
    found = {name: _member(server_root, name) for name in HASHED_FILES}
    if found != pin["server"]["files"]:
        raise Refused("live_host_pin_member_mismatch")
    return found


# --- the cache listing -------------------------------------------------------------
def cache_listing(prepared):
    """Names under cli-data/servers, its .locks/ and *.staging-* entries, and lru.json."""
    names = sorted(os.listdir(_servers(prepared)))
    try:
        lru = _read_lru(prepared)
    except Exception as error:
        lru = _error(error)
    return {"entries": names, "locks": LOCKS in names, "staging": [name for name in names if STAGING in name],
            "lru": lru}


def cache_reasons(listing, *, manifest_commit, pin_commit):
    """Exactly {Stable-<manifest commit>, Stable-<pin commit>, lru.json}, and nothing a download leaves."""
    expected = {_entry(manifest_commit), _entry(pin_commit), LRU_FILE}
    names = set(listing.get("entries") or [])
    download = {name for name in names if name == LOCKS or STAGING in name}
    reasons = []
    if download or listing.get("locks") or listing.get("staging"):
        reasons.append("live_host_cache_download")
    if names - expected - download:
        reasons.append("live_host_cache_extra_entry")
    if expected - names:
        reasons.append("live_host_cache_missing_entry")
    return reasons


# --- preseed -----------------------------------------------------------------------
def _members_allowed(archive):
    """Before extract_archive: directories and regular files only (no link, device or FIFO)."""
    try:
        with tarfile.open(archive, "r:gz") as stream:
            for member in stream:
                if not (member.isdir() or member.isreg()):
                    raise Refused("live_host_pin_archive_member_refused")
    except tarfile.TarError:
        raise Refused("live_host_pin_archive_refused") from None


def _product(server_root, pin, manifest):
    path = Path(server_root) / "product.json"
    try:
        value = strict_json(path.read_text())
    except (OSError, ValueError, UnicodeDecodeError):
        raise Refused("live_host_pin_product_mismatch") from None
    codex = ((value.get("agentSdks") or {}).get("codex") or {}) if type(value) is dict else {}
    template = codex.get("urlTemplate") if isinstance(codex.get("urlTemplate"), str) else ""
    record = {"commit": value.get("commit") if type(value) is dict else None,
              "version": value.get("version") if type(value) is dict else None,
              "quality": value.get("quality") if type(value) is dict else None,
              "codex_version": codex.get("version"), "codex_url": template.replace("{sdkTarget}", SDK_TARGET)}
    if (record["commit"] != pin["server"]["commit"] or record["version"] != pin["server"]["version"]
            or record["quality"] != QUALITY or record["codex_version"] != manifest["codex_sdk_version"]
            or record["codex_url"] != manifest["artifacts"]["codex_sdk"]["url"]):
        raise Refused("live_host_pin_product_mismatch")
    return record


def _placement(reader):
    try:
        value = reader()
        return value if type(value) is dict else {"error": type(value).__name__}
    except Exception as error:  # noqa: BLE001 - record-only: placement never refuses the pin
        return {"error": type(error).__name__}


def preseed(prepared, evidence, *, pin=None, download=probe.download, extract=probe.extract_archive,
            clock=time.monotonic, placement_reader=placement.read_placement):
    """Place the pinned server beside the prepared one; host-pin.json after every phase. Raises Refused."""
    prepared, evidence = Path(prepared), Path(evidence)
    started = clock()
    record = {"schema": EVIDENCE_SCHEMA, "pin_sha256": None, "cli_commit": None, "server_commit": None,
              "server_version": None, "download": None, "product": None, "members": None, "servers": None,
              "lru": None, "placement": None, "phases": {}, "total_seconds": None, "refused": None,
              "failed_phase": None, "limit_seconds": PRESEED_SECONDS}
    target = evidence / EVIDENCE_FILE

    def write():
        record["total_seconds"] = round(clock() - started, 3)
        _write_json(target, record)

    phase = "identity"
    try:
        if not evidence.is_dir() or evidence.is_symlink() or os.path.lexists(target):
            raise Refused("live_host_pin_evidence_refused")
        checked = _pin(pin)
        record.update(pin_sha256=pin_sha256(pin), cli_commit=checked["cli"]["commit"],
                      server_commit=checked["server"]["commit"], server_version=checked["server"]["version"])
        write()
        manifest = load_manifest()
        if (checked["cli"] != {"version": manifest["vscode_version"], "commit": manifest["vscode_commit"]}
                or checked["codex_sdk_version"] != manifest["codex_sdk_version"]):
            raise Refused("live_host_pin_manifest_mismatch")
        verify_prepared(manifest, prepared, evidence, require_runner())
        servers = _servers(prepared)
        manifest_entry, pin_entry = _entry(manifest["vscode_commit"]), _entry(checked["server"]["commit"])
        if sorted(os.listdir(servers)) != sorted([manifest_entry, LRU_FILE]) or _read_lru(prepared) != [manifest_entry]:
            raise Refused("live_host_pin_cache_not_fresh")
        server = checked["server"]

        phase, at = "download", clock()
        downloads = prepared / "downloads"
        archive = downloads / ARCHIVE_NAME.format(short=server["commit"][:8])
        if not downloads.is_dir() or downloads.is_symlink() or os.path.lexists(archive):
            raise Refused("live_host_pin_download_refused")
        try:
            download({"url": server["url"], "maximum_bytes": server["maximum_bytes"], "sha256": server["sha256"],
                      "hash_source": server["hash_source"]}, archive)
        except Refused:
            raise
        except Exception:
            raise Refused("live_host_pin_download_failed") from None
        # The file on disk, not the downloader's own report.
        if archive.is_symlink() or not archive.is_file():
            raise Refused("live_host_pin_archive_mismatch")
        sha256, size = _digest(archive)
        if (sha256, size) != (server["sha256"], server["bytes"]):
            raise Refused("live_host_pin_archive_mismatch")
        record["download"] = {"file": "downloads/" + archive.name, "url": server["url"], "bytes": size,
                              "sha256": sha256, "hash_source": server["hash_source"]}
        record["phases"]["download"] = round(clock() - at, 3)
        write()

        phase, at = "extract", clock()
        _members_allowed(archive)
        entry = servers / pin_entry
        entry.mkdir(mode=0o700)
        try:
            extract(archive, entry)
        except tarfile.FilterError:
            raise Refused("live_host_pin_archive_member_refused") from None
        if sorted(os.listdir(entry)) != [ARCHIVE_ROOT] or (entry / ARCHIVE_ROOT).is_symlink():
            raise Refused("live_host_pin_archive_layout_refused")
        (entry / ARCHIVE_ROOT).rename(entry / "server")
        _write_json(servers / LRU_FILE, [manifest_entry, pin_entry])
        record["phases"]["extract"] = round(clock() - at, 3)
        write()

        phase, at = "check_product", clock()
        record["product"] = _product(entry / "server", checked, manifest)
        record["phases"]["check_product"] = round(clock() - at, 3)
        write()

        phase, at = "hash", clock()
        record["members"] = _members(entry / "server", checked)
        record["phases"]["hash"] = round(clock() - at, 3)
        write()

        phase, at = "record", clock()
        record["placement"] = _placement(placement_reader)
        listing = cache_listing(prepared)
        reasons = cache_reasons(listing, manifest_commit=manifest["vscode_commit"],
                                pin_commit=server["commit"])
        record["servers"], record["lru"] = listing, listing["lru"]
        if reasons or listing["lru"] != [manifest_entry, pin_entry]:
            raise Refused(reasons[0] if reasons else "live_host_cache_lru_refused")
        record["phases"]["record"] = round(clock() - at, 3)
        write()
        return record
    except Exception as error:
        code = str(error) if isinstance(error, Refused) else "live_host_pin_preseed_failed"
        record["refused"], record["failed_phase"] = code, phase
        try:
            if record["pin_sha256"] is not None or not os.path.lexists(target):
                write()
        except Exception:  # noqa: BLE001 - the refusal below still stops the step
            pass
        raise Refused(code) from None


# --- before launch -----------------------------------------------------------------
def verify(prepared, evidence, *, pin=None):
    """host-pin.json, the four members and the cache listing; returns the listing (host_cache.before)."""
    checked = _pin(pin)
    if load_manifest()["vscode_commit"] != checked["cli"]["commit"]:
        raise Refused("live_host_pin_manifest_mismatch")
    path = Path(evidence) / EVIDENCE_FILE
    try:
        if path.is_symlink() or not path.is_file():
            raise ValueError("missing")
        record = strict_json(path.read_text())
    except (OSError, ValueError, UnicodeDecodeError):
        raise Refused("live_host_pin_record_refused") from None
    if (type(record) is not dict or record.get("schema") != EVIDENCE_SCHEMA
            or record.get("pin_sha256") != pin_sha256(pin) or record.get("refused") is not None
            or record.get("server_commit") != checked["server"]["commit"]
            or record.get("cli_commit") != checked["cli"]["commit"]
            or record.get("members") != checked["server"]["files"]):
        raise Refused("live_host_pin_record_refused")
    pin_entry = _servers(prepared) / _entry(checked["server"]["commit"])
    if pin_entry.is_symlink():
        raise Refused("live_host_pin_member_mismatch")
    _members(pin_entry / "server", checked)
    listing = cache_listing(prepared)
    reasons = cache_reasons(listing, manifest_commit=checked["cli"]["commit"], pin_commit=checked["server"]["commit"])
    if reasons:
        raise Refused(reasons[0])
    return listing


# --- at the handshake --------------------------------------------------------------
def _scalar(value):
    return value if isinstance(value, str) and len(value) <= 200 else None


def observed_build(initialized):
    """serverInfo.version, _meta["vscode.build"] and the root snapshot's hostBuild; never raises."""
    try:
        result = initialized if type(initialized) is dict else {}
        server = result.get("serverInfo") if type(result.get("serverInfo")) is dict else {}
        meta = result.get("_meta") if type(result.get("_meta")) is dict else {}
        build = meta.get("vscode.build") if type(meta.get("vscode.build")) is dict else {}
        snapshots = result.get("snapshots") if type(result.get("snapshots")) is list else []
        roots = [item for item in snapshots if type(item) is dict and item.get("resource") == ROOT_CHANNEL]
        root_build = None
        if len(roots) == 1:
            state = roots[0].get("state") if type(roots[0].get("state")) is dict else {}
            state_meta = state.get("_meta") if type(state.get("_meta")) is dict else {}
            host = state_meta.get("hostBuild")
            if type(host) is dict:
                root_build = {key: _scalar(host.get(key)) for key in ("commit", "version", "quality", "date")
                              if key in host}
        else:
            root_build = f"root_snapshots:{len(roots)}"
        return {"server_version": _scalar(server.get("version")), "build_commit": _scalar(build.get("commit")),
                "build_quality": _scalar(build.get("quality")), "root_host_build": root_build}
    except Exception as error:  # noqa: BLE001 - record-only
        return {"error": type(error).__name__}


def check_handshake(initialized, *, pin=None):
    """The served build must be the pin's, before authenticate; raises live_host_build_mismatch."""
    checked = _pin(pin)["server"]
    build = observed_build(initialized)
    host = build.get("root_host_build")
    if (build.get("server_version") != checked["version"] or build.get("build_commit") != checked["commit"]
            or build.get("build_quality") != QUALITY or type(host) is not dict
            or (host.get("commit"), host.get("version"), host.get("quality")) != (
                checked["commit"], checked["version"], QUALITY)):
        raise Refused("live_host_build_mismatch")
    return build


def override_logged(buffers, *, pin=None):
    """Whether any host log tail holds the override line with the pin commit; never raises.

    Each buffer is copied with bytes() and the copy searched: no view of a live
    bytearray is held while the reader threads extend and trim it.
    """
    try:
        needle = OVERRIDE_LOG + _pin(pin)["server"]["commit"].encode()
        for name in sorted(buffers):
            if needle in bytes(buffers[name]):
                return True
        return False
    except Exception as error:  # noqa: BLE001 - record-only
        return _error(error)


# --- after the port closes ---------------------------------------------------------
def after(prepared, prepared_record):
    """The listing and its reasons, the CLI hash and lru.json, each in its own try; never raises."""
    result = {}
    try:
        checked = _pin(None)
        listing = cache_listing(prepared)
        result["listing"] = listing
        result["reasons"] = cache_reasons(listing, manifest_commit=prepared_record["vscode_commit"],
                                          pin_commit=checked["server"]["commit"])
    except Exception as error:  # noqa: BLE001 - record-only
        result["listing"] = result["reasons"] = _error(error)
    try:
        entry = prepared_record["binary_sha256"]["cli"]
        result["cli_sha256_matches"] = (_digest(Path(prepared) / entry["relative_path"])[0] == entry["sha256"]
                                        and entry["relative_path"] == "cli/code")
    except Exception as error:  # noqa: BLE001 - record-only
        result["cli_sha256_matches"] = _error(error)
    try:
        result["lru"] = _read_lru(prepared)
    except Exception as error:  # noqa: BLE001 - record-only
        result["lru"] = _error(error)
    return result


# --- the running Codex binary --------------------------------------------------------
def _inside(path, root):
    try:
        resolved = os.path.realpath(path)
        return os.path.commonpath([resolved, root]) == root
    except (ValueError, OSError):
        return False


def _read(path, limit=4096):
    with open(path, "rb") as stream:
        return stream.read(limit)


def codex_processes(proc_root=PROC, *, sdk_root, expected_sha256, limit=MAX_PROCESSES):
    """Every running Codex process with its binary's sha256; never raises.

    Selected: a ``codex*`` comm or argv[0] basename, or an exe under realpath(sdk_root)
    whose basename is ``codex``. Other executables under the SDK root (bwrap) are
    ``sdk_other`` rows with no verdict. The binary is hashed through /proc/<pid>/exe,
    or, when that link cannot be read, through an absolute argv[0] whose realpath is
    under realpath(sdk_root); each (st_dev, st_ino) once.
    """
    rows = []
    try:
        root = os.path.realpath(sdk_root)
        hashes = {}

        def hashed(path):
            info = os.stat(path)
            key = (info.st_dev, info.st_ino)
            if key not in hashes:
                hashes[key] = _digest(path)[0]
            return hashes[key]

        pids = sorted(int(name) for name in os.listdir(proc_root) if name.isdigit())
        for pid in pids:
            if len(rows) >= limit:
                rows.append({"kind": "truncated", "limit": limit})
                break
            base = Path(proc_root) / str(pid)
            try:
                comm = _read(base / "comm", 64).decode("utf-8", "replace").strip()
            except OSError:
                continue
            try:
                argv0 = _read(base / "cmdline").split(b"\0", 1)[0].decode("utf-8", "replace")[:MAX_ARGV0]
            except OSError:
                argv0 = ""
            try:
                exe, unreadable = os.readlink(base / "exe"), None
            except OSError as error:
                exe, unreadable = None, "unreadable:" + errno.errorcode.get(error.errno, str(error.errno))
            under = exe is not None and _inside(exe, root)
            selected = (comm.startswith("codex") or os.path.basename(argv0).startswith("codex")
                        or (under and os.path.basename(exe) == "codex"))
            if not selected:
                if under:
                    try:
                        digest = hashed(base / "exe")
                    except OSError as error:
                        digest = _error(error)
                    rows.append({"kind": "sdk_other", "pid": pid, "comm": comm, "exe": exe, "sha256": digest})
                continue
            row = {"kind": "codex", "pid": pid, "comm": comm, "argv0": argv0, "exe": exe or unreadable,
                   "source": None, "sha256": None, "matches": None}
            try:
                if exe is not None:
                    row["source"], row["sha256"] = "exe", hashed(base / "exe")
                elif os.path.isabs(argv0) and _inside(argv0, root):
                    row["source"], row["sha256"] = "argv0", hashed(os.path.realpath(argv0))
            except OSError as error:
                row["sha256"], row["hash_error"] = None, _error(error)
            if row["sha256"] is not None:
                row["matches"] = row["sha256"] == expected_sha256
            rows.append(row)
    except Exception as error:  # noqa: BLE001 - record-only
        rows.append({"kind": "error", "error": type(error).__name__})
    return rows


def codex_binary_reasons(rows):
    """[] on a match with no mismatch; mismatch if any Codex row hashed to another value; else unobserved."""
    hashed = [row for row in rows if type(row) is dict and row.get("kind") == "codex"
              and isinstance(row.get("sha256"), str)]
    if any(row.get("matches") is not True for row in hashed):
        return ["live_codex_binary_mismatch"]
    if hashed:
        return []
    return ["live_codex_binary_unobserved"]


# --- command line ------------------------------------------------------------------
def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    one = sub.add_parser("preseed")
    one.add_argument("--prepared", type=Path, required=True)
    one.add_argument("--evidence", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        record = preseed(args.prepared, args.evidence)
    except Refused as error:
        # Reason codes only: no path, URL or environment value reaches the Actions log.
        print(json.dumps({"refused": str(error)}))
        return 3
    print(json.dumps({"refused": None, "server_commit": record["server_commit"],
                      "total_seconds": record["total_seconds"]}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
