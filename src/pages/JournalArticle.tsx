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

const executionModeLabels: Record<string, string> = {
  subprocess: '직접 실행',
  code_interpreter: '코드 인터프리터',
  sandbox: '샌드박스',
}

const missingIdentityLabels: Record<string, string> = {
  execution_git_sha: '실행 프로그램의 버전',
  input_dataset_revision: '과제 데이터의 버전',
  azure_model_revision: 'Azure가 제공한 모델의 세부 버전',
  runner_environment_identity: '실행 서버의 환경',
}

/**
 * exp013 tasks recorded as a success although the self-check scored them under
 * the pass mark of 5. No data file carries this count, so it is written here
 * and integrity-note.test.mjs recounts it from the checked-in report table.
 */
const EXP013_SUCCESS_BELOW_PASS_MARK = 47

function resolveRuntimeArticle(article: JournalArticleData, benchmark: ReadyRuntimeBenchmark) {
  const [exp008, exp010, exp025, exp026] = benchmark.rows
  const [firstRound, secondRound] = exp026.recoveryRounds
  const policy = benchmark.currentPolicy
  const incident = benchmark.incident
  const incidentDay = formatMonthDay(incident.started_at)
  const exp026QaFailed = exp026.totalTasks - exp026.successCount - exp026.errorCount

  return {
    metrics: [
      { value: `${exp026.totalTasks}개`, label: '실험마다 돌린 과제', note: undefined },
      { value: `${policy.job_timeout_minutes}분`, label: '실행 한 번의 시간 한도', note: undefined },
      { value: `약 ${incident.approx_minute}분`, label: `${incidentDay}에 꺼진 시점`, note: undefined },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `${incidentDay} 실행은 과제를 돌리는 단계의 ${incident.policy.step_timeout_minutes}분 한도에 걸려 강제로 꺼졌고, 고친 뒤에는 ${policy.watchdog_minutes}분에 스스로 멈추며 단계 한도 ${policy.step_timeout_minutes}분과 실행 한도 ${policy.job_timeout_minutes}분이 그 뒤에 있음을 보여 주는 시간표`,
      caption: `${incidentDay}에는 과제를 돌리는 단계가 ${incident.policy.step_timeout_minutes}분 한도에 걸려 강제로 꺼졌습니다. 고친 뒤에는 ${policy.watchdog_minutes}분이 되면 프로그램이 스스로 멈추고 다음 실행에 넘깁니다. 과제를 돌리는 단계의 한도는 ${policy.step_timeout_minutes}분, 준비와 정리까지 포함한 실행 전체의 한도는 ${policy.job_timeout_minutes}분입니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `7월의 ${exp026.shortId}이 다시 돌린 과제 ${exp026.retriedCount}개의 결과입니다. ${firstRound.recovered}개는 재실행 1회차에서 성공해 끝났고, 2회차까지 간 ${secondRound.attempted}개 중에서는 ${secondRound.recovered}개만 성공했습니다.`,
      data: exp026.recoveryRounds.map((round) => ({
        label: round.round === 1 ? '1회차에서 끝남' : `${round.round}회차까지 감`,
        primary: round.recovered,
        secondary: round.stillFailed,
      })),
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'runtime-incident') {
        return {
          ...section,
          paragraphs: [
            '과제마다 걸리는 시간이 크게 달라서, 몇 개만 돌려 보고 전체 시간을 어림하기는 어렵습니다. exp026에서 세계은행의 경제 전망을 기사로 쓰는 과제는 20초, 순간이동 장치 속 배우가 사라지는 영화 장면을 합성하는 과제는 14분이 걸렸습니다. 과제는 한 번에 하나씩 차례로 돌기 때문에 이 시간이 모두 쌓입니다. 결과를 점검하고, 오류가 나면 다시 시도하는 시간도 더해집니다.',
            `3월의 ${exp008.shortId}은 ${formatHours(exp008.duration)}, ${exp010.shortId}은 ${formatHours(exp010.duration)}이 걸려 각각 실행 한 번으로 끝났습니다. 더 긴 실험은 여러 번의 실행으로 나눕니다. 실행 하나가 제한 시간 전에 멈추면, 다음 실행이 남은 과제부터 이어받습니다. 이 글에서는 이것을 "이어 돌리기"라고 부르겠습니다.`,
            `${incidentDay}, ${incident.experiment_id}를 돌리던 실행이 약 ${incident.approx_minute}분 만에 강제로 꺼졌습니다(${incident.event}). ${exp025.totalTasks}개를 한 바퀴 도는 데 약 250분이 걸렸고, 오류가 났거나 자체 점검에서 떨어진 86개를 다시 돌리다가 63번째에서 멈췄습니다. 실행 전체의 한도인 ${incident.policy.job_timeout_minutes}분까지는 시간이 남아 있었습니다. 하지만 과제를 돌리는 단계에는 ${incident.policy.step_timeout_minutes}분 한도를 따로 걸어 두었고, 여기에 먼저 걸렸습니다.`,
            `꺼지면서 다음 실행에 넘겨줄 기회도 사라졌습니다. 이어받게 하려면 프로그램이 "남은 과제가 있다"고 적어 두고 멈춰야 하는데, 갑자기 꺼져서 그러지 못했습니다. 뒤따르는 단계는 남은 과제가 0개라고 읽었고, 다음 실행은 시작되지 않았습니다. 결국 ${exp025.totalTasks}개를 처음부터 다시 돌려야 했습니다.`,
          ],
          callout: `이 글의 ${policy.job_timeout_minutes}분은 이 프로젝트의 실행 설정에 걸린 한도입니다. GitHub Actions를 쓰는 모든 곳에 똑같이 적용되는 규칙이라는 뜻은 아닙니다.`,
        }
      }
      if (section.benchmarkNarrative === 'runtime-policy') {
        return {
          ...section,
          paragraphs: [
            '제한 시간이 되기 전에 스스로 멈추려면 시간을 재는 타이머가 필요합니다. 타이머는 이미 있었지만, 과제를 처음 돌리는 동안에만 시간을 확인했습니다. 실패한 과제를 다시 돌리는 재실행 단계에서는 확인하지 않았습니다. 그래서 재실행이 길어졌을 때 스스로 멈추지 못했습니다.',
            `${formatMonthDay(incident.fix.applied_at)}에 두 가지를 고쳤습니다. 재실행 단계에서도 과제를 하나 시작할 때마다 시간을 확인하게 했고, 과제를 돌리는 단계의 한도를 ${incident.fix.step_timeout_before_minutes}분에서 ${incident.fix.step_timeout_after_minutes}분으로 늘렸습니다. 타이머는 ${policy.watchdog_minutes}분이 되면 프로그램을 멈추므로 계산상 ${policy.step_timeout_headroom_minutes}분이 남습니다. 결과를 올리고 다음 실행을 시작시키는 데 쓸 시간입니다.`,
            `다만 이 ${policy.step_timeout_headroom_minutes}분이 반드시 남는다고 보장할 수는 없습니다. 타이머는 과제와 과제 사이에서만 시간을 보기 때문에, 긴 과제를 돌리던 중이면 ${policy.watchdog_minutes}분을 넘겨서야 멈춥니다. 실행 전체의 ${policy.job_timeout_minutes}분은 도구를 설치하는 준비 시간부터 세므로, 단계 한도보다 먼저 끝날 수도 있습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'runtime-results') {
        return {
          ...section,
          paragraphs: [
            `타이머를 고친 뒤에 돌린 실험은 ${exp025.shortId}와 ${exp026.shortId}입니다. ${exp025.shortId}는 실행 두 번을 이어 ${formatHours(exp025.duration)} 만에 ${exp025.totalTasks}개를 다 돌았습니다. 3월의 exp008과 exp010은 고치기 전에 돌렸고 제한에 걸리지도 않았으니, 새 방식이 통했다는 근거로 삼지 않습니다.`,
            `${exp026.shortId}은 실행 여덟 번을 이어 끝났습니다. 기록된 시간은 ${formatHours(exp026.duration)}이지만 그동안 계속 돌아간 것은 아닙니다. 이어 돌리기를 다섯 번까지만 하도록 정해 두었는데 그 안에 끝나지 않아 7월 11일에 멈췄습니다. 13일에 한도를 열 번으로 늘려 사람이 다시 시작할 때까지 이틀쯤 멈춰 있었습니다.`,
            `${exp026.shortId} 보고서에는 다시 돌린 과제가 ${exp026.retriedCount}개로 적혀 있습니다. ${firstRound.recovered}개는 재실행 1회차에서 성공했고, 나머지 ${secondRound.attempted}개는 2회차까지 갔습니다. 2회차에서는 ${secondRound.recovered}개만 성공했습니다. 끝내 남은 ${secondRound.stillFailed}개 가운데 ${exp026QaFailed}개는 자체 점검에서 합격선을 넘지 못했고, ${exp026.errorCount}개는 실행하다 오류가 났습니다.`,
            `최종 기록은 ${exp026.totalTasks}개 중 성공 ${exp026.successCount}개입니다. 다시 돌리면 성공이 늘어나지만, 남은 과제까지 계속 풀어 주지는 못했습니다. 2회차에서 왜 잘 풀리지 않았는지는 이 기록만으로 알 수 없습니다.`,
          ],
        }
      }
      return section
    }),
  }
}

