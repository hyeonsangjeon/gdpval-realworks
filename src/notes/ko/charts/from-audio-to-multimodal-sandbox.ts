import type files from '../../../generated/note-charts/from-audio-to-multimodal-sandbox.json'
import { koreanCharts } from '../../charts/words'

/** What the four tasks with sound files are called, in every chart of this note. */
const SOUND_TASKS = {
  '38889c3b': '드럼에 맞춘 새 반주',
  'ff85ee58': '색소폰 다시 맞춰 섞기',
  '4b894ae3': '베이스의 틀린 음 고치기',
  '75401f7c': '회사 홍보 영상',
} as const

/** The other tasks of the Information industry. */
const OTHER_TASKS = {
  'c94452e4': '{short}초 광고',
  'e222075d': '{long}초 광고',
  'a941b6d8': '특수 효과 장면',
  'e4f664ea': '단편 영화 대본',
  'ec2fccc9': 'NFT 사진 소개 글',
  '5d0feb24': '과학 기사 교열',
  '6241e678': '제작 일정표',
  'a079d38f': '교육 영상 제작비',
  '3a4c347c': '아시아 특집 기획안',
  '3baa0009': '세계 경제 기사',
  '401a07f1': '과학 사설',
  '60221cd0': '주지사 선거 안내',
  '6974adea': '소 위치 추적 기사',
  'afe56d05': '위험 취재 지침',
  'e14e32ba': '뉴욕 델리 조사',
  'ef8719da': '기사 기획안',
  '99ac6944': '공연 음향 장비 고르기',
  '8c8fc328': '자연 다큐 대본',
  '9a8c8e28': '웹 접근성 안내서',
  'b1a79ce1': '무드보드',
  'f9a1c16c': '무대 배치도',
} as const

