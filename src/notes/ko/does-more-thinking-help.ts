import { koreanNote } from '../article'

/** The records this note counts, each at one commit. */
const WHEN = 'https://github.com/hyeonsangjeon/when-reasoning-pays-off'
const WHEN_AT = '3bca30bc69486e712c86714bb57c66434ee88341'
const TUNE = 'https://github.com/hyeonsangjeon/tune-shrink-serve'
const TUNE_AT = 'afe44ec63f2b1de0d8d93ecf2d2e6a5c97628f23'
const HERE = 'https://github.com/hyeonsangjeon/gdpval-realworks'
const HERE_AT = '9eeee47483a48dc054187f43ba8837211ca06793'

/** "Is it worth paying an AI to think longer?", in Korean. The card and the words of the charts have files of their own. */
export const article = koreanNote({
  dek: 'AI에게 짧은 수수께끼를 냈습니다. 생각하지 말고 바로 답하라고 했을 때도, 가장 오래 생각하게 했을 때도 답은 똑같이 맞았습니다. 하지만 오래 생각한 답은 네 배 넘게 비쌌습니다. 그만한 값을 할까요? 모델과 생각하는 정도를 바꿔 가며 물은 기록 2,100건을 다시 세어 보고, 돈을 더 내기 전에 확인할 것을 적었습니다.',
  background: {
    paragraphs: [
      'GDPval RealWorks는 실제 업무 과제를 AI에게 맡겨 보고 그 기록을 공개하는 프로젝트입니다. 이 글은 그와 나란히 해 본 작은 시험들을 다룹니다. 요즘 AI 모델에는 답하기 전에 얼마나 오래 생각해도 되는지 정하는 값이 있습니다. 추론 강도라고 하는데, 이 글에서는 그냥 설정이라고 부르겠습니다. 낮은 것부터 none, low, medium, high, xhigh, max이고, none은 따로 생각하지 말고 바로 답하라는 뜻입니다.',
      '토큰은 AI 서비스가 글의 양을 세고 요금을 매기는 단위입니다. 숨은 토큰은 모델이 답하기 전에 생각하느라 쓴 토큰입니다. 보여 주지는 않지만 요금에는 들어갑니다(공식 이름은 추론 토큰). 이 글의 금액은 모두 기록에 남은 사용량과 공개 정가로 계산한 것이고, 청구서에 나온 금액이 아닙니다.',
      '2026년 5월에 우리는 영어로 된 작은 질문을 직접 만들었습니다. 여러 단계로 푸는 질문, 답이 짧은 질문, 검색 같은 도구를 쓰는 질문이 20개씩입니다. GPT-5.2에게 none에서 xhigh까지 다섯 가지 설정으로 세 번씩 묻고, 이런 설정이 없는 예전 모델 GPT-4o에게도 물었습니다. 11월에는 짧은 질문을 새 모델 셋(GPT-5.6 Sol, GPT-6.2 Sol, GPT-6.2 Astra)과 GPT-4o에게 다시 물었습니다. 질문을 한 번 보낸 것을 요청이라고 하면, 요청은 모두 2,100건입니다.',
    ],
    terms: ['gdpval', 'experiment'],
  },
  origin: [
    { title: '추론 모델은 언제 제값을 할까', day: '2026-07-29', href: 'https://www.itdaily.kr/news/articleView.html?idxno=240660' },
    { title: '짧은 답에 추론은 얼마나 필요할까', day: '2026-11-27', href: 'https://www.itdaily.kr/news/articleView.html?idxno=243277' },
  ],
  thesis: 'GPT-5.2는 도구가 필요 없는 작은 질문 40개를 가장 낮은 설정에서 이미 다 맞혔습니다. 가장 높은 설정에서는 그중 여러 단계로 푸는 질문의 요금이 평균 3.5배가 됐습니다. 질문이 쉬웠기 때문에, 어떤 일에서 더 생각하는 것이 값을 하는지는 이 기록으로 알 수 없습니다.',
  thesisCitations: ['steps-runs', 'short-questions', 'our-check'],
  sections: [
    {
      label: '결과',
      heading: '가장 낮은 설정에서 이미 다 맞혔습니다',
      paragraphs: [
        '풍선이 매분 두 배로 커져서 10분 만에 가득 찼습니다. 반의반만큼 찼던 때는 몇 분이었을까요? 답은 8분입니다. GPT-5.2는 어느 설정에서나, 15번 모두 8이라고 답했습니다. 가장 낮은 none에서는 숨은 토큰 없이 평균 1.3초 만에 답했고, 가장 높은 xhigh에서는 숨은 토큰을 91개에서 212개까지 쓰느라 평균 4.6초가 걸렸습니다. 요청 1,000번의 값으로 바꾸면 0.57달러와 2.56달러입니다.',
        '이런 질문이 20개입니다. GPT-5.2는 none에서 60번을 모두 맞혔으니, 설정을 올려 더 맞힐 답이 처음부터 남아 있지 않았습니다. 놓친 요청은 low에서 나온 두 번뿐이고 생각과는 상관이 없어 보입니다. 하나는 토큰이 하나도 기록되지 않은 채 거절됐고, 하나는 짧은 코드의 결과로 "cbaa"라고 써야 할 답을 "cba\u00a0a"로 띄어 썼습니다.',
        'GPT-4o는 60번 가운데 15번 틀렸는데, 열어 보니 같은 질문 다섯 개를 세 번씩 틀린 것이었습니다. 세 번 물었다고 근거가 세 배가 되지는 않습니다. 게다가 그중 하나는 우리가 요일을 잘못 적은 질문입니다. 그 질문을 빼면 GPT-4o만 틀린 질문은 4개이고, 이만한 차이는 우연으로도 8번에 1번은 나옵니다. GPT-5.2의 만점도 마찬가지여서, 일곱 개에 하나꼴로 틀리는 모델이라도 20번에 1번쯤은 20개를 다 맞힙니다.',
      ],
      paragraphCitations: [
        ['steps-questions', 'steps-balloon', 'prices-may'],
        ['steps-runs', 'steps-refused', 'steps-space'],
        ['steps-runs'],
      ],
    },
    {
      label: '비용',
      heading: '비싼 요청 몇 개가 평균을 끌어올렸습니다',
      paragraphs: [
        '이 질문들에서 GPT-5.2의 값은 요청 1,000번에 평균 0.62달러(none)와 2.18달러(xhigh)로, 3.5배 차이입니다. 하지만 첫머리의 차트에서 보듯 요청마다 3.5배를 낸 것은 아닙니다. 값이 싼 순서로 세우면 한가운데 있는 요청은 1,000번에 0.61달러와 1.58달러로, 2.6배입니다. 대신 60번 가운데 10번은 none에서보다 5배 넘게 비쌌고, 가장 비싼 요청은 13배였습니다. 평균만 보고 잡은 예산은 이런 요청이 몰리면 모자랄 수 있습니다.',
        '가장 비싼 요청은 1년 뒤의 요일을 묻는 질문에서 나왔습니다. 우리는 이 질문에 "2026년 3월 15일 수요일"이라고 적었는데, 그날은 사실 일요일입니다. 1년이 지나면 요일이 하루 밀리니 정답표에는 목요일을 적었지만, 실제 달력으로는 월요일이 맞습니다. GPT-4o는 한 번 월요일이라고 답하고도 오답이 됐습니다. GPT-5.2는 15번 모두 목요일이라고 답했고, xhigh에서는 그 한 단어를 내기까지 숨은 토큰을 530개까지 썼습니다. 요일이 맞지 않아 오래 생각했을 수도 있지만, 무엇을 생각했는지는 기록에 없습니다. 이 질문을 빼면 평균은 3.2배, 가장 비싼 요청은 9배입니다.',
        '답을 기다린 시간도 평균 1.6초(none)와 3.3초(xhigh)로 두 배쯤 차이가 났습니다. 요금을 직접 계산할 때는 출력 토큰 수에 숨은 토큰이 이미 들어 있는지부터 확인해야 합니다. 우리가 쓴 서비스는 넣어서 알려 주는데, 우리는 처음에 한 번 더 더해서 xhigh의 값을 2.18달러가 아닌 3.71달러로 잘못 계산했습니다.',
      ],
      paragraphCitations: [
        ['steps-runs', 'prices-may'],
        ['steps-weekday', 'steps-longest'],
        ['steps-runs', 'charged-twice'],
      ],
    },
    {
      label: '설정',
      heading: '같은 설정이 질문과 모델마다 다르게 움직였습니다',
      paragraphs: [
        'GPT-5.2는 같은 xhigh에서 여러 단계로 푸는 질문에는 60번 중 59번 생각했지만, 42를 영어 단어로 쓰는 것 같은 짧은 질문에는 60번 중 1번만 생각했습니다. 높은 설정은 오래 생각하라는 지시보다 오래 생각해도 된다는 허락에 가까워 보입니다.',
        '11월에 짧은 질문을 받은 새 모델 셋도 high까지는 거의 생각하지 않았습니다. 그런데 max에서는 GPT-6.2 Sol과 GPT-6.2 Astra가 60번 모두 생각했고, "jane DOE"를 "Jane Doe"로 고쳐 쓰는 데 숨은 토큰을 317개까지 썼습니다. 이 두 모델은 none을 보내면 요청을 거절합니다. 대신 low에서는 60번 모두 숨은 토큰이 0개였으니, 이 질문들에서는 low가 none 구실을 한 셈입니다.',
        '짧은 질문의 요금은 설정보다 모델에 따라 더 크게 갈렸습니다. low를 max로 올리면 이 두 모델의 값은 두 배 남짓이 됩니다. 그런데 가장 낮은 설정에서 이미 GPT-6.2 Astra의 답은 GPT-6.2 Sol의 4배 값이었습니다. 둘 다 숨은 토큰을 쓰지 않았으니, 차이는 토큰 하나의 값에서 나왔습니다.',
      ],
      paragraphCitations: [
        ['steps-runs', 'short-may'],
        ['short-november', 'refused'],
        ['short-november', 'prices-november'],
      ],
    },
    {
      label: '채점',
      heading: '점수가 깎인 까닭은 대개 채점 쪽에 있었습니다',
      paragraphs: [
        '짧은 질문의 답은 GPT-4o가 자기 답까지 함께 채점했습니다. 이 글에서는 채점 AI라고 부르겠습니다. 질문마다 우리가 미리 적어 둔 기준을 보고 0점, 1점, 2점 가운데 하나를 매깁니다. 답 1,380개를 모델과 설정별로 평균하면 모두 1.90점에서 1.97점 사이여서, 어디서나 조금씩은 틀린 것처럼 보였습니다.',
        '그래서 점수가 깎인 답 87개를 모두 기준과 다시 맞춰 봤습니다. 작은 프로그램으로 견주고 AI 도우미가 하나씩 두 번 읽었으며, 사람이 읽지는 않았습니다. 81개는 기준에 맞았습니다. 날씨를 요약하는 질문은 하늘이 맑다는 것과 기온이 22도라는 것을 한 문장에 담으라고 합니다. "Today will be clear and dry, with a high of 22 C and light westerly winds."는 한 문장인데, 채점 AI는 두 문장이라면서 1점을 깎았습니다. 또 한 질문은 a는 17, b는 25라고 알려 주고 그 합을 묻는데, 기준은 42가 a와 b의 합이라고 말하되 표현은 자유롭다는 것입니다. "The sum is 42."라는 똑같은 문장이 33번은 2점을 받았고, 12번은 a와 b를 말하지 않았다고 1점을 받았습니다. 이렇게 깎인 답 26개를 우리는 맞은 것으로 셌습니다.',
        '정말로 기준에 못 미친 6개는 모두 GPT-4o의 답이었습니다. 설정이 있는 네 모델은 짧은 질문에서도 더 얻을 점수가 없었던 것입니다. 당시 우리 분석은 GPT-5.2의 덧셈 점수가 낮은 것을 두고 "1\u00a0+\u00a01"을 너무 깊이 생각한 탓이라고 했지만, 그 답들은 맞았고 숨은 토큰도 0개였습니다.',
        '채점 AI가 쓸모없다는 말은 아닙니다. 정답이 하나뿐인 앞의 질문에서는 판정이 360번 모두 정답표와 일치했습니다. 다만 깎인 답을 읽기 전에는 어느 쪽이 틀렸는지 알 수 없었습니다. AI가 매긴 점수가 얼마나 흔들리는지는 [[how-far-to-trust-an-ai-grade|AI의 채점을 다룬 글]]에 있습니다.',
      ],
      paragraphCitations: [
        ['short-questions', 'short-november', 'short-may'],
        ['short-questions', 'our-check', 'grade-weather', 'grade-sum'],
        ['short-questions', 'our-check', 'over-thinks'],
        ['steps-verdicts'],
      ],
    },
    {
      label: '다른 기록',
      heading: '도움이 된 듯 보인 기록 두 가지',
      paragraphs: [
        '첫째는 검색과 계산기 같은 도구를 쓸 수 있게 한 시험입니다. low는 60번 모두, none은 59번 통과했습니다. none이 한 번 놓친 질문을 low는 세 번 다 맞혔지만, 세 번 모두 숨은 토큰이 0개였으니 더 생각해서 맞힌 것은 아닙니다. 시험용 검색은 정해 둔 말을 그대로 적어야만 답을 주는데, 그렇게 적었느냐에서 갈렸습니다. 통과한 답 1,000개의 값도 none이 2.81달러, low가 2.84달러로 비슷합니다. 이 질문은 [[when-an-ai-never-finishes|끝내지 못한 일의 비용을 다룬 글]]에서 더 자세히 다룹니다.',
        '둘째는 이 사이트에 있는 실험입니다. 2026년 3월과 4월에 우리는 GPT-5.2-chat이라는 모델에게 업무 과제 220개를 시키면서 설정을 high, medium, low로 바꿨고(exp017~exp019), 네 번째에는 아예 적지 않았습니다(exp020). 과제 하나는 결과를 세기 전에 빼 두었습니다. 모델이 자기 결과물에 10점 만점에 5점 이상을 준 과제는 high 165개, medium 166개, low 161개, 적지 않은 실험 155개였습니다. 설정이 높을수록 결과가 좋을 것이라던 우리 예상과 거의 같은 순서입니다(예상은 처음에 쓰려던 GPT-5.4-Pro를 두고 적었습니다).',
        '그런데 7월에 보니 우리 프로그램이 실험 파일에 적은 설정을 모델에 넘기지 않고 있었습니다. 네 실험은 이름만 달랐을 뿐 모델이 받은 요청은 같았습니다. 게다가 exp020은 3월 31일과 4월 6일에 두 번 돌렸는데, 먼저 돌렸을 때는 164개였습니다. 우리가 바꾼 것이 없는데도 9개가 차이 난 것입니다.',
        '오류는 7월 14일에 고쳤지만, 설정만 다르고 나머지가 같은 두 실험은 그 뒤로도 하지 않았습니다. 그래서 실제 업무에서 더 생각하게 하는 것이 도움이 되는지는 우리 기록에 답이 없습니다.',
      ],
      paragraphCitations: [
        ['tools-none', 'tools-low', 'tools-dropped'],
        ['spring-plan', 'spring-report'],
        ['setting-lost', 'spring-first'],
        ['setting-fixed', 'experiments-now'],
      ],
    },
    {
      label: '그래서',
      heading: '생각을 더 시키기 전에 확인할 것',
      paragraphs: [
        '확인할 것 가운데 하나는 숨은 토큰 수입니다. 요금 말고 다른 것도 알려 주기 때문입니다. 11월에 우리는 한국 보건의료 직종 국가시험의 기출문제 3,009개를 여러 모델에게 기본 설정으로 한 번씩 풀게 했습니다. 그중 숨은 토큰이 기록된 모델은 넷인데, 넷 모두 틀린 답이 오래 생각한 답에 몰려 있었습니다. GPT-5.6 Sol이 답한 3,001개 가운데 숨은 토큰을 100개 이상 쓴 답은 269개이고, 틀린 답 68개 중 43개가 그 안에 있었습니다. 서비스의 내용 검사에 막힌 8문항은 뺐는데, [[is-your-own-gpu-cheaper|작은 모델을 직접 돌린 글]]에서는 이런 문항을 틀린 것으로 셉니다.',
        '오래 생각해서 틀렸다는 뜻은 아닙니다. 어려운 문항이라 오래 생각하고, 그래도 더 자주 틀린 것으로 보입니다. 숨은 토큰이 요금에서 차지한 몫은 GPT-6 Astra의 24%에서 GPT-6 Luna의 69%까지였는데, 그만한 값을 했는지는 가려낼 수 없었습니다. 예전 모델 GPT-5.4가 숨은 토큰 없이 풀다가 틀린 문항을 놓고 보면, GPT-5.6 Sol은 생각하고 답한 198개 가운데 157개를 맞혔고, 바로 답한 34개 가운데서도 23개를 맞혔습니다. 생각한 덕인지, 그저 새 모델이라서인지 이 기록으로는 알 수 없습니다.',
        '제목의 질문으로 돌아가면, 우리가 시험한 작은 질문에서는 돈값을 하지 못했습니다. 하지만 우리가 직접 쓴 쉬운 질문이고 널리 알려진 퍼즐도 섞여 있습니다. 가장 낮은 설정이 이미 거의 다 맞혔으니, 더 어려운 일에서 생각이 도움이 되는지는 보여 주지 못합니다. 제대로 알려면 가장 낮은 설정이 자주 틀리는 질문을 많이 놓고 같은 모델의 설정만 바꿔 봐야 합니다. 실제 업무 과제로 그렇게 해 본 기록은 아주 작은 시험뿐입니다. 7월 초에 설정을 제대로 넘겨 회계 과제 하나를 맡겨 보니, GPT-5.4는 low에서 2분 안에 답했고, high에서는 8분이 지나도 답을 내지 못했습니다. 그래서 어떤 설정이 좋다고는 말하지 못하고, 확인할 순서만 적습니다.',
      ],
      paragraphCitations: [
        ['exam-method', 'exam-source', 'exam-records'],
        ['exam-records'],
        ['steps-questions', 'short-questions', 'our-check', 'one-task-trial'],
      ],
      points: [
        '답을 아는 질문 20~50개를 모델이 받는 가장 낮은 설정으로 먼저 물어봅니다. 다 맞히면 그 질문들에서는 설정을 올려도 더 얻을 것이 없습니다.',
        '틀린 것이 있으면 설정을 올려 같은 질문을 모두 다시 묻고, 새로 맞힌 질문과 새로 틀린 질문을 함께 셉니다. 새로 틀린 것이 하나도 없어도 새로 맞힌 것이 6개는 돼야 우연이라고 보기 어렵습니다.',
        '점수가 깎인 답은 직접 읽어 봅니다. 채점 쪽이 틀렸을 수도 있습니다.',
        '요청마다 숨은 토큰 수를 남깁니다. 돈이 어디로 갔는지, 어떤 답을 다시 볼지 거기서 보입니다.',
        '모델을 바꾸면 설정마다 요청을 하나씩 먼저 보내 봅니다. 받지 않는 설정이 있습니다.',
      ],
      callout: '이 글의 출발점이 된 7월 기고에서 다섯 가지를 바로잡습니다. low에서 틀린 답은 코드의 순서를 잘못 읽은 탓이라고 썼지만, 띄어쓰기가 하나 들어갔을 뿐입니다. low에서 거절된 요청은 안전 필터에 걸렸다고 썼지만, 기록에는 이유가 없습니다. 보이는 답이 두 토큰쯤 길어졌다고 썼지만, 생각하고 답한 159번 모두 글자는 그대로이고 세어진 토큰만 두 개 많았습니다. 짧은 질문의 요청 360건을 다시 보냈다고 썼지만, 그러지 않았습니다. 지어낸 연습용 숫자로 쓴 분석을, 5월 20일에 받아 둔 답으로 7월 15일에 다시 쓴 것입니다. 도구를 쓰는 시험에서 low가 처음으로 제값을 했다고도 썼지만, 위에서 본 대로 기록이 뒷받침하지 않습니다.',
      calloutCitations: ['steps-space', 'steps-refused', 'steps-runs', 'practice', 'grade-sum', 'tools-low'],
    },
  ],
  evidence: [
    { id: 'steps-runs', label: '여러 단계로 푸는 질문의 요청 기록', detail: '요청 하나에 파일 하나씩, 보낸 질문과 받은 답, 토큰 수, 걸린 시간이 적혀 있습니다. 이름에 exp002가 들어간 360개가 이 글에서 센 것입니다. 이 번호는 그 저장소의 번호이고, 이 사이트의 exp002와는 다른 실험입니다.', source: 'when-reasoning-pays-off@3bca30b · runs', href: `${WHEN}/tree/${WHEN_AT}/benchmarks/02-multi-step-reasoning/runs` },
    { id: 'short-questions', label: '짧은 질문 20개와 채점 기준', detail: '질문마다 quality_rubric_notes에 답이 지켜야 할 기준이 적혀 있습니다.', source: 'dataset.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/01-short-factual/dataset.json` },
    { id: 'our-check', label: '답을 기준에 맞춰 본 프로그램', detail: '짧은 질문의 답 1,380개를 모두 견준 작은 프로그램입니다. 설정이 있는 네 모델의 답 1,260개는 모두 기준에 맞았습니다. RULES라는 부분에 질문마다 기준을 어떻게 옮겨 적었는지 나옵니다.', source: 'scripts/note-charts/extracts/does-more-thinking-help.mjs', href: `${HERE}/blob/main/scripts/note-charts/extracts/does-more-thinking-help.mjs` },
    { id: 'steps-questions', label: '여러 단계로 푸는 질문 20개와 정답표', detail: '질문과 정답, 채점 기준이 있는 파일입니다. 풍선 질문은 mr_11입니다.', source: 'dataset.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/dataset.json` },
    { id: 'steps-balloon', label: '풍선 질문의 요청 하나', detail: 'xhigh에서 "8"이라고 답한 기록입니다. 숨은 토큰(reasoning_tokens)이 212개로 적혀 있습니다.', source: '20260521T092303Z…_010_gpt-5.2_xhigh_r0.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/runs/20260521T092303Z_exp002_benchmark02_gpt5_2_010_gpt-5.2_xhigh_r0.json` },
    { id: 'prices-may', label: '2026년 5월 19일의 공개 정가', detail: '5월에 물은 두 모델의 토큰 백만 개당 가격입니다.', source: 'azure-openai-payg-2026-05.yaml@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/pricing/azure-openai-payg-2026-05.yaml` },
    { id: 'steps-refused', label: '거절된 요청', detail: '들어간 토큰과 나온 토큰이 모두 0이고, 답 자리에는 도와줄 수 없다는 영어 문장만 있습니다. 거절한 이유는 적혀 있지 않은데, 당시 우리 분석은 내용 검사에 걸린 것으로 봤습니다.', source: '20260521T092209Z…_004_gpt-5.2_low_r1.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/runs/20260521T092209Z_exp002_benchmark02_gpt5_2_004_gpt-5.2_low_r1.json` },
    { id: 'steps-space', label: '띄어쓰기 때문에 틀린 답', detail: '정답은 "cbaa"인데 "cba\u00a0a"로 적힌 기록입니다. 숨은 토큰은 0개입니다.', source: '20260521T092326Z…_014_gpt-5.2_low_r2.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/runs/20260521T092326Z_exp002_benchmark02_gpt5_2_014_gpt-5.2_low_r2.json` },
    { id: 'steps-weekday', label: '요일을 잘못 적은 질문', detail: '"Wednesday, March 15, 2026"이라고 적힌 질문과 정답 "Thursday"입니다. 2026년 3월 15일은 일요일입니다.', source: 'dataset.json@3bca30b · L73-L75', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/dataset.json#L73-L75` },
    { id: 'steps-longest', label: '가장 비싼 요청', detail: '요일 질문을 xhigh로 물은 기록입니다. 답은 "Thursday" 한 단어이고 숨은 토큰은 530개입니다.', source: '20260521T092237Z…_007_gpt-5.2_xhigh_r1.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/runs/20260521T092237Z_exp002_benchmark02_gpt5_2_007_gpt-5.2_xhigh_r1.json` },
    { id: 'charged-twice', label: '숨은 토큰을 두 번 셌던 계산', detail: '어떻게 발견했고 금액이 얼마나 달라졌는지 적은 부분입니다.', source: 'RUN_REPORT.md@3bca30b · L296-L362', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/02-multi-step-reasoning/RUN_REPORT.md?plain=1#L296-L362` },
    { id: 'short-may', label: '5월에 물은 짧은 질문의 분석', detail: '설정마다 평균 토큰 수와 요금, 점수가 있습니다. 숨은 토큰은 어느 설정에서나 0에 가깝습니다.', source: 'analysis.md@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/01-short-factual/analysis.md` },
    { id: 'short-november', label: '11월에 다시 물은 방법과 결과표', detail: '새 모델 셋과 GPT-4o에게 보낸 요청 1,020건을 설정별로 정리한 표입니다. 숨은 토큰을 쓴 요청 수와 1,000번의 값, 평균 점수가 있습니다. 그곳 파일 이름의 exp020은 그 저장소의 번호이고, 이 글에 나오는 exp020과는 다른 실험입니다.', source: '01-short-factual-2026-11/README.md@3bca30b · L27-L47', href: `${WHEN}/blob/${WHEN_AT}/reruns/01-short-factual-2026-11/README.md?plain=1#L27-L47` },
    { id: 'refused', label: 'none을 거절한 답', detail: 'GPT-6.2 Sol에게 none을 보냈을 때 돌아온 오류입니다. 지원하는 값의 목록도 적혀 있는데, 가장 낮은 것이 low입니다. GPT-6.2 Astra의 기록도 같은 폴더에 있습니다.', source: 'rejected_efforts_gpt-6.2-sol.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/reruns/01-short-factual-2026-11/rejected_efforts_gpt-6.2-sol.json` },
    { id: 'prices-november', label: '2026년 11월 22일의 공개 정가', detail: '새 모델 셋과 GPT-4o의 토큰 백만 개당 가격입니다.', source: 'prices-2026-11-22.yaml@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/reruns/01-short-factual-2026-11/prices-2026-11-22.yaml` },
    { id: 'grade-weather', label: '한 문장인데 두 문장이라고 깎인 답', detail: 'GPT-5.6 Sol의 날씨 요약을 채점한 기록입니다. 점수(score)와 채점 AI가 적은 이유(rationale)가 있습니다. 같은 폴더에 11월의 채점 기록이 모두 있습니다.', source: 'judge_018_gpt-5.6-sol_none_r2.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/reruns/01-short-factual-2026-11/judge_runs/judge_018_gpt-5.6-sol_none_r2.json` },
    { id: 'grade-sum', label: '맞았는데 0점을 받은 답', detail: '"The integer sum is 42."를 채점한 기록입니다. a와 b를 말하지 않았다는 이유로 0점을 줬는데, 기준은 42를 a와 b의 합으로 적되 표현은 자유롭다는 것이라 우리는 맞은 답으로 셌습니다. 채점한 날(7월 15일)도 여기에 있습니다.', source: 'judge_014_gpt-5.2_high_r2.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/01-short-factual/judge_runs_real/judge_014_gpt-5.2_high_r2.json` },
    { id: 'over-thinks', label: '너무 깊이 생각했다는 풀이', detail: '덧셈 질문의 점수가 none보다 high에서 낮은 까닭을 설명한 부분입니다. 이 덧셈 답들에는 숨은 토큰이 없습니다.', source: 'analysis.md@3bca30b · L180-L187', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/01-short-factual/analysis.md?plain=1#L180-L187` },
    { id: 'steps-verdicts', label: '여러 단계로 푸는 질문의 채점 기록', detail: '채점 AI의 판정 360개가 있는 폴더입니다. 정답표와 어긋난 판정은 없습니다.', source: 'when-reasoning-pays-off@3bca30b · judge_runs', href: `${WHEN}/tree/${WHEN_AT}/benchmarks/02-multi-step-reasoning/judge_runs` },
    { id: 'tools-none', label: 'none이 놓친 한 번', detail: '가상의 회사 직원 수를 찾아 계산하는 질문입니다. 두 번째 검색어(tool_calls)가 시험용 검색이 아는 말과 달라 답을 찾지 못했습니다.', source: '20260524T094148Z…_017_gpt-5.2_none_r0.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/03-tool-using-agent/runs/20260524T094148Z_exp003_benchmark03_gpt5_2_017_gpt-5.2_none_r0.json` },
    { id: 'tools-low', label: 'low가 맞힌 같은 질문', detail: '검색어가 시험용 검색이 아는 말과 똑같아 답을 찾았습니다. 숨은 토큰은 0개입니다.', source: '20260524T094619Z…_017_gpt-5.2_low_r0.json@3bca30b', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/03-tool-using-agent/runs/20260524T094619Z_exp003_benchmark03_gpt5_2_017_gpt-5.2_low_r0.json` },
    { id: 'tools-dropped', label: '분석에서 뺀 low의 요청 하나', detail: '당시 분석은 low의 요청 60개 가운데 하나를 튀는 값으로 보고 뺐습니다. 그래서 거기에는 통과한 답 하나의 값이 low가 none보다 조금 싸다고 나오는데, 다시 넣고 세면 반대입니다.', source: 'analysis.md@3bca30b · L306-L312', href: `${WHEN}/blob/${WHEN_AT}/benchmarks/03-tool-using-agent/analysis.md?plain=1#L306-L312` },
    { id: 'spring-plan', label: '실험 전에 적어 둔 예상', detail: '2026년 3월 24일에 쓴 계획입니다. high, medium, low, 적지 않음의 차례로 성공률이 높을 것이라고 적혀 있습니다. GPT-5.4-Pro를 두고 쓴 것입니다. 몇 시간 뒤 네 실험의 모델을 GPT-5.2-chat으로 바꿨지만, 계획에는 처음 모델이 그대로 적혀 있습니다.', source: 'EXP017-020_SPECIFICATION.md@9eeee47 · L55-L57', href: `${HERE}/blob/${HERE_AT}/docs/experiments/EXP017-020_SPECIFICATION.md?plain=1#L55-L57` },
    { id: 'spring-report', label: 'exp017 보고서', detail: '설정 파일에 high라고 적은 실험입니다. 아래쪽 표에 과제마다 모델이 스스로 매긴 점수가 있습니다. exp018, exp019, exp020의 보고서도 같은 자리에 있습니다.', source: 'exp017 report.md@9eeee47', href: `${HERE}/blob/${HERE_AT}/batch-runner/results/exp017_GPT52_reasoning_high/report/report.md` },
    { id: 'setting-lost', label: '설정이 빠져 있던 코드', detail: '모델에 보낼 값을 옮겨 적는 부분입니다. 서비스 이름과 모델 이름, temperature, seed만 있고 추론 강도가 없습니다.', source: 'step1_prepare_tasks.py@d0bab81 · L84-L89', href: `${HERE}/blob/d0bab81e2ae08907bd7b6760572d9402264e57e0/batch-runner/step1_prepare_tasks.py#L84-L89` },
    { id: 'spring-first', label: '먼저 돌린 exp020의 보고서', detail: '3월 31일의 보고서입니다. 4월 6일에 다시 돌린 결과가 같은 자리에 덮어써서, 지금은 이전 커밋에서만 볼 수 있습니다.', source: 'exp020 report.md@cbb9fd3', href: `${HERE}/blob/cbb9fd3d8d9e877eafb961da7b6a7c8f1c112be2/batch-runner/results/exp020_GPT52_reasoning_null/report/report.md` },
    { id: 'setting-fixed', label: '설정을 넘기도록 고친 커밋', detail: '7월 14일에 들어간 변경입니다. step1_prepare_tasks.py에 reasoning_effort를 넘기는 줄이 생겼습니다.', source: 'gdpval-realworks@4306fa5', href: `${HERE}/commit/4306fa55d5df32314c449e89243638c24e1d686a` },
    { id: 'experiments-now', label: '실험 설정 파일 모음', detail: '실험마다 어떤 모델을 어떤 설정으로 돌렸는지 적은 파일이 있는 폴더입니다. 7월 14일 뒤에 돌린 실험 가운데 추론 강도만 다른 짝은 없습니다.', source: 'gdpval-realworks@9eeee47 · experiments', href: `${HERE}/tree/${HERE_AT}/batch-runner/experiments` },
    { id: 'exam-method', label: '시험 문제를 풀게 한 방법', detail: '모델마다 한 번씩, 추론 강도를 보내지 않고 답은 2,048토큰까지로 정해 물었다는 조건이 적혀 있습니다.', source: '04_cost.md@afe44ec · L66-L71', href: `${TUNE}/blob/${TUNE_AT}/docs/talk/04_cost.md?plain=1#L66-L71` },
    { id: 'exam-source', label: '시험 문제의 출처', detail: '의사, 치과의사, 약사, 간호사 국가시험의 기출문제를 모은 KorMedMCQA입니다. 상업적으로 쓸 수 없는 조건으로 공개된 자료라, 이 글에는 문항 없이 개수만 적었습니다.', source: '00_setup.md@afe44ec · L25', href: `${TUNE}/blob/${TUNE_AT}/docs/talk/00_setup.md?plain=1#L25` },
    { id: 'exam-records', label: '모델별 시험 답안 기록', detail: '모델마다 파일 하나에 문항별로 맞았는지, 토큰을 얼마나 썼는지가 있습니다. eval_managed로 시작하는 파일입니다.', source: 'tune-shrink-serve@afe44ec · managed', href: `${TUNE}/tree/${TUNE_AT}/quantization/results/kormedmcqa_midm/managed` },
    { id: 'one-task-trial', label: '회계 과제 하나로 해 본 시험', detail: 'GPT-5.4에게 같은 요청을 low, medium, high로 보낸 7월 초의 기록입니다. low는 숨은 토큰 2,758개로 106초, medium은 22,790개로 347초가 걸렸고, high는 480초가 지나도 답이 없어 우리 프로그램이 기다리기를 그만뒀습니다. 오류를 고치기 전이지만, 숨은 토큰 수를 보면 이때는 설정이 모델에 전달됐습니다.', source: 'sandbox_post_hardening_docker_verification_pr57.md@9eeee47 · L114-L118', href: `${HERE}/blob/${HERE_AT}/tasks/0702_thursday/sandbox_post_hardening_docker_verification_pr57.md?plain=1#L114-L118` },
    { id: 'practice', label: '연습용 숫자가 실려 있던 분석', detail: '바뀌기 전의 분석입니다. 앞부분에 지어낸 데이터라는 설명이 있고, 이 표에는 xhigh의 숨은 토큰이 평균 310.5개로 적혀 있습니다. 실제로 잰 평균은 0.6개입니다.', source: 'analysis.md@ebd0bc8 · L63-L70', href: `${WHEN}/blob/ebd0bc82c0bf9ec31efbe547455c49d87737435b/benchmarks/01-short-factual/analysis.md?plain=1#L63-L70` },
  ],
})
