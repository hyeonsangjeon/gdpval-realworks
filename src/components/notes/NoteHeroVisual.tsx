import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { JournalHero } from '../../data/journal'
import { getExperimentHref, isExternalExperimentHref } from '../../data/journalLinks'
import KoreanText from './KoreanText'
import type { PromptComplexityBenchmarkRow } from '../../lib/promptComplexityBenchmark'
import type { RuntimeNoteBenchmarkSelection } from '../../lib/runtimeNoteBenchmark'
import type { IntegrityNoteSelection } from '../../lib/integrityNoteBenchmark'
import type { PerceptionSelection } from '../../lib/perceptionNoteBenchmark'
import type { SuccessBenchmarkSelection } from '../../lib/successNoteBenchmark'

const resolveAsset = (src: string) => (
  src.startsWith('http') ? src : `${import.meta.env.BASE_URL}${src.replace(/^\/+/, '')}`
)

function PromptComplexityVisual({ benchmark }: { benchmark: PromptComplexityBenchmarkRow[] }) {
  const cards = benchmark.map((row, index) => ({
    ...row,
    x: 70 + index * 380,
    title: `${row.shortId} · ${row.name}`,
    success: `${row.successCount}개 성공`,
    detail: `과제 ${row.totalTasks}개 중`,
  }))

  return (
    <>
      <text x="70" y="56" fill="hsl(var(--dash-text-secondary))" fontSize="19">지시문이 시킨 일과 성공한 과제 수</text>
      {cards.map((card) => (
        <g key={card.title}>
          <rect x={card.x} y="84" width="300" height="336" rx="8" fill="hsl(var(--dash-card))" stroke={card.color} strokeWidth="2" />
          <text x={card.x + 24} y="122" fill="hsl(var(--dash-heading))" fontSize="19" fontWeight="700">{card.title}</text>
          <text x={card.x + 24} y="148" fill="hsl(var(--dash-text-secondary))" fontSize="14">{card.mode}</text>
          {card.steps.map((step, index) => (
            <g key={step}>
              <rect
                x={card.x + 24}
                y={166 + index * 30}
                width="252"
                height="25"
                rx="3"
                fill={card.color}
                opacity={card.steps.length > 3 && index === 1 ? 0.26 : 0.1}
              />
              <text x={card.x + 34} y={183 + index * 30} fill="hsl(var(--dash-heading))" fontSize="13.5">{step}</text>
            </g>
          ))}
          <text x={card.x + 24} y="366" fill="hsl(var(--dash-heading))" fontSize="29" fontWeight="700">{card.success}</text>
          <text x={card.x + 24} y="396" fill="hsl(var(--dash-text-secondary))" fontSize="14">{card.detail}</text>
        </g>
      ))}
    </>
  )
}

type ReadyRuntimeBenchmark = Extract<RuntimeNoteBenchmarkSelection, { status: 'ready' }>
type ReadyIntegrityBenchmark = Extract<IntegrityNoteSelection, { status: 'ready' }>
type ReadyPerceptionBenchmark = Extract<PerceptionSelection, { status: 'ready' }>
type ReadySuccessBenchmark = Extract<SuccessBenchmarkSelection, { status: 'ready' }>

/** The first pass of the stopped run: "Round 0 finished ~250min" in the commit that fixed the timer. */
const STOPPED_RUN_FIRST_PASS_MINUTES = 250

