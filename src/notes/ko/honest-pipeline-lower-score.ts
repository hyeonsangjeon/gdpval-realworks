import type { IntegrityBenchmarkRow, ReadyIntegrityBenchmark } from '../../lib/integrityNoteBenchmark'
import { missingRecords } from './shared'

export const resolved = (benchmark: ReadyIntegrityBenchmark) => {
  const { before, after, observedGapPctPoints, successDifference, belowPassMarkBothTimes } = benchmark
  const gapPoints = Math.abs(observedGapPctPoints).toFixed(1)
  const missingIdentities = missingRecords(benchmark.interpretation.missing_execution_identities)

  return {
    metrics: [
      { value: `${before.successRatePct.toFixed(1)}%`, label: '3월의 성공률', note: before.shortId },
      { value: `${after.successRatePct.toFixed(1)}%`, label: '5월의 성공률', note: after.shortId },
      { value: `${observedGapPctPoints.toFixed(1)}%p`, label: '두 성공률의 차이', note: '이유를 하나로 말할 수 없음' },
    ],
    hero: {
      alt: `과제 ${before.totalTasks}개가 어떻게 기록됐는지 비교한 막대 그림. 3월의 ${before.shortId}은 성공 ${before.successCount}개 안에 자체 점검 5점 미만이 ${before.successBelowPassMark}개 들어 있고 오류가 ${before.errorCount}개. 5월의 ${after.shortId}는 성공 ${after.successCount}개, 5점 미만이라 점검 탈락으로 따로 적은 과제가 ${after.residualCount}개, 오류가 ${after.errorCount}개`,
      caption: `막대 하나가 과제 ${before.totalTasks}개이고, 가운데 부분은 모델 스스로 5점 미만을 준 과제입니다.`,
    },
    sections: {
      'integrity-observation': {
        paragraphs: [
          `3월에는 ${before.totalTasks}개 가운데 ${before.successCount}개가 "성공"으로 기록됐고, 같은 설정으로 5월에 다시 돌리자 ${after.successCount}개였습니다. 줄어든 ${Math.abs(successDifference)}개 가운데 ${after.errorCount - before.errorCount}개는 실행 오류가 ${before.errorCount}개에서 ${after.errorCount}개로 늘어난 몫입니다. 나머지 ${after.residualCount}개는 "점검 탈락", 곧 자체 점검에서 떨어진 과제입니다. 3월 보고서에는 이렇게 적힌 과제가 하나도 없습니다.`,
          '오류가 왜 늘었는지는 이 기록만으로 알 수 없습니다. "점검 탈락"이 갑자기 나타난 까닭은 코드에서 찾았습니다.',
        ],
      },
      'integrity-qa-failed': {
        paragraphs: [
          `3월에도 점검에서 떨어진 과제는 있었습니다. 원래 계획은 그런 과제를 "점검 탈락"으로 적어 두었다가, ${before.totalTasks}개를 한 바퀴 돈 뒤에 다시 돌리는 것이었습니다. 하지만 3월의 프로그램은 코드가 오류 없이 끝나고 결과 파일이 나오기만 하면 "성공"으로 적었고, 점수가 5점에 못 미쳐도 이 기록을 바꾸지 않았습니다. "성공"으로 적혔으니 다시 돌리지도 않았습니다.`,
          `3월의 "성공" ${before.successCount}개 가운데 ${before.successBelowPassMark}개가 이런 과제입니다. 공공기관의 AI와 자동화를 다룬 학술 논문 다섯 편을 찾아 한 쪽짜리 표로 정리하는 과제가 그중 하나입니다. 모델은 자기가 만든 문서에 실제 논문 대신 임시로 채운 항목이 들어 있다고 지적하며 2점을 줬습니다. 그래도 기록은 "성공"이었습니다.`,
          `고친 뒤에는 이런 과제가 "점검 탈락"으로 남습니다. 같은 논문 과제는 5월에도 2점을 받았고, 이번에는 "점검 탈락"으로 적혔습니다. 5월에 "점검 탈락"이 된 ${after.residualCount}개는 3월에는 모두 "성공"이었습니다. 그중 ${belowPassMarkBothTimes}개는 3월에도 5점 미만이었으니, 점수는 두 번 다 기준에 못 미쳤고 달라진 것은 기록입니다. 나머지 ${after.residualCount - belowPassMarkBothTimes}개는 3월에 5점이나 6점을 받았던 과제입니다.`,
        ],
      },
      'integrity-comparison': {
        paragraphs: [
          '그렇다고 성공이 줄어든 것을 모두 규칙 탓으로 돌릴 수는 없습니다. 두 실험의 설정 파일은 과제 범위, 모델과 지시문, 실행 설정까지 똑같습니다. 두 파일 모두 추론 강도(모델이 답하기 전에 얼마나 오래 생각할지)를 높음으로 적었지만, 프로그램 오류 때문에 두 번 다 모델에 전달되지 않았습니다. 하지만 설정 파일에 나오지 않는 것이 함께 달라졌습니다.',
          `우선 다시 해 볼 기회가 달랐습니다. 3월에는 점수가 낮은 과제를 다시 돌리지 않았지만, 5월에는 세 번까지 더 돌렸습니다. 그래서 3월의 ${before.successCount}개에서 5점 미만 ${before.successBelowPassMark}개를 빼고 5월의 ${after.successCount}개와 비교하는 것도 공평하지 않습니다.`,
          '프로그램에서 함께 고친 것도 있습니다. 엑셀이나 PDF 같은 참고 파일이 딸린 과제에서는, 모델이 쓴 코드 맨 위에 파일 이름 목록을 붙여서 실행합니다. 그런데 3월에는 목록을 붙인 코드를 저장하지 않아서 목록이 없는 코드가 돌았습니다. 참고 파일 자체는 제자리에 있었습니다. 이 수정이 성공률을 올렸는지 내렸는지, 얼마나 움직였는지는 알 수 없습니다. 이 부분만 바꿔 돌려 본 적이 없기 때문입니다.',
          `실행 당시의 정보도 다 남아 있지 않습니다. 보고서에는 ${missingIdentities}이 적혀 있지 않습니다. 두 실험은 날짜가 두 달 가까이 떨어져 있고, 모델이 매번 같은 답을 내도록 고정하지도 않았습니다. 3월 31일에 같은 조건으로 한 번 더 돌린 exp014에서도, exp013과 결과가 달라진 과제가 많았습니다. 그래서 ${gapPoints}%포인트 차이를 두고 "모델이 나빠졌다"거나 "프로그램을 고친 효과다"라고 말할 수는 없습니다.`,
        ],
      },
      'integrity-decision': {
        paragraphs: [
          '지난 결과는 지우지 않고 그대로 둡니다. 대신 적는 규칙이 바뀌면 언제 무엇이 바뀌었는지, 그 앞뒤의 숫자를 비교해도 되는지를 프로그램 변경 기록에 남깁니다. 이번에는 고치기 전과 뒤의 "점검 탈락" 수를 서로 비교하지 말라고 적어 두었습니다.',
          `정말 성공이었느냐고 묻는다면, 3월에 "성공"으로 기록된 ${before.successCount}개 가운데 ${before.successBelowPassMark}개는 모델 자신도 합격점을 주지 않은 결과였습니다. 나머지도 쓸 만한 결과라고 확인된 것은 아닙니다. 합격인지 아닌지는 모델이 스스로 매긴 점수로 정한 것입니다. 다른 모델이 채점표로 따로 채점한 결과는 두 실험 모두 아직 없습니다(2026년 12월 22일 기준).`,
        ],
      },
    },
  } as const
}

