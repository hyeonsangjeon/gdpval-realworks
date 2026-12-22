#!/usr/bin/env python3
"""Compose GPT-5.6 Sol's 220 tasks into one dashboard entry, exp042_sol_full220.

exp042 is a composition of four published runs, not a run:

    exp037_sol_first25 + exp039_sol_next98 + exp040_sol_last97   (first attempt, 220 tasks)
    exp041_sol_retry10                                            (retry of 10 of them)

``scripts/compose_full220.py`` composes it, as it composes every model's 220,
from the four run names. This file holds what is exp042's alone: the bytes it
was published from. Each part's dataset revision, ``self_report.json`` and
grade are pinned to the readout's 「재현 방법」 tables, and so are the two
readouts (``with_retry.json``, ``first_attempt.json``), so a changed input is
refused rather than composed.

Booked USD is never read or written here. The parts were booked on two bases
(``list_long_context`` and ``tenant_observed_20261126``); the payload names the
bases and which parts used each, and the amounts stay in the readout.

    python -I scripts/compose_sol220_report.py            # write both outputs
    python -I scripts/compose_sol220_report.py --check    # rebuild in memory, compare, write nothing
    python -I scripts/compose_sol220_report.py --fetch    # get the four inputs (public GET, sha256-checked)
"""
from __future__ import annotations

import argparse
import importlib.util
import sys
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_builder():
    spec = importlib.util.spec_from_file_location("_compose_sol220_full220", REPO_ROOT / "scripts/compose_full220.py")
    module = importlib.util.module_from_spec(spec)
    # Its dataclasses resolve their (postponed) annotations through sys.modules.
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    return module


FULL220 = _load_builder()
Part = FULL220.Part
COMPOSITION = FULL220.Composition(
    composed_id="exp042_sol_full220",
    first_attempt=("exp037_sol_first25", "exp039_sol_next98", "exp040_sol_last97"),
    retry="exp041_sol_retry10",
    record="batch-runner/docs/run_records/sol220_readout_20261128",
    # What the two published files name as their builder, and the version they were published in.
    builder="scripts/compose_sol220_report.py",
    schema_version="composed-report-v1",
)
INPUTS = COMPOSITION.inputs
#: The two readouts, in FULL220.READOUTS' order: first_attempt.json, with_retry.json.
READOUT_SHA256 = ("28faec3706b281eb674a4ff7656dc2de3a8d63be1f782a04245f04dbb48cc08f",
                  "2b8ed497a20fb92d845c0bae0dc904b788395fa09145888f72f048d530b667e2")
#: revision and self_report_sha256: the readout's 「재현 방법」 1 table; grade_sha256: its 「재현 방법」 3.
PARTS = (
    Part("exp037_sol_first25", "first_attempt", "a996421bd618fbc3ccb200b9486423c6be91de4f",
         "69c1fde1512a2f900d4a93c3ef4f2dac8da290cdce9d56f723a94deab71d2b9a",
         "exp037_sol_first25__judge_gpt-5_6-sol__exp037_v2_sol_max__cfg_762dc4040b4b5ba8__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_a996421bd618fbc3ccb200b9486423c6be91de4f__"
         "src_87edec6c804a433a__v2.2",
         "030e088c9e749fbcdcde33a4d3d82c6e910501a3c2755bcd1f030750d8c8fb2a"),
    Part("exp039_sol_next98", "first_attempt", "ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06",
         "4b84c6157ca3f191e48415eddb3ade17c62f1fe348b32e409ed2a32c3d2231e1",
         "exp039_sol_next98__judge_gpt-5_6-sol__exp039_v2_sol_max__cfg_b1d01ade7e210fe7__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06__"
         "src_f5fce752e314d028__v2.2",
         "720d7cbaae50e3c1b7cbd4f1cecb348cbdfa39f9bcf351ceaa65db60823b4389"),
    Part("exp040_sol_last97", "first_attempt", "e8048ec75f0c582bce29c0f7263c76e6926bbbc9",
         "656c775ae1d2587e76fc12f9e3b2cf376d659cf2fd2d1963e078eb43857f7b88",
         "exp040_sol_last97__judge_gpt-5_6-sol__exp040_v2_sol_max__cfg_6d64eb6f39edb1cd__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_e8048ec75f0c582bce29c0f7263c76e6926bbbc9__"
         "src_ee5c88d4c83496a7__v2.2",
         "bb33ebced4276c58f7d8e8cf8f6bac2a79520e664ee0791e2c0b53da8753373a"),
    Part("exp041_sol_retry10", "retry", "08ac4b300b78c0c7f56a20a23d3e6746adacf377",
         "f8328cad6409d9e5c8fb1e91ad228b20c714d446c0edd27e8562fe24da747a84",
         "exp041_sol_retry10__judge_gpt-5_6-sol__exp041_v2_sol_max__cfg_44d3801699c0582d__rubric_"
         "11e7900cdcac61bc4daf59e65feb238acda98fbf__inference_08ac4b300b78c0c7f56a20a23d3e6746adacf377__"
         "src_e9595b1e599952d5__v2.2",
         "f3cf1f923f5a928b579d5c739beeeaab5115631f8226681efc355b97690fbfc7"),
)