function RuntimeVisual({ benchmark }: { benchmark: ReadyRuntimeBenchmark }) {
  const { currentPolicy, incident } = benchmark
  const left = 90
  const scaleX = (minutes: number) => left + (minutes / currentPolicy.job_timeout_minutes) * 920
  const firstPassX = scaleX(STOPPED_RUN_FIRST_PASS_MINUTES)
  const stoppedX = scaleX(incident.approx_minute)
  const watchdogX = scaleX(currentPolicy.watchdog_minutes)
  const stepX = scaleX(currentPolicy.step_timeout_minutes)
  const jobX = scaleX(currentPolicy.job_timeout_minutes)
  const heading = 'hsl(var(--dash-heading))'
  const secondary = 'hsl(var(--dash-text-secondary))'

  return (
    <>
      <text x={left} y="52" fill={secondary} fontSize="18">강제로 꺼진 날과 고친 뒤의 시간 한도</text>
      <text x={jobX} y="88" fill={secondary} fontSize="14" textAnchor="middle">실행 한 번의 한도 {currentPolicy.job_timeout_minutes}분</text>
      <line x1={jobX} y1="98" x2={jobX} y2="366" stroke={secondary} strokeWidth="2" strokeDasharray="5 5" />

      <text x={left} y="138" fill={heading} fontSize="16" fontWeight="700">5월 18일 · 강제로 꺼진 실행</text>
      <text x={stoppedX} y="138" fill={secondary} fontSize="14" textAnchor="end">과제를 돌리는 시간 한도 {incident.policy.step_timeout_minutes}분</text>
      <rect x={left} y="152" width={jobX - left} height="44" fill="hsl(var(--dash-card))" stroke="hsl(var(--dash-border-active))" />
      <rect x={left} y="152" width={firstPassX - left} height="44" fill="#10b981" fillOpacity="0.28" />
      <rect x={firstPassX} y="152" width={stoppedX - firstPassX} height="44" fill="#e11d48" fillOpacity="0.3" />
      <text x={(left + firstPassX) / 2} y="179" fill={heading} fontSize="15" textAnchor="middle">첫 바퀴 · 약 {STOPPED_RUN_FIRST_PASS_MINUTES}분</text>
      <text x={(firstPassX + stoppedX) / 2} y="179" fill={heading} fontSize="15" textAnchor="middle">실패한 과제 다시 돌리기</text>
      <line x1={stoppedX} y1="146" x2={stoppedX} y2="204" stroke="#e11d48" strokeWidth="4" />
      <text x={stoppedX + 12} y="230" fill={heading} fontSize="20" fontWeight="700" textAnchor="end">약 {incident.approx_minute}분에 강제로 꺼짐</text>
      <text x={stoppedX + 12} y="252" fill={secondary} fontSize="14" textAnchor="end">다시 돌리는 동안에는 시간을 확인하지 않았음</text>

      <text x={left} y="308" fill={heading} fontSize="16" fontWeight="700">5월 20일에 고친 뒤</text>
      <text x={stepX} y="308" fill={secondary} fontSize="14" textAnchor="end">과제를 돌리는 시간 한도 {currentPolicy.step_timeout_minutes}분</text>
      <rect x={left} y="322" width={jobX - left} height="44" fill="hsl(var(--dash-card))" stroke="hsl(var(--dash-border-active))" />
      <rect x={left} y="322" width={watchdogX - left} height="44" fill="#10b981" fillOpacity="0.28" />
      <rect x={watchdogX} y="322" width={stepX - watchdogX} height="44" fill="#f59e0b" fillOpacity="0.36" />
      <text x={(left + watchdogX) / 2} y="349" fill={heading} fontSize="15" textAnchor="middle">첫 바퀴와 다시 돌리기 모두 시간을 확인</text>
      <text x={(watchdogX + stepX) / 2} y="349" fill={heading} fontSize="15" textAnchor="middle">여유 {currentPolicy.step_timeout_headroom_minutes}분</text>
      <line x1={watchdogX} y1="316" x2={watchdogX} y2="374" stroke="#059669" strokeWidth="4" />
      <line x1={stepX} y1="316" x2={stepX} y2="374" stroke="#e11d48" strokeWidth="4" />
      <text x={watchdogX + 12} y="400" fill={heading} fontSize="20" fontWeight="700" textAnchor="end">{currentPolicy.watchdog_minutes}분에 스스로 멈춤</text>
      <text x={watchdogX + 12} y="422" fill={secondary} fontSize="14" textAnchor="end">남은 시간에 결과를 올리고 다음 실행을 시작시킴</text>
    </>
  )
}

const integrityColors = { passed: '#10b981', belowPassMark: '#f59e0b', error: '#e11d48' }

/** Both experiments as one bar of all their tasks, split by what the self-check said. */
const integrityBars = (benchmark: ReadyIntegrityBenchmark) => [
  { row: benchmark.before, name: `3월 · ${benchmark.before.shortId} (고치기 전)`, rule: '코드가 오류 없이 끝나고 파일이 나오면 "성공"', shortRule: '오류 없이 파일이 나오면 성공' },
  { row: benchmark.after, name: `5월 · ${benchmark.after.shortId} (고친 뒤)`, rule: '자체 점검도 5점 이상이어야 "성공"', shortRule: '점검도 5점 이상이어야 성공' },
].map((bar) => ({
  ...bar,
  segments: [
    { key: 'passed', tasks: bar.row.successCount - bar.row.successBelowPassMark, color: integrityColors.passed },
    { key: 'below-pass-mark', tasks: bar.row.belowPassMarkTaskIds.length, color: integrityColors.belowPassMark },
    { key: 'error', tasks: bar.row.errorCount, color: integrityColors.error },
  ],
}))

