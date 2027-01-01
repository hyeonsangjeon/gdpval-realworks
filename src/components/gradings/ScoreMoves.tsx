import { useMemo } from 'react'
import KeepTogether from '../charts/KeepTogether'
import Plot from '../charts/Plot'
import { written, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { plural } from '../results/readResults'
import { useIsMobile } from '../../hooks/useIsMobile'
import { MOVES, PAIRS, ofHundred, partsOf, wrapped, type Change } from './readJudging'
import { daysOfBoth } from './words'

/** Below this width the words stand above their bar, and the two numbers below it. */
const NARROW = 720
/** The columns beside a bar, and about how wide a letter of the small line is. */
const [LEFT, RIGHT, COLUMN, LETTER] = [330, 190, 95, 6.1]
/** From near to far, each with the colour of a number that can be read on it. */
const SHADES = [['--dash-border-subtle', '--dash-heading'], ['--dash-border-active', '--dash-heading'], ['--dash-text-muted', '--dash-card'], ['--dash-heading', '--dash-card']].map((pair) => pair.map((name) => `hsl(var(${name}))`))
const small = 'fill-dash-text-muted text-[12px]'
const strong = 'fill-dash-heading text-[14px] font-semibold tabular-nums'

/** Two gradings of the same answers in each bar: how many scores stayed near, and how many went far. */
export default function ScoreMoves({ changes }: { changes: Change[] }) {
  const phone = useIsMobile()
  const groups = useMemo(() => PAIRS.map((group) => ({
    name: group.name,
    bars: group.pairs.flatMap(({ pair, name, whose }) => { const change = changes.find((one) => one.pair === pair); return change ? [{ ...change, name, when: daysOfBoth(change.days), of: whose(change.answers), parts: partsOf(change), share: ofHundred(change) }] : [] }),
  })), [changes])
  const bars = groups.flatMap((group) => group.bars)
  // Nothing had changed for the first bar, so what it shows is chance.
  const chance = bars[0].share
  const furthest = bars.reduce((most, bar) => (bar.largest > most.largest ? bar : most))
  const layout = useMemo(() => (width: number): Drawing => {
    const narrow = width < NARROW
    const [left, long, thick] = narrow ? [0, width, 20] : [LEFT, width - LEFT - RIGHT, 26]
    let bottom = narrow ? 0 : 18
    const places = groups.map(({ name, bars: some }, at) => {
      const head = bottom + (at ? 26 : 14)
      bottom = head + 12
      const rows = some.map((bar) => {
        const letters = Math.floor((narrow ? width : LEFT - 20) / LETTER)
        const lines = bar.when.length + 2 + bar.of.length <= letters ? [`${bar.when}, ${bar.of}`] : [bar.when, ...wrapped(bar.of, letters)]
        const words = bottom + 13
        const top = narrow ? words + lines.length * 15 + 8 : bottom + 4
        bottom = narrow ? top + thick + 34 : Math.max(top + thick, words + lines.length * 16) + 12
        let x = left
        const boxes = bar.parts.map((count, part) => { const w = (count / bar.answers) * long; const box = { part, count, x, w }; x += w; return box }).filter(({ count }) => count > 0)
        return { ...bar, lines, words, top, boxes }
      })
      return { name, head, rows }
    })
    const drawn = places.flatMap(({ rows }) => rows)
    const [middle, most] = [width - COLUMN, width]
    return {
      height: bottom,
      marks: drawn.flatMap(({ name, top, boxes, answers, when, of }, row) => boxes.map(({ part, count, x, w }) => ({ x, y: top, w, h: thick, row, value: `${count} of ${answers} scores moved by ${MOVES[part]}`, name: `${name}, ${when}, ${of}` }))),
      draw: () => (
        <>
          {!narrow && <><text x={middle} y={12} textAnchor="end" className={small}>In the middle</text><text x={most} y={12} textAnchor="end" className={small}>At most</text></>}
          {places.map(({ name, head }) => <text key={name} y={head} className="fill-dash-heading text-[14px] font-semibold">{name}</text>)}
          {drawn.map(({ pair, name, lines, words, top, boxes, answers, middle: usual, largest }) => (
            <g key={pair} data-pair={pair}>
              <text data-name y={words} className="fill-dash-text text-[13px]">{name}</text>
              {lines.map((line, at) => <text key={line} data-small y={words + 16 + at * 15} className={small}>{line}</text>)}
              {boxes.map(({ part, count, x, w }) => (
                <g key={part}>
                  <rect data-part={part} x={x} y={top} width={Math.max(1, w - 1)} height={thick} fill={SHADES[part][0]} strokeWidth={part ? 0 : 1} className="stroke-dash-border-active" />
                  {w >= 26 && <text x={x + w / 2} y={top + thick / 2 + 4.5} textAnchor="middle" fill={SHADES[part][1]} className="text-[13px] font-semibold tabular-nums">{Math.round((100 * count) / answers)}</text>}
                </g>
              ))}
              {narrow
                ? <text data-moves y={top + thick + 16} className="fill-dash-text-secondary text-[12px]">{usual.toFixed(1)} points in the middle, {largest.toFixed(1)} at most</text>
                : <><text data-moves x={middle} y={top + 18} textAnchor="end" className={strong}>{usual.toFixed(1)}</text><text data-moves x={most} y={top + 18} textAnchor="end" className={strong}>{largest.toFixed(1)}</text></>}
            </g>
          ))}
        </>
      ),
    }
  }, [groups])
  return (
    <ResultCard
      title="How far does one score move?"
      lead="Each bar compares two gradings of the same answers. It shows, of 100 scores, how many went up or down by 2 points or less, and how many went further. Each bar also has the move in the middle and the largest one, in points."
      note={<KeepTogether>{`Chance alone moves a score: when nothing had changed, ${chance?.toFixed(1)} of 100 checklist lines still got another mark. We measured this only for gpt-5.6-sol, on answers of experts. For the other judges it can be more or less. The largest move, by ${furthest.largest.toFixed(1)} points, was for slides whose tables and charts our program had left out before. The bars do not say which score was right.`}</KeepTogether>}
      table={{
        head: ['What was compared', ...(phone ? [] : ['Answers', '2 or less', '2\u00a0to\u00a05', '5 to 10', 'Over 10']), 'Average', 'Other marks', 'Of 100'],
        about: `${phone ? '' : 'The first numbers are how many scores moved by so many points. '}Average is by how many points the average of these answers moved. Other marks are the lines that got another mark, of all lines that give points and that the judge marked both times. For the last pair no record has the lines.`,
        rows: bars.map((bar) => [
          <><KeepTogether>{bar.name}</KeepTogether><span className="block text-dash-text-muted">{bar.when}</span>{!phone && <span className="block text-dash-text-muted"><KeepTogether>{bar.of}</KeepTogether></span>}</>,
          ...(phone ? [] : [bar.answers, ...bar.parts]),
          `${bar.average < 0 ? '−' : '+'}${Math.abs(bar.average).toFixed(1)}`,
          bar.lines === undefined || bar.changed === undefined ? '–' : <span className="whitespace-nowrap">{written(bar.changed)} of {written(bar.lines)}</span>,
          bar.share?.toFixed(1) ?? '–',
        ]),
      }}
    >
      <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-dash-text-secondary"><span>A score moved by</span>{MOVES.map((name, part) => <span key={name} data-key className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden="true" className="h-3 w-3 rounded-[2px] border border-dash-border-active" style={{ backgroundColor: SHADES[part][0] }} />{name}</span>)}</p>
      <Plot layout={layout} alt={`Bars for ${bars.length} pairs of gradings. By 2 points or less moved ${bars.map(({ name, parts, answers }) => `${parts[0]} of ${answers} (${name})`).join(', ')}.`} keys={`The ${plural(bars.length, 'pair')} of gradings. Use the arrow keys to go along a bar and from bar to bar.`} />
    </ResultCard>
  )
}
