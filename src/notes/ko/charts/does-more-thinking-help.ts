import type files from '../../../generated/note-charts/does-more-thinking-help.json'
import { koreanCharts } from '../../charts/words'

/** The twenty questions that take several steps, as two charts name them. */
const questions = {
  weekday: '요일 계산', 'thirty-days': '{thirty}일 뒤 날짜', queue: '줄 선 순서', balloon: '풍선 크기', table: '둥근 탁자 자리', loop: '반복문 읽기', boxes: '세 상자',
  trains: '기차 따라잡기', reverse: '글자 뒤집기', savings: '저축과 선물', rectangle: '직사각형 넓이', apples: '사과 수확', widgets: '불량품 수리비', bulb: '전구 규칙',
  discount: '두 번 할인', 'and-not': '참과 거짓', languages: '두 언어 수업', picnic: '비와 소풍', alias: '목록 길이', letters: '세 글자 순서',
} as const

export const charts = koreanCharts<typeof files>()({
  'effort-every-request': {
    title: '{model}는 따로 생각하지 않고도 질문 {questions}개를 다 맞혔습니다',
    description: '네모 하나가 요청 한 번이고, 가로줄은 질문, 묶음은 예전 모델 {older}와 설정 다섯 가지의 {model}이며 질문마다 {tries}번씩 물었습니다. 색이 뚜렷할수록 답하기 전에 숨은 토큰을 많이 썼고, ×는 틀린 답입니다.',
    alt: '질문 {questions}개를 {tries}번씩 물은 요청 {requests}번을 네모로 늘어놓은 그림. {older}에는 틀린 답이 {olderWrong}개 있고, {model}의 none은 {each}번 모두 맞혔고 숨은 토큰도 없습니다. 설정을 높일수록 네모의 색이 뚜렷해지고, 틀리거나 거절된 요청 {wrong}번은 low에 있습니다.',
    caption: '{model}가 놓친 요청은 low에만 {wrong}번 있고, 두 번 다 숨은 토큰을 쓰지 않았습니다. 맨 윗줄은 우리가 요일을 잘못 적은 질문입니다.',
    labels: {
      hidden: '숨은 토큰', zero: '없음', few: '{one}~{upTo}개', some: '{from}~{below}개', more: '{middle}~{under}개', most: '{high}개 이상', wrong: '틀린 답', refused: '거절된 요청', question: '질문',
      ...questions,
    },
    marks: { value: '{value}', name: '{row} · {column} · {state}', cell: '숨은 토큰 {hidden}개, {seconds}초', at: '{setting}, {attempt}번째' },
  },

  'effort-price-of-a-request': {
    title: '같은 답의 값이 가장 낮은 설정의 {most}배까지 올랐습니다',
    description: '점 하나가 여러 단계로 푸는 질문 {questions}개 가운데 하나를 {model}에게 물은 요청이고, 같은 요청을 {thousand}번 했을 때의 값으로 놓았습니다(눈금 한 칸마다 두 배). 오른쪽 숫자는 그 설정의 평균입니다.',
    alt: '요청 {requests}번을 값에 따라 놓은 점 그림. {thousand}번의 평균은 none에서 {averageNone}달러, xhigh에서 {averageXhigh}달러이고, xhigh의 점은 오른쪽으로 길게 흩어져 있습니다. 이름이 붙은 점 {named}개는 같은 질문이고, 그중 두 개가 가장 비쌉니다.',
    caption: '이름을 붙인 점 {named}개는 우리가 문제에 요일을 잘못 적어 둔 질문입니다. 이 질문을 빼면 xhigh의 가장 비싼 요청은 none의 {without}배쯤입니다.',
    labels: { refused: '거절된 요청(요금 없음)', axis: '요청 {thousand}번의 값(달러)', setting: '설정', asked: '요금이 붙은 요청', lowest: '가장 싼 요청', highest: '가장 비싼 요청', average: '평균', middle: '가운데 값', ...questions },
    marks: { value: '{value}', name: '{task}', money: '{amount}달러', refused: '요금 없음', dot: '{question} · {setting}, {attempt}번째 · 숨은 토큰 {hidden}개' },
  },

  'effort-same-setting': {
    title: '{model}는 xhigh에서도 짧은 질문에는 {short}번만 생각했습니다',
    description: '높이는 요청 {each}번 가운데 모델이 숨은 토큰을 조금이라도 쓴 요청 수입니다. 아래 동그라미는 모델이 그 설정을 받는지를 나타내고, 빈 동그라미는 거절한다는 뜻입니다.',
    alt: '설정을 none에서 max까지 올릴 때 {each}번 가운데 몇 번 생각했는지 이은 선. xhigh에서 {model}는 여러 단계로 푸는 질문에 {several}번, 짧은 질문에 {short}번 생각했습니다. max에서는 {sol}과 {astra}가 {all}번 모두 생각했습니다.',
    caption: '같은 xhigh에서 여러 단계로 푸는 질문에는 {several}번 생각했습니다. {model}는 {spring}에, 새 모델 {newer}개는 {autumn}에 시험했습니다. 선의 높이는 얼마나 자주 생각했는지를 나타낼 뿐, 답이 얼마나 좋은지는 말해 주지 않습니다.',
    labels: { several: '{model}, 여러 단계로 푸는 질문', short: '{model}, 짧은 질문', middle: '{middle}, 짧은 질문', sol: '{sol}, 짧은 질문', astra: '{astra}, 짧은 질문', axis: '생각하고 답한 요청({each}번 중)', setting: '설정' },
    marks: { value: '{x}', name: '{all}', each: '{line} {y}번' },
  },

  'effort-lost-points': {
    title: '점수가 깎인 답 {lost}개 중 {met}개는 우리 기준에 맞았습니다',
    description: '네모 하나가 짧은 질문에 대한 답 하나로, 채점 AI({grader})가 {full}점 만점을 주지 않은 답만 모았습니다. 채점한 답은 모두 {answers}개이고, 깎인 답은 질문마다 미리 적어 둔 기준과 다시 맞춰 보고 나눴습니다.',
    alt: '점수가 깎인 답 {lost}개를 질문별로 늘어놓은 네모. 기준에 맞은 답이 {met}개이고, 그 가운데 {weatherLost}개가 날씨 요약입니다. 기준에 못 미친 답은 {missed}개뿐입니다.',
    caption: '날씨 요약은 답 {weather}개가 모두 한 문장으로 맑다는 말과 {degrees}도라는 말을 담았는데도 {weatherLost}개가 깎였고, 그중 {sentence}개는 한 문장이 아니라는 이유였습니다.',
    labels: { met: '기준에 맞은 답', missed: '기준에 못 미친 답', weather: '날씨를 한 문장으로 요약', sum: '두 수의 합을 한 문장으로', login: '로그인 오류를 한 문장으로', meeting: '회의 이름과 날짜', minutes: '시간을 분으로 바꾸기', missedLogin: '로그인 오류: 한 시간 안에 만든 계정이라는 말이 빠짐', question: '질문', result: '기준과 견준 결과', answers: '점수가 깎인 답' },
    marks: { value: '{points}점', name: '{model}{setting}, {attempt}번째 · {why}', setting: ' {setting}', sentence: '이유: 한 문장이 아니라서', variables: '이유: a와 b를 말하지 않아서', other: '이유: 그 밖' },
  },

  'effort-never-arrived': {
    title: '설정이 전달되지 않았는데도 과제 {most}개까지 차이가 났습니다',
    description: '점 하나가 실제 업무 과제를 한 번씩 다 돌린 실험이고, 모델이 자기 결과물에 {best}점 만점에 {pass}점 이상을 준 과제 수로 놓았습니다. 점에 붙은 이름은 파일에 적은 설정인데, 우리 프로그램의 오류로 모델에는 전달되지 않았습니다.',
    alt: '모델 셋의 실험 {runs}개를 과제 수에 따라 놓은 점. {model}은 high {high}개, medium {medium}개, low {low}개, 설정을 적지 않은 실험 {leftOut}개이고, 그 실험을 먼저 돌렸을 때는 {first}개입니다.',
    caption: '{model}이 받은 요청은 다섯 번 모두 같았습니다. 그러니 이런 실험에서 {about}개쯤의 차이는 설정의 효과라는 증거가 되지 않습니다. {fewer}는 다른 두 실험의 결과가 남아 있지 않아 점이 둘뿐입니다. 점수는 모델이 스스로 매긴 것이라 결과물이 좋다는 뜻은 아닙니다.',
    labels: { high: 'high', medium: 'medium', low: 'low', 'left-out': '적지 않음', earlier: '적지 않음, 먼저 돌린 것', axis: '스스로 {pass}점 이상을 준 과제 수({tasks}개 중, 눈금은 {from}부터)', model: '모델', experiment: '실험', label: '파일에 적은 설정', passed: '스스로 {pass}점 이상' },
    marks: { value: '{value}개', name: '{task}', when: '{id}, {day}', run: '{when} · 파일에 적은 설정: {label}' },
  },

  'effort-long-thinking': {
    title: '틀린 답은 모델이 오래 생각한 답에 몰려 있었습니다',
    description: '점 하나가 한국 보건의료 직종 국가시험의 기출문제 {questions}개 가운데 모델이 틀린 문항이고, 답하기 전에 쓴 숨은 토큰 수로 놓았습니다(눈금 한 칸마다 네 배). 선을 옮기면 다시 볼 답이 몇 개이고 그 안에 틀린 답이 몇 개인지 나옵니다.',
    alt: '모델 {models}개가 틀린 답 {wrong}개를 숨은 토큰 수에 따라 놓은 점 그림. 선을 {stop}개에 두면 {sol}의 답 {answered}개 중 {look}개를 다시 보고 틀린 답 {solWrong}개 중 {found}개를 찾습니다.',
    caption: '네 모델 모두 숨은 토큰이 {few}개 미만이면 틀린 답이 {hundred}개에 {one}개도 안 됐고, {many}개 이상이면 {hundred}개에 {least}~{highest}개였습니다. 모델마다 토큰을 쓰는 버릇이 달라서, 모델끼리 개수를 견줄 수는 없습니다. {luna}의 줄 끝에 쌓인 점은 답의 한도로 정한 토큰 {limit}개를 생각에 다 써서 답을 쓰지 못한 문항입니다.',
    labels: { where: '다시 볼 답을 고르는 선', back: '{stop}개로 되돌리기', found: '다시 보면 찾는 틀린 답', missed: '놓치는 틀린 답', lane: '숨은 토큰 없이 틀린 답', axis: '답하기 전에 쓴 숨은 토큰', model: '모델', answers: '다시 볼 답', all: '모든 답', wrong: '틀린 답', foundHead: '그중 찾는 것' },
    marks: { says: '숨은 토큰을 {stop}개 이상 쓴 답을 모두 다시 봅니다.', value: '숨은 토큰 {value}개', none: '숨은 토큰 없음', name: '{row}의 틀린 답', row: '{model}, {wrong}개 틀림', note: '{look}개 보면 {found}개', question: '틀린 문항' },
  },
})