export const charts = koreanCharts<typeof files>()({
  'perception-input-files': {
    title: '소리나 영상이 딸린 과제는 {tasks}개 중 {both}개뿐입니다',
    description: '네모 하나가 과제 하나이고, 색은 그 과제에 어떤 참고 파일이 딸려 있는지를 나타냅니다. {month}의 우리 프로그램은 문서와 표는 내용을 글로 뽑아 모델에게 보여 줬지만, 그림은 가로세로 크기까지만, 소리와 영상은 이름과 크기만 알려 줬습니다.',
    alt: '과제 {tasks}개 가운데 {sound}개에는 소리, {video}개에는 영상, {other}개에는 그림이나 압축 파일 등이 딸려 있습니다. {documents}개에는 문서와 표만 딸려 있고, {none}개에는 딸린 파일이 없습니다. 소리와 영상이 딸린 과제는 모두 정보 산업의 줄에 있습니다.',
    caption: '우리 프로그램이 글로 뽑지 못하는 종류의 파일이 하나라도 딸린 과제는 {unread}개입니다. 소리가 딸린 {sound}개와 영상이 딸린 {video}개는 모두 정보 산업 과제입니다. 소리가 딸린 과제 가운데 회사 홍보 영상에는 영상 조각들도 압축 파일로 딸려 있습니다. 긴 문서는 앞부분만 보여 줬고, 파일이 많으면 뒤쪽 파일은 아예 빠질 수 있었습니다. 모델이 코드를 써서 파일을 직접 열어 볼 수는 있었습니다.',
    labels: {
      sound: '소리', video: '영상', other: '그림이나 압축 파일 등', documents: '문서와 표만', none: '딸린 파일 없음',
      soundKey: '소리 파일이 딸린 과제 {sound}개', videoKey: '영상 파일이 딸린 과제 {video}개', otherKey: '그림이나 압축 파일 등이 딸린 과제 {other}개', documentsKey: '문서와 표만 딸린 과제 {documents}개', noneKey: '딸린 파일이 없는 과제 {none}개',
    },
    marks: { value: '{state}', name: '{task}' },
  },

  'perception-sound-scores': {
    title: '소리 과제 셋의 점수는 듣는 모델을 넣기 전에 이미 올랐습니다',
    description: '소리 파일이 딸린 과제 {tasks}개를 {first}부터 {last}까지 실험 {runs}번에서 풀었고, 점의 높이가 자체 점검 점수({best}점 만점)입니다. 세로 띠는 소리 도구를 설치했지만 듣는 모델은 아직 없던 {tools}입니다.',
    alt: '{tools} 전의 평균은 드럼 {drumsBefore}점, 색소폰 {saxBefore}점, 베이스 {bassBefore}점, 홍보 영상 {filmBefore}점입니다. {tools}에서 앞의 셋은 모두 {six}점을 받았습니다. 그 뒤의 평균은 차례로 {drumsAfter}점, {saxAfter}점, {bassAfter}점, {filmAfter}점입니다.',
    caption: '세 과제는 {tools}에서 모두 {six}점이었고, 듣는 모델을 넣은 {listening}에서도 {six}점이었습니다. 그 전에 드럼은 {lower}점이나 {higher}점을 세 번 받았지만, 색소폰과 베이스는 {most}점을 넘은 적이 없었습니다. 완성된 영상을 내야 하는 홍보 영상은 이 두 실험에서 오르지 않았고, 평균도 {filmBefore}점에서 {filmAfter}점으로 조금 올랐을 뿐입니다. 자체 점검은 소리를 듣지 못하니, 점수가 올랐다는 것은 소리 파일이 나왔다는 뜻에 가깝고 소리가 제대로인지는 알 수 없습니다. {tools}에서는 도구 말고도 바뀐 것이 더 있고(다음 차트), {listening} 뒤로는 다른 모델을 쓴 실험도 섞여 있습니다.',
    labels: {
      ...SOUND_TASKS,
      before: '소리 도구를 넣기 전', azure: '소리 도구를 넣기 전, Azure에서', only: '소리 도구만 넣음', after: '소리 도구와 듣는 모델', average: '{tools} 앞과 뒤의 평균', line: '기준 {pass}점', kind: '넣은 것',
      drumsNote: '소리 파일을 내야 함 · 평균 {drumsBefore} → {drumsAfter}', saxNote: '소리 파일을 내야 함 · 평균 {saxBefore} → {saxAfter}', bassNote: '소리 파일을 내야 함 · 평균 {bassBefore} → {bassAfter}', filmNote: '영상 파일을 내야 함 · 평균 {filmBefore} → {filmAfter}', nothing: '아직 없음', nothingAzure: '아직 없음(Azure)', toolsAlone: '소리 도구', toolsAndModel: '도구와 듣는 모델',
    },
    marks: { value: '자체 점검: {value}', name: '{panel} · {day} {run} ({note})' },
  },

  'perception-dropped-files': {
    title: '점수가 가장 많이 오른 셋은 우리가 버리던 종류의 파일을 냅니다',
    description: '{tools}을 돌리기 직전까지 우리 프로그램은 모델이 만든 파일 가운데 엑셀, 워드, PDF 같은 {kinds}가지 종류만 챙기고, 소리나 영상 파일은 말없이 버렸습니다. 점 하나가 과제 하나이고, 우리 서버에서 {model}으로 모든 과제를 돌린 실험만 놓고 고치기 전 {before}번과 고친 뒤 {after}번 사이에 자체 점검 점수의 평균이 얼마나 달라졌는지 보여 줍니다.',
    alt: '과제 {tasks}개 가운데 {within}개는 평균이 {near}점 안에서 움직였습니다. 가장 많이 오른 {top}개는 적게는 {least}점, 많게는 {highest}점 올랐고, 셋 다 우리 프로그램이 버리던 종류의 파일을 내는 과제입니다. 그다음으로 많이 오른 과제는 {fourth}점 올랐습니다.',
    caption: '색칠한 점은 GDPval의 채점표가 그런 종류의 파일을 내라고 하는 과제 {nine}개입니다. 맨 오른쪽 {top}개는 적게는 {least}점, 많게는 {highest}점 올랐고, 영상 과제 {film}개 가운데는 {filmMost}점 넘게 오른 것이 없습니다. 고치기 전 {before}번 가운데 모델이 쓴 코드의 출력이 남아 있는 {recorded}번을 보면, 그런 파일을 만들었다고 적었는데 파일은 남지 않은 일이 설계 파일 {yamlLost}번, 베이스 {bassLost}번, 색소폰 {saxLost}번 있었습니다. 소리 도구를 설치하고 메모리 한도를 늘린 것도 같은 때라, 소리 과제가 무엇 덕분에 올랐는지는 가려낼 수 없습니다. 고친 뒤의 {after}번 가운데 {listened}번은 듣는 모델도 켰지만, 켜기 전인 {tools}만 봐도 가장 많이 오른 {top}개는 같습니다.',
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      '2c249e0f': '로봇 서버의 API 설계', 'c7d83f01': '옵션 가격 계산 노트북', '5e2b6aab': '기계 부품의 도면과 입체 모형',
      asked: '버리던 종류의 파일을 내야 하는 과제 {nine}개', rest: '그 밖의 과제 {others}개(앞뒤 한쪽에 점수가 없는 {left}개는 뺌)', fell: '점수가 내려감', rose: '점수가 올라감', axis: '자체 점검 점수의 평균이 달라진 폭(점)',
      yaml: '설계 파일(.yaml)', bass: '베이스(.wav)', saxophone: '색소폰(.wav)', notebook: '파이썬 노트북(.ipynb)', drums: '드럼에 맞춘 새 반주(.zip은 챙겼음)',
      kind: '버리던 종류', first: '고치기 전 평균', then: '고친 뒤 평균', change: '달라진 폭',
    },
    marks: { value: '{value}점', name: '{task} · 평균 {from}점 → {to}점', kind: '.{kind}' },
  },

  'perception-video-stuck': {
    title: '{runs}번 모두 영상 과제 {film}개 중 {fewest}개 이상이 {pass}점에 못 미쳤습니다',
    description: '도구를 설치한 {tools}부터 {last}까지 실험 {runs}번에서 정보 산업 과제 {tasks}개가 받은 자체 점검 점수입니다. 가로줄이 과제, 세로줄이 날짜순으로 놓은 실험이고, 엑스 표시는 오류로 멈춰 점수가 없는 것입니다.',
    alt: '{pass}점 이상을 받은 것은 완성된 영상을 내는 과제 {film}개가 {filmTries}번 가운데 {filmPassed}번, 완성된 소리 파일을 내는 과제가 {audioTries}번 가운데 {audioPassed}번, 문서나 그림을 내는 과제가 {documentsTries}번 가운데 {documentsPassed}번입니다.',
    caption: '{pass}점 이상을 받은 것은 영상 과제가 {filmTries}번 가운데 {filmPassed}번, 소리 과제가 {audioTries}번 가운데 {audioPassed}번, 문서나 그림을 내는 과제가 {documentsTries}번 가운데 {documentsPassed}번입니다. 모델 탓만은 아닐 수 있습니다. 우리 서버에서 돌린 {server}번에는 우리 프로그램이 모든 과제에 붙이는 기본 안내에 영상을 만들지 말라는 말이 있었고, 그 말이 없던 것은 샌드박스에서 돌린 {sandboxRun}뿐입니다. 영상 과제가 오류로 멈춘 {stopped}번 가운데 {moviepy}번은 설치된 MoviePy의 버전이 모델의 코드와 맞지 않아서, {memory}번은 메모리가 모자라서였습니다. 모델이나 설정이 서로 다른 실험이 섞여 있고, 자체 점검은 소리와 영상을 이름과 크기로만 보며, 빈칸은 그 실험에서 풀지 않은 과제입니다.',
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      high: '{pass}점 이상', low: '{pass}점 미만', film: '완성된 영상을 내는 과제', audio: '완성된 소리 파일을 내는 과제', documents: '문서나 그림을 내는 과제',
      filmEnd: '{pass}점 이상 {filmTries}번 중 {filmPassed}번', audioEnd: '{pass}점 이상 {audioTries}번 중 {audioPassed}번', documentsEnd: '{pass}점 이상 {documentsTries}번 중 {documentsPassed}번', count: '{pass}점 이상',
    },
    marks: { value: '{value}', name: '{row} · {column}', score: '{score}점', column: '{day} {run} ({model})', count: '{passed}/{tries}' },
  },

  'perception-same-rule': {
    title: '{pass}점 이상만 세면 성공은 {highA}개, {highB}개, {highC}개입니다',
    description: '정보 산업 과제 {tasks}개를 네모 하나씩으로 그렸습니다. 세 실험에 모두 같은 기준, 곧 자체 점검 점수 {pass}점 이상을 대 봤습니다.',
    alt: '성공으로 기록된 과제는 {first} {recordedA}개, {second} {recordedB}개, {third} {recordedC}개입니다. {pass}점 이상만 세면 {highA}개, {highB}개, {highC}개입니다.',
    caption: '{march}의 두 실험에는 {pass}점을 받지 못하고도 성공으로 기록된 과제가 {low}개씩 들어 있습니다. {july}에는 그런 과제를 성공으로 적지 않고 다시 돌렸습니다. 그렇다고 {third}이 더 잘했다고 할 수는 없습니다. 모델이 달랐고, 다시 돌린 과제도 적어도 {againC}개로, {first}의 {againA}개와 {second}의 {againB}개보다 많았습니다.',
    labels: {
      ...SOUND_TASKS, ...OTHER_TASKS,
      firstName: '{first} ({march})', secondName: '{second} ({march})', thirdName: '{third} ({july})',
      firstNote: '성공 기록 {recordedA}개', secondNote: '성공 기록 {recordedB}개', thirdNote: '성공 기록 {recordedC}개',
      firstFoot: '{pass}점 이상 {highA}개', secondFoot: '{pass}점 이상 {highB}개', thirdFoot: '{pass}점 이상 {highC}개',
      high: '{pass}점 이상', low: '{pass}점 미만인데 성공으로 기록', recorded: '성공으로 기록된 과제 수', highAll: '{pass}점 이상인 과제 수',
    },
    marks: { value: '{state}{score}', name: '{task} · {grid}', score: ' ({score}점)', cell: '{score}점, {state}' },
  },

  'perception-what-it-heard': {
    title: '듣는 모델은 소리 파일 {files}개의 끝을 모두 일찍 잡았습니다',
    description: '{year}년 {day}에 같은 모델 {listener}에게 이 과제들의 소리 파일 {files}개를 들려주고, 무슨 소리인지와 언제 끝나는지를 물었습니다. 막대는 {block}초마다 잰 실제 소리의 크기이고, 세로줄은 모델이 소리가 끝난다고 답한 때입니다.',
    alt: '소리 파일 {files}개를 시간에 따라 그린 그림입니다. 모델은 {files}개 모두 실제보다 일찍 끝난다고 답했고, 이름은 {filesRight}개를 맞혔습니다. 아무 소리도 없는 {block}초짜리 조각 {silent}개는 모두 실제보다 늦게 끝난다고 답했습니다.',
    caption: '무슨 소리인지는 보기 {choices}개 가운데 고르게 했고, 파일 {files}개 가운데 {filesRight}개를 맞혔습니다. 다른 과제의 소리에서 {clip}초씩 잘라 함께 들려준 것까지 합치면 {answers}번 가운데 {right}번을 맞혔지만, 끝나는 때는 {answers}번 모두 실제보다 일찍 잡았습니다. 아무 소리도 없는 {block}초짜리 조각 {silent}개도 모두 들린다고 답했고, 끝나는 때는 실제보다 늦게 적었습니다. 파일과 지시문을 새로 만들어 한 번 해 본 시험이라, {march}과 {july}의 실험에서 어떤 답이 왔는지는 여전히 모릅니다.',
    labels: {
      ...SOUND_TASKS,
      'drums': '드럼', 'band-with-saxophone': '색소폰이 든 합주', 'saxophone': '색소폰', 'band-without-saxophone': '색소폰 없는 합주', 'organ': '오르간', 'guitars': '통기타', 'band': '전체를 섞은 곡', 'bass': '베이스', 'rock': '록 음악',
      heard: '모델이 답한 끝까지', rest: '그 뒤에 더 남아 있던 소리', claim: '모델이 소리가 끝난다고 답한 때', wrong: '무슨 소리인지 틀리게 답한 파일', silence: '아무 소리도 없는 {block}초짜리 조각 {silent}개',
      sound: '소리', length: '실제 길이', said: '모델이 답한 끝', named: '모델이 고른 이름', verdict: '맞혔는지', right: '맞음', missed: '틀림',
    },
    marks: {
      value: '모델 {said} · 실제 {real}', name: '{sound} · {group} · 모델이 고른 이름: {named}', silent: '아무 소리도 없는 조각 · 모델이 고른 이름: {named}',
      end: '모델 {said} · 실제 {real}', asked: '{group} (두 번씩 물음)', twice: '{one}, {other}', range: '{from}~{to}', minutes: '{at}분', clip: '{sound} ({seconds}초 조각)', nothing: '소리 없음 ({seconds}초 조각)',
    },
  },
})
