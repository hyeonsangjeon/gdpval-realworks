import type files from '../../../generated/note-charts/when-an-ai-never-finishes.json'
import { koreanCharts } from '../../charts/words'

/** The computer tasks, by the codes of the build. They are asked in English, and these are our short names for them. */
const tasks = {
  cancel: '취소해도 뒷정리하는 함수', archive: '암호 걸린 압축 파일 열기', 'dna-pieces': 'DNA 조각 잇기 설계', climate: '옛 기후 분석 코드 고치기', cells: '세포 사진 외곽선 따기', processes: '계산을 여러 프로세스로 나누기', binary: '실행 파일에서 값 읽기',
  invoices: '송장 분류와 금액 추출', printer: '{three}D 프린터 명령 읽기', windows: '옛 윈도우 부팅하기', store: '값을 저장하는 서버', logs: '날짜별 로그 집계', batches: '요청을 묶음으로 나누기', network: '질문만으로 신경망 속 알아내기',
  certificate: '개발용 인증서 만들기', typeset: '줄 넘침 없이 조판하기', proof: '덧셈 증명 채우기', spectrum: '스펙트럼 봉우리 맞추기', database: '데이터베이스 빌드하기', secret: '프로그램 속 비밀 값 찾기',
  hurdles: '허들 영상에서 도약과 착지 찾기', chess: '체스판 그림에서 최선의 수 찾기', interpreter: '자기 자신도 돌리는 해석기', graphics: '옛 {three}D 그림 프로그램 빌드하기', 'dna-change': 'DNA를 바꾸는 설계', 'cipher-key': '암호 열쇠 되찾기',
  cipher: '옛 암호 풀기', simulation: '물리 시뮬레이션 빠르게 하기', gates: '논리 회로로 계산하기', battles: '상대 다섯을 이기는 프로그램', emulator: '옛 게임을 돌리는 에뮬레이터', 'two-languages': '두 언어로 돌아가는 파일 하나', statistics: '통계 코드를 파이썬으로 옮기기',
} as const
/** With which shortening program a run was made. */
const ways = { none: '줄이지 않음', squeez: 'squeez', headroom: 'Headroom', llmlingua: 'LLMLingua-{two}' } as const
const grades = { passed: '통과', failed: '통과 못 함', open: '채점을 못 받음' } as const

