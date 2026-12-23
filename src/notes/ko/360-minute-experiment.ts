import { HANDOVER_COUNTS, STOPPED_RUN_FIRST_PASS_MINUTES, type ReadyRuntimeBenchmark } from '../../lib/runtimeNoteBenchmark'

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

/** Where the code a model wrote was run, by the report's own name for it. */
const executionPlaces: Record<string, string> = {
  subprocess: '빌린 서버에서 바로 실행',
  code_interpreter: 'Azure가 마련한 환경에서 실행',
  sandbox: '샌드박스에서 실행',
}

export const resolved = (benchmark: ReadyRuntimeBenchmark) => {
  const [exp008, exp010, exp025, exp026] = benchmark.rows
  const policy = benchmark.currentPolicy
  const incident = benchmark.incident
  const jobHours = policy.job_timeout_minutes / 60
  const notSuccessful = exp026.totalTasks - exp026.successCount

  return {
    metrics: [
      { value: '1번씩', label: '3월 두 실험이 쓴 실행 횟수', note: `${exp008.shortId} ${formatHours(exp008.duration)}, ${exp010.shortId} ${formatHours(exp010.duration)}` },
      { value: '2번', label: `5월 ${exp025.shortId}가 쓴 실행 횟수`, note: `${formatHours(exp025.duration)} (꺼진 실행은 빼고 셈)` },
      { value: '8번', label: `7월 ${exp026.shortId}이 쓴 실행 횟수`, note: `${formatHours(exp026.duration)} (이틀 멈춤)` },
    ],
    hero: {
      alt: `${formatMonthDay(incident.started_at)}에는 과제를 돌리는 시간 한도 ${incident.policy.step_timeout_minutes}분에 걸려 강제로 꺼졌고, 고친 뒤에는 ${policy.watchdog_minutes}분에 스스로 멈춰서 과제를 돌리는 시간 한도 ${policy.step_timeout_minutes}분까지 ${policy.step_timeout_headroom_minutes}분이 남는다는 시간표. 실행 한 번의 한도는 두 번 다 ${policy.job_timeout_minutes}분`,
      caption: `시간은 과제를 돌리기 시작한 때부터 잰 것이고, ${policy.job_timeout_minutes}분에는 그 전에 도구를 설치하는 준비 시간도 들어갑니다.`,
    },
    chart: {
      description: `${exp025.shortId}는 ${exp025.successCount}개, ${exp026.shortId}은 ${exp026.successCount}개가 성공으로 끝났습니다. 두 실험 모두 빠진 과제는 없지만, 여러 번 다시 돌리고도 성공하지 못한 과제가 남았습니다.`,
      data: [`5월 · ${exp025.shortId}`, `7월 · ${exp026.shortId}`],
    },
    sections: {
      'runtime-incident': {
        paragraphs: [
          `실행 한 번에 쓸 수 있는 ${jobHours}시간은 GitHub가 정한 한도라 우리가 늘릴 수 없습니다(직접 마련한 서버를 연결하면 한도가 달라집니다). 그래서 3월부터는 실행 하나가 시간이 다 되기 전에 스스로 멈추고, 다음 실행이 남은 과제를 이어받게 했습니다. 이 글에서는 이것을 "이어 돌리기"라고 부르겠습니다.`,
          `${formatMonthDay(incident.started_at)}에는 이어 돌리기가 되지 않았습니다. ${incident.experiment_id}는 ${exp025.totalTasks}개를 한 바퀴 도는 데 약 250분을 쓴 다음, 실패한 과제 86개를 다시 돌리기 시작했습니다. 그런데 63번째 과제를 돌리던 중, 시작한 지 약 ${incident.approx_minute}분 만에 실행이 강제로 꺼졌습니다. ${jobHours}시간이 다 찬 것은 아니었습니다. 과제를 돌리는 시간에는 ${incident.policy.step_timeout_minutes}분 한도를 따로 걸어 두었는데, 여기에 먼저 걸렸습니다.`,
          `이어 돌리기는 아래 네 단계로 이뤄집니다. 이날은 2번을 하지 못한 채 꺼져서 3번과 4번도 일어나지 않았습니다. 이미 끝낸 과제의 결과도 넘겨주지 못했고, 결국 ${exp025.totalTasks}개를 처음부터 다시 돌렸습니다.`,
        ],
      },
      'runtime-policy': {
        paragraphs: [
          `시간이 되면 프로그램을 멈추는 타이머는 전부터 있었고, ${policy.watchdog_minutes}분에 맞춰 두었습니다. 하지만 과제를 처음 돌리는 동안에만 시간을 확인했고, 실패한 과제를 다시 돌리는 동안에는 확인하지 않았습니다. 그날은 첫 바퀴가 그보다 일찍 끝났고, 그 뒤로는 시간을 보는 곳이 없었습니다.`,
          `${formatMonthDay(incident.fix.applied_at)}에 두 가지를 고쳤습니다. 다시 돌릴 때도 과제를 하나 시작할 때마다 시간을 확인하게 했고, 과제를 돌리는 시간 한도를 ${incident.fix.step_timeout_before_minutes}분에서 ${incident.fix.step_timeout_after_minutes}분으로 늘렸습니다. 타이머가 ${policy.watchdog_minutes}분에 프로그램을 멈추면, 결과를 올리고 다음 실행을 시작시킬 시간이 ${policy.step_timeout_headroom_minutes}분 남습니다.`,
          `이 ${policy.step_timeout_headroom_minutes}분이 늘 남는 것은 아닙니다. 타이머는 과제와 과제 사이에서만 시간을 보기 때문에, 긴 과제를 돌리던 중이면 그만큼 늦게 멈춥니다. ${exp026.shortId}에서 순간이동 장치 속 배우가 사라지는 영화 장면을 합성하는 과제는 14분이 걸렸습니다. 또 ${policy.job_timeout_minutes}분은 도구를 설치하는 준비 시간부터 세기 때문에, 준비에 ${policy.job_timeout_minutes - policy.step_timeout_minutes}분 넘게 걸리면 ${policy.step_timeout_minutes}분을 채우기 전에 서버가 먼저 꺼집니다.`,
        ],
      },
      'runtime-results': {
        paragraphs: [
          `고친 날 ${exp025.shortId}를 처음부터 다시 시작했습니다. 첫 실행은 실패한 과제를 다시 돌리던 중에 ${policy.watchdog_minutes}분이 되자 스스로 멈췄고, 두 번째 실행이 남은 ${HANDOVER_COUNTS.exp025LeftForSecondRun}개를 이어받아 끝냈습니다. 3월의 exp008과 exp010도 ${exp008.totalTasks}개를 끝까지 돌았지만, 고치기 전에 실행 한 번으로 끝난 실험이라 이번에 고친 것이 효과가 있었는지는 보여 주지 못합니다.`,
          `7월의 ${exp026.shortId}은 실행이 여덟 번이나 필요했습니다. 가장 큰 걸림돌은 샌드박스의 오류였습니다. 코드를 실행한 뒤 임시 파일을 지우지 못하면 그 과제가 실패로 적혀 다시 돌려야 했습니다. 첫 실행은 시간이 다 될 때까지 ${exp026.totalTasks}개 가운데 ${HANDOVER_COUNTS.exp026FirstRun.tried}개를 돌렸는데, 그중 ${HANDOVER_COUNTS.exp026FirstRun.cleanupErrors}개가 그랬습니다.`,
          `자동으로 이어 돌리는 것은 다섯 번까지로 막아 두었습니다. 그래서 ${exp026.shortId}은 첫 실행까지 모두 여섯 번을 돌고 나서, 다 끝내지 못한 채 7월 11일에 멈췄습니다. 이때 성공은 ${HANDOVER_COUNTS.exp026AtTheStop}개였습니다. 13일에 샌드박스 오류를 고치고 한도를 열 번으로 늘려 사람이 다시 시작하자, 일곱 번째 실행에서 ${HANDOVER_COUNTS.exp026AfterTheFix}개, 여덟 번째 실행에서 ${exp026.successCount}개가 됐습니다. 그사이 프로그램도 고쳤으니, 성공이 늘어난 것을 다시 돌린 덕분이라고만 할 수는 없습니다.`,
          `끝내 성공하지 못한 ${notSuccessful}개 가운데 ${exp026.errorCount}개는 실행하다 오류가 났고, ${notSuccessful - exp026.errorCount}개는 자체 점검 점수가 5점보다 낮았습니다. 보고서에 남은 지적을 보면 이 ${notSuccessful - exp026.errorCount}개는 대부분, 공개 매물 사이트에서 쇼핑센터를 찾는 일처럼 인터넷에서 자료를 찾아와야 하는 과제입니다. 그런데 샌드박스는 인터넷을 끊어 둔 곳이었습니다. 다만 이 지적도 모델이 쓴 것이라, 실패한 까닭을 따로 확인한 것은 아닙니다.`,
        ],
      },
    },
  } as const
}