compute_summary = FULL220.compute_summary
compute_sector_breakdown = FULL220.compute_sector_breakdown
compose_cost_summary = FULL220.compose_cost_summary
file_counts = FULL220.file_counts


def read_inputs(repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None) -> dict[str, dict]:
    """The four parts' self_reports, each part checked against its pin; refuses anything else."""
    return {name: run.report for name, run in FULL220.load(COMPOSITION, repo_root, inputs_dir, PARTS).items()}


def overlay(reports: dict[str, dict], replaces: dict[str, dict]) -> tuple[list[dict], list[dict], list[dict]]:
    return FULL220.overlay(PARTS, reports, replaces)


def compose(repo_root: Path = REPO_ROOT, inputs_dir: Path | None = None) -> tuple[bytes, bytes]:
    """(payload bytes, grade spec bytes) of exp042, from the pinned bytes only."""
    return FULL220.compose(COMPOSITION, repo_root, inputs_dir, PARTS, READOUT_SHA256)


def fetch(inputs_dir: Path) -> int:
    """Public GET of each part's self_report.json at its pinned revision; never overwrites."""
    inputs_dir.mkdir(parents=True, exist_ok=True)
    for part in PARTS:
        target = inputs_dir / f"{part.experiment_id}.self_report.json"
        url = (f"https://huggingface.co/datasets/{FULL220.HF_USER}/{part.experiment_id}/resolve/"
               f"{part.revision}/self_report.json")
        request = urllib.request.Request(url, headers={"User-Agent": "gdpval-realworks-compose/1"})
        with urllib.request.urlopen(request, timeout=60) as response:  # noqa: S310 - fixed https host
            body = response.read()
        digest = FULL220._sha256(body)
        if digest != part.self_report_sha256:
            print(f"{url}: sha256 {digest}, expected {part.self_report_sha256}", file=sys.stderr)
            return 1
        if target.exists():
            if target.read_bytes() != body:
                print(f"{target} exists and differs from the pinned file; refusing to overwrite", file=sys.stderr)
                return 1
            print(f"= {target} (already the pinned file)")
            continue
        target.write_bytes(body)
        print(f"+ {target} ({len(body)} bytes, sha256 {digest[:12]}…)")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n", 1)[0])
    parser.add_argument("--check", action="store_true", help="rebuild in memory and compare; write nothing")
    parser.add_argument("--fetch", action="store_true", help="download the four pinned inputs (public GET)")
    parser.add_argument("--repo-root", type=Path, default=REPO_ROOT)
    parser.add_argument("--inputs-dir", type=Path, default=None)
    args = parser.parse_args(argv)
    if args.fetch:
        return fetch(args.inputs_dir if args.inputs_dir is not None else args.repo_root / INPUTS)
    outputs = tuple(zip((COMPOSITION.payload, COMPOSITION.grade_spec), compose(args.repo_root, args.inputs_dir)))
    return (FULL220.check if args.check else FULL220.write)(args.repo_root, outputs)


if __name__ == "__main__":
    raise SystemExit(main())