function IntegrityVisual({ benchmark }: { benchmark: ReadyIntegrityBenchmark }) {
  const left = 90
  const width = 1020
  const heading = 'hsl(var(--dash-heading))'
  const secondary = 'hsl(var(--dash-text-secondary))'
  return (
    <>
      <text x={left} y="52" fill={secondary} fontSize="18">과제 {benchmark.before.totalTasks}개가 어떻게 기록됐나</text>
      {integrityBars(benchmark).map(({ row, name, rule, segments }, index) => {
        const top = 104 + index * 164
        const unit = width / row.totalTasks
        const successWidth = row.successCount * unit
        const [passed, belowPassMark, error] = segments
        const belowX = left + passed.tasks * unit
        const errorX = belowX + belowPassMark.tasks * unit
        return (
          <g key={row.shortId}>
            <text x={left} y={top} fill={heading} fontSize="16" fontWeight="700">{name}</text>
            <text x={left + 196} y={top} fill={secondary} fontSize="15">{rule}</text>
            <text x={left + successWidth / 2} y={top + 32} fill={heading} fontSize="20" fontWeight="700" textAnchor="middle">성공 {row.successCount}개</text>
            {row.residualCount > 0 && (
              <text x={(belowX + errorX) / 2} y={top + 32} fill={heading} fontSize="14" fontWeight="700" textAnchor="middle">점검 탈락 {row.residualCount}개</text>
            )}
            <text x={left + width} y={top + 32} fill={secondary} fontSize="14" textAnchor="end">오류 {row.errorCount}개</text>
            <path d={`M${left + 1} ${top + 50} V${top + 41} H${left + successWidth - 1} V${top + 50}`} fill="none" stroke={heading} strokeWidth="2" />
            <rect x={left} y={top + 56} width={passed.tasks * unit} height="44" fill={passed.color} fillOpacity="0.3" data-tasks={passed.tasks} />
            <rect x={belowX} y={top + 56} width={belowPassMark.tasks * unit} height="44" fill={belowPassMark.color} fillOpacity="0.55" data-tasks={belowPassMark.tasks} />
            <rect x={errorX} y={top + 56} width={error.tasks * unit} height="44" fill={error.color} fillOpacity="0.35" data-tasks={error.tasks} />
            <text x={left + (passed.tasks * unit) / 2} y={top + 83} fill={heading} fontSize="15" textAnchor="middle">자체 점검 5점 이상</text>
            <text x={(belowX + errorX) / 2} y={top + 83} fill={heading} fontSize="15" textAnchor="middle">{row.successBelowPassMark > 0 ? `5점 미만 ${row.successBelowPassMark}개` : '5점 미만'}</text>
          </g>
        )
      })}
      <text x={left + width / 2} y="424" fontSize="15" textAnchor="middle" className="fill-amber-700 dark:fill-amber-400">적는 규칙이 달라서 두 "성공"을 그대로 비교할 수 없습니다</text>
    </>
  )
}