export const picture = ({ currentPolicy, incident }: ReadyRuntimeBenchmark) => ({
  title: '강제로 꺼진 날과 고친 뒤의 시간 한도',
  stoppedRun: '5월 18일 · 강제로 꺼진 실행',
  fixedRun: '5월 20일에 고친 뒤',
  desktop: {
    jobLimit: `실행 한 번의 한도 ${currentPolicy.job_timeout_minutes}분`,
    stepLimitBefore: `과제를 돌리는 시간 한도 ${incident.policy.step_timeout_minutes}분`,
    firstPass: `첫 바퀴 · 약 ${STOPPED_RUN_FIRST_PASS_MINUTES}분`,
    reruns: '실패한 과제 다시 돌리기',
    stopped: `약 ${incident.approx_minute}분에 강제로 꺼짐`,
    whyStopped: '다시 돌리는 동안에는 시간을 확인하지 않았음',
    stepLimitAfter: `과제를 돌리는 시간 한도 ${currentPolicy.step_timeout_minutes}분`,
    bothTimed: '첫 바퀴와 다시 돌리기 모두 시간을 확인',
    spare: `여유 ${currentPolicy.step_timeout_headroom_minutes}분`,
    stopsItself: `${currentPolicy.watchdog_minutes}분에 스스로 멈춤`,
    afterStop: '남은 시간에 결과를 올리고 다음 실행을 시작시킴',
  },
  phone: {
    stopped: `약 ${incident.approx_minute}분`,
    whyStopped: `과제를 돌리는 시간 한도 ${incident.policy.step_timeout_minutes}분에 걸렸습니다. 실패한 과제를 다시 돌리는 동안에는 시간을 확인하지 않았습니다.`,
    limits: [
      { value: `${currentPolicy.watchdog_minutes}분`, label: '스스로 멈춤' },
      { value: `${currentPolicy.step_timeout_minutes}분`, label: '과제를 돌리는 시간 한도' },
      { value: `${currentPolicy.job_timeout_minutes}분`, label: '실행 한 번의 한도' },
    ],
    afterStop: `멈춘 뒤 남는 ${currentPolicy.step_timeout_headroom_minutes}분에 결과를 올리고 다음 실행을 시작시킵니다.`,
  },
} as const)