function resolveIntegrityArticle(article: JournalArticleData, benchmark: ReadyIntegrityBenchmark) {
  const { before, after, observedGapPctPoints, successDifference } = benchmark
  const gapPoints = Math.abs(observedGapPctPoints).toFixed(1)
  const missingIdentities = benchmark.interpretation.missing_execution_identities
    .map((identity) => missingIdentityLabels[identity] ?? identity)
    .join(', ')

  return {
    metrics: [
      { value: `${before.successRatePct.toFixed(1)}%`, label: `3월 ${before.shortId}의 성공률`, note: `${before.totalTasks}개 중 ${before.successCount}개` },
      { value: `${after.successRatePct.toFixed(1)}%`, label: `5월 ${after.shortId}의 성공률`, note: `${after.totalTasks}개 중 ${after.successCount}개` },
      { value: `${observedGapPctPoints.toFixed(1)}%p`, label: '두 성공률의 차이', note: '고친 효과를 잰 값이 아님' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `고치기 전의 ${before.shortId}은 성공률 ${before.successRatePct.toFixed(1)}퍼센트이고 점검에서 떨어진 과제도 성공으로 남을 수 있었으며, 고친 뒤의 ${after.shortId}는 ${after.successRatePct.toFixed(1)}퍼센트이고 떨어진 과제를 점검 탈락으로 적는다는 비교`,
      caption: `두 실험 사이에 "성공"으로 적는 규칙이 바뀌었습니다. 성공률은 ${gapPoints}%포인트 낮아졌지만, 이것은 두 기록의 차이일 뿐 프로그램을 고친 효과를 잰 값이 아닙니다.`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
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
            `3월의 ${before.shortId}은 ${before.totalTasks}개 가운데 ${before.successCount}개를 성공으로 기록했습니다. 성공률로는 ${before.successRatePct.toFixed(1)}%입니다. 같은 설정으로 5월에 다시 돌린 ${after.shortId}는 ${after.successCount}개, ${after.successRatePct.toFixed(1)}%였습니다. 성공이 ${Math.abs(successDifference)}개, 성공률로는 ${gapPoints}%포인트 줄었습니다.`,
            `줄어든 만큼 다른 두 항목이 늘었습니다. 자체 점검에서 떨어졌다는 뜻의 "점검 탈락"은 3월에 ${before.residualCount}개였는데 5월에는 ${after.residualCount}개이고, 실행 오류는 ${before.errorCount}개에서 ${after.errorCount}개가 됐습니다. 보고서 첫머리의 요약에는 이 ${after.residualCount}개가 왜 빠졌는지 나오지 않습니다. 과제별 표까지 열어 봐야 모두 "점검 탈락"임을 알 수 있습니다.`,
            `두 실험 사이에 프로그램도 바뀌었습니다. ${formatMonthDay(benchmark.history.applied_at)}에 고친 것 가운데 이 비교와 관계있는 것은 두 가지입니다. 하나는 점검에서 떨어진 과제를 기록하는 방법이고, 다른 하나는 모델이 쓴 코드에 참고 파일 목록을 붙여 주는 부분입니다. 아래에서 하나씩 보겠지만, 이 변화가 숫자를 바꾼 원인이라고 단정하지는 않겠습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-qa-failed') {
        return {
          ...section,
          paragraphs: [
            '두 실험에서 자체 점검의 합격선은 10점 만점에 5점입니다. 정해 둔 횟수 안에 5점을 받지 못한 과제는 "점검 탈락"으로 적고 재실행 회차에서 다시 돌리기로 되어 있었습니다. 그런데 고치기 전의 코드는 점수가 모자라도 "성공"이라는 기록을 바꾸지 않았습니다. 그래서 점검에서 떨어진 과제가 "성공"으로 남을 수 있었습니다.',
            `3월 보고서의 과제별 표를 세어 보면 "성공" ${before.successCount}개 가운데 ${EXP013_SUCCESS_BELOW_PASS_MARK}개가 5점 미만입니다. 그중에는 공공기관의 AI와 자동화를 다룬 학술 논문 다섯 편을 찾아 한 쪽짜리 표로 정리하는 과제가 있습니다. 모델은 자기가 만든 문서에 실제 논문 대신 임시로 채운 항목이 들어 있다고 지적하며 2점을 줬습니다. 그래도 기록은 "성공"이었습니다.`,
            `고친 뒤에는 이런 과제가 "점검 탈락"으로 남습니다. 같은 논문 과제는 5월에도 2점을 받았고, 이번에는 "점검 탈락"으로 기록됐습니다. 5월의 "성공" ${after.successCount}개에는 5점 미만이 하나도 없습니다. 5월에 "점검 탈락"이 된 ${after.residualCount}개를 3월 표에서 찾아보면 모두 "성공"으로 적혀 있습니다.`,
            '예외가 하나 있습니다. 점검을 맡긴 요청이 실패했거나 모델의 답을 읽지 못해 점수가 아예 없는 과제는 고친 뒤에도 "성공"으로 둡니다. 결과물이 나쁘다고 확인된 것은 아니기 때문입니다. 두 보고서의 "성공"에는 모두 점수가 있어서, 여기에 해당하는 과제는 없었습니다.',
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-available-files') {
        return {
          ...section,
          paragraphs: [
            '과제에는 엑셀이나 PDF 같은 참고 파일이 딸려 오기도 합니다. 우리 프로그램은 모델이 쓴 코드를 실행하기 전에, 어떤 파일이 있는지 적은 목록을 코드 맨 위에 붙입니다. 그런데 고치기 전에는 코드를 먼저 저장하고 나서 목록을 붙였고, 붙인 뒤에 다시 저장하지 않았습니다. 실제로 실행된 것은 목록이 없는 코드였습니다.',
            '고친 뒤에는 목록까지 붙인 코드를 다시 저장하고 실행합니다. 다만 이것이 성공률을 올렸는지 내렸는지, 얼마나 움직였는지는 알 수 없습니다. 다른 조건을 그대로 두고 이 부분만 바꿔 돌려 본 결과가 없기 때문입니다.',
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-comparison') {
        return {
          ...section,
          paragraphs: [
            `두 실험의 설정 파일에서 과제 범위, 모델과 지시문, 실행 설정은 똑같습니다. 모델은 ${before.model}, 실행 방식은 ${executionModeLabels[before.executionMode] ?? before.executionMode}, 과제는 ${before.totalTasks}개입니다. 그래서 같은 실험의 두 기록으로 나란히 놓을 수는 있습니다.`,
            `하지만 두 숫자는 같은 것을 센 값이 아닙니다. 3월의 "성공"에는 5점 미만인 과제가 섞여 있고, 5월에는 그런 과제를 최대 두 번 더 돌려 본 뒤에도 5점이 안 되면 "성공"에서 뺐습니다. 3월 결과에서 5점 이상만 세면 ${before.successCount - EXP013_SUCCESS_BELOW_PASS_MARK}개로 5월보다 오히려 적습니다. 다만 5월에는 다시 해 볼 기회가 더 있었으므로, 5월이 나아졌다고 볼 수도 없습니다.`,
            `왜 줄었는지 가려내는 데 필요한 정보도 빠져 있습니다. ${missingIdentities}이 보고서에 적혀 있지 않습니다. 두 실험은 날짜와 실행 환경도 다르고, 모델이 매번 같은 답을 내도록 고정하지도 않았습니다. 그래서 ${gapPoints}%포인트 차이를 두고 "모델이 나빠졌다"거나 "프로그램을 고친 효과다"라고 말할 수는 없습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'integrity-decision') {
        return {
          ...section,
          paragraphs: [
            '이후의 비교에서는 모델과 지시문 같은 설정뿐 아니라, 어떤 프로그램으로 돌렸고 무엇을 "성공"으로 세었는지도 실험 조건으로 적습니다. 규칙이 바뀐 곳에는 그때의 코드와 날짜를 함께 남깁니다.',
            '지난 결과를 지우지는 않습니다. 대신 어떤 규칙으로 센 숫자인지 표시하고, 다시 확인할 정보가 없으면 원인을 말하지 않습니다. 성공률이 낮아진 것을 좋은 일이라고 하지도 않겠습니다. 무엇을 센 숫자인지 정확히 밝히는 쪽을 택했습니다.',
            '이 글에서 믿어도 되는 것은 두 보고서에 적힌 숫자와, 그 사이에 세는 규칙이 바뀌었다는 사실까지입니다. 5점이라는 합격선도 모델이 스스로 매긴 점수에 그은 것이라, 결과물이 실제로 쓸 만한지는 말해 주지 않습니다. 두 실험 모두 2026년 12월 22일까지 외부 채점을 받지 않았습니다.',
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
  const formatSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}초`
  const formatModel = (model: string) => model.replace(/^gpt/, 'GPT')
  const successSequence = benchmark.rows.map((row) => row.information.success).join('개, ')
  const missingRecordNames: Record<string, string> = {
    execution_git_sha: '실행한 코드의 버전',
    input_dataset_revision: '과제 데이터의 버전',
    azure_model_revision: '모델의 세부 버전',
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
  // The same four self-check scores in exp011 and in exp012: drums, saxophone, bass, showreel.
  const audioTaskScores = [6, 6, 6, 3]

  return {
    metrics: [
      { value: `${audioTaskCount}개`, label: '소리 파일이 딸린 과제', note: '듣는 모델을 쓸 수 있음' },
      { value: `${videoTaskCount}개`, label: '영상 파일이 딸린 과제', note: '보는 단계를 쓸 수 있음' },
      { value: `${total - audioTaskCount - videoTaskCount}개`, label: '둘 다 없는 과제', note: '듣거나 볼 것이 없음' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `세 실험을 나란히 놓은 그림. ${exp011.shortId}은 도구만 알려 주고 정보 산업 과제 ${total}개 중 ${exp011.information.success}개 성공, ${exp012.shortId}는 소리를 듣는 모델을 더해 ${exp012.information.success}개 성공, ${exp026.shortId}은 소리도 듣고 영상도 보게 하면서 모델과 실행 방식까지 바꿔 ${exp026.information.success}개 성공`,
    } : undefined,
    // No chart: its two measures are the ones already printed on the three cards of the picture.
    chart: undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'perception-baseline') {
        return {
          ...section,
          paragraphs: [
            `${exp011.shortId}은 도구를 알려 주면 오류로 끝나던 과제가 나아지는지 본 실험입니다. 음질이 높은 녹음 파일(24비트 WAV)을 열지 못하는 것이 그런 오류의 한 예였습니다. 그래서 여러 도구를 실행 서버에 설치하고, 지시문에 그 목록과 사용법을 적어 줬습니다.`,
            `그래도 모델이 소리를 들은 것은 아닙니다. 우리 프로그램은 엑셀이나 워드 파일의 내용은 글로 뽑아 모델에게 보여 주지만, 소리 파일은 이름과 크기만 알려 줍니다.`,
            `그런데도 정보 산업 과제 ${total}개 중 ${exp011.information.success}개가 "성공"으로 기록됐습니다. 이때는 실행이 오류 없이 끝나기만 하면 성공으로 적었기 때문입니다. 모델이 자기 결과물에 점수를 매기는 자체 점검(Self-QA)에서도 소리 파일은 이름과 크기만 보였습니다. 그러니 이 숫자는 완성된 소리가 제대로 됐는지를 말해 주지 않습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-audio') {
        return {
          ...section,
          paragraphs: [
            `${exp012.shortId}에서는 소리를 들을 수 있는 모델 ${exp012Audio.deployment}를 함께 썼습니다. 과제에 소리 파일이 있으면 이 모델이 업무 지시와 소리를 먼저 받아, 들은 내용을 글로 적습니다. 결과물을 만드는 ${formatModel(exp012.model)}은 그 글을 지시문과 함께 읽습니다. 듣게 하면 나아지는지 비교하려고, 만드는 모델과 실행 방식은 ${exp011.shortId}과 같게 두었습니다.`,
            `소리 파일이 딸린 과제는 ${audioTaskCount}개입니다. 드럼 녹음에 맞춰 새 반주를 만드는 일, 어긋난 색소폰 녹음을 제자리에 맞춰 다시 섞는 일, 베이스의 틀린 음을 고치는 일, 음악에 맞춰 컴퓨터 그래픽 회사의 홍보 영상을 편집하는 일입니다. 네 과제는 ${exp011.shortId}과 ${exp012.shortId}에서 모두 "성공"이었고, 자체 점검 점수도 차례로 ${audioTaskScores.map((score) => `${score}점`).join(', ')}으로 똑같았습니다.`,
            `그렇다고 들려줘도 소용없다고 말할 수는 없습니다. 자체 점검은 소리를 듣지 못하니, 결과물의 소리가 나아졌더라도 점수에 드러나기 어렵습니다. 듣는 모델이 정말 답했는지도 모릅니다. 오류가 나도 프로그램은 멈추지 않고 넘어가게 되어 있었는데, 불렀는지와 답이 왔는지를 과제별로 적어 두지 않았습니다. 게다가 두 실험 모두 한 번씩만 돌렸습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-sandbox') {
        return {
          ...section,
          paragraphs: [
            `${exp026.shortId}에서는 영상을 보는 단계도 넣었습니다. 영상 하나에서 장면 ${exp026Video.frames_per_video}개, 과제 하나에서 최대 ${exp026Video.max_total_frames}개를 뽑아 모델에게 보여 주고, 본 내용을 글로 적게 했습니다. 영상 파일이 딸려 이 단계를 쓸 수 있는 과제는 ${videoTaskCount}개였습니다.`,
            `바뀐 것은 더 있습니다. 결과물을 만드는 모델을 ${formatModel(exp026.model)}로 바꿨고, 도구와 사용 설명서를 묶은 꾸러미(Skills)를 프로그램이 과제마다 최대 ${architecture.exp026.max_skills}개까지 골라 줬습니다. 코드를 돌리는 곳도 일반 실행 서버에서 샌드박스로 옮겼습니다. 이렇게 한꺼번에 바꾸면 결과가 달라져도 무엇 때문인지 가려낼 수 없습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-results') {
        return {
          ...section,
          heading: `성공 ${successSequence}개를 그대로 비교할 수 없는 이유`,
          paragraphs: [
            `정보 산업 과제 ${total}개의 성공률은 ${exp011.shortId}이 ${exp011.information.successRatePct.toFixed(1)}%, ${exp012.shortId}가 ${exp012.information.successRatePct.toFixed(1)}%, ${exp026.shortId}이 ${exp026.information.successRatePct.toFixed(1)}%입니다. 듣고 보게 할수록 나빠진 것처럼 보이지만, 성공하지 못한 것은 모두 15초나 30초짜리 광고 영상을 만드는 과제였습니다. 여기에는 소리 파일도 영상 파일도 딸려 있지 않아서, 듣거나 보는 단계가 쓰일 일이 없었습니다.`,
            `그중 두 번은 영상 편집 도구 MoviePy에서 오류가 났고, 한 번은 자체 점검에서 4점을 받아 떨어졌습니다. 듣고 보는 단계를 넣었다고 영상을 만드는 도구까지 잘 돌아간 것은 아니었습니다.`,
            `"성공"의 기준도 중간에 바뀌었습니다. 3월에는 자체 점검에서 기준인 ${passingScore}점을 받지 못해도 성공으로 남았습니다. 홍보 영상을 편집하는 과제는 영상 대신 계획 문서만 내서 ${audioTaskScores[3]}점을 받았는데도 ${exp011.shortId}과 ${exp012.shortId}에서 성공이었습니다. 5월 17일부터는 이런 과제를 "점검 탈락"으로 적고 다시 돌립니다.`,
            `이 ${total}개에서 과제 하나에 걸린 시간은 평균 ${benchmark.rows.map((row) => formatSeconds(row.information.avgLatencyMs)).join(', ')}였습니다. 소리와 영상을 분석한 시간이나 앞서 실패한 시도는 빠진 값이라, ${exp026.shortId}이 듣고 보느라 느려졌다고 할 수는 없습니다. 모델과 실행 방식도 달라서 정확한 이유는 모릅니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'perception-decision') {
        return {
          ...section,
          paragraphs: [
            `세 실험에는 빠진 기록이 더 있습니다. ${missingRecords}도 적어 두지 않았습니다. 그래서 언제 무엇을 바꿨는지 변경 기록을 뒤져 봐도, 그중 무엇이 숫자를 바꿨는지는 짚을 수 없습니다.`,
            `7월 14일부터는 과제마다 듣는 모델을 불렀는지, 몇 글자짜리 답이 왔는지를 남깁니다. 그날 과제 50개로 돌린 다른 실험 exp027에서는 소리 파일이 딸린 과제 ${audioTaskCount}개 모두 답이 왔습니다. 하지만 이 실험도 듣는 단계를 켠 채 돌려서, 껐을 때와 비교할 수는 없습니다. 만드는 모델이 그 답을 실제로 참고했는지도 아직 적지 않습니다.`,
            `세 실험에 무엇을 넣었고 어떤 숫자가 기록됐는지는 믿어도 됩니다. 하지만 들려준 것이 도움이 됐는지는 아직 말할 수 없습니다. 알아내려면 듣는 모델이 정말 답했는지 확인하면서 그 단계만 켜고 끈 비교가 필요하고, 결과물의 소리를 직접 들어 보는 채점도 있어야 합니다. 2026년 12월 22일 현재 그렇게 비교한 결과는 없습니다.`,
          ],
        }
      }
      return section
    }),
  }
}

function resolveSuccessArticle(article: JournalArticleData, benchmark: ReadySuccessBenchmark) {
  const { report, workbook, briefing, selfCheck } = benchmark
  const { passingScore } = selfCheck
  const expectedCompanies = workbook.request.expected_company_count
  const [asOfYear, asOfMonth, asOfDay] = workbook.request.as_of_date.split('-').map(Number)
  const statusNames = { success: '성공', qa_failed: '점검 탈락' } as const
  const workbookStatus = statusNames[workbook.observed.status]
  const briefingStatus = statusNames[briefing.observed.status]
  const tasksWith = (matches: (score: number) => boolean) => selfCheck.byScore
    .filter((row) => matches(row.score))
    .reduce((sum, row) => sum + row.tasks, 0)
  const failedCheckCount = tasksWith((score) => score < passingScore)
  const errorCount = report.totalTasks - report.successCount - failedCheckCount
  // Written by hand: how many of the result files this note opened.
  const openedTaskCount = 2

  return {
    metrics: [
      { value: `${report.successCount}/${report.totalTasks}`, label: '"성공"으로 기록된 과제', note: `나머지는 ${statusNames.qa_failed} ${failedCheckCount}개, 오류 ${errorCount}개` },
      { value: `${report.retriedCount}개`, label: '다시 돌린 과제', note: '처음에 성공하지 못함' },
      { value: `${openedTaskCount}개`, label: '파일을 직접 열어 본 과제', note: '나머지는 열어 보지 않음' },
    ],
    hero: article.hero ? {
      ...article.hero,
      alt: `금융 분석가의 과제 두 개를 비교한 그림. S&P 500 기업 엑셀은 ${workbookStatus}, 자체 점검 ${workbook.observed.self_qa_score}점이고 ${expectedCompanies}곳 중 ${workbook.inspection.unique_tickers}개 종목만 있음. 라틴아메리카 핀테크 발표 자료는 ${briefingStatus}, 자체 점검 ${briefing.observed.self_qa_score}점이고 파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽에 세 주제가 있지만 내용이 맞는지는 모름. 따로 채점한 기록은 둘 다 없음`,
    } : undefined,
    chart: article.comparisonChart ? {
      ...article.comparisonChart,
      description: `막대의 높이는 그 점수를 받은 과제 수입니다. ${passingScore}점부터 "성공"이고, 오류로 끝난 ${errorCount}개는 점수가 없어 뺐습니다.`,
      data: selfCheck.byScore.map(({ score, tasks }) => ({
        label: `${score}점`,
        primary: score < passingScore ? 0 : tasks,
        secondary: score < passingScore ? tasks : 0,
      })),
      caveat: `이 글에서 열어 본 엑셀은 ${workbook.observed.self_qa_score}점, 발표 자료는 ${briefing.observed.self_qa_score}점을 받았습니다.`,
    } : undefined,
    sections: article.sections.map((section) => {
      if (section.benchmarkNarrative === 'success-expectation') {
        return {
          ...section,
          paragraphs: [
            `처음 ${report.successRatePct.toFixed(1)}%라는 숫자를 봤을 때 우리는 결과물 대부분을 그대로 써도 되겠다고 생각했습니다. 그런데 같은 보고서에 마음에 걸리는 숫자가 있었습니다. 과제 ${report.retriedCount}개는 한 번에 성공하지 못해 다시 돌린 것이었고, 모델이 자기 결과물에 매긴 점수는 평균 ${report.avgQaScore.toFixed(2)}점이었습니다.`,
            `점수가 높지 않은데도 열에 아홉이 성공인 것은, ${passingScore}점만 받으면 성공으로 기록되기 때문입니다. 성공한 ${report.successCount}개 가운데 ${tasksWith((score) => score === passingScore)}개는 기준에 딱 걸린 ${passingScore}점이었습니다. 그래서 결과 파일을 직접 열어 보기로 했습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-status') {
        return {
          ...section,
          paragraphs: [
            `${report.totalTasks}개를 모두 열어 볼 수는 없어서 두 개만 골랐습니다. 둘 다 금융·투자 분석가의 업무이고, 같은 모델이 같은 환경에서 만들었습니다. S&P 500 기업을 정리한 엑셀은 ${workbook.observed.self_qa_score}점을 받아 "${workbookStatus}"으로, 라틴아메리카 핀테크 시장을 소개하는 발표 자료는 ${briefing.observed.self_qa_score}점을 받아 "${briefingStatus}"으로 기록됐습니다.`,
            `결과물마다 아래 네 가지를 물었습니다. 앞의 셋은 실행 기록과 파일을 보고 답했습니다. 품질은 전문가가 채점해야 알 수 있어서 "모름"으로 남겼습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-workbook') {
        // The sectors and the two market values are read off the pinned workbook, sheet "Company
        // Detail": MSFT Diversified Banks, NVDA Pharmaceuticals, AAPL 50,000,000,000, NFLX 875,000,000,000.
        return {
          ...section,
          paragraphs: [
            `첫 번째 과제는 투자은행 분석가가 되어 고객에게 줄 엑셀을 만드는 일입니다. 미국의 대표 상장 기업 ${expectedCompanies}곳을 모은 S&P 500을 빠짐없이 넣어야 합니다. ${asOfYear}년 ${asOfMonth}월 ${asOfDay}일을 기준으로, 인터넷에 공개된 자료에서 주가수익비율(P/E)과 시가총액 등을 찾아 회사별, 업종별로 비교할 수 있게 하라는 요청이었습니다.`,
            `파일은 문제없이 열렸습니다. 시트가 ${workbook.inspection.sheet_count}개 있고, 제목 줄 고정과 필터도 되어 있었습니다. 하지만 회사 목록은 ${workbook.inspection.unique_tickers}개 종목에서 끝났습니다. 업종도 엉뚱해서 마이크로소프트는 은행, 엔비디아는 제약 회사로 분류돼 있었습니다. 계산식 없이 숫자만 있어서, 어떻게 나온 값인지도 알 수 없었습니다.`,
            `이유는 파일 안에 적혀 있었습니다. 인터넷을 쓸 수 없어서, 파일을 열고 정렬해 볼 수 있도록 임시 자료를 만들어 넣었다는 것입니다. 애플의 시가총액이 500억 달러로 넷플릭스(8,750억 달러)보다 한참 작게 적혀 있을 정도입니다. 샌드박스는 인터넷을 막아 둔 곳이라, 공개 자료를 모아 오라는 과제를 제대로 할 수 없었습니다.`,
            `이 문제는 자체 점검이 잡아냈습니다. 모델은 회사 수가 모자라고, 업종 분류가 틀렸고, 임시 자료를 썼다고 스스로 지적하며 ${workbook.observed.self_qa_score}점을 줬습니다. 그래서 이 엑셀은 성공 ${report.successCount}개에 들어가지 않았습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-briefing') {
        return {
          ...section,
          paragraphs: [
            `두 번째 과제는 투자은행 임원이 고객을 만날 때 쓸 발표 자료입니다. 과제 속 시점은 2023년 가을이고, 고객은 라틴아메리카에서 사업을 넓히려는 인터넷 기업입니다. 지역 경제, 기술·벤처 시장, 핀테크 시장을 약 ${briefing.request.approximate_slide_count}장으로 정리해 파워포인트와 PDF로 만들어 달라는 요청이었습니다.`,
            `파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽이 모두 열렸고 빈 페이지는 없었습니다. 요청한 세 주제도 차례로 들어 있었습니다. 하지만 어느 장에도 출처가 적혀 있지 않았고, 어느 나라를 먼저 볼지에 대한 판단이 타당한지도 알 수 없었습니다. 분량과 구성은 요청대로였지만, 내용이 믿을 만한지는 "모름"으로 남겼습니다.`,
            `마지막 장에는 이런 안내도 있었습니다. 인터넷을 쓸 수 없어 최신 통계 대신 일반적인 시장 지식으로 썼으니, 고객에게 보여 주기 전에 최근 투자 통계 같은 자료를 보태는 것을 고려하라는 내용입니다. 그런데도 모델은 이 자료에 ${briefing.observed.self_qa_score}점을 주고 문제점을 하나도 적지 않았습니다. 출처와 나라별 우선순위를 보태면 좋겠다는 제안만 남겼습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-interpretation') {
        return {
          ...section,
          paragraphs: [
            `"성공"이면 결과물을 그대로 써도 된다는 처음 생각은 이 기록으로는 뒷받침되지 않았습니다. 그렇다고 성공한 ${report.successCount}개가 모두 나쁘다는 뜻은 아닙니다. 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다.`,
            `파일이 멀쩡히 열린다고 부탁한 내용까지 들어 있는 것은 아니었습니다. 자체 점검은 엑셀의 문제를 잡아냈지만, 출처가 하나도 없는 발표 자료에는 ${briefing.observed.self_qa_score}점을 줬습니다. 높은 점수를 받았다고 확인을 건너뛸 수는 없습니다.`,
          ],
        }
      }
      if (section.benchmarkNarrative === 'success-decision') {
        return {
          ...section,
          paragraphs: [
            `모델만 탓할 일은 아니었습니다. 인터넷이 필요한 과제를 인터넷 없이 시킨 것도, 서로 다른 네 가지 질문을 "성공" 한 칸에 모아 적은 것도 우리였습니다.`,
            `그래서 ${report.successRatePct.toFixed(1)}%는 "성공으로 기록된 비율"이라고만 부르고, 파일과 내용과 품질은 따로 확인하기로 했습니다. 7월 21일에는 이 프로젝트의 GitHub 첫 화면도 고쳐서, 실행이 끝났는지, 파일이 멀쩡한지, 자체 점검은 어땠는지, 따로 채점했는지를 나눠 적었습니다. 바꾼 것은 설명이고, 프로그램이 "성공"을 적는 규칙은 그대로입니다.`,
            `품질에는 아직 답이 없습니다. 채점표로 결과물을 채점하는 단계가 따로 있지만, 2026년 12월 22일까지 ${report.shortId}은 채점하지 않았습니다. 그래서 성공한 ${report.successCount}개 가운데 정말 쓸 만한 것이 몇 개인지는 지금도 모릅니다.`,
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
            label={`${row.shortId} · ${executionModeLabels[row.executionMode] ?? row.executionMode} · ${formatMinutes(row.duration)}`}
            className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        지금 실행 설정에서 타이머의 기본값은 {benchmark.currentPolicy.watchdog_minutes}분, 단계 한도는 {benchmark.currentPolicy.step_timeout_minutes}분입니다. 둘 다 실험의 첫 번째 조건(condition_a)을 돌리는 단계에 걸린 값입니다. 걸린 시간은 실험을 시작해서 끝날 때까지 잰 것이라, 여러 번 이어 돌린 exp025와 exp026에서는 실행 한 번의 시간과 같지 않습니다. 실행과 실행 사이에 멈춰 있던 시간도 들어 있습니다.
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
        보고서의 숫자는 이 사이트를 배포할 때 모은 값입니다. 실행 당시의 프로그램 버전, 과제 데이터 버전, Azure 모델의 세부 버전, 서버 환경이 남아 있지 않아, 두 성공률의 차이를 프로그램을 고친 효과라고 말하지 않습니다.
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
          확인된 것과 모르는 것 <ExternalLink className="h-3 w-3" />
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
            label={`${row.shortId} 실험 페이지`}
            className="inline-flex items-center gap-1 hover:text-emerald-600 dark:hover:text-emerald-400"
          />
        ))}
      </div>
      <div className="mt-3 text-dash-text-muted">
        성공 수, 자체 점검 점수의 평균, 걸린 시간은 이 사이트를 배포할 때의 실험 보고서에서 읽어 옵니다. 딸린 파일의 종류별 과제 수와 소리 과제 네 개의 점수는 과제 목록과 보고서에서 옮겨 적었습니다.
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
        성공 수와 자체 점검 점수는 실험 보고서에서, 시트 수와 종목 수와 장수는 결과 파일을 직접 열어 잰 값에서 읽어 옵니다. 결과 파일은 AI 자료를 공유하는 사이트 Hugging Face에 있습니다. 나중에 파일이 바뀌면 알아챌 수 있도록 우리가 열어 본 버전({benchmark.huggingface.revision.slice(0, 7)})과 파일마다의 고유 번호를 적어 뒀습니다. 금융 전문가가 검토한 것은 아닙니다.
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