function PerceptionVisual({
  reduceMotion,
  benchmark,
}: {
  reduceMotion: boolean | null
  benchmark: ReadyPerceptionBenchmark
}) {
  const stages = [
    { row: benchmark.exp011, x: 55, title: '도구만 알려 줌', detail: '소리 파일은 이름과 크기만 전달', color: '#059669' },
    { row: benchmark.exp012, x: 450, title: '소리를 듣는 모델 추가', detail: '소리 파일이 딸린 과제에만 사용', color: '#2563eb' },
    { row: benchmark.exp026, x: 845, title: '소리도 듣고 영상도 봄', detail: '모델도 바꾸고 샌드박스에서 실행', color: '#b45309' },
  ]
  return (
    <>
      <text x="55" y="58" fill="hsl(var(--dash-text-secondary))" fontSize="18">모델에게 더해 준 것과, 성공으로 기록된 과제 수</text>
      <text x="1145" y="58" fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor="end">모델과 실행 방식은 {benchmark.exp026.shortId}에서만 바뀜</text>
      {stages.map((stage) => (
        <g key={stage.row.shortId}>
          <rect x={stage.x} y="100" width="300" height="286" rx="8" fill="hsl(var(--dash-card))" stroke={stage.color} strokeWidth="2" />
          <text x={stage.x + 24} y="140" fill="hsl(var(--dash-text-secondary))" fontSize="14">{stage.row.shortId} · {stage.row.date}</text>
          <text x={stage.x + 276} y="140" fill="hsl(var(--dash-text-secondary))" fontSize="13" textAnchor="end">{stage.row.model.replace(/^gpt/, 'GPT')}</text>
          <text x={stage.x + 24} y="180" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{stage.title}</text>
          <text x={stage.x + 24} y="207" fill="hsl(var(--dash-text-secondary))" fontSize="14">{stage.detail}</text>
          <text x={stage.x + 24} y="262" fill="hsl(var(--dash-heading))" fontSize="44" fontWeight="700">{stage.row.information.success} / {stage.row.information.total}</text>
          <text x={stage.x + 24} y="294" fill="hsl(var(--dash-text-secondary))" fontSize="14">성공으로 기록된 정보 산업 과제</text>
          <line x1={stage.x + 24} x2={stage.x + 276} y1="316" y2="316" stroke="hsl(var(--dash-border))" />
          <text x={stage.x + 24} y="350" fill="hsl(var(--dash-heading))" fontSize="16">자체 점검 {stage.row.information.avgQaScore.toFixed(2)}점</text>
          <text x={stage.x + 276} y="350" fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor="end">{stage.row.perceptionPaths.length ? '썼는지 기록 없음' : '듣는 모델 없음'}</text>
        </g>
      ))}
      {[355, 750].map((startX) => (
        <g key={startX}>
          <path d={`M${startX + 12} 242 H${startX + 78}`} stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
          <path d={`M${startX + 60} 230 L${startX + 80} 242 L${startX + 60} 254`} fill="none" stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
          {reduceMotion ? (
            <circle cx={startX + 32} cy="242" r="5" fill="#2563eb" />
          ) : (
            <motion.circle
              cx={startX + 18}
              cy="242"
              r="5"
              fill="#2563eb"
              animate={{ x: [0, 42], opacity: [0.25, 1, 0.25] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
        </g>
      ))}
    </>
  )
}

const taskStatusNames: Record<ReadySuccessBenchmark['workbook' | 'briefing']['observed']['status'], string> = {
  success: '성공',
  qa_failed: '점검 탈락',
}

function TaskContrastVisual({ benchmark }: { benchmark: ReadySuccessBenchmark }) {
  const { workbook, briefing } = benchmark
  const cards = [
    {
      x: 70,
      title: 'S&P 500 기업 엑셀',
      color: '#e11d48',
      rows: [
        ['기록된 상태', taskStatusNames[workbook.observed.status]],
        ['파일', `열림 · 시트 ${workbook.inspection.sheet_count}개`],
        ['부탁한 내용', `${workbook.request.expected_company_count}곳 중 ${workbook.inspection.unique_tickers}개 종목만 있음`],
        ['자체 점검', `10점 만점에 ${workbook.observed.self_qa_score}점`],
      ],
    },
    {
      x: 660,
      title: '라틴아메리카 핀테크 발표 자료',
      color: '#059669',
      rows: [
        ['기록된 상태', taskStatusNames[briefing.observed.status]],
        ['파일', `열림 · 파워포인트 ${briefing.inspection.slide_count}장, PDF ${briefing.inspection.page_count}쪽`],
        ['부탁한 내용', '세 주제 있음 · 내용이 맞는지는 모름'],
        ['자체 점검', `10점 만점에 ${briefing.observed.self_qa_score}점`],
      ],
    },
  ]
  return (
    <>
      <text x="70" y="54" fill="hsl(var(--dash-text-secondary))" fontSize="18">직접 열어 본 결과 파일 두 개</text>
      <text x="1130" y="54" fill="hsl(var(--dash-text-secondary))" fontSize="14" textAnchor="end">둘 다 금융·투자 분석가의 과제</text>
      {cards.map((card) => (
        <g key={card.title}>
          <rect x={card.x} y="86" width="470" height="300" rx="8" fill="hsl(var(--dash-card))" stroke={card.color} strokeWidth="2" />
          <text x={card.x + 24} y="128" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{card.title}</text>
          {card.rows.map(([label, value], index) => (
            <g key={label}>
              <text x={card.x + 24} y={184 + index * 52} fill="hsl(var(--dash-text-secondary))" fontSize="14">{label}</text>
              <text x={card.x + 134} y={184 + index * 52} fill="hsl(var(--dash-heading))" fontSize="18" fontWeight={index === 0 ? 700 : 500}>{value}</text>
              {index < card.rows.length - 1 && <line x1={card.x + 24} x2={card.x + 446} y1={204 + index * 52} y2={204 + index * 52} stroke="hsl(var(--dash-border))" />}
            </g>
          ))}
        </g>
      ))}
      <rect x="390" y="406" width="420" height="34" rx="4" fill="#b45309" opacity="0.12" />
      <text x="600" y="428" fill="hsl(var(--dash-heading))" fontSize="14" textAnchor="middle">결과물을 따로 채점한 기록: 둘 다 없음</text>
    </>
  )
}

/** The three places the sandbox note tells about. Both of its pictures read them from here. */
const runPlaces = [
  {
    name: '우리 서버에서 바로',
    when: '2월부터',
    good: ['무엇을 깔지 우리가 정함', '멈추면 오류 기록이 남음'],
    bad: ['모델이 그 자리에서 못 고침', '없는 도구를 찾으면 멈춤'],
    color: '#2563eb',
  },
  {
    name: 'Azure가 관리하는 환경',
    when: '3월에 비교',
    good: ['모델이 코드를 돌려 봄', '틀리면 고쳐 다시 돌림'],
    bad: ['안을 들여다볼 수 없음', '다른 회사 모델은 못 돌림'],
    color: '#b45309',
  },
  {
    name: '직접 만든 작업 공간',
    when: '7월부터 · 샌드박스',
    good: ['도구를 미리 넣어 둠', '결과 파일을 검사해 고침'],
    bad: ['인터넷을 쓸 수 없음', '시간이 더 걸림'],
    color: '#059669',
  },
]

function RunPlaceLines({ x, y, label, lines }: { x: number; y: number; label: string; lines: string[] }) {
  return (
    <>
      <text x={x} y={y} fill="hsl(var(--dash-text-secondary))" fontSize="14">{label}</text>
      {lines.map((line, index) => (
        <text key={line} x={x} y={y + 30 + index * 28} fill="hsl(var(--dash-heading))" fontSize="18">{line}</text>
      ))}
    </>
  )
}

function SandboxVisual() {
  return (
    <>
      <text x="70" y="56" fill="hsl(var(--dash-text-secondary))" fontSize="19">모델이 쓴 코드를 돌린 세 장소</text>
      {runPlaces.map((place, index) => {
        const x = 70 + index * 380
        return (
          <g key={place.name}>
            <rect x={x} y="84" width="300" height="336" rx="8" fill="hsl(var(--dash-card))" stroke={place.color} strokeWidth="2" />
            <text x={x + 24} y="124" fill="hsl(var(--dash-heading))" fontSize="20" fontWeight="700">{place.name}</text>
            <text x={x + 24} y="150" fill="hsl(var(--dash-text-secondary))" fontSize="14">{place.when}</text>
            <RunPlaceLines x={x + 24} y={194} label="좋은 점" lines={place.good} />
            <line x1={x + 24} x2={x + 276} y1="278" y2="278" stroke="hsl(var(--dash-border))" />
            <RunPlaceLines x={x + 24} y={312} label="아쉬운 점" lines={place.bad} />
            {index < runPlaces.length - 1 && (
              <path d={`M${x + 320} 252 H${x + 356} M${x + 344} 240 L${x + 358} 252 L${x + 344} 264`} fill="none" stroke="hsl(var(--dash-border-active))" strokeWidth="3" />
            )}
          </g>
        )
      })}
    </>
  )
}

function MobileVisualSummary({
  variant,
  alt,
  promptBenchmark,
  runtimeBenchmark,
  integrityBenchmark,
  perceptionBenchmark,
  successBenchmark,
}: {
  variant: Extract<JournalHero, { kind: 'visual' }>['variant']
  alt: string
  promptBenchmark?: PromptComplexityBenchmarkRow[]
  runtimeBenchmark?: ReadyRuntimeBenchmark
  integrityBenchmark?: ReadyIntegrityBenchmark
  perceptionBenchmark?: ReadyPerceptionBenchmark
  successBenchmark?: ReadySuccessBenchmark
}) {
  if (variant === 'prompt-complexity') {
    if (!promptBenchmark) return null
    const styles = [
      'border-blue-700/70 bg-blue-500/10',
      'border-amber-700/70 bg-amber-500/10',
      'border-rose-700/70 bg-rose-500/10',
    ]
    return (
      <div className="md:hidden min-h-[220px] px-3 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-dash-text-secondary mb-5">지시문이 시킨 일과 성공한 과제 수</div>
        <nav className="grid grid-cols-3 gap-2" aria-label="지시문별 실험 페이지">
          {promptBenchmark.map((row, index) => (
            <Link
              key={row.shortId}
              to={getExperimentHref(row.shortId)}
              className={`min-w-0 border px-2 py-4 text-center ${styles[index]}`}
              aria-label={`${row.name} ${row.shortId} 실험 페이지 보기`}
            >
              <div className="text-[12px] font-semibold break-keep text-dash-heading">{row.name}</div>
              <div className="mt-1 text-[11px]/[1.55] break-keep text-dash-text-secondary">{row.shortId}<br />{row.mobileMode}<br />{row.mobileChecks}</div>
              <div className="mt-3 text-xl font-semibold text-dash-heading">{row.successCount}개</div>
              <div className="mt-1 text-[11px]/[1.55] break-keep text-dash-text-secondary">{row.totalTasks}개 중 성공</div>
            </Link>
          ))}
        </nav>
      </div>
    )
  }

  if (variant === 'runtime') {
    if (!runtimeBenchmark) return null
    const { currentPolicy, incident } = runtimeBenchmark
    return (
      <div role="img" aria-label={alt} className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <div className="text-[12px] text-dash-text-secondary mb-5">강제로 꺼진 날과 고친 뒤의 시간 한도</div>
        <div className="border-l-2 border-rose-600 pl-4 py-2">
          <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-400">5월 18일 · 강제로 꺼진 실행</div>
          <div className="mt-2 text-2xl font-semibold text-dash-heading">약 {incident.approx_minute}분</div>
          <div className="mt-1 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">과제를 돌리는 시간 한도 {incident.policy.step_timeout_minutes}분에 걸렸습니다. 실패한 과제를 다시 돌리는 동안에는 시간을 확인하지 않았습니다.</div>
        </div>
        <div className="mt-5 border-l-2 border-emerald-600 pl-4 py-2">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">5월 20일에 고친 뒤</div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              [`${currentPolicy.watchdog_minutes}분`, '스스로 멈춤'],
              [`${currentPolicy.step_timeout_minutes}분`, '과제를 돌리는 시간 한도'],
              [`${currentPolicy.job_timeout_minutes}분`, '실행 한 번의 한도'],
            ].map(([value, label]) => (
              <div key={label}>
                <div className="font-mono text-xl font-semibold text-dash-heading">{value}</div>
                <div className="mt-1 text-[11px]/[1.5] text-balance break-keep text-dash-text-secondary">{label}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">멈춘 뒤 남는 {currentPolicy.step_timeout_headroom_minutes}분에 결과를 올리고 다음 실행을 시작시킵니다.</div>
        </div>
      </div>
    )
  }

  if (variant === 'integrity') {
    if (!integrityBenchmark) return null
    return (
      <div className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-dash-text-secondary mb-5">과제 {integrityBenchmark.before.totalTasks}개가 어떻게 기록됐나</div>
        <nav className="space-y-6" aria-label="고치기 전과 고친 뒤의 실험 페이지">
          {integrityBars(integrityBenchmark).map(({ row, name, shortRule, segments }) => (
            <Link key={row.shortId} to={getExperimentHref(row.shortId)} className="block" aria-label={`${row.shortId} 실험 페이지 보기`}>
              <div className="text-[13px] font-semibold text-dash-heading">{name}</div>
              <div className="mt-0.5 text-[11px] break-keep text-dash-text-secondary">{shortRule}</div>
              <div className="mt-2 flex h-7 border border-dash-border-active" aria-hidden="true">
                {segments.map((segment) => (
                  <span key={segment.key} data-tasks={segment.tasks} style={{ width: `${(segment.tasks / row.totalTasks) * 100}%`, backgroundColor: segment.color, opacity: segment.key === 'below-pass-mark' ? 0.75 : 0.45 }} />
                ))}
              </div>
              <div className="mt-2 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">
                {row.successBelowPassMark > 0
                  ? `성공 ${row.successCount}개, 그중 5점 미만 ${row.successBelowPassMark}개. 오류 ${row.errorCount}개`
                  : `성공 ${row.successCount}개. 5점 미만이라 점검 탈락 ${row.residualCount}개. 오류 ${row.errorCount}개`}
              </div>
            </Link>
          ))}
        </nav>
        <p className="mt-5 text-center text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">적는 규칙이 달라서 두 "성공"을 그대로 비교할 수 없습니다.</p>
      </div>
    )
  }

  if (variant === 'perception') {
    if (!perceptionBenchmark) return null
    const stageLabels = ['도구만 알려 줌', '소리를 듣는 모델 추가', '소리도 듣고 영상도 봄']
    const cardClass = 'min-w-0 border border-dash-border bg-dash-card px-1.5 py-4 text-center'
    return (
      <div className="md:hidden min-h-[220px] px-3 py-6 bg-dash-surface border-y border-dash-border">
        <span className="sr-only">{alt}</span>
        <div className="text-[12px] text-dash-text-secondary mb-5">모델에게 더해 준 것과, 성공으로 기록된 과제 수</div>
        <nav className="grid grid-cols-3 gap-2" aria-label="세 실험의 실험 페이지">
          {perceptionBenchmark.rows.map((row, index) => {
            const href = getExperimentHref(row.shortId)
            const content = (
              <>
                <div className="font-mono text-xs font-semibold text-dash-heading">{row.shortId}</div>
                <div className="mt-1 min-h-8 text-[10px]/4 text-dash-text-secondary break-keep">{stageLabels[index]}</div>
                <div className="mt-3 font-mono text-xl font-semibold text-dash-heading">{row.information.success}/{row.information.total}</div>
                <div className="mt-2 text-[10px]/4 text-dash-text-secondary break-keep">자체 점검 {row.information.avgQaScore.toFixed(2)}점</div>
              </>
            )
            return isExternalExperimentHref(href) ? (
              <a key={row.shortId} href={href} target="_blank" rel="noopener noreferrer" className={cardClass} aria-label={`${row.shortId} 실험 페이지 보기`}>
                {content}
              </a>
            ) : (
              <Link key={row.shortId} to={href} className={cardClass} aria-label={`${row.shortId} 실험 페이지 보기`}>
                {content}
              </Link>
            )
          })}
        </nav>
        <p className="mt-5 text-center text-xs/[1.7] text-pretty break-keep text-dash-text-secondary">{perceptionBenchmark.exp026.shortId}에서는 모델과 실행 방식도 바뀌었습니다. 듣는 모델을 실제로 썼는지는 기록이 없습니다.</p>
      </div>
    )
  }

  if (variant === 'task-contrast') {
    if (!successBenchmark) return null
    const { workbook, briefing } = successBenchmark
    return (
      <div role="img" aria-label={alt} className="md:hidden min-h-[220px] px-4 py-6 bg-dash-surface border-y border-dash-border">
        <div className="text-[12px] text-dash-text-secondary mb-5">직접 열어 본 결과 파일 두 개</div>
        <div className="grid grid-cols-2 gap-3">
          <div className="border border-rose-700/70 bg-rose-500/10 p-3.5">
            <div className="min-h-10 text-xs/5 break-keep text-dash-text-secondary">S&amp;P 500 기업 엑셀</div>
            <div className="mt-2 text-lg font-semibold text-rose-600 dark:text-rose-400">{taskStatusNames[workbook.observed.status]}</div>
            <div className="mt-3 text-[11px]/[1.8] break-keep text-dash-text-secondary">파일 열림, 시트 {workbook.inspection.sheet_count}개<br />{workbook.request.expected_company_count}곳 중 {workbook.inspection.unique_tickers}개 종목만 있음<br />자체 점검 {workbook.observed.self_qa_score}점</div>
          </div>
          <div className="border border-emerald-700/70 bg-emerald-500/10 p-3.5">
            <div className="min-h-10 text-xs/5 break-keep text-dash-text-secondary">라틴아메리카 핀테크 발표 자료</div>
            <div className="mt-2 text-lg font-semibold text-emerald-700 dark:text-emerald-400">{taskStatusNames[briefing.observed.status]}</div>
            <div className="mt-3 text-[11px]/[1.8] break-keep text-dash-text-secondary">파워포인트 {briefing.inspection.slide_count}장, PDF {briefing.inspection.page_count}쪽 열림<br />세 주제 있음<br />내용이 맞는지는 모름<br />자체 점검 {briefing.observed.self_qa_score}점</div>
          </div>
        </div>
        <p className="mt-5 text-center text-xs/[1.7] break-keep text-dash-text-secondary">결과물을 따로 채점한 기록은 둘 다 없습니다.</p>
      </div>
    )
  }

  return (
    <div role="img" aria-label={alt} className="md:hidden px-4 py-6 bg-dash-surface border-y border-dash-border">
      <div className="text-[12px] text-dash-text-secondary mb-5">모델이 쓴 코드를 돌린 세 장소</div>
      <div className="space-y-3">
        {runPlaces.map((place) => (
          <div key={place.name} className="border bg-dash-card px-4 py-3.5" style={{ borderColor: place.color }}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <div className="text-[14px] font-semibold break-keep text-dash-heading">{place.name}</div>
              <div className="text-[11px] text-dash-text-secondary">{place.when}</div>
            </div>
            <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-[12px]/[1.6] break-keep">
              <dt className="text-dash-text-secondary">좋은 점</dt>
              <dd className="text-dash-heading">{place.good.join(', ')}</dd>
              <dt className="text-dash-text-secondary">아쉬운 점</dt>
              <dd className="text-dash-heading">{place.bad.join(', ')}</dd>
            </dl>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function NoteHeroVisual({
  hero,
  promptBenchmark,
  runtimeBenchmark,
  integrityBenchmark,
  perceptionBenchmark,
  successBenchmark,
}: {
  hero: JournalHero
  promptBenchmark?: PromptComplexityBenchmarkRow[]
  runtimeBenchmark?: ReadyRuntimeBenchmark
  integrityBenchmark?: ReadyIntegrityBenchmark
  perceptionBenchmark?: ReadyPerceptionBenchmark
  successBenchmark?: ReadySuccessBenchmark
}) {
  const reduceMotion = useReducedMotion()

  if (hero.kind === 'video') {
    return (
      <figure className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
        <video
          className="w-full aspect-video object-cover bg-black border-y border-dash-border"
          src={resolveAsset(hero.src)}
          poster={hero.poster ? resolveAsset(hero.poster) : undefined}
          aria-label={hero.alt}
          autoPlay={!reduceMotion}
          controls
          loop
          muted
          playsInline
          preload="metadata"
        >
          {hero.captionsSrc && <track kind="captions" src={resolveAsset(hero.captionsSrc)} srcLang="ko" label="한국어" />}
        </video>
        <figcaption className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary"><KoreanText>{hero.caption}</KoreanText></figcaption>
      </figure>
    )
  }

  return (
    <figure className="max-w-[1080px] mx-auto px-4 md:px-6 py-8 md:py-10">
      <MobileVisualSummary variant={hero.variant} alt={hero.alt} promptBenchmark={promptBenchmark} runtimeBenchmark={runtimeBenchmark} integrityBenchmark={integrityBenchmark} perceptionBenchmark={perceptionBenchmark} successBenchmark={successBenchmark} />
      <div className="hidden md:block overflow-hidden border-y border-dash-border bg-dash-surface">
        <svg viewBox="0 0 1200 460" role="img" aria-label={hero.alt} className="block w-full aspect-[12/5]">
          {hero.variant === 'prompt-complexity' && promptBenchmark && (
            <PromptComplexityVisual benchmark={promptBenchmark} />
          )}
          {hero.variant === 'runtime' && runtimeBenchmark && <RuntimeVisual benchmark={runtimeBenchmark} />}
          {hero.variant === 'integrity' && integrityBenchmark && <IntegrityVisual benchmark={integrityBenchmark} />}
          {hero.variant === 'perception' && perceptionBenchmark && <PerceptionVisual reduceMotion={reduceMotion} benchmark={perceptionBenchmark} />}
          {hero.variant === 'task-contrast' && successBenchmark && <TaskContrastVisual benchmark={successBenchmark} />}
          {hero.variant === 'sandbox' && <SandboxVisual />}
        </svg>
      </div>
      <figcaption className="mt-3 text-xs/[1.7] text-pretty break-keep text-dash-text-secondary"><KoreanText>{hero.caption}</KoreanText></figcaption>
    </figure>
  )
}