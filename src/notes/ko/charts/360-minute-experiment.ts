import type files from '../../../generated/note-charts/360-minute-experiment.json'
import { koreanCharts } from '../../charts/words'

/** What the charts of the note about the time limit say. */
export const charts = koreanCharts<typeof files>()({
  'runtime-one-pass-against-the-limit': {
    title: '{july} 실험은 과제마다 한 번씩만 돌려도 {hours}시간이 듭니다',
    description: '과제 {tasks}개를 정해진 순서대로 놓고, 과제마다 걸린 시간을 차례로 더한 선입니다. 실행 하나가 스스로 멈추는 {stop}분까지 {july} 실험은 {done}개만 끝납니다.',
    alt: '과제 {tasks}개에 걸린 시간을 차례로 더하면 {march}의 두 실험은 {least}분과 {more}분, {may} 실험은 {inMay}분, {july} 실험은 {inJuly}분입니다. {july} 실험만 {limit}분 한도를 넘고, {stop}분에는 {done}개까지 끝납니다.',
    caption: '보고서에는 과제마다 마지막으로 돌린 한 번의 시간만 남아 있고, 자체 점검에 쓴 시간은 들어 있지 않습니다. 그래서 실험 전체에 걸린 시간은 이보다 깁니다. 실행 하나하나의 기록도 이 선과 조금 달라서, {day}에 꺼진 실행은 첫 바퀴를 약 {stopped}분에 돌았고 {july}의 첫 실행은 {tried}개를 돌리고 멈췄습니다. {march}은 {early}, {may}과 {july}은 {late}라서 모델부터 다릅니다.',
    labels: {
      x: '과제마다 걸린 시간을 차례로 더한 값', y: '끝난 과제', stop: '{stop}분, 스스로 멈춤', limit: '{limit}분, 한도', film: '영화·영상 편집 과제 {film}개에 {filmMinutes}분', reached: '{done}개',
      half: '과제 {half}개까지', all: '과제 {tasks}개까지', done: '{stop}분까지 끝난 과제', whole: '실험 전체(멈춰 있던 시간 포함)',
    },
    marks: { value: '{x}까지 끝난 과제', name: '{all}', each: '{line}\u00a0{y}개', minutes: '{minutes}분', hours: '{hours}시간', line: '{month}\u00a0{run}' },
  },
  'runtime-time-per-task-by-industry': {
    title: '과제 {tasks}개 중 {quick}개는 {quickMinutes}분 안에 끝났습니다',
    description: '{month}의 {run}에서 과제마다 마지막으로 돌린 한 번에 걸린 시간입니다. 점 하나가 과제 하나이고, 세로줄을 하나 넘을 때마다 시간이 두 배가 됩니다.',
    alt: '{run}의 과제 {tasks}개를 마지막으로 돌렸을 때 걸린 시간을 산업별로 한 줄씩 점으로 찍었습니다. {quick}개는 {quickMinutes}분 안에 끝났고 {slowMinutes}분을 넘긴 과제는 {slow}개입니다. 가장 긴 과제는 정보 산업에 있고 {minutes}분 {seconds}초가 걸렸습니다.',
    caption: '{slowMinutes}분을 넘긴 것은 {slow}개뿐이고, 가장 긴 것이 {minutes}분입니다. 보고서에 남지 않은 앞선 시도 가운데는 {earlier}분 가까이 걸린 것도 있지만, 그래도 여유로 남겨 둔 {spare}분보다는 짧습니다. 정보 산업의 평균 {average}초는 {minutes}분짜리 과제가 끌어올린 것이라, 그것을 빼면 {without}초입니다. 모델이 코드를 쓰고 그 코드가 실행된 시간만 잰 것이라, 자체 점검이나 영상을 미리 글로 옮기는 시간은 들어 있지 않습니다. 산업마다 과제가 {fewest}개나 {most}개뿐이라 작은 차이에는 큰 뜻이 없습니다.',
    labels: { line: '{quickMinutes}분', film: '영화 합성 과제, {minutes}분 {seconds}초', shortest: '가장 짧음', longest: '가장 긺' },
    marks: { value: '{value}', name: '{task}. 마지막 기록은 {end}', seconds: '{seconds}초', minutes: '{minutes}분', both: '{minutes}분\u00a0{seconds}초', average: '평균 {seconds}초' },
  },
  'runtime-first-pass-to-final-record': {
    title: '첫 바퀴에 실패한 과제도 절반 넘게 나중에 성공했습니다',
    description: '왼쪽은 첫 실행이 과제를 한 바퀴 돌린 결과이고, 오른쪽은 실험이 끝났을 때의 기록입니다. 띠가 굵을수록 과제가 많고, {july}의 첫 실행은 시간이 다 돼서 {waiting}개를 돌려 보지 못했습니다.',
    alt: '{may}에는 첫 바퀴에 {mayAtOnce}개가 성공하고 {mayFailed}개가 실패했는데, 실패한 과제 가운데 {maySaved}개가 나중에 성공했습니다. {july}에는 {julyAtOnce}개가 성공하고 {julyFailed}개가 실패하고 {waiting}개는 돌려 보지 못했는데, 실패한 과제 가운데 {julySaved}개와 돌려 보지 못한 과제 가운데 {waitingSaved}개가 나중에 성공했습니다.',
    caption: '{may} 쪽은 시간 확인을 고친 뒤 처음부터 다시 돌린 실행이고, 강제로 꺼진 실행과는 첫 바퀴에 실패한 수({mayFailed}개)가 같을 뿐 서로 다른 기록입니다. {july}에 실패한 {julyFailed}개 가운데 {files}개는 샌드박스가 임시 파일을 지우지 못한 오류였고, 이 오류는 실험 도중에 고쳤습니다. 그래서 {julySaved}개가 모두 다시 돌린 덕분이라고 할 수는 없습니다. 두 실험은 실행 환경과 도구가 달라서, 어느 쪽이 나은지 비교하는 그림이 아닙니다. 성공은 프로그램이 남긴 기록이고, 결과물을 채점한 값이 아닙니다.',
    labels: { first: '첫 바퀴', end: '끝났을 때', failed: '실패', waiting: '아직 못 돌림', low: '{pass}점 미만', mayPanel: '{may} · {mayRun}', julyPanel: '{july} · {julyRun}' },
    marks: { value: '과제 {count}개', name: '{panel}, {through}. ‘{from}’ 가운데 {share}' },
  },
  'runtime-same-tasks-failed-twice': {
    title: '{july}에 실패한 {failed}개 중 {both}개는 {may}에도 실패했습니다',
    description: '네모 하나가 과제 하나입니다. 진한 네모는 두 실험에서 모두 끝내 성공하지 못한 {both}개, 옅은 네모는 {may}에만 실패한 {onlyMay}개, 속이 빈 네모는 {july}에만 실패한 {onlyJuly}개입니다.',
    alt: '과제 {tasks}개를 산업별로 한 줄씩 네모로 그렸습니다. 두 실험에서 모두 실패한 과제가 {both}개, {may}에만 실패한 과제가 {onlyMay}개, {july}에만 실패한 과제가 {onlyJuly}개이고, 나머지 {neither}개는 두 실험에서 모두 성공했습니다.',
    caption: '과제마다 실패할 가능성이 똑같았다면 겹치는 과제는 {few}~{more}개였을 것입니다. {march}에 같은 모델로 돌린 {marchRun}에서도 이 {both}개는 모두 오류가 났거나 {pass}점에 못 미쳤습니다. {may}에는 샌드박스를 쓰지 않았으니, 샌드박스만으로 설명할 수는 없습니다. {both}개 가운데 소프트웨어 개발 과제 {cut}개는 우리 프로그램이 모델의 답에서 코드를 꺼내다 중간에 자른 것으로 보입니다. 나머지가 왜 실패했는지는 따로 확인하지 않았습니다.',
    labels: { both: '두 번 모두 실패', onlyMay: '{may}에만 실패', onlyJuly: '{july}에만 실패', neither: '두 번 모두 성공', may: '{may}', july: '{july}' },
    marks: { value: '{state}', name: '{task}. {before} {may}, {after} {july}', score: '자체 점검 {score}점', twice: '두 번 다 실패 {count}개' },
  },
  'runtime-where-the-first-pass-stops': {
    title: '한 바퀴를 못 채우면 산업마다 빠지는 과제 수가 다릅니다',
    description: '작은 막대 하나가 과제 하나이고, 같은 직업의 과제가 다섯 개씩 붙어 있습니다. 점선은 {july}의 첫 실행이 멈춘 {stop}번째 과제이고, 옮기면 다른 자리에서 멈췄을 때를 볼 수 있습니다.',
    alt: '과제 {tasks}개를 돌리는 순서대로 산업마다 한 줄에 놓고, {stop}번째 과제 뒤에 점선을 그었습니다. 점선 뒤에 있는 과제는 {left}개이고, 그중 {wholesaleMissing}개가 도매업 과제입니다.',
    caption: '{stop}번째에서 실험이 끝나고 그 결과를 썼다면 도매업은 {wholesale}개 중 {wholesaleMissing}개가 빠지고, 정보 산업은 하나도 빠지지 않았을 것입니다. 실제로는 다음 실행이 이어받아 {tasks}개를 모두 돌렸습니다. 정보 산업 과제는 평균으로 가장 오래 걸렸지만 앞쪽에 많이 있어서, 멈출 수 있는 {stops}곳 가운데 {lower}곳에서는 정보 산업에서 빠지는 비율이 전체보다 낮습니다.',
    labels: { where: '멈추는 자리', back: '{july}에 멈춘 자리로', actual: '{july}의 첫 실행이 멈춘 자리', axis: '과제를 돌리는 순서', ran: '돌린 과제', missing: '빠지는 과제', share: '빠지는 비율' },
    marks: {
      says: '{stop}번째 과제에서 멈추면 뒤쪽 {missing}개({share})가 빠집니다.', stop: '{stop}번째', none: '과제 {count}개를 모두 돌림', some: '과제 {count}개 중 {missing}개가 빠짐', all: '과제 {count}개가 모두 빠짐', name: '{block} ({row}), {from}~{to}번째',
      endNone: '모두 돌림', endSome: '{count}개 중 {missing}개 빠짐', endAll: '{count}개 모두 빠짐', each: '{row} {end}', and: '{list}, {one}',
      alt: '과제 {total}개를 돌리는 순서대로 산업마다 한 줄에 놓고, {stop}번째 과제 뒤에 점선을 그었습니다. 점선 뒤의 {missing}개가 빠집니다. 산업별로 보면 이렇습니다: {all}.',
    },
  },
})
