"""Solve-side controls for GPT-5.6 Sol runs on the generic Codex batch path.

Step 2 calls :func:`install` once, right after its TaskExecutor exists, for
every codex_foundry run that is not the paused gpt56 pilot. First it refuses
any such run whose condition names preprocessors (:func:`_refuse_preprocessors`),
unless the run is registered and approved for exactly those preprocessors.
A run that is not registered in :data:`RUNS` then gets ``None`` back, having
read only step 1's prepared file and written or printed nothing, only when it
asks Codex for exactly the legacy gpt-5.4 (:data:`UNGATED_LEGACY_MODELS`);
every other unregistered run is refused before its first attempt, whatever
model it names.

:data:`RUNS` holds every Sol run the owner registered, each with its own task
list and USD ceiling: exp036_sol_fixed5 (approved 2026-11-05),
exp037_sol_first25 (approved 2026-11-06), exp038_sol_rest195 (registered, not
approved: refused before any attempt), its two halves exp039_sol_next98 and
exp040_sol_last97 (approved 2026-11-14), and exp041_sol_retry10, the ten tasks
those two lost to Azure-side failures (approved 2026-11-26, the first run on
:data:`BASIS_TENANT_20261126`). The gpt-6-astra plan adds three, each
approved 2026-12-18: exp047_astra_fixed5 on gpt-6-astra (the plan's P1), and
exp048_astra_head20 on gpt-6-astra and exp049_sol_ctl20, their same-week Sol
control on the held single-slug Sol catalog (:data:`RUN_CATALOGS`), the plan's
P2. Its P2b adds two more, registered and approved together on 2026-12-19:
exp050_astra_ext25 on gpt-6-astra and exp051_sol_ctl25, their same-week Sol
control on the same single-slug catalog, over the panel's 25-task extension.
The Astra 220 completion adds two more, registered and approved together on
2026-12-21: exp052_astra_rest88 and exp053_astra_rest87 on gpt-6-astra, the
175 tasks outside the panel and its extension, split in two. The audio sample
adds exp054_astra_audio4 (approved 2026-12-21) and exp055_sol_audio4 (approval
withdrawn 2026-12-22, never run). Its rerun, exp057_astra_notes3 and
exp058_sol_notes3 (both approved 2026-12-22), puts saved listening notes in
front of three tasks' prompts (:data:`LISTENING_NOTES`). gpt-6.2-astra's first
run, exp060_a62_head45 (approved 2026-12-22), solves the 45 tasks of exp048 and
exp050. The Astra 220's one retry round, exp056_astra_retry, was registered on
2026-12-24 under the completion's approval: the twelve tasks of exp048, exp050,
exp052 and exp053 that ended on a fault of Azure's. exp063_sol_marked6, registered
on 2026-12-27, solves the six tasks of docs/astra-preregistration-amendment-17.md
once more on gpt-5.6-sol with exp051's setup. exp061_a62_rest88 and
exp062_a62_rest87, registered on 2026-12-28 and approved 2026-12-27, solve the other
175 tasks of the 220 on gpt-6.2-astra, exp052's list and exp053's.
exp064_a62_retry is the one retry round of these 220
(docs/astra62-preregistration-amendment-3.md).
For
an approved run it swaps the executor's runner for
:class:`SolBatchCodexRunner`, which adds two controls:

* The held #796 1M catalog. Codex 0.147.0's bundled catalog gives gpt-5.6-sol
  272,000 tokens and clamps the requested 1,000,000 to 258,400 usable; the held
  catalog keeps the request at 1,000,000. Its sha256 is checked on every
  attempt, before Codex starts. A run may name another held catalog of its
  model instead (``SolRun.catalog``); that one's sha256 is checked the same
  way.
* A between-attempt USD gate. Before each attempt it books every ledger row of
  the run in the run's booking basis (:data:`BASIS_LIST_LONG`, the published
  long-context list meter, for every run registered before 2026-11-26), adds
  what earlier relay legs booked, and refuses to START the attempt once that
  spend plus the run's attempt reserve would pass the run's solve budget. A
  running attempt is never stopped, so the last admitted attempt can
  overshoot; the owner accepted that.

Any other gpt-5.6-sol run on this path is refused before its first attempt, so a
copied or mistyped experiment file cannot run without the gate. So is a run of a
model with a profile in :data:`PROFILES` (gpt-6-astra, gpt-6.2-astra) that
:data:`RUNS` does not register, and a run of any model with no profile at all.

A run registered for gpt-6.2-astra solves on a second Azure address and every
other run on the first (:func:`solve_address`). batch-run.yml hands out the
address and install() refuses a run that arrives with the other one. It also
takes the second address out of the environment Codex and its agent inherit.

The answer key is closed to the model while it solves (solver_key_lock.py).
install() refuses every codex_foundry run in batch-run.yml whose job has no
passed probe, and copies the probe's counts into the record's header.

The module lives outside ``core/`` because the #794 grader seal hashes
``core/**/*.py``; a file there would move that seal. It imports only the
standard library and ``core``, and does no I/O at import time. The two modules
beside it that hold the lock's record and the item counts are imported where a
solve uses them, so a paid grade, which imports this module, does not load them.
"""

from __future__ import annotations

import dataclasses
import hashlib
import json
import os
import re
import stat
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import ROUND_CEILING, Decimal
from pathlib import Path
from types import MappingProxyType
from typing import Any, ClassVar, Iterable, Mapping, Optional, Sequence
from urllib.parse import urlsplit

from core import runner_environment
from core.audio_analyzer import AUDIO_EXTENSIONS
from core.azure_ai_clients import DIRECT_ENDPOINT_ENV, EXPECTED_DIRECT_ACCOUNT_ENV, classify_endpoint
from core.codex_cost import read_breakdown
from core.codex_runner import _NOTIFY_TOKEN_USAGE, CodexAgentRunner, TurnObservation
from core.codex_runtime_config import (
    CodexProviderConfigurationError,
    CodexProviderSettings,
    _toml_literal,
    describe_version_pin,
    requested_model_config_overrides,
)
from core.cost_receipts import (
    MONEY_PLACES,
    PRICE_TABLE_PATH,
    STAGE_PREPROCESSING,
    STATE_ABANDONED,
    STATE_REFUSED,
    STATE_SETTLED,
    TOKENS_PER_MILLION,
)
from core.reference_integrity import open_verified_reference

SOL_MODEL = "gpt-5.6-sol"
#: Requested explicitly: the 0.147.0 catalog default for gpt-5.6-sol is "low".
REASONING_EFFORT = "max"
CONTEXT_WINDOW = 1_000_000
#: Sol's window in Codex 0.147.0's bundled catalog (258,400 usable at 95%).
CODEX_BUNDLED_SOL_CONTEXT_WINDOW = 272_000
#: Sol's context_window and max_context_window in the held catalog, 100% usable.
CATALOG_SOL_MAX_CONTEXT_WINDOW = 1_050_000
#: exp036_sol_fixed5's five tasks, in exp033's order (its registry entry holds their digest).
FIXED_TASK_IDS = (
    "02aa1805-c658-4069-8a6a-02dec146063a",
    "0112fc9b-c3b2-4084-8993-5a4abb1f54f1",
    "2ea2e5b5-257f-42e6-a7dc-93763f28b19d",
    "3baa0009-5a60-4ae8-ae99-4955cb328ff3",
    "0818571f-5ff7-4d39-9d2c-ced5ae44299e",
)
#: The turn limit the attempt reserve was sized against; nothing else bounds a turn.
ATTEMPT_TIMEOUT_SECONDS = 1800
#: Infra retries per task; with resume_max_rounds 0 a task gets four attempts at most.
MAX_RETRIES = 3
ROOT = Path(__file__).resolve().parents[1]
CATALOG_RELATIVE = "batch-runner/codex_catalogs/codex-0.147.0-models-gpt56-sol-1m.json"
CATALOG_PATH = ROOT / CATALOG_RELATIVE
#: The #796 registration pins the same bytes.
CATALOG_SHA256 = "41e884c807616100cc92c8b734337725d37ecd096586c598f3c389032e8db49e"
#: The held single-slug Sol catalog: the held catalog's gpt-5.6-sol entry,
#: unchanged, and no other model, so spawn_agent(model=X) refuses every other
#: slug ("Unknown model"). Same encoding as the held catalog
#: (json.dumps(indent=2, ensure_ascii=False) plus a newline). A run names it
#: through SolRun.catalog; exp036-041 keep the held catalog above.
SOL_SINGLE_SLUG_CATALOG_RELATIVE = "batch-runner/codex_catalogs/codex-0.147.0-models-gpt56-sol-1m-single-slug.json"
SOL_SINGLE_SLUG_CATALOG_PATH = ROOT / SOL_SINGLE_SLUG_CATALOG_RELATIVE
SOL_SINGLE_SLUG_CATALOG_SHA256 = "5877aa56661226e3e54f5b77b68077ff7888fbad1f498a41b44658f9765f1c8a"
CATALOG_SOL_SINGLE_SLUG = "sol_single_slug"
#: Held catalogs a run may name (SolRun.catalog) instead of its profile's,
#: each tied to the one model it lists.
RUN_CATALOGS: Mapping[str, str] = MappingProxyType({CATALOG_SOL_SINGLE_SLUG: SOL_MODEL})
#: model_price_table.json as pinned by #795.
PRICE_TABLE_SHA256 = "b01b384c532b1457804e3a77713d2b079b06b363a5ff3b8b939fe65a4cb30b4e"
#: The table's long-context Standard Global meter, the higher of its two Global tiers.
SOL_METER = "long_context_standard_global"
#: One refused first request on the list_long_context basis: 64,000 input
#: tokens x (10.00 + 12.50) plus 128,000 output tokens x 45.00 per 1M
#: (1.44 + 5.76).
REFUSED_REQUEST_USD = Decimal("7.20")
#: Output allowance for the one request a turn that ended unfinished may still
#: have had in flight; the same 128,000 as REFUSED_REQUEST_USD.
IN_FLIGHT_OUTPUT_TOKENS = 128_000
#: Tool output Codex may append between the last reported request and the one
#: in flight: the held catalog truncates each output to 10,000 tokens and
#: allows parallel tool calls, so this allows ten of them.
IN_FLIGHT_TOOL_OUTPUT_TOKENS = 100_000
#: Turn endings that leave no billed request in flight: a 429 is not billed,
#: and a turn that never started sent nothing.
_NOTHING_IN_FLIGHT = frozenset({"rate_limited", "turn_start_failed"})
#: The longest step-2 watchdog any registered run may use, in minutes:
#: 15 setup + 170 + one 131-minute task + 5 + 30 fits the 360-minute job.
WALL_TIMEOUT_MINUTES = 170
#: Booking bases. A run's basis is fixed when it is registered and turns into
#: the rates every booking of the run uses (load_booking_rates).
#: list_long_context: the #795 list table's long-context Standard Global
#: meter, uncached input charged at input plus cache write. Every run
#: registered before 2026-11-26 (exp035 parity, exp036 to exp040) books on it
#: for good.
BASIS_LIST_LONG = "list_long_context"
#: tenant_observed_20261126: the rates Azure billed this tenant, x1.05, on
#: the short tier up to the record's request-size bound; list_long_context
#: above it or when the size is unknown.
BASIS_TENANT_20261126 = "tenant_observed_20261126"
#: astra_list_20261216: gpt-6-astra's published Global Standard list rates,
#: x1.05, on the short tier up to 272,000 request input tokens (uncached
#: input once, at the higher of input and cache write) and on the long tier
#: above it or when the size is unknown (input plus cache write). A solve
#: basis only: judge rows and journals never book on it
#: (sol_batch_grading.SOLVE_ONLY_BASES).
BASIS_ASTRA_LIST_20261216 = "astra_list_20261216"
#: astra62_list_20261222: gpt-6.2-astra's own published Global Standard list
#: rates, x1.05, under astra_list_20261216's rules (the same 272,000 bound,
#: the same uncached-input rule on each tier). A solve basis only, too.
BASIS_ASTRA62_LIST_20261222 = "astra62_list_20261222"
BOOKING_BASES = frozenset({BASIS_LIST_LONG, BASIS_TENANT_20261126, BASIS_ASTRA_LIST_20261216,
                           BASIS_ASTRA62_LIST_20261222})
#: The list table's short-context Standard Global meter: no tenant rate may
#: be above it.
SOL_SHORT_METER = "short_context_standard_global"
#: The held record of the tenant's observed rates. Never edited after merge:
#: a new observation or a wider bound is a new file and a new basis id.
TENANT_RATES_RELATIVE = "batch-runner/experiments/execution_envelope/sol_batch_tenant_rates_20261126.json"
TENANT_RATES_PATH = ROOT / TENANT_RATES_RELATIVE
TENANT_RATES_SHA256 = "11bf182dfb0d9dfa720a788d87e9dc4b89500ed7fae8381e5d7a791cd8c976e2"
TENANT_RATES_SCHEMA = "sol-batch-tenant-rates-v1"
ASTRA_MODEL = "gpt-6-astra"
#: The held record of Astra's published list rates. A list price, not a billed
#: rate; like the tenant record it is never edited after merge.
ASTRA_RATES_RELATIVE = "batch-runner/experiments/execution_envelope/astra_list_rates_20261216.json"
ASTRA_RATES_PATH = ROOT / ASTRA_RATES_RELATIVE
ASTRA_RATES_SHA256 = "7b9691ff85229aa1b43316f52dc6ca93d9b4ecf8ae39a990d21a41c335791799"
ASTRA_RATES_SCHEMA = "astra-list-rates-v1"
#: The held single-slug Astra catalog: the gpt-6-astra entry of Codex
#: 0.163.0's catalog with Sol's held-window edit (1,050,000, 100% usable) and
#: no other model, so spawn_agent(model=X) refuses every other slug.
ASTRA_CATALOG_RELATIVE = "batch-runner/codex_catalogs/codex-0.147.0-models-astra-1m.json"
ASTRA_CATALOG_PATH = ROOT / ASTRA_CATALOG_RELATIVE
ASTRA_CATALOG_SHA256 = "a26ed4295c7d7e758af8ece3ea34131508f3efb6f87fba973e91fe6001277daa"
ASTRA_EVIDENCE_BOUNDARY = (
    "codex_app_server_client_window_not_foundry_served_capability; "
    "the 1000000 window reaches Codex 0.147.0 through the held single-slug catalog "
    "(S3 loopback 2026-12-17, model-free, $0); no Astra solve has run in this repo"
)
#: The Retail Prices API meter of each rate kind, per tier.
ASTRA_SHORT_METERS = MappingProxyType({
    "input": "6-astra ShortCo Inp Std Gl 1M Tokens",
    "cached_input": "6-astra ShortCo Cd Inp Std Gl 1M Tokens",
    "cache_write": "6-astra ShortCo Cd Wr Std Gl 1M Tokens",
    "output": "6-astra ShortCo Opt Std Gl 1M Tokens",
})
ASTRA_LONG_METERS = MappingProxyType({
    "input": "6-astra LongCo Inp Std Gl 1M Tokens",
    "cached_input": "6-astra LongCo Cd Inp Std Gl 1M Tokens",
    "cache_write": "6-astra LongCo Cd Wr Std Gl 1M Tokens",
    "output": "6-astra LongCo Opt Std Gl 1M Tokens",
})
#: The uncached-input rules the tiered booking code applies (_short_price_usd
#: on the short tier, list_price_usd above it); the record must state them.
ASTRA_UNCACHED_INPUT_RULE = MappingProxyType({
    "short": "once_at_higher_of_input_and_cache_write",
    "long": "input_plus_cache_write",
})
ASTRA62_MODEL = "gpt-6.2-astra"
#: The held record of gpt-6.2-astra's published list rates; as Astra's, a
#: list price, never edited after merge.
ASTRA62_RATES_RELATIVE = "batch-runner/experiments/execution_envelope/astra62_list_rates_20261222.json"
ASTRA62_RATES_PATH = ROOT / ASTRA62_RATES_RELATIVE
ASTRA62_RATES_SHA256 = "6e7aae50e54873fb8700c9b8effb6340929cc14ba79bda916b8fb416f4d94371"
#: The held single-slug gpt-6.2-astra catalog: its entry in the model list of
#: Codex tag rust-v0.169.1, the first release that has one, with the same
#: held-window edit and no other model. The untouched entry is held beside it
#: (codex-0.169.1-models-astra62-source.json).
ASTRA62_CATALOG_RELATIVE = "batch-runner/codex_catalogs/codex-0.147.0-models-astra62-1m.json"
ASTRA62_CATALOG_PATH = ROOT / ASTRA62_CATALOG_RELATIVE
ASTRA62_CATALOG_SHA256 = "5ff55b65fe7d8aa7c6d06b6ea518b16ada9a1af48178e8e13c42a667b781c709"
ASTRA62_EVIDENCE_BOUNDARY = (
    "codex_app_server_client_window_not_foundry_served_capability; "
    "the 1000000 window reaches Codex 0.147.0 through the held single-slug catalog "
    "(loopback 2026-12-23, model-free, $0); written before any gpt-6.2-astra solve ran in this repo"
)
ASTRA62_SHORT_METERS = MappingProxyType({
    "input": "6.2-astra ShCo Inp Std Gl 1M Tokens",
    "cached_input": "6.2-astra ShCo Cd Inp Std Gl 1M Tokens",
    "cache_write": "6.2-astra ShCo Cd Wr Std Gl 1M Tokens",
    "output": "6.2-astra ShCo Opt Std Gl 1M Tokens",
})
ASTRA62_LONG_METERS = MappingProxyType({
    "input": "6.2-astra LoCo Inp Std Gl 1M Tokens",
    "cached_input": "6.2-astra LoCo Cd Inp Std Gl 1M Tokens",
    "cache_write": "6.2-astra LoCo Cd Wr Std Gl 1M Tokens",
    "output": "6.2-astra LoCo Opt Std Gl 1M Tokens",
})
#: The two published-list bases and the short and long meters each books at.
LIST_BASIS_METERS: Mapping[str, tuple[Mapping[str, str], Mapping[str, str]]] = MappingProxyType({
    BASIS_ASTRA_LIST_20261216: (ASTRA_SHORT_METERS, ASTRA_LONG_METERS),
    BASIS_ASTRA62_LIST_20261222: (ASTRA62_SHORT_METERS, ASTRA62_LONG_METERS),
})
#: Models an unregistered codex_foundry run may still name and run ungated,
#: as before the model profiles: exactly the normalized deployment name, never
#: a prefix. Its only users are exp033, exp034 and exp035 and the gpt-5.4
#: budget pilot; any other unregistered model is refused (install).
#:
#: The sub-agent model (plan update 2026-12-17, item 1) is pinned by a
#: single-slug held catalog, so a spawn_agent(model=...) naming any other
#: model is refused ("Unknown model"): every Astra run through its profile's
#: catalog (exp047_astra_fixed5, exp048_astra_head20, exp050_astra_ext25,
#: exp052_astra_rest88, exp053_astra_rest87, exp056_astra_retry), and the same-week Sol controls exp049_sol_ctl20 and exp051_sol_ctl25
#: through their run-level catalog (CATALOG_SOL_SINGLE_SLUG). Two gaps remain, for runs registered before
#: them. The held Sol catalog that exp036-041 keep, byte for byte, lists
#: seven other models (gpt-5.6-terra, gpt-5.6-luna, gpt-5.5, gpt-5.4,
#: gpt-5.4-mini, gpt-5.2, codex-auto-review), so a parent on it can spawn
#: children on them, and on list_long_context they are not booked
#: (sub_agent_bound_usd is None). A run on these legacy models gets no gate
#: (install returns None) and Codex's bundled catalog, so its children may
#: name gpt-5.6-sol and others, ungated and unbooked. Neither catalog lists
#: gpt-6-astra or gpt-6.2-astra, so neither reaches an Astra model.
UNGATED_LEGACY_MODELS = frozenset({"gpt-5.4"})
#: The addresses a run can solve on. The first is the Azure resource every run
#: before gpt-6.2-astra used; the narrative and the judge use it for every run.
#: The second is another resource, in East US, and the only one with
#: gpt-6.2-astra (owner 2026-12-23). A run registered for that model solves
#: there and nowhere else, every other run on the first.
SOLVE_ADDRESS_FIRST = "first"
SOLVE_ADDRESS_EASTUS = "eastus"
SOLVE_ADDRESS_BY_MODEL: Mapping[str, str] = MappingProxyType({"gpt-6.2-astra": SOLVE_ADDRESS_EASTUS})
#: The East US host's fingerprint (:func:`host_fingerprint`), computed on
#: 2026-12-23 from the host the owner deployed on. The free run of
#: foundry-endpoint-check.yml measures the secret's host and must print the
#: same, and scripts/solve_address.py prints what it finds when it refuses. The
#: host itself is never written down, because this repository is public. An
#: empty value refuses every run registered for that address.
EASTUS_HOST_FINGERPRINT = "sha256:b21fd351d55e7ea3"
#: The refused first request's input, the same 64,000 as REFUSED_REQUEST_USD.
REFUSED_REQUEST_INPUT_TOKENS = 64_000
#: Codex app-server item notifications; the observer reads sub-agent items off them.
_NOTIFY_ITEM_EVENTS = frozenset({"item/started", "item/completed"})
#: Thread items a turn that used Codex's collaboration tools carries: a
#: spawned or contacted sub-agent, and a collaboration tool call.
_SUB_AGENT_ITEM_TYPES = frozenset({"subAgentActivity", "collabAgentToolCall"})
#: Collaboration tools that start no sub-agent request (CollabAgentTool values).
_COLLAB_TOOLS_WITHOUT_REQUESTS = frozenset({"wait", "closeAgent"})
#: The app-server notification Codex sends when a response's openai-model
#: header names another model than the one requested (fromModel, toModel,
#: reason). Record only: counted per attempt, never a stop, never booked.
_NOTIFY_MODEL_REROUTED = "model/rerouted"
#: The longest model or reason string a reroute record keeps.
_REROUTE_TEXT_LIMIT = 80
#: The most (from, to, reason) pairs one attempt row lists; the rest are counted.
_REROUTE_PAIRS_LIMIT = 8


@dataclass(frozen=True)
class SolveBasis:
    """What one booking basis books a model's solve attempts at, in USD.

    Literals, so nothing is read at import; a test holds each one equal to
    what the basis's rates compute (refused_request_usd, in_flight_bound_usd
    at the profile's catalog window).
    """

    #: One refused first request (refused_request_usd).
    refused_request_usd: Decimal
    #: The request an unfinished turn may have left in flight, at the most
    #: (in_flight_bound_usd with no readable last request).
    in_flight_max_usd: Decimal
    #: The attempt reserve a run on this basis registers; at least the
    #: in-flight bound (registry_problems).
    attempt_reserve_usd: Decimal
    #: What each sub-agent thread books on top of its turn (the attempt
    #: reserve, sub_agent_bound_usd), or None on a basis that books none.
    sub_agent_usd_per_thread: Decimal | None


@dataclass(frozen=True)
class ModelProfile:
    """One model the Sol batch path knows: what it requests, what it books on, and whether it can run.

    A run's model (SolRun.model) names a profile's slug. A profile that is
    not ``runnable`` is data only: :func:`registry_problems` refuses an
    approved run on it and :func:`install` refuses every run of it.
    """

    slug: str
    runnable: bool
    #: The held Codex catalog that gives the model its window, or None when
    #: there is none yet.
    catalog_relative: str | None
    catalog_sha256: str | None
    #: model_context_window the run asks Codex for.
    requested_window: int
    #: The model's context_window and max_context_window in the held catalog:
    #: the in-flight bound's cap.
    catalog_max_window: int
    #: The model's window in the bundled Codex catalog, or None.
    bundled_window: int | None
    #: Booking basis -> what a solve on it books. A run's booking_basis must be one.
    solve_bases: Mapping[str, SolveBasis]
    #: The basis judge rows must book on whatever the solve basis, or None:
    #: the approval's own booking_basis (every Sol run). Enforced in
    #: sol_batch_grading._solve_seed, which refuses an approval of a run of
    #: this model whose booking_basis is another.
    judge_basis: str | None
    #: Measured solve minutes per task, for sizing relay legs; empty before
    #: the model has run here.
    minutes_per_task: tuple[Decimal, ...]


