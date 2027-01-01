import { useCallback } from 'react'
import Plot from '../charts/Plot'
import type { Drawing } from '../charts/view'
import { settle } from './readGrade'

export interface Point { value: number; name: string; colour: string }

const AXIS = 34
/** About how wide a text of 13 px is. */
const wide = (text: string) => text.length * 7.1

/** One average on the line from 0 to 100: filled as published, hollow with 0 for every task without a score, and the other full runs below. */
export default function ScoreLine({ own, range, all, others }: { own: Point; range: number | null; all: number | null; others: readonly Point[] }) {
  const layout = useCallback((width: number): Drawing => {
    const [left, right] = [8, width - 8]
    const x = (value: number) => left + (value / 100) * (right - left)
    const above = [...(all === null ? [] : [all]), own.value].map((value) => ({ value, text: value.toFixed(1) }))
    const tops = settle(above.map(({ value, text }) => ({ x: x(value), width: wide(text) })), width, 6)
    const below = others.map((point) => ({ ...point, text: `${point.name.replace('gpt-', '')} ${point.value.toFixed(1)}` }))
    const places = settle(below.map(({ value, text }) => ({ x: x(value), width: wide(text) })), width)
    const lines = Math.max(0, ...places.map(({ row }) => row + 1))
    const height = AXIS + (lines ? 22 + lines * 17 : 0) + 22
    return {
      height,
      marks: [
        ...(all === null ? [] : [{ x: x(all), y: AXIS, r: 7, value: all.toFixed(2), name: 'With 0 for every task that has no score' }]),
        { x: x(own.value), y: AXIS, r: 7, value: `${own.value.toFixed(2)}${range ? ` ± ${range}` : ''}`, name: `${own.name}, the published average` },
        ...below.map(({ value, name, colour: _colour }) => ({ x: x(value), y: AXIS + 16, r: 6, row: 1, value: value.toFixed(2), name: `${name}, the published average of that run` })),
      ],
      draw: () => (
        <>
          <line x1={left} x2={right} y1={AXIS} y2={AXIS} strokeWidth={2} className="stroke-dash-border" />
          {[0, 25, 50, 75, 100].map((tick) => (
            <g key={tick}>
              <line x1={x(tick)} x2={x(tick)} y1={AXIS - 5} y2={AXIS + 5} className="stroke-dash-border-active" />
              <text x={x(tick)} y={height - 3} textAnchor={tick === 0 ? 'start' : tick === 100 ? 'end' : 'middle'} className="fill-dash-text-muted text-[12px]">{tick}</text>
            </g>
          ))}
          {range && <rect x={x(Math.max(0, own.value - range))} y={AXIS - 7} width={x(Math.min(100, own.value + range)) - x(Math.max(0, own.value - range))} height={14} rx={2} fill={own.colour} fillOpacity={0.28} />}
          {all !== null && <circle cx={x(all)} cy={AXIS} r={6.5} strokeWidth={2.4} stroke={own.colour} className="fill-dash-card" />}
          <circle cx={x(own.value)} cy={AXIS} r={7.5} fill={own.colour} />
          {above.map(({ value, text }, index) => <text key={value} x={tops[index].left + wide(text) / 2} y={16 - tops[index].row * 14} textAnchor="middle" className="fill-dash-heading text-[13px] font-semibold">{text}</text>)}
          {below.map(({ value, name, text, colour }, index) => (
            <g key={name}>
              <path d={`M${x(value) - 5.5} ${AXIS + 21}h11l-5.5 -10z`} fill={colour} />
              <text x={places[index].left + wide(text) / 2} y={AXIS + 36 + places[index].row * 17} textAnchor="middle" className="fill-dash-text-secondary text-[13px]">{text}</text>
            </g>
          ))}
        </>
      ),
    }
  }, [own, range, all, others])
  return <Plot layout={layout} alt={`${own.name} has ${own.value.toFixed(1)} of 100${all === null ? '' : `, or ${all.toFixed(1)} with 0 for every task without a score`}.${others.length ? ` The other full runs: ${others.map(({ name, value }) => `${name} ${value.toFixed(1)}`).join(', ')}.` : ''}`} keys="The averages on a line from 0 to 100. Use the arrow keys to go from one to the next." />
}
