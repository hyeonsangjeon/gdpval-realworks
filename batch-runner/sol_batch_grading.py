#!/usr/bin/env python3
"""Owner-approved USD admissions for paid Sol Max grades, one per approved pair.

grade-run.yml runs ``preflight`` for every generic grade, before any Azure
login, and runs ``run`` in place of ``python step8_grade.py`` only when that
preflight answered ``enabled=true``. It applies only to the pairs in
:data:`APPROVALS`: one experiment graded with one config, under one ceiling.
Any other grade gets ``enabled=false`` and runs step 8 as before. The config
half of a pair never grades another experiment, so a copied config cannot
carry an approval elsewhere. Where an approval is ``exclusive_experiment``
(the Sol batch), the experiment half is never graded by another config either,
so the batch cannot be graded by a config its ceiling was not sized for.

:data:`EXP036_SOL_BATCH`: the owner's USD 200 (approved 2026-11-05) covers the
solve run and its grade together. ``preflight`` seeds the grade's admission
with what is already committed:

* the solve spend that ``sol_batch_controls`` booked onto each published task
  row (self_report.json ``observability.budget_metrics``), cross-checked
  against a lower bound priced from the published cost_ledger.jsonl;
* a fixed allowance for the step 6 narrative, which runs outside both ledgers;
* every grading journal already committed for this experiment.

:data:`EXP035_PARITY` (approved 2026-11-06): regrading only the exp035 tasks
whose deliverable selection the reviewed selector changed, under the approved
grading-only ceiling (:data:`EXP035_PARITY_CEILING_USD`). Its seed is every
committed journal of that approval; there is no solve spend, because exp035's
inference is not part of it.

:data:`EXP037_FIRST25` (approved 2026-11-06): the first 25 tasks of the Sol
220 under one USD 700 ceiling for the solve run and its grade together.
:data:`EXP038_REST195` registers the other 195 with no approval and no ceiling,
and stays that way: after exp037's readout the owner had them run as two
experiments instead, :data:`EXP039_NEXT98` and :data:`EXP040_LAST97` (approved
2026-11-14), each under one USD 2,500 ceiling for its solve and grade.
:data:`EXP041_RETRY10` (approved 2026-11-26): the ten tasks those two lost to
Azure-side failures, solved and graded once more under one USD 220 ceiling on
the tenant_observed_20261126 basis.

The gpt-6-astra plan registers seven more pairs, each approved 2026-12-18
(exp047 for P1, the other six for P2): the two
Astra runs (:data:`EXP047_ASTRA_FIXED5`, :data:`EXP048_ASTRA_HEAD20`), whose
solve books on astra_list_20261216 (``solve_booking_basis``) and whose judge
rows book on tenant_observed_20261126; their same-week Sol control
:data:`EXP049_SOL_CTL20`; and four grading-only repeats at run ordinal 2
(:data:`EXP037_PANEL_R2` to :data:`EXP041_PANEL_R2`), each grading the panel
tasks one Sol 220 stage holds, under its own ceiling, with its journals in
``<slug>/_repeats/run-002/`` (:func:`journal_directory`). A run-ordinal
approval admits a grade at that ordinal only, and the experiment's other
approvals never grade at it (:func:`check_run_ordinal`).

The plan's P2b adds two Sol batch pairs, registered and approved together on
2026-12-19: the Astra run :data:`EXP050_ASTRA_EXT25` (solve on
astra_list_20261216, judge rows on tenant_observed_20261126, as exp048's) and
its same-week Sol control :data:`EXP051_SOL_CTL25`, over the panel's 25-task
extension.

The Astra 220 completion adds two Astra runs, registered and approved together
on 2026-12-21: :data:`EXP052_ASTRA_REST88` and :data:`EXP053_ASTRA_REST87`,
the 175 tasks outside the panel and its extension, with exp050's bases.

The audio sample adds two runs, registered together on 2026-12-21:
:data:`EXP054_ASTRA_AUDIO4` and :data:`EXP055_SOL_AUDIO4`, the four tasks with
audio reference files solved with gpt-audio-1.5 as a solve-time audio
preprocessor, with exp050's and exp051's bases. exp055's approval was withdrawn
on 2026-12-22, before it ran. Its rerun adds two more, both approved on that
day: :data:`EXP057_ASTRA_NOTES3` and :data:`EXP058_SOL_NOTES3`, three of the
four tasks with saved listening notes in front of the prompt.

gpt-6.2-astra's first run, :data:`EXP060_A62_HEAD45` (approved 2026-12-22):
the 45 tasks of exp048 and exp050, its solve on astra62_list_20261222 and its
judge rows on tenant_observed_20261126.

The Astra 220's one retry round, :data:`EXP056_ASTRA_RETRY`, registered on
2026-12-24 under the completion's approval of 2026-12-21: the twelve tasks of
exp048, exp050, exp052 and exp053 that ended on a fault of Azure's, with
exp053's bases.

Six tasks once more on gpt-5.6-sol, :data:`EXP063_SOL_MARKED6`, registered on
2026-12-27 (docs/astra-preregistration-amendment-17.md), with exp051's bases.

The other 175 of the 220 tasks on gpt-6.2-astra, :data:`EXP061_A62_REST88` and
:data:`EXP062_A62_REST87`, registered on 2026-12-28
(docs/astra62-preregistration-amendment-2.md) and approved 2026-12-27, with exp060's
bases. :data:`EXP064_A62_RETRY` is the one retry round of these 220
(docs/astra62-preregistration-amendment-3.md), with the same bases.

For a Sol run the published task list must be the one sol_batch_controls
registers, in its order, so the grade covers the whole approved scope and is
never a diagnostic subset; and every committed grade of the pair must name a
writing run whose journal is committed, so sequential resume chunks share one
ceiling with no chunk's spend missing.

An entry whose ``approved`` is ``None`` registers a pair without admitting it:
the pair is refused once its two YAML files are read, before anything
published or committed is ("registered but not approved for spending"); its
config grades no other experiment, an exclusive entry's experiment is graded
by no other config (a non-exclusive entry's experiment with another config
stays inert, like any grade no approval names), and no journal can claim it.
:func:`approval_problems` holds every entry to the registry's rules.

An approval defines the scope it pays for: the whole published run (the Sol
batch) or the config's pinned task list (a grading-only approval). ``run``
refuses step 8's ``--tasks`` and ``--limit``, which would grade a subset of it
under the same ceiling.

``run`` then lets step 8 grade under a per-request admission that refuses any
request whose reservation would carry that total past the ceiling. A refusal
surfaces in step 8 as ``GradingUsdStopped``: the finished tasks are saved as a
partial and step 8 exits 4, which never requests another paid chunk.

Run control only. Nothing here changes what step 8 or core score, which tasks
are in scope, or any byte of a sealed file.

The one runtime patch. step8_grade.py and core/** were byte-sealed by #794
until PR-B moved core/codex_runner.py once; the seal now refuses this tree.
step8 hands ``usd_admission`` to ``open_cost_recorder`` only for the paused
pilot (step8_grade.py:2536-2638, via gpt56_pilot_usd_budget.is_pilot_grading
and open_grading_admission at :686-718), and parse_args (:567-656) takes no
other admission input. :func:`install_admission` therefore rebinds exactly one
name, the module global ``step8_grade.open_cost_recorder`` (imported at :36,
called once at :2941-2946), to a closure that passes
``core.cost_metering.open_cost_recorder`` (:1009-1063) this module's
admission. CostRecorder already applies that reviewed interface: check_client
at :691-692, and grading_request, unattributed, reserve, finish and abandon at
:888-976. This module still edits no file, so its patch moves neither
grader_source_hash nor any seal. An identity check refuses if a future
reseal moves that name.

Top-level imports are the standard library and yaml only. Everything else is
imported after :func:`applies` has found this grade's approval, so the
``enabled=false`` path that every other paid grade now passes cannot fail on
an import.
"""

from __future__ import annotations

import argparse
import glob
import hashlib
import json
import os
import re
import stat
import sys
import threading
import time
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import MappingProxyType
from typing import Any, Callable, Iterator, Mapping, NoReturn, Sequence

import yaml

SOLVE_SEED_SOL_BATCH = "sol_batch_controls"
SOLVE_SEED_NONE = "none"
#: Twins of sol_batch_controls.BASIS_LIST_LONG, BASIS_TENANT_20261126,
#: BASIS_ASTRA_LIST_20261216 and BASIS_ASTRA62_LIST_20261222, as strings so
#: the inert path imports nothing more. BOOKING_BASES are the bases a
#: gpt-5.6-sol judge's rows book on; SOLVE_ONLY_BASES are never a Sol judge's
#: (astra_list_20261216 prices a gpt-6-astra solve and, as a stand-in, a
#: gpt-6.3-astra judge: JUDGE_BOOKING_BASES; astra62_list_20261222 prices a
#: gpt-6.2-astra solve and no judge).
#: A test holds sol_batch_controls.BOOKING_BASES == BOOKING_BASES | SOLVE_ONLY_BASES.
BASIS_LIST_LONG = "list_long_context"
BASIS_TENANT_20261126 = "tenant_observed_20261126"
BASIS_ASTRA_LIST_20261216 = "astra_list_20261216"
BASIS_ASTRA62_LIST_20261222 = "astra62_list_20261222"
BOOKING_BASES = frozenset({BASIS_LIST_LONG, BASIS_TENANT_20261126})
SOLVE_ONLY_BASES = frozenset({BASIS_ASTRA_LIST_20261216, BASIS_ASTRA62_LIST_20261222})
#: The judges an approval may name (Approval.judge_model), each with the bases
#: its judge rows may book on. gpt-5.6-sol is the pre-registered judge of
#: every entry. gpt-6.3-astra is a second judge for grading-only repeats only
#: (owner 2026-12-19 "둘 다", docs/astra-preregistration-amendment-4.md). It
#: has no Azure retail meter yet (Retail Prices API, 2026-12-19), so its rows
#: book on astra_list_20261216: gpt-6-astra's list x 1.05, which is at or above
#: gpt-6.2-astra's list on every meter, so the ceiling over-counts rather than
#: under-counts. Its config's visual perception uses the same model; audio
#: perception keeps gpt-audio-1.5 and the audio stand-in (Foundry takes no
#: audio input for gpt-6.3-astra).
SOL_JUDGE = "gpt-5.6-sol"
ASTRA63_JUDGE = "gpt-6.3-astra"
JUDGE_BOOKING_BASES: Mapping[str, frozenset[str]] = MappingProxyType({
    SOL_JUDGE: BOOKING_BASES,
    ASTRA63_JUDGE: frozenset({BASIS_ASTRA_LIST_20261216}),
})
#: Every basis a grading journal or admission may book on.
JUDGE_ROW_BASES = frozenset().union(*JUDGE_BOOKING_BASES.values())


@dataclass(frozen=True)
class Approval:
    """One owner-approved (experiment, grading config) pair and its USD ceiling.

    With ``approved`` None the pair is registered but admits nothing yet: it is
    refused once the experiment YAML and the config are read, before anything
    published or committed is. Its config grades nothing else, and when
    ``exclusive_experiment`` is set its experiment is graded by nothing else.
    """

    #: ``experiment.id`` in experiments/<id>.yaml; the YAML must be named after it.
    experiment_id: str
    #: ``config_name`` of the one grading config this approval admits.
    config_name: str
    #: The combined ceiling; None exactly when ``approved`` is None.
    ceiling_usd: Decimal | None
    #: SOLVE_SEED_SOL_BATCH: the ceiling also covers the solve run, seeded from
    #: what sol_batch_controls booked. SOLVE_SEED_NONE: grading spend only.
    solve_seed: str
    #: True: no other config may grade this experiment (the Sol batch).
    exclusive_experiment: bool
    #: Pinned inference commit, or None when the dispatch names it.
    inference_revision: str | None
    #: step 8's ordered-task-ids SHA-256 of the config's pinned scope, or None
    #: when the config pins none and the grade covers the whole published run.
    task_ids_sha256: str | None
    #: The owner's dated approval, or None: registered, not approved.
    approved: str | None
    #: One of BOOKING_BASES: the rates every reservation and settlement of
    #: this approval books at, and its journals' basis. A Sol batch entry's
    #: twin in sol_batch_controls.RUNS names the same one, unless
    #: solve_booking_basis is set.
    booking_basis: str = BASIS_LIST_LONG
    #: The basis the solve books on when it is not booking_basis: one of
    #: SOLVE_ONLY_BASES, on a Sol batch approval whose judge rows book on
    #: tenant_observed_20261126. None (every entry before the Astra runs):
    #: booking_basis.
    solve_booking_basis: str | None = None
    #: None: the approval admits a grade at whatever run ordinal the dispatch
    #: names, and its journals live in JOURNAL_DIR/<slug>/ (every entry before
    #: the panel regrades). 2..MAX_RUN_ORDINAL: a grading-only repeat of a run
    #: another approval already graded; it admits only a grade at that
    #: ordinal, and its journals live in JOURNAL_DIR/<slug>/_repeats/run-NNN/
    #: (journal_directory), apart from every other approval of the experiment.
    run_ordinal: int | None = None
    #: The judge, and visual-perception, model of the approval's config: a key
    #: of JUDGE_BOOKING_BASES. SOL_JUDGE on every entry before the second-judge
    #: repeats; another judge only on a grading-only repeat. The preflight
    #: holds the config's judge block to the template's with this model set
    #: (_judge_block), and booking_basis to one of its judge's bases.
    judge_model: str = SOL_JUDGE


