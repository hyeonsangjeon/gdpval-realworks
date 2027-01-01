# 실행 기록 (run records)

여기 있는 폴더는 **대시보드에 실리는 실험이 아닙니다.** 끝까지 가지 못한 실행을
있는 그대로 남겨둔 기록이나, 여러 단계로 나눠 돌려 `results/`에 둘 수 없는 측정을
하나로 읽은 기록입니다.

## `batch-runner/results/`가 아니라 여기인 이유

두 가지입니다. 둘 다 실제로 빌드를 깨뜨린 뒤에 알게 된 것입니다.

**1. `results/` 아래는 전부 "발행되는 실험"이라는 뜻입니다.**

`scripts/aggregate-reports.mjs`는 `batch-runner/results/`의 모든 하위 폴더를
훑어서 `report/report_data.json`을 요구합니다. 없으면 로컬에 이어
HuggingFace에서 받아오려 하고, 그것도 실패하면 **빌드를 세웁니다**:

```
Error: 1 of 28 report(s) could not be loaded:
  exp035_..._partial: no local report_data.json, and HuggingFace answered HTTP 401
```

일부러 그렇게 만들어져 있습니다 — 리포트 하나가 조용히 빠진 채로 발행되면
리더보드·추세·섹터 행렬에서 아무 말 없이 사라지기 때문입니다.

끊긴 실행에 `report_data.json`을 만들어 넣으면 통과는 하지만, 그러면 이
부분 실행이 **리더보드에 점수처럼 올라갑니다.** 45문제 중 30개 성공은 성적이
아니라 중단 지점입니다. 그걸 성적표에 올리면 측정이 아니게 됩니다.

**2. short_id가 충돌합니다.**

`extractShortId()`는 폴더 이름 앞의 `exp\d+`를 잘라냅니다. 그래서
`exp035_codex_foundry_full220_run34571840967_partial`과, 나중에 완주한 실행이
쓸 `exp035_codex_foundry_full220`이 **둘 다 `exp035`**가 됩니다.
`findShortIdCollisions()`가 이걸 잡아 빌드를 세웁니다 — 안 그러면 한쪽 숫자가
다른 쪽 이름으로 렌더링되기 때문입니다.

즉 이름을 어떻게 바꿔도 `results/` 안에서는 완주한 exp035와 공존할 수 없습니다.

## 그래서 규칙

- 완주해서 **발행할** 실험 → `batch-runner/results/<exp_id>/report/`
- 끊기거나 버려진 실행의 **보존 기록** → 여기 `run_records/<exp_id>_run<실행번호>_partial/`
- 여러 단계로 나눠 돌린 측정을 **하나로 읽은 기록**은 여기 `run_records/<이름>_<날짜>.md`,
  그 리드아웃 JSON과 단계들의 봇 `report.md` 사본은 `run_records/<이름>_<날짜>/`. 단계
  하나하나를 `results/`에 두면 조각이 리더보드에 점수처럼 올라갑니다. 예:
  [`sol220_readout_20261128.md`](sol220_readout_20261128.md) (Sol 220문제, 단계 보고서
  다섯 개는 `sol220_readout_20261128/stage_reports/`)
- 여러 단계로 나눠 돌린 측정을 **대시보드에 한 항목으로** 올릴 때는 새 번호 하나를 쓰고
  `results/<새 번호>/report/report_data.json`을 커밋합니다. 이 번호는 실행 번호가 아니라 **구성 번호**입니다: YAML도,
  `sol_batch_controls`의 RUNS·APPROVALS 항목도, HuggingFace 데이터셋도 만들지 않습니다(그래서 디스패치할 수 없고
  step 0이 데이터셋을 만들 일도 없습니다). 보고서는 커밋된 빌더가 고정 개정판의 단계 `self_report.json`(그 측정의
  기록 폴더 `self_reports/`에 바이트 그대로)으로 만들고, `meta.publication_plan`은 `composed_from_parts`, `meta.parts`에
  단계마다 데이터셋·개정판·sha256을 적습니다. 단계 채점 카드는 기본 화면에서 숨기고
  (`src/lib/officialExperimentScope.js`의 `COMPOSED_PART_GRADE_IDS`) 합친 카드는 `data/grades/_composite/<번호>.json`으로
  만듭니다. 단계 하나하나는 여전히 `results/`에 두지 않습니다. 예:
  `exp042_sol_full220` (Sol 220문제, 빌더 `scripts/compose_sol220_report.py`)

**exp042는 Sol 220 구성 항목이 씁니다.** 이 번호로 실험 YAML, 채점 설정, `results/` 폴더를 새로 만들지 마세요
(`batch-runner/tests/test_exp042_is_a_composition_not_a_run.py`가 막습니다).

**exp059 is used the same way**, by the entry of gpt-6-astra's 220 tasks (`exp059_astra_full220`, built by
`scripts/compose_full220.py`, record [`astra220_readout_20261224.md`](astra220_readout_20261224.md)). Make no experiment
YAML, grading config or run with this number. `batch-runner/tests/test_exp059_is_a_composition_not_a_run.py` holds it.

