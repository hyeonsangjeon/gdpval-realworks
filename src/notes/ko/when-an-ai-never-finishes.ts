import { koreanNote } from '../article'

const SMALL = 'https://github.com/hyeonsangjeon/when-reasoning-pays-off'
const SMALL_AT = '3bca30bc69486e712c86714bb57c66434ee88341'
const LARGE = 'https://github.com/hyeonsangjeon/prompt-compression-billing-bench'
const LARGE_AT = '77ee999b83c601ee1959eeebdcac11bb2e998723'
const REPORT = `${LARGE}/blob/${LARGE_AT}/docs/experiment/01-preliminary-comparison/preliminary-comparison-20260916.md`

export const article = koreanNote({
  dek: '물리 시뮬레이션이 더 빨리 돌아가게 고치는 일을 AI에게 맡겼습니다. 10시간 동안 865번을 묻고 답했지만 일은 끝나지 않았고, 그때까지 21.91달러가 들었습니다. 그런데 우리가 만든 결과표에는 이렇게 끝나지 않은 일이 빠져 있었습니다. 일마다 남은 기록으로 돈이 어디로 갔는지 따라가 봤습니다.',
  background: {
    paragraphs: [
      'GDPval RealWorks는 사람이 하던 일을 여러 AI 모델에게 맡겨 보고 그 기록을 공개하는 프로젝트입니다. 이 글은 그 일에 드는 돈을 다룹니다. 숫자는 이 사이트의 업무 과제 220개가 아니라, 비용을 재려고 2026년에 따로 한 실험 두 가지에서 나왔습니다.',
      '언어 모델은 글만 씁니다. 스스로 검색하거나 계산기를 쓰지는 못합니다. "이 말을 찾아 달라", "이 식을 계산해 달라"고 적어 내면 우리 프로그램이 대신 하고 결과를 글로 돌려줍니다. 이렇게 맡기는 검색, 계산기, 명령창이 도구입니다. 모델에게 한 번 묻고 답을 받는 것을 호출, 일 하나를 시작해서 끝나거나 멈출 때까지를 실행이라고 부르겠습니다. 그래서 실행 하나에 호출이 여러 번 들어갑니다.',
      '첫 실험은 5월 24일의 작은 시험입니다. 검색 도구와 계산기를 쓸 수 있는 GPT-4o와 GPT-5.2에게 짧은 질문 20개를 풀게 했습니다. 둘째 실험에서는 9월 16일과 17일에 GPT-5.4에게 컴퓨터 작업을 맡겼고, 답하기 전에 생각하는 기능은 껐습니다. 암호 걸린 압축 파일 열기처럼 명령어로 해내는 일을 Terminal-Bench 2.1이라는 공개된 과제 모음에서 골랐고, 과제에 딸린 검사 프로그램이 통과인지 아닌지를 채점합니다.',
      '토큰은 AI 서비스가 글의 양을 세고 요금을 매기는 단위입니다. 이 글의 금액은 모두 기록에 남은 사용량과 공개 정가로 계산한 것이고, 청구서에 나온 금액이 아닙니다. 컴퓨터를 빌린 값과 답을 채점하는 데 든 값은 뺐습니다. 기록을 읽고 센 것은 사람이 아니라 AI 도우미이고, 두 번 따로 세어 맞춰 봤습니다.',
    ],
    terms: [],
  },
  origin: [{ title: '도구를 부르는 AI, 비용은 어디서 늘어날까', day: '2026-09-30', href: 'https://www.itdaily.kr/news/articleView.html?idxno=241904' }],
  thesis: '비용이 공개된 컴퓨터 작업 실행 123개에 든 150.67달러의 80%는 채점까지 가지 못한 14개에 들어갔습니다. 모델을 부를 때마다 앞의 글을 모두 다시 읽히는 값을 내기 때문에, 오래 도는 실행일수록 비쌌습니다. 모델이 읽을 글을 줄여 주는 프로그램도 써 봤지만, 거의 모든 작업을 방식마다 한 번씩만 돌려서 값이 정말 내려가는지는 알 수 없습니다.',
  thesisCitations: ['graded-runs', 'cut-off', 'ten-runs'],
  sections: [
    {
      label: '한 번의 실행',
      heading: '부를 때마다 처음부터 다시 읽습니다',
      paragraphs: [
        '긴 실행이 왜 비싸지는지는 아주 짧은 실행을 보면 알 수 있습니다. 작은 시험에 이런 질문이 있습니다. "헬리오 로보틱스의 직원 수를 찾고, 7% 줄이면 몇 명이 남는지 계산하라." 헬리오는 우리가 지어낸 회사이고 답은 12,090명입니다. 한 번 찾고 한 번 계산하면 되는 일인데, 어느 실행은 모델을 5번 불렀습니다. 처음 적은 검색어로는 아무것도 나오지 않아 말을 바꿔 찾았고, 계산기가 거절한 식을 고쳐 다시 계산한 뒤에야 답했습니다.',
        '모델은 앞에서 주고받은 말을 기억하지 못합니다. 그래서 우리 프로그램은 모델을 부를 때마다 지시문과 도구 설명, 질문, 그때까지 오간 검색어와 결과를 처음부터 모두 다시 보냅니다. 새로 생긴 것이 숫자 하나뿐이어도 나머지 글을 다시 읽히는 값을 또 냅니다.',
        '차트의 맨 아래가 이 실행입니다. 같은 일을 1,000번 시킨다고 치면 6.91달러로, 한 번에 답하는 맨 위 질문의 6배가 넘습니다. 되풀이해 보낸 글의 값을 깎아 주는 할인도 있지만, 이 시험에서는 한 번도 붙지 않았습니다. 가장 긴 호출도 712토큰일 만큼 글이 짧아서였을 수 있습니다.',
      ],
      paragraphCitations: [['small-headcount', 'small-questions'], ['small-program'], ['small-runs', 'prices-may']],
    },
    {
      label: '작은 시험',
      heading: '값을 정한 것은 질문이었습니다',
      paragraphs: [
        '질문 20개 가운데 6개는 도구가 필요 없고, 8개는 도구를 한 번 쓰면 되고, 6개는 여러 단계를 거쳐야 합니다. GPT-5.2에는 답하기 전에 얼마나 생각할지를 정하는 설정이 다섯 단계 있습니다. none은 따로 생각하지 말라는 뜻이고 xhigh는 가장 오래 생각해도 된다는 뜻이며, 생각하느라 쓴 토큰도 요금에 들어갑니다. 그런 설정이 없는 GPT-4o까지 여섯 가지로 질문마다 3번씩, 모두 360번 돌렸습니다. 답은 GPT-4o가 2점 만점으로 채점했고 2점이면 통과입니다.',
        '차트의 여섯 줄은 무늬가 거의 같습니다. 값은 어느 질문이냐에 따라 크게 바뀌고, 설정이 눈에 띄는 차이를 만드는 것은 여러 단계가 필요한 질문에서뿐입니다. [[does-more-thinking-help|생각하는 시간을 다룬 글]]에서 도구 없이 푼 퍼즐 같은 질문은 xhigh에 none의 3.5배가 들었는데, 여기서는 모두 합쳐 1.3배입니다. 이 시험에서 GPT-5.2에 든 비용의 74%가 글을 읽히는 값이었고, 생각을 더 시켜도 그 값은 거의 그대로이기 때문입니다.',
        '통과하지 못한 실행 9개는 질문 2개에서만 나왔고, 그중 6개가 앞에서 본 직원 수 질문입니다. 그 6개 가운데 4개는 두 번 찾고도 숫자를 얻지 못했습니다. 우리가 만든 검색 도구는 제목 9개만 알고, 찾는 말이 제목과 글자까지 같아야 답을 돌려줍니다. 조금이라도 다르면 "no results"(결과 없음)라고만 하고, 비슷한 제목이 있다는 말은 하지 않습니다.',
        '우리 지시문도 호출을 늘리는 쪽이었습니다. "no results"나 오류가 나오면 더 분명한 말로 한 번 더 해 보라고 적혀 있었고, 질문 끝에는 소수점 아래를 버리라는 말이 붙어 있었는데, 모델이 그러려고 부른 함수는 계산기에 없었습니다. 도구가 비슷한 제목을 알려 줬다면 호출이 줄었을지 모르지만, 그렇게 돌려 보지는 않았습니다.',
        '통과하지 못한 나머지 실행 3개는 한 문장으로 인사해 달라는 질문에서 나왔습니다. GPT-4o가 번번이 두 문장으로 답해 2점 가운데 1점을 받은 것입니다. 우리가 공개한 보고서는 GPT-4o가 계산기를 괜히 불러서 점수를 잃었다고 설명하지만, 틀렸습니다. 도구가 필요 없는 질문을 푼 실행 108개에서 도구를 부른 모델은 하나도 없었습니다.',
      ],
      paragraphCitations: [['small-questions', 'small-runs'], ['small-runs'], ['small-marks', 'small-titles', 'small-headcount'], ['small-instructions', 'small-questions', 'small-headcount', 'small-titles'], ['small-greeting', 'small-report', 'small-runs']],
    },
    {
      label: '글 줄이기',
      heading: '글을 줄여 봤지만 얼마 줄지 않았습니다',
      paragraphs: [
        '값의 대부분이 글을 읽히는 데 든다면, 글을 줄이면 싸질 것 같습니다. 그래서 9월에는 컴퓨터 작업 26개를 네 가지 방식으로 한 번씩, 모두 104번 돌렸습니다. 하나는 그냥 돌렸고, 나머지 셋은 명령을 실행하면 나오는 긴 출력을 줄여 주는 프로그램을 하나씩 켰습니다. squeez는 앞의 30줄만 남기고, Headroom은 되풀이되는 파일 경로를 묶고(다른 기능은 쓰지 않았습니다), LLMLingua-2는 덜 중요해 보이는 낱말을 뺍니다.',
        '실행에 따라 모델을 2번에서 93번까지 불렀고, 하나에 1센트에서 1.22달러가 들었습니다. 통과한 것은 104개 가운데 40개입니다. 줄이는 프로그램을 켠 78개 가운데 글이 실제로 줄어든 것은 23개뿐이고, 그 23개에서도 줄어든 것은 읽었을 글의 1.8%였습니다. 코드나 표처럼 짜인 자료는 지키려고 이 프로그램들에 넘기지 않게 해 두었고, 78개 가운데 28개에서는 넘긴 글이 하나도 없었습니다.',
        '아무것도 줄지 않은 55개는 뜻하지 않은 시험이 됐습니다. 같은 일을 한 번 더 시킨 셈인데도 비용이 프로그램 없이 돌린 실행의 0.28배에서 19배까지 벌어졌고(45개는 절반에서 두 배 사이), 7개는 통과 여부까지 달라졌습니다. 모델이 다른 길을 가기도 했고, 되풀이해 보낸 글의 할인이 붙었다 안 붙었다 하기도 했지만, 무엇이 얼마나 영향을 줬는지는 알 수 없습니다. 글이 줄어든 23개는 0.23배에서 2.09배였으니, 이 흔들림과 구별하기 어렵습니다. 그래서 셋 가운데 어느 것이 낫다고는 말하지 않겠습니다.',
        '글을 줄이면 잃는 것도 있을 수 있습니다. 모델 없이 시험했을 때, 시작이 거부됐다는 줄("denied execution of start")이 LLMLingua-2를 거치자 "execution"만 남았습니다. 또 앞 호출에서 보낸 글을 그대로 다시 보내면 AI 서비스가 정가의 10%만 받을 때가 있는데, 글이 바뀌면 이 할인을 놓칠 수 있습니다. 이 둘이 실제로 결과나 비용을 바꿨는지는 이 기록으로 알 수 없습니다.',
      ],
      paragraphCitations: [['tasks', 'conditions', 'graded-runs', 'shortening'], ['graded-runs', 'pieces', 'held-back'], ['graded-runs'], ['shortening', 'prices-september']],
    },
    {
      label: '끝나지 않은 일',
      heading: '가장 비싼 실행들은 우리 결과표에 없었습니다',
      paragraphs: [
        '104개를 모은 표에는 네 방식이 모두 채점까지 간 과제만 넣었습니다. 네 방식을 나란히 견주려면 필요한 규칙입니다. 이 표만 보면 실행 하나에 21센트, 통과한 결과 하나에 56센트가 든 셈입니다.',
        '하지만 같은 이틀 동안 채점까지 가지 못한 실행이 적어도 21개 더 있습니다. 비용이 적혀 있는 14개에만 120.49달러가 들었고, 이것은 표에 실린 104개를 모두 합친 22.33달러의 5배가 넘습니다. 14개 가운데 5개는 10시간이 지나도록 끝나지 않아 우리가 멈췄고, 87.77달러가 들었습니다. 그중 하나는 답 하나를 거의 7시간째 기다리고 있었습니다. 나머지 9개는 사고로 끊겼습니다. 5개는 우리 프로그램에 원래 들어 있던 대기 시간이 다 돼 연결이 끊기는 바람에 늦게 온 답을 받지 못했고, 3개는 일을 돌리던 컴퓨터가 꺼졌고(누가 껐는지는 기록에 없습니다), 1개는 AI 서비스가 오류를 돌려줬습니다.',
        '이 이틀의 실행 가운데 비용이 하나하나 공개된 것을 모두 모으면 123개, 150.67달러입니다. 표의 104개와 채점을 받지 못한 14개, 그리고 채점은 받았지만 같은 과제의 다른 방식이 끝나지 않아 표에서 빠진 5개입니다. 14개의 비용은 보고서 곳곳에 적혀 있지만, 모두 더한 값은 이 글을 쓰면서 냈습니다. 통과한 44개에 6%, 통과하지 못한 65개에 14%, 채점을 받지 못한 14개에 80%가 들어갔습니다.',
        '같은 과제가 다른 실행에서는 잘 끝나기도 했습니다. 맨 앞에서 말한 시뮬레이션도 다른 두 실행에서는 13번 만에 25센트로, 64번 만에 1.53달러로 통과했습니다. 옛 암호를 푸는 과제에서는 한 실행이 모델을 738번 부르고 24.59달러를 쓰고도 끝나지 않았습니다. 다른 세 실행 가운데 둘은 9번과 11번 만에 통과해 22센트와 28센트가 들었고, 하나는 174번을 부르고 5.57달러를 쓴 뒤 통과하지 못했습니다. 긴 실행을 더 기다렸다면 끝났을지는 모릅니다.',
        '긴 실행은 돈의 대부분을 이미 보낸 글을 다시 읽히는 데 썼습니다. 모델이 그동안 무엇을 하고 있었는지는 말할 수 없습니다. 공개된 기록에는 호출 수와 토큰만 있고 오간 글은 없습니다.',
      ],
      paragraphCitations: [['table-rule', 'graded-runs'], ['endless', 'cut-off', 'cut-off-two'], ['ten-runs', 'graded-runs', 'cut-off', 'cut-off-two'], ['ten-runs'], ['ten-runs', 'endless', 'whole-history']],
    },
    {
      label: '멈출 자리',
      heading: '이제는 시작하기 전에 멈출 자리를 정합니다',
      paragraphs: [
        '원래는 한도가 있었습니다. 9월 15일까지는 실행 하나가 모델을 60번까지만 부를 수 있었습니다. 그날 밤 우리가 정해 둔 호출 수와 시간, 비용의 한도를 모두 껐고, 이틀 뒤에 10시간짜리 실행 5개가 나왔습니다. 하지만 한도에도 대가가 있습니다. [[360-minute-experiment|시간 한도를 다룬 글]]의 실험은 한도에 걸려 처음부터 다시 돌려야 했습니다. 여기서도 9월 15일에 한도를 두고 돌린 실행 24개(우리 프로그램을 바로잡으며 돌린 것은 뺐습니다) 가운데 채점까지 간 것은 12개뿐이고, 9개는 시간이 다 돼서, 3개는 오류로 끊겼습니다.',
        '지금은 실행 하나가 호출 60번, 시간 40분, 답 하나를 기다리는 시간 5분을 넘기지 못합니다. 쓸 돈과 끝낼 시각도 미리 적어야 하고, 하나라도 비어 있으면 시작하지 않습니다. 마지막 호출 8번 동안 모델이 내린 명령과 그 결과를 짝지어 봐서, 서로 다른 짝이 3가지도 안 되면 제자리를 맴돈다고 보고 멈춥니다. 멈춘 실행은 틀린 것으로 세지 않고 "모름"으로 적습니다. 아래 차트는 이 가운데 60번이라는 한도를, 앞에서 본 실행들에 대 본 것입니다.',
        '60번이 정답은 아닙니다. 통과한 실행을 하나도 잃지 않으려면 64번이 필요했지만, 그것은 다 돌려 본 뒤에야 알 수 있습니다. 무엇을 얼마나 잃어도 되는지는 일을 맡기는 사람이 정해야 합니다. 새 규칙이 결과를 잃지 않으면서 돈을 아끼는지도 아직 시험하지 않았습니다.',
      ],
      paragraphCitations: [['limits-off', 'with-limits', 'endless'], ['stop-rule'], ['graded-runs', 'ten-runs', 'cut-off']],
    },
    {
      label: '정리',
      heading: '말할 수 없는 것과 다음에 지킬 것',
      paragraphs: [
        '작은 시험은 우리가 지은 질문 20개와 단순한 도구 2개로 했고, GPT-4o가 매긴 점수를 사람이 확인하지 않았습니다. 컴퓨터 작업 26개는 모음에 있는 89개 가운데 줄일 출력이 보인 것 위주로 골랐습니다. 검사 프로그램도 틀릴 때가 있어서, 9월 14일에 따로 돌린 100번 가운데 적어도 2번은 맞는 답을 틀렸다고 했습니다. 비용이 공개되지 않은 실행이 적어도 27개 더 있으니(채점 전에 끊긴 7개와, 과제를 고르려고 먼저 돌려 본 20개), 150.67달러도 80%도 실험 전체의 값은 아닙니다. 사무 업무에서도 이런지는 모릅니다.',
        '다음 실험부터 지키려는 것을 네 가지로 적어 둡니다. 이 기록을 보고 정한 것이고, 효과를 시험해 보지는 않았습니다.',
      ],
      paragraphCitations: [['small-questions', 'small-no-person', 'tasks', 'conditions', 'repeated', 'table-rule', 'cut-off'], ['stop-rule', 'small-headcount']],
      points: [
        '돈을 아꼈다고 말하기 전에, 아무것도 바꾸지 않고 한 번 더 돌려 두 결과가 얼마나 벌어지는지 봅니다.',
        '도구가 실패했을 때 모델에게 무슨 말을 돌려주는지 읽어 봅니다. "결과 없음"뿐이면 모델은 짐작해서 또 부릅니다.',
        '시작하기 전에 호출 수, 시간, 돈의 한도를 적고, 무엇이 나오면 끝난 것인지도 적습니다.',
        '중간에 끝난 실행도 기록에 남깁니다. 든 돈은 합계에 넣고, 결과는 "모름"으로 둡니다.',
      ],
    },
  ],
  evidence: [
    { id: 'graded-runs', label: '채점까지 간 실행 104개', detail: '과제 26개를 네 방식으로 돌린 결과표입니다. 통과 여부, 줄어든 조각의 수, 토큰, 비용, 걸린 시간이 한 줄씩 있습니다. 모델을 부른 횟수와 줄이는 프로그램에 넘긴 조각의 수는 아래쪽의 과제별 표에 있습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L88-L197', href: `${REPORT}?plain=1#L88-L197` },
    { id: 'cut-off', label: '사고로 끊긴 실행', detail: '연결이 끊기거나 컴퓨터가 꺼지거나 서비스 오류로 채점 전에 끝난 실행과 그 비용입니다. 비용이 적혀 있지 않은 실행도 있습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L253-L272', href: `${REPORT}?plain=1#L253-L272` },
    { id: 'ten-runs', label: '표에 없는 과제 4개의 실행 10개', detail: '끝나지 않은 5개와, 같은 과제를 다른 방식으로 돌려 채점받은 5개의 호출 수와 토큰입니다. 물리 시뮬레이션은 tune-mjcf, 옛 암호 풀기는 feal-linear-cryptanalysis라고 적혀 있습니다. 채점받은 5개는 이 파일에 104개짜리 표의 일부인 것처럼 적혀 있지만, 그 표에는 없는 과제입니다.', source: 'outcome-cost-evidence.json@77ee999', href: `${LARGE}/blob/${LARGE_AT}/data/experiment/outcome-cost-evidence.json` },
    { id: 'small-headcount', label: '모델을 5번 부른 실행', detail: '직원 수 질문을 푼 기록 하나입니다. 못 찾은 검색, 찾은 검색, 거절된 식, 고친 식이 차례로 있고 그 네 번에 쓴 토큰이 적혀 있습니다. 답을 쓴 다섯 번째 호출은 따로 적혀 있지 않지만, 읽은 토큰의 합계 3,100에서 네 번을 빼면 539가 남습니다.', source: '20260524T094151Z_…_017_gpt-5.2_none_r2.json@3bca30b', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/runs/20260524T094151Z_exp003_benchmark03_gpt5_2_017_gpt-5.2_none_r2.json` },
    { id: 'small-questions', label: '작은 시험의 질문 20개', detail: '질문과 정답, 채점 기준, 필요한 도구가 적혀 있습니다.', source: 'dataset.json@3bca30b', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/dataset.json` },
    { id: 'small-program', label: '모델을 되풀이해 부르는 프로그램', detail: '답이 나올 때까지 모델을 부르고, 부를 때마다 그때까지의 글을 모두 다시 보내는 부분입니다.', source: 'run_benchmark.py@3bca30b · L1705-L1800', href: `${SMALL}/blob/${SMALL_AT}/scripts/run_benchmark.py#L1705-L1800` },
    { id: 'small-runs', label: '작은 시험의 실행 기록 360개', detail: '실행마다 파일 하나씩 있는 폴더입니다. 도구를 부른 호출마다 쓴 토큰과 실행 전체의 합계가 있습니다. 이름에 smoke가 든 6개는 본 시험 전에 프로그램을 점검한 것이라 세지 않았습니다.', source: 'runs@3bca30b', href: `${SMALL}/tree/${SMALL_AT}/benchmarks/03-tool-using-agent/runs` },
    { id: 'prices-may', label: '5월의 가격표', detail: '2026년 5월 19일에 확인한 GPT-4o와 GPT-5.2의 공개 정가입니다.', source: 'azure-openai-payg-2026-05.yaml@3bca30b', href: `${SMALL}/blob/${SMALL_AT}/pricing/azure-openai-payg-2026-05.yaml` },
    { id: 'small-marks', label: '작은 시험의 채점 기록 360개', detail: '실행마다 GPT-4o가 준 점수와 그 이유입니다.', source: 'judge_runs@3bca30b', href: `${SMALL}/tree/${SMALL_AT}/benchmarks/03-tool-using-agent/judge_runs` },
    { id: 'small-titles', label: '검색 도구가 아는 제목 9개', detail: '검색어가 이 가운데 하나와 똑같을 때만 답이 나옵니다. 직원 수의 제목은 "employees at Helio Robotics"입니다.', source: 'search_kb.json@3bca30b', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/search_kb.json` },
    { id: 'small-instructions', label: '모델에게 준 지시문', detail: '"no results"나 오류가 나오면 더 분명한 말로 한 번 더 해 보라고 적은 줄입니다(영어).', source: 'system.md@3bca30b · L16', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/prompts/system.md?plain=1#L16` },
    { id: 'small-greeting', label: '인사 질문의 채점', detail: '한 문장을 넘겨서 1점을 줬다고 적혀 있습니다. 도구는 부르지 않았다는 말도 있습니다.', source: 'judge_000_gpt-4o_null_r2.json@3bca30b', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/judge_runs/judge_000_gpt-4o_null_r2.json` },
    { id: 'small-report', label: '우리 보고서의 틀린 설명', detail: 'GPT-4o가 도구를 괜히 불러 점수를 잃었다고 적은 부분입니다. 실행 기록과 맞지 않습니다.', source: 'analysis.md@3bca30b · L243-L247', href: `${SMALL}/blob/${SMALL_AT}/benchmarks/03-tool-using-agent/analysis.md?plain=1#L243-L247` },
    { id: 'tasks', label: '컴퓨터 작업 26개', detail: '과제마다 무엇을 만들면 되는지, 네 방식이 각각 무엇인지 적은 목록입니다.', source: 'tasks.md@77ee999', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/01-preliminary-comparison/tasks.md` },
    { id: 'conditions', label: '실행 조건과 한계', detail: '모델과 설정이 적힌 부분입니다. reasoning_effort=none은 생각하는 기능을 껐다는 뜻입니다. 과제를 어떻게 골랐는지도 있습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L232-L241', href: `${REPORT}?plain=1#L232-L241` },
    { id: 'shortening', label: '세 프로그램이 글을 줄이는 방식', detail: '모델 없이 이 프로그램들만 시험한 기록입니다. 저마다 줄이기 전과 뒤의 글이 있습니다.', source: 'compressors.md@77ee999 · L31-L100', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/compressors.md?plain=1#L31-L100` },
    { id: 'pieces', label: '줄어든 조각의 크기', detail: '글이 줄어든 실행 23개에서 프로그램이 손댄 조각을 줄이기 전과 뒤의 토큰으로 적은 표입니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L199-L228', href: `${REPORT}?plain=1#L199-L228` },
    { id: 'held-back', label: '줄이는 프로그램에 넘기지 않은 글', detail: '코드, 짜인 자료, 지시문과 무엇인지 확실하지 않은 글은 지켰다고 적은 부분입니다.', source: 'results-briefing-ko.md@77ee999 · L134-L135', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/results-briefing-ko.md?plain=1#L134-L135` },
    { id: 'prices-september', label: '9월의 가격표', detail: '2026년 9월 15일에 확인한 GPT-5.4의 공개 정가입니다. 할인된 글은 정가의 10%입니다.', source: 'screening.template.toml@77ee999 · L76-L81', href: `${LARGE}/blob/${LARGE_AT}/ledgers/screening.template.toml#L76-L81` },
    { id: 'table-rule', label: '표에 넣은 과제', detail: '네 방식이 모두 끝난 과제만 남기고, 끝나지 않은 5개는 뺐다고 적은 부분입니다. 26개 가운데 20개는 먼저 따로 한 번씩 돌려 본 뒤에 골랐다는 것도 여기에 있습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L42-L60', href: `${REPORT}?plain=1#L42-L60` },
    { id: 'endless', label: '10시간을 넘긴 실행 5개', detail: '걸린 시간, 호출 수, 마지막으로 움직인 시각과 비용입니다. 모두 멈춘 뒤에도 채점을 받지 못했습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L274-L290', href: `${REPORT}?plain=1#L274-L290` },
    { id: 'cut-off-two', label: '체스와 해석기 과제에서 끊긴 실행', detail: '체스 과제는 여기에, 해석기 과제는 45줄 아래(L1221)에 끊긴 실행의 비용이 적혀 있습니다.', source: 'preliminary-comparison-20260916.md@77ee999 · L1176', href: `${REPORT}?plain=1#L1176` },
    { id: 'whole-history', label: '앞의 글을 줄이지 않는 설정', detail: '컴퓨터 작업에서 오간 글을 요약하지 않고 그대로 다시 보내게 한 부분입니다(enable_summarize=False).', source: 'screening_run.py@77ee999 · L89-L97', href: `${LARGE}/blob/${LARGE_AT}/src/screening_run.py#L89-L97` },
    { id: 'limits-off', label: '한도를 모두 끈 결정', detail: '9월 15일 밤에 무엇을 껐는지 적은 부분입니다. 껐던 한도 가운데 호출 60번이 있습니다.', source: 'decisions.md@77ee999 · L139-L149', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/decisions.md?plain=1#L139-L149` },
    { id: 'with-limits', label: '한도가 있던 날 정식으로 센 실행 24개', detail: '16개와 8개로 나눠 돌린 실행이 각각 어떻게 끝났는지, 그날의 다른 실행은 왜 세지 않았는지 적은 부분입니다.', source: 'decisions.md@77ee999 · L73-L137', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/decisions.md?plain=1#L73-L137` },
    { id: 'stop-rule', label: '새로 정한 규칙', detail: '호출 수, 시간, 돈의 한도와, 멈춘 실행을 어떻게 적는지 정한 문서입니다.', source: 'execution-safety-policy.md@77ee999 · L20-L82', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/execution-safety-policy.md?plain=1#L20-L82` },
    { id: 'small-no-person', label: '사람이 매긴 점수는 0개', detail: 'GPT-4o의 점수를 견줘 볼 사람의 점수가 하나도 없다고 적은 부분입니다(영어).', source: 'SUMMARY.md@3bca30b · L80-L93', href: `${SMALL}/blob/${SMALL_AT}/results/supplementary/03-tool-using-agent/SUMMARY.md?plain=1#L80-L93` },
    { id: 'repeated', label: '아무것도 줄이지 않고 20번씩', detail: '9월 14일에 과제 5개를 20번씩 되풀이한 결과입니다. 검사 프로그램이 맞는 답을 틀렸다고 한 2번과 통과하지 못한 까닭이 확인되지 않은 35번도 여기에 적혀 있습니다.', source: 'baseline.md@77ee999 · L20-L56', href: `${LARGE}/blob/${LARGE_AT}/docs/experiment/baseline.md?plain=1#L20-L56` },
  ],
})
