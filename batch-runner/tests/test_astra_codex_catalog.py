"""The held single-slug Astra catalog: Codex 0.163.0's gpt-6-astra entry with Sol's window edit only.

Codex 0.147.0 (pinned) bundles no gpt-6-astra entry, so Astra's window and
tools come from this file alone. It holds exactly one model, so
spawn_agent(model=X) is refused for every X but gpt-6-astra (the real-binary
check is test_astra_codex_loopback.py). Model-free; no provider is called.
"""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pytest

import sol_batch_controls as controls
from core.codex_runtime_config import _toml_literal

SOURCE = controls.ROOT / "batch-runner/codex_catalogs/codex-0.163.0-models-gpt56-sol-1m.json"
SOURCE_SHA256 = "c48c24152c7aade98eab4b0d038e95f7fc9683ecb0c049b47e2aa9fc3a910d41"
WINDOW_FIELDS = ("context_window", "max_context_window", "effective_context_window_percent")


def _entries(path: Path) -> list[dict]:
    return json.loads(path.read_text(encoding="utf-8"))["models"]


def _source_astra() -> dict:
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == SOURCE_SHA256
    (entry,) = [model for model in _entries(SOURCE) if model["slug"] == controls.ASTRA_MODEL]
    return entry


def test_the_catalog_is_the_pinned_single_slug_file():
    data = controls.ASTRA_CATALOG_PATH.read_bytes()
    assert hashlib.sha256(data).hexdigest() == controls.ASTRA_CATALOG_SHA256 == (
        "a26ed4295c7d7e758af8ece3ea34131508f3efb6f87fba973e91fe6001277daa")
    assert len(data) == 66_412
    document = json.loads(data)
    assert list(document) == ["models"]
    assert [model["slug"] for model in document["models"]] == [controls.ASTRA_MODEL]


def test_rebuilding_it_from_the_0_163_0_entry_with_sols_window_edit_is_byte_equal():
    entry = dict(_source_astra())
    # The source values, recorded: 272,000 / 872,000 at the default 95%.
    assert (entry["context_window"], entry["max_context_window"]) == (272_000, 872_000)
    assert "effective_context_window_percent" not in entry
    entry["context_window"] = controls.ASTRA_PROFILE.catalog_max_window
    entry["max_context_window"] = controls.ASTRA_PROFILE.catalog_max_window
    entry["effective_context_window_percent"] = 100
    rebuilt = (json.dumps({"models": [entry]}, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    assert rebuilt == controls.ASTRA_CATALOG_PATH.read_bytes()


def test_only_the_window_fields_differ_and_they_are_sols_held_values():
    source = _source_astra()
    (held,) = _entries(controls.ASTRA_CATALOG_PATH)
    changed = {key for key in set(source) | set(held) if source.get(key) != held.get(key)}
    assert changed == set(WINDOW_FIELDS)
    assert list(held)[:-1] == list(source) and list(held)[-1] == "effective_context_window_percent"
    (sol,) = [model for model in _entries(controls.CATALOG_PATH) if model["slug"] == controls.SOL_MODEL]
    assert hashlib.sha256(controls.CATALOG_PATH.read_bytes()).hexdigest() == controls.CATALOG_SHA256
    assert {key: held[key] for key in WINDOW_FIELDS} == {key: sol[key] for key in WINDOW_FIELDS} == {
        "context_window": 1_050_000, "max_context_window": 1_050_000, "effective_context_window_percent": 100}
    # Kept as shipped: Astra's own instructions and the v2 sub-agent tools.
    assert held["model_messages"] == source["model_messages"] and held["model_messages"]
    assert held["multi_agent_version"] == source["multi_agent_version"] == "v2"
    assert "max" in {level["effort"] for level in held["supported_reasoning_levels"]}


def test_the_profile_points_at_the_file():
    astra = controls.ASTRA_PROFILE
    assert astra.runnable is True
    assert (astra.catalog_relative, astra.catalog_sha256) == (
        controls.ASTRA_CATALOG_RELATIVE, controls.ASTRA_CATALOG_SHA256)
    assert controls.ROOT / astra.catalog_relative == controls.ASTRA_CATALOG_PATH
    assert astra.bundled_window is None
    assert astra.catalog_max_window == 1_050_000 and astra.requested_window == 1_000_000
    assert controls.held_catalog_override(astra) == (
        "model_catalog_json=" + _toml_literal(str(controls.ASTRA_CATALOG_PATH)))
    # Sol's default is untouched.
    assert controls.held_catalog_override() == controls.held_catalog_override(controls.SOL_PROFILE) == (
        "model_catalog_json=" + _toml_literal(str(controls.CATALOG_PATH)))


def test_a_copy_with_one_changed_byte_refuses(tmp_path, monkeypatch):
    copy = tmp_path / "catalog" / "models.json"
    copy.parent.mkdir()
    shutil.copyfile(controls.ASTRA_CATALOG_PATH, copy)
    monkeypatch.setattr(controls, "ASTRA_CATALOG_PATH", copy)
    assert controls.held_catalog_override(controls.ASTRA_PROFILE) == "model_catalog_json=" + _toml_literal(str(copy))
    data = bytearray(copy.read_bytes())
    data[-3] ^= 0x01
    copy.write_bytes(bytes(data))
    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_catalog_unverified$"):
        controls.held_catalog_override(controls.ASTRA_PROFILE)


@pytest.mark.parametrize("change", [
    {"runnable": False}, {"catalog_sha256": None}, {"catalog_sha256": controls.CATALOG_SHA256},
    # A model with no held entry, then one whose held entry is another file.
    {"slug": "gpt-6.3-astra"}, {"slug": "gpt-6.2-astra"},
])
def test_a_profile_that_is_not_the_held_one_refuses(change):
    import dataclasses

    with pytest.raises(controls.SolLongContextRefused, match="^sol_batch_catalog_unverified$"):
        controls.held_catalog_override(dataclasses.replace(controls.ASTRA_PROFILE, **change))
