import { OPENED_TASK_COUNT, type SuccessBenchmarkReady } from '../../lib/successNoteBenchmark'

/** The recorded status as a word, not as the code's own name for it. */
const statusNames = { success: '성공', qa_failed: '점검 탈락' } as const

export const resolved = (benchmark: SuccessBenchmarkReady) => {
  const { report, workbook, briefing, selfCheck } = benchmark
  const { passingScore } = selfCheck
  const expectedCompanies = workbook.request.expected_company_count
  const [asOfYear, asOfMonth, asOfDay] = workbook.request.as_of_date.split('-').map(Number)
  const workbookStatus = statusNames[workbook.observed.status]
  const briefingStatus = statusNames[briefing.observed.status]
  const tasksWith = (matches: (score: number) => boolean) => selfCheck.byScore
    .filter((row) => matches(row.score))
    .reduce((sum, row) => sum + row.tasks, 0)
  const failedCheckCount = tasksWith((score) => score < passingScore)
  const errorCount = report.totalTasks - report.successCount - failedCheckCount

  return {
    metrics: [
      { value: `${report.successCount}/${report.totalTasks}`, label: '"성공"으로 기록된 과제', note: `나머지는 ${statusNames.qa_failed} ${failedCheckCount}개, 오류 ${errorCount}개` },
      { value: `${report.retriedCount}개`, label: '다시 돌렸다고 표시된 과제', note: '실제로는 더 많음' },
      { value: `${OPENED_TASK_COUNT}개`, label: '파일을 직접 열어 본 과제', note: '나머지는 열어 보지 않음' },
    ],
    hero: {
      alt: `금융 분석가의 과제 두 개를 비교한 그림. S&P 500 기업 엑셀은 ${workbookStatus}, 자체 점검 ${workbook.observed.self_qa_score}점이고 ${expectedCompanies}곳 중 ${workbook.inspection.unique_tickers}개 종목만 있음. 라틴아메리카 핀테크 발표 자료는 ${briefingStatus}, 자체 점검 ${briefing.observed.self_qa_score}점이고 파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽에 세 주제가 있지만 내용이 맞는지는 모름. 따로 채점한 기록은 둘 다 없음`,
    },
    sections: {
      'success-expectation': {
        paragraphs: [
          `처음 ${report.successRatePct.toFixed(1)}%라는 숫자를 봤을 때 우리는 결과물 대부분을 그대로 써도 되겠다고 생각했습니다. 그런데 같은 보고서에 마음에 걸리는 숫자가 있었습니다. 한 번에 성공하지 못해 다시 돌린 과제가 적어도 ${report.retriedCount}개였고, 모델이 자기 결과물에 매긴 점수는 평균 ${report.avgQaScore.toFixed(2)}점이었습니다.`,
          `점수가 높지 않은데도 열에 아홉이 성공인 것은, ${passingScore}점만 받으면 성공으로 기록되기 때문입니다. 성공한 ${report.successCount}개 가운데 ${tasksWith((score) => score === passingScore)}개는 기준에 딱 걸린 ${passingScore}점이었습니다. 그래서 결과 파일을 직접 열어 보기로 했습니다.`,
        ],
      },
      'success-status': {
        paragraphs: [
          `${report.totalTasks}개를 모두 열어 볼 수는 없어서 두 개만 골랐습니다. 둘 다 금융·투자 분석가의 업무이고, 같은 모델이 같은 환경에서 만들었습니다. S&P 500 기업을 정리한 엑셀은 ${workbook.observed.self_qa_score}점을 받아 "${workbookStatus}"으로, 라틴아메리카 핀테크 시장을 소개하는 발표 자료는 ${briefing.observed.self_qa_score}점을 받아 "${briefingStatus}"으로 기록됐습니다.`,
          `결과물마다 아래 네 가지를 물었습니다. 앞의 셋은 실행 기록과 파일을 보고 따져 봤습니다. 다만 발표 자료가 부탁한 내용을 제대로 갖췄는지는 답하지 못했습니다. 품질은 전문가가 채점해야 알 수 있어서 "모름"으로 남겼습니다.`,
        ],
      },
      // The sectors and the two market values are read off the pinned workbook, sheet "Company
      // Detail": MSFT Diversified Banks, NVDA Pharmaceuticals, AAPL 50,000,000,000, NFLX 875,000,000,000.
      'success-workbook': {
        paragraphs: [
          `첫 번째 과제는 투자은행 분석가가 되어 고객에게 줄 엑셀을 만드는 일입니다. 미국의 대표 상장 기업 ${expectedCompanies}곳을 모은 S&P 500을 빠짐없이 넣어야 합니다. ${asOfYear}년 ${asOfMonth}월 ${asOfDay}일을 기준으로, 인터넷에 공개된 자료에서 주가수익비율(P/E)과 시가총액 등을 찾아 회사별, 업종별로 비교할 수 있게 하라는 요청이었습니다.`,
          `파일은 문제없이 열렸습니다. 시트가 ${workbook.inspection.sheet_count}개 있고, 제목 줄 고정과 필터도 되어 있었습니다. 하지만 회사 목록은 ${workbook.inspection.unique_tickers}개 종목에서 끝났습니다. 업종도 엉뚱해서 마이크로소프트는 은행, 엔비디아는 제약 회사로 분류돼 있었습니다. 계산식 없이 숫자만 있어서, 어떻게 나온 값인지도 알 수 없었습니다.`,
          `이유는 파일 안에 적혀 있었습니다. 인터넷을 쓸 수 없어서, 파일을 열고 정렬해 볼 수 있도록 임시 자료를 만들어 넣었다는 것입니다. 애플의 시가총액이 500억 달러로 넷플릭스(8,750억 달러)보다 한참 작게 적혀 있을 정도입니다. 샌드박스는 인터넷을 막아 둔 곳이라, 공개 자료를 모아 오라는 과제를 제대로 할 수 없었습니다.`,
          `이 문제는 자체 점검이 잡아냈습니다. 모델은 회사 수가 모자라고, 업종 분류가 틀렸고, 임시 자료를 썼다고 스스로 지적하며 ${workbook.observed.self_qa_score}점을 줬습니다. 그래서 이 엑셀은 성공 ${report.successCount}개에 들어가지 않았습니다.`,
        ],
      },
      'success-briefing': {
        paragraphs: [
          `두 번째 과제는 투자은행 임원이 고객을 만날 때 쓸 발표 자료입니다. 과제 속 시점은 2023년 가을이고, 고객은 라틴아메리카에서 사업을 넓히려는 인터넷 기업입니다. 지역 경제, 기술·벤처 시장, 핀테크 시장을 약 ${briefing.request.approximate_slide_count}장으로 정리해 파워포인트와 PDF로 만들어 달라는 요청이었습니다.`,
          `파워포인트 ${briefing.inspection.slide_count}장과 PDF ${briefing.inspection.page_count}쪽이 모두 열렸고 빈 페이지는 없었습니다. 요청한 세 주제도 차례로 들어 있었습니다. 하지만 어느 장에도 출처가 적혀 있지 않았고, 어느 나라를 먼저 볼지에 대한 판단이 타당한지도 알 수 없었습니다. 분량과 구성은 요청대로였지만, 내용이 믿을 만한지는 "모름"으로 남겼습니다.`,
          `마지막 장에는 이런 안내도 있었습니다. 인터넷을 쓸 수 없어 최신 통계 대신 일반적인 시장 지식으로 썼으니, 고객에게 보여 주기 전에 최근 투자 통계 같은 자료를 보태는 것을 고려하라는 내용입니다. 그런데도 모델은 이 자료에 ${briefing.observed.self_qa_score}점을 주고 문제점을 하나도 적지 않았습니다. 점검할 때 모델은 파일의 앞부분만 봐서 마지막 장의 안내는 보지 못했습니다. 하지만 파일과 함께 쓴 답글에도 인터넷 없이 일반적인 시장 지식으로 썼다는 말이 있었고, 이 답글은 점검할 때 함께 봤습니다. 모델은 출처와 나라별 우선순위를 보태면 좋겠다는 제안만 남겼습니다.`,
        ],
      },
      'success-interpretation': {
        paragraphs: [
          `"성공"이면 결과물을 그대로 써도 된다는 처음 생각은 이 기록으로는 뒷받침되지 않았습니다. 그렇다고 성공한 ${report.successCount}개가 모두 나쁘다는 뜻은 아닙니다. 두 개만 열어 봤으니 나머지가 어떤지는 모릅니다.`,
          `파일이 멀쩡히 열린다고 부탁한 내용까지 들어 있는 것은 아니었습니다. 자체 점검은 엑셀의 문제를 잡아냈지만, 출처가 하나도 없는 발표 자료에는 ${briefing.observed.self_qa_score}점을 줬습니다. 높은 점수를 받았다고 확인을 건너뛸 수는 없습니다.`,
          '"성공"으로 적혀 있는데 파일조차 없는 과제도 있었습니다. 2026년 3월에 GPT-5.2-chat으로 돌린 exp010에서는 과제 220개 중 219개가 "성공"이었습니다. 그런데 엑셀을 만들어 달라는 재무 관리자의 과제 하나에는 결과 파일이 하나도 없었고, 모델이 스스로 매긴 점수도 2점이었습니다. 그래도 성공이었던 것은, 전문가의 답이 공개되지 않은 과제는 파일이 없어도 성공으로 셌고 그때는 점수가 낮아도 성공으로 적었기 때문입니다. 이 실험에서 모델이 자기 결과물을 두고 적은 지적을 읽어 보면, 덜 끝난 일에서 되풀이되는 것은 네 가지입니다. 부탁한 것과 다른 종류의 파일을 내거나, 파일 대신 계획만 적거나, 근거 없는 숫자를 넣거나, 여러 파일 가운데 하나를 빠뜨리는 것입니다. 그래서 일을 맡기기 전에, 무엇이 나와야 하는지를 세어 보거나 확인할 수 있게 아래 네 가지로 적어 두는 편이 낫다고 봅니다.',
        ],
      },
      'success-decision': {
        paragraphs: [
          `모델만 탓할 일은 아니었습니다. 인터넷이 필요한 과제를 인터넷 없이 시킨 것도, 서로 다른 네 가지 질문을 "성공" 한 칸에 모아 적은 것도 우리였습니다.`,
          `그래서 ${report.successRatePct.toFixed(1)}%는 "성공으로 기록된 비율"이라고만 부르고, 파일과 내용과 품질은 따로 확인하기로 했습니다. 7월 21일에는 이 프로젝트의 GitHub 첫 화면에, 실행 완료, 파일 상태, 자체 점검, 외부 채점이 각각 무엇을 말해 주고 무엇은 말해 주지 못하는지 나눠 적은 표를 넣었습니다. 바꾼 것은 설명이고, 프로그램이 "성공"을 적는 규칙은 그대로입니다.`,
          `품질에는 아직 답이 없습니다. 채점표로 결과물을 채점하는 단계가 따로 있지만, 2026년 12월 22일까지 ${report.shortId}은 채점하지 않았습니다. 그래서 성공한 ${report.successCount}개 가운데 정말 쓸 만한 것이 몇 개인지는 지금도 모릅니다.`,
        ],
      },
    },
  } as const
}