export const dataSource = ({ rows, currentPolicy }: ReadyRuntimeBenchmark) => ({
  note: '시간 한도와 사건 기록 (runtime-note.json)',
  workflowNow: '지금 쓰는 실행 설정',
  stoppedRun: '강제로 꺼진 실행',
  workflowThen: '그날의 실행 설정',
  fix: '타이머를 고친 코드',
  record: '사건을 적어 둔 기록',
  experiments: rows.map((row) => `${row.shortId} · ${formatMinutes(row.duration)} · ${executionPlaces[row.executionMode] ?? row.executionMode}`),
  explanation: `지금 실행 설정에서 타이머의 기본값은 ${currentPolicy.watchdog_minutes}분, 과제를 돌리는 시간 한도는 ${currentPolicy.step_timeout_minutes}분입니다. 설정 파일의 Step 2a(condition_a) 단계에 걸린 값입니다. 위에 적은 시간은 실험을 시작해서 끝날 때까지 잰 것이라, 여러 번 이어 돌린 exp025와 exp026에서는 실행 한 번의 시간과 같지 않습니다. 실행과 실행 사이에 멈춰 있던 시간도 들어 있습니다.`,
} as const)

export const states = {
  loading: '이 글에 쓴 실행 시간 데이터를 불러오는 중입니다.',
  reportsError: (reason: string) => `실험 보고서를 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reason}`,
  noteError: (reason: string) => `실행 시간 기록을 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reason}`,
  missing: (ids: string) => `실험 보고서 모음에 ${ids} 결과가 없어 본문을 보여 드릴 수 없습니다.`,
  invalid: (sources: string) => `${sources} 데이터가 예상과 달라 본문을 보여 드릴 수 없습니다.`,
} as const
