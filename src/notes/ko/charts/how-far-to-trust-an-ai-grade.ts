import type files from '../../../generated/note-charts/how-far-to-trust-an-ai-grade.json'
import { koreanCharts } from '../../charts/words'

export const charts = koreanCharts<typeof files>()({
  'judge-expert-grades': {
    title: '전문가 답안 {answers}개 가운데 만점은 {full}개뿐이었습니다',
    description: '점 하나가 전문가의 답안 하나이고, 모두 {answers}개입니다. 가로는 채점 AI가 {day}에 그 답안에 준 점수입니다.',
    alt: '전문가 답안 {answers}개의 점수를 {step}점 단위로 쌓은 점 그림. {half}점보다 높은 답안과 낮은 답안이 절반씩이고, {high}개는 {highFrom}점 이상, {all}점과 {zero}점은 {full}개씩입니다.',
    caption: '{highFrom}점 이상은 {high}개입니다. {second}점인 답안은 감점 항목 {cuts}개가 {each}점씩 깎았는데, 채점표의 배점은 모두 {rubric}점입니다. 가장 낮은 {lowest}개 가운데 {unseen}개는, 파일이 열리지 않거나 우리 프로그램이 보여 주지 않아서 채점 AI가 볼 수 없는 것이 있었다고 기록에 남아 있습니다.',
    labels: { answers: '전문가 답안', axis: '점수({all}점 만점, {step}점 단위)', grade: '점수', count: '답안 수', cut: '열리지 않는 ZIP', deductions: '감점 {cuts}번', film: '영상', pictures: '그림 속 글자', drawings: '빼놓은 도면', full: '만점' },
    marks: { value: '{grade}점', name: '{task}', band: '{from}~{to}점' },
  },
  'judge-what-moves-a-grade': {
    title: '파일을 열자 답안 {files}개 중 {moved}개가 {limit}점 넘게 움직였습니다',
    description: '점 하나가 두 번 채점한 답안 하나이고, 가로는 {perfect}점 만점의 점수가 오르거나 내린 폭, 오른쪽 숫자는 그 줄의 가운데 값입니다. 두 채점 사이에 달라진 것에 따라 세 묶음으로 나눴습니다.',
    alt: '답안 {different}개의 두 채점을 견준 결과 {dots}개를 {rows}줄로 나눈 점 그림. 점수가 움직인 폭의 가운데 값은 같은 모델이 다시 채점하면 {small}점쯤이고, 파일의 앞부분 대신 파일 전체를 열게 하면 {large}점입니다.',
    caption: '같은 모델이 다시 채점했을 때 {limit}점 넘게 움직인 답안은 {again}개 가운데 하나도 없습니다. {moved}개가 움직인 줄은 {mini}가 파일마다 앞 {letters}자 대신 전체를 열게 된 경우인데, 지시문도 바뀌었습니다. 프로그램은 둘째와 셋째 줄에서 조금, 다섯째 줄에서 많이 달라졌습니다. 두 번 다 채점 AI가 판정한 항목만 비교했고, 프로그램이 AI에게 묻지 않고 판정한 항목과 감점 항목은 뺐습니다. 여섯째 줄은 항목별 기록이 없어 전체 점수를 비교했습니다.',
    labels: {
      sameModel: '같은 모델이 다시 채점', otherModel: '다른 모델이 채점', otherReading: '읽을 수 있는 내용이 바뀜',
      sameDay: '같은 날', fourDays: '{daysFrom}~{days}일 뒤', weeks: '{weeksFrom}~{weeksTo}주 뒤', miniLarger: '{mini} → {larger}', largerSol: '{larger} → {sol}', solAstra: '{sol} → {astra}',
      excerptFiles: '앞부분만 → 파일 전체', repaired: '읽는 도구를 고친 뒤', programChanged: '프로그램을 고친 뒤',
      slides: '발표 자료', sounds: '소리 파일을 묶은 ZIP', checklist: '사무실 점검표',
      still: '{little}점도 움직이지 않음', axis: '점수가 움직인 폭({perfect}점 만점, 눈금마다 두 배)', change: '두 채점 사이에 달라진 것', answers: '답안', over: '{limit}점 넘게', most: '가장 크게',
    },
    marks: { value: '{value}점', name: '{from} → {to}, {task}', still: '거의 그대로', experts: '전문가 답안 {count}개', ai: 'AI 답안 {count}개' },
  },
  'judge-page-questions': {
    title: '쪽수나 방향을 모른 채 내린 판정 {verdicts}번 중 {off}번이 어긋났습니다',
    description: '전문가 답안의 쪽수나 방향을 묻는 항목 {questions}개입니다. 앞의 네 칸은 우리 프로그램이 답을 알려 주지 않았을 때, 마지막 칸은 세어서 알려 준 뒤의 판정이고, 마지막 칸에 적힌 글자는 프로그램이 센 값입니다.',
    alt: '항목 {questions}개를 다섯 번씩 채점한 판정표. 알려 주기 전의 판정 {verdicts}번 가운데 {off}번이 마지막 판정과 다르고, 네 번 모두 같은 판정을 받은 항목 {steady}개 중 {wrong}개는 네 번 다 틀렸습니다.',
    caption: '마지막 칸과 다른 판정은 "일부 충족"까지 모두 어긋난 것으로 셌고, 판정이 나오지 않은 {open}번은 뺐습니다. 채점 AI가 스스로 적은 확신은 맞은 판정에서 평균 {sureRight}점, 어긋난 판정에서도 {sureOff}점이었습니다({all}점 만점). 쪽수는 워드 파일을 PDF로 바꿔서 센 것이라 워드와 다를 수 있고, 한 쪽만 달라도 {questions}개 가운데 {fragile}개는 정답이 바뀝니다. 답을 알려 주지 않았던 항목만 모았으니, 다른 항목도 절반이 틀린다는 뜻은 아닙니다.',
    labels: {
      met: '충족', partly: '일부 충족', notMet: '미충족', none: '판정 없음', partlyShort: '일부', notMetShort: '미달',
      before: '알려 주기 전, {before}번', beforeShort: '알려 주기 전', after: '알려 준 뒤', steady: '네 번 모두 같은 판정, 그중 {wrong}개는 네 번 다 틀림', changing: '판정이 달라진 항목', landscape: '가로', question: '항목', told: '프로그램이 센 값',
      sourcing: '조달 절차 문서, {two}~{three}쪽', proposal: '배터리 제휴 제안서, {two}~{three}쪽', mail: '부품 문제를 알리는 메일, {one}쪽 이내', form: '지원자 평가 양식, {one}~{two}쪽', negotiation: '부품 업체와의 협상 전략, {two}~{three}쪽', coding: '코딩 규칙 문서, {six}쪽 이내', stage: '무대 배치도, 가로 방향',
      scan: '논문 조사 요약, {one}쪽 이내', absence: '결근 보고 규정, {one}쪽 이내', briefing: '예산 브리핑 문서, {one}쪽', report: '대체 업체 보고서, {two}~{three}쪽', bank: '의심 거래 보고서, {four}쪽 이내',
    },
    marks: { value: '{state}', name: '{row} · {column}', time: '{count}번째 채점', pages: '{count}쪽' },
  },
  'judge-word-file-set-aside': {
    title: '워드 파일을 빼놓자 항목 {hinge}개가 한 번도 충족되지 않았습니다',
    description: '한 줄이 자리 점검표 과제의 답안을 한 번 채점한 기록이고, 칸 하나가 채점표의 항목 {items}개 가운데 하나입니다.',
    alt: '답안 {answers}개를 {gradings}번 채점한 판정표. 워드 파일을 읽은 {read}번에는 오른쪽 끝의 항목 {hinge}개가 모두 충족이고, 읽지 않은 {aside}번에는 하나도 충족이 아닙니다.',
    caption: '아래 다섯 줄에서는 우리 프로그램이 PDF만 답안으로 보고 워드 파일을 빼놓았습니다. 오른쪽 끝의 {hinge}개는 워드 파일을 읽은 {read}번에는 {couldRead}점을 모두 받았고, 나머지 {aside}번에는 {couldAside}점 가운데 {wonAside}점을 받았습니다. 전문가의 답안은 같은 파일로 위와 아래에 다 나오지만, AI의 답안은 위와 아래가 서로 달라서 점수로 AI끼리 견줄 수는 없습니다.',
    labels: {
      met: '충족', partly: '일부 충족', notMet: '미충족', checklist: '점검표와 전체에 관한 항목 {checklist}개', checklistShort: '점검표 {checklist}개', word: '워드 파일에 관한 항목 {word}개', wordShort: '워드 파일 {word}개',
      read: '두 파일을 모두 읽은 채점 {read}번', aside: 'PDF만 읽은 채점 {aside}번', expert: '전문가', grading: '채점', day: '채점한 날', files: '읽은 파일', bothFiles: 'PDF와 워드', onlyPdf: 'PDF만',
    },
    marks: { value: '{state}', name: '{column} · {row}', row: '{answer} {grade}점', item: '{points}점짜리 항목', aboutWord: '워드 파일에 관한 {points}점짜리 항목' },
  },
  'judge-points-never-graded': {
    title: '배점 절반만 채점한 답안도 {best}점일 수 있습니다',
    description: '{since}부터 채점한 답안 가운데 배점의 {share}% 이상에 판정이 없는데도 점수가 나온 {answers}개입니다. 막대 하나가 한 답안의 채점표 전체이고, 오른쪽 숫자가 공개된 점수입니다.',
    alt: '답안 {answers}개의 채점표를 얻은 배점, 잃은 배점, 판정이 없는 배점으로 나눈 막대. 봄 장터 답안 하나는 배점의 {bestOpen}%에 판정이 없는데 {best}점입니다.',
    caption: '봄 장터 답안 {marketAll}개 가운데 채점할 파일이 서너 개인 {marketCut}개는, 그림을 보는 횟수가 그때 우리 프로그램의 한도를 넘어서 항목 {marketItems}개 가운데 {marketOpen}개가 빠졌습니다. 파일이 한두 개인 {marketWhole}개는 모두 채점했습니다. 영상 답안 {films}개는 영상 채점에 다른 문제가 있어 넣지 않았습니다.',
    labels: { won: '얻은 배점', lost: '잃은 배점', open: '판정이 없는 배점', grade: '점수', answer: '답안', day: '채점한 날', least: '가장 낮을 때', expert: '전문가', market: '봄 장터 자리 배정', plan: '직원 성과 개선 계획', bass: '베이스 연주 고치기', saxophone: '색소폰 박자 맞추기' },
    marks: { value: '{end}점', name: '{task}, {answer}: {all}점 가운데 {graded}점만 채점', points: '배점 {all}점', row: '{task}, {answer}', grade: '{grade}점', share: '{part}(%)' },
  },
  'judge-owner-twenty': {
    title: '글자만 본 첫 채점 AI는 {files}개 중 {full}개에 만점을 줬습니다',
    description: '한 줄이 AI가 만든 답안 하나이고, 표시 세 개는 첫 채점 AI와 이 프로젝트의 운영자, 나중의 채점 AI가 "전체 서식과 스타일" 항목에 {most}점 만점으로 준 점수입니다.',
    alt: '답안 {files}개의 서식 점수를 세 개씩 놓은 그림. 평균은 {may}의 채점 AI {mayAverage}점, 운영자 {ownerAverage}점, {august}의 채점 AI {augustAverage}점이고, 만점은 {may}에 {full}개, 운영자에게는 하나도 없습니다.',
    caption: '{august}에는 워드만 낸 {wordOnly}개를 빼고 모두 그림 검사가 첫 쪽을 보고 알려 줬는데, 채점 AI는 운영자가 가장 좋은 축에 든다고 본 표에 {tableAugust}점을 줬습니다. {august} 점수는 {last}의 것이고, {before}에 먼저 채점했을 때는 평균 {beforeAverage}점이었습니다. {files}개는 무작위로 뽑지 않고, AI끼리 점수가 엇갈린 {apart}개에 파일 종류 {kinds}가지를 고루 더했습니다. 운영자는 한 사람이고 AI의 점수를 보면서 매겼으므로, 그 점수는 또 하나의 의견이지 정답이 아닙니다.',
    labels: {
      may: '채점 AI, {may}', owner: '운영자, {june}', august: '채점 AI, {august}', file: '답안', axis: '"전체 서식과 스타일" 점수({most}점 만점)', xlsx: '엑셀', pdf: 'PDF', docx: '워드', pptx: '파워포인트',
      auditSample: '감사 표본 표', tourProfit: '공연 손익표', prepaidCosts: '선급 비용표', monthEnd: '월말 결산표', lawQuiz: '법규 시험 문제', taxForm: '세금 신고서', deskChecklist: '자리 점검표', tourSound: '공연 음향 계획', stagePlot: '무대 배치도', needsForm: '스페인어 조사지', studentReport: '학생 보고서',
      sourcingSteps: '조달 절차 문서', batteryProposal: '배터리 제안서', evaluationPlan: '상담 평가 계획', improvementPlan: '성과 개선 계획', indicatorMail: '지표 분석 메일', parentCourse: '부모 교육 자료', salesSlide: '유통 전략 자료', stockOptions: '스톡옵션 세금', partnerPitch: '제휴 제안 발표',
    },
    marks: { value: '{from} → {to}', name: '{row}, 운영자 {third}' },
  },
  'judge-how-large-a-gap': {
    title: '과제가 적으면 큰 차이도 우연일 수 있습니다',
    description: '똑같이 좋은 두 버전도 평균 점수는 다르게 나올 수 있습니다. 그 차이는 {tries}번 가운데 {within}번은 선 아래에 들고, 선은 과제가 많을수록 내려갑니다.',
    alt: '과제 수가 늘수록 똑같이 좋은 두 버전의 평균 차이가 줄어드는 선 두 개. 과제 {start}개에서는 {tries}번 가운데 {within}번이 다시 채점하기만 하면 {gapAgain}점, 일을 다시 시키면 {gapDoing}점 안에 듭니다.',
    caption: '아래 선은 같은 모델이 두 번 채점한 답안 {again}개로, 위 선은 한 모델이 {november}과 {december}에 두 번 한 과제 {twice}개로 계산했습니다. 과제는 모두 앞선 모델이 {below}점에 못 미친 것이고, 그 밖의 {missing}개는 {december}에 낸 파일이 없어 뺐습니다. {jumpFrom}점에서 {jumpTo}점이 된 과제 하나는 위에서 바로잡은 과제이고, 그 차이는 우연만으로 생긴 것이 아닐 가능성이 매우 큽니다. 이 과제를 빼면 과제 {start}개의 {gapDoing}점은 {gapWithout}점이 되니, 위 선은 대략의 크기로만 보는 편이 좋습니다. 두 버전에 서로 다른 과제를 시키면 우연만으로도 훨씬 크게 벌어집니다.',
    labels: { tasks: '시험에 쓰는 과제 수', again: '다시 채점하기만 했을 때', doing: '일을 다시 시켰을 때', back: '{start}개로 돌아가기', gap: '두 평균의 차이(점)' },
    marks: { value: '과제 {x}개', both: '일을 다시 시켰을 때 {doing}점, 다시 채점하기만 했을 때 {again}점', says: '과제 {tasks}개라면 차이는 대개 다시 채점하기만 할 때 {again}점, 일을 다시 시킬 때 {doing}점 안에 듭니다.', stop: '{tasks}개', chosen: '고른 수, {tasks}개', points: '{value}점', alt: '과제 {tasks}개에서 똑같이 좋은 두 버전의 차이는 대개 다시 채점하기만 하면 {again}점, 일을 다시 시키면 {doing}점 안에 듭니다.' },
  },
})