export const picture = ({ workbook, briefing }: SuccessBenchmarkReady) => ({
  title: '직접 열어 본 결과 파일 두 개',
  bothTasks: '둘 다 금융·투자 분석가의 과제',
  workbook: {
    title: 'S&P 500 기업 엑셀',
    status: statusNames[workbook.observed.status],
    rows: [
      ['기록된 상태', statusNames[workbook.observed.status]],
      ['파일', `열림 · 시트 ${workbook.inspection.sheet_count}개`],
      ['부탁한 내용', `${workbook.request.expected_company_count}곳 중 ${workbook.inspection.unique_tickers}개 종목만 있음`],
      ['자체 점검', `10점 만점에 ${workbook.observed.self_qa_score}점`],
    ],
    phone: [
      `파일 열림, 시트 ${workbook.inspection.sheet_count}개`,
      `${workbook.request.expected_company_count}곳 중 ${workbook.inspection.unique_tickers}개 종목만 있음`,
      `자체 점검 ${workbook.observed.self_qa_score}점`,
    ],
  },
  briefing: {
    title: '라틴아메리카 핀테크 발표 자료',
    status: statusNames[briefing.observed.status],
    rows: [
      ['기록된 상태', statusNames[briefing.observed.status]],
      ['파일', `열림 · 파워포인트 ${briefing.inspection.slide_count}장, PDF ${briefing.inspection.page_count}쪽`],
      ['부탁한 내용', '세 주제 있음 · 내용이 맞는지는 모름'],
      ['자체 점검', `10점 만점에 ${briefing.observed.self_qa_score}점`],
    ],
    phone: [
      `파워포인트 ${briefing.inspection.slide_count}장, PDF ${briefing.inspection.page_count}쪽 열림`,
      '세 주제 있음',
      '내용이 맞는지는 모름',
      `자체 점검 ${briefing.observed.self_qa_score}점`,
    ],
  },
  notGraded: '결과물을 따로 채점한 기록: 둘 다 없음',
  phoneNotGraded: '결과물을 따로 채점한 기록은 둘 다 없습니다.',
} as const)

