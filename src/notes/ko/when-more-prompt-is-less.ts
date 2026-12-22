import type { PromptComplexityBenchmarkRow, PromptComplexityReportId, ReadyPromptBenchmark } from '../../lib/promptComplexityBenchmark'

/** What the note calls each instruction, and what its picture says the instruction asks for. The report calls it `condition`. */
export const instructions = {
  exp003: {
    name: '짧은 지시문',
    mode: '영어 108단어',
    mobileMode: '108단어',
    /** The phone picture has no room for the steps, so it says this instead. */
    mobileChecks: '점검 없음',
    steps: ['실제 파일을 만들 것', '참고 파일부터 살필 것', '만든 것을 짧게 적을 것'],
  },
  exp004: {
    name: '긴 지시문',
    mode: '883단어 · 다섯 단계 점검',
    mobileMode: '883단어',
    mobileChecks: '점검 다섯 단계',
    steps: ['1 · 결과물을 이미지로 바꾸기', '2 · 이미지를 보고 확인하기', '3 · 잘림과 빈 페이지 검사하기', '4 · 요청과 맞춰 보기', '5 · 제출할 파일 열어 보기'],
  },
  exp005: {
    name: '고친 긴 지시문',
    mode: '848단어 · 두 번째 단계만 고침',
    mobileMode: '848단어',
    mobileChecks: '둘째 단계만 고침',
    steps: ['1 · 결과물을 이미지로 바꾸기', '2 · 이미지를 프로그램으로 검사하기', '3 · 잘림과 빈 페이지 검사하기', '4 · 요청과 맞춰 보기', '5 · 제출할 파일 열어 보기'],
  },
} as const satisfies Record<PromptComplexityReportId, { name: string; mode: string; mobileMode: string; mobileChecks: string; steps: string[] }>

const withName = (row: PromptComplexityBenchmarkRow) => ({ ...row, ...instructions[row.shortId] })
const failedCount = (row: PromptComplexityBenchmarkRow) => row.totalTasks - row.successCount

export const resolved = (benchmark: ReadyPromptBenchmark) => {
  const rows = benchmark.rows.map(withName)
  const [short, long, revised] = rows

  return {
    hero: {
      alt: `세 지시문이 요구한 일과 결과. ${rows.map((row) => `${row.name}(${row.shortId}, ${row.mode})은 ${row.totalTasks}개 중 ${row.successCount}개 성공`).join('. ')}.`,
    },
    chart: {
      description: `${long.name}에서는 실패 ${failedCount(long)}개 중 ${long.instructionErrorCount}개, ${revised.name}에서는 ${failedCount(revised)}개 중 ${revised.instructionErrorCount}개가 지시문이 시킨 일을 하다가 났습니다. ${short.instructionErrorCount === 0 ? `${short.name}에는 이런 실패가 없었습니다.` : `${short.name}에서는 ${short.instructionErrorCount}개였습니다.`}`,
      data: [short.name, long.name, revised.name],
    },
    sections: {
      'prompt-complexity-results': {
        paragraphs: [
          `성공률은 ${short.name}이 ${short.successRatePct.toFixed(1)}%, ${long.name}이 ${long.successRatePct.toFixed(1)}%, ${revised.name}이 ${revised.successRatePct.toFixed(1)}%입니다. 실패한 과제는 ${failedCount(short)}개에서 ${failedCount(long)}개, ${failedCount(revised)}개로 늘었습니다.`,
          `이것은 실패한 과제를 다시 돌린 뒤의 숫자입니다. ${revised.shortId}는 다시 돌린 횟수가 한 번 적으니, 처음 한 번에 실패한 과제로 비교하는 편이 공평합니다. 그 수도 ${rows.map((row) => `${row.retriedCount}개`).join(', ')}로 긴 지시문 쪽이 많았습니다.`,
          `긴 지시문은 두 번 돌렸고, 위의 숫자는 두 번째 것입니다. 먼저 돌렸을 때는 처음 한 번에 68개가 실패했고, 한 번 다시 돌린 뒤 191개가 성공했습니다(86.8%). 두 번 다 70개 안팎이 실패했으니, 한 번 돌린 짧은 지시문의 ${short.retriedCount}개와 벌어진 차이를 우연만으로 설명하기는 어렵습니다.`,
          `모델이 자기 결과물에 스스로 매긴 점수(자체 점검)도 오르지 않았습니다. 10점 만점에 평균 ${rows.map((row) => `${row.avgQaScore.toFixed(2)}점`).join(', ')}이었습니다. 다만 이 점수는 성공한 과제에만 있고 다른 누가 채점한 것도 아니라서, 결과물의 질을 말해 주지는 않습니다.`,
        ],
      },
    },
  } as const
}

export const picture = (benchmark: ReadyPromptBenchmark) => ({
  title: '지시문이 시킨 일과 성공한 과제 수',
  /** Names the row of cards on a phone, where each card opens its experiment. */
  cardsLabel: '지시문별 실험 페이지',
  cards: benchmark.rows.map(withName).map((row) => ({
    name: row.name,
    mode: row.mode,
    steps: row.steps,
    success: `${row.successCount}개 성공`,
    detail: `과제 ${row.totalTasks}개 중`,
    phone: {
      mode: row.mobileMode,
      checks: row.mobileChecks,
      success: `${row.successCount}개`,
      detail: `${row.totalTasks}개 중 성공`,
    },
  })),
} as const)

export const dataSource = ({ rows, completionDeltaPctPoints }: ReadyPromptBenchmark, generatedAt: string) => {
  const [short, , revised] = rows
  return {
    numbers: `성공한 과제 수, 처음 한 번에 실패한 과제 수, 실패한 이유, 자체 점검 점수는 이 파일에서 바로 읽어 옵니다. 그림에 적은 지시문의 내용은 실험 설정 파일에서 옮겨 적었습니다. ${revised.shortId}의 성공률은 ${short.shortId}보다 ${Math.abs(completionDeltaPctPoints).toFixed(1)}%포인트 낮습니다(반올림하기 전 값으로 계산).${generatedAt ? ` 이 파일은 ${generatedAt} UTC에 만들었습니다.` : ''}`,
    names: `실험 페이지에는 세 지시문이 ${rows.map((row) => row.condition).join(', ')}라는 이름으로 나옵니다. Elicit은 다른 모델이나 서비스의 이름이 아니라, GDPval 논문의 긴 지시문을 붙였다는 표시입니다.`,
  } as const
}

export const states = {
  loading: '실험 결과를 불러오는 중입니다.',
  reportsError: (reason: string) => `실험 결과 파일을 불러오지 못해 글을 보여 드릴 수 없습니다: ${reason}`,
  missing: (ids: string) => `실험 결과 파일에 ${ids}의 기록이 없어 글을 보여 드릴 수 없습니다.`,
  invalid: (ids: string) => `실험 결과 파일에 적힌 ${ids}의 숫자가 서로 맞지 않아 글을 보여 드릴 수 없습니다.`,
} as const
