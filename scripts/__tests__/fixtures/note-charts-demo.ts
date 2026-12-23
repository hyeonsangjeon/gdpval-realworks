// Two charts that hang on no page. They try what a real chart may not happen to
// use today: a choice of a few, a place on a scale, a low score of a run before
// May 17, and marks that light up as a whole or in two places. The tests treat
// them like every other chart. The numbers are made up.
import { createElement as h } from 'react'
import { noteCharts } from '../../../src/notes/charts/define'
import { englishCharts, koreanCharts } from '../../../src/notes/charts/words'
import { paint, say, stacked, type ChartView } from '../../../src/components/notes/charts/view'

const files = {
  'demo-pick': {
    numbers: { run: 'exp013', month: '--03', total: 20, low: 6 },
    data: { states: [12, 6, 2], ways: [[0], [0, 1]] },
    sources: ['report:exp013'],
    below: 'own-score',
  },
  'demo-slide': {
    numbers: { run: 'exp026', total: 40, stop: 25 },
    data: { total: 40, stop: 25 },
    sources: ['report:exp026'],
  },
} as const

const korean = koreanCharts<typeof files>()({
  'demo-pick': {
    title: '{month}에 돌린 과제를 두 가지로 세어 보기',
    description: '네모 하나가 과제 하나입니다. 세는 방법을 고르면 성공으로 세는 과제만 진하게 남습니다.',
    alt: '{run}의 과제 {total}개를 네모로 그렸습니다. 낮은 점수를 받은 과제는 {low}개입니다.',
    caption: '연습용 차트입니다. 숫자는 지어낸 것입니다.',
    labels: { how: '세는 방법', strict: '낮은 점수는 빼고', loose: '오류만 빼고', counted: '성공으로 센 과제' },
    marks: { value: '{state}', name: '{task}번째 과제' },
  },
  'demo-slide': {
    title: '실험이 멈추는 자리를 옮겨 보기',
    description: '작은 막대 하나가 과제 하나입니다. 점선을 옮기면 그 뒤의 과제가 빠집니다.',
    alt: '{run}의 과제 {total}개를 차례로 놓고 {stop}번째 뒤에 선을 그었습니다.',
    caption: '연습용 차트입니다. 숫자는 지어낸 것입니다.',
    labels: { where: '멈추는 자리', back: '실제로 멈춘 자리로', ran: '돌린 과제', missing: '빠진 과제' },
    marks: { says: '{stop}번째 과제에서 멈추면 {missing}개가 빠집니다.', value: '{state}', name: '{task}번째 과제', alt: '과제 {total}개를 차례로 놓고 {stop}번째 뒤에 선을 그었습니다.' },
  },
})
const english = englishCharts<typeof korean>()({
  'demo-pick': {
    title: 'Two ways to count the tasks of {month}',
    description: 'Each square is one task. Pick a way of counting, and only the tasks it counts as a success stay strong.',
    alt: 'The {total} tasks of {run} as squares. {low} of them had a low score.',
    caption: 'A chart to try things on. Its numbers are made up.',
    labels: { how: 'Way of counting', strict: 'Without low scores', loose: 'Without errors only', counted: 'Counted as a success' },
    marks: { value: '{state}', name: 'Task number {task}' },
  },
  'demo-slide': {
    title: 'Move the place where an experiment stops',
    description: 'Each small bar is one task. Move the dashed line, and the tasks behind it are missing.',
    alt: 'The {total} tasks of {run} in a row, with a line after number {stop}.',
    caption: 'A chart to try things on. Its numbers are made up.',
    labels: { where: 'Where it stops', back: 'Back to where it really stopped', ran: 'Tasks run', missing: 'Missing tasks' },
    marks: { says: 'If it stops at task {stop}, {missing} are missing.', value: '{state}', name: 'Task number {task}', alt: 'The {total} tasks in a row, with a line after number {stop}.' },
  },
})