**exp065 is used the same way**, by the entry of gpt-6.2-astra's 220 tasks (`exp065_a62_full220`, built by the same
script, record [`astra62_220_readout_20270102.md`](astra62_220_readout_20270102.md)). Make no experiment YAML, grading
config or run with this number. `batch-runner/tests/test_exp065_is_a_composition_not_a_run.py` holds it.

**Three small runs that belong to one question share a record:**
[`audio_runs_readout_20261226.md`](audio_runs_readout_20261226.md) (exp054, exp057 and exp058: did another model's words
about the sound help on the audio tasks?). They have no entry in `results/`.

**A correction that touches several records has a file of its own:**
[`answer_key_on_runner_20261225.md`](answer_key_on_runner_20261225.md) (by a mistake in our own setup the models could
read the answer key, and seven answers of gpt-5.6-sol hold content of it). The record of exp059 and the report of exp060
carry dated corrections. The older records that use one of these scores, of exp036 and of exp042, stay as they were
written, and the file names them.

**The same model got the six tasks of these seven answers once more** with our copy of the key closed, and answered five
of them (exp063): [`marked6_readout_20261227.md`](marked6_readout_20261227.md), with the scores in its section 8. It has
no entry in `results/`.

**Two runs that finish one model's 220 tasks share the record of what was searched before they were judged:**
[`astra62_rest175_search_20261229.md`](astra62_rest175_search_20261229.md) (gpt-6.2-astra's other 175 tasks: exp061 and
exp062). It has no scores and no entry in `results/`.
The same was done for the three tasks that were lost through Azure or the connection to it, before the one retry round
(exp064) was judged:
[`astra62_retry_search_20270101.md`](astra62_retry_search_20270101.md).

끊긴 실행 기록은 폴더 이름에 실행 번호를 박습니다. 같은 실험을 여러 번 돌리다 끊긴 기록이
서로 덮어쓰지 않게 하기 위해서입니다.

## 여기 있는 기록

