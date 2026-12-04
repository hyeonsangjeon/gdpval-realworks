"""Which cloud a hosted runner sits on, read the way grade-run.yml reads it. Record-only.

GitHub places ubuntu-24.04 jobs on Azure and on AWS. grade-run.yml's "Refuse a runner
outside Azure" step (.github/workflows/grade-run.yml:916-989) reads two DMI files and the
kernel release and decides with one rule (:956-966). This module applies the same rule so
a live job can record where it ran. It never refuses anything: the GHCP live jobs use no
Azure login, and a placement value is never a gate.

- ``sys_vendor`` and ``chassis_asset_tag`` come from /sys/class/dmi/id. Each value is the
  file's first line only, with spaces and tabs stripped from both ends, as dmi()'s
  ``read -r`` reads it (:943-949); an unreadable file reads as "".
- The rule, in grade-run.yml's order: azure if the vendor is "Microsoft Corporation" or the
  asset tag is the Azure tag; aws if either starts with "Amazon"; otherwise azure if the
  kernel release contains "-azure", then aws if it contains "-aws" (``*-azure*`` and
  ``*-aws*``, :962-965); otherwise "unknown".

Used by ghcp_ahp_live_lo_diag.py (the HOST arm and the run record).
"""

from __future__ import annotations

import os
from pathlib import Path

DMI_ROOT = Path("/sys/class/dmi/id")
AZURE_VENDOR = "Microsoft Corporation"
AZURE_ASSET_TAG = "7783-7084-3265-9085-8269-3286-77"
AMAZON_PREFIX = "Amazon"
RULE_SOURCE = ".github/workflows/grade-run.yml:956-966"
MAX_DMI_BYTES = 4096


def cloud_of(vendor: str, asset_tag: str, kernel: str) -> str:
    """'azure' | 'aws' | 'unknown', in grade-run.yml's order: DMI first, then whether the
    kernel release CONTAINS '-azure', then '-aws' (*-azure*, *-aws*; grade-run.yml:962-965)."""
    if vendor == AZURE_VENDOR or asset_tag == AZURE_ASSET_TAG:
        return "azure"
    if vendor.startswith(AMAZON_PREFIX) or asset_tag.startswith(AMAZON_PREFIX):
        return "aws"
    if "-azure" in kernel:
        return "azure"
    if "-aws" in kernel:
        return "aws"
    return "unknown"


def _dmi(path: Path) -> str:
    """The first line, spaces and tabs stripped from both ends; '' when unreadable."""
    try:
        with open(path, "rb") as stream:
            data = stream.read(MAX_DMI_BYTES)
    except OSError:
        return ""
    return data.split(b"\n", 1)[0].decode("utf-8", "replace").strip(" \t")


def read_placement(dmi_root: Path = DMI_ROOT, uname=os.uname) -> dict:
    """{'sys_vendor', 'chassis_asset_tag', 'kernel', 'cloud', 'source'}.
    Each DMI value is the file's first line only, with spaces and tabs stripped from both
    ends, as dmi()'s `read -r` reads it (grade-run.yml:943-949); '' when unreadable.
    Never raises (any exception gives {'error': '<exception type>'}); record-only."""
    try:
        root = Path(dmi_root)
        vendor = _dmi(root / "sys_vendor")
        asset_tag = _dmi(root / "chassis_asset_tag")
        kernel = str(uname().release)
        return {"sys_vendor": vendor, "chassis_asset_tag": asset_tag, "kernel": kernel,
                "cloud": cloud_of(vendor, asset_tag, kernel), "source": RULE_SOURCE}
    except Exception as error:  # noqa: BLE001 - record-only: a placement read never fails the caller
        return {"error": type(error).__name__}