export const charts = koreanCharts<typeof files>()({
  'agent-same-task-other-runs': {
    title: '과제 {both}개에서 예외 없이, 채점을 못 받은 실행이 가장 비쌌습니다',
    description: '채점까지 가지 못한 실행의 비용이 공개된 과제 {tasks}개를 모았고, 그중 {both}개에는 채점받은 실행도 있습니다. 점 하나가 비용이 공개된 실행 하나이고, 속이 빈 점이 채점을 못 받은 실행입니다.',
    alt: '과제 {tasks}개를 돌린 실행 {runs}개의 비용을 점으로 찍었습니다. 채점받은 실행과 못 받은 실행이 다 있는 과제 {both}개에서 채점을 못 받은 실행은 모두 채점받은 실행보다 오른쪽에 있습니다. 채점을 못 받은 실행의 비용은 {least}달러부터 {most}달러까지입니다.',
    caption: '채점을 못 받은 {open}개는 열 시간쯤 뒤에 우리가 멈췄거나 사고로 끊긴 실행입니다. 이 가운데 사고로 끊겨 다시 돌린 것이 {again}개인데, 끊긴 실행이 그때까지 쓴 돈이 새로 돌린 실행의 {low}~{high}배였습니다. 오래 도는 실행일수록 사고를 만나기 쉬워서일 수 있습니다. 적어도 {missing}개는 더 끊겼지만 비용이 공개돼 있지 않아 이 차트에 없습니다.',
    labels: {
      ...grades,
      cipher: '암호 풀기', simulation: '시뮬레이션', chess: '체스 수 찾기', interpreter: '해석기 쓰기', graphics: '{three}D 프로그램', hurdles: '허들 영상', aloneRow: '나머지 과제 {alone}개',
      gates: '논리 회로로 계산하기', battles: '상대 다섯을 이기는 프로그램', emulator: '옛 게임을 돌리는 에뮬레이터', 'two-languages': '두 언어로 돌아가는 파일 하나', statistics: '통계 코드를 파이썬으로 옮기기',
      'we-stopped-it': '열 시간쯤 뒤 우리가 멈춤', 'one-answer': '답 하나를 끝까지 기다림', 'stopped-waiting': '우리 프로그램이 답을 기다리다 먼저 끊음', 'switched-off': '컴퓨터가 꺼짐', 'service-error': '서비스 오류',
      axis: '실행 한 번의 비용(세로줄 하나마다 네 배)', task: '과제',
    },
    marks: { and: '{list} · {one}', dollars: '{usd}달러', value: '{value}', name: '{task} · {end}', calls: '{text} · 호출 {calls}번', why: '{text}({why})' },
  },
  'agent-one-run-call-by-call': {
    title: '모델을 부를 때마다 앞에서 보낸 글 값을 또 냅니다',
    description: '질문 {questions}개를 실제로 처리한 기록입니다. 막대 하나가 모델을 한 번 부른 것이고, 길이는 같은 일을 {per}번 시켰을 때 드는 돈입니다.',
    alt: '질문 {questions}개를 처리하며 모델을 {callsA}번, {callsB}번, {callsC}번, {callsD}번 부른 과정을 막대로 나타냈습니다. {per}번 시켰을 때 드는 돈은 차례로 {costA}달러, {costB}달러, {costC}달러, {costD}달러입니다. 두 번째 호출부터는 앞에서 보낸 글을 다시 읽히는 값이 가장 큽니다.',
    caption: '이 질문들은 영어로 길어야 {words}단어인데, 지시문과 도구 설명이 함께 가서 첫 호출부터 {low}~{high}토큰을 읽습니다. 이미 보낸 글을 다시 읽히는 값은 {five}번 부른 질문에서 비용의 {inFive}%, 시험 전체에서 {inAll}%였습니다. 맨 아래 막대가 짧은 것은, 도구를 {rounds}번 쓰고 나면 도구 설명 없이 답만 하게 했기 때문입니다.',
    labels: {
      done: '"done"이라고만 말하기', percentage: '{sum}의 {percent}% 구하기', revenue: '두 회사의 매출을 찾아 더하기', headcount: '직원 수를 찾아 {cut}% 줄이기',
      answer: '답', calculator: '계산기에 맡김', both: '두 회사를 한꺼번에 검색', adds: '계산기로 더함', nothing: '검색, 못 찾음', found: '다른 말로 검색, 찾음', refused: '계산기가 거절', again: '다시 계산',
      before: '앞에서 이미 보낸 글', first: '처음 읽는 글', written: '모델이 쓴 글', cost: '{per}번에 드는 돈', call: '모델 호출', sum: '합계',
    },
    marks: { first: '{question}: {call}', dollars: '{usd}달러', heading: '모두 {usd}달러', value: '{end}', name: '{row}: 이미 보낸 글 {before}토큰, 처음 읽는 글 {fresh}토큰, 쓴 글 {written}토큰' },
  },
  'agent-360-runs': {
    title: '비용은 생각하는 정도보다 질문에 따라 갈렸습니다',
    description: '네모 하나가 실행 하나입니다. 가로줄은 {older}와 {model}의 생각 설정 다섯 가지이고, 세로줄은 질문 {questions}개를 {tries}번씩 푼 실행을 질문 종류별로 묶은 것입니다.',
    alt: '질문 {questions}개를 설정 {setups}가지로 {tries}번씩 푼 실행 {runs}개를 네모로 놓았습니다. 비용의 단계는 어느 줄에서나 같은 자리에서 바뀌고, 설정에 따라서는 여러 단계가 필요한 질문 {several}개에서만 달라집니다. 통과하지 못한 {missed}개는 질문 {hard}개에만 있습니다.',
    caption: '비용이 가장 낮은 색은 모두 모델을 한 번 부른 실행 {once}개이고, 그다음 색은 모두 두 번 부른 {twice}개입니다. {model}의 실행 {counted}개에서 비용 차이의 {byCalls}%는 몇 번 불렀는지로, {bySetup}%는 생각 설정(추론 강도)으로 설명됩니다. 여러 단계가 필요한 질문 {several}개에서는 xhigh가 none보다 {moreSeveral}% 비쌌고, 나머지 {others}개에서는 {moreOthers}% 비쌌습니다. 빈칸은 요청이 거절돼 사용량이 남지 않은 실행이고, 통과하지 못한 {missed}개 가운데 하나입니다.',
    labels: {
      noTool: '도구가 필요 없는 질문', oneTool: '도구를 한 번 쓰는 질문', several: '여러 단계가 필요한 질문',
      older: '{older}', none: 'none', low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh',
      stepA: '{stepA}달러 미만', stepB: '{stepB}달러 미만', stepC: '{stepC}달러 미만', stepD: '{stepD}달러 미만', stepE: '{stepE}달러 미만', stepF: '{stepE}달러 이상',
      missed: '통과하지 못함', empty: '사용량 기록 없음', legend: '{per}번에 드는 돈', setup: '설정', passed: '통과', average: '평균({per}번)', greeting: '인사', headcount: '직원 수',
      q1: '인사 한 문장', q2: '한 단어로 답하기', q3: '{one} 더하기 {one}', q4: '정해진 글 그대로 쓰기', q5: '"done"만 말하기', q6: '프랑스의 수도', q7: '{sum}의 {percent}%', q8: '{left} × {right}', q9: '나누고 반올림', q10: '{root}의 제곱근',
      q11: '도시 인구', q12: '재단 설립 연도', q13: '팀 마스코트 색', q14: '본사 도시', q15: '인구의 {people}%', q16: '재단의 나이', q17: '두 회사 매출 합계', q18: '{cut}% 줄인 직원 수', q19: '회사 나이의 제곱', q20: '두 도시 인구의 비율',
    },
    marks: { column: '{question}({attempt}번째)', cell: '{usd}달러, 모델 {calls}번 부름, {most}점 중 {points}점', emptyCell: '사용량 기록 없음, {most}점 중 {points}점', dollars: '{usd}달러', of: '{all}개 중 {passed}개', value: '{value}', name: '{column}, {row}' },
  },
  'agent-one-question': {
    title: '실행 {begun}개의 첫 검색어가 모두 같았고, 아무것도 안 나왔습니다',
    description: '가상 회사의 직원 수를 찾아 {cut}%를 줄이면 몇 명이 남는지 묻는 질문을 {runs}번 푼 길입니다. 선 하나가 실행 하나이고, 왼쪽에서 오른쪽으로 한 단계씩 나아갑니다.',
    alt: '질문 하나를 {runs}번 푼 길을 선으로 그렸습니다. {stopped}개는 시작하기 전에 거절됐고, 나머지 {begun}개는 첫 검색에서 아무것도 못 찾았습니다. 두 번째 검색에서 {found}개가 찾아냈고, 그중 {refused}개는 계산기가 한 번 거절했습니다. 통과한 것은 {passed}개입니다.',
    caption: '모델은 "number of employees at …"로 찾았는데 저장된 제목은 "employees at …"였습니다. 말을 바꿔 찾아낸 {found}개 가운데 {refused}개는 소수점을 버리는 함수를 불렀다가 거절당했습니다. 계산기에 없는 함수였고, {needed}번이면 될 호출이 {took}번이 됐습니다. 가장 비쌌던 실행은 생각하는 데만 {thinking}토큰을 쓰고도 똑같은 말로 찾았습니다.',
    labels: {
      first: '첫 검색', second: '두 번째 검색', calculator: '계산기', mark: '채점', nothing: '못 찾음', stopped: '시작 전에 거절', found: '찾음', nothingAgain: '또 못 찾음', never: '시작 못 함',
      refused: '한 번 거절됨', atOnce: '바로 됨', noNumber: '넣을 숫자 없음', passed: '통과', half: '맞았지만 절반만 인정', missed: '통과 못 함', run: '실행', older: '{older}',
    },
    marks: { run: '{setup}, {attempt}번째', value: '{task}', name: '{through}' },
  },
  'agent-text-removed': {
    title: '글을 얼마나 줄였든 비용은 오르기도 내리기도 했습니다',
    description: '점 하나가 실행 하나이고, 줄이는 프로그램 없이 같은 과제를 푼 실행과 견준 비용입니다. 세로줄을 하나 넘을 때마다 두 배가 됩니다.',
    alt: '줄이는 프로그램을 켠 실행 {runs}개의 비용을 그런 프로그램 없이 같은 과제를 푼 실행과 견줘 점으로 찍었습니다. 줄어든 글이 없던 {untouched}개 가운데 {cheaper}개가 더 싸고 {dearer}개가 더 비쌌으며, 가장 멀리 있는 점은 {most}배입니다. 글이 줄어든 {shortened}개도 같은 비용을 나타내는 선 양쪽에 흩어져 있습니다.',
    caption: '맨 윗줄 {untouched}개는 프로그램을 켰지만 줄어든 글이 없습니다. 나머지 {shortened}개에서 프로그램이 손댄 조각은 {cut}% 줄었지만, 그 실행들이 읽었을 글 전체로 보면 {all}%이고 할인 없이 계산해도 모두 합쳐 {cents}센트어치입니다. 과제마다 한 번씩만 돌려서, 차이 가운데 얼마가 글을 줄인 덕분인지는 가를 수 없습니다.',
    labels: {
      ...tasks, ...ways, rowA: '아무것도 줄지 않음', rowB: '{under}% 미만이 줄어듦', rowC: '{low}~{high}%가 줄어듦', lessA: '더 쌈 {lessA}개', moreA: '더 비쌈 {moreA}개', lessB: '더 쌈 {lessB}개', moreB: '더 비쌈 {moreB}개', lessC: '더 쌈 {lessC}개', moreC: '더 비쌈 {moreC}개',
      same: '같은 비용', middle: '가운데 값', axis: '줄이는 프로그램이 없는 실행과 견준 비용', highest: '{three}D 프린터 명령 읽기, {most}배', touched: '프로그램이 줄인 글', cheaper: '더 싼 실행', dearer: '더 비싼 실행',
    },
    marks: { times: '{times}배', part: '{part}분의 {whole}', half: '절반', value: '{value}', name: '{task} · {way}: {before}달러 → {cost}달러, 호출 {callsBefore}번 → {calls}번' },
  },
  'agent-what-the-money-bought': {
    title: '오래 도는 실행일수록 돈은 글을 읽는 값으로 나갔습니다',
    description: '끝나지 않은 실행이 있었던 과제 {tasks}개에서 기록에 남은 실행 {runs}개를, 모델을 적게 부른 것부터 늘어놓았습니다. 막대는 실행마다 든 돈을 {hundred}%로 놓고 무엇에 썼는지 나눈 것입니다.',
    alt: '실행 {runs}개의 비용을 정가로 읽은 글, 할인받아 다시 읽은 글, 모델이 쓴 글로 나눈 막대입니다. 모델이 쓴 글의 몫은 {fewest}번 부른 실행에서 {fewestShare}%이고 {most}번 부른 실행에서 {mostShare}%입니다.',
    caption: '끝나지 않은 {open}개에 든 {usd}달러 가운데 {reading}%가 글을 읽는 값이었습니다. 한 번 부를 때 평균 {tokens}토큰을 읽고 {written}토큰을 썼습니다. 읽은 글의 {old}%는 정가의 {tenth}%만 냈고, 이것이 비용의 {oldCost}%입니다. 나머지는 정가를 냈고 비용의 {restCost}%인데, 할인이 늘 붙지는 않아서 이것도 대부분은 앞에서 이미 보낸 글입니다. 통과한 {passed}개에는 모두 글을 줄이는 프로그램이 켜져 있었지만, {most}번을 부르고도 끝나지 않은 실행에도 켜져 있었으니, 그 덕분에 통과했다고 할 수는 없습니다.',
    labels: {
      ...ways, ...grades, cipher: '암호 풀기', simulation: '시뮬레이션', gates: '논리 회로', battles: '대결 프로그램',
      graded: '채점받은 실행', unfinished: '끝나지 않은 실행', full: '정가로 읽은 글', again: '할인받아 다시 읽은 글', written: '모델이 쓴 글', cost: '실행 한 번의 비용', run: '실행', end: '결과',
    },
    marks: { row: '{task}, 호출 {calls}번', dollars: '{usd}달러', value: '{end}', name: '{row} · {grade} · {way}: 정가로 읽기 {full}%, 다시 읽기 {again}%, 쓰기 {written}%' },
  },
  'agent-where-to-stop': {
    title: '{limit}번을 넘긴 실행 {cut}개가 돈의 {money}%를 썼고 하나만 통과했습니다',
    description: '점 하나가 실행 하나이고, 오른쪽일수록 모델을 많이 부르고 위쪽일수록 돈이 많이 들었으며, 눈금 한 칸마다 호출 수는 네 배, 비용은 다섯 배가 됩니다. 점선은 멈출 자리이며 옮겨 볼 수 있습니다.',
    alt: '실행 {runs}개를 모델을 부른 횟수와 비용으로 놓았습니다. 많이 부른 실행일수록 비쌉니다. {limit}번에 그은 점선 오른쪽에는 {cut}개가 있고, 여기에 비용의 {money}%가 들었습니다.',
    caption: '통과한 실행 {passes}개 가운데 {quick}개는 호출 {early}번 안에 끝났습니다. {limit}번이라는 한도는 끝나지 않은 {open}개를 모두 막지만, {last}번 만에 통과한 실행도 하나 끊습니다. 멈추기 전에 부른 값은 어차피 내니, 끊긴 실행에 든 돈이 모두 아낀 돈은 아닙니다. 이미 나온 결과에 선을 그어 본 것일 뿐, 이 규칙으로 돌려 본 것은 아닙니다. 호출 수가 공개되지 않은 실행 {unknown}개는 빠져 있어서, 돈의 {money}%는 이 차트의 실행 {runs}개에 든 {all}달러를 기준으로 한 값입니다.',
    labels: { ...tasks, ...grades, limit: '모델을 몇 번까지 부르게 할까', back: '우리가 정한 자리로', x: '모델을 부른 횟수', y: '실행 한 번의 비용(달러)', result: '결과', all: '전체 실행', cut: '중간에 끊기는 실행', paid: '그 실행에 든 돈', line: '멈출 자리' },
    marks: {
      says: '{limit}번에서 멈추면 실행 {cut}개가 끊깁니다. 통과 {passed}개, 통과 못 함 {failed}개, 채점 없음 {none}개이고, 든 돈은 {usd}달러입니다.', dollars: '{usd}달러', value: '{usd}달러, 호출 {x}번', name: '{task} · {end}',
      alt: '실행 {runs}개를 모델을 부른 횟수와 비용으로 놓은 그림입니다. 멈출 자리를 {limit}번에 두면 {cut}개가 중간에 끊깁니다. 통과한 실행이 {passed}개, 통과하지 못한 실행이 {failed}개, 채점을 못 받은 실행이 {none}개이고 모두 {usd}달러가 들었습니다.',
    },
  },
})
