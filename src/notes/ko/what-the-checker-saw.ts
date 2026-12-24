import { koreanNote } from '../article'

/** The records at the commit src/data/repositories.ts names, and the parts of the grading program that ran in November, which have not changed since. */
const RECORDS = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/9eeee47483a48dc054187f43ba8837211ca06793'
/** What this note counts itself is newer than that commit. */
const OURS = 'https://github.com/hyeonsangjeon/gdpval-realworks/blob/main'
const RUBRIC = 'rubric_11e7900cdcac61bc4daf59e65feb238acda98fbf'
const grade = (run: string, settings: string, cfg: string, inference: string, source: string) => `${RECORDS}/data/grades/${run}__judge_gpt-5_6-sol__${settings}_v2_sol_max__cfg_${cfg}__${RUBRIC}__inference_${inference}__src_${source}__v2.2.json`
/** The files the AI handed in are public too, each run at one commit. */
const handedIn = (run: string, commit: string) => `https://huggingface.co/datasets/HyeonSang/${run}/blob/${commit}/deliverable_files`
const FILMS = handedIn('exp040_sol_last97', 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9')

export const article = koreanNote({
  dek: 'AI가 어느 가족의 요트 여행 일정표를 두 쪽짜리 PDF로 만들었습니다. 채점을 맡은 AI는 날마다 사진이 있다며 만점을 줬는데, 그림으로 본 것은 첫 쪽뿐이라 뒤의 나흘은 확인하지 못한 채였습니다. 2026년 11월 실험의 다른 파일도 그랬습니다. 그림으로 확인한 파일의 1,432쪽 가운데 실제로 본 것은 185쪽, 파일마다 첫 쪽뿐이었습니다.',
  background: {
    paragraphs: [
      'GDPval RealWorks는 OpenAI가 공개한 실제 업무 과제 220개를 AI에게 맡겨 보고, 그 과정과 결과 파일을 공개하는 프로젝트입니다. 이 글은 2026년 11월에 돌린 실험 exp042를 다룹니다. GPT-5.6 Sol이 과제마다 PDF나 엑셀, 발표 자료 같은 파일을 만들었고, 채점도 같은 모델이 했습니다.',
      '채점표에는 좋은 결과물이 갖춰야 할 것이 항목으로 나뉘어 있고, 항목마다 배점이 있습니다. 채점 프로그램이 파일을 골라 열고, 항목을 하나씩 채점 AI에게 묻습니다. 채점 AI는 글과 숫자만 읽습니다. 그래서 차트나 그림을 묻는 항목에는 그림 검사라는 단계가 먼저 있습니다. 같은 모델에게 파일의 첫 쪽을 그림으로 보여 주고, 본 것을 글로 적게 해서 채점 AI에게 넘기는 일입니다. 받은 점수를 채점한 항목의 배점 합으로 나눈 것이 100점 만점의 점수입니다. 우리가 만든 방식이고, 사람이 두 결과물을 나란히 놓고 고르는 OpenAI의 공식 평가와는 다릅니다.',
      '과제 220개 가운데 7개는 채점을 받지 못했고, 1개는 채점 AI에게 한 번도 묻지 않은 채 0점으로 적혀 있습니다. 또 1개는 아무것도 세기 전에 빼 두었습니다. 그래서 아래 숫자는 나머지 211개와, 거기서 판정이 나온 항목 9,944개를 센 것입니다.',
    ],
    terms: [],
  },
  origin: [{ title: 'AI가 만든 두 쪽짜리 일정표, 그대로 보내도 될까', day: '2027-01' }],
  thesis: '11월 실험에서 그림 검사는 파일 185개의 첫 쪽만 봤습니다. 차트나 그림을 거기서 찾지 못했는데도 점수를 받은 항목 71개가 모두 틀렸다면, 과제 211개의 평균은 0.6점쯤, 한 과제는 36.5점 낮아집니다. 그러니 만점이라는 숫자를 읽을 때는 무엇을 보고 준 점수인지도 함께 확인해야 합니다.',
  thesisCitations: ['counts', 'grade-files'],
  sections: [
    {
      label: '시작',
      heading: '날마다 사진이 있다는데, 나흘은 보지 못했습니다',
      paragraphs: [
        '맨 앞에서 말한 일정표는 어른 둘과 아이 둘이 요트로 7일 동안 바하마를 도는 계획입니다. 채점표에는 사진이 빠진 날이 없어야 한다는 1점짜리 항목이 있습니다. 첫 쪽만 받은 그림 검사는 \'일부만\'이라고 답하고, 넷째 날부터 일곱째 날까지는 이 쪽에 없어 확인할 수 없다고 적었습니다. 그런데도 이 항목은 만점을 받았습니다. 일정표를 만든 AI가 둘째 쪽 맨 아래에 그림 일곱 장을 어떻게 만들었는지 적어 두었고, 채점 AI가 그 문장을 근거로 삼았기 때문입니다.',
        '공개된 파일을 열어 보면 둘째 쪽에도 나흘의 그림이 하나씩 있으니, 이 점수는 맞아 보입니다. 다만 만점이라는 숫자만 봐서는 누가 무엇을 확인했는지 알 수 없습니다. 이 일정표의 채점표는 39개 항목인데, 그림 검사를 거친 것은 7개이고 모두 첫 쪽만 봤습니다. 전체 모양새를 묻는 5점짜리 항목도 첫 쪽 그림 한 장으로 만점을 받았습니다.',
        '채점표에는 사진에 관한 항목이 5개 있지만, 구해 온 사진인지 합성한 그림인지는 묻지 않습니다. 이 일정표의 그림은 AI가 공개된 예제 사진 한 장과 무늬 사진들을 합쳐 만든 것이고, 파일에도 그렇게 적혀 있습니다. 묻지 않은 것은 점수에도 나타나지 않습니다.',
      ],
      paragraphCitations: [['retry-grade', 'counts'], ['plan-file', 'retry-grade', 'counts'], ['retry-grade', 'plan-file']],
    },
    {
      label: '얼마나 봤나',
      heading: '그림 검사는 첫 쪽만 봤습니다',
      paragraphs: [
        '우리 채점 프로그램은 파일의 첫 쪽만 그림으로 바꿔 넘깁니다. 엑셀이면 인쇄했을 때의 첫 쪽, 파워포인트면 첫 장입니다. 그렇게 그림 검사를 거친 파일이 185개이고, 쪽수를 더하면 1,432쪽입니다. 그중 41개는 원래 한 쪽짜리라 끝까지 본 셈입니다. 쪽이 있는 다른 파일 80개는 첫 쪽조차 그림으로 보지 않았습니다.',
        '채점 AI는 나머지 쪽도 글로는 읽을 수 있고, 제목이나 금액처럼 글로 확인되는 항목이 훨씬 많습니다. 판정이 나온 항목 9,944개 가운데 그림 검사를 거친 것은 558개로 5.6%입니다. 하지만 차트가 제대로 그려졌는지, 글자가 겹치지 않는지는 글만 읽어서는 알 수 없습니다.',
        '어떤 항목을 그림 검사로 보낼지는 주로 항목에 적힌 영어 낱말로 정합니다. chart, image, logo 같은 낱말이 있으면 보내는데, 이 목록에 photo는 없습니다. 여행 일정표의 채점표는 날마다 사진이 있는지를 두 번 묻습니다. image라는 낱말이 들어간 1점짜리는 그림 검사를 거쳤고, photo라고만 적힌 2점짜리는 글만으로 만점을 받았습니다. 이런 낱말이 없어도 전체 모양새를 묻는 항목과, 영상처럼 글이 없는 파일의 항목은 보냅니다(558개 가운데 192개). 다만 채점할 파일이 워드뿐이면 전체 모양새도 그림 없이 채점했습니다(항목 29개).',
      ],
      paragraphCitations: [['page-rule', 'counts'], ['counts', 'grade-files'], ['word-list', 'retry-grade', 'grade-files']],
    },
    {
      label: '첫 쪽에 없으면',
      heading: '첫 쪽에 없으면 대개 \'아니오\'였고, 거의 확신했습니다',
      paragraphs: [
        '그림 검사가 할 수 있는 답은 예, 일부만, 아니오 셋뿐입니다. 물어본 것이 다른 쪽에 있을 때 고를 답은 없습니다. 두 쪽 이상인 문서 하나를 그림으로 보고 답한 항목은 315개인데, 133개가 \'아니오\'였습니다. 이 답은 사람이 아니라 AI 도우미가 두 번씩 읽고 나눴는데, 124개는 물어본 것이 첫 쪽에 없다는 말이었습니다. 한 쪽짜리 문서 하나를 본 항목 41개에서는 \'아니오\'가 한 번도 없었습니다. GPT-5.4가 같은 과제를 푼 실험 exp035를 9월에 채점했을 때도 비슷했습니다. 두 쪽 이상인 문서 하나를 본 항목 281개 가운데 169개가 \'아니오\'였고, 한 쪽짜리 하나를 본 항목에서는 없었습니다.',
        '\'아니오\'가 그대로 0점이 된 것은 26개입니다. 나머지 107개는 채점 AI가 대개 파일의 글에서 근거를 찾아 점수를 줬습니다. 예를 들어 근무 시간을 분석한 발표 자료에서 그림 검사는 표지를 보고 원그래프가 없다고 답했고, 채점 AI는 뒷장의 글에서 비율을 찾아 점수를 줬습니다. 하지만 그 원그래프가 제대로 그려졌는지는 채점하는 동안 아무도 보지 않았습니다.',
        '\'아니오\'에는 대개 99% 확신한다고 적혀 있었습니다. 우리 프로그램이 문서를 보여 줄 때 전체 몇 쪽 가운데 몇째 쪽인지 알려 주지 않은 탓일 수 있습니다(채점 AI에게는 알려 줍니다). 영상을 보여 줄 때는 지금 보는 것이 몇 순간뿐이라고 알려 줍니다. 영상 하나를 본 항목에서 \'아니오\'는 영상 3편에서 나온 21개뿐인데, 확신 정도의 가운데 값(크기순으로 놓았을 때 한가운데 있는 값)이 86%입니다. 하지만 문서와 영상은 묻는 내용도 달라서, 이 차이가 모두 알려 준 말 때문이라고 할 수는 없습니다.',
      ],
      paragraphCitations: [['check-prompt', 'counts', 'september-grade'], ['counts', 'middle-grade', 'grade-files'], ['check-prompt', 'grader-told', 'counts']],
    },
    {
      label: '영상',
      heading: '영상에서는 우리 프로그램이 엉뚱한 순간을 보여 줬습니다',
      paragraphs: [
        '영상에는 쪽이 없어서, 그림 검사는 정지 화면 12장을 봅니다. 프로그램이 영상의 길이를 12로 나눠 같은 간격으로 화면을 뽑고, 화면마다 시각을 적어 한 장으로 모아 넘깁니다. 그래서 영상의 마지막 토막은 어느 장에도 들어가지 않습니다. 75초짜리 작품 모음 영상에는 마지막 장면이 로고여야 한다는 2점짜리 항목이 있었습니다. 마지막 장에 적힌 시각이 68.81초여서 그 뒤를 확인하지 못했고, 이 항목은 0점이 됐습니다. (과제에 딸려 온 영상을 일하는 AI에게 보여 주는 단계는 [[from-audio-to-multimodal-sandbox|소리와 영상을 다룬 글]]에 있습니다.)',
        '이 글을 쓰다가 더 큰 문제를 찾았습니다. 정지 화면이 거기 적힌 시각의 화면이 아니었습니다. 영상 파일에는 온전한 그림이 드문드문 있고, 그 사이는 바뀐 부분만 들어 있습니다. 우리 프로그램은 찾는 시각의 화면이 아니라 그 바로 앞에 있는 온전한 그림을 꺼내고 있었습니다. AI가 만든 15초짜리 광고에서 그림 검사가 화면마다 읽은 글자를 AI의 편집 기록과 맞춰 보니, 12장 가운데 6장은 그 시각의 화면과 글자가 달랐습니다. 마지막 문구가 다 나오는지를 묻는 항목은 0점이었지만, 편집 기록에는 그 문구가 12.5초부터 끝까지 나온다고 적혀 있습니다. 기록이 맞다면 잘못 준 0점입니다.',
        '사람이 기계 안에서 사라지는 8.5초짜리 영상은 더 심했습니다. 제작 기록대로라면 이 파일에는 온전한 그림이 맨 처음 하나뿐이어서, 그림 검사는 첫 화면을 12번 받았습니다. 항목 49개가 모두 이 화면을 거쳤습니다. 합성한 부분이 카메라의 움직임을 따라가는지를 묻는 항목은 2점 만점을 받았고, 사라지는 순간에 번쩍이는 빛이 있는지를 묻는 항목은 0점을 받았습니다. 첫 화면만 보고는 둘 다 알 수 없는 일입니다.',
        '이 오류는 2026년 12월 24일에 찾았습니다. 아직 고치지 않았고, 공개된 점수도 그대로입니다. 찾았을 때까지 공개한 채점 파일 가운데 5개에서 항목 161개가 이런 정지 화면을 거쳤습니다. 이 글에 나온 68.81초 같은 시각도 화면에 적힌 이름표일 뿐, 그 그림이 정말 그 순간의 것이라는 뜻은 아닙니다.',
        '거의 보지 않고 채점한 영상도 있습니다. 30초짜리 광고에는 화면에 무엇이 나오는지를 묻는 항목이 19개 있었는데, 채점 AI는 그중 18개를 영상을 만든 AI가 함께 낸 장면 목록과 설명, 프로그램 코드만 읽고 정했습니다. 18개 가운데 13개가 만점입니다. 알아볼 수 있는 얼굴이 나오면 85점을 깎는다는 항목도, 그림을 그린 프로그램에 적힌 설명 한 줄을 근거로 깎지 않았습니다.',
      ],
      paragraphCitations: [['still-times', 'middle-grade'], ['still-code', 'sound-code', 'ad-notes', 'ad-script', 'last-grade'], ['shot-script', 'last-grade'], ['still-code', 'all-grades'], ['last-grade']],
    },
    {
      label: '점수',
      heading: '평균은 거의 그대로지만, 과제 하나는 크게 달라질 수 있습니다',
      paragraphs: [
        '보지 못한 것이 점수를 얼마나 흔들 수 있는지 계산해 봤습니다. \'아니오\'였다가 점수를 받은 107개 가운데 71개는 차트나 그림을 눈으로 봐야 하는 항목입니다. 나머지 36개는 표나 글로도 확인할 수 있습니다. 이 71개가 모두 0점이었다면 과제 211개의 평균은 0.6점 내려갑니다. 반대로 첫 쪽 그림만 근거로, 또는 PDF에 든 그림을 읽지 못해서 0점이 된 항목이 17개 있는데, 모두 만점이었다면 평균은 0.2점 올라갑니다. 실제로 그렇다는 뜻은 아닙니다. 영상의 항목과, [[how-far-to-trust-an-ai-grade|우리 프로그램이 채점 AI에게 넘기지 않은 파일]]의 항목은 빼고 센 것이라 점수는 더 움직일 수도 있습니다.',
        '과제 하나만 보면 이야기가 달라집니다. 99.7점을 받은 근무 시간 발표 자료에서는 그림 검사가 원그래프를 묻는 항목 19개에 \'아니오\'라고 답했고, 19개 모두 점수를 받았습니다. 누가 그 원그래프를 보고 모두 틀렸다고 했다면 이 과제의 점수는 63.2점입니다.',
        '보지 못한 그림 하나를 두고 판정이 갈리기도 했습니다. 주가지수들이 함께 움직이는 정도를 분석하는 과제에서 AI는 PDF 보고서와 엑셀 파일을 냈는데, 우리 프로그램은 PDF만 채점 AI에게 넘겼습니다. 핵심 표가 PDF에는 그림으로 들어 있어 채점 AI가 보지 못했습니다. 엑셀에는 같은 표가 색까지 입혀져 들어 있습니다. 채점 AI는 표에 색을 입혔는지를 묻는 항목에는 1점을 주고, 같은 표의 제목 칸과 빈칸을 묻는 항목 2개에는 0점을 줬습니다. 0점의 근거로는 PDF에 든 그림의 내용은 글에 없다는 우리 프로그램의 안내문이 그대로 적혀 있습니다. 이렇게 0점이 된 항목은 이 실험 전체에서 11개입니다.',
        '학회 출장 비용을 정리하는 과제는 요금 화면을 캡처해 넣으라고 했습니다. AI는 화면처럼 만든 그림을 넣고, 실제 웹 화면을 캡처한 것이 아니라고 파일에 적었습니다. 채점 AI는 이 한 문장을 항목 7개의 근거로 인용하면서 4개에는 점수의 일부를, 3개에는 0점을 줬습니다. 7개 중 2개는 호텔에서 공항으로 가는 차편의 요금 화면이 있는지를 출장 가는 두 사람에 대해 하나씩 물은 것인데, 하나는 2점 가운데 1점을, 하나는 0점을 받았습니다. 왜 갈렸는지는 기록에 없습니다.',
      ],
      paragraphCitations: [['counts'], ['middle-grade', 'counts'], ['first-grade', 'index-workbook', 'picture-notice', 'counts'], ['retry-grade']],
    },
    {
      label: '더 보여 주기',
      heading: '더 보여 주려면 무엇이 더 들까',
      paragraphs: [
        '채점은 지금도 만드는 일보다 오래 걸릴 때가 많습니다. 우리 프로그램은 항목을 한 번에 하나씩 묻기 때문에, 채점표가 길수록 채점도 길어집니다.',
        '같은 첫 쪽도 항목마다 다시 보여 주기 때문에, 그림 검사는 지금도 185쪽을 556번 봅니다. 모든 쪽을 보여 준다면 4,590번으로 8.3배가 됩니다. 파일마다 5쪽까지만 보여 주면 3.8배이고, 파일 185개 가운데 99개를 끝까지 보게 됩니다. 물어본 것이 첫 쪽에 없어 \'아니오\'였던 124개에만 맞는 쪽을 더 보여 준다면 적어도 124번을 더 봐야 하고, 여행 일정표의 사진처럼 \'일부만\'이라고 답한 항목까지 넣으면 더 늘어납니다. 모두 쪽수로 계산한 값이고, 이렇게 채점해 본 적은 없습니다. 맞는 쪽을 어떻게 찾을지도 아직 풀지 못했습니다.',
        '맞는 쪽과 맞는 순간을 보여 줬을 때 점수가 실제로 얼마나 바뀌는지는 모릅니다. 한 번 돌린 실험의 기록이고, 12월에 과제 20개를 [[how-far-to-trust-an-ai-grade|한 번 더 채점]]했을 때도 그림 검사는 첫 쪽만 봤습니다. 무엇을 보여 줬는지는 채점 파일에 항목마다 적혀 있지만, 이 사이트의 점수 화면에는 나오지 않습니다. AI가 확인했다는 파일을 받으면 세 가지부터 해 보면 됩니다.',
      ],
      paragraphCitations: [['times', 'grading-settings'], ['counts', 'recount'], ['second-grading', 'grade-files']],
      points: [
        '검사한 AI가 전체 몇 쪽 가운데 몇 쪽을 그림으로 봤는지 물어보기',
        '둘째 쪽부터 나오는 차트와 그림, 그리고 영상의 끝부분은 직접 열어 보기',
        '"전체 모양새 만점"은 기껏해야 표지를 보고 준 점수라고 생각하기',
      ],
      callout: '이런 검사를 만드는 분께는 우리가 놓친 세 가지를 적어 둡니다. 그림을 보여 줄 때는 "8쪽 가운데 1쪽"이라고 함께 알려 주고, \'이 그림에는 없음\'이라는 네 번째 답을 두어 따로 세는 편이 좋습니다. 영상에서 화면을 뽑는 부분은 온전한 그림이 드문드문 들어 있는 영상으로 시험해야 합니다. 우리 시험 영상은 색이 매초 통째로 바뀌어 온전한 그림도 매초 들어 있었고, 그래서 오류가 드러나지 않았습니다.',
      calloutCitations: ['check-prompt', 'still-test'],
    },
  ],
  evidence: [
    { id: 'counts', label: '이 글의 숫자를 모은 파일', detail: '파일마다의 쪽수, 그림 검사가 \'아니오\'라고 답한 항목 133개의 번호, 과제마다의 점수를 채점 파일에서, 걸린 시간을 과제별 표에서 뽑아 모았습니다. 맨 아래에는 AI 도우미가 답을 읽고 나눈 목록이 있습니다. 첫 쪽에 있었는데도 \'아니오\'였던 9개, 눈으로 봐야 하는 71개, 물어본 것이 첫 쪽에 없는데도 첫 쪽 그림만 근거로 0점이 된 6개입니다. 무엇을 눈으로 봐야 하는지는 판단이라, 몇 개는 달리 나눌 수도 있습니다. 133개 가운데 1개는 감점 항목이라 \'아니오\'가 좋은 답입니다.', source: 'what-the-checker-saw.yaml', href: `${OURS}/data/notes/charts/what-the-checker-saw.yaml` },
    { id: 'grade-files', label: 'exp042를 이루는 채점 파일 4개', detail: '처음 푼 과제를 채점한 파일 3개와, 첫 시도가 끊겨 다시 푼 10개를 채점한 파일 1개의 이름이 적혀 있습니다. 항목마다 그림 검사가 본 파일과 쪽수(visual_provenance), 그림 검사의 답과 채점 AI의 판정이 있는 것은 그 4개 파일입니다.', source: 'exp042_sol_full220.json@9eeee47', href: `${RECORDS}/data/grades/_composite/exp042_sol_full220.json` },
    { id: 'retry-grade', label: '여행 일정표와 학회 출장 비용의 채점 기록', detail: '다시 푼 과제 10개를 채점한 파일입니다. 일정표는 f5d428fd, 출장 비용은 f1be6436으로 찾으면 됩니다. 일정표의 사진 항목 2개는 63ba568c와 768250b0, 전체 모양새 항목은 3fed7820입니다. 공항으로 가는 차편을 묻는 항목 2개는 07d33c5c와 44f821bd입니다. 파일이 커서 GitHub 화면에 다 나오지 않으면 내려받아 찾아야 합니다.', source: 'data/grades/exp041…json@9eeee47 · L24480', href: `${grade('exp041_sol_retry10', 'exp041', '44d3801699c0582d', '08ac4b300b78c0c7f56a20a23d3e6746adacf377', 'e9595b1e599952d5')}#L24480` },
    { id: 'plan-file', label: 'AI가 만든 여행 일정표', detail: '채점한 그 PDF입니다. 둘째 쪽에 넷째 날부터 일곱째 날까지의 그림이 하나씩 있고, 맨 아래에 그림을 어떻게 만들었는지 적혀 있습니다.', source: 'Seven-Day_Bahamas_Yacht_Itinerary.pdf@08ac4b3 · sha256 f7794785…', href: `${handedIn('exp041_sol_retry10', '08ac4b300b78c0c7f56a20a23d3e6746adacf377')}/f5d428fd-b38e-41f0-8783-35423dab80f6/Seven-Day_Bahamas_Yacht_Itinerary.pdf` },
    { id: 'page-rule', label: '파일 종류마다 무엇을 그림으로 보여 줄지 정한 표', detail: 'PDF와 워드는 1쪽, 엑셀은 인쇄했을 때의 1쪽, 파워포인트는 1번 장, 영상은 정지 화면 12장이라고 적혀 있습니다. 그림 파일은 통째로 보여 줍니다.', source: 'tool_calling_judge.py@9eeee47 · L126-L151', href: `${RECORDS}/batch-runner/core/tool_calling_judge.py#L126-L151` },
    { id: 'word-list', label: '항목을 그림 검사로 보내는 낱말 목록', detail: '항목의 문장에 이 낱말이 하나라도 있으면 그림 검사를 거칩니다. chart, graph, image, diagram, color, logo 등이 있고, photo와 plot, figure는 없습니다. 낱말이 없어도 보내는 경우와 워드만 낸 경우의 규칙도 같은 파일에 있습니다(L151, L232, L375).', source: 'grader_routing.py@9eeee47 · L80-L85', href: `${RECORDS}/batch-runner/core/grader_routing.py#L80-L85` },
    { id: 'check-prompt', label: '그림 검사에게 주는 지시문', detail: '문서를 보여 줄 때는 "한 쪽 또는 한 시트"라고만 하고 몇째 쪽인지 말하지 않으며, pass, partial, fail 가운데 하나로 답하게 합니다. 영상에만 붙는 설명에는 지금 보는 것이 이 순간들뿐이고, 그 사이에 일어났을 수 있으면 확신을 낮추라고 적혀 있습니다.', source: 'vision.py@9eeee47 · L86-L119', href: `${RECORDS}/batch-runner/core/perception/vision.py#L86-L119` },
    { id: 'september-grade', label: 'exp035의 채점 기록', detail: 'GPT-5.4가 만든 파일을 9월에 GPT-5.6 Sol이 채점한 결과입니다. 여기서도 과제 1개는 빼고 셌습니다.', source: 'data/grades/exp035…json@9eeee47', href: `${RECORDS}/data/grades/exp035_codex_foundry_full220__judge_gpt-5_6-sol__exp035_codex_foundry_full220_v2_sol_max__cfg_89820de9d9c4e2e3__${RUBRIC}__inference_dc36d6837a8f0899f8bfa4d32aae9a9f6805f3b0__src_fd0db9d9d78d6d54__v2.2.json` },
    { id: 'middle-grade', label: '근무 시간 발표 자료와 75초짜리 영상의 채점 기록', detail: '과제 98개를 채점한 파일입니다. 발표 자료는 2ea2e5b5, 영상은 75401f7c로 찾으면 됩니다. 마지막 장면이 로고인지를 묻는 항목은 936ccf02입니다. 파일이 커서 내려받아 찾아야 합니다.', source: 'data/grades/exp039…json@9eeee47 · L206804', href: `${grade('exp039_sol_next98', 'exp039', 'b1d01ade7e210fe7', 'ea9ea042157011c6fd2a4adaf44ed0c5e69a4d06', 'f5fce752e314d028')}#L206804` },
    { id: 'grader-told', label: '채점 AI에게 넘기는 그림 검사의 결과', detail: '그림 검사의 답과 함께 coverage_metadata도 넘깁니다. 본 쪽의 수와 파일의 전체 쪽수가 들어 있습니다(L1735).', source: 'tool_calling_judge.py@9eeee47 · L238-L252', href: `${RECORDS}/batch-runner/core/tool_calling_judge.py#L238-L252` },
    { id: 'still-times', label: '정지 화면 12장의 시각을 정하는 부분', detail: '영상의 길이를 12로 나눈 시각마다 한 장입니다. 첫 순간은 들어가고 마지막 순간은 들어가지 않는다고 적혀 있습니다.', source: 'read_deliverable.py@9eeee47 · L2113-L2132', href: `${RECORDS}/batch-runner/core/tools/read_deliverable.py#L2113-L2132` },
    { id: 'still-code', label: '정지 화면을 꺼내는 부분', detail: '찾는 시각으로 건너뛴 뒤(seek) 처음 나오는 그림을 쓰고, 거기에 찾던 시각을 적습니다. 나온 그림이 어느 순간의 것인지는 확인하지 않습니다. 이 오류가 있는 곳입니다.', source: 'read_deliverable.py@9eeee47 · L2211-L2224', href: `${RECORDS}/batch-runner/core/tools/read_deliverable.py#L2211-L2224` },
    { id: 'sound-code', label: '소리를 다루는 부분에 적힌 주의', detail: '건너뛰면 찾는 시각이나 그보다 앞의 온전한 그림(keyframe)에 닿는다는 설명이 있습니다. 소리를 자를 때는 그래서 건너뛰지 않고 처음부터 풀어 갑니다. 영상을 다루는 부분은 이 점을 놓쳤습니다.', source: 'audio.py@9eeee47 · L613-L616', href: `${RECORDS}/batch-runner/core/perception/audio.py#L613-L616` },
    { id: 'ad-notes', label: 'AI가 광고와 함께 낸 편집 기록', detail: '글자가 언제 나타나고 사라지는지 1,000분의 1초까지 적혀 있습니다. 마지막 문구는 11.350초에 앞부분이, 12.500초부터 나머지가 나온다고 되어 있습니다.', source: 'Care_Not_Cutbacks_Media_and_Edit_Notes.txt@e8048ec · sha256 1acc7983…', href: `${FILMS}/c94452e4-39cd-4846-b73a-ab75933d1ad7/Care_Not_Cutbacks_Media_and_Edit_Notes.txt` },
    { id: 'ad-script', label: '광고 파일을 만든 프로그램', detail: '1초에 30장인 영상에서 온전한 그림을 60장마다 하나씩, 곧 2초마다 넣으라는 설정(-g)이 있고, 장면이 바뀔 때 따로 넣는 기능은 꺼져 있습니다(-sc_threshold 0).', source: 'build_spot.py@e8048ec · sha256 4a724424…', href: `${FILMS}/c94452e4-39cd-4846-b73a-ab75933d1ad7/scripts/build_spot.py` },
    { id: 'last-grade', label: '광고, 사라지는 영상, 30초짜리 영상의 채점 기록', detail: '과제 97개를 채점한 파일입니다. 15초짜리 광고는 c94452e4, 8.5초짜리 영상은 a941b6d8, 30초짜리 광고는 e222075d로 찾으면 됩니다. 그림 검사가 화면마다 어떤 글자를 읽었는지도 여기에 있습니다. 파일이 커서 내려받아 찾아야 합니다.', source: 'data/grades/exp040…json@9eeee47 · L153319', href: `${grade('exp040_sol_last97', 'exp040', '6d64eb6f39edb1cd', 'e8048ec75f0c582bce29c0f7263c76e6926bbbc9', 'ee5c88d4c83496a7')}#L153319` },
    { id: 'shot-script', label: '사라지는 영상을 만든 프로그램', detail: '영상은 204장이고, 온전한 그림도 204장마다 하나씩 넣으라고 되어 있습니다. 그러면 맨 처음 하나뿐입니다. 사람이 사라지는 것은 135번째 그림부터로 약 5.6초입니다. 완성된 영상 파일을 재서 확인한 것은 아닙니다.', source: 'build_teleport_vfx.py@e8048ec · sha256 694d21bc…', href: `${FILMS}/a941b6d8-4289-4500-b45a-f8e4fc94a724/build_teleport_vfx.py` },
    { id: 'all-grades', label: '공개한 채점 파일 모두', detail: '정지 화면을 거친 항목은 exp039에 26개, exp040에 73개, exp052에 26개, exp054에 26개, exp058에 10개로 161개입니다. 과제 1개는 빼고 셌습니다.', source: 'data/grades@9eeee47', href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/9eeee47483a48dc054187f43ba8837211ca06793/data/grades' },
    { id: 'first-grade', label: '주가지수 보고서의 채점 기록', detail: '과제 25개를 채점한 파일입니다. 보고서는 1d4672c8로 찾으면 됩니다. 색을 묻는 항목은 580fb9ce, 0점인 항목 2개는 5d9a8502와 eb0c47f5입니다. 파일이 커서 내려받아 찾아야 할 수 있습니다.', source: 'data/grades/exp037…json@9eeee47 · L24017', href: `${grade('exp037_sol_first25', 'exp037', '762dc4040b4b5ba8', 'a996421bd618fbc3ccb200b9486423c6be91de4f', '87edec6c804a433a')}#L24017` },
    { id: 'index-workbook', label: 'AI가 함께 낸 엑셀 파일', detail: '채점 AI가 받지 못한 파일입니다. Correlation Matrix 시트에 같은 표가 있고, 값에 따라 색이 달라지게 되어 있습니다.', source: 'NexVen_International_Correlation_Analysis.xlsx@a996421 · sha256 fbe54792…', href: `${handedIn('exp037_sol_first25', 'a996421bd618fbc3ccb200b9486423c6be91de4f')}/1d4672c8-b0a7-488f-905f-9ab4e25a19f7/NexVen_International_Correlation_Analysis.xlsx` },
    { id: 'picture-notice', label: 'PDF에 그림이 있을 때 채점 AI에게 붙이는 안내문', detail: '이 PDF에는 그림이 몇 개 더 있고 그 내용은 위의 글에 없으니, 찾지 못한 값은 없는 것이 아니라 그림 안에 있을 수 있다는 내용입니다.', source: 'read_deliverable.py@9eeee47 · L1716-L1733', href: `${RECORDS}/batch-runner/core/tools/read_deliverable.py#L1716-L1733` },
    { id: 'times', label: '과제마다 만드는 데와 채점하는 데 걸린 시간', detail: '다시 푼 결과를 넣은 exp042의 과제별 표입니다. solve_seconds가 만드는 시간, grading_seconds가 채점하는 시간입니다.', source: 'with_retry.json@9eeee47', href: `${RECORDS}/batch-runner/docs/run_records/sol220_readout_20261128/with_retry.json` },
    { id: 'grading-settings', label: '한 번에 하나씩 묻게 한 설정', detail: 'max_concurrent가 1이고, 요청 사이에 0.5초를 쉬게 되어 있습니다.', source: 'exp041_v2_sol_max.yaml@9eeee47 · L77-L78', href: `${RECORDS}/batch-runner/grading_configs/exp041_v2_sol_max.yaml#L77-L78` },
    { id: 'recount', label: '차트의 숫자를 세는 프로그램', detail: '채점 파일 4개와 과제별 시간표에서 다시 셉니다. 무엇을 어떻게 셌는지, 어떤 값을 읽고 나눴는지가 적혀 있습니다. exp035의 숫자와 정지 화면을 거친 161개는 여기서 세지 않습니다.', source: 'extracts/what-the-checker-saw.mjs', href: `${OURS}/scripts/note-charts/extracts/what-the-checker-saw.mjs` },
    { id: 'second-grading', label: '12월에 한 번 더 채점한 과제 20개', detail: '이름이 0da865d6, 70539747, f81b7bc2, fd9233db로 시작하는 폴더의 _repeats/run-002에 하나씩 있는 .json 파일 4개입니다. 같은 파일을 GPT-5.6 Sol이 다시 채점했고, 여기서도 문서를 본 33번이 모두 첫 쪽입니다.', source: 'data/grades/_diagnostic@9eeee47', href: 'https://github.com/hyeonsangjeon/gdpval-realworks/tree/9eeee47483a48dc054187f43ba8837211ca06793/data/grades/_diagnostic' },
    { id: 'still-test', label: '정지 화면을 확인하는 시험', detail: '화면 색이 매초 바뀌는 영상을 만들어, 뽑은 화면의 색이 적힌 시각과 맞는지 봅니다. 같은 방법으로 만들어 보니 온전한 그림이 매초 하나씩 들어 있었습니다. 온전한 그림이 드문 영상으로는 시험하지 않습니다.', source: 'test_the_grader_can_see_a_video…py@9eeee47 · L90-L108', href: `${RECORDS}/batch-runner/tests/test_the_grader_can_see_a_video_it_is_asked_to_judge.py#L90-L108` },
  ],
})
