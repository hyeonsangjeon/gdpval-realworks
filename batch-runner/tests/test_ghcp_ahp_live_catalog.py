"""The held Codex 0.163.0 catalog differs from upstream only in Sol's three window fields.

Upstream: openai/codex rust-v0.163.0 (83086188), codex-rs/models-manager/models.json.
This mirrors #796's 0.147.0 catalog (sol_batch_controls.py CATALOG_*): bundled
Sol is 272,000 / 872,000 at 95%, so a 1,000,000 request is capped at 872K
(model_info.rs:19-28). The held copy sets 1,050,000 / 1,050,000 at 100%.
"""

import copy
import hashlib
import json
from pathlib import Path

import ghcp_ahp_live_transport as live

CATALOG = Path(live.__file__).with_name("codex_catalogs") / "codex-0.163.0-models-gpt56-sol-1m.json"
CATALOG_SHA256 = "c48c24152c7aade98eab4b0d038e95f7fc9683ecb0c049b47e2aa9fc3a910d41"
UPSTREAM_SHA256 = "943ca7fe1d19ed019054158303f0dbbd80b3bef43b3aa425a71aa7cb3fb52c2b"
HELD = {"context_window": 1_050_000, "max_context_window": 1_050_000, "effective_context_window_percent": 100}
BUNDLED = {"context_window": 272_000, "max_context_window": 872_000}


def encode(value):
    # Upstream bytes are exactly this encoding of their own parse.
    return (json.dumps(value, indent=2, ensure_ascii=False) + "\n").encode()


def test_held_catalog_bytes_are_pinned():
    raw = CATALOG.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == CATALOG_SHA256
    assert encode(json.loads(raw)) == raw


def test_reverting_the_three_sol_fields_reproduces_upstream_bytes():
    held = json.loads(CATALOG.read_bytes())
    upstream = copy.deepcopy(held)
    [sol] = [model for model in upstream["models"] if model["slug"] == "gpt-5.6-sol"]
    assert {key: sol[key] for key in HELD} == HELD
    sol.update(BUNDLED)
    del sol["effective_context_window_percent"]
    assert hashlib.sha256(encode(upstream)).hexdigest() == UPSTREAM_SHA256
    for before, after in zip(upstream["models"], held["models"]):
        if before["slug"] != "gpt-5.6-sol":
            assert before == after
        else:
            changed = {key for key in set(before) | set(after) if before.get(key) != after.get(key)}
            assert changed == set(HELD)
    assert [model["slug"] for model in held["models"]].count("gpt-5.6-sol") == 1


def test_held_window_keeps_the_requested_one_million_whole():
    from ghcp_ahp_default_policy import NATIVE_ARGS
    assert "model_context_window=1000000" in NATIVE_ARGS
    # min(requested, max_context_window) at 100% usable, as in model_info.rs.
    assert min(1_000_000, HELD["max_context_window"]) * HELD["effective_context_window_percent"] // 100 == 1_000_000
    assert min(1_000_000, BUNDLED["max_context_window"]) * 95 // 100 == 828_400


def test_catalog_is_opt_in_and_passed_as_a_startup_config_value():
    assert "model_catalog_json" not in json.dumps(live.native_args())
    args = live.native_args(CATALOG.resolve())
    assert args[-2:] == ["-c", "model_catalog_json=" + json.dumps(str(CATALOG.resolve()))]
