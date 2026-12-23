import type files from '../../../generated/note-charts/list.json'
import { koreanCharts } from '../../charts/words'

export const charts = koreanCharts<typeof files>()({
  'list-every-task': {
    title: '실험을 바꿔도 비슷한 과제에서 걸렸습니다',
    description: '블록 하나는 실험 한 번에서 문제가 생긴 과제 하나입니다. 같은 블록을 실험별로, 또 과제별로 쌓아 볼 수 있습니다.',
    alt: '과제 {tasks}개를 {runs}번 시켜 생긴 문제 {trouble}건을 블록으로 쌓은 그림입니다. 실험별로 쌓으면 어느 실험에나 {fewest}개에서 {most}개까지 쌓입니다. 과제별로 쌓으면 {never}개 과제에는 하나도 없고, 가장 자주 걸린 {fifth}개 과제에 {fifthShare}%가 몰립니다.',
    caption: '문제가 생겼다는 것은 코드가 오류로 멈췄거나, 모델이 자기 결과물에 {pass}점보다 낮은 점수를 줬다는 뜻입니다. 따로 채점한 결과가 아닙니다. 다시 돌린 뒤에도 남은 것만 셌습니다. 실험마다 모델과 지시문이 다르고, 마지막 두 실험은 점수가 낮은 과제도 다시 돌려서 블록이 적습니다. 점수를 매기지 않은 실험 두 번은 뺐습니다.',
    labels: {
      byRun: '실험별로', byTask: '과제별로', solid: '입체로 보기', turn: '좌우로 끌면 돌아갑니다.',
      low: '{pass}점 미만', error: '오류로 멈춤', first: '첫 실험', last: '마지막 실험', often: '자주 걸린 과제', seldom: '드물게 걸린 과제',
      run: '실험', day: '날짜', model: '모델', sum: '합계', times: '문제가 생긴 횟수', tasks: '과제 수', none: '없음', industry: '산업',
    },
    marks: { block: '{state}', blockName: '{task} · {run}, {day}', runCell: '{value}개', runCellName: '{run} · {sector}', taskCell: '{runs}번 가운데 {value}번', taskCellName: '{task}', mostRun: '{most}개', every: '{most}번 모두' },
  },
})