const text = (props: object, words: string) => h('text', { className: 'fill-dash-text-secondary text-[12px]', ...props }, words)

/** Squares in one line; the states in `strong` are drawn at full strength. */
const squares = (states: readonly number[], roles: readonly { role: 'success' | 'failed' | 'error'; name: string }[], strong: readonly number[], say_: (state: string, task: number) => { value: string; name: string }): ChartView => ({
  table: { head: ['-'], rows: [] },
  layout: (width) => {
    const cells = states.flatMap((count, state) => Array<number>(count).fill(state))
    const pitch = Math.min(24, width / cells.length)
    return {
      height: 30,
      marks: cells.map((state, index) => ({ x: index * pitch, y: 4, w: pitch - 2, h: 20, same: index, ...say_(roles[state].name, index + 1) })),
      draw: () => cells.map((state, index) => h('rect', { key: index, 'data-count': 1, x: index * pitch, y: 4, width: pitch - 2, height: 20, fill: paint(roles[state].role), fillOpacity: strong.includes(state) ? 1 : 0.25 })),
    }
  },
})

export default noteCharts<'when-more-prompt-is-less'>()(files, korean, english, {
  'demo-pick': {
    at: { section: 1, after: 1 },
    control: (_data, { labels }) => ({ kind: 'pick', name: labels.how, options: [labels.strict, labels.loose] }),
    view: (data, { labels, marks }, { states, text: shared }, choice) => {
      const roles = states('success', 'failed', 'error')
      const strong = data.ways[choice]
      const one = squares(data.states, roles, strong, (state, task) => ({ value: say(marks.value, { state }), name: say(marks.name, { task }) }))
      return stacked([one, one], {
        legend: roles, total: 40,
        table: { head: [shared.sum, labels.counted, ...roles.map((role) => role.name)], rows: [0, 1].map((row) => [`${row + 1}`, String(strong.reduce((sum: number, state) => sum + data.states[state], 0)), ...data.states]) },
      })
    },
  },
  'demo-slide': {
    at: { section: 1, after: 2 },
    control: (data, { labels, marks }) => ({ kind: 'slide', name: labels.where, from: 1, to: data.total - 1, start: data.stop, page: 5, back: labels.back, says: (stop) => say(marks.says, { stop, missing: data.total - stop }) }),
    view: (data, { labels, marks }, _common, stop) => {
      const names = [labels.ran, labels.missing]
      return {
        alt: say(marks.alt, { total: data.total, stop }),
        legend: [{ role: 'context', name: labels.ran, shape: 'tick' }, { role: 'less-2', name: labels.missing, shape: 'tick' }],
        total: data.total,
        table: { head: names, rows: [[String(stop), data.total - stop], ['–', stop]] },
        layout: (width) => {
          const step = width / data.total
          return {
            height: 70, aim: 'x',
            marks: Array.from({ length: data.total }, (_, index) => ({ x: index * step, y: 24, w: step, h: 40, trace: `M${(index + 0.5) * step} 24v40`, wide: 3, value: say(marks.value, { state: names[Number(index >= stop)] }), name: say(marks.name, { task: index + 1 }) })),
            draw: () => [
              ...[0, 1].map((side) => h('path', {
                key: side, 'data-count': side ? data.total - stop : stop, stroke: paint(side ? 'less-2' : 'context'), strokeWidth: 3, fill: 'none',
                d: Array.from({ length: data.total }, (_, index) => (Number(index >= stop) === side ? `M${((index + 0.5) * step).toFixed(1)} 24v40` : '')).join(''),
              })),
              h('line', { key: 'line', x1: stop * step, x2: stop * step, y1: 18, y2: 68, strokeDasharray: '4 3', className: 'stroke-dash-text-secondary' }),
              text({ key: 'name', x: Math.min(width - 60, stop * step), y: 12 }, String(stop)),
            ],
          }
        },
      }
    },
  },
})
