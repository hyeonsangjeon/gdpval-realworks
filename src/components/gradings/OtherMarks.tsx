import { useMemo } from 'react'
import KeepTogether from '../charts/KeepTogether'
import Plot from '../charts/Plot'
import { PHONE, written, type Drawing } from '../charts/view'
import ResultCard from '../results/ResultCard'
import { PAIRS, ofHundred, type Change } from './readJudging'

const BAR = 16

/** How many lines got another mark when the same answers were judged twice, by what was different the second time. */
export default function OtherMarks({ changes }: { changes: Change[] }) {
  const groups = useMemo(() => PAIRS.map((group) => ({ ...group, bars: group.pairs.flatMap(({ pair, name, of }) => { const change = changes.find((one) => one.pair === pair); return change ? [{ ...change, name, whose: of(change.answers), share: ofHundred(change) }] : [] }) })), [changes])
  const bars = groups.flatMap((group) => group.bars)
  // Nothing had changed for the first bar. What it shows is chance, and the others have to be read against it.
  const [chance] = bars
  const [again] = groups
  const layout = useMemo(() => (width: number): Drawing => {
    const phone = width < PHONE
    const left = phone ? 0 : 240
    const scale = (width - left - 40) / (Math.ceil(Math.max(...bars.map(({ share }) => share)) / 5) * 5)
    let bottom = 0
    const places = groups.map(({ name, bars: some }) => {
      const head = bottom + 14
      bottom += 24
      const rows = some.map((bar) => { const words = bottom + 12; const top = phone ? bottom + 32 : bottom + 5; bottom = phone ? top + BAR + 10 : bottom + 38; return { ...bar, words, top } })
      bottom += 8
      return { name, head, rows }
    })
    const drawn = places.flatMap(({ rows }) => rows)
    return {
      height: bottom - 8,
      marks: drawn.map(({ name, whose, share, changed, lines, top }, row) => ({ x: left, y: top, w: share * scale, h: BAR, row, value: `${share.toFixed(1)} of 100 lines`, name: `${name}. ${written(changed)} of ${written(lines)} lines, ${whose}` })),
      draw: () => (
        <>
          {places.map(({ name, head }) => <text key={name} y={head} className="fill-dash-heading text-[13px] font-semibold">{name}</text>)}
          {drawn.map(({ pair, name, whose, share, words, top }) => (
            <g key={pair} data-pair={pair}>
              <text y={words} className="fill-dash-text text-[13px]">{name}</text>
              <text y={words + 15} className="fill-dash-text-muted text-[12px]">{whose}</text>
              <rect data-bar x={left} y={top} width={share * scale} height={BAR} rx={2} className="fill-dash-text-muted" />
              {pair !== chance.pair && <line x1={left + chance.share * scale} x2={left + chance.share * scale} y1={top - 3} y2={top + BAR + 3} strokeWidth={2} className="stroke-dash-heading" />}
              <text x={left + share * scale + 6} y={top + 13} className="fill-dash-heading text-[13px] font-semibold">{share.toFixed(1)}</text>
            </g>
          ))}
        </>
      ),
    }
  }, [groups]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <ResultCard
      title="How often does a line get another mark?"
      lead="Each bar compares two gradings of the same answers: of 100 checklist lines, how many went from one mark to another, for example from met to partly met. The upright line marks the first bar, where nothing had changed."
      note={`Even when nothing had changed, ${chance.share.toFixed(1)} of 100 lines got another mark. That is chance. Much of it cancels out: in the first three bars the averages moved by less than 1 point, and a single score by about 1 point in the middle and ${Math.max(...again.bars.map(({ largest }) => largest)).toFixed(1)} at most. The bars do not say which mark was right.`}
      table={{ head: ['What was compared', 'Lines', 'Changed', 'Of 100', 'Middle move', 'Largest move'], about: 'Only lines count that give points and that the judge marked both times. A move is by how many points the score of one answer went up or down.', rows: bars.map((bar) => [<KeepTogether>{`${bar.name}, ${bar.whose}`}</KeepTogether>, written(bar.lines), written(bar.changed), bar.share.toFixed(1), bar.middle.toFixed(1), bar.largest.toFixed(1)]) }}
    >
      <Plot layout={layout} alt={`Bars for ${bars.length} pairs of gradings. Of 100 lines got another mark: ${bars.map(({ name, share }) => `${share.toFixed(1)} (${name})`).join(', ')}.`} keys="The pairs of gradings. Use the arrow keys to go from bar to bar." />
    </ResultCard>
  )
}