| 폴더 | 실행 | 무슨 일이 |
|------|------|----------|
| `exp035_run34571840967_partial/` | [34571840967](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34571840967) | 220문제 중 45개에서 중단. 인계 구간 결함(#535에서 수정) |
| `exp035_run34603033098_partial/` | [34603033098](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34603033098) | 220문제 중 58개에서 중단. `RELAY_RUN_INPUT: 0`으로 출발해 위 실행을 이어받지 않고 **처음부터 다시** 돌았고, 그 45개를 다시 풀었습니다 |
| `exp035_run34631861765_partial/` | [34631861765](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34631861765) | 220문제 중 102개에서 중단. **이어받기가 처음으로 실제 동작**해 위 실행의 58개를 하나도 잃지 않고 물려받아 59–102번을 진행. 두 계보 중 긴 쪽을 골라 중복 0 |
| `exp035_run34657037472_partial/` | [34657037472](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34657037472) | 220문제 중 150개에서 중단. 두 번째 이어받기. 위 실행의 102개를 그대로 물려받아 103–150번을 진행. 릴레이가 **사람 손 없이** 다음 구간까지 띄웠습니다 |

계보가 둘입니다. 34571840967이 계보 A, 나머지 셋이 계보 B이고, **계보 A가 손댄
45문제는 계보 B가 손댄 150문제에 전부 포함됩니다.** 그래서 기록이 넷이라고
진도가 45+58+44+48인 것이 아니라, 이 회차가 손댄 문제는 **150개(220문제의
68.2%)** 입니다. 비용은 반대로 겹치지 않습니다 — 두 번 풀었으면 두 번
나갔습니다.

### 기록이 없는 구간 하나

위 표는 **기록**의 목록이지 구간의 목록이 아닙니다. 이 회차에는 폴더가 하나도
남지 않은 구간이 하나 더 있습니다 —
[34596408490](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34596408490).
문제를 하나도 풀지 않았기 때문에 남길 `outcomes.json`이 없습니다. 그래도 이
구간을 알아야 위 표의 두 번째 줄이 왜 생겼는지 설명이 됩니다.

릴레이는 사람이 미는 것이 아닙니다. `batch-run.yml`의 `Retrigger relay run`이
다음 구간을 스스로 띄웁니다. 그래서 45문제에서 끊긴 계보 A 다음에 11:56:07Z,
`github-actions[bot]` 이름으로 **relay run #1이 실제로 떴습니다.** 체크포인트도
제대로 복원했습니다:

```
Relay run #1: Restoring checkpoint...
Relay checkpoint 79310ab6fd04 restored from HyeonSang/exp035_codex_foundry_full220
```

그리고 35초 뒤 `validate_restored_checkpoint`에서 멈췄습니다:

```
ValueError: codex_foundry has not been shown to reach its Foundry deployment;
run the connection check first and set CODEX_FOUNDRY_CONNECTION_CONFIRMED=1
once a request has been answered.
```

**이것은 체크포인트가 깨진 것이 아닙니다.** 검증 단계에 코덱스 게이트 변수가
전달되지 않아서, 이어받기가 성공한 직후에 그 다음 검사가 통과할 수 없었던
것입니다. 그 결함을 고친 것이 #535이고 제목이 그대로 그 뜻입니다 — "인계
구간이 처음부터 통과할 수 없었습니다".

이 구간이 남긴 것과 남기지 않은 것을 분명히 적어 둡니다. `Step 2a: Run
inference`는 **건너뛰어졌습니다.** 모델 호출이 0이므로 비용도 0입니다 —
여기서의 0은 앞에서 말한 "확정된 하한"과 다릅니다. 하한은 호출이 나갔는데
얼마였는지를 모른다는 뜻이고, 이 구간의 0은 호출 단계에 닿지도 못했다는
뜻입니다. 체크포인트 업로드도 건너뛰어졌으니 뒤 구간이 물려받은 상태를 이
구간이 건드리지도 않았습니다. 3분 32초 만에 **닫히는 쪽으로 실패했습니다.**

그래서 중복된 $14.3866의 출처는 이 방어벽이 아닙니다. #535가 13:12:22Z에
병합됐고, 28초 뒤인 13:12:50Z에 34603033098이 손으로 떠졌는데 그 디스패치가
`RELAY_RUN_INPUT: 0`을 달고 있었습니다. 막 고쳐진 이어받기 경로를 타는 대신
처음부터 다시 돈 이유가 그것입니다.

### `dry_run`은 추론을 건너뛴다는 뜻이 아닙니다

이름 때문에 "연습 삼아 돌린다"로 읽히는데, `batch-run.yml`에서 이 입력이
실제로 하는 일은 그게 아닙니다.

| `dry_run: true`일 때 | |
|---|---|
| **그대로 돕니다** | 2단계 추론(**실제 유료 호출**), 3단계 정리, 4단계 parquet 채우기, 6단계 보고서, 아티팩트 업로드 |
| **건너뜁니다** | 5단계 검증, 결과 PR 생성, HuggingFace 업로드 — 그리고 거기 딸린 검증·정리 단계까지 모두 9개 |

`batch-run.yml`에서 `inputs.dry_run != true` 조건이 붙은 단계가 정확히 9개이고,
2·3·4·6단계와 아티팩트 업로드에는 그 조건이 없습니다.

exp034가 그 증거입니다. [34540053904](https://github.com/hyeonsangjeon/gdpval-realworks/actions/runs/34540053904)의
2단계 추론은 23:02:57Z에 시작해 02:09:26Z에 끝났습니다 — **3시간 6분 동안
진짜 유료 호출**입니다. 같은 실행에서 3·4·6단계는 `success`인데 5단계·결과
PR·7단계·발행 확인만 `skipped`입니다. `Retrigger relay run`이 `skipped`라
릴레이 조건은 아니었으니, **그 네 단계를 끈 것은 `dry_run` 하나뿐**입니다.

이 입력이 추론을 건너뛴 적은 한 번도 없습니다. 건너뛰는 것은 **발행**뿐입니다.

그리고 이 회차의 두 계보는 이 값이 서로 다릅니다. 실행마다 로그에 해결된
입력이 28번씩 찍혀 있어서 확인할 수 있습니다.

| 구간 | 띄운 주체 | `dry_run` | `relay_run` |
|---|---|---|---|
| 34571840967 (계보 A) | 사람 | `true` | 0 |
| 34603033098 (계보 B) | 사람 | **`false`** | 0 |
| 34631861765 (계보 B) | `github-actions[bot]` | **`false`** | 1 |
| 34657037472 (계보 B) | `github-actions[bot]` | **`false`** | 2 |

13:12:50Z의 손 디스패치 한 번이 **두 값을 동시에** 바꿨습니다. `relay_run`을
0으로 되돌린 것이 45문제를 다시 푼 원인이고($14.3866), `dry_run`을 `false`로
바꾼 것은 아직 결과가 나오지 않은 쪽입니다. 릴레이는 받은 값을 그대로
넘기기만 하므로 둘 다 릴레이가 한 일이 아닙니다.

**살아 있는 계보가 `false`를 달고 있다는 것은 좋은 쪽입니다.** 마지막 구간이
끝나면 4단계가 parquet를 채우고 7단계가 출처 파일을 쓰므로, 채점을 위해
사람이 손으로 복구할 일이 없습니다. 대신 이 세 단계는 이 회차에서 **한 번도
돌아본 적이 없는 경로**이고, 며칠짜리 유료 실행의 맨 끝에서 처음 돌게
됩니다. 다만 손해는 제한적입니다 — 결과는 전부 아티팩트에 들어 있고 세 단계
모두 모델 호출 없이 다시 돌릴 수 있어서, 거기서 실패해도 잃는 것은 실행의
`conclusion`이지 결과가 아닙니다.

## 기록을 만드는 방법

손으로 적지 않습니다. `batch-runner/scripts/build_partial_run_record.py`가
아티팩트에서 `outcomes.json`과 `deliverable_manifest.json`을 만듭니다:

```
python scripts/build_partial_run_record.py <아티팩트 폴더> \
    --run-id <실행번호> \
    --output-dir docs/run_records/<이름> \
    --log <ANSI 제거한 job 로그> \
    [--log <다른 구간의 로그>]... \
    [--ledger <앞 구간의 원장>]...
```

`--log`를 빼도 기록은 만들어지지만, 실패한 문제마다 제공자가 실제로 무슨 말을
했는지가 `message_source: "not_available"`로 비어서 나옵니다. 체크포인트에는
실패 종류와 무관하게 `task_execution_error:TaskExecutionError`가 똑같이 적혀
있어서, 원인 문구는 **로그에만** 남습니다. 비는 자리는 비워 두고 추측으로
채우지 않습니다.

**이어받은 구간에서는 `--log`와 `--ledger`를 구간 수만큼 넣어야 합니다.**
한 구간은 자기가 부른 문제만 로그에 적고, 자기가 부른 문제만 원장에 적습니다.
그래서 물려받은 문제는 — 실제로는 앞 구간이 돈을 내고 제공자가 문구까지
보낸 문제인데 — 이 구간의 로그와 원장에서만 보면 **아무도 부른 적 없는 문제와
똑같이 보입니다.** 빠뜨리면 두 가지가 어긋납니다:

| 빠뜨린 것 | 그러면 |
|---|---|
| 앞 구간의 `--log` | 그 실패들이 문구 없이 남고 `message_source: "not_available"`이 붙습니다 |
| 앞 구간의 `--ledger` | 그 문제들이 `absent_from_supplied_ledgers`로 남고 스크립트가 `NOT PRICED` 경고를 찍습니다 |

두 자리 모두 **`$0.00`이나 빈 문구로 조용히 채우지 않습니다** — 모르는 것을
모른다고 적는 것이 이 플래그들의 존재 이유입니다. 고정 시험은
`tests/test_a_failure_with_no_sentence_says_so_on_its_own_row.py`와
`tests/test_a_resumed_leg_may_not_price_inherited_work_as_free.py`입니다.

`report.md`는 사람이 씁니다.

## 회차 전체는 어디까지 왔나 — `round_state.json`

기록 하나는 자기 구간 이야기만 합니다. 3구간 기록은 58/220이라고 하고 4구간
기록은 102/220이라고 하는데, **둘을 보고 이 회차가 160문제를 했는지 102문제를
했는지는 어느 기록에도 안 적혀 있습니다.** 지금까지는 그 답이 네 개의
`report.md`에 손으로 맞춘 문장으로만 있었습니다. 읽기에는 괜찮지만 검사로는
쓸모가 없습니다 — 구간이 하나 더 끝나도 아무것도 다시 계산해주지 않습니다.

`round_state.json`이 그 답을 **자료로** 갖고 있습니다. 고정된 220문제 각각에
대해 실행/성공/실패/미실행과 어느 계보가 손댔는지, 두 번 푼 문제가 몇 개인지,
회차 전체 금액이 얼마인지가 한 파일에 들어 있습니다.

```
python scripts/roll_up_round.py \
    --leg A:34571840967:docs/run_records/exp035_run34571840967_partial \
    --leg B:34603033098:docs/run_records/exp035_run34603033098_partial \
    --leg B:34631861765:docs/run_records/exp035_run34631861765_partial \
    --surviving B \
    --ledger <계보 A 원장> --ledger <계보 B 3구간 원장> --ledger <4구간 원장> \
    -o docs/run_records/round_state.json
```

`--leg`는 `계보:실행번호:기록폴더`이고 **한 계보 안에서는 오래된 것부터**
넣습니다. `--surviving`은 릴레이가 실제로 이어간 계보입니다.

**`--ledger` 없이도 돌아갑니다.** 원장은 실행 아티팩트에 있고 저장소에는 없기
때문에, 저장소만 가지고도 커버리지 쪽은 전부 다시 계산됩니다. 금액은 기록에
이미 들어 있는 문제별 값에서 나오고, 원장을 주면 **완전히 다른 경로로** 한 번
더 계산해서 두 값이 맞는지 봅니다. 원장을 안 주면 그 대조는
`"performed": false`로 적힙니다 — **맞았다고 적지 않습니다.**

### 이 스크립트가 막는 네 가지

| 무엇 | 왜 멈추나 |
|---|---|
| 기록들의 220문제 목록이 다름 | id뿐 아니라 **순서**도 봅니다. 보고서들이 "59–102번"처럼 자리로 세기 때문입니다 |
| 뒷 구간이 앞 구간의 문제를 잃었거나 결과를 바꿈 | 이어받기 결함 그 자체입니다. 평균 내지 않고 멈춥니다 |
| 살아남은 계보가 못 닿은 문제를 버려진 계보가 갖고 있음 | 그 문제들이 "미실행"으로 조용히 사라집니다 |
| 원장 계산과 기록 계산이 1센트 넘게 어긋남 | 둘 중 하나가 다른 호출 집합을 말하고 있는 것입니다 |

세 번째는 이 회차가 **한 끗 차이로 피한** 상황입니다. 34631861765가 긴 쪽
계보 B를 복원했기에 망정이지, 짧은 쪽을 복원했다면 계보 B의 13문제가 돈을 내고
결과까지 나온 채로 살아남은 기록 **바깥에** 남았을 것입니다.

### 문제는 합쳐지고, 금액은 더해집니다

같은 집합에 서로 다른 연산을 씁니다. 하나로 통일하면 반드시 틀립니다.

| | 맞는 계산 | 틀린 계산 |
|---|---|---|
| 커버리지 | 합집합 → **150** | 더하기 → 195 (있지도 않은 진도) |
| 금액 | 더하기 → **$76.7194** | 중복 제거 → $62.3328 (제공자는 두 번 청구함) |

그리고 **한 계보의 금액은 그 계보의 마지막 구간에서만 읽습니다.** 이어받은
구간의 기록은 앞 구간의 원장까지 넣어 만들기 때문에 물려받은 문제의 금액을
이미 담고 있습니다. 구간들을 더하면 물려받은 부분이 구간 수만큼 겹칩니다.
고정 시험은 `tests/test_a_round_that_solved_a_task_twice_still_covers_it_once.py`
입니다.

### 두 번 푼 45문제는 두 번 다 같게 끝났나

커버리지에서 한 번만 세는 것과 **두 답이 같았다**는 것은 다른 말입니다. 45문제는
두 계보가 각각 처음부터 풀었으므로 답이 두 개 있고, 그 둘을 맞춰볼 수 있습니다.
`round_state.json`의 `duplication.outcome_when_solved_again`이 그 대조입니다.

**45문제 중 38개(84.4%)가 두 번 다 같게 끝났고, 7개가 달랐습니다.**

| 첫 번째(계보 A) | 두 번째(계보 B) | 문제 수 |
|---|---|---|
| 성공 | 성공 | **29** |
| 요금 거절 | 요금 거절 | 6 |
| 콘텐츠 필터 | 콘텐츠 필터 | 3 |
| 요금 거절 | **성공** | 2 |
| 요금 거절 | **콘텐츠 필터** | 2 |
| 콘텐츠 필터 | **성공** | 1 |
| 콘텐츠 필터 | **turn_failed** | 1 |
| 성공 | **전송 오류** | 1 |

달라진 7개는 4·7·11·20·39·41·44번입니다. **성공/실패만 보면 4개만 달라 보입니다** —
요금 거절이 콘텐츠 필터로 바뀐 두 개와 콘텐츠 필터가 `turn_failed`로 바뀐 하나는
양쪽 다 `error`라서 상태만 세면 "같게 끝났다"로 보입니다. 그래서 이 대조는
상태가 아니라 **실패 사유 단위**로 합니다. 요금 거절은 실행 환경 결함이고
콘텐츠 필터는 벤치마크 결과인데, 둘을 `error` 하나로 합치면 성격이 정반대인
두 사건이 같은 칸에 들어갑니다.

**7개 중 모델 실력이 바뀐 것은 하나도 없습니다.** 전부 요금 거절 · 콘텐츠 필터 ·
전송 오류 · 성공 사이를 오갔습니다.

#### 콘텐츠 필터는 개수만 같고 대상이 다릅니다

양쪽 다 45문제 중 **5개**가 필터로 끝났습니다. 개수만 보면 안정적으로 보이는데,
**같은 문제는 3개뿐**입니다.

| | 문제 번호 |
|---|---|
| 계보 A | 9 · 20 · 30 · 34 · 39 |
| 계보 B | 4 · 9 · 30 · 34 · 41 |
| 두 번 다 필터 | **9 · 30 · 34** |

A에서 필터였던 20·39번은 B에서 각각 `turn_failed`와 **성공**이 됐고, B에서
필터였던 4·41번은 A에서 **요금 거절**이었습니다. 즉 필터 판정은 같은 문제를
다시 물었을 때 **그대로 나오지 않습니다.**

그래도 **어느 쪽도 고치지 않습니다.** 필터를 우회하지 않았고 문제를 바꾸지도
않았습니다. 두 계보의 결과를 각자의 기록에 그대로 둡니다. 여기서 말하는 것은
"필터 결과가 틀렸다"가 아니라 **"한 번 본 필터 결과를 그 문제의 확정된 성질로
읽으면 안 된다"**입니다.

#### 44번은 결과물이 버려진 계보에만 있습니다

달라진 7개 중 **성공에서 실패로 간 유일한 문제**입니다. 계보 A에서 성공해 파일을
남겼고, 계보 B에서 전송 오류로 끝났습니다. 발행은 살아남은 계보에서 나오므로
**44번은 결과물이 없는 실패로 발행됩니다** — 그 결과물이 허브에 실제로
올라가 있는데도 그렇습니다. 4구간 시점에 허브의 결과물이 75문제분인데 B의
성공이 74개였던 이유가 이것입니다. B의 성공 수는 구간마다 늘어나므로(5구간
기준 104) 그 두 숫자를 지금 값으로 갱신해 읽지 마세요 — 변하지 않는 것은
**A만 닿은 결과물이 하나 더 있다**는 쪽입니다.

지금 당장 깨지는 것은 없고, 이것은 **채점 단계에서 결정할 일**입니다. 다른
계보에서 나온 결과물을 살아남은 기록에 옮겨 붙이면 그 문제만 다른 실행 조건의
답이 되므로, 옮기는 것도 안 옮기는 것도 그냥 고르면 안 됩니다. 여기서는 사실만
적어 둡니다.

#### 같은 45문제에 두 번 낸 돈

| | 턴 | 그중 인프라 재시도 | 되짚은 금액 |
|---|---|---|---|
| 계보 A | 88 | 43 | **$14.3866** |
| 계보 B | 78 | 33 | **$13.9905** |
| 두 번 낸 합 | | | **$28.3771** |

회차 전체 $76.7194의 **37.0%가 두 번 푼 45문제에 나갔습니다.** 그리고 계보 A가
단독으로 커버한 문제는 **0개**이므로, **A의 $14.3866은 전부 나중에 다시 푼
문제에 나갔습니다** — 진도를 한 문제도 사지 못한 지출입니다.

두 금액 다 **하한**입니다. 양쪽 각각 2문제씩 토큰이 측정되지 않아 금액이
비어 있고, 빈 자리는 0으로 채우지 않습니다. 그리고 위 "턴"은 **원장 한 줄**이지
모델 요청 한 번이 아닙니다.

#### 이걸 재현성 실험으로 읽으면 안 됩니다

45문제가 두 번 풀린 것은 **반복을 설계해서가 아니라 디스패치 사고**입니다.
두 계보는 `batch-runner` 소스 개정판이 서로 다릅니다(A `3096e4d0`, B `2f2fda42`).
실행 조건이 실제로 같았는지 세 군데를 확인했습니다:

| 무엇 | 확인 결과 |
|---|---|
| 실험 YAML | 차이가 주석뿐이고 **파싱 결과가 동일** |
| `core/codex_runner.py` | 요금 거절의 종류를 적는 **관측용 필드 추가**. 제어 흐름에서 읽는 곳 없음 |
| `step2_run_inference.py` | 이어받기 경로의 가드 추가. 이 실험은 이어받기가 꺼져 있어 **작동하지 않음** |

그래서 모델 호출 조건은 실질적으로 같았다고 보지만, **같았다고 단정하지
않습니다.** 위 84.4%를 이 모델의 재현율로 인용하려면 이 단서가 함께 가야
합니다. 표본도 45문제 한 번씩이고, 그중 상당수가 요금 거절이라 모델이 아니라
배포 사정에 좌우된 결말입니다.

### 금액이 두 가지인 이유

기록에는 돈 항목이 둘 있고, 둘은 바꿔 쓸 수 없습니다.

| 항목 | 뜻 | 이 회차의 값 |
|---|---|---|
| `model_cost_usd` | 제공자가 실제로 청구한 금액 | **살아남은 기록 150줄 전부 모름.** 하나도 안 채워져 있습니다 |
| `derived_cost_usd_from_measured_tokens` | 측정된 토큰을 확정 단가표로 계산한 금액 | 150문제 중 **147문제**에 값이 있음 |

영수증(`cost_receipt_status`)은 150줄 전부 `partial`이고 사유는
`call_reachability_unknown` 하나입니다. **단가표에 이 배포가 없어서가
아닙니다** — 배포 이름은 `gpt-5.4`이고 단가표에 있습니다. 코덱스 하네스가
자기가 보낸 요청을 열거하지 못해서입니다. 고칠 방법이 다릅니다: 단가가 없는
것은 줄 하나 추가하면 되지만, 셀 수 없는 요청은 그렇게 안 됩니다.

그래서 금액은 영수증이 아니라 **원장을 직접 계산해서** 나옵니다. 이 회차
네 구간의 원장에는 줄이 **356개** 있고, 그중 **317개**에 값이 매겨져
$76.719386이 나왔습니다.

#### 원장 356줄은 "모델을 356번 불렀다"가 아닙니다

`round_state.json`의 필드 이름은 `calls_total`이지만, 코덱스 경로에서 원장 한
줄은 **턴 하나**입니다. `core/codex_runner.py`가 그렇게 적어 두었습니다 —
"One receipt per turn, not per model request." 코덱스는 한 턴 안에서 모델을
몇 번이든 스스로 부르고, SDK는 그 횟수를 알려주지 않습니다.

| | 셀 수 있음 | 값 |
|---|---|---|
| 턴 | 예 | **356** (첫 턴 195 + 인프라 재시도 161) |
| 정산된 턴 | 예 | **317** (전부 토큰이 측정됨) |
| 실제 모델 요청 | **아니오** | **317 이상**, 정확한 값은 셀 수 없음 |

그래서 이 회차를 말할 때 "호출 356건"이 아니라 **"턴 356번"**이라고 적습니다.
`call_reachability_unknown`이 말하는 미확정이 정확히 이것입니다.

#### 이 사유는 "요청이 안 나갔다"는 뜻이 아닙니다 — 오히려 반대입니다

읽는 순서를 거꾸로 하기 쉬운 자리라 적어 둡니다. 원장을 열어 보면 이렇습니다.

| 원장의 줄 상태 | 줄에 저장된 `missing_reasons` |
|---|---|
| `settled` (토큰이 측정된 턴) 317개 | `["call_reachability_unknown"]` |
| `reserved` (토큰을 모르는 턴) 39개 | `[]` — **비어 있음** |

`core/codex_cost.py`가 **정상적으로 값이 매겨진 턴에도** 이 사유를 붙이기
때문입니다(`CODEX_STRUCTURAL_REASONS`). 턴 안의 요청 수를 셀 수 없다는 사실은
계산이 잘 되든 안 되든 그대로이기 때문입니다. `reserved` 쪽은 줄에 저장된
사유가 없고, 영수증을 만들 때 `core/cost_receipts.py`가 따로 붙입니다.

그래서 **"사유가 붙었으니 모델에 닿지 못했다"로 읽으면 틀립니다.** 오히려 이
회차에서 그 사유가 붙은 317개는 전부 토큰이 측정된, 즉 답이 돌아온 턴입니다.
기록의 문장이 자기 줄을 부정하지 못하게 막는 고정 시험이
`tests/test_a_run_record_note_may_not_deny_its_own_row.py`이고, 판정 근거로
`calls_settled`·`output_tokens`·`codex_items_seen`을 봅니다.

값을 못 매긴 문제는 **5개**입니다. 호출은 나갔는데 토큰 수가 원장에 없는
경우이고, 계보 A에 2개·계보 B에 3개인데 **다섯 다 서로 다른 문제**입니다.

| 계보 | 문제 | 실패 종류 |
|---|---|---|
| A | 30번 `1bff4551`, 39번 `2d06bc0a` | `content_filter` |
| B | 20번 `11e1b169`, 44번 `36d567ba`, 125번 `8c823e32` | `turn_failed`, `transport_error`, `transport_error` |

그래서 **살아남은 기록(150문제) 안에서 값이 빈 문제는 3개**이고, 회차 전체로
돈을 못 매긴 자리가 5군데입니다. 이 둘을 "150문제 중 5문제"로 합쳐 적으면
틀립니다 — A의 30·39번은 B에서 값이 매겨져 있습니다.

빈 자리는 **0으로 채우지 않습니다.** 0은 "안 썼다"이고 지금 상태는
"얼마인지 모른다"입니다.

## 여러 기록의 비용만 합칠 때

`derive_run_cost.derive()`에 **원장을 한꺼번에** 넘기면 됩니다. 구간마다 따로
계산해 손으로 더할 필요가 없습니다.

```python
from derive_run_cost import derive
derive([legA_ledger, legB3_ledger, legB4_ledger, legB5_ledger])
# -> 턴 356, 금액 $76.7194, 문제 150
```

이게 이 회차의 **중복 없는 집계**입니다. 문제는 합쳐지고(45+58+44+48이 아니라
150), 금액은 더해집니다 — 겹친 문제는 두 번 낸 돈이 한 줄에 합산됩니다. 두
성질이 다른 이유는 간단합니다: **커버리지는 두 번 세면 안 되고, 지출은 두 번
나갔기 때문입니다.**

원장들의 가격표 지문이 서로 다르면 `derive()`는 합치지 않고
`DerivationRefused`를 냅니다. 단가가 바뀐 뒤의 실행과 그 전의 실행을 한 숫자로
만들지 않기 위해서입니다. 실행이 기록한 지문이 지금 저장소에 있는 가격표와
다를 때도 같은 이유로 거절합니다 — 실행이 본 적 없는 단가로 그 실행의 금액을
매기면 다른 요금제의 숫자가 나오기 때문입니다. 그래서 **실행이 도는 중에는
단가표를 고치면 안 됩니다.** 고치면 그 실행의 비용은 영구히 계산 불가가 됩니다.

## 채점을 어떻게 할지는 채점 전에 정해 둡니다 — `grading_design.md`

이 폴더에는 기록만 있는 것이 아니라 **아직 하지 않은 일에 대한 약속**도
하나 있습니다. [`grading_design.md`](./grading_design.md)입니다.

채점 설정은 YAML 한 장인데, 거기 적는 `expected_task_count` 한 줄이 분모를
정합니다. 104라고 적으면 "104문제 중 몇 점"이 되고 220이라고 적으면 "220문제 중
몇 점"이 됩니다. **같은 채점 결과인데 두 숫자가 다르게 나옵니다.** 그래서
결과를 보기 전에 정해서 적어 둡니다 — 나중에 정하면 유리한 쪽을 고르게 됩니다.

그 문서가 미리 박아 둔 것은 이 다섯입니다.

- **분모는 220으로 고정합니다.** 결과물이 없는 문제는 판정 호출이 0회로
  끝나므로, 분모를 결과물이 있는 문제 수에서 220으로 넓히는 데 드는 추가
  비용이 없습니다(5구간 기준 104 → 220, 늘어나는 116문제 전부 0회).
- **판정자 잡음은 0.4854%p로 실측돼 있습니다**(같은 답안 30문제 3회 반복).
  전체 평균 차이가 약 0.7%p 안쪽이면 그것은 차이가 아니라 잡음입니다.
- **이 대조는 인과를 가르지 못합니다.** exp003과 exp035 사이에서 실행 방식·
  모델·배포 세 축이 함께 움직이고, **채점기까지 하면 넷**입니다 — exp003의
  커밋된 점수는 그 뒤로 세 번 고쳐지기 전의 채점기가 낸 값입니다.
- **0점과 0회는 다릅니다.** 결과물이 있는데 판정 호출이 0회인 문제가 나오면
  그 개수를 점수와 함께 반드시 적습니다. 빼고 평균 내지 않습니다.
- **채점 전에 예측을 적어 뒀고, 그 예측은 틀렸습니다.** "74개 전부 판정에
  닿고 0회는 0개"라고 적었는데, 채점기의 선택 단계를 **돈 안 들이고 그대로
  돌려 보니 5구간 결과물 104개 중 98개가 닿고 6개가 막혔습니다.** 막힌 6개는
  모델이 못 푼 것이 아니라 **채점기가 어느 파일을 볼지 고르지 못한 것**이고,
  여섯 다 같은 사유(`format_variant_no_match`)입니다. 그중 넷은 과제 지시문·
  산출물 설명·채점 항목 어디에도 요구 확장자가 없어서 **고를 기준 자체가
  없고**, 나머지 둘은 반대로 **요구한 형식(`.zip` `.pdf`)을 두 개 이상
  내서** 그중 하나를 못 고릅니다. 지금 고치지 않습니다 — 채점 도중에 채점기를 바꾸면 exp003과의
  비교가 또 한 칸 어긋나기 때문입니다.
  **98과 6은 34657037472까지의 결과물 104개로 잰 값이고, 구간이 더 돌면 다시
  재야 합니다.**

## 채점보다 먼저 할 일이 하나 있습니다 — `publication_landing.md`

마지막 구간이 끝나면 워크플로가 **PR을 하나 자동으로 엽니다.** 그 안에는
`report.md` 한 장만 들어가고, 그것만으로도 대시보드는 그 실험을 읽어야 하는
대상으로 칩니다. 나머지 데이터는 HuggingFace에서 받아 오게 되어 있습니다.

그런데 `codex_foundry` 방식으로 돌린 실험은 **허브에 올라간 적이 한 번도
없습니다.** 2026-09-12에 세 개(exp033·exp034·exp035) 다 눌러 봤고 전부
404였습니다. 같은 자리에서 exp003과 exp027은 200입니다.

그래서 **업로드가 실패한 채로 그 PR이 열리면 Pages 검사가 빨갛게 뜹니다.**
병합한 뒤에 조용히 깨지는 것이 아니라 PR에서 먼저 걸립니다. 실제로 그
상태를 만들어 돌려 봤고, 종료 코드 1로 섰습니다.

이미 있는 검사 둘은 이걸 못 막습니다 — 둘 다 `publication_plan`을 보는데,
그 값은 `dry_run` 하나로만 갈리는 **"올리라고 시켰다"는 기록**이지 "올라갔다"는
기록이 아니기 때문입니다. 막는 것은 그 둘이 아니라 PR에서 도는 Pages
`validate` 잡입니다.

**함정은 그다음입니다.** 오류 문구가 재시도를 먼저 권하는데, 404는 재시도
대상이 아니라서 몇 번을 돌려도 그대로입니다. 같은 문구가 권하는 다른 하나는
"폴더를 지우라"인데, 그러면 220문제를 끝까지 돌린 실험이 대시보드에서
사라집니다.

[`publication_landing.md`](./publication_landing.md)에 눌러 볼 주소 한 줄과,
404였을 때 무엇을 넣어야 하는지를 적어 두었습니다. 복구에는 모델 호출이
0이고, exp034가 이미 같은 방법으로 복구돼 있습니다.