EXP036_SOL_BATCH = Approval(
    experiment_id="exp036_sol_fixed5",
    config_name="exp036_v2_sol_max",
    ceiling_usd=Decimal("200"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved="2026-11-05 owner: USD 200 for the exp036 solve run and its grade together",
)
#: The parity regrade's automatic stop: the owner's USD 200 of 2026-11-06,
#: 12:20 KST ("한도 높여. 중간에 멈출 확률 제로로": raise the ceiling, make
#: the chance of stopping midway zero). Priced at the Sol list meter from
#: exp035's own token counts, the eight tasks' 424 items are expected to cost
#: about USD 62 (p99 112); one draw in a million passed 200. This is the one
#: place the figure lives, and test_sol_batch_grading_approvals pins it.
EXP035_PARITY_CEILING_USD = Decimal("200")
EXP035_PARITY = Approval(
    experiment_id="exp035_codex_foundry_full220",
    config_name="e35par",
    ceiling_usd=EXP035_PARITY_CEILING_USD,
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0",
    task_ids_sha256="b2ed72124660d52d20ffb3af870fa308a3ebdf3b2bbe4aed9dc495f240ac4851",
    approved=("2026-11-06 owner (\"셋다 예\", 01:55 KST): regrade the exp035 tasks whose"
              " deliverable selection the reviewed selector changed, for parity; stop automatically"
              " at USD 200 (\"한도 높여. 중간에 멈출 확률 제로로\", 12:20 KST)"),
)
#: The first stage of the Sol 220. Its ceiling and config have a twin in
#: sol_batch_controls.RUNS["exp037_sol_first25"], which also splits the 700
#: into 550 solve and 150 grading; the preflight refuses the two if they
#: disagree, and test_sol_batch_runs holds them equal.
EXP037_FIRST25 = Approval(
    experiment_id="exp037_sol_first25",
    config_name="exp037_v2_sol_max",
    ceiling_usd=Decimal("700"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-11-06 owner (\"셋다 예\", 01:55 KST): solve and grade the first 25 tasks of the"
              " Sol 220 first, the other 195 only after a new approval; USD 700 for the exp037 solve"
              " run and its grade together (\"700으로 올려\", 12:30 KST)"),
)
#: The remaining 195 of the Sol 220: registered so that neither half grades
#: anything else, refused until the owner approves a ceiling from exp037's
#: readout.
EXP038_REST195 = Approval(
    experiment_id="exp038_sol_rest195",
    config_name="exp038_v2_sol_max",
    ceiling_usd=None,
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=None,
)
#: exp038's 195 as two experiments (owner 2026-11-14): each twin of its
#: sol_batch_controls.RUNS entry, USD 2,500 for its solve and grade together.
EXP039_NEXT98 = Approval(
    experiment_id="exp039_sol_next98",
    config_name="exp039_v2_sol_max",
    ceiling_usd=Decimal("2500"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-11-14 owner (\"추천대로\"): exp037's readout failed R3 and R4, so solve and grade"
              " exp038's 195 as two experiments; USD 2,500 for this one's solve and grade together"),
)
EXP040_LAST97 = Approval(
    experiment_id="exp040_sol_last97",
    config_name="exp040_v2_sol_max",
    ceiling_usd=Decimal("2500"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-11-14 owner (\"추천대로\"): exp037's readout failed R3 and R4, so solve and grade"
              " exp038's 195 as two experiments; USD 2,500 for this one's solve and grade together"),
)
#: The ten tasks exp039 and exp040 lost to Azure-side failures, solved and
#: graded once more (owner 2026-11-26): twin of
#: sol_batch_controls.RUNS["exp041_sol_retry10"], the first entry booked on
#: tenant_observed_20261126.
EXP041_RETRY10 = Approval(
    experiment_id="exp041_sol_retry10",
    config_name="exp041_v2_sol_max",
    ceiling_usd=Decimal("220"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-11-26 owner (\"Azure 오류 10건\"; \"USD 220 (추천)\"): solve and grade again the ten"
              " tasks exp039 and exp040 lost to Azure-side failures; USD 220 at tenant_observed_20261126"
              " for this run's solve and grade together. The parents' remaining limits (947.32 and"
              " 1,025.87) are at the list meter, and 220 x 22.50 / 5.25 = 942.86 <= 947.32"),
    booking_basis=BASIS_TENANT_20261126,
)
#: The gpt-6-astra plan (docs/astra-preregistration.md): registered
#: unapproved by PR-C. The owner approved each paid step separately, by a
#: pull request that set ``approved`` and ``ceiling_usd`` here and the money
#: fields of the twin in sol_batch_controls.RUNS; the plan revised the P2
#: caps after P1 (docs/astra-preregistration-amendment-3.md).
#:
#: P1 (exp036's five tasks on gpt-6-astra): the solve books on
#: astra_list_20261216, judge rows and journals on tenant_observed_20261126.
#: Approved 2026-12-18: USD 200 (30 grading reserve, 60 attempt reserve,
#: admit while booked solve <= 110).
EXP047_ASTRA_FIXED5 = Approval(
    experiment_id="exp047_astra_fixed5",
    config_name="exp047_v2_sol_max",
    ceiling_usd=Decimal("200"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-18 owner (\"진행\"): P1, solve exp036's five tasks on gpt-6-astra and grade them;"
              " USD 200 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: P2 Astra (the 20 frozen panel tasks). Registered at a placeholder USD
#: 450; revised after P1 and approved 2026-12-18: USD 225 (70 grading
#: reserve, 60 attempt reserve, admit while booked solve <= 95).
EXP048_ASTRA_HEAD20 = Approval(
    experiment_id="exp048_astra_head20",
    config_name="exp048_v2_sol_max",
    ceiling_usd=Decimal("225"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, solve the 20 panel tasks on gpt-6-astra and grade"
              " them; USD 225 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: P2 same-week Sol control (the same 20 tasks, the held single-slug Sol
#: catalog), solve and judge on tenant_observed_20261126 as exp041.
#: Approved 2026-12-18 at its registered USD 200 (70 / 30 / admit <= 100).
EXP049_SOL_CTL20 = Approval(
    experiment_id="exp049_sol_ctl20",
    config_name="exp049_v2_sol_max",
    ceiling_usd=Decimal("200"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, the same-week Sol control: solve the 20 panel"
              " tasks on gpt-5.6-sol and grade them; USD 200 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
)
#: P2's Sol regrade: exp042's existing Sol outputs for the 20 panel tasks,
#: graded again at run ordinal 2, one grading-only approval per source run,
#: each pinned to that run's published revision and to the panel tasks it
#: holds (in its own upload order; exp041's retry replaces exp039's
#: 46b34f78, as in the composite). Each grades into
#: data/grades/_diagnostic/<ordered sha>/_repeats/run-002/ and never replaces
#: the published grade. USD 100 in all, split USD 10 each plus 60 by
#: catalogue rubric items (76 / 378 / 470 / 53 of 977), largest remainder:
#: 15 / 33 / 39 / 13; approved 2026-12-18 at these registered figures.
EXP037_PANEL_R2 = Approval(
    experiment_id="exp037_sol_first25",
    config_name="exp037_panel_r2",
    ceiling_usd=Decimal("15"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="a996421bd618fbc3ccb200b9486423c6be91de4f",
    task_ids_sha256="0da865d6d10ce9c3e2a505d9a221f3d609cf4bfb4e5a1fe4d9f99fcf45f7c27e",
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, regrade exp037_sol_first25's 2 panel tasks at run"
              " ordinal 2; USD 15 of the regrades' USD 100"),
    booking_basis=BASIS_TENANT_20261126,
    run_ordinal=2,
)
EXP039_PANEL_R2 = Approval(
    experiment_id="exp039_sol_next98",
    config_name="exp039_panel_r2",
    ceiling_usd=Decimal("33"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06",
    task_ids_sha256="fd9233db152d2fa31ad6a6cb75454b9c97b72b4fa8259dbae1a1b1f590498cb8",
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, regrade exp039_sol_next98's 7 panel tasks at run"
              " ordinal 2; USD 33 of the regrades' USD 100"),
    booking_basis=BASIS_TENANT_20261126,
    run_ordinal=2,
)
EXP040_PANEL_R2 = Approval(
    experiment_id="exp040_sol_last97",
    config_name="exp040_panel_r2",
    ceiling_usd=Decimal("39"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="e8048ec75f0c582bce29c0f7263c76e6926bbbc9",
    task_ids_sha256="705397470d3e2c673e83a3dca6caa28baaba0565011372b5134b4291cad20aea",
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, regrade exp040_sol_last97's 10 panel tasks at run"
              " ordinal 2; USD 39 of the regrades' USD 100"),
    booking_basis=BASIS_TENANT_20261126,
    run_ordinal=2,
)
EXP041_PANEL_R2 = Approval(
    experiment_id="exp041_sol_retry10",
    config_name="exp041_panel_r2",
    ceiling_usd=Decimal("13"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="08ac4b300b78c0c7f56a20a23d3e6746adacf377",
    task_ids_sha256="f81b7bc2b0268c1d015aa5859f4478fe9dfae63073b9c710c86703063ce91c75",
    approved=("2026-12-18 owner (\"보내\", 17:49 UTC): P2, regrade exp041_sol_retry10's 1 panel task at run"
              " ordinal 2; USD 13 of the regrades' USD 100"),
    booking_basis=BASIS_TENANT_20261126,
    run_ordinal=2,
)
#: P2's second judge (owner 2026-12-19 "둘 다"; amendment 4): exp048's
#: published outputs for all 20 panel tasks, graded again at run ordinal 2 by
#: gpt-6.3-astra at max, the template's judge block with only the judge and
#: visual model set. gpt-5.6-sol stays the pre-registered primary judge and
#: the D-5 decision reads only its grade; this one is a cross-check. Its rows
#: book on astra_list_20261216 (JUDGE_BOOKING_BASES). The full pin makes it a
#: complete grade under data/grades/_repeats/run-002/, which the dashboard
#: does not read. Its ceiling is its own, apart from every P2 cap.
EXP048_A63_R2 = Approval(
    experiment_id="exp048_astra_head20",
    config_name="exp048_a63",
    ceiling_usd=Decimal("100"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="3194c699e9805305dfec291a6bab265d4a985d68",
    task_ids_sha256="7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e",
    approved=("2026-12-19 owner (\"좋아\"): P2's second judge, grade exp048_astra_head20's 20 panel tasks"
              " again at run ordinal 2 with gpt-6.3-astra; USD 100, apart from the P2 caps"),
    booking_basis=BASIS_ASTRA_LIST_20261216,
    run_ordinal=2,
    judge_model=ASTRA63_JUDGE,
)
#: The same second judge on the same-week Sol control: exp049's published
#: outputs for all 20 panel tasks, in the same upload order as exp048's,
#: graded again at run ordinal 2 by gpt-6.3-astra (amendment 4, which named
#: this registration; owner "좋아", USD 100). exp048's repeat stopped at its
#: USD 100 ceiling after 12 of 20 tasks; the owner kept both ceilings as
#: approved (2026-12-19, "그대로"), so this grade may also stop partway and
#: the readout compares the tasks both repeats reached (amendment 5).
EXP049_A63_R2 = Approval(
    experiment_id="exp049_sol_ctl20",
    config_name="exp049_a63",
    ceiling_usd=Decimal("100"),
    solve_seed=SOLVE_SEED_NONE,
    exclusive_experiment=False,
    inference_revision="be5134e92223595e8e4c57b573b8be62364c2052",
    task_ids_sha256="7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e",
    approved=("2026-12-19 owner (\"좋아\", then \"그대로\"): P2's second judge, grade exp049_sol_ctl20's 20"
              " panel tasks again at run ordinal 2 with gpt-6.3-astra; USD 100, apart from the P2 caps"),
    booking_basis=BASIS_ASTRA_LIST_20261216,
    run_ordinal=2,
    judge_model=ASTRA63_JUDGE,
)
#: P2b Astra: the panel's 25-task extension (docs/astra-preregistration.md
#: section 4) on gpt-6-astra, twin of sol_batch_controls.RUNS
#: ["exp050_astra_ext25"]. Registered and approved together on 2026-12-19
#: (docs/astra-preregistration-amendment-6.md) at USD 315, split as section 12
#: says from P2's measured rates: 105 grading reserve (exp048's grade spend per
#: judged rubric item, 922 of the panel's 977, x 1,190 x 1.3 + 2.00), 60
#: attempt reserve, admit while booked solve <= 150. Judge gpt-5.6-sol at
#: max, as exp048's; no second judge.
EXP050_ASTRA_EXT25 = Approval(
    experiment_id="exp050_astra_ext25",
    config_name="exp050_v2_sol_max",
    ceiling_usd=Decimal("315"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-19 owner (\"P2B도 진행이라고\", about 18:00 UTC): P2b, solve the 25 extension tasks on"
              " gpt-6-astra and grade them; USD 315 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: P2b same-week Sol control (the same 25 tasks, the held single-slug Sol
#: catalog), solve and judge on tenant_observed_20261126 as exp049.
#: Registered and approved together on 2026-12-19
#: (docs/astra-preregistration-amendment-6.md): USD 180 (86 / 30 /
#: admit <= 64).
EXP051_SOL_CTL25 = Approval(
    experiment_id="exp051_sol_ctl25",
    config_name="exp051_v2_sol_max",
    ceiling_usd=Decimal("180"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-19 owner (\"P2B도 진행이라고\", about 18:00 UTC): P2b, the same-week Sol control: solve"
              " the 25 extension tasks on gpt-5.6-sol and grade them; USD 180 for the solve and its grade"
              " together"),
    booking_basis=BASIS_TENANT_20261126,
)
#: The Astra 220 completion (docs/astra-preregistration-amendment-9.md): the
#: first 88 of the 175 base-corpus tasks outside the panel and its extension,
#: on gpt-6-astra, twin of sol_batch_controls.RUNS["exp052_astra_rest88"].
#: Registered and approved together with exp053 on 2026-12-21 at USD 850 (325
#: grading reserve, 60 attempt reserve, admit while booked solve <= 465), from
#: P2 and P2b's measured rates. Judge gpt-5.6-sol at max, as exp048's and
#: exp050's; no second judge.
EXP052_ASTRA_REST88 = Approval(
    experiment_id="exp052_astra_rest88",
    config_name="exp052_v2_sol_max",
    ceiling_usd=Decimal("850"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-21 owner (\"보내\"): the Astra 220 completion, solve the first 88 of the 175 tasks on"
              " gpt-6-astra and grade them; USD 850 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: The Astra 220 completion's last 87 tasks, twin of
#: sol_batch_controls.RUNS["exp053_astra_rest87"]: USD 830 (310 / 60 /
#: admit <= 460), bases and judge as exp052.
EXP053_ASTRA_REST87 = Approval(
    experiment_id="exp053_astra_rest87",
    config_name="exp053_v2_sol_max",
    ceiling_usd=Decimal("830"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-21 owner (\"보내\"): the Astra 220 completion, solve the last 87 of the 175 tasks on"
              " gpt-6-astra and grade them; USD 830 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: The audio sample on gpt-6-astra, twin of
#: sol_batch_controls.RUNS["exp054_astra_audio4"]: USD 305 (20 / 60 /
#: admit <= 225), bases and judge as exp050.
EXP054_ASTRA_AUDIO4 = Approval(
    experiment_id="exp054_astra_audio4",
    config_name="exp054_v2_sol_max",
    ceiling_usd=Decimal("305"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-21 owner (\"오디오를 붙였을 때의 점수만 파이프라인 하나 돌려보자\"; cap \"보내\", 09:16 UTC):"
              " the audio sample, solve the four audio tasks on gpt-6-astra with gpt-audio-1.5 in front and"
              " grade them; USD 305 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: The audio sample on gpt-5.6-sol, twin of
#: sol_batch_controls.RUNS["exp055_sol_audio4"]. Approved 2026-12-21 at USD
#: 260 and withdrawn 2026-12-22 (docs/astra-preregistration-amendment-12.md,
#: section 7). It never ran, so no committed journal loses its owner.
EXP055_SOL_AUDIO4 = Approval(
    experiment_id="exp055_sol_audio4",
    config_name="exp055_v2_sol_max",
    ceiling_usd=None,
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=None,
    booking_basis=BASIS_TENANT_20261126,
)
#: The audio rerun with saved listening notes
#: (docs/astra-preregistration-amendment-12.md) on gpt-6-astra, twin of
#: sol_batch_controls.RUNS["exp057_astra_notes3"]: USD 150 (10 grading
#: reserve, 60 attempt reserve, admit while booked solve <= 80), bases and
#: judge as exp050. Approved 2026-12-22.
EXP057_ASTRA_NOTES3 = Approval(
    experiment_id="exp057_astra_notes3",
    config_name="exp057_v2_sol_max",
    ceiling_usd=Decimal("150"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-22 owner (\"다시 더 올려.\"; cap \"보내\", about 15:50 UTC): the audio rerun, solve three"
              " audio tasks on gpt-6-astra with saved listening notes in front of each prompt and grade them;"
              " USD 150 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: The same on gpt-5.6-sol, twin of
#: sol_batch_controls.RUNS["exp058_sol_notes3"]: USD 80 (10 / 30 /
#: admit <= 40), bases and judge as exp051. Approved 2026-12-22.
EXP058_SOL_NOTES3 = Approval(
    experiment_id="exp058_sol_notes3",
    config_name="exp058_v2_sol_max",
    ceiling_usd=Decimal("80"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-22 owner (\"다시 더 올려.\"; cap \"보내\", about 15:50 UTC): the audio rerun, solve three"
              " audio tasks on gpt-5.6-sol with saved listening notes in front of each prompt and grade them;"
              " USD 80 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
)
#: gpt-6.2-astra's first run (docs/astra62-preregistration.md), twin of
#: sol_batch_controls.RUNS["exp060_a62_head45"]: the 45 tasks of exp048 and
#: exp050. USD 475 (170 grading reserve, 48 attempt reserve, admit while
#: booked solve <= 257). Judge gpt-5.6-sol at max, as exp048's and exp050's.
#: Approved 2026-12-22.
EXP060_A62_HEAD45 = Approval(
    experiment_id="exp060_a62_head45",
    config_name="exp060_v2_sol_max",
    ceiling_usd=Decimal("475"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-22 owner (\"보내\", 16:56 UTC): solve the 45 tasks of exp048 and exp050 on gpt-6.2-astra"
              " and grade them; USD 475 for the solve and its grade together"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA62_LIST_20261222,
)
#: The Astra 220's one retry round (docs/astra-preregistration-amendment-15.md),
#: twin of sol_batch_controls.RUNS["exp056_astra_retry"]: the twelve tasks of
#: exp048, exp050, exp052 and exp053 that ended on a fault of Azure's. USD 610
#: (50 grading reserve, 60 attempt reserve, admit while booked solve <= 500),
#: what exp052 and exp053 left of the USD 1,750 approved for the completion.
#: Bases and judge as exp053.
EXP056_ASTRA_RETRY = Approval(
    experiment_id="exp056_astra_retry",
    config_name="exp056_v2_sol_max",
    ceiling_usd=Decimal("610"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    approved=("2026-12-21 owner (\"보내\"): the Astra 220 completion with its one retry round, USD 1,750 for all of"
              " it; this is the retry round, solve the twelve tasks Azure cut off once more on gpt-6-astra and grade"
              " them; USD 610 for the solve and its grade together. The four of them that timed out: 2026-12-22 owner"
              " (\"다시 푸는 게 나을 것 같아. 애저에서 끄는 거니까.\") and 2026-12-23 owner (\"둘 다 추천. 1번 추천, 2번"
              " 추천.\")"),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA_LIST_20261216,
)
#: Six tasks once more on gpt-5.6-sol (docs/astra-preregistration-amendment-17.md),
#: twin of sol_batch_controls.RUNS["exp063_sol_marked6"]: USD 140 (30 grading
#: reserve, 30 attempt reserve, admit while booked solve <= 80), bases and
#: judge as exp051.
EXP063_SOL_MARKED6 = Approval(
    experiment_id="exp063_sol_marked6",
    config_name="exp063_v2_sol_max",
    ceiling_usd=Decimal("140"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    # Single quotes: the owner's words go in with double ones.
    approved=('owner 2026-12-27 ("보내", 02:10 KST, 2026-12-26 17:10 UTC): solve the six tasks of amendment 17 once'
              ' more on gpt-5.6-sol and grade them; USD 140 for the solve and its grade together'),
    booking_basis=BASIS_TENANT_20261126,
)
#: The other 175 of the 220 tasks on gpt-6.2-astra
#: (docs/astra62-preregistration-amendment-2.md): exp052's 88 tasks, twin of
#: sol_batch_controls.RUNS["exp061_a62_rest88"]. USD 755 (240 grading reserve, 48
#: attempt reserve, admit while booked solve <= 467), approved 2026-12-27. Bases and
#: judge as exp060.
EXP061_A62_REST88 = Approval(
    experiment_id="exp061_a62_rest88",
    config_name="exp061_v2_sol_max",
    ceiling_usd=Decimal("755"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    # Single quotes: the owner's words go in with double ones.
    approved=('2026-12-27 owner ("보내", 15:12 UTC): the other 175 of the 220 tasks on gpt-6.2-astra with one retry'
              ' round, USD 1,500 for all of it; solve the first 88 and grade them, USD 755 for the solve and its grade'
              ' together'),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA62_LIST_20261222,
)
#: exp053's 87 tasks, twin of sol_batch_controls.RUNS["exp062_a62_rest87"]: USD
#: 745 (230 / 48 / admit <= 467), approved with exp061.
EXP062_A62_REST87 = Approval(
    experiment_id="exp062_a62_rest87",
    config_name="exp062_v2_sol_max",
    ceiling_usd=Decimal("745"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    # Single quotes: the owner's words go in with double ones.
    approved=('2026-12-27 owner ("보내", 15:12 UTC): the other 175 of the 220 tasks on gpt-6.2-astra with one retry'
              ' round, USD 1,500 for all of it; solve the last 87 and grade them, USD 745 for the solve and its grade'
              ' together'),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA62_LIST_20261222,
)
#: The one retry round of gpt-6.2-astra's 220
#: (docs/astra62-preregistration-amendment-3.md), twin of
#: sol_batch_controls.RUNS["exp064_a62_retry"], which says where the ceiling comes
#: from. Bases and judge as exp062.
EXP064_A62_RETRY = Approval(
    experiment_id="exp064_a62_retry",
    config_name="exp064_v2_sol_max",
    ceiling_usd=Decimal("600"),
    solve_seed=SOLVE_SEED_SOL_BATCH,
    exclusive_experiment=True,
    inference_revision=None,
    task_ids_sha256=None,
    # Single quotes: the owner's words go in with double ones.
    approved=('2026-12-27 owner ("보내", 15:12 UTC): the other 175 of the 220 tasks on gpt-6.2-astra with one retry'
              ' round, USD 1,500 for all of it; solve the three lost tasks once more and grade them, USD 600 for the'
              ' solve and its grade together'),
    booking_basis=BASIS_TENANT_20261126,
    solve_booking_basis=BASIS_ASTRA62_LIST_20261222,
)
#: The grader repair of 2027-01-02 (docs/grader-repair-20270102.md): 68
#: published answers of GPT-5.6 Sol, gpt-6-astra and gpt-6.2-astra once more,
#: because the repaired program shows the judge other files or other text of
#: them. One grading-only entry per source run at run ordinal 3, each pinned to
#: that run's published revision and to those of its answers, in its upload
#: order. Each grades into data/grades/_diagnostic/<ordered sha>/_repeats/run-003/
#: and never replaces the published grade.
#: (run, config, ceiling in USD, published revision, sha256 of the ordered task ids)
REPAIR_RUNS = (
    ("exp037_sol_first25", "exp037_repair", "20",
     "a996421bd618fbc3ccb200b9486423c6be91de4f", "bff6c581c847b35e645a840211360e09e10105c8a0c52220d794489c1b47a633"),
    ("exp039_sol_next98", "exp039_repair", "70",
     "ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06", "7de0cbed84ce54a565bcdeae141274b789ebca03737bed4a79acc4489ec0cbeb"),
    ("exp040_sol_last97", "exp040_repair", "20",
     "e8048ec75f0c582bce29c0f7263c76e6926bbbc9", "796d01b86db5ceac7b69bed06ec4a20594727d34d493290a52056024f7044f43"),
    ("exp041_sol_retry10", "exp041_repair", "20",
     "08ac4b300b78c0c7f56a20a23d3e6746adacf377", "1e09a65f9576e53b08f9b7d0e89b41a13a581d6f3c143d214f5620c842f1f2f5"),
    ("exp048_astra_head20", "exp048_repair", "15",
     "3194c699e9805305dfec291a6bab265d4a985d68", "6dddd92cf01f8f7a37fd306726772bfb065f00c845128696207035a5e15d5d76"),
    ("exp050_astra_ext25", "exp050_repair", "10",
     "785f585902754e710c289525b10973a41a46c3f0", "b990c2026761b19471d5ec90a1e7ad95335605968bd0ea8b7457735c69490251"),
    ("exp052_astra_rest88", "exp052_repair", "65",
     "0a8cb3983277105dd40d705a1baaf36d383da51d", "d46a7984d8dbaca2c28e75bf6212ca8f0352e9dfdec2d77985237d318b6d767a"),
    ("exp053_astra_rest87", "exp053_repair", "50",
     "0db02c769faefc0276d100f74b443e8594c08782", "6aa0ce612f4680f01210b1cf4c12ac064d45e886ff5285a5c13c62a1fca5dae6"),
    ("exp056_astra_retry", "exp056_repair", "25",
     "b67b8d01b0ffb536e1ad4bb6777eaafa491d3df9", "4f2a30f10af49eaf89b617b7a923a1ee78a9b1206c8658a499b53fe1188ea9c8"),
    ("exp060_a62_head45", "exp060_repair", "15",
     "3f64fae3af18e638082a04907a8263018f6834eb", "ab8156465cf936014dd249bc13fe2fd0810fa7a78a3d7073fb3e56d57ed79d54"),
    ("exp061_a62_rest88", "exp061_repair", "60",
     "286d88c789d577c49940ae2aa27147c4de417cbf", "828ebc04b8a0e109646722381fe5deaf79e25c0a207c826c82a227245c47aadf"),
    ("exp062_a62_rest87", "exp062_repair", "30",
     "9c0807f73c5ca2e30d39e0008b0857f3ea251a57", "9931e34a3074fbd1cd7867dada7ac69bf8fa21f1673d4fd03e363706be05eca4"),
)
#: The owner's words for these runs, or None while they are only registered:
#: then no ceiling stands and every one of them refuses.
REPAIR_APPROVED: str | None = (
    '2027-01-02 owner ("보내", about 01:20 KST, 2027-01-01 16:20 UTC): mark the 68 answers of'
    " docs/grader-repair-20270102.md once more with the repaired grading program; USD 400 for the twelve gradings"
    " together"
)
REPAIR: tuple[Approval, ...] = tuple(
    Approval(
        experiment_id=experiment_id,
        config_name=config_name,
        ceiling_usd=Decimal(ceiling) if REPAIR_APPROVED else None,
        solve_seed=SOLVE_SEED_NONE,
        exclusive_experiment=False,
        inference_revision=revision,
        task_ids_sha256=task_ids_sha256,
        approved=f"{REPAIR_APPROVED}, USD {ceiling} of it for this one" if REPAIR_APPROVED else None,
        booking_basis=BASIS_TENANT_20261126,
        run_ordinal=3,
    )
    for experiment_id, config_name, ceiling, revision, task_ids_sha256 in REPAIR_RUNS
)
#: Every admission this module can open. One approval per (experiment, run
#: ordinal) and per config, because the journals of one approval share one
#: directory: JOURNAL_DIR/<slug>/, or JOURNAL_DIR/<slug>/_repeats/run-NNN/
#: for an approval with a run_ordinal (journal_directory). Each Sol batch
#: entry has a twin in ``sol_batch_controls.RUNS`` with the same config and
#: ceiling (a test holds the two together; the preflight refuses a mismatch).
#:
#: Exclusivity: no config that no approval names grades an exclusive
#: experiment. A registered grading-only repeat (a run_ordinal entry, with
#: its own config, scope and ceiling) may grade it; its config grades nothing
#: else, and no other approval of the experiment grades at its ordinal
#: (check_run_ordinal refuses it, whether or not the repeat is approved).
#:
#: An entry with a committed journal is never removed or set back to
#: unapproved: that journal would then have no owner and every later preflight
#: of its experiment would refuse. Nor can an experiment take a second entry at
#: the same run ordinal: the registry would be malformed, and that refuses
#: every approved grade. An entry whose scope no longer holds is retired
#: (RETIRED): it keeps its journals, its config and its ordinal, and admits
#: nothing. Its experiment can be graded again by a grading-only entry at
#: another ordinal.
APPROVALS: tuple[Approval, ...] = (EXP036_SOL_BATCH, EXP035_PARITY, EXP037_FIRST25, EXP038_REST195,
                                   EXP039_NEXT98, EXP040_LAST97, EXP041_RETRY10,
                                   EXP047_ASTRA_FIXED5, EXP048_ASTRA_HEAD20, EXP049_SOL_CTL20,
                                   EXP037_PANEL_R2, EXP039_PANEL_R2, EXP040_PANEL_R2, EXP041_PANEL_R2,
                                   EXP048_A63_R2, EXP049_A63_R2, EXP050_ASTRA_EXT25, EXP051_SOL_CTL25,
                                   EXP052_ASTRA_REST88, EXP053_ASTRA_REST87, EXP054_ASTRA_AUDIO4,
                                   EXP055_SOL_AUDIO4, EXP057_ASTRA_NOTES3, EXP058_SOL_NOTES3,
                                   EXP060_A62_HEAD45, EXP056_ASTRA_RETRY, EXP063_SOL_MARKED6,
                                   EXP061_A62_REST88, EXP062_A62_REST87, EXP064_A62_RETRY,
                                   *REPAIR)
#: Approvals that were used up and admit nothing any more, by config name,
#: each with its reason: a scope worked out with a grading program this tree
#: no longer holds. The entry above stays as it was approved.
RETIRED: dict[str, str] = {
    "e35par": ("graded in November 2026; its eight tasks were the selection diff of the selector of 2026-11-06,"
               " which docs/grader-repair-20270102.md replaces"),
}
#: The first Sol batch, exp036; ``sol_batch_controls.RUNS`` holds it under the
#: same id.
GRADED_EXPERIMENT_ID = EXP036_SOL_BATCH.experiment_id
#: The one grading config allowed to grade it.
GRADING_CONFIG_NAME = EXP036_SOL_BATCH.config_name
#: Experiment id plus config name. For this judge and prompt version the
#: longest file step 8 creates is 219 + that many bytes (the grade stem plus
#: CHECKPOINT_TMP_EXTRA), so 36 keeps it within NAME_MAX. check_name_budget
#: computes the real name before any login; approval_problems holds the
#: registry to it.
NAME_BUDGET_CHARACTERS = 36
#: exp035's Sol Max config. The judge, rubric, grader, tpm_guard, prompt and
#: output blocks were copied from it, and the reservation sizes below assume
#: that judge; a drifted block would grade under a ceiling sized for another.
TEMPLATE = "grading_configs/exp035_codex_foundry_full220_v2_sol_max.yaml"
TEMPLATE_SHA256 = "89820de9d9c4e2e3edc1420d3c05fd12c7bb4c3475fd47ad92ed56566a897025"
TEMPLATE_BLOCKS = ("schema_version", "judge", "rubric", "grader", "tpm_guard", "prompt", "output")
#: One journal per grading process, committed by grade-run.yml. The suffix is
#: .jsonl on purpose: verify_published_grades.grade_files_in (:213) and
#: scripts/aggregate-grades.mjs (:1465) read only *.json, so a journal is never
#: taken for a grade.
JOURNAL_DIR = Path("data/grades/_combined_usd")
#: step8_grade.MAX_RUN_ORDINAL, restated so the inert path imports nothing
#: more; a test holds the two equal.
MAX_RUN_ORDINAL = 10
JOURNAL_SCHEMA = "sol-batch-grading-journal-v1"
JOURNAL_NAME = re.compile(r"run-[1-9][0-9]{0,19}-[1-9][0-9]{0,5}\.combined_usd\.jsonl")
#: What core/task_checkpoint.py:199-212 adds to a grade stem for a task's
#: progress file while it is written: ``__<36-character task id>.json.tmp``.
#: It is the longest name step 8 creates from the stem, so it sets the budget.
CHECKPOINT_TMP_EXTRA = len("__") + 36 + len(".json.tmp")
NAME_MAX = 255
REFUSED_EXIT = 4
#: The same strings as gpt56_pilot_usd_budget's CEILING, UNVERIFIED and
#: UNKNOWN, so step 8's refusal record reads the same for either admission.
CEILING = "usd_ceiling_exceeded"
UNVERIFIED = "usd_ledger_unverified"
UNKNOWN = "usd_usage_unverified"

_FULL_SHA = re.compile(r"[0-9a-f]{40}")
_SHA256 = re.compile(r"[0-9a-f]{64}")
#: A config name that is its own step 8 slug (step8_grade._config_name_slug):
#: the grade, ledger and progress files carry it unchanged, so a name match on
#: them finds every file of the pair.
_CONFIG_NAME = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?")
_RUN_ID = re.compile(r"[1-9][0-9]{0,19}")
_RUN_ATTEMPT = re.compile(r"[1-9][0-9]{0,5}")
_MONEY_TEXT = re.compile(r"(?:0|[1-9][0-9]{0,5})(?:\.[0-9]{1,8})?")
_MONEY_PLACES = Decimal("0.00000001")
_TOKENS_PER_MILLION = Decimal(1_000_000)
_FETCH_ATTEMPTS = 3
_FETCH_BACKOFF_SECONDS = 5
_JOURNAL_FLAGS = os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_APPEND | os.O_NOFOLLOW


class CombinedUsdRefused(Exception):
    """This grade may not start, or may not continue, under the combined ceiling.

    ``code`` is one of :data:`CEILING`, :data:`UNVERIFIED` or :data:`UNKNOWN`;
    ``detail`` says which check refused, without any credential or endpoint.
    """

    def __init__(self, code: str, detail: str):
        self.code = code
        self.detail = detail
        super().__init__(f"{code}: {detail}")


def _refuse(detail: str, code: str = UNVERIFIED) -> NoReturn:
    raise CombinedUsdRefused(code, detail)


def _money(amount: Decimal | int | str) -> str:
    """USD at the cost ledger's eight places, rounded up, as text."""
    return format(Decimal(amount).quantize(_MONEY_PLACES, rounding=ROUND_CEILING), "f")


def _ceil8(amount: Decimal) -> Decimal:
    return amount.quantize(_MONEY_PLACES, rounding=ROUND_CEILING)


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _load_yaml(path: Path, label: str) -> Any:
    try:
        return yaml.safe_load(path.read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, yaml.YAMLError) as exc:
        _refuse(f"{label} could not be read ({type(exc).__name__})")


def _experiment_path(experiment_yaml_name: str) -> Path:
    # cwd-relative, as step8_grade.load_experiment_yaml (:1364) opens it.
    return Path("experiments", f"{experiment_yaml_name}.yaml")


# -- applicability ------------------------------------------------------------


def judge_slug(model: str) -> str:
    """step8_grade._judge_slug, restated so the inert path imports nothing more."""
    return model.replace(".", "_")


def name_budget(judge_model: Any) -> int:
    """NAME_BUDGET_CHARACTERS less what a longer judge slug takes from the stem.

    The budget was set for gpt-5.6-sol's slug; check_name_budget computes the
    real name before any login, and this holds the registry to the same limit.
    """
    if not isinstance(judge_model, str):
        return NAME_BUDGET_CHARACTERS
    return NAME_BUDGET_CHARACTERS - max(0, len(judge_slug(judge_model)) - len(judge_slug(SOL_JUDGE)))


def _judge_block(template_judge: Any, judge_model: Any) -> Any:
    """The template's judge block with only the judge model set, or None.

    For SOL_JUDGE the template's block itself. For another judge of
    JUDGE_BOOKING_BASES a copy whose judge and visual-perception model and
    deployment name it; every other key (effort, generation, tools, the audio
    perception, caps) is the template's. None for an unknown judge or a
    template without those keys, which the caller refuses.
    """
    if judge_model == SOL_JUDGE:
        return template_judge
    if not isinstance(judge_model, str) or judge_model not in JUDGE_BOOKING_BASES:
        return None
    import copy

    try:
        block = copy.deepcopy(template_judge)
        visual = block["perception"]["visual"]
        for part in (block, visual):
            if not isinstance(part, dict) or "model" not in part or "deployment" not in part:
                return None
            part["model"] = judge_model
            part["deployment"] = judge_model
    except (KeyError, TypeError):
        return None
    return block


def approval_problems(approvals: Sequence[Approval] | None = None) -> list[str]:
    """What breaks the registry's rules; empty when every entry keeps them.

    One approval per (experiment, run ordinal) and per config (the journals
    of one approval share one directory, journal_directory); a run ordinal of
    2..MAX_RUN_ORDINAL only on a non-exclusive grading-only entry; experiment
    id plus config name within the name budget; a
    config name that is its own grade-file slug; a ceiling exactly when there
    is an approval; a Sol batch entry exclusive to
    its experiment, taking its scope from sol_batch_controls; a grading-only
    entry pinned to one inference revision and one task scope; a known judge
    (JUDGE_BOOKING_BASES) booking on one of its own bases, and a judge other
    than gpt-5.6-sol only on a grading-only repeat (the name budget shrinks by
    what its longer slug takes).
    """
    entries = APPROVALS if approvals is None else tuple(approvals)
    problems: list[str] = []
    experiments: set[tuple[str, Any]] = set()
    configs: set[str] = set()
    for approval in entries:
        if type(approval) is not Approval:
            problems.append(f"{approval!r} is not an Approval")
            continue
        name = f"{approval.experiment_id}/{approval.config_name}"
        if (not isinstance(approval.experiment_id, str) or not approval.experiment_id
                or not isinstance(approval.config_name, str) or not approval.config_name):
            problems.append(f"{name}: names no experiment or no config")
            continue
        ordinal = approval.run_ordinal
        ordinal_key = ordinal if type(ordinal) is int else repr(ordinal)
        if (approval.experiment_id, ordinal_key) in experiments:
            problems.append(f"{name}: a second approval for the experiment")
        if approval.config_name in configs:
            problems.append(f"{name}: a second approval for the config")
        experiments.add((approval.experiment_id, ordinal_key))
        configs.add(approval.config_name)
        if ordinal is not None:
            # 1 is the experiment's own grade; a repeat is 2..MAX_RUN_ORDINAL,
            # and only ever a grading-only one, pinned and non-exclusive.
            if type(ordinal) is not int or not 2 <= ordinal <= MAX_RUN_ORDINAL:
                problems.append(f"{name}: a run ordinal is an int from 2 to {MAX_RUN_ORDINAL}")
            if approval.solve_seed != SOLVE_SEED_NONE or approval.exclusive_experiment is not False:
                problems.append(f"{name}: a run-ordinal approval is a non-exclusive grading-only repeat")
        budget = name_budget(approval.judge_model)
        if len(approval.experiment_id) + len(approval.config_name) > budget:
            problems.append(f"{name}: experiment id plus config name is past "
                            f"{budget} characters")
        if not _CONFIG_NAME.fullmatch(approval.config_name):
            problems.append(f"{name}: the config name is not its own grade-file slug "
                            "(letters, digits, '.', '_' and '-', opening and closing with a letter or digit)")
        if approval.approved is None:
            if approval.ceiling_usd is not None:
                problems.append(f"{name}: a ceiling without an approval")
        else:
            if not isinstance(approval.approved, str) or not approval.approved.strip():
                problems.append(f"{name}: the approval is not stated")
            if (type(approval.ceiling_usd) is not Decimal or not approval.ceiling_usd.is_finite()
                    or approval.ceiling_usd <= 0):
                problems.append(f"{name}: an approval without a positive ceiling")
        if approval.config_name in RETIRED and (approval.approved is None or not RETIRED[approval.config_name]):
            problems.append(f"{name}: only an approval is retired, and it says why")
        if approval.solve_seed == SOLVE_SEED_SOL_BATCH:
            if (approval.exclusive_experiment is not True or approval.inference_revision is not None
                    or approval.task_ids_sha256 is not None):
                problems.append(f"{name}: a Sol batch approval is exclusive and takes its scope "
                                "from sol_batch_controls")
        elif approval.solve_seed == SOLVE_SEED_NONE:
            if (not isinstance(approval.inference_revision, str)
                    or not _FULL_SHA.fullmatch(approval.inference_revision)
                    or not isinstance(approval.task_ids_sha256, str)
                    or not _SHA256.fullmatch(approval.task_ids_sha256)):
                problems.append(f"{name}: a grading-only approval pins its inference revision "
                                "and task scope")
        else:
            problems.append(f"{name}: an unknown solve seed")
        judge_bases = (JUDGE_BOOKING_BASES.get(approval.judge_model)
                       if isinstance(approval.judge_model, str) else None)
        if judge_bases is None:
            problems.append(f"{name}: an unknown judge")
        elif approval.judge_model != SOL_JUDGE and (ordinal is None or approval.solve_seed != SOLVE_SEED_NONE):
            problems.append(f"{name}: a judge other than {SOL_JUDGE} grades only a grading-only repeat")
        if not isinstance(approval.booking_basis, str) or approval.booking_basis not in JUDGE_ROW_BASES:
            problems.append(f"{name}: an unknown booking basis")
        elif judge_bases is not None and approval.booking_basis not in judge_bases:
            problems.append(f"{name}: {approval.judge_model}'s rows do not book on {approval.booking_basis}")
        if approval.solve_booking_basis is not None and not (
                isinstance(approval.solve_booking_basis, str)
                and approval.solve_booking_basis in SOLVE_ONLY_BASES
                and approval.solve_seed == SOLVE_SEED_SOL_BATCH
                and approval.booking_basis == BASIS_TENANT_20261126):
            problems.append(f"{name}: a solve basis of its own books judge rows on {BASIS_TENANT_20261126}")
    return problems


def approval_for(experiment_yaml_name: str, config_path: str | Path) -> Approval | None:
    """The approval this grade runs under, or ``None`` when no approval names it.

    Both files are read the way step 8 reads them. A file that cannot be read
    refuses rather than answering ``None``: step 8 would fail on it too, and
    refusing here keeps an unreadable approved file from slipping past as "not
    approved". A config named by an approval that is handed another
    experiment refuses, and so does an exclusive approval's experiment handed
    another config.
    """
    if not isinstance(experiment_yaml_name, str) or not experiment_yaml_name:
        _refuse("experiment name must be a non-empty string")
    experiment = _load_yaml(_experiment_path(experiment_yaml_name), "experiment YAML")
    config = _load_yaml(Path(config_path), "grading config")
    meta = experiment.get("experiment") if isinstance(experiment, dict) else None
    declared = meta.get("id") if isinstance(meta, dict) else None
    named = config.get("config_name") if isinstance(config, dict) else None
    by_config = [approval for approval in APPROVALS if approval.config_name == named]
    by_experiment = [approval for approval in APPROVALS
                     if approval.exclusive_experiment and approval.experiment_id == declared]
    if not by_config and not by_experiment:
        return None
    problems = approval_problems()
    if problems:
        _refuse(f"the approval registry is malformed: {problems[0]}")
    for approval in (*by_config, *by_experiment):
        if approval.experiment_id == declared and approval.config_name == named:
            # Before anything published or committed is read.
            if approval.approved is None:
                _refuse(f"{approval.experiment_id} is registered but not approved for spending")
            if approval.config_name in RETIRED:
                _refuse(f"{approval.experiment_id} / {approval.config_name} is retired and admits no grade")
            return approval
    pair = (by_config or by_experiment)[0]
    _refuse(f"{pair.experiment_id} and the {pair.config_name} config only grade each other")


def applies(experiment_yaml_name: str, config_path: str | Path) -> bool:
    """Whether an approval in :data:`APPROVALS` holds this grade's USD admission."""
    return approval_for(experiment_yaml_name, config_path) is not None


# -- the committed floor ------------------------------------------------------


@dataclass(frozen=True)
class Seed:
    """What is already committed against the ceiling before this grade starts."""

    experiment_id: str
    config_name: str
    inference_revision: str
    solve_usd: Decimal
    published_ledger_floor_usd: Decimal
    published_ledger_status: str
    narrative_allowance_usd: Decimal
    prior_grading_usd: Decimal
    prior_journals: tuple[Mapping[str, str], ...]
    ceiling_usd: Decimal
    #: The approval's booking basis: the rates this grade reserves and settles at.
    booking_basis: str = BASIS_LIST_LONG

    def committed_floor(self) -> Decimal:
        return self.solve_usd + self.narrative_allowance_usd + self.prior_grading_usd

    def as_record(self) -> dict[str, Any]:
        return {
            "experiment_id": self.experiment_id,
            "config_name": self.config_name,
            "inference_revision": self.inference_revision,
            "solve_usd": _money(self.solve_usd),
            "published_ledger_floor_usd": _money(self.published_ledger_floor_usd),
            "published_ledger_status": self.published_ledger_status,
            "narrative_allowance_usd": _money(self.narrative_allowance_usd),
            "prior_grading_usd": _money(self.prior_grading_usd),
            "prior_journals": [dict(journal) for journal in self.prior_journals],
            "committed_floor_usd": _money(self.committed_floor()),
            "ceiling_usd": _money(self.ceiling_usd),
            "booking_basis": self.booking_basis,
        }


def check_name_budget(
    step8: Any,
    config: Mapping[str, Any],
    config_path: str | Path,
    experiment_yaml_name: str,
    inference_revision: str,
) -> Path:
    """Refuse a pair whose grade stem leaves step 8 a file it cannot create.

    Resolved with step 8's own functions, so the stem is the one the paid run
    will write. A name past NAME_MAX fails only after approval, OIDC login and
    the HF download (the cost ledger cannot open, or a task's progress cannot
    be saved), so it is refused here instead.
    """
    try:
        revision = config["rubric"]["revision"]
        out = step8.resolve_grade_output_path(
            config,
            experiment_id=experiment_yaml_name,
            judge_slug=step8._judge_slug(config["judge"]["model"]),
            config_hash=step8.hash_config(str(config_path)),
            rubric_sha=revision,
            rubric_short_sha=revision[:7],
            prompt_version=config["prompt"]["version"],
            inference_sha=inference_revision,
            grader_source_hash=step8.compute_grader_source_hash(Path(config_path), config),
        )
    except (KeyError, TypeError, OSError, ValueError) as exc:
        _refuse(f"the grade file name could not be resolved ({type(exc).__name__})")
    longest = len(out.stem.encode("utf-8")) + CHECKPOINT_TMP_EXTRA
    if longest > NAME_MAX:
        _refuse(
            f"a task progress file would be {longest} bytes, past the {NAME_MAX}-byte "
            "file name limit; shorten the experiment or config name"
        )
    return out


def preflight(
    experiment_yaml_name: str,
    config_path: str | Path,
    inference_revision: str,
    shard_count: int,
) -> Seed | None:
    """The committed floor for an approved grade, or ``None`` for any other grade.

    Model-free: it reads the two YAML files, the template, the committed
    grading journals and, for the Sol batch, the published self_report.json
    and cost_ledger.jsonl (anonymously). It refuses before any OIDC login when
    the pair, the config, the scope, the file name or the remaining budget is
    inadmissible.
    """
    approval = approval_for(experiment_yaml_name, config_path)
    if approval is None:
        return None
    import step8_grade as step8

    # Every journal of one approval lands in one directory named after the
    # experiment YAML; an alias YAML declaring the same id would open a second
    # directory and hide the first one's spend from this sum.
    if experiment_yaml_name != approval.experiment_id:
        _refuse("an approved experiment is graded under its own YAML name only")
    # One process owns the admission. N shards would each see the whole
    # remaining budget.
    if type(shard_count) is not int or shard_count != 1:
        _refuse("an approved grade is graded by one unsharded process")
    if not isinstance(inference_revision, str) or not _FULL_SHA.fullmatch(inference_revision):
        _refuse("the inference revision must be a full 40-character lowercase HF commit")
    if approval.inference_revision is not None and inference_revision != approval.inference_revision:
        _refuse("the dispatch names another inference revision than the approval")

    experiment = _load_yaml(_experiment_path(experiment_yaml_name), "experiment YAML")
    config = _load_yaml(Path(config_path), "grading config")
    try:
        template_bytes = Path(TEMPLATE).read_bytes()
    except OSError as exc:
        _refuse(f"the template config could not be read ({type(exc).__name__})")
    if hashlib.sha256(template_bytes).hexdigest() != TEMPLATE_SHA256:
        _refuse("the template config changed")
    template = yaml.safe_load(template_bytes)
    for block in TEMPLATE_BLOCKS:
        if block not in config or block not in template:
            _refuse(f"grading config block {block!r} differs from the template")
        wanted = template[block]
        if block == "judge":
            # The template's judge with only the approval's judge model set
            # (a second judge's repeat); unchanged for a gpt-5.6-sol approval.
            wanted = _judge_block(template[block], approval.judge_model)
        if wanted is None or config[block] != wanted:
            _refuse(f"grading config block {block!r} differs from the template")
    rerun = config.get("rerun_identity")
    if approval.task_ids_sha256 is None:
        if rerun is not None:
            if (not isinstance(rerun, dict) or rerun.get("experiment_id") != approval.experiment_id
                    or rerun.get("inference_revision") != inference_revision):
                _refuse("the config's rerun_identity names another experiment or revision")
    else:
        # The ceiling was sized for one pinned scope; a config that pins any
        # other list, or none, is not the grade that was approved.
        if (not isinstance(rerun, dict) or rerun.get("experiment_id") != approval.experiment_id
                or rerun.get("inference_revision") != inference_revision):
            _refuse("the config's rerun_identity names another experiment or revision")
        task_ids = rerun.get("task_ids")
        if (not isinstance(task_ids, list) or not task_ids
                or any(not isinstance(task_id, str) for task_id in task_ids)
                or rerun.get("expected_task_count") != len(task_ids)
                or step8._ordered_task_ids_sha256(task_ids) != approval.task_ids_sha256):
            _refuse("the config's pinned task scope is not the approved scope")

    check_name_budget(step8, config, config_path, experiment_yaml_name, inference_revision)

    # Everything local before anything is fetched.
    try:
        slug = step8._experiment_path_slug(experiment_yaml_name)
    except ValueError:
        _refuse("the experiment name is not a single grade-file component")
    prior, journals = prior_grading(step8._repo_root(), slug, approval)
    check_grade_writers(step8._repo_root(), slug, approval.config_name, journals)
    solve_usd, floor, status, narrative = _solve_seed(approval, experiment, inference_revision)
    seed = Seed(
        experiment_id=approval.experiment_id,
        config_name=approval.config_name,
        inference_revision=inference_revision,
        solve_usd=solve_usd,
        published_ledger_floor_usd=floor,
        published_ledger_status=status,
        narrative_allowance_usd=narrative,
        prior_grading_usd=prior,
        prior_journals=tuple(journals),
        ceiling_usd=approval.ceiling_usd,
        booking_basis=approval.booking_basis,
    )
    if seed.committed_floor() >= seed.ceiling_usd:
        _refuse(
            f"committed {_money(seed.committed_floor())} of {_money(seed.ceiling_usd)} "
            "before grading starts",
            CEILING,
        )
    return seed


def _solve_seed(
    approval: Approval, experiment: Any, inference_revision: str,
) -> tuple[Decimal, Decimal, str, Decimal]:
    """``(solve_usd, ledger_floor_usd, ledger_status, narrative_usd)`` already under the ceiling.

    A grading-only approval holds no solve spend. The Sol batch holds what
    sol_batch_controls booked onto the published task rows (cross-checked by
    :func:`published_solve`) plus the run's step 6 narrative allowance, and
    its two sides must name the same run, config and ceiling.
    """
    if approval.solve_seed == SOLVE_SEED_NONE:
        return Decimal(0), Decimal(0), "not_applicable", Decimal(0)
    if approval.solve_seed != SOLVE_SEED_SOL_BATCH:
        _refuse("the approval names no known solve seed")
    import sol_batch_controls as controls

    run = controls.registered_run(approval.experiment_id)
    if run is None or run.approval is None:
        _refuse("sol_batch_controls does not approve this run")
    if run.grading_config_name != approval.config_name or run.ceiling_usd != approval.ceiling_usd:
        _refuse("the solve and grade sides name different configs or ceilings")
    if run.booking_basis != (approval.solve_booking_basis or approval.booking_basis):
        _refuse("the solve and grade sides book under different bases")
    # The model's judge basis, where its profile names one (gpt-6-astra and
    # gpt-6.2-astra: tenant_observed_20261126). A model with no profile is refused by
    # registry_problems just below.
    profile = controls.PROFILES.get(run.model) if isinstance(run.model, str) else None
    if profile is not None and profile.judge_basis is not None and approval.booking_basis != profile.judge_basis:
        _refuse(f"judge rows of a {profile.slug} run book on {profile.judge_basis}")
    if controls.registry_problems({run.experiment_id: run}):
        _refuse(f"{run.experiment_id}'s registry entry is incomplete")
    try:
        repo_id = experiment["data"]["source"]
    except (KeyError, TypeError):
        _refuse("the experiment YAML names no data.source")
    solve_usd, floor, status = published_solve(repo_id, inference_revision, run)
    return solve_usd, floor, status, run.narrative_allowance_usd


# -- the published solve spend ------------------------------------------------


def _fetch(repo_id: str, filename: str, revision: str) -> Path | None:
    """One file of the published dataset at ``revision``, or ``None`` if it is not there.

    Anonymous (``token=False``): the batch's dataset is public, and this runs
    before any credential step. The not-found errors are the ones
    scripts/download_inference_from_hf.py:33-38 imports. LocalEntryNotFoundError
    subclasses EntryNotFoundError in huggingface_hub 1.24.0 but means the Hub
    could not be reached, so it is retried like any other failure.
    """
    from huggingface_hub import hf_hub_download
    from huggingface_hub.errors import (
        EntryNotFoundError,
        LocalEntryNotFoundError,
        RemoteEntryNotFoundError,
    )

    failure: BaseException | None = None
    for attempt in range(1, _FETCH_ATTEMPTS + 1):
        try:
            return Path(hf_hub_download(
                repo_id=repo_id,
                repo_type="dataset",
                filename=filename,
                revision=revision,
                token=False,
            ))
        except (EntryNotFoundError, RemoteEntryNotFoundError) as exc:
            if not isinstance(exc, LocalEntryNotFoundError):
                return None
            failure = exc
        except Exception as exc:  # noqa: BLE001 - retried, then refused by type
            failure = exc
        if attempt < _FETCH_ATTEMPTS:
            time.sleep(_FETCH_BACKOFF_SECONDS * attempt)
    _refuse(f"{filename} could not be fetched ({type(failure).__name__})")


def _call_fetch(
    fetch: Callable[[str, str, str], Path | None], repo_id: str, filename: str, revision: str,
) -> Path | None:
    try:
        return fetch(repo_id, filename, revision)
    except CombinedUsdRefused:
        raise
    except Exception as exc:  # noqa: BLE001 - any fetch failure leaves the seed unknown
        _refuse(f"{filename} could not be fetched ({type(exc).__name__})")


def published_solve(
    repo_id: str,
    revision: str,
    run: Any,
    *,
    fetch: Callable[[str, str, str], Path | None] = _fetch,
) -> tuple[Decimal, Decimal, str]:
    """``(solve_usd, ledger_floor_usd, ledger_status)`` from the dataset at ``revision``.

    The solve spend is what sol_batch_controls booked per task and step 2
    published as ``observability.budget_metrics.conservative_cost_usd``; it
    survives relay legs, where each leg's per-turn ledger does not. The
    published cost_ledger.jsonl holds only the last leg's rows, so its settled
    rows priced at the run's basis, lowest tier (controls.floor_price_usd),
    are a lower bound: booked spend below
    it, not counting the run's ``prior_lineage_spend_usd``, means a booking
    was lost, and refuses. A row that reached Codex without a booking refuses
    unless the run's ``lost_booking_usd`` names it for ``revision``. The
    published task list must be the registered one, in the registered order:
    the grade then covers the whole approved scope and is never a diagnostic
    subset.
    """
    import sol_batch_controls as controls
    from core.repository_identity import validate_hf_dataset_repo_id

    try:
        validate_hf_dataset_repo_id(repo_id)
    except ValueError:
        _refuse("data.source is not a valid HF dataset id")

    report_path = _call_fetch(fetch, repo_id, "self_report.json", revision)
    if report_path is None:
        _refuse("self_report.json is not published at this revision")
    try:
        report = json.loads(Path(report_path).read_text(encoding="utf-8"))
    except (OSError, UnicodeDecodeError, ValueError) as exc:
        _refuse(f"self_report.json could not be read ({type(exc).__name__})")
    meta = report.get("meta") if isinstance(report, dict) else None
    if not isinstance(meta, dict) or meta.get("experiment_id") != run.experiment_id:
        _refuse("self_report.json belongs to another experiment")
    rows = report.get("task_results")
    if not isinstance(rows, list):
        _refuse("self_report.json has no task_results list")
    ordered = meta.get("ordered_task_ids")
    if (not isinstance(ordered, list) or len(ordered) != run.task_count
            or not all(isinstance(task, str) for task in ordered)
            or controls.ordered_task_ids_sha256(ordered) != run.ordered_task_ids_sha256
            or [row.get("task_id") if isinstance(row, dict) else None for row in rows] != ordered):
        _refuse("the published task list is not the registered one")
    try:
        solve = controls.solve_spend_usd(rows, revision, run)
    except controls.SolBatchControlsRefused as exc:
        _refuse(str(exc))
    # Only this lineage's own bookings can cover its own ledger. What earlier
    # lineages spent must not hide a booking lost from this one.
    booked = solve - run.prior_lineage_spend_usd

    ledger_path = _call_fetch(fetch, repo_id, "cost_ledger.jsonl", revision)
    if ledger_path is None:
        floor, status = Decimal(0), "absent"
    else:
        try:
            rates = controls.load_booking_rates(run.booking_basis)
        except controls.SolBatchControlsRefused as exc:
            _refuse(str(exc))
        floor = Decimal(0)
        try:
            lines = Path(ledger_path).read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError) as exc:
            _refuse(f"cost_ledger.jsonl could not be read ({type(exc).__name__})")
        for line in lines:
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except ValueError:
                _refuse("cost_ledger.jsonl has a line that is not JSON")
            if not isinstance(row, dict):
                _refuse("cost_ledger.jsonl has a line that is not an object")
            if row.get("record_type") != "call" or row.get("state") != "settled":
                continue
            price = controls.floor_price_usd(
                input_tokens=row.get("input_tokens"),
                cached_input_tokens=row.get("cached_input_tokens"),
                output_tokens=row.get("output_tokens"),
                reasoning_tokens=row.get("reasoning_tokens"),
                rates=rates,
            )
            if price is not None:
                floor += price
        status = "present"
    if booked < floor:
        _refuse(
            f"published booked solve spend {_money(booked)} (without prior lineages) is below "
            f"the published ledger's settled floor {_money(floor)}"
        )
    return solve, floor, status


# -- committed grading journals -----------------------------------------------


def _journal_amount(value: Any, field: str) -> Decimal:
    if not isinstance(value, str) or not _MONEY_TEXT.fullmatch(value):
        _refuse(f"journal {field} is not a USD amount")
    return Decimal(value)


def _reject_duplicate_keys(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            _refuse("journal line repeats a key")
        result[key] = value
    return result


def _reject_constant(name: str) -> NoReturn:
    _refuse(f"journal line carries {name}")


def _approved_pair(experiment_id: str, config_name: str) -> Approval:
    """The approved entry for exactly this (experiment, config), or a refusal."""
    for approval in APPROVALS:
        if (approval.approved is not None and approval.config_name not in RETIRED
                and approval.experiment_id == experiment_id
                and approval.config_name == config_name):
            return approval
    _refuse("no approved USD admission holds this grade; run step8_grade.py directly")


def check_run_ordinal(approval: Approval, run_ordinal: Any) -> None:
    """Refuse a grade at another run ordinal than the one its approval was registered for.

    A grading-only repeat admits only its own ordinal, so its journals and its
    grade land under the same run-NNN. An approval without a run_ordinal
    admits any ordinal step 8 accepts, as before, except one that a
    registered repeat of the same experiment holds (approved or not): that
    ordinal belongs to the repeat alone.
    """
    if approval.run_ordinal is not None:
        if run_ordinal != approval.run_ordinal:
            _refuse(f"{approval.experiment_id} / {approval.config_name} is registered for run ordinal "
                    f"{approval.run_ordinal}; this grade is at run ordinal {run_ordinal}")
        return
    for other in APPROVALS:
        if (other.run_ordinal is not None and other.experiment_id == approval.experiment_id
                and type(run_ordinal) is int and run_ordinal == other.run_ordinal):
            _refuse(f"run ordinal {run_ordinal} of {approval.experiment_id} is held by the grading-only "
                    f"repeat {other.config_name}; {approval.config_name} does not grade at it")


def _journal_owner(record: Mapping[str, Any]) -> Approval | None:
    """The approved admission that wrote a journal, from its open line."""
    for approval in APPROVALS:
        if approval.approved is None:
            continue
        if (record.get("experiment_id") == approval.experiment_id
                and record.get("config_name") == approval.config_name):
            return approval
    return None


def _read_journal(path: Path, approval: Approval | None = None) -> tuple[Decimal, str]:
    """``(spent_usd, sha256)`` of one committed journal; anything malformed refuses.

    The open line names the approval that wrote it, and the booking basis
    it booked under (a line without one predates bases and booked on
    list_long_context). An unknown basis refuses. With ``approval`` given, a
    journal written under any other approval or basis, or from other rates
    than its basis pins (``booking_rates_sha256``), refuses too.
    """
    if not JOURNAL_NAME.fullmatch(path.name):
        _refuse(f"{path.name} is not a combined USD journal name")
    try:
        if not stat.S_ISREG(path.lstat().st_mode):
            _refuse(f"{path.name} is not a regular file")
        descriptor = os.open(path, os.O_RDONLY | os.O_NOFOLLOW)
        with os.fdopen(descriptor, "rb") as handle:
            raw = handle.read()
    except OSError as exc:
        _refuse(f"{path.name} could not be read ({type(exc).__name__})")
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        _refuse(f"{path.name} is not UTF-8")
    # Every line is written whole and fsynced, so a missing final newline is
    # a torn write, not a short journal.
    if not text.endswith("\n"):
        _refuse(f"{path.name} does not end with a complete line")
    lines = text[:-1].split("\n")
    spent = Decimal(0)
    open_tickets: dict[str, Decimal] = {}
    concluded: set[str] = set()
    closed_spent: Decimal | None = None
    for index, line in enumerate(lines):
        try:
            record = json.loads(
                line, object_pairs_hook=_reject_duplicate_keys, parse_constant=_reject_constant,
            )
        except ValueError:
            _refuse(f"{path.name} line {index} is not JSON")
        if not isinstance(record, dict) or type(record.get("seq")) is not int or record["seq"] != index:
            _refuse(f"{path.name} line {index} is out of sequence")
        if closed_spent is not None:
            _refuse(f"{path.name} continues after its close line")
        event = record.get("event")
        if index == 0:
            owner = _journal_owner(record)
            if event != "open" or record.get("schema") != JOURNAL_SCHEMA or owner is None:
                _refuse(f"{path.name} is not the journal of an approved admission")
            if approval is not None and owner is not approval:
                _refuse(f"{path.name} is not a {approval.experiment_id} / {approval.config_name} journal")
            basis = record.get("booking_basis", BASIS_LIST_LONG)
            if not isinstance(basis, str) or basis not in JUDGE_ROW_BASES:
                _refuse(f"{path.name} names an unknown booking basis")
            if approval is not None:
                if basis != approval.booking_basis:
                    _refuse(f"{path.name} was booked under {basis}; this approval books under "
                            f"{approval.booking_basis}")
                # The approval is found, so the paid path's import is allowed here.
                import sol_batch_controls as controls

                sha = record.get("booking_rates_sha256")
                if (sha is None and basis != BASIS_LIST_LONG) or (
                        sha is not None and sha != controls.booking_source_sha256(basis)):
                    _refuse(f"{path.name} was booked from other rates than {basis} pins")
            continue
        ticket = record.get("ticket")
        if event == "reserve":
            if not isinstance(ticket, str) or not ticket or ticket in open_tickets or ticket in concluded:
                _refuse(f"{path.name} line {index} reuses or lacks a ticket")
            open_tickets[ticket] = _journal_amount(record.get("reserve_usd"), "reserve_usd")
        elif event in ("settle", "abandon"):
            if not isinstance(ticket, str) or ticket not in open_tickets:
                _refuse(f"{path.name} line {index} concludes a ticket that is not open")
            spent += _journal_amount(record.get("spent_usd"), "spent_usd")
            del open_tickets[ticket]
            concluded.add(ticket)
        elif event == "stop":
            if not isinstance(record.get("reason"), str):
                _refuse(f"{path.name} line {index} is a stop without a reason")
        elif event == "close":
            closed_spent = _journal_amount(record.get("spent_usd"), "spent_usd")
        else:
            _refuse(f"{path.name} line {index} has an unknown event")
    if closed_spent is not None:
        # The close line carries the in-memory total. A conclusion whose own
        # line failed to write is still in it, so the larger figure is kept.
        spent = max(spent, closed_spent)
    # A reservation that never concluded is spent: the request may have been
    # served and billed after the process died.
    return spent + sum(open_tickets.values(), Decimal(0)), hashlib.sha256(raw).hexdigest()


def journal_spend(path: Path | str) -> Decimal:
    """USD one committed journal spent: settled, abandoned, and never-concluded reserves."""
    return _read_journal(Path(path))[0]


def journal_directory(repo_root: Path | str, slug: str, approval: Approval) -> Path:
    """Where the journals of ``approval`` live: JOURNAL_DIR/<slug>/, or its run ordinal's repeats folder.

    An approval with a run_ordinal (a grading-only repeat) keeps its journals
    in JOURNAL_DIR/<slug>/_repeats/run-NNN/, apart from those of the
    experiment's other approvals; the globs below never recurse, so the
    experiment's own directory never sees them.
    """
    directory = Path(repo_root) / JOURNAL_DIR / slug
    if approval.run_ordinal is None:
        return directory
    return directory / "_repeats" / f"run-{approval.run_ordinal:03d}"


def prior_grading(
    repo_root: Path | str, slug: str, approval: Approval = EXP036_SOL_BATCH,
) -> tuple[Decimal, list[dict[str, str]]]:
    """Every committed journal for this approval of the experiment, each counted once.

    Journals are per process and never overlap. step 8's own cost ledgers are
    never summed here: a resumed chunk re-imports the earlier chunk's rows, so
    adding them would count those rows twice. A journal in the directory that
    another approval wrote refuses: it is spend this sum cannot place.
    """
    root = Path(repo_root)
    directory = journal_directory(root, slug, approval)
    parts = [root / JOURNAL_DIR]
    for part in directory.relative_to(root / JOURNAL_DIR).parts:
        parts.append(parts[-1] / part)
    for part in parts:
        if part.is_symlink() or (part.exists() and not part.is_dir()):
            _refuse(f"{part.name} is not a plain directory")
    total = Decimal(0)
    journals: list[dict[str, str]] = []
    if not directory.exists():
        return total, journals
    for path in sorted(directory.glob("run-*.combined_usd.jsonl")):
        spent, digest = _read_journal(path, approval)
        total += spent
        journals.append({
            "path": path.relative_to(root).as_posix(),
            "sha256": digest,
            "spent_usd": _money(spent),
        })
    return total, journals


def check_grade_writers(
    repo_root: Path | str, slug: str, config_name: str, journals: Sequence[Mapping[str, str]],
) -> None:
    """Refuse while any committed grade of this pair was written by a run with no committed journal.

    Every grading process of an approved pair opens one journal, and
    grade-run.yml commits it before the grade. A grade on main whose writing
    run (runner_evidence.observation.run_id and run_attempt) has no journal
    means that run's spend is missing from this ceiling: its journal push
    failed and a later step still committed the grade or partial. That
    journal must be committed from the run's cost-ledger artifact first.
    Task progress files (``_progress/``) carry no runner evidence and are
    skipped.
    """
    root = Path(repo_root)
    names = {Path(journal["path"]).name for journal in journals}
    grades = root / "data" / "grades"
    if not grades.is_dir():
        return
    # approval_problems holds config names to their own slug; escaped anyway,
    # so no name can widen or empty this match.
    pattern = f"{glob.escape(slug)}__judge_*__{glob.escape(config_name)}__cfg_*.json"
    for path in sorted(grades.rglob(pattern)):
        if "_progress" in path.relative_to(grades).parts:
            continue
        if path.is_symlink() or not path.is_file():
            _refuse(f"{path.name} is not a regular grade file")
        try:
            grade = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, UnicodeDecodeError, ValueError) as exc:
            _refuse(f"{path.name} could not be read ({type(exc).__name__})")
        evidence = grade.get("runner_evidence") if isinstance(grade, dict) else None
        observation = evidence.get("observation") if isinstance(evidence, dict) else None
        run_id = observation.get("run_id") if isinstance(observation, dict) else None
        attempt = observation.get("run_attempt") if isinstance(observation, dict) else None
        if (not isinstance(run_id, str) or not _RUN_ID.fullmatch(run_id)
                or not isinstance(attempt, str) or not _RUN_ATTEMPT.fullmatch(attempt)):
            _refuse(f"{path.name} names no grading run")
        if f"run-{run_id}-{attempt}.combined_usd.jsonl" not in names:
            _refuse(
                f"{path.name} was written by run {run_id} attempt {attempt}, whose combined USD "
                "journal is not on main; commit it from that run's cost-ledger artifact first"
            )


# -- the per-request admission ------------------------------------------------


def _sdk_retry_policy(client: Any) -> tuple[int, float | None] | None:
    """``(max_retries, timeout seconds or None)`` of an SDK client, or ``None`` when it retries nothing.

    An OpenAI client carries both; its timeout is a number or an
    ``httpx.Timeout`` whose read timeout applies to a non-streamed response.
    A client with no readable ``max_retries`` is not an SDK client that
    retries. A timeout of ``None`` never times out, so no attempt is hidden
    by one; a timeout that cannot be read is reported as ``None`` with the
    retries, and every retry is then assumed.
    """
    retries = getattr(client, "max_retries", None)
    if isinstance(retries, bool) or not isinstance(retries, int) or retries <= 0:
        return None
    timeout = getattr(client, "timeout", None)
    if timeout is None:
        return None
    read = getattr(timeout, "read", timeout)
    if read is None:
        return None
    if isinstance(read, bool) or not isinstance(read, (int, float)) or not read > 0:
        return retries, None
    return retries, float(read)


class CombinedGradingAdmission:
    """The ``usd_admission`` core's CostRecorder applies to every metered grading request.

    Each request reserves an upper bound before it is sent and settles at the
    reported usage afterwards. A request whose reservation would carry the
    committed total past the ceiling is refused before it is sent. Every
    reservation and conclusion is one fsynced journal line, so the spend of a
    process that dies is still on disk for the next preflight.

    On a tenant basis it also books the attempts an SDK client's own retries
    hide. One metered call is one reservation and one conclusion, but an
    OpenAI client with ``max_retries`` above 0 re-sends a request whose
    attempt timed out, and Azure bills the timed-out attempt it served. Each
    such attempt lasted at least the client's timeout, so a call that took k
    whole timeouts books k more reservations (at most ``max_retries``) on top
    of its conclusion, as ``hidden_attempts``. The list_long_context basis
    keeps its booking unchanged, for good.
    """

    def __init__(self, seed: Seed, journal_path: Path | str):
        import gpt56_pilot_usd_budget as usd
        import sol_batch_controls as controls

        path = Path(journal_path)
        if not JOURNAL_NAME.fullmatch(path.name):
            _refuse(f"{path.name} is not a combined USD journal name")
        self._usd = usd
        self._controls = controls
        self._lock = threading.RLock()
        self.seed = seed
        self.journal_path = path
        # Judge rows book only on a judge's basis (JUDGE_BOOKING_BASES): a
        # gpt-5.6-sol judge never on astra_list_20261216, a gpt-6.3-astra one
        # only on it.
        if not isinstance(seed.booking_basis, str) or seed.booking_basis not in JUDGE_ROW_BASES:
            _refuse(f"judge rows book only on {', '.join(sorted(JUDGE_ROW_BASES))}")
        try:
            self.rates_sol = controls.load_booking_rates(seed.booking_basis)
            rates_sha256 = controls.booking_source_sha256(seed.booking_basis)
        except controls.SolBatchControlsRefused as exc:
            _refuse(str(exc))
        self._tenant = seed.booking_basis != BASIS_LIST_LONG
        # Per thread: the retry policy of the client check_client last saw,
        # which core's metered call checks just before it reserves.
        self._client_policy = threading.local()
        self._clock: Callable[[], float] = time.monotonic
        self._started: dict[str, tuple[float, tuple[int, float | None] | None]] = {}
        self.spent = Decimal(0)
        self.pending: dict[str, Decimal] = {}
        self.stops: list[str] = []
        self._tickets = 0
        self._seq = 0
        self._journal_failed = False
        try:
            self._fd: int | None = os.open(path, _JOURNAL_FLAGS, 0o644)
        except OSError as exc:
            _refuse(f"the journal could not be created ({type(exc).__name__})")
        try:
            self._append(
                "open",
                schema=JOURNAL_SCHEMA,
                **seed.as_record(),
                booking_rates_sha256=rates_sha256,
                github_run_id=os.environ.get("GITHUB_RUN_ID"),
                github_run_attempt=os.environ.get("GITHUB_RUN_ATTEMPT"),
                opened_at=_now(),
            )
        except (OSError, TypeError, ValueError) as exc:
            os.close(self._fd)
            self._fd = None
            _refuse(f"the journal could not be written ({type(exc).__name__})")

    # -- journal ------------------------------------------------------------

    def _append(self, event: str, **fields: Any) -> None:
        with self._lock:
            if self._fd is None:
                raise OSError("journal is closed")
            line = json.dumps({"event": event, "seq": self._seq, **fields}, sort_keys=True, allow_nan=False)
            data = memoryview((line + "\n").encode("utf-8"))
            try:
                while data:
                    data = data[os.write(self._fd, data):]
            except OSError:
                # A torn line makes the journal unreadable to the next
                # preflight, which refuses; this process stops admitting.
                self._journal_failed = True
                raise
            # The whole line is written, so its seq is spent even if the fsync
            # below fails; the next line must never repeat it.
            self._seq += 1
            try:
                os.fsync(self._fd)
            except OSError:
                self._journal_failed = True
                raise

    def _record(self, event: str, **fields: Any) -> None:
        """Journal a conclusion or stop without raising into the caller."""
        try:
            self._append(event, **fields)
        except Exception as exc:  # noqa: BLE001 - never displaces the provider's own outcome
            self._journal_failed = True
            print(f"[combined-usd] journal write failed ({type(exc).__name__})", file=sys.stderr)

    def _stop(self, reason: str, **fields: Any) -> None:
        with self._lock:
            if reason not in self.stops:
                self.stops.append(reason)
            self._record("stop", reason=reason, **fields)

    # -- state --------------------------------------------------------------

    def committed(self) -> Decimal:
        with self._lock:
            return self.seed.committed_floor() + self.spent + sum(self.pending.values(), Decimal(0))

    def _is_audio(self, model: Any) -> bool:
        # The pilot's own rule (gpt56_pilot_usd_budget._list_rates): any
        # gpt-audio* model has no Azure meter and takes the audio stand-in.
        return type(model) is str and model.startswith("gpt-audio")

    def _reserve_usd(self, model: Any, inputs: int, outputs: int) -> Decimal:
        # A backstop to the preflight's pairing of judge and basis: a known
        # judge's request on another judge's basis would book at the wrong
        # rates (a gpt-6.3-astra row on a Sol basis 2.5x under), so it is not
        # sized and therefore not sent.
        if (type(model) is str and model in JUDGE_BOOKING_BASES
                and self.seed.booking_basis not in JUDGE_BOOKING_BASES[model]):
            raise ValueError(f"{model} does not book on {self.seed.booking_basis}")
        if self._is_audio(model):
            rates = self._usd.AUDIO_STAND_IN_USD_PER_MILLION
            per_input = rates["input"] + rates["cache_write"]
            per_output = rates["output"]
        else:
            per_input, per_output = self._controls.reservation_usd_per_million(self.rates_sol, inputs)
        return _ceil8((Decimal(inputs) * per_input + Decimal(outputs) * per_output) / _TOKENS_PER_MILLION)

    def _settled_usd(self, model: Any, response: Any) -> tuple[Decimal | None, dict[str, Any]]:
        from core.cost_metering import extract_usage

        usage = extract_usage(response)
        tokens = {
            "input_tokens": usage.input_tokens,
            "cached_input_tokens": usage.cached_input_tokens,
            "output_tokens": usage.output_tokens,
            "reasoning_tokens": usage.reasoning_tokens,
        }
        if usage.input_tokens == 0:
            # Every request this admission meters carries instructions and a
            # prompt, so a reply that reports zero input has not measured the
            # call. exp041's grade received one: a 7.9 s judge turn with every
            # count 0, which booked $0 and released a $0.18 reservation. Keep
            # the reservation instead, as for a reply with no usage block.
            return None, tokens
        if self._is_audio(model):
            inputs, outputs = usage.input_tokens, usage.output_tokens
            if (type(inputs) is not int or type(outputs) is not int or inputs < 0 or outputs < 0):
                return None, tokens
            rates = self._usd.AUDIO_STAND_IN_USD_PER_MILLION
            amount = (Decimal(inputs) * rates["input"] + Decimal(outputs) * rates["output"]) / _TOKENS_PER_MILLION
            return _ceil8(amount), tokens
        if self._tenant:
            # Grading tiers on the request's own reported input.
            tokens["tier"] = self._controls.booked_tier(self.rates_sol, usage.input_tokens)
        return self._controls.booked_price_usd(
            input_tokens=usage.input_tokens,
            cached_input_tokens=usage.cached_input_tokens,
            output_tokens=usage.output_tokens,
            reasoning_tokens=usage.reasoning_tokens,
            request_input_tokens=usage.input_tokens,
            rates=self.rates_sol,
        ), tokens

    # -- the CostRecorder interface (core/cost_metering.py:691-692, :888-976) --

    def check_client(self, client: Any) -> None:
        # SDK retries are allowed, as the pilot decided on 2026-10-30
        # (gpt56_pilot_usd_budget.py:631-634). On the list basis the
        # reservation covers one; on a tenant basis the client's retry policy
        # is kept for the reservation that follows, which books the attempts
        # its retries hide (see the class docstring).
        if self._tenant:
            self._client_policy.value = _sdk_retry_policy(client)
        return None

    def _hidden_attempts(self, key: str) -> int:
        """Attempts an SDK retry hid from this call: one per whole client timeout it took."""
        started = self._started.pop(key, None)
        if started is None:
            return 0
        start, policy = started
        if policy is None:
            return 0
        retries, timeout = policy
        if retries == 0:
            return 0
        if timeout is None:
            # A retrying client whose timeout cannot be read: every retry may have happened.
            return retries
        try:
            elapsed = self._clock() - start
        except Exception:  # noqa: BLE001 - an unreadable clock books every retry the client allows
            return retries
        if not elapsed >= timeout:
            return 0
        return min(retries, int(elapsed // timeout))

    def _hidden_fields(self, key: str, reserved: Decimal) -> tuple[Decimal, dict[str, Any]]:
        """``(USD, journal fields)`` for the attempts an SDK retry hid; nothing on the list basis."""
        if not self._tenant:
            return Decimal(0), {}
        attempts = self._hidden_attempts(key)
        amount = reserved * attempts
        return amount, {"hidden_attempts": attempts, "hidden_attempts_usd": _money(amount)}

    @contextmanager
    def grading_request(self) -> Iterator[None]:
        """Turn a refusal into the BaseException step 8 stops on.

        ``GradingUsdStopped`` passes the grader's ``except Exception``
        fallbacks, so a money stop never becomes a judge error or a smaller
        denominator. step 8 catches it at :3465-3474, saves the partial and
        returns 4.
        """
        try:
            yield
        except self._usd.PilotUsdRefused as refused:
            raise self._usd.GradingUsdStopped(refused.code) from None

    def reserve(self, *, task_id: str, provider: str, kwargs: Any) -> dict[str, Any]:
        usd = self._usd
        with self._lock:
            if self.stops:
                raise usd.PilotUsdRefused(self.stops[0], "grading")
            if self._journal_failed or self._fd is None:
                self._stop(UNVERIFIED, task_id=task_id, detail="journal unavailable")
                raise usd.PilotUsdRefused(usd.UNVERIFIED, "grading")
            try:
                model = kwargs.get("model") if type(kwargs) is dict else None
                # The #795-reviewed bound (:551-556): exact visible text, else
                # 8000 tokens per image, base64/100+1000 per audio clip, and
                # 32768 output tokens when the request names no limit.
                inputs, outputs = usd._request_allowance(kwargs)
                amount = self._reserve_usd(model, inputs, outputs)
                committed = self.committed()
            except Exception as exc:  # noqa: BLE001 - an unsized request is not sent
                self._stop(UNVERIFIED, task_id=task_id, detail=f"reservation not sized ({type(exc).__name__})")
                raise usd.PilotUsdRefused(usd.UNVERIFIED, "grading") from None
            if committed + amount > self.seed.ceiling_usd:
                self._stop(
                    CEILING,
                    task_id=task_id,
                    requested_reserve_usd=_money(amount),
                    committed_usd=_money(committed),
                )
                raise usd.PilotUsdRefused(usd.CEILING, "grading")
            self._tickets += 1
            ticket = f"g{self._tickets}"
            policy = getattr(self._client_policy, "value", None)
            self._client_policy.value = None
            try:
                extra: dict[str, Any] = {}
                if self._tenant and not self._is_audio(model):
                    extra["tier"] = self._controls.booked_tier(self.rates_sol, inputs)
                if self._tenant:
                    extra["sdk_max_retries"] = policy[0] if policy is not None else None
                    extra["sdk_timeout_sec"] = policy[1] if policy is not None else None
                self._append(
                    "reserve",
                    ticket=ticket,
                    task_id=task_id,
                    provider=provider,
                    model=model if type(model) is str else None,
                    reserve_usd=_money(amount),
                    committed_usd=_money(committed + amount),
                    allowance_input_tokens=inputs,
                    allowance_output_tokens=outputs,
                    **extra,
                )
            except Exception:  # noqa: BLE001 - an unjournaled request is not sent
                self._stop(UNVERIFIED, task_id=task_id, detail="journal write failed")
                raise usd.PilotUsdRefused(usd.UNVERIFIED, "grading") from None
            self.pending[ticket] = amount
            if self._tenant:
                self._started[ticket] = (self._clock(), policy)
            return {"ticket": ticket, "model": model, "reserve_usd": amount}

    def finish(self, ticket: Any, response: Any) -> None:
        """Settle at reported usage, or keep the whole reservation; never raises."""
        try:
            with self._lock:
                key = ticket.get("ticket") if isinstance(ticket, dict) else None
                reserved = self.pending.pop(key, None)
                if reserved is None:
                    return
                hidden, extra = self._hidden_fields(key, reserved)
                try:
                    amount, tokens = self._settled_usd(ticket.get("model"), response)
                except Exception:  # noqa: BLE001 - unreadable usage keeps the reservation
                    amount, tokens = None, {}
                if amount is None:
                    self.spent += reserved + hidden
                    self._record("abandon", ticket=key, reason="usage_unreported",
                                 spent_usd=_money(reserved + hidden), **extra)
                    return
                # A settlement above its reservation is booked as observed; it
                # is not a stop. The next reservation sees the larger total.
                self.spent += amount + hidden
                self._record("settle", ticket=key, spent_usd=_money(amount + hidden),
                             reserve_usd=_money(reserved), **tokens, **extra)
        except Exception:  # noqa: BLE001 - see docstring
            self._journal_failed = True

    def abandon(self, ticket: Any) -> None:
        """Book the outstanding reservation of a request that failed; idempotent."""
        try:
            with self._lock:
                key = ticket.get("ticket") if isinstance(ticket, dict) else None
                reserved = self.pending.pop(key, None)
                if reserved is None:
                    return
                hidden, extra = self._hidden_fields(key, reserved)
                self.spent += reserved + hidden
                self._record("abandon", ticket=key, reason="request_failed", spent_usd=_money(reserved + hidden),
                             **extra)
        except Exception:  # noqa: BLE001 - never displaces the provider's own error
            self._journal_failed = True

    def unattributed(self) -> NoReturn:
        # Pilot parity. Every grader call runs inside attributed() at
        # core/grader.py:574, so a call outside one is not a grading call.
        self._stop(UNKNOWN, detail="request outside any task's scope")
        raise self._usd.PilotUsdRefused(self._usd.UNKNOWN, "grading")

    def close(self, step8_exit: int | None) -> None:
        """Write the close line and release the journal; never raises."""
        with self._lock:
            if self._fd is None:
                return
            try:
                self._append(
                    "close",
                    step8_exit=step8_exit,
                    spent_usd=_money(self.spent),
                    pending_usd=_money(sum(self.pending.values(), Decimal(0))),
                    committed_usd=_money(self.committed()),
                    closed_at=_now(),
                )
            except Exception as exc:  # noqa: BLE001 - step 8's exit code must survive
                print(f"[combined-usd] journal close failed ({type(exc).__name__})", file=sys.stderr)
            finally:
                try:
                    os.close(self._fd)
                except OSError:
                    pass
                self._fd = None


# -- wiring into step 8 -------------------------------------------------------


def _runner_receipt() -> Any:
    try:
        from core import runner_environment

        return runner_environment.receipt("grading")
    except Exception:  # noqa: BLE001 - a refusal is printed with or without it
        return None


def _refusal_record(code: str, detail: str) -> dict[str, Any]:
    return {
        "status": "refused",
        "source": "grading",
        "reason": code,
        "detail": detail,
        "actual_billing_hard_limit_verified": False,
        "runner_evidence": _runner_receipt(),
    }


def _refuse_exit(admission: CombinedGradingAdmission, reason: str, detail: str) -> NoReturn:
    """Stop step 8 where its cost ledger is opened, before any judge exists.

    Printed in the shape of step 8's refuse_pilot_money (:2544-2549), plus the
    detail. step 8 has registered nothing by then that needs this ledger.
    """
    print(json.dumps(_refusal_record(reason, detail), sort_keys=True), file=sys.stderr)
    admission._stop(reason, detail=detail)
    raise SystemExit(REFUSED_EXIT)


def install_admission(step8: Any, admission: CombinedGradingAdmission) -> Callable[..., Any]:
    """Rebind ``step8.open_cost_recorder`` so step 8's one ledger carries ``admission``.

    Returns the binding it replaced, so a caller can put it back.
    """
    import core.cost_metering as cm

    if step8.open_cost_recorder is not cm.open_cost_recorder:
        _refuse("step8 cost-recorder binding drifted")
    original = step8.open_cost_recorder

    def open_cost_recorder_with_combined_usd(path: Any, **kwargs: Any) -> tuple[Any, str | None]:
        if kwargs.get("usd_admission") is not None:
            _refuse_exit(admission, UNVERIFIED, "a pilot admission was already chosen")
        kwargs.pop("usd_admission", None)
        recorder, note = original(path, usd_admission=admission, **kwargs)
        # Without a recorder step 8 grades unmetered (it fails open for every
        # run but the pilot), and nothing would hold the ceiling.
        if recorder is None:
            _refuse_exit(admission, UNVERIFIED, note or "cost ledger could not be opened")
        return recorder, note

    step8.open_cost_recorder = open_cost_recorder_with_combined_usd
    return original


def _exit_status(code: Any) -> int:
    """The process status ``SystemExit(code)`` would produce."""
    if code is None:
        return 0
    if isinstance(code, int) and not isinstance(code, bool):
        return code
    print(code, file=sys.stderr)
    return 1


def run(step8_argv: Sequence[str], inference_revision: str) -> int:
    """Run step 8 under its approval's USD admission; returns its exit code.

    Refused from step 8's arguments alone, before any file is read: a dry
    run, the paused pilot's workspace, a source other than local, more than
    one shard, and any ``--tasks`` or non-zero ``--limit`` (the approval, not
    the dispatch, defines the scope).
    """
    import step8_grade as step8

    saved_argv = sys.argv
    sys.argv = ["step8_grade.py", *step8_argv]
    try:
        args = step8.parse_args()
    finally:
        sys.argv = saved_argv
    try:
        if args.dry_run:
            _refuse("a dry run makes no paid call; run step8_grade.py directly")
        if args.pilot_usd_workspace:
            _refuse("the paused pilot keeps its own admission")
        if args.source != "local":
            _refuse("only --source local is graded")
        if args.shard_count != 1:
            _refuse("an approved grade is graded by one unsharded process")
        # The approval defines the scope its ceiling was sized for: the whole
        # published run, or the config's pinned task list. --tasks or --limit
        # would grade a subset (a _diagnostic/ grade) and spend under that
        # ceiling all the same. grade-run.yml passes tasks and tasks_limit
        # here only, so this is where they are refused; nothing is read and no
        # journal is opened first.
        if args.tasks or args.limit:
            _refuse("an approved grade covers its approval's whole scope; --tasks and --limit "
                    "would grade a subset under its ceiling")
        seed = preflight(args.experiment_yaml_name, args.config, inference_revision, args.shard_count)
        if seed is None:
            _refuse("no approved USD admission holds this grade; run step8_grade.py directly")
        # The preflight found it; read again by (experiment, config), as a
        # journal's owner is found, to place the journal and check the ordinal.
        approval = _approved_pair(seed.experiment_id, seed.config_name)
        check_run_ordinal(approval, args.run_ordinal)
        run_id = os.environ.get("GITHUB_RUN_ID", "")
        run_attempt = os.environ.get("GITHUB_RUN_ATTEMPT", "")
        if not _RUN_ID.fullmatch(run_id) or not _RUN_ATTEMPT.fullmatch(run_attempt):
            _refuse("GITHUB_RUN_ID and GITHUB_RUN_ATTEMPT name the journal and must be set")
        # A re-run of a failed job can follow an attempt whose journal never
        # reached main; its preflight would not see that spend and could
        # spend it again. sol_batch_controls refuses solve re-runs the same way.
        if run_attempt != "1":
            _refuse("a GitHub re-run would forget spend from an unpublished journal; dispatch a fresh run")
        try:
            inference = json.loads(
                (Path("workspace") / "step2_inference_results.json").read_text(encoding="utf-8")
            )
        except (OSError, UnicodeDecodeError, ValueError) as exc:
            _refuse(f"the downloaded inference could not be read ({type(exc).__name__})")
        # The seed was priced at the dispatched revision; grading another
        # commit of the same dataset under it would spend against the wrong
        # solve run.
        if not isinstance(inference, dict) or inference.get("source_revision") != inference_revision:
            _refuse("the downloaded inference is not the dispatched revision")
        journal = (
            journal_directory(step8._repo_root(), step8._experiment_path_slug(args.experiment_yaml_name),
                              approval)
            / f"run-{run_id}-{run_attempt}.combined_usd.jsonl"
        )
        try:
            journal.parent.mkdir(parents=True, exist_ok=True)
        except OSError as exc:
            _refuse(f"the journal directory could not be created ({type(exc).__name__})")
        admission = CombinedGradingAdmission(seed, journal)
    except CombinedUsdRefused as refused:
        print(json.dumps(_refusal_record(refused.code, refused.detail), sort_keys=True), file=sys.stderr)
        return REFUSED_EXIT

    print(
        f"[combined-usd] committed {_money(seed.committed_floor())} of {_money(seed.ceiling_usd)} "
        f"before grading (solve {_money(seed.solve_usd)}, narrative "
        f"{_money(seed.narrative_allowance_usd)}, earlier grading {_money(seed.prior_grading_usd)}); "
        f"journal {journal.name}",
        flush=True,
    )
    rc: int | None = None
    original: Callable[..., Any] | None = None
    try:
        try:
            original = install_admission(step8, admission)
        except CombinedUsdRefused as refused:
            print(json.dumps(_refusal_record(refused.code, refused.detail), sort_keys=True), file=sys.stderr)
            admission._stop(refused.code, detail=refused.detail)
            rc = REFUSED_EXIT
            return rc
        sys.argv = ["step8_grade.py", *step8_argv]
        try:
            rc = step8.main()
        except SystemExit as exited:
            rc = _exit_status(exited.code)
        return rc
    finally:
        sys.argv = saved_argv
        if original is not None:
            step8.open_cost_recorder = original
        admission.close(rc)
        if CEILING in admission.stops:
            print("::error::combined solve+grade USD ceiling reached", flush=True)
        elif admission.stops:
            print(f"::error::combined solve+grade USD admission stopped: {admission.stops[0]}", flush=True)


# -- command line -------------------------------------------------------------


def _write_github_output(name: str, value: str) -> None:
    output_path = os.environ.get("GITHUB_OUTPUT")
    if not output_path:
        return
    with open(output_path, "a", encoding="utf-8") as handle:
        handle.write(f"{name}={value}\n")


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="sol_batch_grading.py",
        description="Owner-approved USD admissions for paid Sol Max grades (sol_batch_grading.APPROVALS).",
    )
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("preflight", help="Model-free admission check; writes enabled=true|false.")
    check.add_argument("--experiment", required=True)
    check.add_argument("--config", required=True)
    check.add_argument("--inference-revision", required=True)
    check.add_argument("--shard-count", required=True, type=int)
    check.add_argument("--run-ordinal", type=int, default=1,
                       help="the dispatch's run_ordinal; a run-ordinal approval admits only its own")
    grade = commands.add_parser("run", help="Run step 8 under the admission: run --inference-revision SHA -- <step8 args>.")
    grade.add_argument("--inference-revision", required=True)
    journal = commands.add_parser("check-journal", help="Print what one journal spent.")
    journal.add_argument("--journal", required=True)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    arguments = list(sys.argv[1:] if argv is None else argv)
    parser = _parser()
    step8_argv: list[str] = []
    if arguments[:1] == ["run"]:
        # Split by hand: everything after "--" belongs to step 8, flags and all.
        if "--" not in arguments:
            parser.error("run needs '--' before the step 8 arguments")
        split = arguments.index("--")
        arguments, step8_argv = arguments[:split], arguments[split + 1:]
        if not step8_argv:
            parser.error("run needs the step 8 arguments after '--'")
    options = parser.parse_args(arguments)
    try:
        if options.command == "preflight":
            enabled = applies(options.experiment, options.config)
            _write_github_output("enabled", "true" if enabled else "false")
            if not enabled:
                print(json.dumps({"enabled": False}, sort_keys=True))
                return 0
            check_run_ordinal(approval_for(options.experiment, options.config), options.run_ordinal)
            seed = preflight(options.experiment, options.config, options.inference_revision, options.shard_count)
            if seed is None:
                _refuse("applicability changed between two reads")
            print(
                f"[combined-usd] committed {_money(seed.committed_floor())} of "
                f"{_money(seed.ceiling_usd)} before grading; grading may reserve up to "
                f"{_money(seed.ceiling_usd - seed.committed_floor())}",
                file=sys.stderr,
            )
            print(json.dumps(seed.as_record(), sort_keys=True))
            return 0
        if options.command == "run":
            return run(step8_argv, options.inference_revision)
        spent = journal_spend(options.journal)
        print(json.dumps({"spent_usd": _money(spent)}, sort_keys=True))
        return 0
    except CombinedUsdRefused as refused:
        print(json.dumps(_refusal_record(refused.code, refused.detail), sort_keys=True), file=sys.stderr)
        return REFUSED_EXIT


if __name__ == "__main__":
    sys.exit(main())
