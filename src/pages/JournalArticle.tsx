import { useEffect } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clock3,
  ExternalLink,
  FlaskConical,
  Moon,
  Sun,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTheme } from '../contexts/ThemeContext'
import NoteComparisonChart from '../components/notes/NoteComparisonChart'
import NoteHeroVisual from '../components/notes/NoteHeroVisual'
import { useReports } from '../hooks/useReports'
import { useRuntimeNote } from '../hooks/useRuntimeNote'
import { useIntegrityNote } from '../hooks/useIntegrityNote'
import { usePerceptionNote } from '../hooks/usePerceptionNote'
import { useSuccessNote } from '../hooks/useSuccessNote'
import {
  selectPromptComplexityBenchmark,
  type PromptComplexityBenchmarkRow,
  type PromptComplexityBenchmarkSelection,
} from '../lib/promptComplexityBenchmark'
import {
  selectRuntimeNoteBenchmark,
  type RuntimeNoteBenchmarkSelection,
} from '../lib/runtimeNoteBenchmark'
import {
  selectIntegrityNoteBenchmark,
  type IntegrityNoteSelection,
} from '../lib/integrityNoteBenchmark'
import {
  selectPerceptionBenchmark,
  type PerceptionSelection,
} from '../lib/perceptionNoteBenchmark'
import {
  selectSuccessNoteBenchmark,
  type SuccessBenchmarkSelection,
} from '../lib/successNoteBenchmark'
import {
  getJournalArticle,
  journalArticles,
  journalTerms,
  lensLabels,
  type JournalArticle as JournalArticleData,
  type JournalBackground,
  type JournalEvidence,
  type JournalLens,
} from '../data/journal'
import { getExperimentHref, isExternalExperimentHref } from '../data/journalLinks'
import { validateJournalCitations } from '../lib/journalCitations'

const lensStyles: Record<JournalLens, string> = {
  experiment: 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20',
  engineering: 'text-blue-700 dark:text-blue-300 bg-blue-500/10 border-blue-500/20',
  task: 'text-amber-700 dark:text-amber-300 bg-amber-500/10 border-amber-500/20',
  domain: 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20',
}

type ReadyPromptBenchmark = Extract<PromptComplexityBenchmarkSelection, { status: 'ready' }>
type ReadyRuntimeBenchmark = Extract<RuntimeNoteBenchmarkSelection, { status: 'ready' }>
type ReadyIntegrityBenchmark = Extract<IntegrityNoteSelection, { status: 'ready' }>
type ReadyPerceptionBenchmark = Extract<PerceptionSelection, { status: 'ready' }>
type ReadySuccessBenchmark = Extract<SuccessBenchmarkSelection, { status: 'ready' }>

const formatSigned = (value: number, suffix: string) => `${value > 0 ? '+' : ''}${value.toFixed(1)}${suffix}`
const citationAnchorId = (prefix: string, evidenceId: string) => `citation-${prefix}-${evidenceId}`
const evidenceAnchorId = (evidenceId: string) => `evidence-${evidenceId}`

function InlineCitations({
  evidenceIds,
  prefix,
  evidenceLookup,
}: {
  evidenceIds?: string[]
  prefix: string
  evidenceLookup: Map<string, { source: JournalEvidence; index: number }>
}) {
  if (!evidenceIds?.length) return null
  return (
    <sup className="ml-1 inline-flex gap-0.5 align-super font-mono text-[9px] leading-none">
      {evidenceIds.map((evidenceId) => {
        const evidence = evidenceLookup.get(evidenceId)
        if (!evidence) return null
        return (
          <span
            key={evidenceId}
            id={citationAnchorId(prefix, evidenceId)}
            className="inline-block scroll-mt-24"
          >
            <a
              href={`#${evidenceAnchorId(evidenceId)}`}
              data-citation-id={evidenceId}
              aria-label={`근거 ${evidence.index + 1}: ${evidence.source.label}`}
              title={evidence.source.label}
              className="text-emerald-700 dark:text-emerald-400 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-600 dark:hover:text-emerald-300"
            >
              [{evidence.index + 1}]
            </a>
          </span>
        )
      })}
    </sup>
  )
}

function resolvePromptComplexityArticle(article: JournalArticleData, benchmark: ReadyPromptBenchmark) {
  const baseline = benchmark.rows[0]
  const headless = benchmark.rows[benchmark.rows.length - 1]
  const completedDifference = baseline.successCount - headless.successCount
  const qaDifference = Math.abs(baseline.avgQaScore - headless.avgQaScore)

  return {
    metrics: [
      { value: `${baseline.successRatePct.toFixed(1)}%`, label: `${baseline.condition} 완료율` },
      { value: formatSigned(benchmark.completionDeltaPctPoints, '%p'), label: `${baseline.shortId} 대비 ${headless.shortId}`, note: 'success_count / total_tasks 기준' },
      { value: `${baseline.avgQaScore.toFixed(2)} ≈ ${headless.avgQaScore.toFixed(2)}`, label: `${baseline.shortId} ↔ ${headless.shortId} Self-QA` },
    ],
    hero: article.hero ? {
      ...article.hero,
      caption: `report summary 기준 완료 작업은 ${benchmark.rows.map((row) => `${row.shortId} ${row.successCount}/${row.totalTasks}`).join(', ')}였다. Self-QA는 ${benchmark.rows.map((row) => row.avgQaScore.toFixed(2)).join(' → ')}로 움직였다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      data: benchmark.rows.map((row) => ({
        label: `${row.shortId} ${row.condition}`,
        primary: row.successRatePct,
        secondary: row.avgQaScore,
      })),
    } : undefined,
    sections: article.sections.map((section) => section.benchmarkNarrative === 'prompt-complexity-results' ? {
      ...section,
      paragraphs: [
        `완료율은 ${benchmark.rows.map((row) => `${row.condition} ${row.shortId} ${row.successCount}/${row.totalTasks}, ${row.successRatePct.toFixed(1)}%`).join(' · ')}였다. 관찰된 완료 수는 순서대로 ${benchmark.rows.map((row) => `${row.successCount}개`).join(', ')}였다.`,
        `Self-QA는 ${benchmark.rows.map((row) => row.avgQaScore.toFixed(2)).join(' → ')}로 움직였다. ${headless.shortId}는 ${baseline.shortId}보다 ${completedDifference}개를 덜 완료했지만, 점수가 남은 결과의 평균 자기평가는 ${qaDifference.toFixed(2)}점 차이였다. 완료율만 보면 악화였고 Self-QA만 보면 거의 회복이었다.`,
      ],
    } : section),
  }
}

function resolveRuntimeArticle(article: JournalArticleData, benchmark: ReadyRuntimeBenchmark) {
  const firstRound = benchmark.exp026.recoveryRounds[0]
  const secondRound = benchmark.exp026.recoveryRounds[1]
  const policy = benchmark.currentPolicy
  const incident = benchmark.incident

  return {
    metrics: [
      { value: String(benchmark.exp026.totalTasks), label: '서로 다른 실제 업무', note: undefined },
      { value: `${policy.job_timeout_minutes}분`, label: 'workflow job cap', note: undefined },
      { value: `약 ${incident.approx_minute}분`, label: `${incident.policy.step_timeout_minutes}분 step hard stop`, note: undefined },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `사건 당시 ${incident.policy.step_timeout_minutes}분 step hard timeout과 수정 후 ${policy.watchdog_minutes}분 watchdog, ${policy.step_timeout_minutes}분 step ceiling, ${policy.job_timeout_minutes}분 job cap 비교`,
      caption: `사건 당시 ${incident.policy.step_timeout_minutes}분 step hard stop에서 ${incident.event}이 발생했다. 수정 후 condition_a 경로는 ${policy.watchdog_minutes}분 watchdog, ${policy.step_timeout_minutes}분 step ceiling, ${policy.job_timeout_minutes}분 job cap으로 분리됐다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `첫 round는 ${firstRound.attempted}개 중 ${firstRound.recovered}개를 회복했고, 두 번째 round는 ${secondRound.attempted}개 중 ${secondRound.recovered}개를 회복했다.`,
      data: benchmark.exp026.recoveryRounds.map((round) => ({
        label: `Round ${round.round}`,
        primary: round.recovered,
        secondary: round.stillFailed,
      })),
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'runtime-incident') {
        return {
          ...section,
          paragraphs: [
            `GDPVal의 ${benchmark.exp026.totalTasks}개 작업은 짧은 문서 작성부터 스프레드시트 계산, 프레젠테이션, 코드와 미디어 처리까지 섞여 있다. 한 작업의 평균 시간만 보고 전체 실행 시간을 예상하면 긴 꼬리 작업이 사라진다.`,
            `${incident.experiment_id}의 resume round는 당시 ${incident.policy.step_timeout_minutes}분 step hard timeout에 닿아 약 ${incident.approx_minute}분 지점에서 ${incident.event}로 끝났다. job cap까지 남은 시간이 있었지만, 프로세스가 강제 종료되어 마지막 상태를 다음 실행으로 넘기지 못했다.`,
          ],
          callout: `여기서 ${policy.job_timeout_minutes}분은 GitHub Actions 전체에 보편적으로 적용되는 규칙이라는 뜻이 아니라, 이 기록의 workflow와 runner에서 작동한 job cap을 가리킨다.`,
        }
      }
      if (section.benchmarkNarrative === 'runtime-policy') {
        return {
          ...section,
          paragraphs: [
            `중단 사건 뒤 Resume Round에도 watchdog이 들어갔고 step ceiling은 ${incident.fix.step_timeout_before_minutes}분에서 ${incident.fix.step_timeout_after_minutes}분으로 넓어졌다. 현재 workflow의 condition_a 경로에서 watchdog은 기본 ${policy.watchdog_minutes}분이며, step timeout까지 명목상 ${policy.step_timeout_headroom_minutes}분의 간격이 있다. 그러나 watchdog은 태스크 사이에서만 확인되고 job cap은 setup부터 계산되므로, 이 간격이 checkpoint upload나 relay dispatch 시간을 보장하지는 않는다. exp008과 exp010은 이 수정 전에 실행됐으므로 현재 정책의 결과로 읽지 않는다.`,
            '이 구조는 작업 실행과 workflow 수명을 분리했다. 한 번의 runner가 전체 실험을 소유하지 않고, 여러 runner가 동일한 실험 상태를 이어받을 수 있게 됐다.',
          ],
        }
      }
      if (section.benchmarkNarrative === 'runtime-results') {
        return {
          ...section,
          paragraphs: [
            `relay는 장시간 실행을 이어갈 수 있게 했지만 모든 실패를 해결하지는 않았다. ${benchmark.exp026.shortId} report에서 첫 resume round는 시도한 ${firstRound.attempted}개 작업 중 ${firstRound.recovered}개를 회복했고 ${firstRound.stillFailed}개를 남겼다. 두 번째 round는 ${secondRound.attempted}개 중 ${secondRound.recovered}개를 회복하고 ${secondRound.stillFailed}개를 남겼다.`,
            `최종 report는 ${benchmark.exp026.totalTasks}개 중 ${benchmark.exp026.successCount}개 success, ${benchmark.exp026.errorCount}개 명시적 실행 오류, ${benchmark.exp026.retriedCount}개 재시도를 기록한다. 복구 가능성은 높아졌지만 반복 시도가 남은 작업을 균일하게 해결하지는 못했다.`,
          ],
        }
      }
      return section
    }),
  }
}

