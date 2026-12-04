"""ghcp_ahp_live_placement: grade-run.yml's placement rule, read from fake DMI files.

Named outside tests/test_ghcp_ahp_live_*.py, so the live workflow's offline job never runs
it; backend-tests' ghcp-ahp-contracts job does.
"""

from pathlib import Path
import types

import ghcp_ahp_live_placement as placement

ROOT = Path(__file__).resolve().parents[2]
GRADE_RUN = ROOT / ".github/workflows/grade-run.yml"


def uname(release):
    return lambda: types.SimpleNamespace(release=release)


def dmi(tmp_path, vendor=None, asset_tag=None):
    root = tmp_path / "dmi"
    root.mkdir(exist_ok=True)
    for name, value in (("sys_vendor", vendor), ("chassis_asset_tag", asset_tag)):
        path = root / name
        if path.exists():
            path.unlink()
        if value is not None:
            path.write_text(value)
    return root


def test_placement_reads_dmi_and_classifies_like_grade_run(tmp_path):
    cases = [
        ("Microsoft Corporation\n", "None\n", "6.8.0-1021-generic", "azure"),
        ("Xen\n", placement.AZURE_ASSET_TAG + "\n", "6.8.0-1021-generic", "azure"),
        ("Amazon EC2\n", "\n", "6.8.0-1021-azure", "aws"),
        ("QEMU\n", "Amazon EC2\n", "6.8.0-1021-azure", "aws"),
        ("QEMU\n", "none\n", "6.8.0-1021-azure", "azure"),
        ("QEMU\n", "none\n", "6.8.0-1019-aws", "aws"),
        ("QEMU\n", "none\n", "6.8.0-1019-generic", "unknown"),
        (None, None, "6.8.0-1019-generic", "unknown"),
        (None, None, "6.8.0-1021-azure", "azure"),
    ]
    for vendor, asset_tag, kernel, cloud in cases:
        value = placement.read_placement(dmi(tmp_path, vendor, asset_tag), uname=uname(kernel))
        assert value["cloud"] == cloud, (vendor, asset_tag, kernel)
        assert value["kernel"] == kernel and value["source"] == placement.RULE_SOURCE
    # Unreadable or missing files read as "".
    value = placement.read_placement(tmp_path / "missing", uname=uname("6.8.0-1019-generic"))
    assert value["sys_vendor"] == "" and value["chassis_asset_tag"] == "" and value["cloud"] == "unknown"
    assert set(value) == {"sys_vendor", "chassis_asset_tag", "kernel", "cloud", "source"}
    # The DMI rule comes first: the vendor names the machine, the kernel only the image.
    assert placement.cloud_of("Amazon EC2", "", "6.8.0-azure") == "aws"
    assert placement.cloud_of("Microsoft Corporation", "", "6.8.0-aws") == "azure"
    # Both constants appear verbatim in grade-run.yml's rule, and RULE_SOURCE points at it.
    text = GRADE_RUN.read_text()
    assert f'"$vendor" == "{placement.AZURE_VENDOR}"' in text
    assert f'"$asset_tag" == "{placement.AZURE_ASSET_TAG}"' in text
    assert '"$vendor" == Amazon* || "$asset_tag" == Amazon*' in text
    start, end = (int(part) for part in placement.RULE_SOURCE.rsplit(":", 1)[1].split("-"))
    rule = "\n".join(text.splitlines()[start - 1:end])
    assert placement.AZURE_ASSET_TAG in rule and '*-azure*' in rule and '*-aws*' in rule
    assert 'read -r value < "/sys/class/dmi/id/$1"' in text


def test_kernel_tag_inside_the_release_counts():
    # grade-run.yml:962-965 matches *-azure* and *-aws*: contained, not a suffix.
    assert placement.cloud_of("", "", "6.8.0-1021-azure-fde") == "azure"
    assert placement.cloud_of("", "", "6.8.0-1019-aws-custom") == "aws"
    assert placement.cloud_of("", "", "6.8.0-1019-awsome") == "aws"
    assert placement.cloud_of("", "", "6.8.0-1019-generic") == "unknown"


def test_dmi_value_first_line_stripped_both_ends(tmp_path):
    root = dmi(tmp_path, "  Microsoft Corporation\t\nsecond line", "none")
    value = placement.read_placement(root, uname=uname("6.8.0-1019-generic"))
    assert value["sys_vendor"] == "Microsoft Corporation" and value["cloud"] == "azure"
    root = dmi(tmp_path, "QEMU", " \t" + placement.AZURE_ASSET_TAG + " \nAmazon")
    value = placement.read_placement(root, uname=uname("6.8.0-1019-generic"))
    assert value["chassis_asset_tag"] == placement.AZURE_ASSET_TAG and value["cloud"] == "azure"
    # Only spaces and tabs are stripped, as `read -r` with the default IFS does.
    root = dmi(tmp_path, "\tAmazon EC2  ", "")
    assert placement.read_placement(root, uname=uname("x"))["cloud"] == "aws"


def test_read_placement_never_raises(tmp_path, monkeypatch):
    def broken():
        raise RuntimeError("uname failed")
    assert placement.read_placement(dmi(tmp_path, "QEMU", "none"), uname=broken) == {"error": "RuntimeError"}
    # A DMI root the reader cannot even join a path to.
    assert placement.read_placement(None, uname=uname("6.8.0")) == {"error": "TypeError"}
    # A file read that raises something other than OSError (an OSError reads as "").
    def unreadable(path):
        raise UnicodeError("bad bytes")
    monkeypatch.setattr(placement, "_dmi", unreadable)
    assert placement.read_placement(dmi(tmp_path, "QEMU", "none"), uname=uname("6.8.0")) == {"error": "UnicodeError"}
    monkeypatch.undo()
    # The real host's files: whatever they hold, the call returns a dict and never raises.
    value = placement.read_placement()
    assert isinstance(value, dict) and ("cloud" in value or "error" in value)