/** What the picture writes on one bar. `failed` is left out when no task was recorded that way. */
const barCounts = (row: IntegrityBenchmarkRow) => ({
  success: `성공 ${row.successCount}개`,
  failed: `점검 탈락 ${row.residualCount}개`,
  errors: `오류 ${row.errorCount}개`,
  belowPassMark: row.successBelowPassMark > 0 ? `5점 미만 ${row.successBelowPassMark}개` : '5점 미만',
  phoneSummary: row.successBelowPassMark > 0
    ? `성공 ${row.successCount}개, 그중 5점 미만 ${row.successBelowPassMark}개. 오류 ${row.errorCount}개`
    : `성공 ${row.successCount}개. 5점 미만이라 점검 탈락 ${row.residualCount}개. 오류 ${row.errorCount}개`,
} as const)

export const picture = ({ before, after }: ReadyIntegrityBenchmark) => ({
  title: `과제 ${before.totalTasks}개가 어떻게 기록됐나`,
  /** Names the two bars on a phone, where each bar opens its experiment. */
  barsLabel: '고치기 전과 고친 뒤의 실험 페이지',
  bars: [
    { name: `3월 · ${before.shortId} (고치기 전)`, rule: '코드가 오류 없이 끝나고 파일이 나오면 "성공"', shortRule: '오류 없이 파일이 나오면 성공', ...barCounts(before) },
    { name: `5월 · ${after.shortId} (고친 뒤)`, rule: '자체 점검도 5점 이상이어야 "성공"', shortRule: '점검도 5점 이상이어야 성공', ...barCounts(after) },
  ],
  passed: '자체 점검 5점 이상',
  /** Without its full stop: the picture has none, and the phone adds one. */
  notComparable: '적는 규칙이 달라서 두 "성공"을 그대로 비교할 수 없습니다',
} as const)

export const dataSource = ({ rows }: ReadyIntegrityBenchmark) => ({
  note: '두 실험의 비교 기록 (integrity-note.json)',
  codeBefore: '고치기 전의 실행 코드',
  fix: '두 문제를 고친 코드',
  followup: '뒤이어 정리한 코드',
  merge: 'PR #38 전체',
  experiments: rows.map((row) => `${row.shortId} · ${row.totalTasks}개 중 ${row.successCount}개 성공 · ${row.successRatePct.toFixed(1)}%`),
  explanation: '성공 수, 오류 수, 5점 미만인 과제 수는 실행한 날의 원본이 아니라 지금 저장소에 있는 두 보고서에서 읽어 옵니다. 차트에는 3월 31일에 돌린 exp014의 보고서와 5월 17일 전에 돌린 다른 실험의 보고서도 썼습니다.',
} as const)

export const states = {
  loading: '이 글에 쓴 비교 데이터를 불러오는 중입니다.',
  reportsError: (reason: string) => `실험 보고서를 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reason}`,
  noteError: (reason: string) => `두 실험의 비교 기록을 불러오지 못해 본문을 보여 드릴 수 없습니다: ${reason}`,
  missing: (ids: string) => `실험 보고서 모음에 ${ids} 결과가 없어 본문을 보여 드릴 수 없습니다.`,
  invalid: (sources: string) => `${sources} 데이터가 예상과 달라 본문을 보여 드릴 수 없습니다.`,
} as const