function resolveIntegrityArticle(article: JournalArticleData, benchmark: ReadyIntegrityBenchmark) {
  const { before, after, observedGapPctPoints, successDifference } = benchmark
  const missingIdentityLabels = benchmark.interpretation.missing_execution_identities.join(', ')

  return {
    metrics: [
      { value: `${before.successRatePct.toFixed(1)}%`, label: `${before.shortId} 관측 완료율`, note: undefined },
      { value: `${after.successRatePct.toFixed(1)}%`, label: `${after.shortId} 관측 완료율`, note: undefined },
      { value: `${observedGapPctPoints.toFixed(1)}%p`, label: '관측 차이', note: '인과 효과 추정치 아님' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `${before.shortId} ${before.successRatePct.toFixed(1)}퍼센트와 ${after.shortId} ${after.successRatePct.toFixed(1)}퍼센트의 관측 차이 및 success 기록 규칙 변화`,
      caption: `${before.shortId}는 ${before.successCount}/${before.totalTasks}, ${after.shortId}는 ${after.successCount}/${after.totalTasks} success를 기록했다. 관측 차이는 ${observedGapPctPoints.toFixed(1)}%p이며 수정의 인과 효과 추정치가 아니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `${before.shortId}와 ${after.shortId} report snapshot의 관측 완료율이다. 두 실행 사이에서 success와 retry의 기록 규칙도 바뀌었다.`,
      data: benchmark.rows.map((row) => ({
        label: `${row.shortId} · ${row.date}`,
        primary: row.successRatePct,
      })),
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'integrity-observation') {
        return {
          ...section,
          paragraphs: [
            `${before.shortId} report는 ${before.successCount}/${before.totalTasks}, ${before.successRatePct.toFixed(1)}% 완료율을 기록했다. 같은 checked-in condition과 execution 설정의 ${after.shortId} report는 ${after.successCount}/${after.totalTasks}, ${after.successRatePct.toFixed(1)}%였다. 두 snapshot의 관측 차이는 ${observedGapPctPoints.toFixed(1)}%p, success 수 차이는 ${successDifference}개다.`,
            `함께 달라진 것은 숫자만이 아니다. ${benchmark.history.applied_at}의 PR #38 전후로 _AVAILABLE_FILES가 실제 실행 파일에 반영되는 방식과 determined QA failure가 기록되는 상태가 바뀌었다. 이 글은 관측값과 판정 규칙을 함께 보되, 하나를 다른 하나의 원인으로 단정하지 않는다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-available-files') {
        return {
          ...section,
          paragraphs: [
            '수정 전 subprocess runner는 reference 파일 목록을 `_AVAILABLE_FILES` 헤더로 조합했지만, 그보다 먼저 원본 `solution.py`를 디스크에 썼다. 메모리의 문자열은 바뀌어도 subprocess가 읽는 파일은 다시 저장되지 않았다.',
            '수정 후에는 헤더가 붙은 코드를 실행 전에 다시 기록했다. 이 fix는 약속한 실행 환경과 실제 실행 파일을 일치시킨다. 다만 그 변화가 각 task의 성공률을 어느 방향으로 얼마나 움직였는지는 paired 결과 없이 배분할 수 없다.',
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-qa-failed') {
        return {
          ...section,
          paragraphs: [
            '수정 전에도 `qa_failed`는 재시도 가능한 상태 목록에 있었다. 그러나 Self-QA 점수가 기준 미달인 채 재시도를 소진했을 때 `best_result`의 상태를 바꾸지 않아 determined QA failure가 success로 남을 수 있었다.',
            `수정 후에는 그 경우를 qa_failed로 기록해 resume 대상과 summary에 드러냈다. 단, QA API나 parse가 실패해 판정 자체가 undetermined인 경우는 의도적으로 success에 남는다. report summary만 보면 ${before.shortId}의 success·명시적 error 이외 잔여 상태는 ${before.residualCount}개, ${after.shortId}는 ${after.residualCount}개지만, 이 잔여 수를 모두 qa_failed라고 부르지는 않는다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-comparison') {
        return {
          ...section,
          paragraphs: [
            `두 experiment YAML의 data filter, condition_a, execution projection은 같다. 모델은 ${before.model}, mode는 ${before.executionMode}, task 수는 ${before.totalTasks}개다. 그래서 두 관측값을 같은 계열의 서로 다른 측정 세대로 놓을 수는 있다.`,
            `그러나 ${missingIdentityLabels}가 report에 남아 있지 않다. 실행 날짜와 환경도 다르고 seed는 고정되지 않았다. 따라서 ${observedGapPctPoints.toFixed(1)}%p를 모델 회귀나 PR #38의 순수 효과라고 부르는 것은 증거 범위를 넘는다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-decision') {
        return {
          ...section,
          paragraphs: [
            '이후 비교에서는 모델·프롬프트·reasoning뿐 아니라 runner와 상태 판정 세대도 조건으로 기록한다. success의 정의가 바뀐 경계에는 pinned code와 적용일을 함께 남긴다.',
            '과거 결과를 지우지 않는다. 대신 어떤 규칙 아래 생성됐는지를 표시하고, 재현에 필요한 실행 정체성이 없으면 인과 문장을 멈춘다. 낮은 수치를 좋다고 부르는 대신, 무엇을 측정했는지 더 정확히 말하는 쪽을 택한다.',
          ],
        }
      }
      return section
    }),
  }
}

function resolvePerceptionArticle(article: JournalArticleData, benchmark: ReadyPerceptionBenchmark) {
  const { exp011, exp012, exp026, architecture, interpretation } = benchmark
  const exp012Audio = architecture.exp012.preprocessors[0]
  const exp026Video = architecture.exp026.preprocessors[1]
  const total = exp011.information.total
  const formatDay = (date: string) => {
    const [, month, day] = date.split('-').map(Number)
    return `${month}월 ${day}일`
  }
  const formatSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}초`
  const formatModel = (model: string) => model.replace(/^gpt/, 'GPT')
  const stepNames: Record<string, string> = { audio: '소리', video: '영상' }
  const successSequence = benchmark.rows.map((row) => row.information.success)
  const stepSequence = benchmark.rows.map((row) => row.perceptionPaths.length)
  const missingRecordNames: Record<string, string> = {
    execution_git_sha: '실행한 코드의 버전',
    input_dataset_revision: '과제 데이터의 버전',
    azure_model_revision: 'Azure 모델의 버전',
    runner_environment_identity: '실행 서버의 환경',
  }
  const missingRecords = interpretation.missing_execution_identities
    .map((identity) => missingRecordNames[identity] ?? identity)
    .join(', ')
  // Counted from the task catalog and the pinned report tables, which this page
  // does not load. perception-note.test.mjs counts them again from the
  // checked-in files, so a number that stops matching fails there.
  const audioTaskCount = 4
  const videoTaskCount = 1
  const passingScore = 5
  const sameRuleSuccess = [20, 19, 23]
  const audioTaskScores = [
    { task: '드럼 녹음에 맞춰 새 반주 만들기', scores: [6, 6, 6] },
    { task: '어긋난 색소폰 녹음의 위치를 맞춰 다시 섞기', scores: [6, 6, 6] },
    { task: '베이스의 틀린 음을 고쳐 다시 섞기', scores: [6, 6, 7] },
    { task: '컴퓨터 그래픽 회사의 홍보 영상 편집하기', scores: [3, 3, 6] },
  ]

  return {
    metrics: [
      { value: successSequence.join('→'), label: `${total}개 중 성공으로 기록된 과제`, note: '세 실험을 순서대로' },
      { value: stepSequence.join('→'), label: '듣거나 보는 단계의 수', note: '설정에 넣은 수이고 쓴 횟수가 아님' },
      { value: formatSeconds(exp026.information.avgLatencyMs), label: `${exp026.shortId}에서 과제 하나에 걸린 평균 시간`, note: [exp011, exp012].map((row) => `${row.shortId} ${formatSeconds(row.information.avgLatencyMs)}`).join(' · ') },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `세 실험을 나란히 놓은 그림. ${exp011.shortId}은 도구만 알려 주고 ${total}개 중 ${exp011.information.success}개 성공, ${exp012.shortId}는 소리를 듣는 모델을 더해 ${exp012.information.success}개 성공, ${exp026.shortId}은 소리와 영상을 모두 분석하고 샌드박스에서 돌려 ${exp026.information.success}개 성공`,
      caption: `카드마다 모델에게 더해 준 것과, 정보 산업 과제 ${total}개 중 "성공"으로 기록된 수를 적었습니다. 듣거나 보는 단계가 ${stepSequence.join('개, ')}개로 느는 동안 성공은 ${successSequence.join('개, ')}개였습니다. 모델과 실행 방식도 함께 바뀌었으므로, 단계를 늘려서 성공이 줄었다는 뜻은 아닙니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      title: `정보 산업 과제 ${total}개의 성공률과 자체 점검 점수`,
      description: `왼쪽부터 ${benchmark.rows.map((row) => row.shortId).join(', ')}입니다. 막대는 "성공"으로 기록된 비율로, ${benchmark.rows.map((row) => `${row.information.successRatePct.toFixed(1)}%`).join(', ')}입니다. 선은 모델이 자기 결과물에 10점 만점으로 매긴 점수의 평균으로, ${benchmark.rows.map((row) => `${row.information.avgQaScore.toFixed(2)}점`).join(', ')}입니다.`,
      data: benchmark.rows.map((row) => ({
        label: row.perceptionPaths.length ? row.perceptionPaths.map((step) => stepNames[step] ?? step).join('+') : '도구만',
        primary: row.information.successRatePct,
        secondary: row.information.avgQaScore,
      })),
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'perception-baseline') {
        return {
          ...section,
          paragraphs: [
            `${formatDay(exp011.date)}의 ${exp011.shortId}은 소리 파일을 여는 문제부터 풀려고 한 실험입니다. 그전에는 모델이 24비트로 녹음된 WAV 파일을 열다가 오류를 내는 일이 있었습니다. 그래서 소리, 영상, 문서를 다루는 도구를 실행 서버에 설치하고, 지시문에 도구 목록과 사용법을 적어 줬습니다.`,
            `그래도 모델이 소리를 들은 것은 아닙니다. 우리 프로그램은 과제에 엑셀이나 워드 파일이 딸려 있으면 내용을 글로 뽑아 모델에게 보여 줍니다. 소리 파일은 이름과 크기만 알려 주고, 미리 보기를 지원하지 않는다고 적어 넘겼습니다.`,
            `그런데도 정보 산업 과제 ${total}개 중 ${exp011.information.success}개가 "성공"으로 기록됐습니다. 모델이 자기 결과물에 매긴 자체 점검 점수(Self-QA)는 10점 만점에 평균 ${exp011.information.avgQaScore.toFixed(2)}점이었습니다. 이 숫자들은 실행 결과를 적은 것이고, 모델이 소리에서 무엇을 알아챘는지는 재지 않았습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-audio') {
        return {
          ...section,
          paragraphs: [
            `${formatDay(exp012.date)}의 ${exp012.shortId}에서는 소리를 들을 수 있는 모델 ${exp012Audio.deployment}를 함께 썼습니다. 과제에 소리 파일이 있으면 이 모델이 업무 지시와 소리를 먼저 받아, 들은 내용을 글로 적습니다. 그 글을 지시문 앞에 붙여 원래 모델에게 넘기는 방식입니다.`,
            `정보 산업 과제 ${exp012.information.total}개를 돌려 ${exp012.information.success}개가 성공했고, 자체 점검은 평균 ${exp012.information.avgQaScore.toFixed(2)}점이었습니다. 그런데 소리 파일이 딸린 과제는 ${total}개 중 ${audioTaskCount}개뿐입니다. 나머지 ${total - audioTaskCount}개는 듣는 모델을 부를 일이 없는 과제였습니다.`,
            `확인할 수 있는 것은 소리 파일이 있으면 듣는 모델을 부르도록 설정했다는 사실까지입니다. 실제로 몇 번 불렀고 어떤 답이 왔는지는 알 수 없습니다. 과제별 기록을 남기지 않았기 때문입니다.`,
            `설정 파일과 보고서가 서로 맞지 않는 곳도 있습니다. 설정 파일은 소리가 중요한 과제가 ${architecture.exp012.header_declared_audio_heavy_tasks}개라고 적었지만, 무엇을 센 숫자인지 설명이 없습니다. 작성일은 ${formatDay(architecture.exp012.config_created_at)}인데 보고서 날짜는 ${formatDay(exp012.date)}입니다. 보고서가 세계표준시를 써서 생긴 차이로 보이지만, 확인할 기록이 없어 그대로 적어 둡니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-sandbox') {
        return {
          ...section,
          paragraphs: [
            `${formatDay(exp026.date)}의 ${exp026.shortId}에서는 소리에 더해 영상을 보는 단계를 넣었습니다. 영상 하나에서 장면 ${exp026Video.frames_per_video}개, 전체에서 최대 ${exp026Video.max_total_frames}개를 뽑아 모델에게 보여 주고, 본 내용을 글로 적게 합니다. 과제 ${total}개 가운데 영상 파일이 딸려 이 단계를 쓸 수 있는 과제는 ${videoTaskCount}개였습니다.`,
            `바뀐 것은 더 있습니다. 모델을 ${formatModel(exp026.model)}로 바꿨고, 소리, 영상, 문서 같은 자료를 다루는 도구와 설명서 묶음(Skills)을 과제마다 최대 ${architecture.exp026.max_skills}개까지 골라 줬습니다. 코드는 서버에서 직접 실행하지 않고 샌드박스 안에서 돌렸습니다. 샌드박스를 쓸 수 없으면 예전 방식으로 넘어가지 않고 오류로 남기게 했습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-results') {
        return {
          ...section,
          heading: `성공 ${successSequence.join('개, ')}개를 그대로 비교할 수 없는 이유`,
          paragraphs: [
            `세 보고서의 숫자는 이렇습니다. 정보 산업 과제 ${total}개 가운데 성공은 ${benchmark.rows.map((row) => `${row.shortId} ${row.information.success}개(${row.information.successRatePct.toFixed(1)}%)`).join(', ')}입니다. 자체 점검 점수는 같은 순서로 평균 ${benchmark.rows.map((row) => `${row.information.avgQaScore.toFixed(2)}점`).join(', ')}입니다.`,
            `성공 수만 보면 듣고 보게 할수록 나빠진 것 같지만, "성공"의 기준이 중간에 바뀌었습니다. 3월에는 자체 점검이 기준인 ${passingScore}점에 못 미쳐도 실행이 끝났으면 성공으로 남았습니다. 5월 17일에 프로그램을 고친 뒤로는 그런 과제를 "점검 탈락"으로 따로 적습니다.`,
            `${exp026.shortId}의 기준을 세 실험에 똑같이 적용해 다시 세면 성공은 ${sameRuleSuccess.join('개, ')}개입니다. 그래도 공평한 비교는 아닙니다. ${exp026.shortId}에서는 점검에서 떨어진 과제를 다시 돌릴 수 있었지만, 앞의 두 실험에서는 그러지 못했습니다.`,
            `과제 하나에 걸린 시간은 평균 ${benchmark.rows.map((row) => formatSeconds(row.information.avgLatencyMs)).join(', ')}였습니다. 이 시간은 소리와 영상을 분석한 뒤부터 잰 것이라, ${exp026.shortId}이 듣고 보느라 느려졌다고 할 수는 없습니다. 모델과 실행 방식이 함께 바뀌어서 무엇 때문인지는 가려낼 수 없습니다.`,
          ],
          callout: `같은 ${total}개 과제를 돌렸다고 해서 조건을 맞춘 비교가 되지는 않습니다. ${exp012.shortId}는 정보 산업 과제만 돌렸고, ${exp011.shortId}과 ${exp026.shortId}은 ${exp026.totalTasks}개를 모두 돌린 결과에서 떼어 냈습니다. 모델과 실행 방식도 달라서, 숫자의 차이를 듣기나 보기의 효과라고 할 수 없습니다.`,
        }
      }
      if (section.benchmarkNarrative === 'perception-failure') {
        return {
          ...section,
          paragraphs: [
            `성공하지 못한 과제는 ${exp012.shortId}에 ${total - exp012.information.success}개, ${exp026.shortId}에 ${total - exp026.information.success}개 있습니다. 모두 15초나 30초짜리 광고 영상을 만드는 과제이고, 소리 파일은 딸려 있지 않습니다. ${exp012.shortId}에서는 영상 편집 도구 MoviePy를 불러오지 못해 멈췄습니다. ${exp026.shortId}에서는 하나가 이 도구에 맞지 않는 값을 넘겨 멈췄고, 다른 하나는 자체 점검에서 4점을 받아 떨어졌습니다.`,
            `자료를 듣고 보는 것과 영상을 만들어 내는 것은 다른 일입니다. 듣고 보는 단계를 넣었다고 해서, 영상을 만드는 도구가 잘 돌아가는지, 결과 파일이 요청한 형식에 맞는지까지 확인된 것은 아닙니다.`,
            `정작 소리 파일이 딸린 과제 ${audioTaskCount}개는 세 실험에서 모두 "성공"이었습니다. 듣는 단계가 없던 ${exp011.shortId}에서도 그랬습니다. 그중 홍보 영상을 편집하는 과제는 ${exp011.shortId}과 ${exp012.shortId}에서 영상을 만들지 않고 계획 문서만 냈는데도 성공으로 기록됐습니다.`,
            `그래서 "성공"이라는 기록만으로는 모델이 소리를 제대로 들었는지 알 수 없습니다. 남은 숫자는 모델이 스스로 매긴 점수이고, 결과물을 따로 채점한 기록은 세 실험 모두 없습니다. 네 과제의 자체 점검 점수는 ${benchmark.rows.map((row) => row.shortId).join(', ')} 순서로 다음과 같습니다.`,
          ],
          points: audioTaskScores.map(({ task, scores }) => `${scores.map((score) => `${score}점`).join(' → ')}: ${task}`),
        }
      }
      if (section.benchmarkNarrative === 'perception-decision') {
        return {
          ...section,
          paragraphs: [
            `세 실험에는 남기지 않은 기록이 많습니다. 과제마다 듣는 모델을 실제로 불렀는지, 답이 왔는지, 모델이 그 답을 썼는지 알 수 없습니다. ${missingRecords}도 적어 두지 않았습니다. 무엇을 언제 바꿨는지는 변경 기록으로 되짚을 수 있지만, 그중 무엇 때문에 숫자가 달라졌는지는 짚을 수 없습니다.`,
            `그래서 7월 14일부터는 과제마다 듣는 모델을 불렀는지, 답이 몇 글자 돌아왔는지를 남깁니다. 모델이 그 답을 썼는지까지는 아직 적지 않습니다. 같은 날 돌린 exp027에는 소리 파일이 딸린 과제 ${audioTaskCount}개 모두 답이 돌아왔다고 적혀 있습니다. 다만 exp027도 듣는 단계를 켜 둔 실험이라, 껐을 때와 비교할 수는 없습니다.`,
            `설정에 적은 값이 실제로는 전달되지 않은 일도 이때 찾았습니다. ${exp026.shortId}의 설정 파일에는 모델이 오래 생각하지 않도록 추론 강도가 "낮음"으로 적혀 있습니다. 하지만 프로그램이 이 값을 빠뜨려서 모델은 기본값으로 돌았습니다.`,
            `듣는 단계를 켰을 때와 껐을 때의 비교는 12월에 시작했습니다. exp054에서 다른 모델인 gpt-6-astra로 소리 과제 ${audioTaskCount}개를 다시 돌렸는데, 기록을 보니 ${exp012Audio.deployment}가 소리 파일 7개 중 3개를 거절했습니다. 그래서 과제 2개는 아무 소리도 듣지 못한 채 진행됐습니다. 돌아온 답 4개 중 3개도 곡을 설명하기에는 너무 짧았습니다.`,
            `거절된 파일은 공개 데이터에서부터 뒷부분이 잘려 있었지만, 그것이 이유인지는 아직 모릅니다. 7월에는 같은 파일에 답이 돌아온 기록도 있어서, 이 글의 세 실험에서 어땠는지도 알 수 없습니다. 지금은 ${exp012Audio.deployment}가 서로 다른 소리를 구별할 수 있는지부터 작은 시험으로 확인하려 합니다. 2026년 12월 22일 현재 그 결과는 아직 없습니다.`,
          ],
        }
      }
      return section
    }),
  }
}

function resolveSuccessArticle(article: JournalArticleData, benchmark: ReadySuccessBenchmark) {
  const { report, workbook, briefing, interpretation } = benchmark
  const expectedCompanies = workbook.request.expected_company_count
  const missingCompanies = expectedCompanies - workbook.inspection.company_rows
  const coveragePct = (workbook.inspection.company_rows / expectedCompanies) * 100
  const missingPct = (missingCompanies / expectedCompanies) * 100
  const [asOfYear, asOfMonth, asOfDay] = workbook.request.as_of_date.split('-').map(Number)
  const statusNames = { success: '성공', qa_failed: '점검 탈락' } as const
  const workbookStatus = statusNames[workbook.observed.status]
  const briefingStatus = statusNames[briefing.observed.status]
  // The passing score is in exp026's settings file and the count is from its
  // report table; this page loads neither. success-note.test.mjs reads both
  // again from the checked-in files.
  const passingScore = 5
  const successAtPassingScore = 39

  return {
    metrics: [
      { value: `${report.successCount}/${report.totalTasks}`, label: '"성공"으로 기록된 과제', note: `성공률 ${report.successRatePct.toFixed(1)}%` },
      { value: `${workbook.inspection.company_rows}/${expectedCompanies}`, label: '엑셀에 실제로 들어 있던 회사', note: `부탁한 회사의 ${coveragePct.toFixed(1)}% · ${workbookStatus} 과제` },
      { value: interpretation.external_grade_available ? '채점함' : '미확인', label: '결과물의 실제 품질', note: '따로 채점한 기록 없음' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `금융 분석가의 과제 두 개를 비교한 그림. S&P 500 기업 엑셀은 ${workbookStatus}, 자체 점검 ${workbook.observed.self_qa_score}점, 회사 ${expectedCompanies}곳 중 ${workbook.inspection.company_rows}곳. 라틴아메리카 핀테크 발표 자료는 ${briefingStatus}, 자체 점검 ${briefing.observed.self_qa_score}점, 파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽. 따로 채점한 기록은 둘 다 없음`,
      caption: `엑셀은 제대로 열렸지만 회사 ${expectedCompanies}곳 중 ${workbook.inspection.company_rows}곳만 들어 있었습니다. 발표 자료는 파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽이 모두 열렸습니다. 두 결과물이 실제로 쓸 만한지는 아직 아무도 채점하지 않았습니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `10점 만점에 엑셀은 ${workbook.observed.self_qa_score}점, 발표 자료는 ${briefing.observed.self_qa_score}점입니다. ${passingScore}점 이상이면 "성공", 그 아래면 "점검 탈락"으로 기록됩니다.`,
      data: [
        { label: 'S&P 500 기업 엑셀', primary: workbook.observed.self_qa_score },
        { label: '핀테크 발표 자료', primary: briefing.observed.self_qa_score },
      ],
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'success-expectation') {
        return {
          ...section,
          paragraphs: [
            `${report.shortId}은 과제 ${report.totalTasks}개 중 ${report.successCount}개, ${report.successRatePct.toFixed(1)}%가 "성공"으로 기록된 실험입니다. 처음 이 숫자를 봤을 때 우리는 대부분의 결과물을 그대로 사람에게 넘겨도 되겠다고 생각했습니다.`,
            `그런데 같은 보고서에 마음에 걸리는 숫자가 있었습니다. 과제 ${report.retriedCount}개는 적어도 한 번 다시 돌린 것이었고, 모델이 자기 결과물에 매긴 자체 점검 점수(Self-QA)는 10점 만점에 평균 ${report.avgQaScore.toFixed(2)}점이었습니다. 성공은 많은데 모델 스스로의 평가는 높지 않았습니다.`,
            `"성공"의 기준을 다시 보니 이유를 알 수 있었습니다. 실행이 오류 없이 끝나면 자체 점검에서 ${passingScore}점만 받아도 성공입니다. 실제로 성공한 ${report.successCount}개 가운데 ${successAtPassingScore}개는 딱 ${passingScore}점이었습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-status') {
        return {
          ...section,
          paragraphs: [
            `${report.totalTasks}개를 모두 열어 볼 수는 없어서 조건이 비슷한 과제 두 개를 골랐습니다. 둘 다 금융·투자 분석가의 업무이고, 같은 모델이 같은 환경에서 만들었습니다. S&P 500 기업을 정리한 엑셀은 자체 점검에서 ${workbook.observed.self_qa_score}점을 받아 "${workbookStatus}"으로, 라틴아메리카 핀테크 시장을 소개하는 발표 자료는 ${briefing.observed.self_qa_score}점을 받아 "${briefingStatus}"으로 기록됐습니다.`,
            `확인할 질문은 세 가지로 정했습니다. 실행이 끝났는가, 파일이 열리는가, 부탁한 핵심 내용이 들어 있는가입니다. 전문가가 보기에 좋은 결과물인지는 답하지 않고 "모름"으로 남겼습니다. 이 실험의 결과물을 따로 채점한 기록이 없기 때문입니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-workbook') {
        return {
          ...section,
          paragraphs: [
            `첫 번째 과제는 이렇습니다. ${asOfYear}년 ${asOfMonth}월 ${asOfDay}일, 투자은행 분석가가 고객에게 줄 엑셀을 만듭니다. 인터넷에 공개된 자료로 S&P 500 기업 ${expectedCompanies}곳의 주가수익비율(P/E)과 시가총액 등을 채우고, 회사별, 업종별로 비교할 수 있게 정리해야 합니다.`,
            `결과 파일은 문제없이 열렸습니다. 시트가 ${workbook.inspection.sheet_count}개 있고, 제목 줄 고정과 필터도 되어 있었습니다. 하지만 들어 있는 회사는 중복 없이 ${workbook.inspection.unique_tickers}곳뿐이었고, 계산식 없이 값만 적혀 있었습니다. 업종도 엉뚱해서 마이크로소프트는 은행으로, 엔비디아는 제약 회사로 분류돼 있었습니다.`,
            `모델은 그 이유를 파일 안에 적어 뒀습니다. 첫 시트에 인터넷을 쓸 수 없어 임시 자료로 채웠다는 설명이 있고, 출처를 적는 시트에는 출처가 하나도 없었습니다. 실제로 우리는 샌드박스에서 인터넷을 막아 뒀습니다. 공개 자료를 모아 오라는 과제를 인터넷 없이 시킨 것입니다.`,
            `이번에는 자체 점검이 문제를 잡아냈습니다. 모델은 회사가 ${workbook.inspection.company_rows}곳뿐이라는 것, 업종 분류가 틀렸다는 것, 공개 자료 대신 임시 자료를 썼다는 것을 지적하고 ${workbook.observed.self_qa_score}점을 줬습니다. 그래서 이 엑셀은 성공 ${report.successCount}개에 들어가지 않았습니다.`,
          ],
          callout: `실행은 오류 없이 끝났고 파일도 제대로 열렸습니다. 그래도 부탁한 회사 ${expectedCompanies}곳 가운데 ${missingCompanies}곳, ${missingPct.toFixed(0)}%가 빠져 있었습니다.`,
        }
      }
      if (section.benchmarkNarrative === 'success-briefing') {
        return {
          ...section,
          paragraphs: [
            `두 번째 과제의 배경은 2023년 가을입니다. 투자은행 임원이 라틴아메리카에서 사업을 넓히려는 인터넷 기업 고객을 만날 때 쓸 자료입니다. 지역 경제, 기술·벤처 시장, 핀테크 시장을 약 ${briefing.request.approximate_slide_count}장으로 정리해 파워포인트와 PDF로 만들어 달라는 요청이었습니다.`,
            `파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽이 모두 열렸고 빈 페이지는 없었습니다. 요청한 세 주제도 차례로 들어 있어, 분량과 구성은 확인할 수 있었습니다. 하지만 출처가 충분한지, 어느 나라를 먼저 볼지에 대한 판단이 타당한지는 이 방법으로 알 수 없었습니다. 그래서 요청을 제대로 지켰는지는 "모름"으로 남겼습니다.`,
            `그런데 마지막 장에 이런 안내가 있습니다. 샌드박스에서 인터넷을 쓸 수 없어 최신 통계 대신 일반적인 시장 지식으로 썼고, 고객에게 보여 주기 전에 최근 투자 통계 같은 자료를 보태라는 내용입니다. 모델은 이 자료에 ${briefing.observed.self_qa_score}점을 주면서 문제점을 하나도 적지 않았고, 출처와 나라별 우선순위를 보태면 좋겠다는 제안만 남겼습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-interpretation') {
        return {
          ...section,
          paragraphs: [
            `성공으로 기록되면 결과물을 바로 넘겨도 된다는 처음 생각은 맞지 않았습니다. 그렇다고 성공한 ${report.successCount}개가 모두 나쁘다는 뜻은 아닙니다. 과제 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다.`,
            `우리가 확인한 것은 ${report.successRatePct.toFixed(1)}%라는 숫자만 보고 결과물을 넘길 수는 없다는 것까지입니다. 두 파일에서 알게 된 것은 세 가지입니다.`,
          ],
          points: [
            `"성공"으로 기록된 발표 자료에도, 고객에게 보여 주기 전에 보태야 할 자료가 남아 있었습니다.`,
            `파일이 열려도 내용은 빠져 있을 수 있습니다. 엑셀에는 회사 ${missingCompanies}곳이 없었습니다.`,
            `자체 점검은 도움이 되지만 채점을 대신하지 못합니다. 엑셀의 문제는 ${workbook.observed.self_qa_score}점으로 잡아냈고, 출처가 없는 발표 자료에는 ${briefing.observed.self_qa_score}점을 줬습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-decision') {
        return {
          ...section,
          paragraphs: [
            `문제가 모델에만 있지는 않았습니다. 실행, 파일, 내용, 품질은 서로 다른 질문인데 우리는 "성공" 한 칸에 모아 적었습니다. 인터넷이 필요한 과제를 인터넷 없이 시킨 것도 우리가 정한 조건이었습니다.`,
            `그래서 ${report.successRatePct.toFixed(1)}%는 "성공으로 기록된 비율"로만 남기고, 네 질문에는 따로 답하기로 했습니다. 7월 21일부터는 이 프로젝트의 GitHub 첫 화면에도 실행 완료, 파일 상태, 자체 점검, 외부 채점을 서로 다른 신호로 나눠 적었습니다.`,
            `마지막 질문인 품질에는 아직 답이 없습니다. 이 프로젝트에는 채점표에 맞춰 결과물을 따로 채점하는 단계가 있지만, 2026년 12월 22일 현재 ${report.shortId}을 채점한 기록은 저장소에 없습니다.`,
          ],
        }
      }
      return section
    }),
  }
}

function ExperimentDetailLink({
  experimentId,
  label,
  className,
}: {
  experimentId: string
  label: string
  className: string
}) {
  const href = getExperimentHref(experimentId)
  return isExternalExperimentHref(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {label} <ExternalLink className="h-3 w-3" />
    </a>
  ) : (
    <Link to={href} className={className}>
      {label} <ArrowRight className="h-3 w-3" />
    </Link>
  )
}

function BenchmarkDataSource({ rows, generated }: { rows: PromptComplexityBenchmarkRow[]; generated: string }) {
  return (
    <aside className="mb-10 border-y border-dash-border py-4 text-[11px]/[1.7] text-dash-text-secondary" aria-label="Benchmark data source">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">BENCHMARK DATA</span>
        <a
          href={`${import.meta.env.BASE_URL}generated/reports-index.json`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          reports-index.json <ExternalLink className="h-3 w-3" />
        </a>
        {rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} 상세`}
            className="inline-flex items-center gap-1 font-mono hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-2 text-dash-text-muted">
        측정값: reports-index.json report summary · 상세 페이지 상단과 동일 snapshot · 프롬프트 구조: experiment YAML{generated ? ` · index generated ${generated}` : ''}
      </div>
    </aside>
  )
}

function RuntimeDataSource({ benchmark }: { benchmark: ReadyRuntimeBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="Runtime evidence source">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">RUNTIME EVIDENCE</span>
        <a href={`${import.meta.env.BASE_URL}generated/runtime-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          runtime-note.json <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          reports-index.json <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/main/${benchmark.sources.workflow}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          workflow YAML <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/actions/runs/${benchmark.incident.action_run_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          incident run <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${benchmark.incident.workflow_commit}/${benchmark.sources.workflow}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          incident workflow <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${benchmark.incident.fix.commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          watchdog fix <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${benchmark.incident.source_record_commit}/CHANGELOG.md`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          incident record <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} · ${row.executionMode} · ${row.duration}`}
            className="inline-flex items-center gap-1 font-mono hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        290분 watchdog은 현재 workflow의 condition_a 경로 기준이다. duration은 실험 전체 경과시간이며, relay가 이어진 exp025·exp026에서는 한 job의 실행 시간과 같지 않다.
      </div>
    </aside>
  )
}

function IntegrityDataSource({ benchmark }: { benchmark: ReadyIntegrityBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  const history = benchmark.history
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="Integrity evidence source">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">INTEGRITY EVIDENCE</span>
        <a href={`${import.meta.env.BASE_URL}generated/integrity-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          integrity-note.json <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          reports-index.json <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${history.parent_commit}/batch-runner/core/subprocess_runner.py`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          pre-fix runner <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.core_fix_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          core fix <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.followup_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          follow-up <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.merge_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          PR #38 merge <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} · ${row.successCount}/${row.totalTasks} · ${row.successRatePct.toFixed(1)}%`}
            className="inline-flex items-center gap-1 font-mono hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        report는 배포 시점 snapshot이다. 실행 당시 Git SHA·입력 revision·Azure model revision·runner environment가 없어 관측 차이를 수정의 인과 효과로 배분하지 않는다.
      </div>
    </aside>
  )
}

function PerceptionDataSource({ benchmark }: { benchmark: ReadyPerceptionBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="이 글의 숫자가 나온 곳">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">이 글의 숫자가 나온 곳</span>
        <a href={`${import.meta.env.BASE_URL}generated/perception-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          세 실험의 설정 (perception-note.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          실험 보고서 모음 (reports-index.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/main/${benchmark.sources.perception}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          해석 규칙 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${benchmark.history.audio_preprocessor_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          듣는 단계를 넣은 변경 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${benchmark.history.sandbox_multimodal_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          샌드박스와 영상을 넣은 변경 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${benchmark.history.docker_always_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          샌드박스를 필수로 바꾼 변경 <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} · ${row.information.total}개 중 ${row.information.success}개 성공 · 자체 점검 ${row.information.avgQaScore.toFixed(2)}점`}
            className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        성공 수, 점수, 시간은 사이트를 배포할 때의 실험 보고서에서 읽어 옵니다. 점수는 모델이 스스로 매긴 것이고 따로 채점한 값이 아닙니다. 듣거나 보는 단계의 수는 설정에 넣은 수이며 실제로 부른 횟수가 아닙니다. 세 실험의 차이를 듣기나 보기만의 효과로 볼 수 없습니다.
      </div>
    </aside>
  )
}

function SuccessDataSource({ benchmark }: { benchmark: ReadySuccessBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  const hf = `https://huggingface.co/datasets/${benchmark.huggingface.repository}`
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="이 글의 숫자가 나온 곳">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">이 글의 숫자가 나온 곳</span>
        <a href={`${import.meta.env.BASE_URL}generated/success-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          두 파일을 열어 잰 값 (success-note.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          실험 보고서 모음 (reports-index.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${hf}/blob/${benchmark.huggingface.revision}/self_report.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          exp026 전체 기록 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${hf}/tree/${benchmark.huggingface.revision}/deliverable_files/${benchmark.workbook.task_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          엑셀 결과 파일 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${hf}/tree/${benchmark.huggingface.revision}/deliverable_files/${benchmark.briefing.task_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          발표 자료 결과 파일 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/tree/main/${benchmark.sources.grades}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          채점 파일 목록 <ExternalLink className="h-3 w-3" />
        </a>
        <ExperimentDetailLink
          experimentId="exp026"
          label="exp026 상세"
          className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
        />
      </div>
      <div className="mt-3 text-dash-text-muted">
        성공 수와 자체 점검 점수는 실험 보고서에서, 시트 수와 회사 수와 장수는 결과 파일을 직접 열어 잰 값에서 읽어 옵니다. 점수는 모델이 스스로 매긴 것이고 따로 채점한 값이 아닙니다. 결과 파일은 Hugging Face의 {benchmark.huggingface.revision.slice(0, 7)} 버전으로 고정하고 sha256으로 같은 파일인지 확인했습니다. 파일을 열어 본 것이 금융 전문가의 평가를 대신하지는 않습니다.
      </div>
    </aside>
  )
}

function ArticleBackground({ background }: { background: JournalBackground }) {
  return (
    <section className="border-b border-dash-border" aria-labelledby="note-background-heading">
      <div className="max-w-[760px] mx-auto px-4 md:px-6 py-10 md:py-14">
        <h2 id="note-background-heading" className="font-journal-serif text-[22px] md:text-[26px] leading-[1.4] text-dash-heading mb-5">읽기 전에</h2>
        <div className="space-y-4">
          {background.paragraphs.map((paragraph) => (
            <p key={paragraph} className="text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text">{paragraph}</p>
          ))}
        </div>
        {background.terms.length > 0 && (
          <dl className="mt-8 border-t border-dash-border divide-y divide-dash-border">
            {background.terms.map((key) => (
              <div key={key} className="grid gap-1 py-4 md:grid-cols-[210px_1fr] md:gap-6">
                <dt className="text-[13px]/[1.75] font-semibold break-keep text-dash-heading">{journalTerms[key].term}</dt>
                <dd className="text-[13px]/[1.75] text-pretty break-keep text-dash-text-secondary">{journalTerms[key].meaning}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

function BenchmarkDataState({ message, error }: { message: string; error?: boolean }) {
  return (
    <div className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <div className="border-y border-dash-border bg-dash-surface px-5 py-8 text-sm text-dash-text-secondary" role={error ? 'alert' : 'status'}>
        {message}
      </div>
    </div>
  )
}

export default function JournalArticle() {
  const { slug } = useParams()

  return <JournalArticleContent key={slug ?? 'missing'} slug={slug} />
}

function JournalArticleContent({ slug }: { slug: string | undefined }) {
  const navigate = useNavigate()
  const { isDark, toggle: toggleTheme } = useTheme()
  const article = getJournalArticle(slug)
  const usesPromptBenchmark = article?.benchmark?.kind === 'prompt-complexity'
  const isReflective = article?.readingStyle === 'reflective'
  const usesRuntimeBenchmark = article?.benchmark?.kind === 'runtime'
  const usesIntegrityBenchmark = article?.benchmark?.kind === 'integrity'
  const usesPerceptionBenchmark = article?.benchmark?.kind === 'perception'
  const usesSuccessBenchmark = article?.benchmark?.kind === 'success'
  const usesReportBenchmark = usesPromptBenchmark || usesRuntimeBenchmark || usesIntegrityBenchmark || usesPerceptionBenchmark || usesSuccessBenchmark
  const { reports, generated, loading: reportsLoading, error: reportsError } = useReports(usesReportBenchmark)
  const { data: runtimeNote, loading: runtimeLoading, error: runtimeError } = useRuntimeNote(usesRuntimeBenchmark)
  const { data: integrityNote, loading: integrityLoading, error: integrityError } = useIntegrityNote(usesIntegrityBenchmark)
  const { data: perceptionNote, loading: perceptionLoading, error: perceptionError } = usePerceptionNote(usesPerceptionBenchmark)
  const { data: successNote, loading: successLoading, error: successError } = useSuccessNote(usesSuccessBenchmark)
  const promptBenchmark = usesPromptBenchmark && !reportsLoading && !reportsError
    ? selectPromptComplexityBenchmark(reports)
    : null
  const readyPromptBenchmark = promptBenchmark?.status === 'ready' ? promptBenchmark : null
  const runtimeBenchmark = usesRuntimeBenchmark && !reportsLoading && !reportsError && !runtimeLoading && !runtimeError
    ? selectRuntimeNoteBenchmark(reports, runtimeNote)
    : null
  const readyRuntimeBenchmark = runtimeBenchmark?.status === 'ready' ? runtimeBenchmark : null
  const integrityBenchmark = usesIntegrityBenchmark && !reportsLoading && !reportsError && !integrityLoading && !integrityError
    ? selectIntegrityNoteBenchmark(reports, integrityNote)
    : null
  const readyIntegrityBenchmark = integrityBenchmark?.status === 'ready' ? integrityBenchmark : null
  const perceptionBenchmark = usesPerceptionBenchmark && !reportsLoading && !reportsError && !perceptionLoading && !perceptionError
    ? selectPerceptionBenchmark(reports, perceptionNote)
    : null
  const readyPerceptionBenchmark = perceptionBenchmark?.status === 'ready' ? perceptionBenchmark : null
  const successBenchmark = usesSuccessBenchmark && !reportsLoading && !reportsError && !successLoading && !successError
    ? selectSuccessNoteBenchmark(reports, successNote)
    : null
  const readySuccessBenchmark = successBenchmark?.status === 'ready' ? successBenchmark : null
  const resolved = article && readyPromptBenchmark
    ? resolvePromptComplexityArticle(article, readyPromptBenchmark)
    : article && readyRuntimeBenchmark
      ? resolveRuntimeArticle(article, readyRuntimeBenchmark)
      : article && readyIntegrityBenchmark
        ? resolveIntegrityArticle(article, readyIntegrityBenchmark)
        : article && readyPerceptionBenchmark
          ? resolvePerceptionArticle(article, readyPerceptionBenchmark)
          : article && readySuccessBenchmark
            ? resolveSuccessArticle(article, readySuccessBenchmark)
            : null

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [slug])

  if (!article) {
    return (
      <div className="min-h-screen bg-dash-page flex items-center justify-center px-4">
        <div className="text-center">
          <BookOpen className="w-8 h-8 text-dash-text-faint mx-auto mb-4" />
          <h1 className="text-lg font-semibold text-dash-heading mb-2">기록을 찾을 수 없습니다</h1>
          <Link to="/notes" className="text-sm text-emerald-600 dark:text-emerald-400 hover:underline">기록으로 돌아가기</Link>
        </div>
      </div>
    )
  }

  const related = journalArticles
    .filter((item) => item.slug !== article.slug && item.relatedExperiments.some((id) => article.relatedExperiments.includes(id)))
    .slice(0, 2)
  const displayedMetrics = resolved?.metrics ?? article.metrics
  const displayedChart = resolved?.chart ?? article.comparisonChart
  const benchmarkReady = readyPromptBenchmark || readyRuntimeBenchmark || readyIntegrityBenchmark || readyPerceptionBenchmark || readySuccessBenchmark
  const displayedSections = (usesRuntimeBenchmark && !readyRuntimeBenchmark) || (usesIntegrityBenchmark && !readyIntegrityBenchmark) || (usesPerceptionBenchmark && !readyPerceptionBenchmark) || (usesSuccessBenchmark && !readySuccessBenchmark)
    ? []
    : (resolved?.sections ?? article.sections)
      .filter((section) => !section.benchmarkNarrative || benchmarkReady)
  const hasCitationContract = Boolean(
    article.thesisCitations?.length
    || article.evidence.some((source) => source.id)
    || article.sections.some((section) => (
      section.paragraphCitations?.length || section.calloutCitations?.length
    )),
  )
  const citationsReady = !hasCitationContract || !usesReportBenchmark || Boolean(benchmarkReady)
  const citationError = citationsReady
    ? validateJournalCitations(article, displayedSections)
    : null
  if (citationError) {
    return (
      <div lang="ko" className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
        <BenchmarkDataState error message={`본문 인용 계약이 유효하지 않습니다: ${citationError}`} />
      </div>
    )
  }
  const evidenceLookup = citationsReady
    ? new Map(
      article.evidence.flatMap((source, index) => source.id ? [[source.id, { source, index }] as const] : []),
    )
    : new Map<string, { source: JournalEvidence; index: number }>()
  const citationBackrefs = new Map<string, string[]>()
  const registerBackrefs = (evidenceIds: string[] | undefined, prefix: string) => {
    for (const evidenceId of evidenceIds ?? []) {
      if (!evidenceLookup.has(evidenceId)) continue
      const refs = citationBackrefs.get(evidenceId) ?? []
      refs.push(citationAnchorId(prefix, evidenceId))
      citationBackrefs.set(evidenceId, refs)
    }
  }
  if (citationsReady) {
    registerBackrefs(article.thesisCitations, 'thesis')
    displayedSections.forEach((section, sectionIndex) => {
      section.paragraphCitations?.forEach((evidenceIds, paragraphIndex) => {
        registerBackrefs(evidenceIds, `section-${sectionIndex + 1}-paragraph-${paragraphIndex + 1}`)
      })
      registerBackrefs(section.calloutCitations, `section-${sectionIndex + 1}-callout`)
    })
  }

  return (
    <div lang="ko" className="min-h-screen bg-dash-page text-dash-text font-journal-sans">
      <header className="border-b border-dash-border bg-dash-page/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-[980px] mx-auto px-4 md:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/notes')}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title="Back to notes"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Link to="/notes" className="flex items-center gap-2 text-sm font-semibold text-dash-heading">
            <BookOpen className="w-4 h-4 text-emerald-500" />
            RealWorks Field Notes
          </Link>
          <button
            onClick={toggleTheme}
            className="ml-auto inline-flex items-center justify-center w-9 h-9 rounded-lg border border-dash-border bg-dash-card hover:bg-dash-card-hover text-dash-text-secondary hover:text-dash-heading transition-colors"
            title={isDark ? '라이트 모드' : '다크 모드'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <article>
        <header className="border-b border-dash-border bg-dash-surface">
          <div className="max-w-[860px] mx-auto px-4 md:px-6 py-12 md:py-20">
            <div className="flex flex-wrap items-center gap-3 mb-6">
              <span className={`inline-flex border rounded px-2 py-1 text-[10px] font-medium ${lensStyles[article.lens]}`}>
                {lensLabels[article.lens]}
              </span>
              <span className="text-[11px] text-dash-text-muted">{article.period}</span>
            </div>
            <h1 className="font-journal-serif text-[34px] md:text-[52px] leading-[1.13] tracking-normal text-balance break-keep text-dash-heading mb-6">{article.title}</h1>
            <p className="max-w-[720px] text-[15px] md:text-[17px] text-dash-text-secondary leading-[1.8] break-keep mb-7">{article.dek}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-5 border-t border-dash-border text-[11px] text-dash-text-muted">
              <span>{article.publishedAt} 작성{article.revisedAt ? ` · ${article.revisedAt} 고쳐 씀` : ''}</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 className="w-3.5 h-3.5" /> 읽는 데 {article.readingMinutes}분</span>
              <span className="inline-flex items-center gap-1.5"><FlaskConical className="w-3.5 h-3.5" /> 실험 {article.relatedExperiments.length}개</span>
            </div>
          </div>
        </header>

        {article.background && <ArticleBackground background={article.background} />}

        {article.hero && (!usesReportBenchmark || benchmarkReady) && (
          <NoteHeroVisual
            hero={resolved?.hero ?? article.hero}
            promptBenchmark={readyPromptBenchmark?.rows}
            runtimeBenchmark={readyRuntimeBenchmark ?? undefined}
            integrityBenchmark={readyIntegrityBenchmark ?? undefined}
            perceptionBenchmark={readyPerceptionBenchmark ?? undefined}
            successBenchmark={readySuccessBenchmark ?? undefined}
          />
        )}
        {usesPromptBenchmark && reportsLoading && <BenchmarkDataState message="benchmark report 데이터를 불러오는 중입니다." />}
        {usesPromptBenchmark && reportsError && <BenchmarkDataState error message={`benchmark report를 불러오지 못했습니다: ${reportsError}`} />}
        {usesPromptBenchmark && promptBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`benchmark report에서 ${promptBenchmark.missingIds.join(', ')} 행을 찾지 못했습니다.`} />
        )}
        {usesPromptBenchmark && promptBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`benchmark report의 ${promptBenchmark.invalidIds.join(', ')} 행이 유효하지 않습니다.`} />
        )}
        {usesRuntimeBenchmark && (reportsLoading || runtimeLoading) && <BenchmarkDataState message="runtime 근거 데이터를 불러오는 중입니다." />}
        {usesRuntimeBenchmark && reportsError && <BenchmarkDataState error message={`runtime report를 불러오지 못했습니다: ${reportsError}`} />}
        {usesRuntimeBenchmark && runtimeError && <BenchmarkDataState error message={`runtime policy를 불러오지 못했습니다: ${runtimeError}`} />}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`runtime report에서 ${runtimeBenchmark.missingIds.join(', ')} 행을 찾지 못했습니다.`} />
        )}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`runtime 근거의 ${runtimeBenchmark.invalidSources.join(', ')} 항목이 유효하지 않습니다.`} />
        )}
        {usesIntegrityBenchmark && (reportsLoading || integrityLoading) && <BenchmarkDataState message="integrity 근거 데이터를 불러오는 중입니다." />}
        {usesIntegrityBenchmark && reportsError && <BenchmarkDataState error message={`integrity report를 불러오지 못했습니다: ${reportsError}`} />}
        {usesIntegrityBenchmark && integrityError && <BenchmarkDataState error message={`integrity history를 불러오지 못했습니다: ${integrityError}`} />}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`integrity report에서 ${integrityBenchmark.missingIds.join(', ')} 행을 찾지 못했습니다.`} />
        )}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`integrity 근거의 ${integrityBenchmark.invalidSources.join(', ')} 항목이 유효하지 않습니다.`} />
        )}
        {usesPerceptionBenchmark && (reportsLoading || perceptionLoading) && <BenchmarkDataState message="이 글에 쓸 실험 숫자를 불러오는 중입니다." />}
        {usesPerceptionBenchmark && reportsError && <BenchmarkDataState error message={`실험 보고서를 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reportsError}`} />}
        {usesPerceptionBenchmark && perceptionError && <BenchmarkDataState error message={`세 실험의 설정 기록을 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${perceptionError}`} />}
        {usesPerceptionBenchmark && perceptionBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`실험 보고서 모음에 ${perceptionBenchmark.missingIds.join(', ')}이 없어 이 글의 본문을 보여 드릴 수 없습니다.`} />
        )}
        {usesPerceptionBenchmark && perceptionBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`${perceptionBenchmark.invalidSources.join(', ')}의 내용이 이 글을 쓸 때 확인한 것과 달라 본문을 보여 드리지 않습니다.`} />
        )}
        {usesSuccessBenchmark && (reportsLoading || successLoading) && <BenchmarkDataState message="이 글에 쓸 실험 숫자를 불러오는 중입니다." />}
        {usesSuccessBenchmark && reportsError && <BenchmarkDataState error message={`실험 보고서를 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reportsError}`} />}
        {usesSuccessBenchmark && successError && <BenchmarkDataState error message={`결과 파일을 열어 잰 값을 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${successError}`} />}
        {usesSuccessBenchmark && successBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`실험 보고서 모음에 ${successBenchmark.missingIds.join(', ')}이 없어 이 글의 본문을 보여 드릴 수 없습니다.`} />
        )}
        {usesSuccessBenchmark && successBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`${successBenchmark.invalidSources.join(', ')}의 내용이 이 글을 쓸 때 확인한 것과 달라 본문을 보여 드리지 않습니다.`} />
        )}

        {citationsReady && <div className="max-w-[760px] mx-auto px-4 md:px-6 py-12 md:py-16">
          <div className="mb-14 md:mb-16">
            <div className="flex items-center gap-3 mb-4" aria-hidden="true">
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">한 줄 요약</span>
              <span className="h-px w-10 bg-emerald-500/40" />
            </div>
            <blockquote className="border-l-2 border-emerald-500 pl-4 md:pl-7 py-1 font-journal-serif text-[19px] md:text-[25px] leading-[1.75] md:leading-[1.65] tracking-normal text-pretty break-keep text-dash-heading">
              {article.thesis}
              <InlineCitations evidenceIds={article.thesisCitations} prefix="thesis" evidenceLookup={evidenceLookup} />
            </blockquote>
          </div>

          {displayedMetrics.length > 0 && (
            <div className="grid grid-cols-3 border-y border-dash-border mb-16 md:mb-20">
              {displayedMetrics.map((metric) => (
                <div key={metric.label} className="py-6 md:py-7 px-2 md:px-4 text-center border-r border-dash-border last:border-r-0">
                  <div className="font-mono text-xl md:text-[28px] font-semibold text-dash-heading mb-2">{metric.value}</div>
                  <div className="text-[10px] md:text-xs text-dash-text-muted leading-[1.5]">{metric.label}</div>
                  {metric.note && <div className="text-[9px] text-dash-text-faint mt-1.5">{metric.note}</div>}
                </div>
              ))}
            </div>
          )}

          {displayedChart && (!usesReportBenchmark || benchmarkReady) && (
            <NoteComparisonChart chart={displayedChart} />
          )}

          <div className={isReflective ? 'space-y-20 md:space-y-28' : 'space-y-16 md:space-y-20'}>
            {displayedSections.map((section, sectionIndex) => (
              <section key={section.heading} className={isReflective ? 'scroll-mt-24' : undefined}>
                <div className={isReflective ? 'mb-8 md:mb-10' : 'mb-6 md:mb-8'}>
                  <div className={isReflective ? 'flex items-center gap-3 mb-4' : 'flex items-center gap-3 mb-3'} aria-hidden="true">
                    <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                      {String(sectionIndex + 1).padStart(2, '0')}
                    </span>
                    <span className="h-px w-8 bg-dash-border-active" />
                    {section.label && (
                      <span className="font-mono text-[10px] text-dash-text-muted">{section.label}</span>
                    )}
                  </div>
                  <h2 className={isReflective
                    ? 'max-w-[660px] font-journal-serif text-[28px] md:text-[34px] leading-[1.42] tracking-normal text-balance break-keep text-dash-heading'
                    : 'font-journal-serif text-[26px] md:text-[30px] leading-[1.35] tracking-normal text-balance break-keep text-dash-heading'}>
                    {section.heading}
                  </h2>
                </div>
                <div className={isReflective ? 'space-y-7 md:space-y-8' : 'space-y-5'}>
                  {section.paragraphs.map((paragraph, paragraphIndex) => (
                    <p
                      key={paragraph}
                      className={isReflective
                        ? `max-w-[700px] text-[16px]/[2.05] md:text-[17px]/[2.05] text-pretty break-keep ${paragraphIndex === 0 ? 'text-dash-heading' : 'text-dash-text'}`
                        : 'text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text'}
                    >
                      {paragraph}
                      <InlineCitations
                        evidenceIds={section.paragraphCitations?.[paragraphIndex]}
                        prefix={`section-${sectionIndex + 1}-paragraph-${paragraphIndex + 1}`}
                        evidenceLookup={evidenceLookup}
                      />
                    </p>
                  ))}
                </div>
                {section.points && (
                  <ul className="mt-7 border-y border-dash-border divide-y divide-dash-border">
                    {section.points.map((point, pointIndex) => (
                      <li key={point} className="flex gap-4 py-4 text-[15px] md:text-base leading-[1.75] text-dash-text-secondary">
                        <span className="font-mono text-[10px] text-emerald-500 pt-1.5">{String(pointIndex + 1).padStart(2, '0')}</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.callout && (
                  <div className={isReflective
                    ? 'mt-10 border-y border-dash-border px-1 md:px-6 py-6 font-journal-serif text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text-secondary'
                    : 'mt-8 bg-dash-surface/60 border-y border-dash-border px-5 py-5 text-[13px] md:text-sm text-dash-text leading-7'}>
                    {section.callout}
                    <InlineCitations
                      evidenceIds={section.calloutCitations}
                      prefix={`section-${sectionIndex + 1}-callout`}
                      evidenceLookup={evidenceLookup}
                    />
                  </div>
                )}
              </section>
            ))}
          </div>

          <section className="mt-20 md:mt-24 pt-9 border-t border-dash-border">
            <div className="flex items-center gap-4 mb-5">
              <h2 className="font-journal-serif text-xl text-dash-heading">관련 실험</h2>
              <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
            </div>
            <div className="flex flex-wrap gap-2">
              {article.relatedExperiments.map((experiment) => {
                const href = getExperimentHref(experiment)
                const className = 'inline-flex items-center gap-1.5 font-mono text-[11px] text-dash-text-secondary bg-dash-card border border-dash-border rounded px-2.5 py-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-500/30 transition-colors'
                return isExternalExperimentHref(href) ? (
                  <a key={experiment} href={href} target="_blank" rel="noopener noreferrer" className={className}>
                    {experiment} <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <Link key={experiment} to={href} className={className}>
                    {experiment} <ArrowRight className="w-3 h-3" />
                  </Link>
                )
              })}
            </div>
          </section>

          <section className="mt-14">
            <div className="flex items-center gap-4 mb-5">
              <h2 className="font-journal-serif text-xl text-dash-heading">근거와 원문</h2>
              <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
            </div>
            <div className="border-t border-dash-border">
              {article.evidence.map((source, sourceIndex) => {
                const sourceId = source.id ?? `source-${sourceIndex + 1}`
                const backrefs = citationBackrefs.get(sourceId) ?? []
                return (
                <div
                  key={source.id ?? source.href}
                  id={evidenceAnchorId(sourceId)}
                  data-evidence-id={sourceId}
                  className="scroll-mt-24 grid grid-cols-[28px_1fr] gap-3 md:gap-4 py-5 border-b border-dash-border target:bg-emerald-500/5 transition-colors"
                >
                  <span className="font-mono text-[10px] font-semibold text-dash-text-secondary pt-0.5">{String(sourceIndex + 1).padStart(2, '0')}</span>
                  <div>
                    <a
                      href={source.href}
                      target={source.href.startsWith('http') ? '_blank' : undefined}
                      rel={source.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                      className="group/source grid grid-cols-[1fr_auto] gap-3 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
                    >
                      <span className="text-[13px] font-medium text-dash-heading group-hover/source:text-emerald-600 dark:group-hover/source:text-emerald-400">{source.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-dash-text-faint group-hover/source:text-emerald-500 flex-shrink-0 mt-0.5" />
                    </a>
                    <div className="text-xs text-dash-text-secondary leading-[1.7]">{source.detail}</div>
                    {source.source && <div className="mt-2 font-mono text-[10px]/[1.6] text-dash-text-faint break-all">{source.source}</div>}
                    {backrefs.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-2" aria-label={`${source.label} 본문 복귀 링크`}>
                        {backrefs.map((backref, backrefIndex) => (
                          <a
                            key={backref}
                            href={`#${backref}`}
                            aria-label={`${source.label}을 인용한 본문 ${backrefIndex + 1}로 돌아가기`}
                            className="inline-flex min-h-6 items-center gap-1 px-1 py-1 font-mono text-[9px] text-dash-text-muted hover:text-emerald-600 dark:hover:text-emerald-400"
                          >
                            <ArrowLeft className="w-2.5 h-2.5" /> 본문 {String(backrefIndex + 1).padStart(2, '0')}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )})}
            </div>
            <div className="mt-10">
              {readyPromptBenchmark && <BenchmarkDataSource rows={readyPromptBenchmark.rows} generated={generated} />}
              {readyRuntimeBenchmark && <RuntimeDataSource benchmark={readyRuntimeBenchmark} />}
              {readyIntegrityBenchmark && <IntegrityDataSource benchmark={readyIntegrityBenchmark} />}
              {readyPerceptionBenchmark && <PerceptionDataSource benchmark={readyPerceptionBenchmark} />}
              {readySuccessBenchmark && <SuccessDataSource benchmark={readySuccessBenchmark} />}
            </div>
          </section>

          {related.length > 0 && (
            <section className="mt-20 pt-9 border-t border-dash-border">
              <div className="flex items-center gap-4 mb-6">
                <h2 className="font-journal-serif text-xl text-dash-heading">같이 읽을 기록</h2>
                <span className="h-px flex-1 bg-dash-border" aria-hidden="true" />
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {related.map((item) => (
                  <Link key={item.slug} to={`/notes/${item.slug}`} className="group bg-dash-card border border-dash-border rounded-lg p-5 hover:bg-dash-card-hover transition-colors">
                    <div className="text-[10px] text-dash-text-muted mb-3">{lensLabels[item.lens]}</div>
                    <h3 className="font-journal-serif text-[19px] leading-[1.45] tracking-normal break-keep text-dash-heading group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors mb-4">{item.title}</h3>
                    <span className="inline-flex items-center gap-1 text-[10px] text-dash-text-muted">읽기 <ArrowRight className="w-3 h-3" /></span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>}
      </article>
    </div>
  )
}