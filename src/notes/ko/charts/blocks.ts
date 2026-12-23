import type files from '../../../generated/note-charts/blocks.json'
import { koreanCharts } from '../../charts/words'

export const charts = koreanCharts<typeof files>()({
  'list-same-blocks': {
    title: '같은 블록을 실험별로, 과제별로 쌓아 보기',
    description: '블록 하나가 위 차트에서 색이 있는 칸 하나입니다. 실험별로 쌓으면 어느 실험에나 블록이 있지만, 과제별로 쌓으면 한쪽에 몰립니다.',
    alt: '과제 {tasks}개를 {runs}번 시키는 동안 막힌 {stuck}건을 블록으로 쌓은 그림입니다. 실험별로 쌓으면 어느 실험에나 {fewest}개에서 {most}개까지 쌓입니다. 과제별로 쌓으면 {never}개 과제에는 하나도 없고, 가장 자주 막힌 {fifth}개 과제에 {fifthShare}%가 몰립니다.',
    caption: '실험 {runs}개의 블록 {stuck}개이고, 모델에게 점수를 매기게 하지 않은 {september}과 {november}의 실험은 뺐습니다. 과제 {tasks}개 가운데 {never}개에는 블록이 하나도 없고, 가장 많이 쌓인 {fifth}개에 블록의 {fifthShare}%가 몰려 있습니다. {may}과 {july}에는 점수가 낮은 과제를 다시 돌려서 블록이 적습니다. 왜 막혔는지까지 보여 주는 그림은 아닙니다.',
    labels: {
      how: '쌓는 방법', byRun: '실험별로', byTask: '과제별로', solid: '입체로 보기', turn: '좌우로 끌면 돌아갑니다.',
      first: '첫 실험', last: '마지막 실험', often: '자주 막힌 과제', seldom: '드물게 막힌 과제',
      times: '막힌 횟수', tasks: '과제 수', none: '없음',
    },
    marks: { block: '{state}', blockName: '{task} · {run}, {day}', runCell: '{value}개', runCellName: '{column} · {row}', taskCell: '{runs}번 가운데 {value}번', mostRun: '{most}개', every: '{most}번 모두' },
  },
})
