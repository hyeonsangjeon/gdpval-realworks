import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import KeepTogether from '../charts/KeepTogether'
import Plot from '../charts/Plot'
import { PHONE, type Drawing } from '../charts/view'
import { pageAddress } from '../PageFrame'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { modelColour } from '../../lib/modelColour'
import { byMark, plain, type Example } from './readJudging'
import { LINK } from './words'

/** The words above a row of boxes, and the air below it. */
const [WORDS, AIR] = [22, 18]
/** Below this width the sentence at the end needs the whole line. */
const NARROW = 380
/** From this width of the window on, this card stands beside another one, and the narrower the two are, the taller is the other drawing. */
const BESIDE = 1024

/** One real checklist with a score near 80: a box for each line, as wide as its points and filled as far as points were given. */
export default function OneAnswer({ example, debug }: { example: Example; debug: boolean }) {
  const groups = useMemo(() => byMark(example.lines), [example])
  const lines = example.lines.length
  const [worth, given] = [groups.reduce((sum, group) => sum + group.worth, 0), groups.reduce((sum, group) => sum + group.given, 0)]
  const result = `${plain(given)} of ${worth} points make a score of ${example.score.toFixed(1)}`
  const layout = useMemo(() => (width: number): Drawing => {
    const box = window.innerWidth >= BESIDE ? (width < PHONE ? 74 : 58) : width < PHONE ? 28 : 42
    const step = width / Math.max(...groups.map((group) => group.worth))
    const rows = groups.map((group, row) => {
      let x = 0
      const top = row * (WORDS + box + AIR) + WORDS
      return { ...group, top, boxes: group.lines.map(([points, won]) => { const at = x; x += points * step; return { x: at + 0.5, y: top + 0.5, w: points * step - 2, h: box - 1, points, won } }) }
    })
    const bottom = rows.length * (WORDS + box + AIR) - 4
    return {
      height: bottom + 28,
      marks: rows.flatMap(({ name, boxes }, row) => boxes.map(({ x, y, w, h, points, won }) => ({ x, y, w, h, row, value: `Worth ${plural(points, 'point')}, ${won === points ? 'all' : won ? plain(won) : 'none'} given`, name: `A line that was ${name.toLowerCase()}` }))),
      draw: () => (
        <>
          {rows.map(({ name, top, lines: some, worth: all, given: won, boxes }) => (
            <g key={name} data-mark={name}>
              <text y={top - 9} className="fill-dash-heading text-[13px] font-semibold">{name}: {plural(some.length, 'line')}</text>
              <text x={width} y={top - 9} textAnchor="end" className="fill-dash-text-secondary text-[13px]">{plain(won)} of {plural(all, 'point')}</text>
              {boxes.map(({ x, y, w, h, points, won: part }, index) => (
                <g key={index}>
                  <rect x={x} y={y} width={w} height={h} rx={2} fill="none" className="stroke-dash-text-muted" />
                  {part > 0 && <rect data-given x={x} y={y} width={(w * part) / points} height={h} rx={2} fill={modelColour(example.model)} />}
                </g>
              ))}
            </g>
          ))}
          <line x2={width} y1={bottom} y2={bottom} className="stroke-dash-border" />
          {width >= NARROW && <text y={bottom + 21} className="fill-dash-heading text-[14px] font-semibold">Together</text>}
          <text x={width < NARROW ? 0 : width} y={bottom + 21} textAnchor={width < NARROW ? 'start' : 'end'} className="fill-dash-heading text-[14px] font-semibold">{result}</text>
        </>
      ),
    }
  }, [groups, example, result])
  return (
    <ResultCard
      title="What does a score of 80 look like?"
      lead={<>One real answer to a task for {example.job.toLowerCase()}, by <KeepTogether>{example.model}</KeepTogether> in <Link to={pageAddress('grades', example.grade, debug)} className={LINK}>{example.run}</Link>. Each box is one line of the checklist. It is as wide as the points that the line is worth, and filled as far as points were given.</>}
      note="We picked this answer because its score is close to 80. Another answer can reach 80 in another way, with more lines met and more lines not met."
      table={{ head: ['Mark', 'Lines', 'Points they are worth', 'Points given'], rows: [...groups.map((group) => [group.name, group.lines.length, group.worth, plain(group.given)]), ['Together', lines, worth, plain(given)]] }}
    >
      <Plot layout={layout} alt={`Boxes for the ${lines} lines of one checklist: ${groups.map((group) => `${group.lines.length} ${group.name.toLowerCase()}`).join(', ')}. Together ${plain(given)} of ${worth} points.`} keys="The lines of one checklist by their mark. Use the arrow keys to go from box to box." />
    </ResultCard>
  )
}
