import type files from '../../../generated/note-charts/what-the-checker-saw.json'
import { koreanCharts } from '../../charts/words'

/**
 * The words of the charts in "만점을 준 AI는 파일을 얼마나 봤을까". One word for one
 * thing, as in the note itself: 채점 AI gives the points, 그림 검사 looks at a page
 * and answers yes, partly or no, and an item is 항목.
 */
export const charts = koreanCharts<typeof files>()({
  'seen-travel-plan-checks': {
    title: '항목 {items}개 중 {looked}개만 그림 검사를 거쳤고, 모두 첫 쪽입니다',
    description: '네모 하나가 가족 여행 일정표를 채점한 항목 하나입니다. 점수를 정할 때 채점 AI가 무엇을 받아 봤는지에 따라 나눴습니다.',
    alt: '여행 일정표의 채점 항목 {items}개를 네모로 나눈 그림. {words}개는 글만 읽고, {both}개는 글과 첫 쪽 그림을 함께 보고, {alone}개는 첫 쪽 그림만 보고 정했습니다. 점수를 잃은 항목은 {lost}개입니다.',
    caption: '글로 확인하면 되는 항목이 많으니, 글만 읽고 정한 {words}개가 잘못됐다는 뜻은 아닙니다.',
    labels: {
      words: '글만', wordsNote: '파일에서 뽑은 글과 숫자를 읽고 정함',
      both: '글과 그림', bothNote: '글도 읽고 첫 쪽 그림의 결과도 받음',
      picture: '그림만', pictureNote: '첫 쪽을 본 그림 검사의 답으로 정함',
      lost: '점수를 잃은 항목', kind: '채점 AI가 받아 본 것', count: '항목 수', got: '받은 점수', of: '배점',
      '4e690efb': 'PDF 파일 하나로 냄', '34cf503a': '정확히 두 쪽', b5f1984c: '일곱 날이 순서대로 있음', '852f0ed7': '날마다 갈 곳의 이름', '259f9b04': '가족이 원한 곳 두 군데 이상', c73bdaeb: '가족이 원한 곳 전부',
      '3dcd007b': '바하마 밖의 곳이 없음', a1d85862: '날마다 서너 문장으로 소개', '57d137d3': '날마다 가족이 좋아할 활동', '21d64913': '날마다 이름을 밝힌 식당', '768250b0': '날마다 사진 한 장 이상', '5aa093f7': '첫 쪽의 분명한 제목',
      d31c12d5: '날짜별 구분이 눈에 보임', a7c707e3: '활동 네 가지 이상', '8416e1f6': '고운 모래 해변 이야기', '25164a5a': '천연 수영장 이야기', '6e9d3aba': '바다 전망 이야기', '5a394815': '이동 시간이나 거리 두 번 이상', b697b52c: '아이들 안전 이야기 두 번 이상',
      '9a87aa56': '나소에 들름', '2adb5bcf': '하버 아일랜드에 들름', '76cf68bf': '엘루세라에 들름', '3d13fefa': '스태니얼 케이에 들름', '806e13e1': '하이본 케이에 들름', '0caf3ca0': '로즈 아일랜드에 들름',
      '1c1ecb46': '식당 추천이 구체적임', c9c769fb: '활동이나 식당이 빠진 날 없음', '470818f2': '날짜 적는 방식이 한결같음', '5193c3c9': '첫 쪽 머리말 한가운데에 제목', d093036e: '둘째 쪽 머리말 한가운데에 제목', '3b79f8f5': '첫 쪽 머리말에 부제', '27efd8af': '둘째 쪽 머리말에 부제',
      cdebeea0: '그림이 바하마에 어울림', '63ba568c': '날마다 사진 한 장 이상', c87f4e3d: '그림에 워터마크가 없음', fc679e70: '그림을 자유롭게 쓸 수 있는 출처', '01713585': '머리 그림 위에 제목', '5d624a82': '머리 그림이 바다 분위기', '3fed7820': '전체 모양새',
    },
    marks: { value: '{of}점 중 {got}점', name: '{what} · {cause}' },
  },
  'seen-pages-of-every-file': {
    title: '그림으로 본 것은 {pages}쪽 중 {files}쪽, 파일마다 첫 쪽입니다',
    description: '세로줄 하나가 그림 검사를 거친 파일 하나이고, 작은 칸 하나가 한 쪽입니다. 그림 검사는 맨 아래 칸인 첫 쪽만 봤고, 항목마다 그 쪽을 다시 받아서 본 횟수는 모두 {looks}번입니다.',
    alt: '파일 {files}개의 쪽수를 종류별로 짧은 것부터 늘어놓은 그림. 모두 {pages}쪽이고 가장 긴 파일은 {most}쪽인데, 그림 검사가 본 것은 파일마다 첫 쪽뿐입니다. 한 쪽짜리 파일은 {single}개입니다.',
    caption: '그림으로 보지 않은 쪽도 채점 AI가 글로는 읽을 수 있었습니다. 엑셀은 인쇄했을 때의 쪽수로 셌습니다. 손잡이를 옮겼을 때의 숫자는 쪽수로 계산한 것이고, 그렇게 채점해 본 적은 없습니다. 쪽이 있는 다른 파일 {unseen}개는 한 쪽도 그림으로 보지 않아 여기에 없습니다.',
    labels: {
      pdf: 'PDF', xlsx: '엑셀', docx: '워드', pptx: '파워포인트', files: '{files}개', pages: '{pages}쪽', seen: '그림으로 보여 줌', rest: '보여 주지 않음', axis: '쪽수',
      slide: '파일마다 몇 쪽까지 보여 준다면', back: '실제로 보여 준 한 쪽으로', kind: '종류', fileCount: '파일', pageCount: '쪽수', shown: '보여 준 쪽', whole: '끝까지 본 파일', longest: '가장 긴 파일',
    },
    marks: { value: '{pages}쪽 중 {shown}쪽', name: '{group} · {task}', tallest: '{pages}쪽', files: '{count}개', pages: '{count}쪽', says: '{shown}쪽까지 보여 주면 파일 {files}개 중 {whole}개를 끝까지 보고, 보는 횟수는 {looks}번이 됩니다.' },
  },
  'seen-first-look-and-mark': {
    title: '첫 쪽에서 \'아니오\'였던 {no}개 중 {some}개가 점수를 받았습니다',
    description: '문서 하나를 그림으로 보고 답한 항목 {items}개입니다. 가운데는 첫 쪽만 본 그림 검사의 답이고, 오른쪽은 문서의 글도 읽을 수 있는 채점 AI가 준 점수입니다.',
    alt: '그림 검사의 답이 점수로 이어지는 띠 그림. 한 쪽짜리 문서의 항목 {single}개에는 아니오가 없습니다. 더 긴 문서의 항목 {longer}개에서는 {no}개가 아니오였고, 그중 {full}개가 만점, {part}개가 일부 점수, {none}개가 {zero}점을 받았습니다.',
    caption: '\'아니오\'인데도 점수를 받은 것은 대개 글에 그렇게 적혀 있었다는 뜻이지, 차트나 그림을 누가 봤다는 뜻은 아닙니다. 여러 파일을 함께 본 항목은 뺐습니다. 거기서는 물어본 것이 다른 파일에 있으면 한 쪽짜리에도 \'아니오\'라고 했습니다. 영상과 그림 파일도 뺐는데, 통째로 본 그림 파일 {pictures}개에서는 {pictureLooks}번 가운데 {pictureNo}번 \'아니오\'였습니다.',
    labels: { single: '한 쪽짜리 문서', longer: '더 긴 문서', answer: '그림 검사의 답', points: '항목이 받은 점수', yes: '예', partly: '일부만', no: '아니오', full: '만점', part: '일부 점수', none: '{zero}점', document: '문서', count: '항목 수' },
    marks: { value: '항목 {count}개', name: '{through}' },
  },
  'seen-how-sure-it-was': {
    title: '첫 쪽만 봤다는 말을 듣지 못한 채 {fileMiddle}% 확신했습니다',
    description: '점 하나가 파일 하나를 본 항목의 \'아니오\' 하나이고, 자리는 그림 검사가 스스로 적은 확신 정도입니다. 눈금 위는 쪽이 더 있는 문서, 아래는 영상입니다.',
    alt: '그림 검사가 파일 하나를 보고 아니오라고 답하며 적은 확신 정도를 점으로 찍은 그림. 더 긴 문서의 답 {files}개 가운데 {surest}개가 {fileMiddle}%에 몰려 있고, 영상의 답 {films}개는 넓게 흩어져 가운데 값이 {filmMiddle}%입니다.',
    caption: '우리 프로그램은 영상을 보여 줄 때만 지금 보는 것이 일부라고 알리고, 확실하지 않으면 확신을 낮추라고 합니다. 문서와 영상은 묻는 내용도 달라서, 알려 준 것만이 이유라고 말할 수는 없습니다. 확신 정도는 모델이 적어 낸 숫자이고, 맞을 확률이 아닙니다.',
    labels: { files: '더 긴 문서', films: '영상', axis: '스스로 적은 확신 정도(%)', sure: '확신 정도(%)' },
    marks: { value: '{sure}% 확신', name: '{series} · {task}' },
  },
  'seen-stills-of-a-film': {
    title: '광고 화면 {stills}장 중 {wrong}장은 적힌 시각과 글자가 맞지 않습니다',
    description: '띠는 AI가 만든 영상이고, 그 안의 숫자는 화면에 차례로 나오는 문구에 우리가 붙인 번호입니다. 아래 네모는 그림 검사가 받은 정지 화면이고, 선은 저마다 실제로 어느 순간의 화면인지 잇습니다.',
    alt: '영상 두 편의 띠와 거기서 뽑은 정지 화면 {stills}장씩을 선으로 이은 그림. {seconds}초짜리 광고에서는 {wrong}장이 적힌 시각에 화면에 있던 글자와 다른 글자를 보여 줍니다. {shotSeconds}초짜리 영상에서는 {stills}장이 모두 맨 처음 화면입니다.',
    caption: '온전한 그림은 광고 파일에 {every}초마다 하나씩, 아래 영상에는 맨 처음 하나만 들어 있습니다. 이 순간들과 글자가 바뀌는 때는 AI가 남긴 제작 기록에서 읽었고, 완성된 영상을 한 장씩 재 보지는 않았습니다. 숫자 {whole}은 두 번에 나눠 나타나는 마지막 문구가 다 나온 화면이고, 줄표는 글자가 없는 화면입니다. 다른 영상 {others}개는 온전한 그림이 얼마 만에 들어 있는지 몰라서 그리지 않았습니다.',
    labels: {
      ad: '{seconds}초짜리 광고', adEnd: '{last}초보다 뒤는 어느 장에도 없음', shot: '사람이 사라지는 {shotSeconds}초짜리 영상', shotEnd: '{vanishes}초에 사라짐', before: '사람이 있음', after: '사라진 뒤', none: '–',
      fits: '적힌 시각의 화면과 글자가 같음', misses: '적힌 시각의 화면과 다름', full: '파일에 온전한 그림이 있는 순간',
      film: '영상', printed: '적힌 시각', shown: '실제 시각', still: '정지 화면의 글자', screen: '그 시각 화면의 글자', adName: '광고', shotName: '사라지는 영상', nothing: '없음', first: '첫 화면',
    },
    marks: { second: '{at}초', value: '실제로는 {shown}초의 화면', fits: '{printed}초라고 적힘. 글자는 {still}번, 그 시각의 화면과 같음', misses: '{printed}초라고 적힘. 글자는 {still}번인데 그 시각의 화면은 {screen}번', blank: '{printed}초라고 적힘. 글자가 없고 그 시각의 화면도 같음', late: '{printed}초라고 적힘. 글자가 없는데 그 시각의 화면은 {screen}번', early: '{printed}초라고 적힘. 글자는 {still}번인데 그 시각의 화면에는 글자가 없음', shot: '{printed}초라고 적힘. 어느 장이나 맨 처음 화면' },
  },
  'seen-how-far-a-mark-could-move': {
    title: '평균은 {down}점, 한 과제는 {most}점 낮아질 수 있습니다',
    description: '채운 점은 과제가 받은 점수이고, 고리는 여기에 센 항목의 점수를 뒤집어(받은 점수는 {zero}점으로, {zero}점은 만점으로) 다시 계산한 점수입니다. 과제 {drawn}개를 그렸고, {twice}개는 양쪽에 다 있습니다.',
    alt: '과제 {drawn}개의 점수와, 여기에 센 항목의 점수를 모두 뒤집었을 때의 점수를 이은 그림. {falls}개는 내려갈 수 있고 {rises}개는 올라갈 수 있습니다. 가장 많이 움직이는 과제는 {most}점 내려갑니다.',
    caption: '위의 과제 {falls}개에는 차트나 그림을 아무도 보지 않고 점수를 준 항목이 {given}개 있고, 아래 {rises}개에는 보여 주지 않은 것 때문에 {zero}점이 된 항목이 {refused}개 있습니다. 보지 않고 점수를 준 항목도 실제로는 맞을 수 있으니, 고리는 예상이 아닙니다. 영상과, 우리 프로그램이 채점 AI에게 넘기지 않은 파일의 항목은 뺐습니다.',
    labels: {
      now: '받은 점수', other: '뒤집은 점수', difference: '차이', falls: '보지 않고 점수를 준 항목이 있는 과제', rises: '보여 주지 않아 {zero}점이 된 항목이 있는 과제', row: '과제', items: '항목',
      '2ea2e5b5': '근무 시간 발표', '9e39df84': '생산 실적 엑셀', a69be28f: '청바지 판매', '99ac6944': '이어폰 장비 제안', f1be6436: '학회 출장 비용', '552b7dd0': '재고 사고 보고', ab81b076: '부품 입고 절차', be830ca0: '물류 처리 속도', '61b0946a': '수술 실습 제안', '8077e700': '강철 열처리 시험',
      '1d4672c8': '주가지수 분석', '45c6237b': '리조트 매장 상품', '4d61a19a': '정육 행사 물량', '3c19c6d1': '월간 사업 보고', '46fc494e': '방열판 검토', e14e32ba: '뉴욕 델리 조사', fe0d3941: '혈액 검사 발표', '46bc7238': '상가 임대 자료', a46d5cd2: '보험 조사 보고', '46b34f78': '에너지 채권 메모', aa071045: '렌터카 파손 수입',
    },
    marks: { value: '{from}점 → {to}점', name: '{row} · {note}', items: '항목 {count}개' },
  },
  'seen-making-and-checking-time': {
    title: '과제 {tasks}개 중 {longer}개는 만들기보다 채점이 더 걸렸습니다',
    description: '점 하나가 과제 하나입니다. 가로는 AI가 파일을 만드는 데, 세로는 그 파일을 채점하는 데 걸린 시간이고, 점선보다 위에 있으면 채점이 더 오래 걸린 과제입니다.',
    alt: '과제 {tasks}개를 만드는 데 걸린 시간과 채점하는 데 걸린 시간으로 찍은 그림. {longer}개가 두 시간이 같은 점선보다 위에 있습니다. 가운데 값은 만들기 {making}분, 채점 {checking}분입니다.',
    caption: '가운데 값은 만들기 {making}분, 채점 {checking}분입니다. 항목이 {few}개 이하인 과제에서는 {fewTasks}개 중 {fewLonger}개, {many}개 이상인 과제에서는 {manyTasks}개 중 {manyLonger}개가 만들기보다 채점이 길었습니다. 첫 시도가 끊겨서 다시 푼 {again}개는 두 번째에 걸린 시간만 셌습니다.',
    labels: { making: '만드는 데 걸린 시간(분)', checking: '채점하는 데 걸린 시간(분)', few: '항목 {few}개 이하', middle: '그 사이', many: '항목 {many}개 이상', plan: '여행 일정표', slowestCheck: '채점이 가장 길었던 과제', slowestMaking: '만들기가 가장 길었던 과제' },
    marks: { value: '만들기 {x}분, 채점 {y}분', name: '{task} · 항목 {items}개' },
  },
})
