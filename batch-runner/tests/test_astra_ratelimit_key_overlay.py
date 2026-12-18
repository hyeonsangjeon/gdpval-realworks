"""The x-ratelimit-key fix's exact byte delta to the response capture, reversible and nothing else.

``restore_pre_ratelimit_key_fix_bytes(role, data)`` undoes exactly this fix's
hunk and requires the bytes main held at d16d85fa (PR-B and PR-C merged).
``restore_pre_astra_pr_b_bytes`` applies it first, so every test that pins
the response capture's pre-PR-B bytes (the Sol source registration, the grader
successor seal, the Astra diagnostic) still proves that PR-B and this fix are
the only changes since c2475f7e. One byte outside a hunk still fails. Every
other role is returned unchanged.

Why the fix exists: P0 (run 50170532159, 2026-12-17) got a complete HTTP 200
answer from gpt-6-astra, but Foundry's ``x-ratelimit-key`` response header
carried the deployment name. The capture treats that header as a secret and
redacted its value everywhere, so the model name vanished from the response
fields, served_model read not_reported, and the capture stopped the turn
(served_model_unverified) before Codex could run the tool probe.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
ROLE = "batch-runner/gpt56_native_response_capture.py"

#: The bytes the role held at d16d85fa, before this fix.
PRE_FIX_SHA256 = {ROLE: "70b44fe9023d284368df4b4a2e4916e7d257c6c6a8d374529d5b655c15f1db53"}

FIX_HUNKS = {
    ROLE: (
        ((
            '                                 else _SECRET_HEADER.search(name))\n'
            "                    # Foundry sends gpt-6-astra's deployment name as x-ratelimit-key.\n"
            '                    # A served-model name this capture accepts is public, so the\n'
            '                    # header stays [REDACTED] but its value must not erase the model\n'
            '                    # from every field and the body (P0 2026-12-17 stopped on\n'
            '                    # served_model_unverified). Request headers and private values\n'
            '                    # are never exempt.\n'
            '                    if is_response and value in self.served_models:\n'
            '                        continue\n'
            '                    if sensitive and value:\n'
        ),
         (
             '                                 else _SECRET_HEADER.search(name))\n'
             '                    if sensitive and value:\n'
         )),
    ),
}


def restore_pre_ratelimit_key_fix_bytes(role: str, data: bytes) -> bytes:
    """Undo exactly this fix's hunks in ``role``, requiring the d16d85fa sha; identity for any other role."""
    if role not in FIX_HUNKS:
        return data
    text = data.decode("utf-8")
    for new, old in FIX_HUNKS[role]:
        assert text.count(new) == 1, role
        text = text.replace(new, old, 1)
    restored = text.encode("utf-8")
    assert hashlib.sha256(restored).hexdigest() == PRE_FIX_SHA256[role], role
    return restored


def test_the_live_bytes_restore_to_the_d16d85fa_bytes():
    live = (ROOT / ROLE).read_bytes()
    assert hashlib.sha256(live).hexdigest() != PRE_FIX_SHA256[ROLE]
    restored = restore_pre_ratelimit_key_fix_bytes(ROLE, live)
    assert hashlib.sha256(restored).hexdigest() == PRE_FIX_SHA256[ROLE]


def test_the_fix_only_adds_lines():
    ((new, old),) = FIX_HUNKS[ROLE]
    added = new.splitlines()
    assert added[0] == old.splitlines()[0] and added[-1] == old.splitlines()[-1]
    code = [line.strip() for line in added[1:-1] if not line.strip().startswith("#")]
    assert code == ["if is_response and value in self.served_models:", "continue"]


@pytest.mark.parametrize("role", ["batch-runner/gpt56_pilot_wire_receipt.py", "batch-runner/core/codex_runner.py",
                                  "gpt56_native_response_capture.py"])
def test_every_other_role_passes_through(role):
    data = b"any bytes at all\n"
    assert restore_pre_ratelimit_key_fix_bytes(role, data) is data


@pytest.mark.parametrize("kind", ["mutated", "duplicated", "missing"])
def test_a_changed_duplicated_or_missing_hunk_names_the_role(kind):
    live = (ROOT / ROLE).read_text(encoding="utf-8")
    ((new, old),) = FIX_HUNKS[ROLE]
    if kind == "mutated":
        middle = len(new) // 2
        data = live.replace(new, new[:middle] + ("#" if new[middle] != "#" else "@") + new[middle + 1:], 1)
    elif kind == "duplicated":
        data = live + new
    else:
        data = live.replace(new, old, 1)
    assert data != live
    with pytest.raises(AssertionError) as raised:
        restore_pre_ratelimit_key_fix_bytes(ROLE, data.encode("utf-8"))
    assert ROLE in str(raised.value)


@pytest.mark.parametrize("where", ["start", "end", "after"])
def test_the_overlay_does_not_authorize_one_byte_outside_it(where):
    live = (ROOT / ROLE).read_bytes()
    if where == "start":
        data = b"#" + live
    elif where == "end":
        data = live + b"\n"
    else:
        hunk = FIX_HUNKS[ROLE][0][0].encode("utf-8")
        position = live.index(hunk) + len(hunk)
        data = live[:position] + b" " + live[position:]
    with pytest.raises(AssertionError) as raised:
        restore_pre_ratelimit_key_fix_bytes(ROLE, data)
    assert ROLE in str(raised.value)
