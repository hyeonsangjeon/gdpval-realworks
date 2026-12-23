import type files from '../../../generated/note-charts/when-more-prompt-is-less.json'
import { koreanCharts } from '../../charts/words'

/** The charts of the note on long instructions, in reading order. The English is in `../../en/charts`. */
export const charts = koreanCharts<typeof files>()({
  'prompt-instruction-text': {
    title: '긴 지시문 {long}단어에는 무엇이 적혀 있나',
    description: '작은 막대 하나가 영어 단어 하나이고, 세 지시문을 같은 비율로 줄여 나란히 놓았습니다. 색칠한 두 가지, 곧 LibreOffice를 쓰라는 말과 자신감 숫자를 적으라는 말 때문에 여러 과제가 멈췄는데, 그 이야기는 아래 "이유"에 있습니다.',
    alt: '단어마다 막대를 하나씩 그리고, 세 지시문을 작은 종이처럼 나란히 놓은 그림입니다. 짧은 지시문은 {short}단어, 긴 지시문은 {long}단어, 고친 긴 지시문은 {revised}단어입니다. 긴 지시문에서 LibreOffice를 쓰라는 두 문단은 합쳐서 {libreoffice}단어이고, 자신감 숫자를 적으라는 문단은 {confidence}단어로 거의 끝에 있습니다.',
    caption: '색칠한 문단을 합치면 {asked}단어로, 긴 지시문의 {share}%쯤입니다. 짧은 지시문의 {short}단어는 긴 지시문에도 그대로 들어 있습니다. 빈칸으로 나눠 센 수라서, 긴 지시문의 {long}단어에는 목록 앞의 줄표 같은 기호 {marks}개도 들어 있습니다. 우리 프로그램이 세 실험에 똑같이 붙인 기본 안내는 세지 않았습니다.',
    labels: {
      short: '짧은 지시문', long: '긴 지시문', revised: '고친 긴 지시문', shortWords: '{short}단어', longWords: '{long}단어', revisedWords: '{revised}단어',
      libreoffice: 'LibreOffice를 쓰라는 문단', confidence: '자신감 숫자를 적으라는 문단', inShort: '짧은 지시문에도 있던 말', others: '그 밖의 규칙과 점검', changed: '고친 두 번째 점검',
      libreofficeKey: 'LibreOffice를 쓰라는 문단 {libreoffice}단어', confidenceKey: '자신감 숫자를 적으라는 문단 {confidence}단어', inShortKey: '짧은 지시문에도 있던 말 {short}단어', othersKey: '그 밖의 규칙과 점검 {others}단어',
      part: '내용', rules: '글, 그림, 파일에 관한 규칙', checks: '점검하라는 말',
      pdf: 'PDF는 LibreOffice로 만들기', image: 'LibreOffice로 결과물을 이미지로 바꾸기', number: '자신감 숫자 적기', theRules: '글, 그림, 파일에 관한 규칙', theChecks: '다섯 단계 점검',
      files: '실제 파일을 만들 것', summary: '만든 것을 짧게 적을 것', references: '참고 파일부터 살필 것',
      characters: '특수 문자와 이모지를 피할 것', pictures: '그림과 도표는 크고 단순하게 그릴 것', makePdf: 'PDF는 LibreOffice로 만들 것', fonts: '어느 컴퓨터에나 있는 글꼴을 쓸 것', answer: '답은 짧게 쓰고 결과물은 파일로 낼 것', brief: '군더더기 없이 쓸 것', types: '흔히 쓰는 파일 형식으로 낼 것',
      videos: '영상은 장면을 뽑아서 확인할 것', before: '제출하기 전에 반드시 점검할 것', again: '잘못된 곳을 고치고 처음부터 다시 점검할 것', every: '모든 단계를 빠짐없이 할 것', writeNumber: '마지막 줄에 자신감 숫자를 적을 것',
      stepOne: '첫 번째 점검: LibreOffice로 결과물을 이미지로 바꾸기', stepTwo: '두 번째 점검: 이미지를 보고 확인하기', stepThree: '세 번째 점검: 잘림과 빈 페이지 검사하기', stepFour: '네 번째 점검: 요청과 맞춰 보기', stepFive: '다섯 번째 점검: 제출할 파일 열어 보기', stepTwoRevised: '두 번째 점검: 이미지를 프로그램으로 검사하기',
    },
    marks: { value: '{words}단어', name: '{page} · {paragraph}' },
  },
  'prompt-same-tasks-twice': {
    title: '지시문을 바꾸자 나아진 과제보다 나빠진 과제가 훨씬 많았습니다',
    description: '점 하나가 과제 하나입니다. 실행 두 번을 짝지어, 처음 한 번의 결과가 서로 달랐던 과제만 모았습니다.',
    alt: '처음 한 번의 결과가 달라진 과제를 나아진 쪽과 나빠진 쪽으로 나눠 점으로 찍었습니다. 같은 긴 지시문을 두 번 돌렸을 때는 {better}개가 나아지고 {worse}개가 나빠져 비슷합니다. 짧은 지시문을 긴 지시문으로 바꾸면 {firstBetter}개와 {firstWorse}개, 두 번째에는 {secondBetter}개와 {secondWorse}개이고, 고친 긴 지시문으로 바꾸면 {revisedBetter}개와 {revisedWorse}개입니다.',
    caption: '맨 윗줄은 똑같은 긴 지시문을 두 번 돌린 결과입니다. 이때도 과제 {changed}개는 결과가 달라졌지만, 나아진 과제({better}개)와 나빠진 과제({worse}개)가 비슷했습니다. 실패한 과제를 다시 돌리기 전의 결과끼리 비교했고, 짧은 지시문은 한 번만 돌렸습니다. 고친 긴 지시문을 쓸 때는 서버에 LibreOffice도 새로 설치했습니다.',
    labels: {
      better: '나아진 과제', worse: '나빠진 과제', betterNote: '실패 → 성공', worseNote: '성공 → 실패',
      same: '바꾸지 않음', changed: '바꿈', sameRuns: '긴 지시문 → 같은 긴 지시문', firstRuns: '짧은 지시문 → 긴 지시문 (먼저 돌린 것)', secondRuns: '짧은 지시문 → 긴 지시문 (두 번째)', revisedRuns: '짧은 지시문 → 고친 긴 지시문',
      runs: '실행 두 번', failedBoth: '두 번 다 처음에 실패', succeededBoth: '두 번 다 처음에 성공',
    },
    marks: { value: '{side} ({means})', name: '{task} · {note}', pair: '{name}: {runs}' },
  },
  'prompt-pdf-tasks': {
    title: 'PDF 과제는 없는 프로그램을 쓰라고 했을 때 많이 실패했습니다',
    description: '전문가가 PDF로 답한 과제와 나머지 과제가 처음 한 번에 실패한 비율이고, 점 옆의 숫자는 실패한 과제 수입니다. 맨 아래 두 줄은 LibreOffice를 쓰라고 했는지와 서버에 있었는지이고, 바탕을 칠한 두 번은 쓰라고 했지만 서버에 없던 때입니다.',
    alt: '네 번의 실행에서 처음 한 번에 실패한 비율을 선 두 개로 그렸습니다. 전문가가 PDF로 답한 과제 {pdf}개는 {pdfShort}개, {pdfFirst}개, {pdfSecond}개, {pdfRevised}개가 실패했습니다. 두 번 크게 오른 긴 지시문 때는 LibreOffice를 쓰라고 했지만 서버에 없었습니다. 그 밖의 과제 {rest}개는 {restShort}개, {restFirst}개, {restSecond}개, {restRevised}개로 훨씬 덜 움직였습니다.',
    caption: '긴 지시문을 쓰자 처음 한 번에 실패한 과제가 늘었는데, 두 번 다 늘어난 몫의 {about}%쯤이 이 {pdf}개에서 나왔고 대부분은 다시 돌려서 성공했습니다. 나머지 {rest}개 가운데 {unknown}개는 GDPval이 전문가의 답을 공개하지 않은 과제인데, 그중 {alsoPdf}개도 업무 지시에는 PDF로 내라고 적혀 있습니다. 마지막 실행에서는 LibreOffice를 설치하면서 지시문도 조금 고쳤고, 처음 한 번에 난 오류의 내용은 남아 있지 않습니다. 그래서 늘어난 실패가 모두 LibreOffice 때문이었다고 말할 수는 없습니다.',
    labels: {
      short: '짧은 지시문', first: '긴 지시문, 처음', second: '긴 지시문, 두 번째', revised: '고친 긴 지시문', pdf: '전문가가 PDF로 답한 과제 {pdf}개', rest: '그 밖의 과제 {rest}개', asked: 'LibreOffice를 쓰라고 함', installed: '서버에 LibreOffice가 있음',
      share: '처음 한 번에 실패한 비율', yes: '예 (아래 두 줄)', no: '아니요 (아래 두 줄)',
      runs: '지시문', known: '{rest}개 가운데 전문가의 답이 있는 {known}개', unknown: '{rest}개 가운데 전문가의 답이 없는 {unknown}개',
    },
    marks: { value: '{x}', name: '{all}', each: '{line} 중 {label}개 실패 ({y})', count: '{tasks}', cell: '{tasks}개 ({share}%)', tasks: '{tasks}개' },
  },
  'prompt-failed-tasks': {
    title: '지시문 때문에 멈춘 과제는 대부분 그때뿐이었습니다',
    description: '세로 한 줄이 과제 하나이고, 가로 네 줄이 네 번의 실행입니다. 한 번이라도 끝내 실패한 과제 {tasks}개만 모았습니다.',
    alt: '한 번이라도 끝내 실패한 과제 {tasks}개를 세로줄로, 네 번의 실행을 가로줄로 놓은 그림입니다. 두 번 이상 실패한 {often}개의 칸은 대부분 그 밖의 오류입니다. 한 번만 실패한 {once}개는 LibreOffice가 없거나 자신감 숫자가 코드에 섞여서 멈춘 경우가 많고, 실행마다 다른 과제입니다.',
    caption: '긴 지시문이 시킨 일을 하다 멈춘 과제는 {stopped}개이고, 그중 {onlyThen}개는 나머지 세 번에서 모두 성공했습니다. 두 번 이상 실패한 {often}개는 대부분 엑셀의 열 이름을 잘못 짐작하는 것 같은 다른 오류를 되풀이했습니다. 네 번 모두 실패한 {always}개 가운데 하나는 우리 프로그램이 모델의 답에서 코드를 꺼내다 중간에 자른 탓이었습니다. 실패한 과제는 긴 지시문을 먼저 돌렸을 때와 고친 긴 지시문에서는 한 번만, 나머지 실행에서는 두 번까지 다시 돌렸습니다.',
    labels: {
      short: '짧은 지시문', first: '긴 지시문, 처음', second: '긴 지시문, 두 번째', revised: '고친 긴 지시문', often: '두 번 이상 실패한 과제 {often}개', once: '한 번만 실패한 과제 {once}개', ended: '끝내 성공',
      libreoffice: 'LibreOffice가 없어서', confidence: '자신감 숫자가 코드에 섞여서', pages: '페이지 수 검사에 걸려서', what: '이유와 과제',
    },
    marks: { value: '{state}', name: '{column} · {row}', task: '{task} {id}' },
  },
  'prompt-confidence-number': {
    title: '같은 과제를 다시 시키자 자신감 숫자가 제각각이었습니다',
    description: '긴 지시문을 똑같이 두 번 돌렸을 때 두 번 다 성공하고 자신감 숫자({low}~{high})도 적힌 과제 {pairs}개입니다. 점 하나가 과제 하나이고, 가로는 먼저 돌렸을 때, 세로는 두 번째에 모델이 적은 숫자입니다.',
    alt: '과제 {pairs}개에 모델이 두 번 적은 자신감 숫자를 점으로 찍은 그림입니다. 점은 두 숫자가 같은 점선을 따라 모이지 않고 둥글게 퍼져 있습니다. 두 숫자는 평균 {apart}점 다르고, 과제를 아무렇게나 짝지으면 {random}점 다릅니다.',
    caption: '두 숫자가 비슷했다면 점이 점선을 따라 모였을 것입니다. 실제로는 평균 {apart}점이 달랐는데, 과제를 아무렇게나 짝지어도 {random}점입니다. 모델이 {full}점 만점으로 매긴 자체 점검 점수는 평균 {own}점 달랐고 아무렇게나 짝지으면 {ownRandom}점이라, 두 번이 꽤 비슷했습니다. {now} 현재 이 결과물을 따로 채점한 기록이 없어서, 자신감 숫자가 결과물에 대해 무엇이라도 말해 주는지는 모릅니다.',
    labels: { x: '먼저 돌렸을 때 적은 숫자', y: '두 번째에 적은 숫자', same: '두 숫자가 같은 자리', bars: '{step}점 간격으로 센 과제 수 (위는 먼저 돌렸을 때, 오른쪽은 두 번째)', table: '세로는 먼저 적은 숫자, 가로는 두 번째' },
    marks: { value: '{x} → {y}', name: '{task}' },
  },
  'prompt-length': {
    title: '비슷하게 길어도 {month}부터는 실패가 절반쯤이었습니다',
    description: '점 하나가 실행 한 번이고, 모두 {model}으로 우리 서버에서 과제 {all}개를 돌린 것입니다. 오른쪽으로 갈수록 지시문이 길고, 화살표는 {before}의 지시문에서 길이가 비슷한 그 뒤의 지시문으로 이어집니다.',
    alt: '실행 {runs}번의 지시문 길이와 처음 한 번에 실패한 과제 수를 점으로 찍은 그림입니다. {before}에 {long}단어를 쓴 두 번은 {longFirst}개와 {longSecond}개가 실패했고, {month}부터는 지시문이 짧든 길든 {least}개에서 {lateMost}개 사이입니다.',
    caption: '{long}단어를 쓴 두 번은 {longFirst}개와 {longSecond}개가 처음 한 번에 실패했지만, {month} 말과 {end} 초에 {later}단어를 쓴 다섯 번은 {laterLeast}개에서 {laterMost}개였습니다. 그사이 LibreOffice를 설치하고, 답을 더 길게 쓸 수 있게 하고, 자신감 숫자를 지우게 했습니다. 지시문의 내용과 다른 설정도 함께 바뀌었으니, 길이의 효과만 따로 잰 것은 아닙니다. 우리 프로그램이 모든 과제에 붙이는 기본 안내는 세지 않았는데, {moved}부터는 자신감 숫자를 적으라는 말 {movedWords}단어가 그 안내에 들어 있습니다. 비교를 위해 이 글에서 다루지 않은 실험 다섯 개({packages}, {first}부터 {last}까지)도 넣었고, {twice}와 {last}은 두 번씩 돌려서 점도 두 개씩입니다.',
    labels: {
      before: '{before} {firstDay}~{lastDay}일에 돌린 다섯 번', after: '{from}부터 돌린 아홉 번', x: '지시문의 길이 (영어 단어)', y: '처음 한 번에 실패한 과제 ({all}개 중)', late: '{first}~{lastShort}', exp003: '짧은 지시문 {short}', exp004: '긴 지시문 {twice}', exp005: '고친 긴 지시문 {edited}',
      words: '단어', failed: '처음에 실패', atEnd: '끝내 실패', reruns: '다시 돌린 횟수(최대)',
    },
    marks: { value: '처음에 {y}개 실패', name: '{task} · {day} · {x}단어 · 끝내 {atEnd}개 실패 · {reruns}번까지 다시 돌림' },
  },
})