SOL_PROFILE = ModelProfile(
    slug=SOL_MODEL,
    runnable=True,
    catalog_relative=CATALOG_RELATIVE,
    catalog_sha256=CATALOG_SHA256,
    requested_window=CONTEXT_WINDOW,
    catalog_max_window=CATALOG_SOL_MAX_CONTEXT_WINDOW,
    bundled_window=CODEX_BUNDLED_SOL_CONTEXT_WINDOW,
    solve_bases=MappingProxyType({
        BASIS_LIST_LONG: SolveBasis(REFUSED_REQUEST_USD, Decimal("29.385"), Decimal("51"), None),
        BASIS_TENANT_20261126: SolveBasis(Decimal("3.024"), Decimal("29.385"), Decimal("30"), Decimal("30")),
    }),
    judge_basis=None,
    # exp037's readout: the mean of the last attempts, and the legs' wall
    # clock with retries and backoff.
    minutes_per_task=(Decimal("10.4"), Decimal("11.0")),
)
#: Runnable since PR-B: the held single-slug catalog and the real-binary
#: loopback (test_astra_codex_loopback.py). Runnable is not registered:
#: install() still needs a registered, approved RUNS entry; its
#: sol_batch_grading twin is required by the registry tests and the grade
#: preflight (approval_for), not by install(). PR-C registered exp047_astra_fixed5
#: and exp048_astra_head20 with both, unapproved; P1's and P2's approval PRs
#: approved them on 2026-12-18. P2b's PR registered exp050_astra_ext25 with
#: both and approved it on 2026-12-19, and the Astra 220 completion's PR
#: exp052_astra_rest88 and exp053_astra_rest87 on 2026-12-21. The window is K1's 1,050,000 (GHCP's 0.163.0
#: catalog says 872,000; the reserve 60 covers both bounds, 59.6925 and
#: 51.282). Codex 0.147.0 bundles no gpt-6-astra entry, so bundled_window is
#: None; the unedited 0.163.0 entry would give an app-server window of
#: 828,400 (872,000 at the default 95%), which the loopback test records.
ASTRA_PROFILE = ModelProfile(
    slug=ASTRA_MODEL,
    runnable=True,
    catalog_relative=ASTRA_CATALOG_RELATIVE,
    catalog_sha256=ASTRA_CATALOG_SHA256,
    requested_window=1_000_000,
    catalog_max_window=1_050_000,
    bundled_window=None,
    solve_bases=MappingProxyType({
        BASIS_ASTRA_LIST_20261216: SolveBasis(Decimal("7.56"), Decimal("59.6925"), Decimal("60"), Decimal("60")),
    }),
    judge_basis=BASIS_TENANT_20261126,
    minutes_per_task=(),
)
#: gpt-6.2-astra, set up as gpt-6-astra: the same requested and catalog
#: windows, no entry in Codex 0.147.0's bundled catalog, and gpt-5.6-sol's
#: judge rows on the tenant basis. The four figures are ASTRA_PROFILE's
#: formulas at 6.2's own rates. The first, 6.048 for a refused first request,
#: needs a turn without any completed item. Codex 0.147.0 counts the prompt as
#: one, so a real HTTP 429 books the whole 48. The real binary loads the held
#: catalog and sends what it should (test_astra62_codex_loopback.py). Runnable
#: is not registered: install() still needs a registered, approved RUNS entry.
#: The batch path only: the paid native diagnostic does not take this model.
ASTRA62_PROFILE = ModelProfile(
    slug=ASTRA62_MODEL,
    runnable=True,
    catalog_relative=ASTRA62_CATALOG_RELATIVE,
    catalog_sha256=ASTRA62_CATALOG_SHA256,
    requested_window=1_000_000,
    catalog_max_window=1_050_000,
    bundled_window=None,
    solve_bases=MappingProxyType({
        BASIS_ASTRA62_LIST_20261222: SolveBasis(Decimal("6.048"), Decimal("47.754"), Decimal("48"), Decimal("48")),
    }),
    judge_basis=BASIS_TENANT_20261126,
    minutes_per_task=(),
)
PROFILES: Mapping[str, ModelProfile] = MappingProxyType({
    SOL_MODEL: SOL_PROFILE, ASTRA_MODEL: ASTRA_PROFILE, ASTRA62_MODEL: ASTRA62_PROFILE})


def profile_for_model(model: Any) -> ModelProfile | None:
    """The profile a requested model name belongs to, or ``None``.

    Normalized and prefix-matched, so a dated, suffixed or differently cased
    deployment name cannot step around its model's gate; the longest slug
    wins. A pure prefix: "gpt-6.3-astra" matches no profile.
    """
    if not isinstance(model, str):
        return None
    normalized = model.strip().lower()
    matches = [profile for slug, profile in PROFILES.items() if normalized.startswith(slug)]
    return max(matches, key=lambda profile: len(profile.slug), default=None)


@dataclass(frozen=True)
class SolRun:
    """One Sol run the owner registered on this path, with its own USD ceiling.

    ``approval`` names who approved spending and when. ``None`` registers the
    run without approving it: :func:`install` refuses it before any attempt
    and the grade preflight refuses it before reading anything published.
    The money fields of an approved run are all set; :func:`registry_problems`
    lists what is not.

    These fields were #799's module constants, and older CHANGELOG entries
    and run notes still use those names: ``EXPERIMENT_ID`` is
    ``RUNS["exp036_sol_fixed5"]``, ``CEILING_USD``, ``GRADING_RESERVE_USD``,
    ``ATTEMPT_RESERVE_USD``, ``SOLVE_BUDGET_USD`` and ``NARRATIVE_ALLOWANCE_USD``
    are its ``ceiling_usd``, ``grading_reserve_usd``, ``attempt_reserve_usd``,
    ``solve_budget_usd`` and ``narrative_allowance_usd``, and
    ``PRIOR_LINEAGE_SPEND_USD`` and ``LOST_BOOKING_USD`` are its
    ``prior_lineage_spend_usd`` and ``lost_booking_usd``. A recovery pull
    request edits the entry of the run it recovers, never another run's.
    """

    experiment_id: str
    #: The one grading config allowed to grade this run; its twin entry in
    #: sol_batch_grading.APPROVALS names the same config and ceiling.
    grading_config_name: str
    task_count: int
    #: core/inference_manifest._ordered_task_ids_sha256 of data.filter.task_ids,
    #: the digest inference_provenance.json publishes.
    ordered_task_ids_sha256: str
    approval: str | None
    #: Solve and grade together, in the run's booking basis.
    ceiling_usd: Decimal | None = None
    #: Kept out of the solve budget for grading and the step 6 narrative.
    grading_reserve_usd: Decimal | None = None
    #: The most one attempt is assumed to add when the gate admits it; also the
    #: booking of an attempt whose usage was never reported.
    attempt_reserve_usd: Decimal | None = None
    #: Step 6 narrative: two Sol Max calls, 12,288 output tokens at most.
    #: Booked by sol_batch_grading, not by the solve gate.
    narrative_allowance_usd: Decimal | None = None
    #: Everything earlier lineages of this run spent; a fresh dispatch
    #: (relay_run 0) restores no rows and starts from this alone. Raise it by
    #: PR before ANY fresh dispatch of this run that follows one which spent
    #: anything, including lineages whose legs did upload a checkpoint. Raise
    #: it by that lineage's OWN spend: its last cumulative "[sol-batch] ...
    #: solve spend" figure minus the prior-lineage figure it started from (the
    #: "leg closed" line and the install banner print it; record summary
    #: solve_spend_usd - prior_lineage_spend_usd), plus the narrative allowance
    #: if its final leg ran step 6, plus the run's attempt_reserve_usd if the
    #: last of its legs to print "[sol-batch] record:" printed no "[sol-batch]
    #: leg closed" line after it (record summary null). A hard kill
    #: mid-attempt (OOM, a lost runner, a cancellation or a timeout) skips both
    #: that attempt's booking and the close, so no printed figure includes the
    #: attempt it was running; if the leg died between attempts instead, the
    #: reserve over-counts, which is the safe side. In a run with
    #: preprocessors, "[sol-batch] <task> audio pass admitted: N calls; solve
    #: spend at most X" lines are such figures too: X already holds the pass's
    #: N call bounds, booked before the attempt that follows. Every solve
    #: spend figure already includes this value, so raising it by the whole
    #: figure counts it twice.
    prior_lineage_spend_usd: Decimal = Decimal(0)
    #: Bookings step 2 lost from a published result of this run, in USD, keyed
    #: by (HF inference revision, task id). Leave it empty unless a grade
    #: preflight refused with sol_batch_prior_spend_unaccounted: a task row
    #: reached Codex (its problem_solving_cost receipt counts model calls) but
    #: an error after the runner rebuilt it without its budget_metrics, and
    #: raising prior_lineage_spend_usd cannot clear that. Add the task's
    #: booking by PR: the sum of its "[sol-batch] <first 8 of task id> attempt
    #: N: booked X" in the publishing leg's job log (or of booked_usd over its
    #: attempts in that leg's sol_batch_controls record). In a run with
    #: preprocessors, add the task's audio calls, which no attempt line holds:
    #: booked_usd over its entries in the record's ``preprocessing`` list, or,
    #: where the record has none, N x PREPROCESSING_CALL_BOUND_USD for each
    #: "[sol-batch] <task> audio pass admitted: N calls" line. Only the grade
    #: preflight reads it, for the revision it grades, so an entry never
    #: applies to another lineage.
    lost_booking_usd: Mapping[tuple[str, str], Decimal] = dataclasses.field(
        default_factory=lambda: MappingProxyType({}))
    #: This run's watchdog ceiling, at most WALL_TIMEOUT_MINUTES.
    wall_timeout_minutes: int = WALL_TIMEOUT_MINUTES
    #: One of BOOKING_BASES, fixed for the run's life. Its twin is
    #: sol_batch_grading.Approval.booking_basis (or its solve_booking_basis).
    booking_basis: str = BASIS_LIST_LONG
    #: The profile slug (PROFILES) this run's execution.codex.model must name.
    model: str = SOL_MODEL
    #: A key of RUN_CATALOGS naming the held catalog this run hands Codex
    #: instead of its profile's, or None (every run before exp049): the
    #: profile's. install() checks the sha256 of whichever catalog it names.
    catalog: str | None = None
    #: sha256 (:func:`preprocessors_sha256`) of the one preprocessors list
    #: this run's condition may carry, or None (every run before exp054): then
    #: a condition naming any preprocessor is refused. The list must name
    #: gpt-audio-1.5 only. Each ``preprocessing`` call is admitted by the gate
    #: before it goes out (:meth:`SolBatchSession.admit_preprocessing`) and
    #: books :func:`preprocessing_row_usd`.
    preprocessors_sha256: str | None = None
    #: For a run with preprocessors: how many calls core/audio_analyzer makes
    #: for each of the run's tasks in one pass, keyed by task id in the run's
    #: task order (one request when a task's audio files fit 50 MB of base64
    #: together, else one per file of at most 50 MB). The gate admits a task's
    #: pass whole (:meth:`SolBatchSession.admit_preprocessing`). Empty for
    #: every other run.
    preprocessing_calls: Mapping[str, int] = dataclasses.field(
        default_factory=lambda: MappingProxyType({}))
    #: The sha256 of the saved listening note that stands in front of each
    #: task's prompt (:func:`held_listening_notes`), keyed by task id in the
    #: run's task order. install() refuses the run unless every note is the
    #: pinned file, and the runner refuses a task without one. Empty for every
    #: run but :data:`LISTENING_NOTES_RUNS`.
    listening_notes: Mapping[str, str] = dataclasses.field(
        default_factory=lambda: MappingProxyType({}))

    @property
    def solve_budget_usd(self) -> Decimal:
        return self.ceiling_usd - self.grading_reserve_usd

    @property
    def admit_while_at_most_usd(self) -> Decimal:
        return self.solve_budget_usd - self.attempt_reserve_usd


_SHA256_HEX = re.compile(r"[0-9a-f]{64}")
_FULL_SHA = re.compile(r"[0-9a-f]{40}")


def _spend(value: Any) -> bool:
    return isinstance(value, Decimal) and value.is_finite() and value >= 0


#: The audio sample's approval (docs/astra-preregistration-amendment-10.md).
OWNER_AUDIO_SAMPLE_ASTRA = ('owner 2026-12-21 ("오디오를 붙였을 때의 점수만 파이프라인 하나 돌려보자"; cap'
                            ' "보내", 09:16 UTC: the audio sample on gpt-6-astra, USD 305 = 285 solve + 20 grading)')
#: The audio rerun's approvals (docs/astra-preregistration-amendment-12.md, section 2).
OWNER_AUDIO_RERUN_ASTRA = ('owner 2026-12-22 ("다시 더 올려."; cap "보내", about 15:50 UTC: the audio rerun on'
                           ' gpt-6-astra, USD 150 = 140 solve + 10 grading)')
OWNER_AUDIO_RERUN_SOL = ('owner 2026-12-22 ("다시 더 올려."; cap "보내", about 15:50 UTC: the audio rerun on'
                         ' gpt-5.6-sol, USD 80 = 70 solve + 10 grading)')
