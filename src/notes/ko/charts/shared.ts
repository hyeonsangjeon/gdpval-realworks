/** What every chart of the notes says: its buttons, its states, and the names of causes, industries and jobs. */
export const chart = {
  asTable: '표로 보기',
  source: '자료',
  report: (experiment: string) => `${experiment} 보고서`,
  grade: (experiment: string) => `${experiment} 채점 결과`,
  secondGrade: (experiment: string) => `${experiment}을 다른 모델이 채점한 결과`,
  taskList: '과제 목록',
  settings: (experiment: string) => `${experiment} 설정 파일`,
  allSettings: '실험 설정 파일 모음',
  ourNotes: '이 글의 정리 파일',
  records: { 'september-errors': '9월 실험의 오류 기록', 'listening-test': '듣는 모델 시험 기록' },
  /** Said once to a screen reader when the drawing gets the focus. */
  keys: '그림. 화살표 키로 하나씩 볼 수 있습니다.',
  /** The head of a table's first column when its rows are tasks, and of a column that counts them. */
  task: '과제',
  tasks: '과제 수',
  experiment: '실험',
  sector: '산업',
  job: '직업',
  day_of: '날짜',
  model: '모델',
  sum: '합계',
  task_of: (job: string, industry: string) => `${job}의 과제 (${industry})`,
  count: (tasks: string) => `${tasks}개`,
  /** How a text of a chart writes a date the build gives it: '2026-05-17', '2026-05' and '--05'. */
  day: (month: number, day: number) => `${month}월 ${day}일`,
  month: (year: number, month: number) => `${year}년 ${month}월`,
  monthAlone: (month: number) => `${month}월`,

  /**
   * How a task ended. `failed` is what the runs from May 17 on wrote down.
   * Before that a low score stayed a success, so there it is `low`: no chart
   * may say that such a task failed a check. `stuck` is an error or a low score
   * together, `stopped` is an error alone.
   */
  states: { success: '성공', failed: '점검 탈락', low: '스스로 5점 미만', error: '오류', none: '점수 없음', stuck: '막힘', stopped: '멈춤' },
  /** The value in the middle when all are put in order. */
  middle: '가운데 값',
  average: '평균',

  /** Why a task stopped: the codes of scripts/note-charts/causes.mjs. `causesShort` is for a legend or a phone. */
  causes: {
    'wrong-guess': '모델이 파일 안을 잘못 짐작함',
    'code-cut': '코드가 중간에서 잘림',
    confidence: '답 끝에 적을 자신감 숫자가 코드에 섞임',
    libreoffice: '서버에 LibreOffice가 없음',
    moviepy: '설치한 MoviePy의 판이 맞지 않음',
    memory: '메모리가 모자람',
    'no-file': '코드나 파일이 나오지 않음',
    pages: '페이지 수 검사에 걸림',
    decoding: '글이 아닌 파일을 글로 읽음',
    refused: '요청이 한도에 걸려 거절됨',
    connection: '답이 끝나기 전에 연결이 끊김',
    filtered: '내용 필터에 걸림',
    'too-long': '답이 우리가 정한 길이를 넘음',
    other: '그 밖의 오류',
  },
  causesShort: {
    'wrong-guess': '파일을 잘못 짐작함',
    'code-cut': '코드가 잘림',
    confidence: '자신감 숫자가 섞임',
    libreoffice: 'LibreOffice가 없음',
    moviepy: 'MoviePy 판이 다름',
    memory: '메모리가 모자람',
    'no-file': '코드나 파일이 없음',
    pages: '페이지 수에 걸림',
    decoding: '글로 읽지 못함',
    refused: '요청이 거절됨',
    connection: '연결이 끊김',
    filtered: '필터에 걸림',
    'too-long': '답이 너무 김',
    other: '그 밖의 오류',
  },

  /** The nine industries. Every chart has them in the order of `INDUSTRIES` in scripts/note-charts/sources.mjs. */
  sectors: {
    information: '정보 산업',
    professional: '전문·기술 서비스업',
    finance: '금융·보험업',
    'real-estate': '부동산·임대업',
    wholesale: '도매업',
    retail: '소매업',
    manufacturing: '제조업',
    health: '의료·사회복지',
    government: '공공 행정',
  },
  sectorsShort: {
    information: '정보',
    professional: '전문·기술',
    finance: '금융·보험',
    'real-estate': '부동산',
    wholesale: '도매',
    retail: '소매',
    manufacturing: '제조',
    health: '의료·복지',
    government: '공공',
  },
  /** The 44 jobs, five tasks each. */
  jobs: {
    editors: '편집자',
    'news-analysts-reporters-and-journalists': '기자',
    'producers-and-directors': '프로듀서·감독',
    'film-and-video-editors': '영화·영상 편집자',
    'audio-and-video-technicians': '음향·영상 기사',

    lawyers: '변호사',
    'accountants-and-auditors': '회계사·감사인',
    'software-developers': '소프트웨어 개발자',
    'computer-and-information-systems-managers': '정보 시스템 관리자',
    'project-management-specialists': '프로젝트 관리자',

    'financial-managers': '재무 관리자',
    'financial-and-investment-analysts': '금융·투자 분석가',
    'personal-financial-advisors': '개인 재무 상담사',
    'securities-commodities-and-financial-services-sales-agents': '증권·금융 상품 영업 사원',
    'customer-service-representatives': '고객 상담원',

    'real-estate-brokers': '부동산 중개사',
    'real-estate-sales-agents': '부동산 영업 사원',
    'property-real-estate-and-community-association-managers': '건물·단지 관리자',
    concierges: '컨시어지',
    'counter-and-rental-clerks': '대여점 직원',

    'sales-managers': '영업 관리자',
    'first-line-supervisors-of-non-retail-sales-workers': '영업팀장',
    'sales-representatives-wholesale-and-manufacturing-except-technical-and-scientific-products': '일반 제품 영업 사원',
    'sales-representatives-wholesale-and-manufacturing-technical-and-scientific-products': '기술 제품 영업 사원',
    'order-clerks': '주문 접수 담당자',

    'general-and-operations-managers': '운영 총괄 관리자',
    'first-line-supervisors-of-retail-sales-workers': '매장 관리자',
    pharmacists: '약사',
    'private-detectives-and-investigators': '사설탐정·조사원',

    'mechanical-engineers': '기계 엔지니어',
    'industrial-engineers': '산업공학 엔지니어',
    'first-line-supervisors-of-production-and-operating-workers': '생산 현장 관리자',
    'buyers-and-purchasing-agents': '구매 담당자',
    'shipping-receiving-and-inventory-clerks': '입출고·재고 담당자',

    'registered-nurses': '간호사',
    'nurse-practitioners': '전문 간호사',
    'medical-and-health-services-managers': '의료 기관 관리자',
    'medical-secretaries-and-administrative-assistants': '의료 사무원',
    'first-line-supervisors-of-office-and-administrative-support-workers': '사무·행정 팀장',

    'administrative-services-managers': '행정 서비스 관리자',
    'compliance-officers': '준법 감시 담당자',
    'child-family-and-school-social-workers': '아동·가족·학교 사회복지사',
    'recreation-workers': '여가 활동 지도사',
    'first-line-supervisors-of-police-and-detectives': '경찰 팀장',
  },
  /** The same jobs where a row has little room: at most nine letters. */
  jobsShort: {
    editors: '편집자',
    'news-analysts-reporters-and-journalists': '기자',
    'producers-and-directors': '프로듀서·감독',
    'film-and-video-editors': '영상 편집자',
    'audio-and-video-technicians': '음향·영상 기사',

    lawyers: '변호사',
    'accountants-and-auditors': '회계사·감사인',
    'software-developers': '소프트웨어 개발자',
    'computer-and-information-systems-managers': '전산 관리자',
    'project-management-specialists': '프로젝트 관리자',

    'financial-managers': '재무 관리자',
    'financial-and-investment-analysts': '투자 분석가',
    'personal-financial-advisors': '재무 상담사',
    'securities-commodities-and-financial-services-sales-agents': '증권 영업 사원',
    'customer-service-representatives': '고객 상담원',

    'real-estate-brokers': '부동산 중개사',
    'real-estate-sales-agents': '부동산 영업 사원',
    'property-real-estate-and-community-association-managers': '건물 관리자',
    concierges: '컨시어지',
    'counter-and-rental-clerks': '대여점 직원',

    'sales-managers': '영업 관리자',
    'first-line-supervisors-of-non-retail-sales-workers': '영업팀장',
    'sales-representatives-wholesale-and-manufacturing-except-technical-and-scientific-products': '일반 제품 영업',
    'sales-representatives-wholesale-and-manufacturing-technical-and-scientific-products': '기술 제품 영업',
    'order-clerks': '주문 접수',

    'general-and-operations-managers': '운영 총괄',
    'first-line-supervisors-of-retail-sales-workers': '매장 관리자',
    pharmacists: '약사',
    'private-detectives-and-investigators': '사설탐정',

    'mechanical-engineers': '기계 엔지니어',
    'industrial-engineers': '산업 엔지니어',
    'first-line-supervisors-of-production-and-operating-workers': '생산 관리자',
    'buyers-and-purchasing-agents': '구매 담당자',
    'shipping-receiving-and-inventory-clerks': '재고 담당자',

    'registered-nurses': '간호사',
    'nurse-practitioners': '전문 간호사',
    'medical-and-health-services-managers': '병원 관리자',
    'medical-secretaries-and-administrative-assistants': '의료 사무원',
    'first-line-supervisors-of-office-and-administrative-support-workers': '사무·행정 팀장',

    'administrative-services-managers': '행정 관리자',
    'compliance-officers': '준법 감시',
    'child-family-and-school-social-workers': '사회복지사',
    'recreation-workers': '여가 지도사',
    'first-line-supervisors-of-police-and-detectives': '경찰 팀장',
  },
} as const
