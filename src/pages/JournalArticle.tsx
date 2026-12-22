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
  const [short, long, revised] = benchmark.rows
  const failedCount = (row: PromptComplexityBenchmarkRow) => row.totalTasks - row.successCount
  const successDifference = short.successCount - revised.successCount
  const successRateDifference = Math.abs(benchmark.completionDeltaPctPoints)
  const qaDifference = Math.abs(short.avgQaScore - revised.avgQaScore)

  return {
    metrics: [
      { value: `${short.successCount}→${long.successCount}`, label: '성공한 과제', note: `${short.totalTasks}개 중. ${short.name} → ${long.name}` },
      { value: `${short.retriedCount}→${long.retriedCount}`, label: '처음에 실패한 과제', note: '다시 돌리기 전' },
      { value: `${short.avgQaScore.toFixed(2)}→${long.avgQaScore.toFixed(2)}`, label: '자체 점검 점수 평균', note: '10점 만점, 성공한 과제만' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `세 지시문이 요구한 일과 결과. ${benchmark.rows.map((row) => `${row.name}(${row.shortId}, ${row.mode})은 ${row.totalTasks}개 중 ${row.successCount}개 성공, 자체 점검 평균 ${row.avgQaScore.toFixed(2)}점`).join('. ')}.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      data: benchmark.rows.map((row) => ({
        label: row.name,
        primary: row.successRatePct,
        secondary: row.avgQaScore,
      })),
    } : undefined,
    sections: article.sections.map((section) => section.benchmarkNarrative === 'prompt-complexity-results' ? {
      ...section,
      paragraphs: [
        `${short.name}(${short.shortId})으로는 ${short.totalTasks}개 중 ${short.successCount}개, ${short.successRatePct.toFixed(1)}%가 성공했습니다. ${long.name}(${long.shortId})으로는 ${long.successCount}개(${long.successRatePct.toFixed(1)}%), ${revised.name}(${revised.shortId})으로는 ${revised.successCount}개(${revised.successRatePct.toFixed(1)}%)가 성공했습니다. ${revised.shortId}의 성공률은 ${short.shortId}보다 ${successRateDifference.toFixed(1)}%포인트 낮고, 과제 수로는 ${successDifference}개 적습니다. 실패한 과제로 세면 ${failedCount(short)}개에서 ${failedCount(long)}개, ${failedCount(revised)}개로 늘었습니다.`,
        `이 숫자는 실패한 과제를 모아 한두 번 다시 돌린 뒤의 결과입니다. 다시 돌리기 전, 처음 한 번에 실패한 과제는 차례로 ${benchmark.rows.map((row) => `${row.retriedCount}개`).join(', ')}였습니다. ${revised.shortId}는 다시 돌리는 횟수가 한 번 적었으니, 세 실험을 비교하기에는 이 숫자가 더 공평합니다. 여기서도 긴 지시문 쪽이 실패가 많았습니다.`,
        `${long.shortId}는 사실 두 번 돌렸습니다. 위의 숫자는 두 번째 실행의 것이고, 먼저 돌린 실행에서도 처음 한 번에 68개가 실패했습니다. 같은 지시문으로 두 번 돌려 68개와 ${long.retriedCount}개가 나왔으니, 짧은 지시문의 ${short.retriedCount}개와 벌어진 차이를 우연만으로 설명하기는 어렵습니다.`,
        `모델이 자기 결과물에 매긴 점수는 평균 ${benchmark.rows.map((row) => `${row.avgQaScore.toFixed(2)}점`).join(', ')}이었습니다. ${revised.shortId}만 보면 ${short.shortId}과 ${qaDifference.toFixed(2)}점 차이로 거의 같습니다. 하지만 이 점수는 성공한 과제에만 있습니다. 실패한 과제는 평균에서 아예 빠지기 때문에, 점수가 비슷하다고 같은 수의 일을 같은 품질로 끝냈다고 볼 수는 없습니다.`,
      ],
    } : section),
  }
}

/** '2026-05-18' as the notes write a date inside a sentence: '5월 18일'. */
const formatMonthDay = (isoDate: string) => {
  const [, month, day] = isoDate.slice(0, 10).split('-').map(Number)
  return `${month}월 ${day}일`
}

/** A report duration such as '501m 32s' as hours and minutes: '8시간 21분'. */
const formatHours = (duration: string) => {
  const minutes = Number.parseInt(duration, 10)
  return `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`
}

/** The same duration with its own units: '501분 32초'. */
const formatMinutes = (duration: string) => duration.replace('m', '분').replace('s', '초')

/**
 * Counts from the checkpoints the two experiments uploaded to Hugging Face when
 * one run handed over to the next. No file in this repository carries them.
 * Each was counted in `_checkpoint/progress.json` at the commit named beside it.
 */
const HANDOVER_COUNTS = {
  /** exp025 @ a33d6667 (2026-05-20): tasks with the status "pending". */
  exp025LeftForSecondRun: 70,
  /** exp026 @ 68023c78 (2026-07-10): tasks not "pending", and those of them that ended in "Operation not permitted". */
  exp026FirstRun: { tried: 166, cleanupErrors: 100 },
  /** exp026 @ 969fc465 (2026-07-11), after the sixth run: successes. */
  exp026AtTheStop: 114,
  /** exp026 @ f56936d6 (2026-07-13), after the seventh run: successes. */
  exp026AfterTheFix: 194,
}

function resolveRuntimeArticle(article: JournalArticleData, benchmark: ReadyRuntimeBenchmark) {
  const [exp008, exp010, exp025, exp026] = benchmark.rows
  const policy = benchmark.currentPolicy
  const incident = benchmark.incident
  const jobHours = policy.job_timeout_minutes / 60
  const notSuccessful = exp026.totalTasks - exp026.successCount

  return {
    metrics: [
      { value: '1번씩', label: '3월 두 실험이 쓴 실행 횟수', note: `${exp008.shortId} ${formatHours(exp008.duration)}, ${exp010.shortId} ${formatHours(exp010.duration)}` },
      { value: '2번', label: `5월 ${exp025.shortId}가 쓴 실행 횟수`, note: `재시작 뒤 ${formatHours(exp025.duration)}` },
      { value: '8번', label: `7월 ${exp026.shortId}이 쓴 실행 횟수`, note: `${formatHours(exp026.duration)} (이틀 멈춤)` },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `${formatMonthDay(incident.started_at)}에는 과제를 돌리는 시간 한도 ${incident.policy.step_timeout_minutes}분에 걸려 강제로 꺼졌고, 고친 뒤에는 ${policy.watchdog_minutes}분에 스스로 멈춰서 과제를 돌리는 시간 한도 ${policy.step_timeout_minutes}분까지 ${policy.step_timeout_headroom_minutes}분이 남는다는 시간표. 실행 한 번의 한도는 두 번 다 ${policy.job_timeout_minutes}분`,
      caption: `시간은 과제를 돌리기 시작한 때부터 잰 것이고, ${policy.job_timeout_minutes}분에는 그 전에 도구를 설치하는 준비 시간도 들어갑니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `${exp025.shortId}는 ${exp025.successCount}개, ${exp026.shortId}은 ${exp026.successCount}개가 성공으로 끝났습니다. 두 실험 모두 빠진 과제는 없지만, 여러 번 다시 돌리고도 성공하지 못한 과제가 남았습니다.`,
      data: [
        { label: `5월 · ${exp025.shortId}`, primary: exp025.successCount, secondary: exp025.totalTasks - exp025.successCount },
        { label: `7월 · ${exp026.shortId}`, primary: exp026.successCount, secondary: notSuccessful },
      ],
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'runtime-incident') {
        return {
          ...section,
          paragraphs: [
            `실행 한 번에 쓸 수 있는 ${jobHours}시간은 GitHub가 정한 한도라 우리가 늘릴 수 없습니다(직접 마련한 서버를 연결하면 한도가 달라집니다). 그래서 3월부터는 실행 하나가 시간이 다 되기 전에 스스로 멈추고, 다음 실행이 남은 과제를 이어받게 했습니다. 이 글에서는 이것을 "이어 돌리기"라고 부르겠습니다.`,
            `${formatMonthDay(incident.started_at)}에는 이어 돌리기가 되지 않았습니다. ${incident.experiment_id}는 ${exp025.totalTasks}개를 한 바퀴 도는 데 약 250분을 쓴 다음, 실패한 과제 86개를 다시 돌리기 시작했습니다. 그런데 63번째 과제를 돌리던 중, 시작한 지 약 ${incident.approx_minute}분 만에 실행이 강제로 꺼졌습니다. ${jobHours}시간이 다 찬 것은 아니었습니다. 과제를 돌리는 시간에는 ${incident.policy.step_timeout_minutes}분 한도를 따로 걸어 두었는데, 여기에 먼저 걸렸습니다.`,
            `이어 돌리기는 아래 네 단계로 이뤄집니다. 이날은 2번을 하지 못한 채 꺼져서 3번과 4번도 일어나지 않았습니다. 이미 끝낸 과제의 결과도 넘겨주지 못했고, 결국 ${exp025.totalTasks}개를 처음부터 다시 돌렸습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'runtime-policy') {
        return {
          ...section,
          paragraphs: [
            `시간이 되면 프로그램을 멈추는 타이머는 전부터 있었고, ${policy.watchdog_minutes}분에 맞춰 두었습니다. 하지만 과제를 처음 돌리는 동안에만 시간을 확인했고, 실패한 과제를 다시 돌리는 동안에는 확인하지 않았습니다. 그날은 첫 바퀴가 그보다 일찍 끝났고, 그 뒤로는 시간을 보는 곳이 없었습니다.`,
            `${formatMonthDay(incident.fix.applied_at)}에 두 가지를 고쳤습니다. 다시 돌릴 때도 과제를 하나 시작할 때마다 시간을 확인하게 했고, 과제를 돌리는 시간 한도를 ${incident.fix.step_timeout_before_minutes}분에서 ${incident.fix.step_timeout_after_minutes}분으로 늘렸습니다. 타이머가 ${policy.watchdog_minutes}분에 프로그램을 멈추면, 결과를 올리고 다음 실행을 시작시킬 시간이 ${policy.step_timeout_headroom_minutes}분 남습니다.`,
            `이 ${policy.step_timeout_headroom_minutes}분이 늘 남는 것은 아닙니다. 타이머는 과제와 과제 사이에서만 시간을 보기 때문에, 긴 과제를 돌리던 중이면 그만큼 늦게 멈춥니다. ${exp026.shortId}에서 순간이동 장치 속 배우가 사라지는 영화 장면을 합성하는 과제는 14분이 걸렸습니다. 또 ${policy.job_timeout_minutes}분은 도구를 설치하는 준비 시간부터 세기 때문에, 준비에 ${policy.job_timeout_minutes - policy.step_timeout_minutes}분 넘게 걸리면 ${policy.step_timeout_minutes}분을 채우기 전에 서버가 먼저 꺼집니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'runtime-results') {
        return {
          ...section,
          paragraphs: [
            `고친 날 ${exp025.shortId}를 처음부터 다시 시작했습니다. 첫 실행은 실패한 과제를 다시 돌리던 중에 ${policy.watchdog_minutes}분이 되자 스스로 멈췄고, 두 번째 실행이 남은 ${HANDOVER_COUNTS.exp025LeftForSecondRun}개를 이어받아 끝냈습니다. 3월의 exp008과 exp010은 고치기 전에 실행 한 번으로 끝났으니, 이 수정이 통했다는 근거는 되지 못합니다.`,
            `7월의 ${exp026.shortId}은 실행이 여덟 번이나 필요했습니다. 가장 큰 걸림돌은 샌드박스의 오류였습니다. 코드를 실행한 뒤 임시 파일을 지우지 못하면 그 과제가 실패로 적혀 다시 돌아야 했는데, 첫 실행에서만 과제 ${HANDOVER_COUNTS.exp026FirstRun.tried}개 가운데 ${HANDOVER_COUNTS.exp026FirstRun.cleanupErrors}개가 그랬습니다.`,
            `자동으로 이어 돌리는 것은 다섯 번까지로 막아 두었습니다. 그래서 ${exp026.shortId}은 첫 실행까지 모두 여섯 번을 돌고 나서, 다 끝내지 못한 채 7월 11일에 멈췄습니다. 이때 성공은 ${HANDOVER_COUNTS.exp026AtTheStop}개였습니다. 13일에 샌드박스 오류를 고치고 한도를 열 번으로 늘려 사람이 다시 시작하자, 일곱 번째 실행에서 ${HANDOVER_COUNTS.exp026AfterTheFix}개, 여덟 번째 실행에서 ${exp026.successCount}개가 됐습니다. 그사이 프로그램도 고쳤으니, 성공이 늘어난 것을 다시 돌린 덕분이라고만 할 수는 없습니다.`,
            `끝내 성공하지 못한 ${notSuccessful}개 가운데 ${exp026.errorCount}개는 실행하다 오류가 났고, ${notSuccessful - exp026.errorCount}개는 자체 점검에서 5점을 못 받았습니다. 보고서에 남은 지적을 보면 이 ${notSuccessful - exp026.errorCount}개는 대부분, 공개 매물 사이트에서 쇼핑센터를 찾는 일처럼 인터넷에서 자료를 찾아와야 하는 과제입니다. 그런데 샌드박스는 인터넷을 끊어 둔 곳이었습니다. 다만 이 지적도 모델이 쓴 것이라, 실패한 까닭을 따로 확인한 것은 아닙니다.`,
          ],
        }
      }
      return section
    }),
  }
}