#: The audio sample's analyzer calls per task and pass (amendment 10,
#: section 2), from the reference files' committed byte sizes: 4b894ae3's
#: three 58,752,102-byte files are skipped, ff85ee58's three go one by one.
AUDIO_SAMPLE_CALLS: Mapping[str, int] = MappingProxyType({
    "38889c3b-e3d4-49c8-816a-3cc8e5313aba": 1,
    "ff85ee58-bc9f-4aa2-806d-87edeabb1b81": 3,
    "4b894ae3-1f23-4560-b13d-07ed1132074e": 2,
    "75401f7c-396d-406d-b08e-938874ad1045": 1,
})
#: The audio rerun's saved notes (docs/astra-preregistration-amendment-12.md,
#: section 3): what gpt-audio-1.5 wrote about each task's own clips in the
#: listening test of 2026-12-22, as the text that stands in front of the
#: task's prompt. One file per task, <task id>.txt, and its sha256. Both runs
#: name this one table, so both models read the same bytes.
LISTENING_NOTES_RELATIVE = "batch-runner/experiments/listening_notes_20261222"
LISTENING_NOTES_PATH = ROOT / LISTENING_NOTES_RELATIVE
LISTENING_NOTES: Mapping[str, str] = MappingProxyType({
    "38889c3b-e3d4-49c8-816a-3cc8e5313aba": "5df1705f3d527e63691e30bc6335a501637ce19cb60483169b4c4cc0e03d0769",
    "4b894ae3-1f23-4560-b13d-07ed1132074e": "3d4f850eee84230ffb68d1e0ebd37d8040ac7c0ead3c50cfecc2bc0448fb652b",
    "75401f7c-396d-406d-b08e-938874ad1045": "302a1bfffa9914c46b15a2f4d3b80a73068720fbe9c0746bad7ae5cdfdfe5dc0",
})
#: The runs registered to solve with those notes. registry_problems refuses
#: one whose entry names no notes, so an edit that drops them cannot send a
#: bare prompt.
LISTENING_NOTES_RUNS = frozenset({"exp057_astra_notes3", "exp058_sol_notes3"})
#: Every Sol run registered on this path. A new run, a raised ceiling or an
#: approval is a pull request that edits this table.
RUNS: Mapping[str, SolRun] = MappingProxyType({run.experiment_id: run for run in (
    # Owner approval 2026-11-05. USD 200 = 146 solve + 54 grading; 51 per attempt.
    SolRun(
        experiment_id="exp036_sol_fixed5",
        grading_config_name="exp036_v2_sol_max",
        task_count=5,
        ordered_task_ids_sha256="23ede7c52a525584acce5840f69efcb8725ed7523714f5ad92e564cbae7331cd",
        approval="owner 2026-11-05",
        ceiling_usd=Decimal("200"),
        grading_reserve_usd=Decimal("54"),
        attempt_reserve_usd=Decimal("51"),
        narrative_allowance_usd=Decimal("2.00"),
    ),
    # Owner approval 2026-11-06: the first 25 first ("셋다 예", 01:55 KST),
    # at USD 700 ("700으로 올려", 12:30 KST). USD 700 = 550 solve + 150
    # grading; 51 per attempt, so attempts start while booked solve spend
    # <= 499. 150 is about the grade's simulated median (138: each task's
    # exp035 grading cost at this meter, times 1.00-1.25 for Sol's
    # deliverables; p90 161) plus the 2.00 narrative. It only sets where the
    # solve gate stops: the grade is admitted against the whole 700 minus what
    # is committed. Simulated over 40,000 draws of exp036's five bookings
    # (resampled, or a fitted lognormal), every first attempt starts and the
    # grade fits with probability 1.000 / 0.999; expected spend about 330.
    SolRun(
        experiment_id="exp037_sol_first25",
        grading_config_name="exp037_v2_sol_max",
        task_count=25,
        ordered_task_ids_sha256="6721f7e99e7c4b59697ad925e68b5e43dc491f9c94d780c8f3777380b13c8093",
        approval='owner 2026-11-06 ("셋다 예", 01:55 KST; "700으로 올려", 12:30 KST)',
        ceiling_usd=Decimal("700"),
        grading_reserve_usd=Decimal("150"),
        attempt_reserve_usd=Decimal("51"),
        narrative_allowance_usd=Decimal("2.00"),
    ),
    # Registered, NOT approved, and never to be: exp037's readout projected
    # 12 solve legs and 11 grading chunks for these 195 (R3 and R4 failed), so
    # the owner had them solved as exp039 and exp040 below instead. Kept as
    # the list the two halves are cut from (test_sol_batch_runs holds them to
    # it).
    SolRun(
        experiment_id="exp038_sol_rest195",
        grading_config_name="exp038_v2_sol_max",
        task_count=195,
        ordered_task_ids_sha256="18699a1808cb03a6ecfdf9479879f1662b3b49ae5617df6fcbcf391f56269725",
        approval=None,
    ),
    # Owner approval 2026-11-14 ("추천대로"): exp038's 195 as two experiments,
    # USD 2,500 each for solve and grade together. 2,500 = 1,600 solve + 900
    # grading; 51 per attempt, so attempts start while booked solve spend
    # <= 1,549. Sized from exp037's 25 measured tasks (solve booking and
    # grading journal per task), resampled twice (the 25, then the stage's
    # tasks from them; 100,000 runs): median solve about 840 and grade about
    # 790, p99.9 about 1,500 and 1,263. The solve gate or the grading ceiling
    # stops about one run in 1,300 (exp039) and one in 1,700 (exp040).
    SolRun(
        experiment_id="exp039_sol_next98",
        grading_config_name="exp039_v2_sol_max",
        task_count=98,
        ordered_task_ids_sha256="147fbb87ac52a0ec8389ecf84ce2f3dee3d839c79849b23afb4f7102b7ced6f8",
        approval='owner 2026-11-14 ("추천대로": exp038 in two halves, USD 2,500 each)',
        ceiling_usd=Decimal("2500"),
        grading_reserve_usd=Decimal("900"),
        attempt_reserve_usd=Decimal("51"),
        narrative_allowance_usd=Decimal("2.00"),
    ),
    SolRun(
        experiment_id="exp040_sol_last97",
        grading_config_name="exp040_v2_sol_max",
        task_count=97,
        ordered_task_ids_sha256="8ee5de9e3c352a00c6be1d9289fd73101807ac629719f1066e05be3c127b05d1",
        approval='owner 2026-11-14 ("추천대로": exp038 in two halves, USD 2,500 each)',
        ceiling_usd=Decimal("2500"),
        grading_reserve_usd=Decimal("900"),
        attempt_reserve_usd=Decimal("51"),
        narrative_allowance_usd=Decimal("2.00"),
    ),
    # Owner approval 2026-11-26 ("Azure 오류 10건"; "USD 220 (추천)"): solve
    # and grade once more the ten tasks exp039 and exp040 lost to Azure-side
    # failures (network, Foundry 507 and peak-load refusals), in exp038's
    # order; not their content-filter or grader-side zeros. The first run on
    # tenant_observed_20261126. USD 220 = 150 solve + 70 grading; 30 per
    # attempt (at least the 29.385 in-flight bound), so attempts start while
    # booked solve spend <= 120; if every attempt booked the whole reserve,
    # five would start. A turn that uses Codex's sub-agent tools books its
    # row at list_long_context plus 30 per sub-agent thread
    # (sub_agent_bound_usd), so four threads in one turn, or one in each of
    # four turns, close the gate; exp039's solve ledgers replay at the
    # observed rates to within 0.27 of its bill (192.57 against 192.84), so
    # Sol used no sizable sub-agents there. Such a stop is a booking-rule
    # stop, not an Azure cascade, and no re-dispatch under 220 can follow
    # it: prior_lineage_spend_usd would carry the booked spend, already above
    # the 120 admit line. The ceiling is in tenant dollars; exp039's and
    # exp040's remaining limits (947.32 and 1,025.87) are list_long_context
    # dollars, a different unit. At the worst list/tenant ratio (22.50 / 5.25
    # = 4.2857, uncached input) 220 is at most 942.86 at the list meter,
    # inside both, so a tenant ceiling of 220 bounds the list figure by
    # construction. Expected spend at tenant rates about 54 (p99.9 about 128).
    # The ten first attempts stay booked in exp039 and exp040; this run starts
    # from 0.
    SolRun(
        experiment_id="exp041_sol_retry10",
        grading_config_name="exp041_v2_sol_max",
        task_count=10,
        ordered_task_ids_sha256="58675014aed6ab580517aca4abd58d7d8f074cec8fd95bfcc63c0bf8b1be8cf2",
        approval=('owner 2026-11-26 ("Azure 오류 10건": solve and grade again the ten tasks exp039 and'
                  ' exp040 lost to Azure-side failures; "USD 220 (추천)": USD 220 at tenant_observed_20261126)'),
        ceiling_usd=Decimal("220"),
        grading_reserve_usd=Decimal("70"),
        attempt_reserve_usd=Decimal("30"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_TENANT_20261126,
    ),
    # The gpt-6-astra plan (docs/astra-preregistration.md). Registered
    # unapproved by PR-C; the owner approved each paid step separately, by a
    # pull request that set approval and every money field here and in the
    # sol_batch_grading twin. P2b's two runs were registered and approved in
    # one such pull request. An approved entry needs every money field, an
    # unapproved entry none (registry_problems, approval_problems).
    #
    # P1, exp036's five tasks in exp036's order. Solve on
    # astra_list_20261216, judge rows and journals on
    # tenant_observed_20261126 (the twin's booking_basis). Approved
    # 2026-12-18, after P0 passed (docs/astra-preregistration-amendment-2.md):
    # USD 200 = 170 solve + 30 grading; 60 per attempt (at least Astra's
    # 59.6925 in-flight bound at the 1,050,000 window, list x 1.05), so
    # attempts start while booked solve spend <= 110. The 2.00 narrative sits
    # inside the 30. Each same-model sub-agent thread books 60 on top of its
    # turn (sub_agent_bound_usd), so two threads plus a few attempts close the
    # 110 line: a booking-rule stop.
    SolRun(
        experiment_id="exp047_astra_fixed5",
        grading_config_name="exp047_v2_sol_max",
        task_count=5,
        ordered_task_ids_sha256="23ede7c52a525584acce5840f69efcb8725ed7523714f5ad92e564cbae7331cd",
        approval=('owner 2026-12-18 ("진행": P1, exp036\'s five tasks on gpt-6-astra, USD 200 ='
                  ' 170 solve + 30 grading)'),
        ceiling_usd=Decimal("200"),
        grading_reserve_usd=Decimal("30"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # P2, the 20 frozen headroom-panel tasks in panel order. Bases as
    # exp047. Registered at a placeholder USD 450; revised after P1 by the
    # plan's rule, P1's booked solve per task x 20 x 1.3 + 70 + 60 =
    # 18.13 / 5 x 20 x 1.3 + 130 = 224.28, and approved 2026-12-18
    # (docs/astra-preregistration-amendment-3.md): USD 225 = 155 solve + 70
    # grading; 60 per attempt, so attempts start while booked solve spend
    # <= 95. The 2.00 narrative sits inside the 70. Each same-model
    # sub-agent thread books 60 on top of its turn, as in P1.
    SolRun(
        experiment_id="exp048_astra_head20",
        grading_config_name="exp048_v2_sol_max",
        task_count=20,
        ordered_task_ids_sha256="7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e",
        approval=('owner 2026-12-18 ("보내", 17:49 UTC: P2, the 20 panel tasks on gpt-6-astra,'
                  ' USD 225 = 155 solve + 70 grading)'),
        ceiling_usd=Decimal("225"),
        grading_reserve_usd=Decimal("70"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # P2's same-week Sol control: the same 20 tasks, solved by gpt-5.6-sol on
    # Codex 0.147.0 with exp036-041's setup, on tenant_observed_20261126 as
    # exp041. The one difference from exp036-041 in what Codex is sent: the
    # held single-slug Sol catalog (CATALOG_SOL_SINGLE_SLUG), so the
    # spawn_agent description lists one model and a sub-agent on any other is
    # refused. Approved 2026-12-18 at its registered figures, which P1 left
    # as they were: USD 200 = 130 solve + 70 grading; 30 per attempt (at
    # least the 29.385 in-flight bound), so attempts start while booked
    # solve spend <= 100. The solve runs after exp048's and never beside a
    # grade: it shares the judge's deployment.
    SolRun(
        experiment_id="exp049_sol_ctl20",
        grading_config_name="exp049_v2_sol_max",
        task_count=20,
        ordered_task_ids_sha256="7605c7d120afdc745c831d072254cfcdca4aec047a0cb1b786947e960ec9906e",
        approval=('owner 2026-12-18 ("보내", 17:49 UTC: P2, the same-week Sol control on the 20 panel'
                  ' tasks, USD 200 = 130 solve + 70 grading)'),
        ceiling_usd=Decimal("200"),
        grading_reserve_usd=Decimal("70"),
        attempt_reserve_usd=Decimal("30"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_TENANT_20261126,
        catalog=CATALOG_SOL_SINGLE_SLUG,
    ),
    # P2b, the panel's 25-task extension (docs/astra-preregistration.md
    # section 4) in its pre-registered order; P2 read gray, and section 8
    # reads P2b over the panel and the extension together. Registered and
    # approved together on 2026-12-19 ("P2B도 진행이라고", about 18:00 UTC,
    # the owner's correction of a voice-input misreading;
    # docs/astra-preregistration-amendment-6.md), at the ceilings the owner's
    # ask quoted, split, as section 12 says, from P2's measured rates: each
    # run's booked solve per task x 25 x 1.3; a grading reserve of its P2
    # grade's spend per judged rubric item x 1,190 (the extension's items)
    # x 1.3 + the 2.00 narrative, rounded up; and P2's attempt reserve. The
    # ask made each ceiling from the same figures with grading per catalogue
    # rubric item (977), the sum rounded up to the next USD 5.
    #
    # Astra, bases as exp048: 95.85844753 / 20 x 25 x 1.3 = 155.77 solve.
    # exp048's grade judged 922 of the panel's 977 rubric items (be830ca0's
    # 55, with no deliverables, were never judged): 61.12558074 / 922 x 1,190
    # x 1.3 + 2.00 = 104.56, so 105 grading; 60 per attempt. The approved
    # USD 315 (per catalogue item, 61.12558074 / 977 x 1,190 x 1.3 + 2.00 =
    # 98.79, and 155.77 + 60 + 98.79 = 314.56) = 210 solve + 105 grading, so
    # attempts start while booked solve spend <= 150, 5.77 under the
    # projected solve: the judged items move 6 from the admission line to the
    # grading reserve (amendment 6, section 5). Each same-model sub-agent
    # thread books 60 on top of its turn, as in P1 and P2.
    SolRun(
        experiment_id="exp050_astra_ext25",
        grading_config_name="exp050_v2_sol_max",
        task_count=25,
        ordered_task_ids_sha256="fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7",
        approval=('owner 2026-12-19 ("P2B도 진행이라고", about 18:00 UTC: P2b, the 25 extension tasks on'
                  ' gpt-6-astra, USD 315 = 210 solve + 105 grading)'),
        ceiling_usd=Decimal("315"),
        grading_reserve_usd=Decimal("105"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # P2b's same-week Sol control, as exp049 (the held single-slug Sol
    # catalog, tenant_observed_20261126): 38.31708846 / 20 x 25 x 1.3 =
    # 62.27 solve; exp049's grade judged all 977 of the panel's rubric items:
    # 52.83052824 / 977 x 1,190 x 1.3 + 2.00 = 85.65, so 86 grading; 30 per
    # attempt (at least the 29.385 in-flight bound). 62.27 + 30 + 86 =
    # 178.27: USD 180 = 94 solve + 86 grading, so attempts start while booked
    # solve spend <= 64. The solve runs after exp050's and never beside a
    # grade: it shares the judge's deployment.
    SolRun(
        experiment_id="exp051_sol_ctl25",
        grading_config_name="exp051_v2_sol_max",
        task_count=25,
        ordered_task_ids_sha256="fc2546f3db727ead132c900eaa4f741464e6867907ac9697790b243e0958cef7",
        approval=('owner 2026-12-19 ("P2B도 진행이라고", about 18:00 UTC: P2b, the same-week Sol control on'
                  ' the 25 extension tasks, USD 180 = 94 solve + 86 grading)'),
        ceiling_usd=Decimal("180"),
        grading_reserve_usd=Decimal("86"),
        attempt_reserve_usd=Decimal("30"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_TENANT_20261126,
        catalog=CATALOG_SOL_SINGLE_SLUG,
    ),
    # The Astra 220 completion (docs/astra-preregistration-amendment-9.md):
    # the owner wants Astra's own 220 score whatever P2b's verdict. The 175
    # base-corpus tasks outside the panel and its extension, in the base
    # corpus order, split into the first 88 and the last 87; the 45 P2 and
    # P2b tasks come from exp048 and exp050. Registered and approved
    # together on 2026-12-21 ("보내"; the ask quoted USD 1,750 for the 175
    # tasks and one infrastructure retry round together). Bases and setup as
    # exp048. Rates from P2 and P2b's committed combined USD journals:
    # booked solve 95.85844753 + 118.13552368 = 213.99397121 for 45 tasks;
    # Sol-judge grading 61.12558074 + 72.21504218 = 133.34062292 for the
    # 2,033 rubric items judged (exp048 922, exp050 1,111: 61f546a8's 79,
    # with no deliverables, were never judged). Each run's solve figure is
    # the per-task rate x its tasks x 1.1, its grading reserve the per-item
    # rate x its catalogue rubric items x 1.15 + 2.00, both rounded up to
    # the next USD 5, plus P2's attempt reserve 60. The two ceilings sum to
    # 1,680; the retry run's ceiling is set later as 1,750 less what these
    # two committed (amendment 9, section 3).
    #
    # First 88: 4.7554 x 88 x 1.1 = 460.32 solve (+ 60 = 520.32), 4,240
    # items: 321.81 grading. USD 850 = 525 solve + 325 grading, so attempts
    # start while booked solve spend <= 465.
    SolRun(
        experiment_id="exp052_astra_rest88",
        grading_config_name="exp052_v2_sol_max",
        task_count=88,
        ordered_task_ids_sha256="08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442",
        approval=('owner 2026-12-21 ("보내": the Astra 220 completion, the first 88 of the 175 tasks on'
                  ' gpt-6-astra, USD 850 = 525 solve + 325 grading)'),
        ceiling_usd=Decimal("850"),
        grading_reserve_usd=Decimal("325"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # Last 87: 4.7554 x 87 x 1.1 = 455.09 solve (+ 60 = 515.09), 4,046
    # items: 307.17 grading. USD 830 = 520 solve + 310 grading, so attempts
    # start while booked solve spend <= 460.
    SolRun(
        experiment_id="exp053_astra_rest87",
        grading_config_name="exp053_v2_sol_max",
        task_count=87,
        ordered_task_ids_sha256="d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31",
        approval=('owner 2026-12-21 ("보내": the Astra 220 completion, the last 87 of the 175 tasks on'
                  ' gpt-6-astra, USD 830 = 520 solve + 310 grading)'),
        ceiling_usd=Decimal("830"),
        grading_reserve_usd=Decimal("310"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # The audio sample (docs/astra-preregistration-amendment-10.md): the four
    # base-corpus tasks with audio reference files (38889c3b, ff85ee58,
    # 4b894ae3, 75401f7c, in the base corpus order), solved with
    # gpt-audio-1.5 as a solve-time audio preprocessor, once per model. The
    # only runs whose condition may name preprocessors, and only this list.
    # A task's audio pass (AUDIO_SAMPLE_CALLS: 1, 3, 2, 1 calls) starts only
    # while booked spend plus that many PREPROCESSING_CALL_BOUND_USD
    # (16.34304, gpt-audio-1.5's worst call) is within the admission line, and
    # is admitted or refused whole, so the gate holds the ceiling for those
    # calls as it does for Codex attempts. A settled call then books its
    # measured bound (preprocessing_row_usd). One clean pass of the four makes
    # 7 calls, 114.40128 at the full bound. Grading: the Sol 220's Sol-judge
    # grades of the same four tasks booked 12.610784 in its committed
    # journals (11.854784 settled + two failed requests booked as spent),
    # x 1.3 + 2.00 = 18.394, reserve 20. Astra: 4.7554 per task (P2
    # and P2b, as exp052) x 4 x 1.3 = 24.73 + 114.40 = 139.13 solve, + 60
    # reserve + 20 grading = 219.13. The owner approved USD 305 = 285 solve +
    # 20 grading before review moved the audio calls under the gate; the cap
    # stands, and the 85 above 220 is room for infra retries' audio calls.
    # Attempts start while booked solve spend <= 225; a task's audio pass
    # while that spend plus the pass's call bounds is.
    SolRun(
        experiment_id="exp054_astra_audio4",
        grading_config_name="exp054_v2_sol_max",
        task_count=4,
        ordered_task_ids_sha256="cf28e606290cd800e31ce485b56bd3671b51276832cc47a80af33afc5e9f6951",
        approval=OWNER_AUDIO_SAMPLE_ASTRA,
        ceiling_usd=Decimal("305"),
        grading_reserve_usd=Decimal("20"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
        preprocessors_sha256="390b2be25785e5cdcd84253cf212d46aaccb13da8b254f1d48a7f4d8f3f426dd",
        preprocessing_calls=AUDIO_SAMPLE_CALLS,
    ),
    # Sol: 2.0746 per task (exp049 38.31708846 + exp051 55.03937817 for 45
    # tasks) x 4 x 1.3 = 10.79 + 114.40 = 125.19 solve, + 30 reserve + 20
    # grading = 175.19. Approved 2026-12-21 at USD 260 = 240 solve + 20
    # grading. NOT approved any more: it would send gpt-audio-1.5 the files
    # that model refused in exp054, so amendment 12 (section 7) withdrew the
    # approval on 2026-12-22, before any dispatch, and exp058 below replaces
    # it. An unapproved entry carries no money field.
    SolRun(
        experiment_id="exp055_sol_audio4",
        grading_config_name="exp055_v2_sol_max",
        task_count=4,
        ordered_task_ids_sha256="cf28e606290cd800e31ce485b56bd3671b51276832cc47a80af33afc5e9f6951",
        approval=None,
        booking_basis=BASIS_TENANT_20261126,
        catalog=CATALOG_SOL_SINGLE_SLUG,
        preprocessors_sha256="390b2be25785e5cdcd84253cf212d46aaccb13da8b254f1d48a7f4d8f3f426dd",
        preprocessing_calls=AUDIO_SAMPLE_CALLS,
    ),
    # The audio rerun (docs/astra-preregistration-amendment-12.md): the three
    # audio tasks whose own clips gpt-audio-1.5 told apart in the listening
    # test of 2026-12-22 (38889c3b, 4b894ae3, 75401f7c, in the base corpus
    # order), once per model, with the notes it wrote then in front of each
    # task prompt (LISTENING_NOTES). No preprocessor, so no solve request goes
    # to gpt-audio-1.5; the judge still asks it when the runs are graded.
    # exp056 is kept for the Astra 220's retry run. The owner asked for the
    # rerun on 2026-12-22 and approved both caps the same day, after the
    # registration.
    #
    # Astra, exp050's setup. The formula's sum: 4.7554 per task (P2 and P2b,
    # as exp054) x 3 x 1.3 = 18.55 solve + 60 reserve + 10 grading = 88.55.
    # Plus one more attempt reserve, 148.55, so approved USD 150 = 140 solve +
    # 10 grading, and attempts start while booked solve spend <= 80. Grading:
    # the Sol 220's Sol-judge grades of the three tasks booked 9.5162495 on
    # list_long_context; at the rates the new grades book on
    # (tenant_observed_20261126) their settled requests come to 3.5750, and
    # with two failed requests kept at their November booking (0.756) to 4.33,
    # x 1.3 + 2.00 = 7.63, reserve 10. One turn without reported usage books
    # the whole 60, a 429 on its first request included (the prompt itself
    # counts as a completed item). The added reserve leaves room for one such
    # turn; a second one closes the line.
    SolRun(
        experiment_id="exp057_astra_notes3",
        grading_config_name="exp057_v2_sol_max",
        task_count=3,
        ordered_task_ids_sha256="20a4b0dd56ab36d2d8430bddf0c123680f4e8cf6470197968305831e9902fc82",
        approval=OWNER_AUDIO_RERUN_ASTRA,
        ceiling_usd=Decimal("150"),
        grading_reserve_usd=Decimal("10"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
        listening_notes=LISTENING_NOTES,
    ),
    # Sol, exp051's setup (the held single-slug catalog). The formula's sum:
    # 2.0746 per task (as exp055) x 3 x 1.3 = 8.09 solve + 30 reserve + 10
    # grading = 48.09. Plus one more attempt reserve, 78.09, so approved
    # USD 80 = 70 solve + 10 grading, and attempts start while booked solve
    # spend <= 40. Runs after the Astra run and never beside a grade: it
    # shares the judge's deployment.
    SolRun(
        experiment_id="exp058_sol_notes3",
        grading_config_name="exp058_v2_sol_max",
        task_count=3,
        ordered_task_ids_sha256="20a4b0dd56ab36d2d8430bddf0c123680f4e8cf6470197968305831e9902fc82",
        approval=OWNER_AUDIO_RERUN_SOL,
        ceiling_usd=Decimal("80"),
        grading_reserve_usd=Decimal("10"),
        attempt_reserve_usd=Decimal("30"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_TENANT_20261126,
        catalog=CATALOG_SOL_SINGLE_SLUG,
        listening_notes=LISTENING_NOTES,
    ),
    # gpt-6.2-astra's first run (docs/astra62-preregistration.md): the 45
    # tasks gpt-6-astra solved in December, exp048's 20 and then exp050's 25,
    # set up as it was. The owner approved it on 2026-12-22 ("보내", 16:56
    # UTC). The ask named the 45 tasks, 305 for the solve and 170 for the
    # grade, and that every part waits. The figures, from committed records:
    # gpt-6-astra's tokens on these 45 tasks book 136.17 at
    # astra62_list_20261222. Five requests that are cut off, at 6.708 each
    # (the mean of gpt-6-astra's two, be830ca0's and 61f546a8's, at the same
    # rates), add 33.54: 169.71. x 1.5 + the 48 attempt reserve = 302.57, so
    # 305 solve. Grading: 133.34062292 / 2,033 (what exp048's and exp050's
    # grades booked, and the rubric items they judged) x 2,167 items x 1.15 +
    # 2.00 = 165.45, so 170. USD 475 = 305 solve + 170 grading, and attempts
    # start while booked solve spend <= 257. An attempt that reports no usage
    # books 48, a 429 on its first request included, and so does each
    # sub-agent thread: the line has room for one of them at that pace, not
    # for two. The experiment file sets relay_max_runs 0, so every relay leg
    # waits for a person.
    SolRun(
        experiment_id="exp060_a62_head45",
        grading_config_name="exp060_v2_sol_max",
        task_count=45,
        ordered_task_ids_sha256="431445866c61a815b0562268ad7324d68580ecc24c1732a2c873c27eb7b0ea71",
        approval=('owner 2026-12-22 ("보내", 16:56 UTC: the 45 tasks of exp048 and exp050 on gpt-6.2-astra,'
                  ' USD 475 = 305 solve + 170 grading)'),
        ceiling_usd=Decimal("475"),
        grading_reserve_usd=Decimal("170"),
        attempt_reserve_usd=Decimal("48"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA62_LIST_20261222,
        model=ASTRA62_MODEL,
    ),
    # The Astra 220's one retry round (docs/astra-preregistration-amendment-15.md,
    # under amendment 9, sections 3 and 4): the twelve tasks whose first
    # attempt in exp048, exp050, exp052 or exp053 ended on a fault of Azure's,
    # in the first attempts' order, once more with exp053's setup and judge.
    # The owner approved USD 1,750 for the completion with this round in it on
    # 2026-12-21 ("보내"). Four of the twelve timed out at Azure before our own
    # limit; he decided on 2026-12-22 (two "request timed out") and 2026-12-23
    # (two HTTP 408) that they are solved again, amendments 13 and 14. No second
    # round: a task that Azure ends again stays a zero. Nothing here stops a
    # second dispatch, and it would start from 0. Whoever sends the run checks
    # that it has not been sent before.
    #
    # Ceiling: 1,750 less what exp052 and exp053 committed, solve, narrative
    # and grade together, as their last USD journals close: 607.53144564 +
    # 532.43671651 = 1,139.96816215, which leaves 610.03183785, down to the USD
    # 5 below: 610. Grading: the completion's rate, 133.34062292 / 2,033 per
    # item, x 608 catalogue rubric items x 1.15 + 2.00 = 47.86, so 50. The rest
    # is the solve budget: USD 610 = 560 solve + 50 grading, and attempts start
    # while booked solve spend <= 500. It is what is left and not a forecast
    # (about 90 is expected). An attempt that is cut off also books the request
    # it left in flight, 11.78 on average for these twelve, one refused at its
    # first request books the whole 60, and a task that the gate refuses stays a
    # zero, so nothing is held back per task.
    SolRun(
        experiment_id="exp056_astra_retry",
        grading_config_name="exp056_v2_sol_max",
        task_count=12,
        ordered_task_ids_sha256="2f83cdd179e2b7e9eb70dfbc2d8733e3ad886e059c5277a44b08d1cea978838f",
        approval=('owner 2026-12-21 ("보내": the Astra 220 completion with its one retry round, USD 1,750 for all'
                  ' of it; this is the retry round, the twelve tasks Azure cut off, at what exp052 and exp053 left:'
                  ' USD 610 = 560 solve + 50 grading). The four of them that timed out: owner 2026-12-22 ("다시 푸는'
                  ' 게 나을 것 같아. 애저에서 끄는 거니까.") and 2026-12-23 ("둘 다 추천. 1번 추천, 2번 추천.")'),
        ceiling_usd=Decimal("610"),
        grading_reserve_usd=Decimal("50"),
        attempt_reserve_usd=Decimal("60"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA_LIST_20261216,
        model=ASTRA_MODEL,
    ),
    # Six tasks once more on gpt-5.6-sol with exp051's setup and judge, in the
    # base corpus order: one solve and one grade each
    # (docs/astra-preregistration-amendment-17.md). Nothing here stops a second
    # dispatch, and until the first has published its answers it would start from
    # 0. Whoever sends the run checks that no earlier one has sent a paid request.
    #
    # Solve, from this model's earlier bookings of the same six tasks (section 8
    # of the amendment). Three are on this basis: 5.46593523 + 4.64807616
    # (exp051) + 3.46603719 (exp041) = 13.58. Three are exp037's on
    # list_long_context. One of them, 10.3719745, comes to 3.88 here: the ten
    # exp037 tasks whose tokens its report holds booked 52.53 there and book
    # 19.66 here. The other two, 23.7099525 + 37.118473, stay as they are: their
    # requests held 190,172 to 276,559 input tokens (exp037's job log), and
    # above 187,594 this basis books the list_long_context amount. Together
    # 78.29, or 55.90 to 63.57 if the last task needs one attempt instead of
    # two. The 110 solve of the ask is under the usual sum, 78.29 x 1.3 + 30
    # attempt reserve + 30 for one attempt without reported usage (exp058's
    # rule) = 161.78. 41.17 is booked before the last task, so it starts with
    # one such attempt (71.17) and not with two (101.17). Grading: exp051's
    # grade, 64.86 for the 1,140 rubric items of its tasks with a score, x 360 /
    # 1,140 x 1.3 + the 2.00 narrative = 28.63, so 30. USD 140 = 110 solve + 30
    # grading, and attempts start while booked solve spend <= 80. The solve
    # never runs beside a grade: it shares the judge's deployment.
    SolRun(
        experiment_id="exp063_sol_marked6",
        grading_config_name="exp063_v2_sol_max",
        task_count=6,
        ordered_task_ids_sha256="18b2c4b62edeec0db0179ec5797626f25e0633ff0d69ec666963ee7a9e8347f6",
        # Single quotes: the owner's words go in with double ones.
        approval=('owner 2026-12-27 ("보내", 02:10 KST, 2026-12-26 17:10 UTC): the six tasks of amendment 17'
                  ' once more on gpt-5.6-sol, USD 140 = 110 solve + 30 grading'),
        ceiling_usd=Decimal("140"),
        grading_reserve_usd=Decimal("30"),
        attempt_reserve_usd=Decimal("30"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_TENANT_20261126,
        catalog=CATALOG_SOL_SINGLE_SLUG,
    ),
    # The other 175 of the 220 tasks on gpt-6.2-astra, set up as exp060
    # (docs/astra62-preregistration-amendment-2.md): exp052's 88 tasks and
    # exp053's 87, each in its order. With exp060's 45 they are all 220.
    # The owner approved USD 1,500 for all that is left on 2026-12-27 ("보내",
    # 15:12 UTC): these two solves, their two grades and one retry round. What
    # the two runs leave of the 1,500 goes to the retry round, which gets an
    # entry of its own.
    #
    # The figures, from exp060's committed records. Solve: 131.71314072
    # booked / 45 x the run's tasks x 1.25, plus 3 x 48 for three attempts that
    # Azure refuses at the first request (it did that to three tasks of exp040
    # within a few minutes), plus the 48 attempt reserve, up to the next USD 5.
    # Grading: 114.35869050 booked / 2,062 judged items x the run's catalogue
    # rubric items + the 2.00 narrative, up to the next USD 5. It has no margin:
    # gpt-6-astra's answers to these tasks cost a quarter to 30% less per item to
    # judge than those to exp060's 45, and the grade is admitted against the whole
    # ceiling, so it can use what the solve leaves. The experiment files set
    # relay_max_runs 0, so the stop signs are read before each next leg is sent.
    #
    # First 88: 321.97 + 144 + 48 = 513.97, so 515 solve. 4,240 items: 237.15, so
    # 240 grading. USD 755, and attempts start while booked solve spend <= 467.
    SolRun(
        experiment_id="exp061_a62_rest88",
        grading_config_name="exp061_v2_sol_max",
        task_count=88,
        ordered_task_ids_sha256="08d42dd64c2bde9d96dc6c12c2edde23a89bde86186d7ca2ffdb2f8b08fac442",
        # Single quotes: the owner's words go in with double ones.
        approval=('owner 2026-12-27 ("보내", 15:12 UTC: the other 175 of the 220 tasks on gpt-6.2-astra with one'
                  ' retry round, USD 1,500 for all of it; this is the first 88, USD 755 = 515 solve + 240 grading)'),
        ceiling_usd=Decimal("755"),
        grading_reserve_usd=Decimal("240"),
        attempt_reserve_usd=Decimal("48"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA62_LIST_20261222,
        model=ASTRA62_MODEL,
    ),
    # Last 87: 318.31 + 144 + 48 = 510.31, so 515 solve. 4,046 items: 226.39, so
    # 230 grading. USD 745, and the same line of 467. Its solve starts after
    # exp061's has ended, because the two share one deployment.
    SolRun(
        experiment_id="exp062_a62_rest87",
        grading_config_name="exp062_v2_sol_max",
        task_count=87,
        ordered_task_ids_sha256="d1be17dce4912ce6574775f0c0d00ad957a3d64f3a0de4d93010598a3ac32c31",
        # Single quotes: the owner's words go in with double ones.
        approval=('owner 2026-12-27 ("보내", 15:12 UTC: the other 175 of the 220 tasks on gpt-6.2-astra with one'
                  ' retry round, USD 1,500 for all of it; this is the last 87, USD 745 = 515 solve + 230 grading)'),
        ceiling_usd=Decimal("745"),
        grading_reserve_usd=Decimal("230"),
        attempt_reserve_usd=Decimal("48"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA62_LIST_20261222,
        model=ASTRA62_MODEL,
    ),
    # The one retry round of gpt-6.2-astra's 220
    # (docs/astra62-preregistration-amendment-2.md, section 4, and
    # docs/astra62-preregistration-amendment-3.md): every task that exp060,
    # exp061 or exp062 lost through Azure or our own setup, once more with
    # exp062's setup and judge, in the order of those runs. No second round.
    #
    # The ceiling is what exp061 and exp062 left of the USD 1,500 (484.82 and
    # 414.40 booked), down to the next 5 (amendment 3, section 3). The judging
    # keeps 15 of it. Both sides hold the approval, and test_sol_batch_runs.py
    # holds the two alike.
    SolRun(
        experiment_id="exp064_a62_retry",
        grading_config_name="exp064_v2_sol_max",
        task_count=3,
        ordered_task_ids_sha256="956457a933a0ebf50c93772938c387ba15024ee66698c2c99acd3fc6de5833cf",
        # Single quotes: the owner's words go in with double ones.
        approval=('owner 2026-12-27 ("보내", 15:12 UTC: the other 175 of the 220 tasks on gpt-6.2-astra with one'
                  ' retry round, USD 1,500 for all of it; this is the retry round, USD 600 = 585 solve + 15 grading)'),
        ceiling_usd=Decimal("600"),
        grading_reserve_usd=Decimal("15"),
        attempt_reserve_usd=Decimal("48"),
        narrative_allowance_usd=Decimal("2.00"),
        booking_basis=BASIS_ASTRA62_LIST_20261222,
        model=ASTRA62_MODEL,
    ),
)})
#: Experiment id plus grading config name: grade, ledger and progress file
#: names carry both, and NAME_MAX (255) leaves room for 36 characters together.
NAME_BUDGET_CHARACTERS = 36


def ordered_task_ids_sha256(task_ids: Sequence[str]) -> str:
    """The digest core/inference_manifest.py:381-387 publishes as ordered_task_ids_sha256."""
    encoded = json.dumps(list(task_ids), ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def registered_run(experiment_id: Any) -> SolRun | None:
    """The registry entry for ``experiment_id``, or ``None``; reads nothing else."""
    return RUNS.get(experiment_id) if isinstance(experiment_id, str) else None


def solve_address(run: SolRun | None) -> str:
    """The address ``run``'s registration names, by its model; the first for an unregistered run."""
    return SOLVE_ADDRESS_FIRST if run is None else SOLVE_ADDRESS_BY_MODEL.get(run.model, SOLVE_ADDRESS_FIRST)


def host_fingerprint(endpoint: str) -> str:
    """The host as logs and pins name it, in the form the connection diagnostic prints."""
    return "sha256:" + hashlib.sha256(urlsplit(endpoint).hostname.encode("utf-8")).hexdigest()[:16]


def solves_at(run: SolRun | None, endpoint: str) -> bool:
    """Whether ``run`` may solve at ``endpoint``.

    A run registered for the East US address may solve at the pinned host only,
    so nowhere while :data:`EASTUS_HOST_FINGERPRINT` is empty. No other run may
    solve on that host's account, under either of an account's two host names.
    """
    if solve_address(run) == SOLVE_ADDRESS_EASTUS:
        return host_fingerprint(endpoint) == EASTUS_HOST_FINGERPRINT
    account = classify_endpoint(endpoint).account
    return EASTUS_HOST_FINGERPRINT not in {
        host_fingerprint(f"https://{account}.{domain}") for domain in ("openai.azure.com", "services.ai.azure.com")}


def registry_problems(runs: Mapping[str, SolRun] | None = None) -> list[str]:
    """What is wrong with the registry, as sentences; empty when nothing is."""
    problems: list[str] = []
    table = RUNS if runs is None else runs
    configs = [run.grading_config_name for run in table.values()]
    if len(set(configs)) != len(configs):
        problems.append("two runs share a grading config")
    for key, run in table.items():
        name = run.experiment_id
        if key != name:
            problems.append(f"{key}: keyed under another id")
        if len(name) + len(run.grading_config_name) > NAME_BUDGET_CHARACTERS:
            problems.append(f"{name}: id plus config name is past {NAME_BUDGET_CHARACTERS} characters")
        if type(run.task_count) is not int or run.task_count < 1:
            problems.append(f"{name}: task_count must be a positive int")
        if not (isinstance(run.ordered_task_ids_sha256, str)
                and _SHA256_HEX.fullmatch(run.ordered_task_ids_sha256)):
            problems.append(f"{name}: ordered_task_ids_sha256 must be 64 hex characters")
        if type(run.wall_timeout_minutes) is not int or not 0 < run.wall_timeout_minutes <= WALL_TIMEOUT_MINUTES:
            problems.append(f"{name}: wall_timeout_minutes must be 1..{WALL_TIMEOUT_MINUTES}")
        # Both feed the grade's seed, approved or not: a negative or
        # non-Decimal value would quietly lower it.
        if not _spend(run.prior_lineage_spend_usd):
            problems.append(f"{name}: prior_lineage_spend_usd must be a finite Decimal of at least 0")
        lost = run.lost_booking_usd
        if not isinstance(lost, Mapping) or not all(
                isinstance(key, tuple) and len(key) == 2
                and isinstance(key[0], str) and _FULL_SHA.fullmatch(key[0])
                and isinstance(key[1], str) and key[1] and key[1] == key[1].strip()
                and _spend(amount)
                for key, amount in lost.items()):
            problems.append(f"{name}: lost_booking_usd must map (40-hex revision, task id) to a finite "
                            "Decimal of at least 0")
        notes = run.listening_notes
        if (notes or name in LISTENING_NOTES_RUNS) and not (
                all(isinstance(sha, str) and _SHA256_HEX.fullmatch(sha) for sha in notes.values())
                and ordered_task_ids_sha256(list(notes)) == run.ordered_task_ids_sha256):
            problems.append(f"{name}: listening_notes must give one sha256 per task, in the run's order")
        known_basis = isinstance(run.booking_basis, str) and run.booking_basis in BOOKING_BASES
        if not known_basis:
            problems.append(f"{name}: booking_basis must be one of {sorted(BOOKING_BASES)}")
        profile = PROFILES.get(run.model) if isinstance(run.model, str) else None
        solve = None
        if profile is None:
            problems.append(f"{name}: model must be one of {sorted(PROFILES)}")
        elif known_basis and run.booking_basis not in profile.solve_bases:
            problems.append(f"{name}: {profile.slug} does not book on {run.booking_basis}")
        elif known_basis:
            solve = profile.solve_bases[run.booking_basis]
        if run.catalog is not None and not (
                isinstance(run.catalog, str) and RUN_CATALOGS.get(run.catalog) == run.model):
            problems.append(f"{name}: catalog {run.catalog!r} is not a held catalog for {run.model}")
        money = (run.ceiling_usd, run.grading_reserve_usd, run.attempt_reserve_usd,
                 run.narrative_allowance_usd)
        if run.approval is None:
            continue
        if any(not isinstance(value, Decimal) or not value.is_finite() or value <= 0 for value in money):
            problems.append(f"{name}: an approved run needs every money field above 0")
            continue
        if not run.narrative_allowance_usd < run.grading_reserve_usd < run.ceiling_usd:
            problems.append(f"{name}: narrative < grading reserve < ceiling does not hold")
        if not 0 < run.attempt_reserve_usd < run.solve_budget_usd:
            problems.append(f"{name}: the attempt reserve must leave a positive admission threshold")
        if solve is not None:
            if not profile.runnable:
                problems.append(f"{name}: {profile.slug} has no runnable profile yet")
            if run.attempt_reserve_usd < solve.in_flight_max_usd:
                problems.append(f"{name}: the attempt reserve is below {profile.slug}'s in-flight bound "
                                f"on {run.booking_basis}")
        if run.preprocessors_sha256 is not None and not (
                isinstance(run.preprocessors_sha256, str) and _SHA256_HEX.fullmatch(run.preprocessors_sha256)):
            problems.append(f"{name}: preprocessors_sha256 must be 64 hex characters")
        elif run.preprocessors_sha256 is not None and not (
                run.preprocessing_calls and all(type(calls) is int and calls >= 1
                                                for calls in run.preprocessing_calls.values())):
            problems.append(f"{name}: preprocessors need preprocessing_calls of at least 1 per task")
        elif run.preprocessors_sha256 is not None and (
                ordered_task_ids_sha256(list(run.preprocessing_calls)) != run.ordered_task_ids_sha256):
            problems.append(f"{name}: preprocessing_calls must name the run's tasks in its order")
        elif run.preprocessors_sha256 is not None and (
                run.admit_while_at_most_usd < max(run.preprocessing_calls.values()) * PREPROCESSING_CALL_BOUND_USD):
            problems.append(f"{name}: the admission line leaves no room for one task's preprocessing pass")
        if run.preprocessors_sha256 is None and run.preprocessing_calls:
            problems.append(f"{name}: preprocessing_calls needs preprocessors_sha256")
    return problems


def preprocessors_sha256(preprocessors: Any) -> str | None:
    """sha256 of a preprocessors list's canonical JSON, or ``None`` if it has none.

    Canonical: keys sorted, no whitespace, non-ASCII kept as UTF-8, the form
    step 1's prepared file holds after a YAML load. A value JSON cannot hold
    gets ``None`` too, which no registered run names.
    """
    try:
        text = json.dumps(preprocessors, sort_keys=True, separators=(",", ":"), ensure_ascii=False,
                          allow_nan=False)
    except (TypeError, ValueError, RecursionError):
        return None
    return hashlib.sha256(text.encode("utf-8")).hexdigest()
USD_CEILING_REACHED = "usd_ceiling_reached"
WINDOW_MISMATCH = "sol_batch_context_window_mismatch"
GATE_UNVERIFIED = "sol_batch_gate_unverified"
#: A run with listening notes was handed a task that has none.
LISTENING_NOTE_MISSING = "sol_batch_listening_note_missing"
RECORD_SCHEMA = "sol-batch-controls-v1"
EVIDENCE_BOUNDARY = (
    "codex_app_server_client_window_not_foundry_served_capability; "
    "clamped 258400 baseline = run 39407062120 and #796 probe"
)

_PRICE_TABLE_RELATIVE = "batch-runner/experiments/execution_envelope/model_price_table.json"
_STEP2_RELATIVE = "batch-runner/step2_run_inference.py"
#: Step 1's output in step 2's workspace. Step 2 reads it before it calls
#: install() and hands its ``condition_<x>`` entry to _run_preprocessors.
PREPARED_NAME = "step1_tasks_prepared.json"
_THIS_RELATIVE = "batch-runner/sol_batch_controls.py"
#: Runner options the generic batch path never sets. Each changes which binary
#: runs or how a turn is bounded or observed; the reserve and the window record
#: assume none of them.
_RUNNER_OPTIONS_REFUSED = ("pilot_wire_receipts", "task_deadline_store", "observation_control", "codex_bin")
#: Row bases whose amount is measured rather than reserved.
_COMPLETE_BASES = frozenset({"settled", "abandoned"})
#: The one preprocessor model a run may name (SolRun.preprocessors_sha256).
PREPROCESSING_MODEL = "gpt-audio-1.5"
#: gpt-audio-1.5's largest request: its 128,000-token request limit in
#: (Foundry's model list) and the audio analyzer's max_completion_tokens out
#: (core/audio_analyzer.py analyze_audio_files, 4,096).
PREPROCESSING_REQUEST_INPUT_TOKENS_MAX = 128_000
PREPROCESSING_REQUEST_OUTPUT_TOKENS_MAX = 4_096
#: The repo's audio stand-in, USD per million tokens
#: (gpt56_pilot_usd_budget.AUDIO_STAND_IN_USD_PER_MILLION): gpt-audio-1.5 has
#: no Azure retail meter, so the grade side books its calls at these too.
PREPROCESSING_USD_PER_MILLION = {"input": Decimal("40"), "output": Decimal("80")}
#: Requests one metered call can send: step 2's typed Azure client leaves
#: max_retries to the openai SDK, whose default is 2 retries. The ledger
#: row records the call, not each request.
PREPROCESSING_REQUESTS_PER_CALL = 3
#: gpt-audio-1.5's worst call, 3 x (128,000 x 40 + 4,096 x 80) / 1,000,000 =
#: 16.34304: what the gate requires room for before a preprocessing call goes
#: out, and what a ``preprocessing`` row books until it settles with usage.
PREPROCESSING_CALL_BOUND_USD = (
    PREPROCESSING_REQUESTS_PER_CALL
    * (PREPROCESSING_REQUEST_INPUT_TOKENS_MAX * PREPROCESSING_USD_PER_MILLION["input"]
       + PREPROCESSING_REQUEST_OUTPUT_TOKENS_MAX * PREPROCESSING_USD_PER_MILLION["output"])
    / TOKENS_PER_MILLION
)
PREPROCESSING_BASIS = "preprocessing_bound"
PREPROCESSING_SETTLED_BASIS = "preprocessing_settled_bound"
#: Why a preprocessing call was not let out (SolBatchSession.admit_preprocessing).
PREPROCESSING_REFUSED = "sol_batch_preprocessing_refused"


class PreprocessingRefused(RuntimeError):
    """A preprocessing call the gate did not let out; the message is one closed code.

    Raised from the ledger's ``reserve`` before any row is written or request
    sent. core/audio_analyzer.py treats the error as a failed request for
    that call's files and goes on with the task's other calls. The gate
    admits or refuses a task's pass whole, so a refused pass leaves the
    analyzer with no text and the task runs without audio. A later call of an
    admitted pass refused on its own (an unreadable ledger, a window
    mismatch, or the solve budget) leaves a partial analysis, as does any call
    that fails at the provider or comes back empty; the record's
    ``audio_heard`` entry for the attempt counts what reached the prompt. The
    gate's next admission decides whether the attempt starts.
    """


#: The analyzer's markers around the text step 2 puts in front of the task
#: prompt (core/audio_analyzer.py; step 2's codex_foundry branch prepends it).
AUDIO_ANALYSIS_OPEN = "[AUDIO ANALYSIS]\n"
AUDIO_ANALYSIS_CLOSE = "\n[/AUDIO ANALYSIS]"


def audio_analyses_heard(task_prompt: Any, expected: int) -> tuple[int, str | None]:
    """How many of a task's audio analyses reached the prompt, and the block's sha256.

    The analyzer sends one call for all of a task's files when they fit one
    request, and then the block is one analysis; otherwise one call per file,
    and the block is a JSON object keyed by file name, one key per file
    heard (a call that failed or came back empty leaves no key). So the count
    is 0 without a block, 1 for a one-call task with one, and, for a task of
    ``expected`` > 1 calls, the keys that name an audio file
    (core/audio_analyzer.AUDIO_EXTENSIONS); a block with none (one analysis
    of several files, valid JSON or not) counts 1. The digest is of the
    block up to the first close marker, the text step 2's
    ``analysis_sha256`` hashes when the task has one preprocessor, except
    when a one-call reply itself contains the marker: the block is cut there
    and the digests differ, which amendment 10 section 6 reads as unknown.
    """
    if not isinstance(task_prompt, str) or not task_prompt.startswith(AUDIO_ANALYSIS_OPEN):
        return 0, None
    end = task_prompt.find(AUDIO_ANALYSIS_CLOSE, len(AUDIO_ANALYSIS_OPEN))
    if end < 0:
        return 0, None
    block = task_prompt[:end + len(AUDIO_ANALYSIS_CLOSE)]
    digest = hashlib.sha256(block.encode("utf-8")).hexdigest()
    inner = task_prompt[len(AUDIO_ANALYSIS_OPEN):end]
    if not inner.strip():
        return 0, digest
    if expected <= 1:
        return 1, digest
    try:
        parsed = json.loads(inner)
    except ValueError:
        return 1, digest
    if not isinstance(parsed, dict):
        return 1, digest
    files = sum(1 for name in parsed if isinstance(name, str) and Path(name).suffix.lower() in AUDIO_EXTENSIONS)
    return (files or 1), digest


def preprocessing_row_usd(row: Mapping[str, Any]) -> tuple[Decimal, str]:
    """What one ``preprocessing`` ledger row books: ``(usd, basis)``.

    A settled row with a reported input count books
    3 x (input x 40 + 4,096 x 80) / 1,000,000: a retry resends the same
    request, so each of the call's at most three requests had that input, and
    none wrote more than the analyzer's 4,096 output tokens. Every other row
    (reserved, refused, unresolved, or settled without counts) books
    :data:`PREPROCESSING_CALL_BOUND_USD`.
    """
    input_tokens = row.get("input_tokens")
    if row.get("state") == STATE_SETTLED and type(input_tokens) is int and input_tokens >= 0:
        amount = PREPROCESSING_REQUESTS_PER_CALL * (
            Decimal(input_tokens) * PREPROCESSING_USD_PER_MILLION["input"]
            + PREPROCESSING_REQUEST_OUTPUT_TOKENS_MAX * PREPROCESSING_USD_PER_MILLION["output"]
        ) / TOKENS_PER_MILLION
        return amount, PREPROCESSING_SETTLED_BASIS
    return PREPROCESSING_CALL_BOUND_USD, PREPROCESSING_BASIS


class SolBatchControlsRefused(RuntimeError):
    """The run is refused before any attempt; step 2 exits 1.

    The message is one closed code and never carries an endpoint or a
    credential, because step 2 prints it to a published log.
    """


class SolLongContextRefused(CodexProviderConfigurationError):
    """The 1M request or the held catalog drifted when an attempt began.

    Raised from ``config_overrides()``, which ``open_runtime`` calls before
    Codex starts; ``_run_one_turn`` maps it to ``runtime_unavailable``, so no
    model request is sent. The auth probe that runs just before it may already
    have minted a token.
    """


# -- held inputs ------------------------------------------------------------


def _read_held(path: Path, sha256: str) -> bytes:
    """Read one held input under the rule the pilot applies to the same catalog.

    gpt54_v2_grading_input._read_bytes accepts one regular file with one link,
    no symlink anywhere in its path, and bytes that hash to the pin. Mirroring
    it with core alone keeps both paths accepting exactly the same file: a
    symlink could be re-pointed after the check, and a second link is another
    name through which the bytes can change.
    """
    try:
        metadata = path.lstat()
        if not stat.S_ISREG(metadata.st_mode) or metadata.st_nlink != 1:
            raise ValueError("held input must be a single-link regular file")
        with open_verified_reference(path, expected_sha256=sha256) as (stream, _verified):
            if os.fstat(stream.fileno()).st_nlink != 1:
                raise ValueError("held input gained another link")
            data = stream.read()
    except OSError as exc:
        raise ValueError(f"held input unreadable ({type(exc).__name__})") from None
    if hashlib.sha256(data).hexdigest() != sha256:
        raise ValueError("held input changed while it was read")
    return data


def held_listening_notes(run: SolRun) -> dict[str, str]:
    """Each task's listening note as text, by task id; empty for a run without notes.

    Every file must be the one the run pins, under :func:`_read_held`'s rule;
    a missing, changed or linked one refuses the run
    (``sol_batch_listening_notes_unverified``). Read once, at install time, so
    every attempt of the leg gets the text that was checked.
    """
    try:
        return {task: _read_held(LISTENING_NOTES_PATH / f"{task}.txt", sha).decode("utf-8")
                for task, sha in run.listening_notes.items()}
    except Exception:
        raise SolBatchControlsRefused("sol_batch_listening_notes_unverified") from None


def _held_catalog(profile: ModelProfile, catalog: str | None = None) -> tuple[Path, str]:
    """The held catalog a run of a runnable profile hands Codex, as module globals at call time.

    Read here rather than off the profile so a test that points CATALOG_PATH
    (or ASTRA_CATALOG_PATH, ASTRA62_CATALOG_PATH, SOL_SINGLE_SLUG_CATALOG_PATH)
    at another file reaches the check; the profile's own pin must still be the
    module's.
    ``catalog`` None is the profile's own held catalog; otherwise it names a
    RUN_CATALOGS entry, which must list the profile's model.
    """
    if catalog is not None:
        if not (isinstance(catalog, str) and RUN_CATALOGS.get(catalog) == profile.slug and profile.runnable):
            raise SolLongContextRefused("sol_batch_catalog_unverified")
        return SOL_SINGLE_SLUG_CATALOG_PATH, SOL_SINGLE_SLUG_CATALOG_SHA256
    if profile.slug == SOL_MODEL:
        path, sha = CATALOG_PATH, CATALOG_SHA256
    elif profile.slug == ASTRA_MODEL:
        path, sha = ASTRA_CATALOG_PATH, ASTRA_CATALOG_SHA256
    elif profile.slug == ASTRA62_MODEL:
        path, sha = ASTRA62_CATALOG_PATH, ASTRA62_CATALOG_SHA256
    else:
        raise SolLongContextRefused("sol_batch_catalog_unverified")
    if not profile.runnable or profile.catalog_sha256 != sha:
        raise SolLongContextRefused("sol_batch_catalog_unverified")
    return path, sha


def held_catalog_relative(profile: ModelProfile = SOL_PROFILE, catalog: str | None = None) -> str:
    """The repository path of the held catalog :func:`_held_catalog` names, as records print it."""
    if catalog is not None:
        _held_catalog(profile, catalog)
        return SOL_SINGLE_SLUG_CATALOG_RELATIVE
    return profile.catalog_relative


def held_catalog_override(profile: ModelProfile = SOL_PROFILE, *, catalog: str | None = None) -> str:
    """The ``-c`` override that hands Codex the run's held 1M catalog.

    For Sol on its profile's catalog, byte-identical to what
    gpt56_pilot_wire_receipt._long_context_catalog returns for the same
    request. That helper is not imported: it pulls in the pilot's module
    graph and raises the pilot's own refusal. ``catalog`` names a
    RUN_CATALOGS entry instead (exp049_sol_ctl20, exp051_sol_ctl25); its sha256 is checked the
    same way, on every call.
    """
    path, sha = _held_catalog(profile, catalog)
    try:
        _read_held(path, sha)
    except Exception:
        raise SolLongContextRefused("sol_batch_catalog_unverified") from None
    return "model_catalog_json=" + _toml_literal(str(path))


def sol_overrides(base: Sequence[str], *, profile: ModelProfile = SOL_PROFILE,
                  catalog: str | None = None) -> tuple[str, ...]:
    """Append the held catalog to an override tuple that asks for Max and the profile's window.

    The one builder production and the loopback end-to-end check share. The
    requested pair must be the tuple's last two items and appear once each, so
    nothing after it can restate the effort or the window, and a catalog that
    is already present cannot be shadowed by this one.
    """
    items = tuple(base)
    requested = requested_model_config_overrides(
        reasoning_effort=REASONING_EFFORT, model_context_window=profile.requested_window,
    )
    if (
        any(not isinstance(item, str) for item in items)
        or items[-2:] != requested
        or sum(item.startswith("model_context_window=") for item in items) != 1
        or sum(item.startswith("model_reasoning_effort=") for item in items) != 1
        or any(item.startswith("model_catalog_json=") for item in items)
    ):
        raise SolLongContextRefused("sol_batch_override_drift")
    return (*items, held_catalog_override(profile, catalog=catalog))


@dataclass(frozen=True)
class SolLongContextProviderSettings(CodexProviderSettings):
    """The run's own provider settings plus the held catalog; no new fields.

    A subclass rather than a copy, so the provider table, query parameters and
    requested pair come from the same code every other Codex run uses, and the
    result still passes core/executor.py's isinstance check.
    """

    #: A RUN_CATALOGS key, or None: the profile's held catalog. A class
    #: attribute, not a field; :class:`SolSingleSlugProviderSettings` sets it.
    held_catalog: ClassVar[str | None] = None

    def __post_init__(self) -> None:
        super().__post_init__()
        profile = PROFILES.get(self.model) if isinstance(self.model, str) else None
        if (
            profile is None
            or not profile.runnable
            or not profile.catalog_sha256
            or self.reasoning_effort != REASONING_EFFORT
            or self.model_context_window != profile.requested_window
            or self.request_max_retries != 0
            or self.stream_max_retries != 0
        ):
            raise SolLongContextRefused("sol_batch_request_drift")

    def config_overrides(self) -> tuple[str, ...]:
        return sol_overrides(super().config_overrides(), profile=PROFILES[self.model], catalog=self.held_catalog)

    @classmethod
    def from_settings(cls, settings: CodexProviderSettings, *,
                      catalog: str | None = None) -> SolLongContextProviderSettings:
        """The run's settings with its held catalog: the profile's, or the RUN_CATALOGS entry ``catalog`` names."""
        if type(settings) is not CodexProviderSettings:
            raise SolBatchControlsRefused("sol_batch_provider_type")
        if catalog is None:
            target: type[SolLongContextProviderSettings] = cls
        elif catalog == CATALOG_SOL_SINGLE_SLUG:
            target = SolSingleSlugProviderSettings
        else:
            raise SolBatchControlsRefused("sol_batch_catalog_unverified")
        return target(**{
            field.name: getattr(settings, field.name)
            for field in dataclasses.fields(CodexProviderSettings)
        })


@dataclass(frozen=True)
class SolSingleSlugProviderSettings(SolLongContextProviderSettings):
    """A Sol run on the held single-slug catalog (exp049_sol_ctl20, exp051_sol_ctl25); the same fields as its parent."""

    held_catalog: ClassVar[str | None] = CATALOG_SOL_SINGLE_SLUG

    def __post_init__(self) -> None:
        super().__post_init__()
        if RUN_CATALOGS.get(self.held_catalog) != self.model:
            raise SolLongContextRefused("sol_batch_request_drift")


# -- pricing ----------------------------------------------------------------


@dataclass(frozen=True)
class SolRates:
    """USD per 1,000,000 tokens on one meter, as its held source states them.

    The list_long_context basis books at :data:`SOL_METER` of the pinned
    table; the tenant basis carries its observed and booked rates in this
    shape too (:class:`SolTenantPricing`). Which one applies is the run's
    booking basis.
    """

    input: Decimal
    cached_input: Decimal
    cache_write: Decimal
    output: Decimal
    retrieved: str


_RATE_KINDS = ("input", "cached_input", "cache_write", "output")


def load_sol_list_rates(path: Path | str = PRICE_TABLE_PATH, *, meter: str = SOL_METER) -> SolRates:
    """Read a published Sol list meter from the #795-pinned price table.

    A list price, not a verified tariff. Any read or parse failure refuses,
    because a gate without rates cannot book anything.
    """
    try:
        raw = _read_held(Path(path), PRICE_TABLE_SHA256)
        meters = json.loads(raw)["azure_published_meters"]
        rates = meters[SOL_MODEL][meter]
        return SolRates(
            *(Decimal(rates[key]) for key in _RATE_KINDS),
            str(meters.get("retrieved", "")),
        )
    except Exception:
        raise SolBatchControlsRefused("sol_batch_price_table_unverified") from None


@dataclass(frozen=True)
class SolTenantPricing:
    """A tiered basis (tenant_observed_20261126 or one of :data:`LIST_BASIS_METERS`), as its held record states it.

    ``booked`` (``observed`` x ``margin``) applies on the short tier: a
    request whose input is at most ``short_through_input_tokens``. Above that,
    or when the request's size is unknown, ``fallback`` applies exactly as
    the list_long_context basis applies its rates: on the tenant basis the
    list_long_context rates themselves, on an Astra basis the long-tier list
    rates x margin. ``observed`` is what the tenant was billed, or the model's
    short-tier list rates.
    """

    basis: str
    observed: SolRates
    booked: SolRates
    margin: Decimal
    short_through_input_tokens: int
    fallback: SolRates
    source_relative: str
    source_sha256: str
    retrieved: str


def _positive_rate(value: Any) -> Decimal:
    if not isinstance(value, str):
        raise ValueError("a rate is not a string")
    rate = Decimal(value)
    if not rate.is_finite() or rate <= 0:
        raise ValueError("a rate is not a finite amount above 0")
    return rate


def load_sol_tenant_pricing(path: Path | str = TENANT_RATES_PATH) -> SolTenantPricing:
    """Read the held tenant-rates record and hold it to what Azure billed.

    Refuses with ``sol_batch_tenant_rates_unverified`` unless the file is the
    pinned single-link regular file and its figures agree with themselves:
    booked = observed x margin per kind, each observed rate the billed cost
    over its quantity at cents, the stated uncached quantity the sum of the
    input and cache-write quantities (arithmetic only: whether Azure bills
    uncached input once is shown by the billed windows' ledger replays, not
    by the record), one ShortCo Standard Global meter per kind and
    no long-context or Data Zone meter billed, a bound inside the held
    catalog's window, the list_long_context fallback pinned to the #795
    table, and no rate above the table's short-context list meter. A failure
    to read the table itself keeps ``sol_batch_price_table_unverified``.
    """
    fallback = load_sol_list_rates()
    short_list = load_sol_list_rates(meter=SOL_SHORT_METER)
    try:
        record = json.loads(_read_held(Path(path), TENANT_RATES_SHA256))
        if (record["schema"] != TENANT_RATES_SCHEMA or record["basis"] != BASIS_TENANT_20261126
                or record["model"] != SOL_MODEL):
            raise ValueError("another record")
        observation = record["observation"]
        retrieved = observation["queried_at_utc"]
        if not isinstance(retrieved, str) or not retrieved:
            raise ValueError("no observation time")
        observed = {kind: _positive_rate(record["observed_usd_per_million"][kind]) for kind in _RATE_KINDS}
        booked = {kind: _positive_rate(record["booked_usd_per_million"][kind]) for kind in _RATE_KINDS}
        margin = _positive_rate(record["safety_margin"])
        if margin < 1 or any(booked[kind] != observed[kind] * margin for kind in _RATE_KINDS):
            raise ValueError("booked is not observed x margin")
        meters = observation["meters"]
        if not isinstance(meters, list) or len(meters) != len(_RATE_KINDS):
            raise ValueError("not one meter per kind")
        by_kind: dict[str, tuple[Decimal, Decimal]] = {}
        for meter in meters:
            kind, name = meter["rate_kind"], meter["meter_name"]
            if (kind not in _RATE_KINDS or kind in by_kind or not isinstance(name, str)
                    or "ShortCo" not in name or "Std Gl" not in name):
                raise ValueError("a meter that is not one ShortCo Standard Global meter per kind")
            by_kind[kind] = (_positive_rate(meter["quantity_million_tokens"]), _positive_rate(meter["cost_usd"]))
        for kind, (quantity, cost) in by_kind.items():
            if (cost / quantity).quantize(Decimal("0.01")) != observed[kind]:
                raise ValueError("an observed rate is not its billed cost over its quantity")
        if sum((cost for _, cost in by_kind.values()), Decimal(0)) != _positive_rate(observation["period_cost_usd"]):
            raise ValueError("the meters do not add to the period cost")
        # A consistency check on the record's own arithmetic, not evidence
        # that Azure bills uncached input once: the record's figure is the sum
        # of these two quantities. The "once" rule rests on the billed
        # windows' ledger replays (test_the_tenant_basis_reconciles_with_billing).
        if (by_kind["input"][0] + by_kind["cache_write"][0]
                != _positive_rate(observation["uncached_input_million_tokens"])):
            raise ValueError("uncached_input_million_tokens is not the input plus cache-write quantities")
        if observation["long_context_meters_billed"] != [] or observation["data_zone_meters_billed"] != []:
            raise ValueError("a long-context or Data Zone meter was billed")
        bound = record["short_tier_through_request_input_tokens"]
        if type(bound) is not int or not 0 < bound < CATALOG_SOL_MAX_CONTEXT_WINDOW:
            raise ValueError("the short-tier bound is not inside the catalog window")
        named = record["fallback"]
        if (named["basis"] != BASIS_LIST_LONG or named["meter"] != SOL_METER
                or named["price_table_sha256"] != PRICE_TABLE_SHA256):
            raise ValueError("the fallback is not the list_long_context basis")
        ceiling = {kind: getattr(short_list, kind) for kind in _RATE_KINDS}
        if any(observed[kind] > ceiling[kind] or booked[kind] > ceiling[kind] for kind in _RATE_KINDS):
            raise ValueError("a tenant rate is above the short-context list meter")
    except Exception:
        raise SolBatchControlsRefused("sol_batch_tenant_rates_unverified") from None
    return SolTenantPricing(
        basis=BASIS_TENANT_20261126,
        observed=SolRates(*(observed[kind] for kind in _RATE_KINDS), retrieved),
        booked=SolRates(*(booked[kind] for kind in _RATE_KINDS), retrieved),
        margin=margin,
        short_through_input_tokens=bound,
        fallback=fallback,
        source_relative=TENANT_RATES_RELATIVE,
        source_sha256=TENANT_RATES_SHA256,
        retrieved=retrieved,
    )


def load_astra_list_pricing(path: Path | str | None = None) -> SolTenantPricing:
    """Read the held Astra list-rates record as a tiered basis.

    Refuses with ``sol_batch_astra_rates_unverified`` unless the file is the
    pinned single-link regular file and its figures agree with themselves:
    Global Standard USD per 1M in eastus, the exact ShortCo and LongCo meter
    of each kind, booked = list x margin (at least 1) per kind and tier, no
    long rate below its short one, a short-tier bound inside Astra's catalog
    window, and the uncached-input rules the tiered booking applies. The
    short tier books ``booked`` (``observed`` holds the short list rates);
    above the bound, or at an unknown size, the long booked rates apply as
    ``fallback``, with input plus cache write.
    """
    return _load_list_pricing(
        ASTRA_RATES_PATH if path is None else path, sha256=ASTRA_RATES_SHA256, relative=ASTRA_RATES_RELATIVE,
        basis=BASIS_ASTRA_LIST_20261216, profile=ASTRA_PROFILE, refusal="sol_batch_astra_rates_unverified")


def load_astra62_list_pricing(path: Path | str | None = None) -> SolTenantPricing:
    """Read the held gpt-6.2-astra list-rates record, under :func:`load_astra_list_pricing`'s checks.

    Refuses with ``sol_batch_astra62_rates_unverified``.
    """
    return _load_list_pricing(
        ASTRA62_RATES_PATH if path is None else path, sha256=ASTRA62_RATES_SHA256, relative=ASTRA62_RATES_RELATIVE,
        basis=BASIS_ASTRA62_LIST_20261222, profile=ASTRA62_PROFILE, refusal="sol_batch_astra62_rates_unverified")


def _load_list_pricing(path: Path | str, *, sha256: str, relative: str, basis: str, profile: ModelProfile,
                       refusal: str) -> SolTenantPricing:
    """The one reader of a published-list record; each caller names its own record, model and refusal code."""
    try:
        record = json.loads(_read_held(Path(path), sha256))
        if (record["schema"] != ASTRA_RATES_SCHEMA or record["basis"] != basis
                or record["model"] != profile.slug):
            raise ValueError("another record")
        source = record["source"]
        if (source["region"] != "eastus" or source["currency"] != "USD" or source["unit_of_measure"] != "1M"
                or source["product_name"] != "Azure OpenAI GPT6" or source["sku"] != "Global Standard"):
            raise ValueError("another price list")
        retrieved = source["retrieved_utc"]
        if not isinstance(retrieved, str) or not retrieved:
            raise ValueError("no retrieval date")
        margin = _positive_rate(record["safety_margin"])
        if margin < 1:
            raise ValueError("a margin below 1")
        tiers: dict[str, tuple[dict[str, Decimal], dict[str, Decimal]]] = {}
        for tier, meters in zip(("short", "long"), LIST_BASIS_METERS[basis]):
            block = record[tier]
            if block["meters"] != dict(meters):
                raise ValueError("another meter")
            listed = {kind: _positive_rate(block["list_usd_per_million"][kind]) for kind in _RATE_KINDS}
            booked = {kind: _positive_rate(block["booked_usd_per_million"][kind]) for kind in _RATE_KINDS}
            if any(booked[kind] != listed[kind] * margin for kind in _RATE_KINDS):
                raise ValueError("booked is not list x margin")
            tiers[tier] = (listed, booked)
        if any(tiers["long"][0][kind] < tiers["short"][0][kind] for kind in _RATE_KINDS):
            raise ValueError("a long rate below its short one")
        bound = record["short_tier_through_request_input_tokens"]
        if type(bound) is not int or not 0 < bound < profile.catalog_max_window:
            raise ValueError("the short-tier bound is not inside the catalog window")
        if record["uncached_input_rule"] != dict(ASTRA_UNCACHED_INPUT_RULE):
            raise ValueError("another uncached-input rule")
    except Exception:
        raise SolBatchControlsRefused(refusal) from None
    (short_list, short_booked), (_, long_booked) = tiers["short"], tiers["long"]
    return SolTenantPricing(
        basis=basis,
        observed=SolRates(*(short_list[kind] for kind in _RATE_KINDS), retrieved),
        booked=SolRates(*(short_booked[kind] for kind in _RATE_KINDS), retrieved),
        margin=margin,
        short_through_input_tokens=bound,
        fallback=SolRates(*(long_booked[kind] for kind in _RATE_KINDS), retrieved),
        source_relative=relative,
        source_sha256=sha256,
        retrieved=retrieved,
    )


def load_booking_rates(basis: Any) -> SolRates | SolTenantPricing:
    """The rates a run books with, from its booking basis; an unknown basis refuses."""
    if basis == BASIS_LIST_LONG and isinstance(basis, str):
        return load_sol_list_rates()
    if basis == BASIS_TENANT_20261126 and isinstance(basis, str):
        # Read at call time, so the record a run books from is the module's.
        return load_sol_tenant_pricing(TENANT_RATES_PATH)
    if basis == BASIS_ASTRA_LIST_20261216 and isinstance(basis, str):
        return load_astra_list_pricing()
    if basis == BASIS_ASTRA62_LIST_20261222 and isinstance(basis, str):
        return load_astra62_list_pricing()
    raise SolBatchControlsRefused("sol_batch_booking_basis_unknown")


def booking_source_sha256(basis: Any) -> str:
    """The sha256 of the held file a basis books from; an unknown basis refuses."""
    if basis == BASIS_LIST_LONG and isinstance(basis, str):
        return PRICE_TABLE_SHA256
    if basis == BASIS_TENANT_20261126 and isinstance(basis, str):
        return TENANT_RATES_SHA256
    if basis == BASIS_ASTRA_LIST_20261216 and isinstance(basis, str):
        return ASTRA_RATES_SHA256
    if basis == BASIS_ASTRA62_LIST_20261222 and isinstance(basis, str):
        return ASTRA62_RATES_SHA256
    raise SolBatchControlsRefused("sol_batch_booking_basis_unknown")


def _count(value: Any) -> int | None:
    """A reported token count, or ``None`` when it is not a non-negative int."""
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def list_price_usd(
    *,
    input_tokens: Any,
    cached_input_tokens: Any,
    output_tokens: Any,
    reasoning_tokens: Any = None,
    reported_cache_write_tokens: Any = None,
    rates: SolRates,
) -> Decimal | None:
    """One turn at list price, or ``None`` when its counts cannot be priced.

    The list_long_context basis, and the tenant basis's fallback; a run
    books through :func:`booked_price_usd`, which picks by the run's booking
    basis. Cache writes are booked as max(reported, input - cached): an upper
    bound on what one turn can write, since Codex's ledger keeps no
    cache-write count. Reasoning is billed inside output and is never added
    on top.
    """
    inputs = _count(input_tokens)
    outputs = _count(output_tokens)
    cached = 0 if cached_input_tokens is None else _count(cached_input_tokens)
    if inputs is None or outputs is None or cached is None or cached > inputs:
        return None
    if reasoning_tokens is not None:
        reasoning = _count(reasoning_tokens)
        if reasoning is None or reasoning > outputs:
            return None
    uncached = inputs - cached
    reported = _count(reported_cache_write_tokens)
    writes = max(uncached, reported if reported is not None else 0)
    amount = (
        uncached * rates.input
        + cached * rates.cached_input
        + outputs * rates.output
        + writes * rates.cache_write
    ) / TOKENS_PER_MILLION
    return amount.quantize(MONEY_PLACES, rounding=ROUND_CEILING)


def _short_price_usd(
    pricing: SolTenantPricing, *, input_tokens: Any, cached_input_tokens: Any, output_tokens: Any,
    reported_cache_write_tokens: Any,
) -> Decimal:
    """The short-tier booking of counts list_price_usd already found priceable.

    Uncached input is billed once, on the input or the cache-write meter, so
    max(reported, input - cached) tokens are charged once at the higher of
    the two booked rates.
    """
    inputs = _count(input_tokens)
    outputs = _count(output_tokens)
    cached = 0 if cached_input_tokens is None else _count(cached_input_tokens)
    assert inputs is not None and outputs is not None and cached is not None
    reported = _count(reported_cache_write_tokens)
    writes = max(inputs - cached, reported if reported is not None else 0)
    rates = pricing.booked
    amount = (
        writes * max(rates.input, rates.cache_write)
        + cached * rates.cached_input
        + outputs * rates.output
    ) / TOKENS_PER_MILLION
    return amount.quantize(MONEY_PLACES, rounding=ROUND_CEILING)


def _short_tier(pricing: SolTenantPricing, request_input_tokens: Any) -> bool:
    size = _count(request_input_tokens)
    return size is not None and size <= pricing.short_through_input_tokens


def booked_tier(rates: Any, request_input_tokens: Any) -> str:
    """``"list"`` on the list_long_context basis; on the tenant basis ``"short"`` or ``"fallback"``."""
    if not isinstance(rates, SolTenantPricing):
        return "list"
    return "short" if _short_tier(rates, request_input_tokens) else "fallback"


def booked_price_usd(
    *,
    input_tokens: Any,
    cached_input_tokens: Any,
    output_tokens: Any,
    reasoning_tokens: Any = None,
    reported_cache_write_tokens: Any = None,
    request_input_tokens: Any = None,
    rates: Any,
) -> Decimal | None:
    """One booking in the run's booking basis, or ``None`` when its counts cannot be priced.

    On the list_long_context basis (any rates that are not a
    :class:`SolTenantPricing`) it is :func:`list_price_usd`. On the tenant
    basis a request of at most the record's bound (``request_input_tokens``,
    the largest request input of the turn) books at the short tier; above
    it, or of unknown size, it books exactly the list_long_context amount.
    The validity rules are list_price_usd's on both.
    """
    if not isinstance(rates, SolTenantPricing):
        return list_price_usd(
            input_tokens=input_tokens, cached_input_tokens=cached_input_tokens,
            output_tokens=output_tokens, reasoning_tokens=reasoning_tokens,
            reported_cache_write_tokens=reported_cache_write_tokens, rates=rates,
        )
    listed = list_price_usd(
        input_tokens=input_tokens, cached_input_tokens=cached_input_tokens,
        output_tokens=output_tokens, reasoning_tokens=reasoning_tokens,
        reported_cache_write_tokens=reported_cache_write_tokens, rates=rates.fallback,
    )
    if listed is None or not _short_tier(rates, request_input_tokens):
        return listed
    return _short_price_usd(
        rates, input_tokens=input_tokens, cached_input_tokens=cached_input_tokens,
        output_tokens=output_tokens, reported_cache_write_tokens=reported_cache_write_tokens,
    )


def floor_price_usd(
    *, input_tokens: Any, cached_input_tokens: Any, output_tokens: Any, reasoning_tokens: Any = None,
    rates: Any,
) -> Decimal | None:
    """The lowest booking a ledger row can get in the run's basis: the published-ledger floor.

    On the list basis it is :func:`list_price_usd` with writes = input -
    cached; on the tenant basis the short tier at any size, with the same
    writes.
    """
    listed = list_price_usd(
        input_tokens=input_tokens, cached_input_tokens=cached_input_tokens,
        output_tokens=output_tokens, reasoning_tokens=reasoning_tokens,
        rates=rates.fallback if isinstance(rates, SolTenantPricing) else rates,
    )
    if listed is None or not isinstance(rates, SolTenantPricing):
        return listed
    return _short_price_usd(
        rates, input_tokens=input_tokens, cached_input_tokens=cached_input_tokens,
        output_tokens=output_tokens, reported_cache_write_tokens=None,
    )


def refused_request_usd(rates: Any) -> Decimal:
    """One refused first request in the run's basis.

    7.20 on the list basis; on a tiered basis the short tier: 3.024 on
    tenant_observed_20261126, 7.56 on astra_list_20261216, 6.048 on
    astra62_list_20261222.
    """
    if not isinstance(rates, SolTenantPricing):
        return REFUSED_REQUEST_USD
    amount = booked_price_usd(
        input_tokens=REFUSED_REQUEST_INPUT_TOKENS, cached_input_tokens=0,
        output_tokens=IN_FLIGHT_OUTPUT_TOKENS, request_input_tokens=REFUSED_REQUEST_INPUT_TOKENS,
        rates=rates,
    )
    assert amount is not None
    return amount


def reservation_usd_per_million(rates: Any, allowance_input_tokens: Any) -> tuple[Decimal, Decimal]:
    """``(per input token, per output token)`` USD per 1M a grading reservation is sized at.

    Every allowance input token is reserved as uncached: input plus cache
    write on the list basis (and above the tenant bound), the higher of the
    two booked rates on the tenant short tier.
    """
    if not isinstance(rates, SolTenantPricing):
        return rates.input + rates.cache_write, rates.output
    if _short_tier(rates, allowance_input_tokens):
        return max(rates.booked.input, rates.booked.cache_write), rates.booked.output
    return rates.fallback.input + rates.fallback.cache_write, rates.fallback.output


def fmt(amount: Decimal | int | float | str) -> str:
    """USD at the ledger's eight places, rounded up, as JSON-safe text."""
    # A float would carry its binary error into a ceiling rounding.
    value = Decimal(str(amount)) if isinstance(amount, float) else Decimal(amount)
    return format(value.quantize(MONEY_PLACES, rounding=ROUND_CEILING), "f")


def in_flight_bound_usd(last: Any, *, rates: SolRates | SolTenantPricing,
                        window: int = CATALOG_SOL_MAX_CONTEXT_WINDOW) -> Decimal:
    """The most the one request an unfinished turn may still have had in flight can cost.

    Codex reports usage only when a request completes, so a turn settled after
    a timeout, a content stop or a transport failure leaves out the request it
    was waiting on (codex_runner._settle_what_was_measured: "at least this
    much"). That request re-sends the last completed request's input and
    output plus whatever tool output Codex appended in between, and its cache
    may have gone cold. It is priced as that input grown by that output and by
    :data:`IN_FLIGHT_TOOL_OUTPUT_TOKENS`, capped at ``window``, the held
    catalog's window for the run's model (the profile's catalog_max_window;
    :data:`CATALOG_SOL_MAX_CONTEXT_WINDOW` for Sol), all of it uncached, plus
    :data:`IN_FLIGHT_OUTPUT_TOKENS` of output. Without a readable last request
    it is that whole window uncached plus the same output, 29.385 for Sol at
    the list meter, which is also the most it can ever be. It is priced in
    the run's booking basis, with that grown input as the request's size: on
    a tiered basis a grown input of at most the record's bound books at the
    short tier, a larger one at the basis's fallback. A window that is not a
    positive int refuses with ``sol_batch_in_flight_window_invalid``.
    """
    if type(window) is not int or window <= 0:
        raise SolBatchControlsRefused("sol_batch_in_flight_window_invalid")
    grown = window
    try:
        breakdown = read_breakdown(last) if last is not None else None
    except Exception:  # noqa: BLE001 - an unreadable count takes the window bound
        breakdown = None
    if breakdown is not None:
        inputs = _count(breakdown.input_tokens)
        outputs = _count(breakdown.output_tokens)
        cached = 0 if breakdown.cached_input_tokens is None else _count(breakdown.cached_input_tokens)
        # Counts that cannot describe a request take the window bound.
        if inputs and outputs is not None and cached is not None and cached <= inputs:
            grown = min(window, inputs + outputs + IN_FLIGHT_TOOL_OUTPUT_TOKENS)
    amount = booked_price_usd(input_tokens=grown, cached_input_tokens=0,
                              output_tokens=IN_FLIGHT_OUTPUT_TOKENS, request_input_tokens=grown,
                              rates=rates)
    assert amount is not None
    return amount


def book_row(
    row: Mapping[str, Any], *, rates: SolRates | SolTenantPricing, reserve: Decimal,
    evidence: Mapping[str, Any] | None = None,
) -> tuple[Decimal, str]:
    """What one Codex ledger row costs the gate in the run's booking basis, and on what basis.

    ``evidence`` is what the attempt itself reported: its error category,
    items seen, the thread's cache-write count, the turn's largest request
    input (the tenant basis tiers on it) and, for a turn that settled
    without finishing, the bound on the request it left in flight. Usage that
    was never reported books the whole attempt reserve, except a rate refusal
    before any item completed, which books one refused first request. Booking
    a 429 at the full reserve would let two zero-cost refusals close the gate.

    ``evidence["sub_agent_usd"]``, set only on the tenant basis, is the bound
    booked for sub-agent threads the turn spawned: their requests reach no
    ledger row and no stream this process reads. It is added to whatever the
    row books, and the row's basis gains ``_with_sub_agents``, so the usage
    counts as incomplete.
    """
    amount, basis = _book_row_measured(row, rates=rates, reserve=reserve, evidence=evidence)
    sub_agents = (evidence or {}).get("sub_agent_usd")
    if sub_agents is not None and basis != "abandoned":
        return amount + Decimal(sub_agents), f"{basis}_with_sub_agents"
    return amount, basis


def _book_row_measured(
    row: Mapping[str, Any], *, rates: SolRates | SolTenantPricing, reserve: Decimal,
    evidence: Mapping[str, Any] | None = None,
) -> tuple[Decimal, str]:
    """:func:`book_row` without the sub-agent bound."""
    if row.get("stage") == STAGE_PREPROCESSING:
        # Another model's call (gpt-audio-1.5, the one preprocessor a run may
        # name), which no Sol or Astra basis prices. Only a run whose
        # preprocessors install() allowed has such rows.
        return preprocessing_row_usd(row)
    facts = evidence or {}
    state = row.get("state")
    if state == STATE_ABANDONED:
        # The turn never started (codex_runner.py:1914).
        return Decimal(0), "abandoned"
    if state == STATE_SETTLED:
        amount = booked_price_usd(
            input_tokens=row.get("input_tokens"),
            cached_input_tokens=row.get("cached_input_tokens"),
            output_tokens=row.get("output_tokens"),
            reasoning_tokens=row.get("reasoning_tokens"),
            reported_cache_write_tokens=facts.get("cache_write_input_tokens"),
            request_input_tokens=facts.get("tier_request_input_tokens"),
            rates=rates,
        )
        if amount is None:
            # A turn can settle with no counts (usage_absent).
            return reserve, "settled_without_usage"
        in_flight = facts.get("in_flight_usd")
        if in_flight is not None:
            # What the stream reported, plus the request it never reported.
            return amount + Decimal(in_flight), "settled_partial"
        return amount, "settled"
    if state == STATE_REFUSED:
        return refused_request_usd(rates), "refused_request"
    # Reserved: the stream reported no usage (codex_runner.py:1978).
    items_seen = facts.get("items_seen")
    if (facts.get("error_category") == "rate_limited"
            and type(items_seen) is int and items_seen == 0):
        return refused_request_usd(rates), "rate_limited_first_request"
    return reserve, "usage_unreported"


# -- spend carried across relay legs and to grading -------------------------


def task_budget_metrics(amount: Decimal, complete: bool) -> dict[str, Any]:
    """The task's booked USD in the shape step 2 publishes as budget_metrics.

    Only USD is carried: step 2's bounded copy drops token counts above
    1,000,000, and this field is what crosses relay checkpoints and reaches
    self_report.json.
    """
    return {"conservative_cost_usd": fmt(amount), "usage_complete": bool(complete)}


def _usd(value: Any) -> Decimal:
    if isinstance(value, bool) or not isinstance(value, (int, float, str, Decimal)):
        raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted")
    try:
        amount = Decimal(str(value))
    except (ArithmeticError, ValueError):
        raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted") from None
    if not amount.is_finite() or not Decimal(0) <= amount < Decimal(1_000_000):
        raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted")
    return amount


def _made_no_codex_call(row: Mapping[str, Any], observability: Mapping[str, Any]) -> bool:
    """Whether step 2 recorded that no Codex attempt was ever reserved for the row's task.

    Step 2 stamps every row with the task's ``problem_solving_cost`` receipt,
    read from the per-turn ledger each attempt reserves in, so ``model_calls``
    0 means no attempt reached Codex (reference_input_integrity_failed is the
    known case). Preprocessing calls count there too, so in a run with
    preprocessors a task whose audio calls went out but whose attempt never
    reached Codex reads as having made a call: its missing booking is refused
    until lost_booking_usd names it, the safe side. A missing
    ``runner_evidence`` cannot say this: step 2 drops
    it, and the booking with it, when anything after the runner raises. Nor
    can the error text: the checkpoint keeps only a public projection of it,
    and self_report.json drops it.
    """
    if "runner_evidence" in observability:
        return False
    receipt = row.get("problem_solving_cost")
    calls = receipt.get("model_calls") if isinstance(receipt, dict) else None
    return type(calls) is int and calls == 0


def booked_from_rows(
    rows: Iterable[Any], lost_bookings: Mapping[str, Any] | None = None,
) -> tuple[Decimal, list[str]]:
    """Sum the USD earlier legs booked onto their task rows.

    A row without a booking counts as zero only when its solving receipt
    shows no Codex call at all. Any other such row takes its amount from
    ``lost_bookings`` (by task id), or refuses, because counting it as zero
    would under-seed the gate. Pending rows are watchdog placeholders for
    tasks that have not run.
    """
    total = Decimal(0)
    tasks: list[str] = []
    for row in rows:
        if not isinstance(row, dict) or row.get("status") == "pending":
            continue
        observability = row.get("observability") or {}
        if not isinstance(observability, dict):
            raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted")
        metrics = observability.get("budget_metrics")
        if isinstance(metrics, dict) and "conservative_cost_usd" in metrics:
            total += _usd(metrics["conservative_cost_usd"])
            tasks.append(str(row.get("task_id")))
        elif not _made_no_codex_call(row, observability):
            task_id = row.get("task_id")
            lost = (lost_bookings or {}).get(task_id) if isinstance(task_id, str) else None
            if lost is None:
                raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted")
            total += _usd(lost)
            tasks.append(task_id)
    return total, tasks


def lost_bookings_for(run: SolRun, revision: Any) -> dict[str, Decimal]:
    """The run's lost_booking_usd entries for one published inference revision, by task id."""
    found: dict[str, Decimal] = {}
    for key, amount in run.lost_booking_usd.items():
        if not (isinstance(key, tuple) and len(key) == 2 and all(isinstance(part, str) for part in key)):
            raise SolBatchControlsRefused("sol_batch_prior_spend_unaccounted")
        if isinstance(revision, str) and key[0] == revision:
            found[key[1]] = amount
    return found


def solve_spend_usd(rows: Iterable[Any], revision: str | None, run: SolRun) -> Decimal:
    """The lineage's solve spend from its published task rows; the grade side seeds from this.

    ``revision`` is the published inference commit being graded; it selects
    the run's lost_booking_usd entries recorded for that result.
    """
    return run.prior_lineage_spend_usd + booked_from_rows(rows, lost_bookings_for(run, revision))[0]


# -- the gate ---------------------------------------------------------------


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _say(line: str, *, inline: bool = False) -> None:
    """Print one ``[sol-batch]`` line; a log that cannot be written stops nothing.

    ``inline`` lines land mid-way through step 2's progress line for a task,
    formatted the way its own retry notices are (run_with_infra_retries).
    """
    try:
        if inline:
            print(f"\n      {line}", end=" ", flush=True)
        else:
            print(f"   {line}", flush=True)
    except Exception:  # noqa: BLE001
        pass


def _sum_counts(values: Iterable[Any]) -> int | None:
    counts = [value for value in (_count(item) for item in values) if value is not None]
    return sum(counts) if counts else None


def _app_server_facts(usage: Any) -> dict[str, Any]:
    """The window Codex's app-server applied and the last request's size.

    The window is the client's setting, not proof of what Foundry serves; it
    is what shows whether the held catalog lifted the 258,400 clamp.
    """
    window = getattr(usage, "model_context_window", None) if usage is not None else None
    last = getattr(getattr(usage, "last", None), "input_tokens", None) if usage is not None else None
    window = _count(window)
    return {
        "usage_observed": usage is not None,
        "model_context_window": window if window else None,
        "last_request_input_tokens": _count(last),
    }


class _RequestSizes:
    """The input size of each request a turn reported, read off its event stream.

    Codex 0.147.0 sends a ``thread/tokenUsage/updated`` notification after a
    completed request: ``last.input_tokens`` is that request's input and
    ``total.input_tokens`` the thread's running total. When a request fails,
    is cut off or reports no usage, it sends the previous notification again
    (the same ``last`` and an unchanged ``total``); that repeat is not a
    request and is skipped. A total that grew by more than ``last`` means
    requests the observer never saw; the excess is kept as
    ``unobserved_input_tokens`` and bounds each of them. The tenant basis
    tiers a turn on its largest request; anything that makes the sizes
    untrustworthy (an unreadable size or total, a total that fell or grew by
    less than ``last``, a size that shrank) is recorded so the turn falls
    back to list_long_context.

    Sub-agent threads (Codex's ``collaboration`` tools) send their usage to
    their own turn, never to this stream, and their requests reach no ledger
    row. The parent stream does carry the ``subAgentActivity`` items and
    the ``collabAgentToolCall`` items that spawn or message an agent, so
    they are counted (``sub_agent_items``; a wait or close call starts no
    request and is not): a turn with any of them cannot be sized, and the
    tenant basis books a bound for the threads it spawned.
    """

    def __init__(self) -> None:
        self.updates = 0
        self.repeats = 0
        self.peak: int | None = None
        self.observed_sum = 0
        self.unobserved = 0
        self.previous: int | None = None
        self.previous_total: int | None = None
        self.shrank = False
        self.unreadable = False
        self._sub_agent_items: set[str] = set()
        self._sub_agent_threads: set[str] = set()
        #: model/rerouted notifications by (from, to, reason); record only.
        self._reroutes: Counter[tuple[str, str, str | None]] = Counter()
        self._reroutes_unreadable = 0
        #: Kinds of items and places its commands named; record only.
        from solver_command_record import ItemCounts

        self.items = ItemCounts()

    @property
    def sub_agent_items(self) -> int:
        return len(self._sub_agent_items)

    @property
    def sub_agent_threads(self) -> int:
        """Sub-agent threads seen; at least 1 once any sub-agent item was seen."""
        if not self._sub_agent_items:
            return 0
        return max(1, len(self._sub_agent_threads))

    def observe(self, event: Any) -> None:
        method = getattr(event, "method", None)
        if method == _NOTIFY_MODEL_REROUTED:
            self._observe_reroute(getattr(event, "payload", None))
            return
        if method in _NOTIFY_ITEM_EVENTS:
            self._observe_item(getattr(getattr(event, "payload", None), "item", None))
            return
        if method != _NOTIFY_TOKEN_USAGE:
            return
        usage = getattr(getattr(event, "payload", None), "token_usage", None)
        if usage is None:
            return
        self.updates += 1
        size = _count(getattr(getattr(usage, "last", None), "input_tokens", None))
        total = _count(getattr(getattr(usage, "total", None), "input_tokens", None))
        if size is None or total is None:
            self.unreadable = True
            return
        if total == self.previous_total and size == self.previous:
            # Codex re-sent the previous update; no request completed.
            self.repeats += 1
            return
        grown = total - (self.previous_total or 0)
        if grown < size:
            # A total that fell, or grew by less than one request's input.
            self.unreadable = True
            return
        self.unobserved += grown - size
        self.previous_total = total
        if self.previous is not None and size < self.previous:
            self.shrank = True
        else:
            self.peak = size if self.peak is None else max(self.peak, size)
            self.observed_sum += size
        self.previous = size

    def _observe_item(self, item: Any) -> None:
        if item is None:
            return
        root = getattr(item, "root", item)
        kind = getattr(root, "type", None)
        if kind not in _SUB_AGENT_ITEM_TYPES:
            return
        tool = getattr(root, "tool", None)
        if kind == "collabAgentToolCall" and getattr(tool, "value", tool) in _COLLAB_TOOLS_WITHOUT_REQUESTS:
            # Waiting on or closing an agent sends nothing; any agent it names
            # was spawned, and counted, in this turn.
            return
        self._sub_agent_items.add(str(getattr(root, "id", None) or f"unnamed-{len(self._sub_agent_items)}"))
        thread = getattr(root, "agent_thread_id", None)
        if isinstance(thread, str) and thread:
            self._sub_agent_threads.add(thread)
        for receiver in getattr(root, "receiver_thread_ids", None) or ():
            if isinstance(receiver, str) and receiver:
                self._sub_agent_threads.add(receiver)

    def _observe_reroute(self, payload: Any) -> None:
        """Count one model/rerouted notification. Never raises, and touches no size field.

        A raise here would reach _SizedStream's handler, which marks the
        sizes unreadable and so moves the turn to its fallback tier; a
        reroute is not a size, so whatever it carries is only counted.
        """
        try:
            source = _reroute_text(payload, "from_model", "fromModel")
            target = _reroute_text(payload, "to_model", "toModel")
            if source is None or target is None:
                self._reroutes_unreadable += 1
                return
            self._reroutes[(source, target, _reroute_text(payload, "reason", "reason"))] += 1
        except Exception:  # noqa: BLE001 - record only
            try:
                self._reroutes_unreadable += 1
            except Exception:  # noqa: BLE001
                pass

    def reroute_record(self, requested_slug: Any) -> dict[str, Any] | None:
        """The attempt's model/rerouted notifications, or None when it saw none.

        ``dated_form_of_requested`` marks a pair whose fromModel is the
        requested slug and whose toModel is that slug plus a -YYYY-MM-DD date:
        the openai-model header naming the dated form of the model asked for.
        """
        seen = sum(self._reroutes.values())
        if not seen and not self._reroutes_unreadable:
            return None
        requested = requested_slug if isinstance(requested_slug, str) else None
        dated = re.compile(re.escape(requested) + r"-\d{4}-\d{2}-\d{2}") if requested else None
        pairs = sorted(self._reroutes.items(), key=lambda entry: (entry[0][0], entry[0][1], entry[0][2] or ""))
        return {
            "count": seen,
            "unreadable": self._reroutes_unreadable,
            "pairs": [{"from_model": source, "to_model": target, "reason": reason, "count": count,
                       "dated_form_of_requested": bool(dated is not None and source == requested
                                                       and dated.fullmatch(target))}
                      for (source, target, reason), count in pairs[:_REROUTE_PAIRS_LIMIT]],
            "other_pairs": max(0, len(pairs) - _REROUTE_PAIRS_LIMIT),
        }

    def as_record(self) -> dict[str, Any]:
        return {"updates": self.updates, "repeats": self.repeats, "peak": self.peak,
                "observed_sum": self.observed_sum, "unobserved_input_tokens": self.unobserved,
                "shrank": self.shrank, "unreadable": self.unreadable,
                "sub_agent_items": self.sub_agent_items, "sub_agent_threads": self.sub_agent_threads}


def _reroute_text(payload: Any, snake: str, camel: str) -> str | None:
    """One string field of a model/rerouted payload (an SDK model or a dict), cut to 80 characters."""
    if payload is None:
        return None
    root = getattr(payload, "root", payload)
    if isinstance(root, Mapping):
        value = root.get(snake, root.get(camel))
    else:
        value = getattr(root, snake, None)
        if value is None:
            value = getattr(root, camel, None)
    value = getattr(value, "root", value)
    value = getattr(value, "value", value)
    if not isinstance(value, str) or not value:
        return None
    return value[:_REROUTE_TEXT_LIMIT]


class _SizedStream:
    """A turn's event stream, unchanged, with every event shown to a :class:`_RequestSizes`."""

    def __init__(self, stream: Any, sizes: _RequestSizes) -> None:
        self._stream = stream
        self._sizes = sizes

    def __iter__(self) -> Any:
        for event in self._stream:
            try:
                self._sizes.observe(event)
            except Exception:  # noqa: BLE001 - observing never touches the stream
                self._sizes.unreadable = True
            try:
                self._sizes.items.observe(event)
            except Exception:  # noqa: BLE001 - a count is not a size, so nothing changes tier
                pass
            yield event

    def close(self) -> Any:
        return self._stream.close()

    def __getattr__(self, name: str) -> Any:
        return getattr(self._stream, name)


class _SizedTurn:
    """A turn handle whose ``stream()`` is observed; everything else is the handle's own."""

    def __init__(self, handle: Any, sizes: _RequestSizes) -> None:
        self._handle = handle
        self._sizes = sizes

    def stream(self) -> _SizedStream:
        return _SizedStream(self._handle.stream(), self._sizes)

    def __getattr__(self, name: str) -> Any:
        return getattr(self._handle, name)


def tier_request_input_tokens(sizes: _RequestSizes | None, row_input_tokens: Any) -> int | None:
    """The turn's largest request input, or ``None`` when it cannot be trusted.

    Requests the observer missed are bounded by what their notifications'
    totals grew by beyond ``last`` (``unobserved``), and by the row's input
    less everything the totals account for, so the size is max(peak,
    unobserved, row input - observed sum - unobserved). A turn that spawned
    sub-agents has requests no total counts, so it has no size.
    """
    if (sizes is None or sizes.updates == 0 or sizes.unreadable or sizes.shrank or sizes.peak is None
            or sizes.sub_agent_items):
        return None
    total = _count(row_input_tokens)
    seen = sizes.observed_sum + sizes.unobserved
    if total is None or seen > total:
        return None
    return max(sizes.peak, sizes.unobserved, total - seen)



def sub_agent_bound_usd(sizes: _RequestSizes | None, *, rates: Any, reserve: Decimal) -> Decimal | None:
    """What a tiered basis books for the sub-agent threads a turn spawned, or ``None``.

    Their requests reach no ledger row and no stream this process reads, so
    each thread the parent stream named books the attempt reserve, the
    amount a turn with no reported usage books. The list_long_context basis
    keeps its booking unchanged, for good.
    """
    if sizes is None or not isinstance(rates, SolTenantPricing) or not sizes.sub_agent_items:
        return None
    return reserve * sizes.sub_agent_threads


class SolBatchSession:
    """The gate's state for one step-2 process, which is one relay leg.

    Spend is recomputed from the per-turn ledger at every admission rather
    than kept as a running total, so a booking this process failed to record
    is still counted the next time.
    """

    def __init__(
        self, *, run: SolRun, ledger: Any, rates: SolRates | SolTenantPricing, record_path: Path | str,
        seed_usd: Decimal, prior_legs_usd: Decimal, window_mismatch: bool,
        header: Mapping[str, Any], note_texts: Mapping[str, str] | None = None,
    ) -> None:
        self.run = run
        #: The run's model profile: its window caps the in-flight bound, and
        #: its requested window is the one the app-server must report.
        self.profile = PROFILES[run.model]
        self.ledger = ledger
        self.rates = rates
        self.record_path = Path(record_path)
        self.seed_usd = Decimal(seed_usd)
        self.prior_legs_usd = Decimal(prior_legs_usd)
        self.window_mismatch = bool(window_mismatch)
        self.header = header
        self.evidence: dict[str, dict] = {}
        self.attempts: list[dict] = []
        #: One row per preprocessing call the gate was asked about (only a run
        #: that allows preprocessors has any; the record carries the list then).
        self.preprocessing: list[dict] = []
        #: Per task: calls left in its current pass, and the pass's decision.
        self._passes: dict[str, tuple[int, str | None]] = {}
        #: Per task: attempts that reached the runner in this leg.
        self._attempt_numbers: dict[str, int] = {}
        #: One row per attempt of a run with preprocessors: the audio analyses
        #: that reached its prompt (:meth:`note_audio_heard`).
        self.audio_heard: list[dict] = []
        #: Each task's listening note (:func:`held_listening_notes`).
        self.note_texts = dict(note_texts or {})
        self.summary: dict | None = None

    @staticmethod
    def _key(task_id: str | None) -> str:
        # The name codex_runner._reserve_call files a turn under.
        return task_id or "unknown-task"

    def _rows(self, task_id: str | None = None) -> list[dict]:
        tasks = [self._key(task_id)] if task_id is not None else self.ledger.task_ids()
        run_id = self.ledger.run_id
        return [
            row for task in tasks for row in self.ledger.calls_for(task)
            if row.get("run_id") == run_id
        ]

    def _booked(self, rows: Iterable[Mapping[str, Any]]) -> tuple[Decimal, bool]:
        total = Decimal(0)
        complete = True
        for row in rows:
            amount, basis = book_row(row, rates=self.rates, reserve=self.run.attempt_reserve_usd,
                                     evidence=self.evidence.get(row["call_id"]))
            total += amount
            complete = complete and basis in _COMPLETE_BASES
        return total, complete

    def _task_attempt(self, key: str) -> int:
        return 1 + sum(1 for row in self.attempts if row.get("task_id") == key)

    def spend_usd(self) -> Decimal:
        """Earlier legs and lineages plus every row this leg's ledger holds for the run."""
        return self.seed_usd + self._booked(self._rows())[0]

    def admit(self, task_id: str | None) -> tuple[str | None, dict[str, str]]:
        """Whether the next attempt may start: ``(None, decision)`` or ``(code, decision)``."""
        try:
            spend = self.spend_usd()
        except Exception:  # noqa: BLE001 - an unreadable ledger refuses rather than guesses
            return GATE_UNVERIFIED, {}
        run = self.run
        decision = {
            "spend_before_usd": fmt(spend),
            "reserve_usd": fmt(run.attempt_reserve_usd),
            "solve_budget_usd": fmt(run.solve_budget_usd),
        }
        if self.window_mismatch:
            return WINDOW_MISMATCH, decision
        if spend + run.attempt_reserve_usd > run.solve_budget_usd:
            return USD_CEILING_REACHED, decision
        return None, decision

    def admit_preprocessing(self, task_id: str | None, call_id: str | None = None) -> str | None:
        """Whether one preprocessing call may go out: ``None`` or a refusal code.

        Step 2 runs a task's preprocessors before the attempt reaches
        :meth:`admit`, and again on every infra retry, whether or not the gate
        will then start the attempt. So the calls are admitted here, from the
        ledger's ``reserve``, a task's pass at a time: the pass's first call
        goes out only while booked spend plus ``preprocessing_calls[task]``
        call bounds (:data:`PREPROCESSING_CALL_BOUND_USD`) is within the
        admission line, and the pass's other calls follow that decision. An
        admitted pass therefore leaves spend within the line, so the attempt
        after it still fits the solve budget, and a refused pass sends nothing.
        A later call of an admitted pass is still refused on its own if the
        ledger cannot be read, the window mismatched, or the call would take
        spend past the solve budget; the last two also refuse the attempt (a
        mismatch stays, and the attempt reserve exceeds a call's bound), but a
        ledger that reads again by then lets the attempt start on part of its
        audio, as a call failing at the provider does. :meth:`end_preprocessing_pass` closes a task's pass when its
        attempt reaches the runner, and :meth:`note_audio_heard` records what
        the pass delivered. Admitted passes and every refusal print a line.
        """
        run = self.run
        key = self._key(task_id)
        try:
            spend = self.spend_usd()
        except Exception:  # noqa: BLE001 - an unreadable ledger refuses rather than guesses
            spend = None
        calls = run.preprocessing_calls.get(key) or max(run.preprocessing_calls.values(), default=1)
        left, decided = self._passes.get(key, (0, None))
        if left > 0:
            number = calls - left + 1
            self._passes[key] = (left - 1, decided)
            code = decided
            if code is None:
                if spend is None:
                    code = GATE_UNVERIFIED
                elif self.window_mismatch:
                    code = WINDOW_MISMATCH
                elif spend + PREPROCESSING_CALL_BOUND_USD > run.solve_budget_usd:
                    code = USD_CEILING_REACHED
            if code is not None and decided is None:
                _say(f"[sol-batch] {key[:8]} audio call {number} of {calls} not sent ({code})", inline=True)
        else:
            number = 1
            if spend is None:
                code = GATE_UNVERIFIED
            elif self.window_mismatch:
                code = WINDOW_MISMATCH
            elif spend + calls * PREPROCESSING_CALL_BOUND_USD > run.admit_while_at_most_usd:
                code = USD_CEILING_REACHED
            else:
                code = None
            self._passes[key] = (calls - 1, code)
            if code is None:
                _say(f"[sol-batch] {key[:8]} audio pass admitted: {calls} calls; solve spend at most "
                     f"{fmt(spend + calls * PREPROCESSING_CALL_BOUND_USD)}", inline=True)
            else:
                _say(f"[sol-batch] {key[:8]} audio pass of {calls} calls not sent ({code})", inline=True)
        self.preprocessing.append({
            "task_id": key,
            "attempt": self._attempt_numbers.get(key, 0) + 1,
            "call_id": call_id,
            "pass_call": number,
            "pass_calls": calls,
            "spend_before_usd": fmt(spend) if spend is not None else None,
            "call_bound_usd": fmt(PREPROCESSING_CALL_BOUND_USD),
            "admit_while_spend_at_most_usd": fmt(run.admit_while_at_most_usd),
            "refused": code,
            "booked_usd": None,
            "basis": None,
        })
        self._write()
        return code

    def end_preprocessing_pass(self, task_id: str | None) -> None:
        """Close the task's preprocessing pass: its attempt has reached the runner."""
        self._passes.pop(self._key(task_id), None)

    def note_audio_heard(self, task_id: str | None, task_prompt: Any) -> None:
        """Record how many of the task's audio analyses reached this attempt's prompt.

        Only for a run with preprocessors; called as the attempt reaches the
        runner, before admission, so a refused attempt is listed too. The
        expected count is the task's calls per pass: one analysis per call.
        ``attempt`` numbers the task's attempts in this leg, as the
        ``preprocessing`` entries before it do. Never raises.
        """
        if self.run.preprocessors_sha256 is None:
            return
        key = self._key(task_id)
        number = self._attempt_numbers.get(key, 0) + 1
        self._attempt_numbers[key] = number
        expected = self.run.preprocessing_calls.get(key) or max(self.run.preprocessing_calls.values(), default=1)
        try:
            heard, digest = audio_analyses_heard(task_prompt, expected)
        except Exception:  # noqa: BLE001 - an unreadable prompt is recorded as unknown
            heard, digest = None, None
        complete = heard == expected
        self.audio_heard.append({"task_id": key, "attempt": number, "at_utc": _now(),
                                 "analyses_expected": expected, "analyses_heard": heard, "complete": complete,
                                 "analysis_sha256": digest})
        if not complete:
            _say(f"[sol-batch] {key[:8]} attempt {number}: audio heard on "
                 f"{'?' if heard is None else heard} of {expected} analyses (partial or no audio)", inline=True)
        self._write()

    def _book_preprocessing(self) -> Decimal | None:
        """Fill each preprocessing entry's booking from its ledger row; the leg's total."""
        if self.run.preprocessors_sha256 is None:
            return None
        rows = {row["call_id"]: row for row in self._rows() if row.get("stage") == STAGE_PREPROCESSING}
        for entry in self.preprocessing:
            row = rows.get(entry.get("call_id"))
            if row is not None:
                amount, basis = preprocessing_row_usd(row)
                entry["booked_usd"], entry["basis"] = fmt(amount), basis
        return sum((preprocessing_row_usd(row)[0] for row in rows.values()), Decimal(0))

    def call_ids(self, task_id: str | None) -> frozenset[str] | None:
        """The task's rows before an attempt, so the attempt's own rows can be told apart."""
        try:
            return frozenset(row["call_id"] for row in self._rows(self._key(task_id)))
        except Exception:  # noqa: BLE001
            return None

    def book_attempt(
        self, *, task_id: str | None, before: frozenset[str] | None,
        decision: Mapping[str, Any] | None, result: Any, usage: Any,
        requests: _RequestSizes | None = None,
    ) -> None:
        """Record one admitted attempt: its rows, their booking and the app-server window.

        ``requests`` are the request sizes the turn's stream reported; with
        the row's input they give the size the tenant basis tiers the row on.
        Like the reported cache-write count, that size applies only when the
        attempt added exactly one row. On the tenant basis, sub-agent threads
        the stream named book :func:`sub_agent_bound_usd` once, on the
        attempt's first row.

        Never raises. It runs in a ``finally`` after a paid attempt, and an
        exception here would replace that attempt's result.
        """
        key = self._key(task_id)
        row: dict[str, Any] = {"task_id": key, "admitted": True}
        try:
            row.update({"ordinal": len(self.attempts) + 1, "task_attempt": self._task_attempt(key),
                        "at_utc": _now()})
            row.update(dict(decision or {}))
            if before is None:
                raise ValueError("the ledger was unreadable before the attempt")
            outcome = result if isinstance(result, dict) else {}
            diagnostics = outcome.get("codex_diagnostics")
            diagnostics = diagnostics if isinstance(diagnostics, dict) else {}
            app_server = _app_server_facts(usage)
            try:
                totals = read_breakdown(getattr(usage, "total", None)) if usage is not None else None
            except Exception:  # noqa: BLE001 - an unreadable count falls back to the bound
                totals = None
            reported = totals.cache_write_input_tokens if totals is not None else None
            category = outcome.get("error_category")
            # A turn that did not finish may have had one request in flight,
            # which its settled total never includes.
            in_flight = None
            if outcome.get("success") is not True and not (
                    isinstance(category, str) and category in _NOTHING_IN_FLIGHT):
                in_flight = in_flight_bound_usd(
                    getattr(usage, "last", None) if usage is not None else None, rates=self.rates,
                    window=self.profile.catalog_max_window)
            new = [entry for entry in self._rows(key) if entry["call_id"] not in before]
            size = tier_request_input_tokens(requests, new[0].get("input_tokens")) if len(new) == 1 else None
            sub_agents = sub_agent_bound_usd(requests, rates=self.rates, reserve=self.run.attempt_reserve_usd)
            booked = []
            tiers = []
            in_flight_booked = False
            sub_agents_booked = False
            for entry in new:
                # The thread total belongs to this attempt's one turn; with more
                # rows than turns it cannot be attributed, and the bound applies.
                facts = {
                    "error_category": category,
                    "items_seen": diagnostics.get("items_seen"),
                    "cache_write_input_tokens": reported if len(new) == 1 else None,
                    "tier_request_input_tokens": size,
                }
                if entry.get("state") == STATE_SETTLED:
                    tiers.append(booked_tier(self.rates, size))
                if in_flight is not None and entry.get("state") == STATE_SETTLED:
                    facts["in_flight_usd"] = in_flight
                    in_flight_booked = True
                if sub_agents is not None and not sub_agents_booked and entry.get("state") != STATE_ABANDONED:
                    # Once per attempt, on its first row that books anything.
                    facts["sub_agent_usd"] = sub_agents
                    sub_agents_booked = True
                self.evidence[entry["call_id"]] = facts
                booked.append(book_row(entry, rates=self.rates, reserve=self.run.attempt_reserve_usd,
                                       evidence=facts))
            window = app_server["model_context_window"]
            if window is not None and window != self.profile.requested_window:
                self.window_mismatch = True
            row.update(
                call_ids=[entry["call_id"] for entry in new],
                booked_usd=fmt(sum((amount for amount, _ in booked), Decimal(0))),
                basis="+".join(basis for _, basis in booked) or "no_row",
                in_flight_usd=fmt(in_flight) if in_flight_booked else None,
                sub_agent_usd=fmt(sub_agents) if sub_agents_booked else None,
                input_tokens=_sum_counts(entry.get("input_tokens") for entry in new),
                cached_input_tokens=_sum_counts(entry.get("cached_input_tokens") for entry in new),
                output_tokens=_sum_counts(entry.get("output_tokens") for entry in new),
                reasoning_tokens=_sum_counts(entry.get("reasoning_tokens") for entry in new),
                reported_cache_write_tokens=_count(reported),
                request_sizes=requests.as_record() if requests is not None else None,
                tier_request_input_tokens=size,
                tier="+".join(tiers) or None,
                app_server=app_server,
                window_matches_request=None if window is None else window == self.profile.requested_window,
                success=outcome.get("success") is True,
                error_category=category[:80] if isinstance(category, str) and category else None,
                spend_after_usd=fmt(self.spend_usd()),
            )
        except Exception as exc:  # noqa: BLE001
            row["booking_error"] = type(exc).__name__
        # Record only, and only when the attempt saw a model/rerouted
        # notification: no stop, no booking, and no key otherwise.
        try:
            reroutes = requests.reroute_record(self.profile.slug) if requests is not None else None
            if reroutes is not None:
                row["model_reroutes"] = reroutes
        except Exception:  # noqa: BLE001
            pass
        try:
            if requests is not None:
                row["codex_items"] = requests.items.as_record()
        except Exception:  # noqa: BLE001
            pass
        self.attempts.append(row)
        label = f"[sol-batch] {str(key)[:8]} attempt {row.get('task_attempt')}"
        if "booking_error" in row:
            _say(f"{label}: booking failed ({row['booking_error']}); the next admission "
                 "reads the ledger again", inline=True)
        else:
            facts = row["app_server"]
            window = facts["model_context_window"]
            last = facts["last_request_input_tokens"]
            size = row["tier_request_input_tokens"]
            _say(f"{label}: booked {row['booked_usd']} ({row['basis']}); app-server window "
                 f"{window if window is not None else 'not reported'}; last request input tokens "
                 f"{last if last is not None else 'not reported'}; tier {row['tier']} at "
                 f"{size if size is not None else 'unknown'}; solve spend {row['spend_after_usd']}",
                 inline=True)
        self._write()

    def record_refusal(self, task_id: str | None, code: str, decision: Mapping[str, str] | None) -> None:
        """Record an attempt the gate did not start. Never raises."""
        try:
            key = self._key(task_id)
            row = {"task_id": key, "ordinal": len(self.attempts) + 1,
                   "task_attempt": self._task_attempt(key), "at_utc": _now(),
                   "admitted": False, "refusal": code, **dict(decision or {})}
            self.attempts.append(row)
            _say(f"[sol-batch] {str(key)[:8]} attempt {row['task_attempt']}: {code}; "
                 "nothing was started", inline=True)
            self._write()
        except Exception:  # noqa: BLE001
            pass

    def task_budget(self, task_id: str | None) -> dict[str, Any]:
        """The task's booked USD in this leg, as the budget_metrics step 2 publishes.

        When the ledger cannot be read, every admitted attempt of the task is
        booked at the full reserve, never at zero, and every admitted
        preprocessing call at the full call bound.
        """
        key = self._key(task_id)
        try:
            return task_budget_metrics(*self._booked(self._rows(key)))
        except Exception:  # noqa: BLE001
            admitted = sum(1 for row in self.attempts
                           if row.get("task_id") == key and row.get("admitted") is True)
            calls = sum(1 for entry in self.preprocessing
                        if entry.get("task_id") == key and entry.get("refused") is None)
            return task_budget_metrics(self.run.attempt_reserve_usd * max(1, admitted)
                                       + PREPROCESSING_CALL_BOUND_USD * calls, False)

    def finish(self) -> None:
        """Close the leg's record with its spend summary. Never raises; a second call does nothing."""
        if self.summary is not None:
            return
        try:
            money: dict[str, Any]
            try:
                this_leg = self._booked(self._rows())[0]
                solve = self.seed_usd + this_leg
                money = {"this_leg_spend_usd": fmt(this_leg), "solve_spend_usd": fmt(solve),
                         "remaining_under_ceiling_usd": fmt(self.run.ceiling_usd - solve)}
                try:
                    preprocessing = self._book_preprocessing()
                except Exception as exc:  # noqa: BLE001 - the leg's figures stand without it
                    money["preprocessing_usd"] = None
                    money["preprocessing_error"] = type(exc).__name__
                else:
                    if preprocessing is not None:
                        # this_leg_spend_usd = the attempts' booked_usd + this, when every
                        # attempt's booking was recorded.
                        money["preprocessing_usd"] = fmt(preprocessing)
            except Exception as exc:  # noqa: BLE001
                money = {"this_leg_spend_usd": None, "solve_spend_usd": None,
                         "remaining_under_ceiling_usd": None, "summary_error": type(exc).__name__}
            refused = [row for row in self.attempts if row.get("admitted") is False]
            self.summary = {
                "closed_at_utc": _now(),
                "prior_lineage_spend_usd": fmt(self.seed_usd - self.prior_legs_usd),
                "prior_legs_spend_usd": fmt(self.prior_legs_usd),
                **money,
                "attempts_admitted": sum(1 for row in self.attempts if row.get("admitted") is True),
                "attempts_refused": len(refused),
                "first_refusal": refused[0].get("refusal") if refused else None,
                "window_mismatch": self.window_mismatch,
            }
            # Inline, because the leg can close mid-way through a progress line
            # (the wall-clock watchdog, or an error out of a task).
            _say(f"[sol-batch] leg closed: solve spend {money['solve_spend_usd']} "
                 f"(prior lineages {self.summary['prior_lineage_spend_usd']}, "
                 f"prior legs {self.summary['prior_legs_spend_usd']}, this leg "
                 f"{money['this_leg_spend_usd']}); {money['remaining_under_ceiling_usd']} left under "
                 f"the {self.run.ceiling_usd} ceiling; {self.summary['attempts_admitted']} attempts "
                 f"admitted, {len(refused)} refused; window mismatch: "
                 f"{'yes' if self.window_mismatch else 'no'}", inline=True)
            self._write()
        except Exception:  # noqa: BLE001
            pass

    def _write(self, strict: bool = False) -> None:
        """Replace the record file whole, so a reader never sees half of it.

        ``strict`` is install time: no attempt has started, and a record that
        cannot be written refuses the run. Afterwards a write failure only
        warns, because the job log carries the same lines.
        """
        temporary = self.record_path.with_name(self.record_path.name + ".tmp")
        try:
            document = {"schema": RECORD_SCHEMA, "header": self.header,
                        "attempts": self.attempts, "summary": self.summary}
            if self.run.preprocessors_sha256 is not None:
                # Only a run that allows preprocessors, so every other record keeps its shape.
                document["preprocessing"] = self.preprocessing
                document["audio_heard"] = self.audio_heard
            payload = json.dumps(document, sort_keys=True, indent=1, allow_nan=False) + "\n"
            temporary.write_text(payload, encoding="utf-8")
            os.replace(temporary, self.record_path)
        except Exception as exc:  # noqa: BLE001
            try:
                temporary.unlink(missing_ok=True)
            except OSError:
                pass
            if strict:
                if isinstance(exc, OSError):
                    raise SolBatchControlsRefused("sol_batch_record_unwritable") from None
                raise
            _say(f"[sol-batch] record not written ({type(exc).__name__}); the job log keeps these lines",
                 inline=True)


class SolBatchCodexRunner(CodexAgentRunner):
    """CodexAgentRunner behind the between-attempt USD gate, recording the app-server window.

    Built with the same arguments core/executor.py gives CodexAgentRunner. It
    accepts any CodexProviderLike so the loopback end-to-end check can drive
    it; :func:`install` holds the production type checks.
    """

    def __init__(self, provider: Any, *, session: SolBatchSession, **kwargs: Any) -> None:
        if any(kwargs.get(name) is not None for name in _RUNNER_OPTIONS_REFUSED):
            raise SolBatchControlsRefused("sol_batch_runner_option_refused")
        super().__init__(provider, **kwargs)
        self._sol_session = session
        self._sol_usage: Any = None
        self._sol_requests: _RequestSizes | None = None

    def run(
        self, task_prompt: str, model: str | None = None,
        reference_files: Optional[list] = None, occupation: str = "professional",
        experiment_prompt: Optional[dict] = None, perception_text: Optional[str] = None,
        run_id: Optional[str] = None, condition_name: Optional[str] = None,
        task_id: Optional[str] = None,
    ) -> dict:
        """Admit, run and book one attempt; the signature is CodexAgentRunner.run's.

        The task's rows are listed before admission so the attempt's own rows
        can be told apart afterwards. Every result carries the task's booked
        USD as ``budget_metrics``, which step 2 publishes and relay legs read.

        In a run with listening notes the task's note goes in front of its
        prompt, where step 2 puts a preprocessor's analysis, and the attempt's
        row names it. A task without a note is refused.
        """
        session = self._sol_session
        session.end_preprocessing_pass(task_id)
        session.note_audio_heard(task_id, task_prompt)
        before = session.call_ids(task_id)
        refusal, decision = session.admit(task_id)
        if refusal is None and before is None:
            refusal = GATE_UNVERIFIED
        note = session.note_texts.get(task_id)
        if refusal is None and note is None and session.run.listening_notes:
            refusal = LISTENING_NOTE_MISSING
        if refusal is not None:
            # Nothing is created: no workspace, runtime or ledger reservation.
            # The category is not one step 2 retries, so the task ends here.
            result = self._failure(refusal, category=refusal)
            result["runner_evidence"] = runner_environment.receipt("inference")
            result["budget_metrics"] = session.task_budget(task_id)
            session.record_refusal(task_id, refusal, decision)
            return result
        if note is not None:
            task_prompt = f"{note}\n{task_prompt}"
            sha = hashlib.sha256(note.encode("utf-8")).hexdigest()
            decision = {**decision, "listening_note_sha256": sha, "listening_note_characters": len(note)}
            _say(f"[sol-batch] {task_id[:8]}: listening note {sha[:12]} ({len(note)} characters) in front of "
                 "the prompt", inline=True)
        self._sol_usage = None
        self._sol_requests = _RequestSizes()
        result = None
        try:
            result = super().run(
                task_prompt, model=model, reference_files=reference_files,
                occupation=occupation, experiment_prompt=experiment_prompt,
                perception_text=perception_text, run_id=run_id,
                condition_name=condition_name, task_id=task_id,
            )
        except Exception as exc:  # noqa: BLE001
            # The dict TaskExecutor.execute builds for a runner that raises
            # (core/executor.py:880-886), so the attempt still carries its booking.
            result = {"success": False, "text": "", "files": [],
                      "error": f"Executor error (codex_foundry): {exc}"}
        finally:
            session.book_attempt(task_id=task_id, before=before, decision=decision,
                                 result=result, usage=self._sol_usage, requests=self._sol_requests)
        result["budget_metrics"] = session.task_budget(task_id)
        return result

    def _await_turn(self, turn_handle: Any, **kwargs: Any) -> TurnObservation:
        """Keep the usage object the settlement reads, for its context window.

        The only coupling to a private method of the sealed class:
        _run_one_turn calls ``self._await_turn(turn_handle)`` when there is no
        deadline or observer. Core keeps only ``.total`` from this object, so
        the app-server window is otherwise lost. The handle goes in wrapped,
        so the token-usage updates and sub-agent items the stream carries are
        read by :class:`_RequestSizes` (the tenant basis tiers on the largest
        request); the events themselves pass through unchanged.
        """
        sizes = self._sol_requests if self._sol_requests is not None else _RequestSizes()
        observed = super()._await_turn(_SizedTurn(turn_handle, sizes), **kwargs)
        result_usage = getattr(observed.result, "usage", None) if observed.result is not None else None
        self._sol_usage = result_usage if result_usage is not None else observed.usage
        return observed

    def close(self) -> None:
        # Step 2 closes the executor before the ledger, so the summary can still read it.
        try:
            self._sol_session.finish()
        finally:
            super().close()


# -- installation -----------------------------------------------------------


def _require(condition: bool, code: str) -> None:
    if not condition:
        raise SolBatchControlsRefused(code)


def _sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _rates_record(rates: SolRates) -> dict[str, str]:
    return {kind: str(getattr(rates, kind)) for kind in _RATE_KINDS}


def _gate_preprocessing(ledger: Any, session: SolBatchSession) -> None:
    """Put every ``preprocessing`` reservation on ``ledger`` behind the session's gate.

    The metered client step 2 wraps a preprocessor's client in reserves a
    ledger row before each call (core/cost_metering.py, ``ledger.reserve``)
    on this same ledger (step 2 passes ``cost_recorder.ledger`` to
    install()). This replaces ``reserve`` on the ledger instance step 2 owns:
    a preprocessing reservation the gate refuses raises
    :class:`PreprocessingRefused` before any row is written or request sent;
    every other reservation passes through unchanged. No class or function
    in a sealed module is patched.
    """
    reserve = ledger.reserve

    def gated_reserve(*args: Any, **kwargs: Any) -> Any:
        if kwargs.get("stage") == STAGE_PREPROCESSING:
            code = session.admit_preprocessing(kwargs.get("task_id"), kwargs.get("call_id"))
            if code is not None:
                raise PreprocessingRefused(PREPROCESSING_REFUSED)
        return reserve(*args, **kwargs)

    ledger.reserve = gated_reserve


def _refuse_preprocessors(workspace: Path | str, condition_key: str, run: SolRun | None) -> None:
    """Refuse a codex_foundry condition that names preprocessors, unless its run allows exactly those.

    Step 2 runs a condition's preprocessors before every task, each on an
    Azure client of its own (_run_preprocessors), whatever execution mode the
    run is in. In codex_foundry that is a second way to spend: a preprocessor
    may name any deployment, gpt-6-astra included, and its requests never
    reach the Codex sign-in; they reach the run's per-turn ledger as
    ``preprocessing`` rows of another model, which the run's booking basis
    cannot price. Step 2 refuses Self-QA in this mode but not preprocessors,
    and step 2 is byte-pinned by the registered Sol source profile, so the
    refusal lives here, the one hook step 2 calls for every codex_foundry run
    before any task starts. It reads the same prepared file step 2 has just
    read; one it cannot read is refused as well.

    The one way through: an approved registered run whose
    ``preprocessors_sha256`` names this exact list (:func:`preprocessors_sha256`).
    install() then puts each of its preprocessing calls behind the gate
    (:func:`_gate_preprocessing`), and its rows book
    :func:`preprocessing_row_usd`. Anything else, a registered run included,
    is refused, and so is such a run whose condition names no preprocessors
    (``sol_batch_preprocessors_missing``): it would solve without the audio
    it was registered for.
    """
    try:
        prepared = json.loads((Path(workspace) / PREPARED_NAME).read_bytes())
        condition = prepared[condition_key]
    except (OSError, ValueError, KeyError, TypeError, RecursionError):
        raise SolBatchControlsRefused("sol_batch_prepared_unreadable") from None
    if not isinstance(condition, dict):
        raise SolBatchControlsRefused("sol_batch_prepared_unreadable")
    # The same truth test _run_preprocessors applies before it builds a client.
    preprocessors = condition.get("preprocessors")
    if not preprocessors:
        if run is not None and run.preprocessors_sha256 is not None:
            # A run registered with audio that would solve without it.
            raise SolBatchControlsRefused("sol_batch_preprocessors_missing")
        return
    allowed = run is not None and run.approval is not None and run.preprocessors_sha256 is not None
    if not allowed or preprocessors_sha256(preprocessors) != run.preprocessors_sha256:
        raise SolBatchControlsRefused("sol_batch_preprocessors_refused")


def install(
    executor: Any, *, experiment_id: str, condition_key: str, codex_settings: Any,
    cost_ledger: Any, run_id: str, task_ids: Sequence[str], max_retries: Any,
    resume_max_rounds: Any, task_deadlines: Any, restored_progress: Mapping[str, Any] | None,
    workspace: Path | str, wall_timeout: Any,
) -> SolBatchSession | None:
    """Attach the Sol controls to step 2's executor, or do nothing at all.

    In batch-run.yml nothing starts without this job's proof that the answer
    key is out of reach (``sol_batch_key_lock_missing``). Then every run whose
    condition names preprocessors is refused
    (``sol_batch_preprocessors_refused``; :func:`_refuse_preprocessors`)
    unless it is an approved registered run that allows exactly that list;
    such a run whose condition names none is refused too
    (``sol_batch_preprocessors_missing``), and so is one whose prepared file
    cannot be read (``sol_batch_prepared_unreadable``). A run with listening
    notes is refused unless every note is the file it pins
    (``sol_batch_listening_notes_unverified``). Returns ``None``, reading only that
    file and touching and printing nothing, only for a run that is not in
    :data:`RUNS` and asks Codex for exactly a legacy model
    (:data:`UNGATED_LEGACY_MODELS`, gpt-5.4). Every other unregistered run is
    refused: ``sol_batch_unregistered_experiment`` when its model has a
    profile (a dated, suffixed or differently cased name included),
    ``sol_batch_unregistered_model`` when it has none. For an approved
    registered run it returns the installed session. Every refusal is a
    :class:`SolBatchControlsRefused` raised before any attempt, with
    ``executor.runner`` unchanged.
    """
    run = registered_run(experiment_id)
    # Raised outside the try below, so the code is never rewrapped. In the
    # workflow that solves tasks, every codex_foundry run needs this job's
    # proof that the answer key is out of the model's reach.
    import solver_key_lock

    if solver_key_lock.in_batch_run():
        if solver_key_lock.passed_record(workspace) is None:
            raise SolBatchControlsRefused("sol_batch_key_lock_missing")
        try:
            # Step 2 has read them by now, and no attempt has started.
            solver_key_lock.close_start_files(workspace)
        except Exception:  # noqa: BLE001 - whatever failed, the file may still be open
            raise SolBatchControlsRefused("sol_batch_key_lock_start_files_open") from None
    _refuse_preprocessors(workspace, condition_key, run)
    if run is None:
        model = getattr(codex_settings, "model", None)
        normalized = model.strip().lower() if isinstance(model, str) else None
        if normalized in UNGATED_LEGACY_MODELS:
            return None
        # Raised outside the try below, so the code is never rewrapped.
        raise SolBatchControlsRefused("sol_batch_unregistered_experiment" if profile_for_model(normalized)
                                      is not None else "sol_batch_unregistered_model")
    try:
        return _install(
            executor, run=run, experiment_id=experiment_id, condition_key=condition_key,
            codex_settings=codex_settings, cost_ledger=cost_ledger, run_id=run_id,
            task_ids=task_ids, max_retries=max_retries, resume_max_rounds=resume_max_rounds,
            task_deadlines=task_deadlines, restored_progress=restored_progress, workspace=workspace,
            wall_timeout=wall_timeout,
        )
    except SolBatchControlsRefused:
        raise
    except Exception as exc:  # noqa: BLE001 - the message may name an endpoint; only the type leaves
        raise SolBatchControlsRefused(f"sol_batch_install_failed:{type(exc).__name__}"[:80]) from None


def _install(
    executor: Any, *, run: SolRun | None, experiment_id: str, condition_key: str, codex_settings: Any,
    cost_ledger: Any, run_id: str, task_ids: Sequence[str], max_retries: Any,
    resume_max_rounds: Any, task_deadlines: Any, restored_progress: Mapping[str, Any] | None,
    workspace: Path | str, wall_timeout: Any,
) -> SolBatchSession:
    _require(run is not None and run.experiment_id == experiment_id, "sol_batch_unregistered_experiment")
    # Registered for a later approval: nothing below is read or started.
    _require(run.approval is not None, "sol_batch_run_not_approved")
    _require(not registry_problems({run.experiment_id: run}), "sol_batch_registry_invalid")
    # registry_problems has just held run.model to a key of PROFILES.
    profile = PROFILES[run.model]
    _require(type(codex_settings) is CodexProviderSettings and codex_settings.model == profile.slug,
             "sol_batch_model_drift")
    # The last look before any attempt: step 2 resolved the address itself, from its environment.
    _require(solves_at(run, codex_settings.endpoint), "sol_batch_solve_address_refused")
    if solve_address(run) == SOLVE_ADDRESS_EASTUS:
        # Codex starts from a copy of this environment, so the agent could read
        # the address here, and what it writes is published. Step 2 has already
        # read both names.
        os.environ.pop(DIRECT_ENDPOINT_ENV, None)
        os.environ.pop(EXPECTED_DIRECT_ACCOUNT_ENV, None)
    # Defence in depth: registry_problems already refuses an approved run on a profile that cannot run.
    _require(profile.runnable, "sol_batch_profile_not_runnable")
    _require(codex_settings.reasoning_effort == REASONING_EFFORT
             and codex_settings.model_context_window == profile.requested_window
             and codex_settings.request_max_retries == 0
             and codex_settings.stream_max_retries == 0, "sol_batch_request_drift")
    _require(condition_key == "condition_a", "sol_batch_condition_refused")
    _require(task_deadlines is None, "sol_batch_deadline_refused")
    # The reserve assumes four attempts per task at most: three infra retries
    # and no resume round.
    _require(type(max_retries) is int and max_retries == MAX_RETRIES
             and type(resume_max_rounds) is int and resume_max_rounds == 0,
             "sol_batch_retry_policy_drift")
    task_list = list(task_ids)
    _require(all(isinstance(task, str) for task in task_list)
             and len(task_list) == run.task_count
             and ordered_task_ids_sha256(task_list) == run.ordered_task_ids_sha256,
             "sol_batch_task_set_drift")
    # Step 2's watchdog, as step 2a resolved it. The dispatch input's default
    # (290) or no watchdog at all lets a late task run past the job's
    # 360-minute cap, which kills the leg before it uploads a checkpoint.
    _require(type(wall_timeout) is int and 0 < wall_timeout <= run.wall_timeout_minutes,
             "sol_batch_watchdog_drift")
    # A GitHub re-run restarts from an older checkpoint, or from nothing, and
    # would forget spend already made. Relay legs are fresh dispatches.
    _require(os.environ.get("GITHUB_RUN_ATTEMPT", "1") in {"", "1"}, "sol_batch_rerun_refused")
    runner = getattr(executor, "runner", None)
    _require(type(runner) is CodexAgentRunner and runner.provider is codex_settings,
             "sol_batch_runner_drift")
    _require(all(getattr(runner, name, None) is None for name in _RUNNER_OPTIONS_REFUSED),
             "sol_batch_runner_option_refused")
    _require(cost_ledger is not None and runner.cost_ledger is cost_ledger
             and cost_ledger.run_id == run_id, "sol_batch_ledger_drift")
    _require(runner.run_id == run_id and runner.condition_name == condition_key,
             "sol_batch_runner_drift")
    _require(runner.timeout == ATTEMPT_TIMEOUT_SECONDS, "sol_batch_timeout_drift")

    provider = SolLongContextProviderSettings.from_settings(codex_settings, catalog=run.catalog)
    try:
        # The catalog the run names: its profile's, or its RUN_CATALOGS entry.
        held_catalog_override(profile, catalog=run.catalog)
    except SolLongContextRefused:
        raise SolBatchControlsRefused("sol_batch_catalog_unverified") from None
    note_texts = held_listening_notes(run)
    rates = load_booking_rates(run.booking_basis)

    # Tasks this ledger already holds rows for (a local resume) are counted
    # from the ledger, not again from their progress rows.
    live = {
        task for task in cost_ledger.task_ids()
        if any(row.get("run_id") == cost_ledger.run_id for row in cost_ledger.calls_for(task))
    }
    results = (restored_progress or {}).get("results") or []
    prior_rows = [row for row in results if isinstance(row, dict) and row.get("task_id") not in live]
    prior_legs_usd, prior_tasks = booked_from_rows(prior_rows)
    window_mismatch = any(
        isinstance(row.get("observability"), dict)
        and row["observability"].get("error_category") == WINDOW_MISMATCH
        for row in prior_rows
    )
    statuses: dict[str, int] = {}
    for row in results:
        if isinstance(row, dict):
            status = str(row.get("status"))
            statuses[status] = statuses.get(status, 0) + 1

    in_flight_rule = (
        "a settled turn that did not finish, other than a rate refusal, also "
        "books the request it may have left in flight: the last reported "
        f"request's input grown by its output and {IN_FLIGHT_TOOL_OUTPUT_TOKENS} "
        f"tool-output tokens, capped at {profile.catalog_max_window}, all "
        f"uncached, plus {IN_FLIGHT_OUTPUT_TOKENS} output tokens; without one, "
        f"{profile.catalog_max_window} uncached input tokens plus "
        f"{IN_FLIGHT_OUTPUT_TOKENS} output tokens"
    )
    if isinstance(rates, SolTenantPricing) and rates.basis in LIST_BASIS_METERS:
        bound = rates.short_through_input_tokens
        short_meters, long_meters = LIST_BASIS_METERS[rates.basis]
        long_tier = f"the {rates.basis} long tier"
        pricing: dict[str, Any] = {
            "refused_request": fmt(refused_request_usd(rates)),
            "meter": dict(short_meters),
            "rates": _rates_record(rates.booked),
            "list_rates": _rates_record(rates.observed),
            "safety_margin": str(rates.margin),
            "rates_retrieved": rates.retrieved,
            "rates_source": {"path": rates.source_relative, "sha256": rates.source_sha256},
            "short_tier_through_request_input_tokens": bound,
            "fallback": {"basis": rates.basis, "tier": "long",
                         "meter": dict(long_meters),
                         "rates": _rates_record(rates.fallback),
                         "rates_retrieved": rates.fallback.retrieved,
                         "rates_source": {"path": rates.source_relative, "sha256": rates.source_sha256}},
            "cache_write_rule": (
                "max(reported, input - cached) uncached input tokens; short tier "
                f"{ASTRA_UNCACHED_INPUT_RULE['short']}, long tier {ASTRA_UNCACHED_INPUT_RULE['long']}"),
            "tier_rule": ("short when the turn's largest request input is at most "
                          f"{bound}: the largest request its parent stream's token-usage updates name "
                          "(a re-sent update is no request), any request they missed bounded by what "
                          "their totals grew by beyond it and by the row's input less what the totals "
                          f"account for; {long_tier} otherwise, or when unknown, or when the turn "
                          "used Codex's sub-agent tools"),
            "sub_agent_rule": ("sub-agent threads send their usage to no ledger row and no stream this "
                               "process reads: each one the parent stream names books the attempt reserve "
                               "on top of the turn's row, and the turn's usage counts as incomplete"),
            "in_flight_rule": (f"{in_flight_rule}; priced at the short tier when that grown input is at "
                               f"most {bound}, else at {long_tier}"),
        }
    elif isinstance(rates, SolTenantPricing):
        bound = rates.short_through_input_tokens
        pricing = {
            "refused_request": fmt(refused_request_usd(rates)),
            "meter": SOL_SHORT_METER,
            "rates": _rates_record(rates.booked),
            "observed_rates": _rates_record(rates.observed),
            "safety_margin": str(rates.margin),
            "rates_retrieved": rates.retrieved,
            "rates_source": {"path": rates.source_relative, "sha256": rates.source_sha256},
            "short_tier_through_request_input_tokens": bound,
            "fallback": {"basis": BASIS_LIST_LONG, "meter": SOL_METER,
                         "rates": _rates_record(rates.fallback),
                         "rates_retrieved": rates.fallback.retrieved,
                         "price_table_sha256": PRICE_TABLE_SHA256},
            "price_table_sha256": PRICE_TABLE_SHA256,
            "cache_write_rule": ("uncached input once: max(reported, input - cached) tokens at "
                                 "max(input, cache_write) on the short tier; list_long_context above it"),
            "tier_rule": ("short when the turn's largest request input is at most "
                          f"{bound}: the largest request its parent stream's token-usage updates name "
                          "(a re-sent update is no request), any request they missed bounded by what "
                          "their totals grew by beyond it and by the row's input less what the totals "
                          "account for; list_long_context otherwise, or when unknown, or when the turn "
                          "used Codex's sub-agent tools"),
            "sub_agent_rule": ("sub-agent threads send their usage to no ledger row and no stream this "
                               "process reads: each one the parent stream names books the attempt reserve "
                               "on top of the turn's row, and the turn's usage counts as incomplete"),
            "in_flight_rule": (f"{in_flight_rule}; priced at the short tier when that grown input is at "
                               f"most {bound}, else at list_long_context"),
        }
    else:
        pricing = {
            "refused_request": fmt(REFUSED_REQUEST_USD),
            "meter": SOL_METER,
            "rates": _rates_record(rates),
            "rates_retrieved": rates.retrieved,
            "price_table_sha256": PRICE_TABLE_SHA256,
            "cache_write_rule": "max(reported, input - cached)",
            "in_flight_rule": in_flight_rule,
        }
    catalog_path, catalog_sha = _held_catalog(profile, run.catalog)
    catalog_relative = held_catalog_relative(profile, run.catalog)
    sources = {
        _STEP2_RELATIVE: _sha256_file(ROOT / _STEP2_RELATIVE),
        _THIS_RELATIVE: _sha256_file(Path(__file__).resolve()),
        catalog_relative: _sha256_file(catalog_path),
    }
    # Astra's rates are not in model_price_table.json.
    if run.booking_basis in {BASIS_LIST_LONG, BASIS_TENANT_20261126}:
        sources[_PRICE_TABLE_RELATIVE] = _sha256_file(Path(PRICE_TABLE_PATH))
    if isinstance(rates, SolTenantPricing):
        sources[rates.source_relative] = _sha256_file(
            TENANT_RATES_PATH if rates.basis == BASIS_TENANT_20261126 else ROOT / rates.source_relative)
    # held_listening_notes has just read each file against its pin.
    sources.update({f"{LISTENING_NOTES_RELATIVE}/{task}.txt": sha for task, sha in run.listening_notes.items()})
    if profile.slug == SOL_MODEL and run.catalog is not None:
        # The run-level single-slug catalog: the held Sol entry unchanged, so
        # the window fields are the held catalog's; it lists one model.
        catalog: dict[str, Any] = {"path": catalog_relative, "sha256": catalog_sha,
                                   "sol_window": CATALOG_SOL_MAX_CONTEXT_WINDOW, "effective_percent": 100,
                                   "bundled_window": CODEX_BUNDLED_SOL_CONTEXT_WINDOW,
                                   "slugs": [RUN_CATALOGS[run.catalog]]}
        evidence_boundary = EVIDENCE_BOUNDARY
    elif profile.slug == SOL_MODEL:
        catalog = {"path": CATALOG_RELATIVE, "sha256": CATALOG_SHA256,
                   "sol_window": CATALOG_SOL_MAX_CONTEXT_WINDOW, "effective_percent": 100,
                   "bundled_window": CODEX_BUNDLED_SOL_CONTEXT_WINDOW}
        evidence_boundary = EVIDENCE_BOUNDARY
    else:
        catalog = {"path": profile.catalog_relative, "sha256": catalog_sha,
                   "model_window": profile.catalog_max_window, "effective_percent": 100,
                   "bundled_window": profile.bundled_window, "slugs": [profile.slug]}
        evidence_boundary = ASTRA62_EVIDENCE_BOUNDARY if profile.slug == ASTRA62_MODEL else ASTRA_EVIDENCE_BOUNDARY
    registered: dict[str, Any] = {"approval": run.approval, "task_count": run.task_count,
                                  "ordered_task_ids_sha256": run.ordered_task_ids_sha256,
                                  "grading_config_name": run.grading_config_name}
    if run.catalog is not None:
        registered["catalog"] = run.catalog
    # Never the endpoint, base_url or auth argv: this file is uploaded.
    header = {
        "schema": RECORD_SCHEMA,
        "experiment_id": experiment_id,
        "registered_run": registered,
        "run_id": run_id,
        "condition_key": condition_key,
        "wall_timeout_minutes": wall_timeout,
        "github": {"run_id": os.environ.get("GITHUB_RUN_ID"),
                   "run_attempt": os.environ.get("GITHUB_RUN_ATTEMPT")},
        "relay_lineage_id": os.environ.get("GDPVAL_RELAY_LINEAGE_ID"),
        "restored_progress": {"present": restored_progress is not None,
                              "status_counts": dict(sorted(statuses.items()))},
        "codex": describe_version_pin(),
        "requested": {"model": codex_settings.model,
                      "reasoning_effort": codex_settings.reasoning_effort,
                      "model_context_window": codex_settings.model_context_window},
        "catalog": catalog,
        "added_codex_overrides": ["model_catalog_json=" + catalog_relative],
        "usd": {
            "ceiling": fmt(run.ceiling_usd),
            "grading_reserve": fmt(run.grading_reserve_usd),
            "attempt_reserve": fmt(run.attempt_reserve_usd),
            "solve_budget": fmt(run.solve_budget_usd),
            "admit_while_spend_at_most": fmt(run.admit_while_at_most_usd),
            "booking_basis": run.booking_basis,
            **pricing,
            "reasoning": "inside output",
            "unknown_usage": (
                "a turn with no reported usage books the attempt reserve; a rate "
                "refusal with no completed item books one refused request; a "
                "settled turn without priceable counts books the attempt reserve; "
                "an abandoned turn books 0"
            ),
            "prior_lineage_spend_usd": fmt(run.prior_lineage_spend_usd),
            "prior_legs_spend_usd": fmt(prior_legs_usd),
            "prior_leg_tasks": prior_tasks,
        },
        "sources": sources,
        "window_rule": f"stop starting attempts after an app-server window other than {profile.requested_window}",
        "evidence_boundary": evidence_boundary,
    }
    if run.preprocessors_sha256 is not None:
        # Only a run with preprocessors carries these, so every other record keeps its shape.
        header["usd"]["preprocessing_call_bound"] = fmt(PREPROCESSING_CALL_BOUND_USD)
        header["preprocessors_sha256"] = run.preprocessors_sha256
    import solver_key_lock

    key_lock = solver_key_lock.passed_record(workspace)
    if key_lock is not None:
        # Counts only: what was closed, what was tried and what was searched.
        header["answer_key_lock"] = {name: value for name, value in key_lock.items()
                                     if name not in {"github", "experiment_id"}}
    session = SolBatchSession(
        run=run, ledger=cost_ledger, rates=rates,
        record_path=Path(workspace) / f"sol_batch_controls_{condition_key}.json",
        seed_usd=run.prior_lineage_spend_usd + prior_legs_usd, prior_legs_usd=prior_legs_usd,
        window_mismatch=window_mismatch, header=header, note_texts=note_texts,
    )
    # The same arguments core/executor.py:721-731 gives CodexAgentRunner. Built
    # before the record is written, so a failure here leaves no record behind.
    replacement = SolBatchCodexRunner(
        provider, session=session, timeout=runner.timeout, cost_ledger=runner.cost_ledger,
        run_id=runner.run_id, condition_name=runner.condition_name,
    )
    session._write(strict=True)
    if run.preprocessors_sha256 is not None:
        _gate_preprocessing(cost_ledger, session)
    # An attribute of the executor step 2 owns; no class or function in a
    # sealed module is patched.
    executor.runner = replacement
    _say(f"[sol-batch] controls on for {run.experiment_id} ({run.approval})")
    if profile.slug == SOL_MODEL:
        _say(f"[sol-batch] reasoning effort {REASONING_EFFORT} (the Codex 0.147.0 catalog default "
             f"for {SOL_MODEL} is low)")
        _say(f"[sol-batch] context window {CONTEXT_WINDOW:,} via held catalog {catalog_sha[:12]}")
    else:
        _say(f"[sol-batch] reasoning effort {REASONING_EFFORT} for {profile.slug}")
        _say(f"[sol-batch] context window {profile.requested_window:,} via held catalog "
             f"{profile.catalog_sha256[:12]}")
    _say(f"[sol-batch] booking basis {run.booking_basis} ({booking_source_sha256(run.booking_basis)[:12]})")
    _say(f"[sol-batch] USD gate: {run.ceiling_usd} ceiling − {run.grading_reserve_usd} grading = "
         f"{run.solve_budget_usd} solve budget; {run.attempt_reserve_usd} reserve per attempt; attempts "
         f"start while booked spend ≤ {run.admit_while_at_most_usd:.2f}; prior lineages "
         f"{fmt(run.prior_lineage_spend_usd)}; prior legs {fmt(prior_legs_usd)}")
    if run.preprocessors_sha256 is not None:
        calls = "/".join(str(count) for count in run.preprocessing_calls.values())
        _say(f"[sol-batch] preprocessors {run.preprocessors_sha256[:12]}: each task's audio pass ({calls} calls) "
             f"goes out whole only while booked spend + calls × {fmt(PREPROCESSING_CALL_BOUND_USD)} "
             f"(gpt-audio-1.5's worst call) ≤ {run.admit_while_at_most_usd:.2f}; a later call of an admitted pass "
             f"is refused only on an unreadable ledger, a window mismatch, or past the "
             f"{run.solve_budget_usd} solve budget")
    _say(f"[sol-batch] record: {session.record_path}")
    return session
