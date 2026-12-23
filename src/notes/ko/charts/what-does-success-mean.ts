import type files from '../../../generated/note-charts/what-does-success-mean.json'
import { koreanCharts } from '../../charts/words'

/** DEMO WORDS */
export const charts = koreanCharts<typeof files>()({
  'success-industries': {
    title: '산업마다 어떤 과제가 떨어졌나',
    description: '한 줄이 한 산업이고, 네모 하나가 과제 하나입니다.',
    alt: '{run}의 과제 {total}개를 산업별로 늘어놓은 그림. 점검에서 떨어진 과제는 {failed}개입니다.',
    caption: '자체 점검은 모델이 자기 결과물에 매긴 점수입니다.',
    marks: { value: '{state}', name: '{task}' },
  },
})