const missingIdentityLabels: Record<string, string> = {
  execution_git_sha: '실행 프로그램의 버전',
  input_dataset_revision: '과제 데이터의 버전',
  azure_model_revision: '마이크로소프트의 클라우드(Azure)로 쓴 GPT-5.4의 세부 버전',
  runner_environment_identity: '실행 서버의 환경',
}

function resolveIntegrityArticle(article: JournalArticleData, benchmark: ReadyIntegrityBenchmark) {
  const { before, after, observedGapPctPoints, successDifference, belowPassMarkBothTimes } = benchmark
  const gapPoints = Math.abs(observedGapPctPoints).toFixed(1)
  const missingIdentities = benchmark.interpretation.missing_execution_identities
    .map((identity) => missingIdentityLabels[identity] ?? identity)
    .join(', ')

  return {
    metrics: [
      { value: `${before.successRatePct.toFixed(1)}%`, label: '3월의 성공률', note: before.shortId },
      { value: `${after.successRatePct.toFixed(1)}%`, label: '5월의 성공률', note: after.shortId },
      { value: `${observedGapPctPoints.toFixed(1)}%p`, label: '두 성공률의 차이', note: '이유를 하나로 말할 수 없음' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `과제 ${before.totalTasks}개가 어떻게 기록됐는지 비교한 막대 그림. 3월의 ${before.shortId}은 성공 ${before.successCount}개 안에 자체 점검 5점 미만이 ${before.successBelowPassMark}개 들어 있고 오류가 ${before.errorCount}개. 5월의 ${after.shortId}는 성공 ${after.successCount}개, 5점 미만이라 점검 탈락으로 따로 적은 과제가 ${after.residualCount}개, 오류가 ${after.errorCount}개`,
      caption: `막대 하나가 과제 ${before.totalTasks}개이고, 노란 부분은 모델 스스로 5점 미만을 준 과제입니다.`,
    } : undefined,
    chart: undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'integrity-observation') {
        return {
          ...section,
          paragraphs: [
            `3월에는 ${before.totalTasks}개 가운데 ${before.successCount}개가 "성공"으로 기록됐고, 같은 설정으로 5월에 다시 돌리자 ${after.successCount}개였습니다. 줄어든 ${Math.abs(successDifference)}개 가운데 ${after.errorCount - before.errorCount}개는 실행 오류가 ${before.errorCount}개에서 ${after.errorCount}개로 늘어난 몫입니다. 나머지 ${after.residualCount}개는 "점검 탈락", 곧 자체 점검에서 떨어진 과제입니다. 3월 보고서에는 이렇게 적힌 과제가 하나도 없습니다.`,
            '오류가 왜 늘었는지는 이 기록만으로 알 수 없습니다. "점검 탈락"이 갑자기 나타난 까닭은 코드에서 찾았습니다.',
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-qa-failed') {
        return {
          ...section,
          paragraphs: [
            `3월에도 점검에서 떨어진 과제는 있었습니다. 원래 계획은 그런 과제를 "점검 탈락"으로 적어 두었다가, ${before.totalTasks}개를 한 바퀴 돈 뒤에 다시 돌리는 것이었습니다. 하지만 3월의 프로그램은 코드가 오류 없이 끝나기만 하면 "성공"으로 적었고, 점수가 5점에 못 미쳐도 이 기록을 바꾸지 않았습니다. "성공"으로 적혔으니 다시 돌리지도 않았습니다.`,
            `3월의 "성공" ${before.successCount}개 가운데 ${before.successBelowPassMark}개가 이런 과제입니다. 공공기관의 AI와 자동화를 다룬 학술 논문 다섯 편을 찾아 한 쪽짜리 표로 정리하는 과제가 그중 하나입니다. 모델은 자기가 만든 문서에 실제 논문 대신 임시로 채운 항목이 들어 있다고 지적하며 2점을 줬습니다. 그래도 기록은 "성공"이었습니다.`,
            `고친 뒤에는 이런 과제가 "점검 탈락"으로 남습니다. 같은 논문 과제는 5월에도 2점을 받았고, 이번에는 "점검 탈락"으로 적혔습니다. 5월에 "점검 탈락"이 된 ${after.residualCount}개는 3월에는 모두 "성공"이었습니다. 그중 ${belowPassMarkBothTimes}개는 3월에도 5점 미만이었으니, 점수는 두 번 다 합격선 아래였고 달라진 것은 기록입니다. 나머지 ${after.residualCount - belowPassMarkBothTimes}개는 3월에 5점이나 6점을 받았던 과제입니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-comparison') {
        return {
          ...section,
          paragraphs: [
            '그렇다고 성공이 줄어든 것을 모두 규칙 탓으로 돌릴 수는 없습니다. 두 실험의 설정 파일은 과제 범위, 모델과 지시문, 실행 설정까지 똑같습니다. 추론 강도(모델이 답하기 전에 얼마나 오래 생각할지)를 높음으로 적었지만 프로그램 오류로 모델에 전달되지 않은 것도 같습니다. 하지만 설정 파일에 나오지 않는 것이 함께 달라졌습니다.',
            `우선 다시 해 볼 기회가 달랐습니다. 3월에는 점수가 낮은 과제를 다시 돌리지 않았지만, 5월에는 세 번까지 더 돌렸습니다. 그래서 3월의 ${before.successCount}개에서 5점 미만 ${before.successBelowPassMark}개를 빼고 5월의 ${after.successCount}개와 비교하는 것도 공평하지 않습니다.`,
            '프로그램에서 함께 고친 것도 있습니다. 엑셀이나 PDF 같은 참고 파일이 딸린 과제에서는, 모델이 쓴 코드 맨 위에 파일 이름 목록을 붙여서 실행합니다. 그런데 3월에는 목록을 붙인 코드를 저장하지 않아서 목록이 없는 코드가 돌았습니다. 참고 파일 자체는 제자리에 있었습니다. 이 수정이 성공률을 올렸는지 내렸는지, 얼마나 움직였는지는 알 수 없습니다. 이 부분만 바꿔 돌려 본 적이 없기 때문입니다.',
            `실행 당시의 정보도 다 남아 있지 않습니다. ${missingIdentities}이 보고서에 적혀 있지 않습니다. 두 실험은 날짜가 두 달 가까이 떨어져 있고, 모델이 매번 같은 답을 내도록 고정하지도 않았습니다. 그래서 ${gapPoints}%포인트 차이를 두고 "모델이 나빠졌다"거나 "프로그램을 고친 효과다"라고 말할 수는 없습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-decision') {
        return {
          ...section,
          paragraphs: [
            '지난 결과는 지우지 않고 그대로 둡니다. 대신 적는 규칙이 바뀌면 언제 무엇이 바뀌었는지, 그 앞뒤의 숫자를 비교해도 되는지를 프로그램 변경 기록에 남깁니다. 이번에는 고치기 전과 뒤의 "점검 탈락" 수를 서로 비교하지 말라고 적어 두었습니다.',
            `정말 성공이었느냐고 묻는다면, 3월에 "성공"으로 기록된 ${before.successCount}개 가운데 ${before.successBelowPassMark}개는 모델 자신도 합격점을 주지 않은 결과였습니다. 나머지도 쓸 만한 결과라고 확인된 것은 아닙니다. 합격선은 모델이 스스로 매긴 점수에 그은 것이고, 다른 모델이 채점표로 따로 채점한 결과는 두 실험 모두 아직 없습니다(2026년 12월 22일 기준).`,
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
    <aside className="mb-10 border-y border-dash-border py-4 text-[11px]/[1.7] text-dash-text-secondary" aria-label="이 글의 숫자가 나온 곳">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">숫자가 나온 곳</span>
        <a
          href={`${import.meta.env.BASE_URL}generated/reports-index.json`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
        >
          실험 결과 모음 (reports-index.json) <ExternalLink className="h-3 w-3" />
        </a>
        {rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} 결과 화면`}
            className="inline-flex items-center gap-1 font-mono hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-2 text-pretty break-keep text-dash-text-muted">
        성공한 과제 수, 처음 한 번에 실패한 과제 수, 자체 점검 점수는 이 파일에서 바로 읽어 옵니다. 각 실험의 결과 화면에도 같은 숫자가 나옵니다. 그림에 적은 지시문의 내용은 실험 설정 파일에서 옮겨 적었습니다.{generated ? ` 이 파일은 ${generated.slice(0, 16).replace('T', ' ')} UTC에 만들었습니다.` : ''}
      </div>
    </aside>
  )
}

/** Where the code a model wrote was run, for the data box under the time-limit note. */
const executionPlaceLabels: Record<string, string> = {
  subprocess: '빌린 서버에서 바로 실행',
  code_interpreter: 'Azure가 마련한 환경에서 실행',
  sandbox: '샌드박스에서 실행',
}

function RuntimeDataSource({ benchmark }: { benchmark: ReadyRuntimeBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="이 글에 쓴 실행 시간 데이터">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">이 글에 쓴 데이터</span>
        <a href={`${import.meta.env.BASE_URL}generated/runtime-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          시간 한도와 사건 기록 (runtime-note.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          실험 보고서 모음 (reports-index.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/main/${benchmark.sources.workflow}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          지금 쓰는 실행 설정 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/actions/runs/${benchmark.incident.action_run_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          강제로 꺼진 실행 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${benchmark.incident.workflow_commit}/${benchmark.sources.workflow}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          그날의 실행 설정 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${benchmark.incident.fix.commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          타이머를 고친 코드 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${benchmark.incident.source_record_commit}/CHANGELOG.md`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          사건을 적어 둔 기록 <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} · ${formatMinutes(row.duration)} · ${executionPlaceLabels[row.executionMode] ?? row.executionMode}`}
            className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        지금 실행 설정에서 타이머의 기본값은 {benchmark.currentPolicy.watchdog_minutes}분, 과제를 돌리는 시간 한도는 {benchmark.currentPolicy.step_timeout_minutes}분입니다. 설정 파일의 Step 2a(condition_a) 단계에 걸린 값입니다. 위에 적은 시간은 실험을 시작해서 끝날 때까지 잰 것이라, 여러 번 이어 돌린 exp025와 exp026에서는 실행 한 번의 시간과 같지 않습니다. 실행과 실행 사이에 멈춰 있던 시간도 들어 있습니다.
      </div>
    </aside>
  )
}

function IntegrityDataSource({ benchmark }: { benchmark: ReadyIntegrityBenchmark }) {
  const repo = 'https://github.com/hyeonsangjeon/gdpval-realworks'
  const history = benchmark.history
  return (
    <aside className="mb-12 border-y border-dash-border py-5 text-[11px]/[1.75] text-dash-text-secondary" aria-label="이 글에 쓴 비교 데이터">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">이 글에 쓴 데이터</span>
        <a href={`${import.meta.env.BASE_URL}generated/integrity-note.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          두 실험의 비교 기록 (integrity-note.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${import.meta.env.BASE_URL}generated/reports-index.json`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          실험 보고서 모음 (reports-index.json) <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/blob/${history.parent_commit}/batch-runner/core/subprocess_runner.py`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          고치기 전의 실행 코드 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.core_fix_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          두 문제를 고친 코드 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.followup_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          뒤이어 정리한 코드 <ExternalLink className="h-3 w-3" />
        </a>
        <a href={`${repo}/commit/${history.merge_commit}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400">
          PR #38 전체 <ExternalLink className="h-3 w-3" />
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2">
        {benchmark.rows.map((row) => (
          <ExperimentDetailLink
            key={row.shortId}
            experimentId={row.shortId}
            label={`${row.shortId} · ${row.totalTasks}개 중 ${row.successCount}개 성공 · ${row.successRatePct.toFixed(1)}%`}
            className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        성공 수, 오류 수, 5점 미만인 과제 수는 실행한 날의 원본이 아니라 저장소에 지금 있는 두 보고서에서 읽어 옵니다.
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
        {usesPromptBenchmark && reportsLoading && <BenchmarkDataState message="실험 결과를 불러오는 중입니다." />}
        {usesPromptBenchmark && reportsError && <BenchmarkDataState error message={`실험 결과 파일을 불러오지 못해 글을 보여 드릴 수 없습니다: ${reportsError}`} />}
        {usesPromptBenchmark && promptBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`실험 결과 파일에 ${promptBenchmark.missingIds.join(', ')}의 기록이 없어 글을 보여 드릴 수 없습니다.`} />
        )}
        {usesPromptBenchmark && promptBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`실험 결과 파일에 적힌 ${promptBenchmark.invalidIds.join(', ')}의 숫자가 서로 맞지 않아 글을 보여 드릴 수 없습니다.`} />
        )}
        {usesRuntimeBenchmark && (reportsLoading || runtimeLoading) && <BenchmarkDataState message="이 글에 쓴 실행 시간 데이터를 불러오는 중입니다." />}
        {usesRuntimeBenchmark && reportsError && <BenchmarkDataState error message={`실험 보고서를 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reportsError}`} />}
        {usesRuntimeBenchmark && runtimeError && <BenchmarkDataState error message={`실행 시간 기록을 불러오지 못해 본문을 보여 드릴 수 없습니다: ${runtimeError}`} />}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`실험 보고서 모음에 ${runtimeBenchmark.missingIds.join(', ')} 결과가 없어 본문을 보여 드릴 수 없습니다.`} />
        )}
        {usesRuntimeBenchmark && runtimeBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`${runtimeBenchmark.invalidSources.join(', ')} 데이터가 예상과 달라 본문을 보여 드릴 수 없습니다.`} />
        )}
        {usesIntegrityBenchmark && (reportsLoading || integrityLoading) && <BenchmarkDataState message="이 글에 쓴 비교 데이터를 불러오는 중입니다." />}
        {usesIntegrityBenchmark && reportsError && <BenchmarkDataState error message={`실험 보고서를 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reportsError}`} />}
        {usesIntegrityBenchmark && integrityError && <BenchmarkDataState error message={`두 실험의 비교 기록을 불러오지 못해 본문을 보여 드릴 수 없습니다: ${integrityError}`} />}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'missing' && (
          <BenchmarkDataState error message={`실험 보고서 모음에 ${integrityBenchmark.missingIds.join(', ')} 결과가 없어 본문을 보여 드릴 수 없습니다.`} />
        )}
        {usesIntegrityBenchmark && integrityBenchmark?.status === 'invalid' && (
          <BenchmarkDataState error message={`${integrityBenchmark.invalidSources.join(', ')} 데이터가 예상과 달라 본문을 보여 드릴 수 없습니다.`} />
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
              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">요약</span>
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
                      <li key={point} className="flex gap-4 py-4 text-[15px] md:text-base leading-[1.75] text-pretty break-keep text-dash-text-secondary">
                        <span className="font-mono text-[10px] text-emerald-500 pt-1.5">{String(pointIndex + 1).padStart(2, '0')}</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {section.callout && (
                  <div className={isReflective
                    ? 'mt-10 border-y border-dash-border px-1 md:px-6 py-6 font-journal-serif text-[15px]/[1.9] md:text-[16px]/[1.9] text-pretty break-keep text-dash-text-secondary'
                    : 'mt-8 bg-dash-surface/60 border-y border-dash-border px-5 py-5 text-[13px] md:text-sm text-pretty break-keep text-dash-text leading-7'}>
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
                    <div className="text-xs text-pretty break-keep text-dash-text-secondary leading-[1.7]">{source.detail}</div>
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