export const dataSource = ({ huggingface }: SuccessBenchmarkReady) => ({
  note: '두 파일을 열어 잰 값 (success-note.json)',
  record: 'exp026 전체 기록',
  workbook: '엑셀 결과 파일',
  briefing: '발표 자료 결과 파일',
  grades: '채점 파일 목록',
  explanation: `성공 수와 자체 점검 점수는 실험 보고서에서, 시트 수와 종목 수와 장수는 결과 파일을 직접 열어 잰 값에서 읽어 옵니다. exp003의 채점 점수는 그 실험을 채점한 파일에서, 모델이 점검하며 적은 문제는 exp026 보고서에서 읽어 옵니다. 결과 파일은 AI 자료를 공유하는 사이트 Hugging Face에 있습니다. 나중에 파일이 바뀌면 알아챌 수 있도록 우리가 열어 본 버전(${huggingface.revision.slice(0, 7)})과 파일마다의 고유 번호를 적어 뒀습니다. 금융 전문가가 검토한 것은 아닙니다.`,
} as const)

export const states = {
  loading: '이 글에 쓸 실험 숫자를 불러오는 중입니다.',
  reportsError: (reason: string) => `실험 보고서를 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reason}`,
  noteError: (reason: string) => `결과 파일을 열어 잰 값을 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reason}`,
  missing: (ids: string) => `실험 보고서 모음에 ${ids}이 없어 이 글의 본문을 보여 드릴 수 없습니다.`,
  invalid: (sources: string) => `${sources}의 내용이 이 글을 쓸 때 확인한 것과 달라 본문을 보여 드리지 않습니다.`,
} as const
