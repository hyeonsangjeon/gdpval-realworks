/** What every note prints around its own text. */
export const page = {
  language: '언어',
  toNotes: '글 목록으로 돌아가기',
  toDashboard: '대시보드로 돌아가기',
  lightMode: '라이트 모드',
  darkMode: '다크 모드',

  notFound: '글을 찾을 수 없습니다',
  brokenCitations: (reason: string) => `본문의 근거 표시가 서로 맞지 않아 글을 보여 드릴 수 없습니다: ${reason}`,

  ranIn: (period: string) => `${period}에 돌린 실험`,
  dates: (written: string, rewritten: string | undefined) => `${written} 작성${rewritten ? ` · ${rewritten} 고쳐 씀` : ''}`,
  readingTime: (minutes: number) => `읽는 데 ${minutes}분`,
  experimentCount: (count: number) => `실험 ${count}개`,
  /** Said beside the experiments of this site, whose records are in its own repository. */
  repositoryCount: (count: number) => `다른 공개 저장소 ${count}곳의 기록`,
  /** The page prints the columns after it, each with its day, and as a link where there is one. */
  origin: '이 글은 아이티데일리에 쓴 기고에서 출발했습니다. 본문은 새로 썼고, 숫자는 기록에서 다시 셌습니다.',
  quoted: (title: string) => `「${title}」`,
  /** Said of a column that is cited by its issue: '2027-01'. */
  issue: (month: string) => `컴퓨터월드 ${Number(month.slice(0, 4))}년 ${Number(month.slice(5))}월호`,

  beforeYouRead: '읽기 전에',
  inShort: '요약',
  experimentsHeading: '관련 실험',
  recordsHeading: '기록이 있는 곳',
  loading: '글을 불러오는 중입니다.',
  notLoaded: '글을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.',
  chartsNotLoaded: '차트를 불러오지 못해 글만 보여 드립니다. 페이지를 새로 고치면 다시 불러옵니다.',
  sources: '근거와 원문',
  readNext: '같이 읽을 글',
  read: '읽기',

  /** The label of the small number after a sentence. */
  citation: (number: number, source: string) => `근거 ${number}: ${source}`,
  /** Where a source is cited: '02 결과, 1번째 문단'. */
  paragraphOf: (section: string, number: number) => `${section}, ${number}번째 문단`,
  addedTo: (section: string) => `${section}, 덧붙인 글`,
  citedIn: '이 근거를 인용한 곳',
  backTo: (place: string, source: string) => `${place}${place.endsWith('글') ? '로' : '으로'} 돌아가기 (근거: ${source})`,

  whereNumbersComeFrom: '이 글의 숫자가 나온 곳',
  allReports: '실험 보고서 모음 (reports-index.json)',
  experimentPage: (experiment: string) => `${experiment} 실험 페이지`,
  openExperimentPage: (experiment: string) => `${experiment} 실험 페이지 보기`,
} as const

/** What the reports of the early runs do not carry, as two of the notes name it. */
export const recordNames = {
  execution_git_sha: '실행한 프로그램의 버전',
  input_dataset_revision: '과제 데이터의 버전',
  azure_model_revision: '모델의 세부 버전',
  runner_environment_identity: '실행 서버의 환경',
} as const

/** The missing records in one phrase, in the order the data lists them. */
export const missingRecords = (identities: readonly string[]) => identities
  .map((identity) => (recordNames as Record<string, string>)[identity] ?? identity)
  .join(', ')

