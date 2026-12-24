import type files from '../../../generated/note-charts/honest-pipeline-lower-score.json'
import { koreanCharts } from '../../charts/words'

/** The Korean of the charts in this note. A `{slot}` is a number of the chart, and in `marks` one the drawing fills. */
export const charts = koreanCharts<typeof files>()({
  'integrity-score-dots': {
    title: '{march}에 {pass}점 미만이던 {low}개 중 {near}개는 딱 {by}점이 모자랐습니다',
    description: '점 하나가 과제 하나이고, 가운데 숫자가 모델이 자기 결과물에 준 점수({best}점 만점)입니다. 위가 {march}, 아래가 {may}이고, 점선 왼쪽은 기준 점수 {pass}점에 못 미친 과제입니다.',
    alt: '자체 점검 점수마다 과제가 몇 개인지 점으로 쌓은 그림. {march}에는 {pass}점 미만이 {low}개이고 그중 {near}개가 {nearScore}점입니다. {may}에는 {pass}점 미만이 {lowMay}개입니다. 오류로 끝난 과제는 {march}에 {errors}개, {may}에 {errorsMay}개입니다.',
    caption: '모델이 스스로 매긴 점수입니다. 오류로 끝난 과제는 결과물이 없어서 점수도 없습니다. {may}에는 {pass}점 미만인 과제를 다시 돌렸고, 보고서에는 마지막 점수만 남았습니다. 그러니 {pass}점 미만이 {low}개에서 {lowMay}개로 줄었다고 해서 모델이 나아졌다고 말할 수는 없습니다.',
    labels: { march: '{march}', may: '{may}', below: '{pass}점 미만 {low}개', belowMay: '{pass}점 미만 {lowMay}개', line: '기준 {pass}점', score: '점수' },
    marks: { value: '{series} {score}', name: '{other} {otherScore} · {task}', score: '{score}점' },
  },

  'integrity-low-scores-march-to-may': {
    title: '{march}에 {nearScore}점이던 과제는 대부분 {may}에 기준을 넘었습니다',
    description: '{march}이나 {may}에 {pass}점 미만을 받은 과제 {tasks}개만 모았습니다. 선 하나가 과제 하나이고, 왼쪽 끝이 {march} 점수, 오른쪽 끝이 {may} 점수입니다.',
    alt: '과제 {tasks}개의 {march} 점수와 {may} 점수를 선으로 이은 그림. {march}에 {nearScore}점이던 {near}개 가운데 {nearPassed}개가 {may}에 {pass}점 이상이고, {lowerScore}점 이하였던 {lower}개 가운데서는 {lowerPassed}개만 {pass}점 이상입니다.',
    caption: '{march}에 {nearScore}점이던 {near}개 가운데 {nearPassed}개가 {may}에 {pass}점 이상을 받았고, {lowerScore}점 이하였던 {lower}개 가운데서는 {lowerPassed}개만 그랬습니다. {may}에는 {pass}점 미만이면 세 번까지 다시 돌렸습니다. 점수가 오른 것이 프로그램을 고친 덕분인지, 여러 번 해 본 덕분인지, 그냥 우연인지는 알 수 없습니다. 아무것도 고치지 않고 {march}에 한 번 더 돌린 {again}에서도 이 {near}개 가운데 {againPassed}개가 {pass}점 이상이었습니다. 그림에 없는 {others}개는 {march}에도 {may}에도 {pass}점 이상이거나 오류였습니다.',
    labels: { march: '{march}', may: '{may}', line: '기준 {pass}점', passed: '{may}에 {pass}점 이상', below: '{may}에 {pass}점 미만', error: '{may}에 오류' },
    marks: { value: '{from} → {to}', name: '{task}', score: '{score}점' },
  },

  'integrity-four-ways-to-count': {
    title: '어떻게 세느냐에 따라 성공은 {fewer}개 줄기도, {more}개 늘기도 합니다',
    description: '같은 과제 {tasks}개를 네 가지 방법으로 세었습니다. 빈 동그라미가 {march}, 찬 동그라미가 {may}이고, 방법을 고르면 그 방법에서 성공으로 세는 과제만 아래 네모에 진하게 남습니다.',
    alt: '{march}과 {may}의 성공 수를 네 가지 방법으로 센 그림. 보고서에 적힌 그대로는 {marchRecorded}개와 {mayRecorded}개, 오류만 없으면 성공으로 세면 {marchNoError}개와 {mayNoError}개, {pass}점 이상만 세면 {marchPassMark}개와 {mayPassMark}개, 처음 한 번만 세면 {marchFirstTry}개와 {mayFirstTry}개입니다.',
    caption: '규칙과 기회를 둘 다 똑같이 맞춘 것은 마지막 방법뿐입니다. 다시 돌린 결과를 빼고 처음 한 번만 세면 {march}은 {marchFirstTry}개, {may}은 {mayFirstTry}개로 거의 같습니다. 그래도 한 번씩 돌린 결과이고, 통과했는지는 모델이 스스로 매긴 점수로 정했습니다. 처음 한 번의 결과는 보고서에 남은 다시 돌린 표시와 과제 순서를 보고 가려냈습니다.',
    labels: {
      how: '세는 방법', pickRecorded: '보고서 그대로', pickNoError: '{march} 규칙', pickPassMark: '{may} 규칙', pickFirstTry: '{may} 규칙, 처음 한 번만',
      recorded: '보고서에 적힌 그대로', noError: '둘 다 {march} 규칙으로: 오류만 없으면 성공', passMark: '둘 다 {may} 규칙으로: {pass}점 이상이어야 성공', firstTry: '둘 다 {may} 규칙으로, 처음 한 번만',
      march: '{march}', may: '{may}', atOnce: '처음 한 번에 통과', later: '다시 돌려 통과', below: '{pass}점 미만', difference: '차이', rows: '세는 방법, 과제의 결과',
    },
    marks: { rowValue: '{from}개 → {to}개', rowName: '{row} ({difference})', value: '{block}: {group}', name: '{other}: {otherGroup} · {task}', counted: '성공 {count}개', picked: '{row} (고른 방법)' },
  },

  'integrity-same-run-again': {
    title: '똑같이 다시 돌렸는데 과제 {switched}개의 결과가 바뀌었습니다',
    description: '과제 {tasks}개가 세 실험에서 처음 한 번에 통과했는지를 이어 그렸습니다. 가운데는 {againDay}에 {first}과 같은 조건으로 한 번 더 돌린 {again}입니다.',
    alt: '세 실험에서 처음 한 번에 통과한 과제와 통과하지 못한 과제를 띠로 이은 그림. 통과한 과제는 {firstDay}에 {firstPassed}개, {againDay}에 {againPassed}개, {laterDay}에 {laterPassed}개입니다. {always}개는 세 번 다 통과했고 {never}개는 한 번도 통과하지 못했습니다. 한 실험에서 다음 실험으로 갈 때마다 {switched}개씩 통과 여부가 바뀌었습니다.',
    caption: '통과한 과제는 {firstPassed}개, {againPassed}개, {laterPassed}개로 수는 비슷하지만, 세 번 모두 통과한 과제는 {always}개뿐입니다. 나흘 간격으로 돌린 {march}의 두 실험 사이에서도, {againDay}과 {may} 사이에서도 과제 {switched}개는 통과 여부가 달랐습니다. 통과는 오류 없이 끝나고 모델이 스스로 {pass}점 이상을 줬다는 뜻입니다. {again}의 설정 파일에는 추론 강도가 "중간"으로 적혀 있지만, 이 값도 모델에 전달되지 않아서 우리가 아는 조건은 {first}과 같습니다. 그때그때의 정확한 모델 버전은 기록이 없습니다.',
    labels: {
      firstDay: '{firstDay}', againDay: '{againDay}', laterDay: '{laterDay}', first: '{first}', again: '{again}', later: '{later}', passed: '한 번에 통과', missed: '통과 못 함',
      always: '세 번 다 통과 {always}개', never: '세 번 다 통과 못 함 {never}개', stepAgain: '나흘 뒤, 같은\u00a0조건: {switched}개가\u00a0바뀜', stepLater: '{may}, 고친 프로그램: {switched}개가\u00a0바뀜',
      changed: '이웃한 두 실험 사이에서 결과가 바뀐 과제', unchanged: '그 사이에는 그대로, 다른 쪽 사이에서 바뀐 과제',
    },
    marks: { value: '{count}개', name: '{columns}' },
  },

  'integrity-every-earlier-run': {
    title: '{may} 규칙으로 세면 실험 {runs}개마다 성공이 {least}개 이상 빠집니다',
    description: '{ruleChanged} 전에 {tasks}개를 모두 돌린 실험 {runs}개입니다. 빈 동그라미는 그때 "성공"으로 적은 과제 수이고, 찬 동그라미는 그중 모델이 스스로 {pass}점 이상을 준 과제 수입니다.',
    alt: '실험 {runs}개마다 "성공"으로 적은 과제 수와 그중 {pass}점 이상인 과제 수를 이은 그림. 빠지는 과제는 가장 적은 실험에서 {least}개, 가장 많은 실험에서 {most}개입니다.',
    caption: '성공 {recorded}개 가운데 {low}개({share}%)가 {pass}점 미만이었습니다. {may} 규칙이었다면 이런 과제를 다시 돌렸을 테니, 실제 성공 수가 이만큼 줄었을 것이라는 뜻은 아닙니다. 실험마다 모델이나 지시문, 실행 방법이 달라서, 수가 많은 실험이 더 나았다고 말할 수도 없습니다.',
    labels: { recorded: '"성공"으로 적은 과제', high: '그중 {pass}점 이상', difference: '차이', lost: '{pass}점 미만', axis: '과제 수 (실험은 날짜순)' },
    marks: { value: '{from}개 → {to}개 ({difference})', name: '{row}, {note}' },
  },
})
