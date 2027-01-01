"""What the grader repair of 2027-01-02 changed in the sealed grading program, and nothing else.

The two seals of the paused pilot (``gpt56_pilot_grader_seal``, its selector
reseal) hold the bytes of the grading program as they were reviewed in 2026.
``before_the_repair(name, data)`` hands back the bytes a repaired file had on
main just before the repair, read from git, so the seal tests go on proving
that nothing else has moved. It gives no seal and no authority: the live tree
is refused by both, as it was before (docs/grader-repair-20270102.md).
"""

from __future__ import annotations

import hashlib
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

#: main before the repair.
BEFORE = "5ecee468b734b1103d0ea47674b1692366bcba50"
CHANGED_BY_THE_REPAIR = {"batch-runner/core/deliverable_selector.py", "batch-runner/core/tools/read_deliverable.py"}
ADDED_BY_THE_REPAIR = {"batch-runner/core/tools/asked_files.py"}
#: The bytes both files had there.
BEFORE_SHA256 = {
    "batch-runner/core/deliverable_selector.py":
        "07222c6b62ffb48fb0e4c3bafae53dc0dadd45f2483c9cb3d57853d07f58574d",
    "batch-runner/core/tools/read_deliverable.py":
        "f24adb8ad415a814c1c63466b2fa7c448a48c63f761ffb1e3a60316689bb41d1",
}


def before_the_repair(name: str, data: bytes) -> bytes:
    if name not in CHANGED_BY_THE_REPAIR:
        return data
    blob = subprocess.run(
        ["/usr/bin/git", "show", f"{BEFORE}:{name}"], cwd=ROOT, capture_output=True, check=True, timeout=30,
        env={"PATH": os.defpath, "LANG": "C.UTF-8", "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull,
             "GIT_NO_LAZY_FETCH": "1", "GIT_ALLOW_PROTOCOL": ""}).stdout
    assert hashlib.sha256(blob).hexdigest() == BEFORE_SHA256[name], name
    return blob


def test_the_repair_changed_two_files_and_added_one():
    assert set(BEFORE_SHA256) == CHANGED_BY_THE_REPAIR
    for name in CHANGED_BY_THE_REPAIR:
        data = (ROOT / name).read_bytes()
        assert before_the_repair(name, data) != data
    assert all((ROOT / name).is_file() for name in ADDED_BY_THE_REPAIR)
    other = ROOT / "batch-runner/core/grader.py"
    assert before_the_repair("batch-runner/core/grader.py", other.read_bytes()) == other.read_bytes()