/** The list at `/notes` and its timeline. */
export const list = {
  tagline: 'AI에게 실제 업무를 시켜 본 실험의 기록',
  project: 'OpenAI가 공개한 업무 과제로 실험하는 독립 프로젝트',
  heading: 'AI에게 실제 업무를 시켜 보고 알게 된 것들',
  intro: (counts: { notes: number; questions: number; events: number }) => [
    '사람이 하던 일을 AI가 얼마나 해내는지 알아보려고, 엑셀 정리와 보고서 쓰기, 음악과 영상 편집 같은 업무 과제 220개를 여러 모델에게 시켜 봤습니다. 과제는 OpenAI가 GDPval이라는 이름으로 공개한 것입니다. 모델이 파일을 만드는 코드를 써 주면, 우리가 그 코드를 돌려 결과 파일을 얻습니다.',
    `무엇이 됐고 무엇이 안 됐는지, 그래서 무엇을 고쳤는지를 근거와 함께 적었습니다. 글 ${counts.notes}편, 질문 ${counts.questions}개의 짧은 답, 날짜별 기록 ${counts.events}건이 있습니다.`,
  ],
  startHere: '처음이라면 이 글부터',

  views: '글을 찾는 방법',
  notesAndQuestions: '글과 질문',
  timeline: '날짜별 기록',

  noteCount: (count: number) => `글 ${count}편`,
  notesHeading: '한 가지씩 자세히 적은 글',
  topics: {
    work: { name: '일을 맡겨 보니', about: '지시문, 시간 한도, 소리, 코드를 돌리는 장소를 바꾸면 무엇이 달라지는지 봤습니다.' },
    trust: { name: '결과를 믿어도 될까', about: '성공이라는 기록과 자체 점검, AI가 매긴 점수가 실제로 무엇에 근거한 것인지 확인했습니다.' },
    cost: { name: '얼마가 들까', about: 'AI에게 일을 시키는 데 드는 돈이 무엇에 따라 달라지는지 봤습니다. 대부분 짧은 질문, 컴퓨터 작업, 보건의료 직종 국가시험 문항으로 따로 한 실험입니다. 금액은 사용량에 공개 정가를 곱한 것이고, 청구서에 나온 금액이 아닙니다.' },
  },
  keepInMind: '조심할 점',

  questionCount: (count: number) => `질문 ${count}개`,
  questionsHeading: '무엇이 궁금했고, 무엇을 알게 됐나',
  questionsIntro: '2026년 2월부터 7월까지 돌린 실험(exp003~exp027)을 질문별로 묶었습니다. 질문보다 먼저 나오는 차트에는 9월과 11월에 돌린 실험 두 개도 들어 있습니다.',
  /** What a reader needs before the first question, in the order the answers use it. */
  readingNotes: [
    {
      term: '실험 번호',
      meaning: 'exp003 같은 번호는 실험의 이름입니다. 모델과 지시문, 실행 방법을 정해 실험을 새로 만들 때마다 번호를 붙였습니다.',
    },
    {
      term: '성공',
      meaning: '코드가 오류 없이 끝나고, 파일이 꼭 필요한 과제라면 결과 파일도 나왔다는 뜻입니다. 5월부터는 모델이 스스로 매긴 점수도 10점 만점에 5점 이상이어야 합니다. 다만 9월부터 220개를 모두 돌린 실험에서는 모델에게 점수를 매기게 하지 않았습니다. 어느 쪽이든 결과물이 좋다는 뜻은 아닙니다.',
    },
    {
      term: '코드를 돌린 곳',
      meaning: '모델이 쓴 코드는 주로 GitHub에서 빌려 쓰는 우리 서버에서 돌렸습니다. Azure가 관리하는 환경과 직접 만든 작업 공간(샌드박스)에서도 돌려 봤습니다.',
    },
    {
      term: '작은 차이',
      meaning: '대부분 한 번씩만 돌린 실험입니다. GPT-5.2-chat을 같은 조건으로 네 번 돌렸을 때도 성공률이 94.5%에서 97.3%까지 달랐으니, 몇 %포인트 차이는 우연일 수 있습니다.',
    },
  ],
  /** An entry of an experiment list: 'exp003', or a range such as 'exp013~exp024'. */
  experiments: (idOrRange: string) => idOrRange,
  states: { finding: '결과 있음', open: '아직 모름', caution: '비교할 때 주의' },
  fullNote: '자세한 글',

  eventCount: (count: number) => `날짜별 기록 ${count}건`,
  timelineHeading: '언제 무엇을 했고, 무엇이 잘못됐나',
  timelineIntro: '2026년 2월부터 7월까지 실험을 돌리며 한 일을 날짜 순서로 적었습니다. exp003 같은 번호는 실험의 이름입니다. 제목 위의 표시는 실험을 돌렸는지, 문제를 찾았는지, 방법을 정했는지를 뜻합니다. 8월부터의 실험은 아직 이 기록에 없습니다. 그중 9월과 11월에 과제 220개를 모두 돌린 실험 두 개는 바로 아래 차트에 있습니다.',
  kinds: { experiment: '실험', incident: '문제', decision: '결정' },
} as const
