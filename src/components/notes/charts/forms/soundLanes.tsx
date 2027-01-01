import { max } from 'd3-array'
import { scaleLinear } from 'd3-scale'
import { PHONE, paint, type ChartView, type Mark } from '../view'
import { TEXT, TICK, headOf, held, px, textWidth } from './parts'

/*
 * Sound files on one axis of time, one lane for each, drawn as what they are:
 * the loudness of every few seconds as a bar on both sides of a middle line, so
 * that a silence is a gap. An upright line stands where somebody said the sound
 * ended. What was heard up to there has the colour `a`, and what was still left
 * after it is gray.
 *
 *   soundLanes({
 *     groups: [{ name: 'New track for drums', lanes: [{ name: 'Drums', seconds: 116.5, loudness: [-57.2, …], ends: [44.3], end: 'model 0:44 · real 1:57', value: …, about: … }] }, …],
 *     block: 10, minutes: [0, 1, 2, 3].map((at) => ({ at, name: `${at} min` })),
 *     words: { heard, rest, claim, wrong }, table,
 *   })
 *
 * - `ends` has one line for each time the file was played. The colour goes up to the last of them.
 * - `wrong` puts a cross behind the name of a lane: what it was taken for was wrong.
 * - A lane without `loudness` is silent: a thin line as long as the clip. Several of them stand close together, and their group has the `end`.
 * - Loudness is in dBFS: 0 is the loudest a file can hold, and FAINT is where a bar has no height any more.
 * - The times stand behind the end of a lane. On a phone they stand over it at the right, and its name at the left.
 */

/** Below the first nothing can be heard next to music. The second is where a bar is highest, a little over the loudest file here. */
const [FAINT, FULL] = [-60, -10]

export interface Lane {
  name?: string
  seconds: number
  loudness?: readonly (number | null)[]
  ends: readonly number[]
  wrong?: boolean
  /** At the right end: what the model said, and what is real. */
  end?: string
  /** What the mark of this lane says. */
  value: string
  about: string
}

/** 116.5 is '1:57'. */
export const clock = (seconds: number) => `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

export function soundLanes({ groups, block, minutes, words, table }: {
  groups: readonly { name: string; end?: string; lanes: readonly Lane[] }[]
  /** How many seconds one bar stands for. */
  block: number
  minutes: readonly { at: number; name: string }[]
  words: { heard: string; rest: string; claim: string; wrong: string }
  table: ChartView['table']
}): ChartView {
  const longest = max(groups.flatMap((group) => group.lanes), (lane) => Math.max(lane.seconds, ...lane.ends)) ?? 1
  return {
    legend: [
      { role: 'a', name: words.heard }, { role: 'context', name: words.rest },
      { name: words.claim, shape: 'tick' }, { name: words.wrong, shape: 'cross' },
    ],
    table,
    layout: (width) => {
      const phone = width < PHONE
      const lanes = groups.flatMap((group) => group.lanes)
      const nameRoom = phone ? 0 : Math.ceil((max(lanes, (lane) => (lane.name ? textWidth(lane.name) + (lane.wrong ? 18 : 0) : 0)) ?? 0) + 14)
      // Beside its lane on a wide screen: every lane leaves room for its own times.
      const perSecond = phone ? (width - 2) / longest : Math.min(...lanes.map((lane) => (width - nameRoom - 2 - (lane.end ? textWidth(lane.end, TICK) + 12 : 0)) / Math.max(lane.seconds, ...lane.ends)))
      const x = (seconds: number) => nameRoom + 1 + seconds * perSecond
      const half = phone ? 13 : 16
      const tall = scaleLinear().domain([FAINT, FULL]).range([0, half]).clamp(true)

      let y = 19
      const placed = groups.map((group, g) => {
        if (g > 0) y += phone ? 12 : 14
        const head = headOf(group.name, phone ? group.end ?? '' : '', width, TICK, phone ? 20 : 22)
        const headAt = y
        y += head.height
        const own = group.lanes.map((lane) => {
          if (!lane.loudness) { const middle = y + 5; y += 11; return { lane, middle, reach: 4, nameAt: 0, under: false } }
          const nameAt = y + 11
          // On a narrow phone the times go under a name that leaves them no room.
          const under = phone && lane.name !== undefined && textWidth(lane.name) + (lane.wrong ? 18 : 0) + textWidth(lane.end ?? '', TICK) + 14 > width
          if (phone && lane.name) y += under ? 34 : 17
          const middle = y + half
          y += 2 * half + (phone ? 9 : 10)
          return { lane, middle, reach: half, nameAt: phone ? nameAt : middle + 4, under }
        })
        return { group, head, headAt, own }
      })
      const floor = y
      const all = placed.flatMap((one) => one.own)

      const wide = block * perSecond
      /** The bars of a lane from one second to another. Between two of them is air; one that the line cuts is cut straight. */
      const bars = (lane: Lane, middle: number, from: number, to: number) => (lane.loudness ?? []).map((loudness, index) => {
        const air = wide * 0.14
        const starts = x(index * block) + air
        const stops = Math.max(starts + 1, x(Math.min(lane.seconds, (index + 1) * block)) - air)
        const [left, right] = [Math.max(starts, x(from)), Math.min(stops, x(to))]
        const high = tall(loudness ?? FAINT)
        if (right - left < 0.3 || high < 0.5) return ''
        const round = Math.min(3, high, (stops - starts) / 2)
        const [r1, r2] = [left === starts ? round : 0, right === stops ? round : 0].map((r) => Math.min(r, right - left))
        const [top, foot] = [px(middle - high), px(middle + high)]
        return `M${px(left + r1)} ${top}H${px(right - r2)}q${px(r2)} 0 ${px(r2)} ${px(r2)}V${px(foot - r2)}q0 ${px(r2)} ${px(-r2)} ${px(r2)}H${px(left + r1)}q${px(-r1)} 0 ${px(-r1)} ${px(-r1)}V${px(top + r1)}q0 ${px(-r1)} ${px(r1)} ${px(-r1)}Z`
      }).join('')

      const marks: Mark[] = all.map(({ lane, middle, reach }, row) => ({
        x: x(0), y: middle - reach, w: x(Math.max(lane.seconds, ...lane.ends)) - x(0) + 1, h: 2 * reach, row, value: lane.value, name: lane.about,
      }))
      return {
        height: Math.ceil(floor + 20),
        marks,
        draw: () => (
          <>
            <g data-back>{minutes.map(({ at }) => <line key={at} x1={px(x(at * 60))} x2={px(x(at * 60))} y1={17} y2={floor} className="stroke-dash-border" />)}</g>
            {[11, floor + 14].map((at) => minutes.map((minute) => <text key={`${at} ${minute.at}`} {...held(x(minute.at * 60), textWidth(minute.name, TICK), width)} y={at} className={TICK}>{minute.name}</text>))}
            {placed.map(({ group, head, headAt, own }, g) => (
              <g key={g}>
                {head.lines.map((line, index) => <text key={index} x={line.x} y={headAt + line.y} textAnchor={line.anchor} className={line.className}>{line.text}</text>)}
                {!phone && group.end && <text x={px(x(max(group.lanes, (lane) => Math.max(lane.seconds, ...lane.ends)) ?? 0) + 11)} y={px((own[0].middle + own[own.length - 1].middle) / 2 + 4)} className={TICK}>{group.end}</text>}
                {own.map(({ lane, middle, reach, nameAt, under }, index) => {
                  const last = Math.max(...lane.ends)
                  return (
                    <g key={index}>
                      {/* The file from its first second to its last, silences too. */}
                      <path d={`M${px(x(0))} ${px(middle)}H${px(x(lane.seconds))}m0 -3v6`} fill="none" stroke={paint('none')} strokeWidth="1" />
                      <path d={bars(lane, middle, 0, last)} fill={paint('a')} />
                      <path d={bars(lane, middle, last, lane.seconds)} fill={paint('context')} />
                      {lane.ends.map((end, asked) => (
                        <g key={asked}>
                          <path d={`M${px(x(end))} ${px(middle - reach - 2)}v${2 * reach + 4}`} fill="none" strokeWidth={lane.loudness ? 5 : 3.5} className="stroke-dash-page" />
                          <path d={`M${px(x(end))} ${px(middle - reach - 2)}v${2 * reach + 4}`} fill="none" strokeWidth="2" className="stroke-dash-heading" />
                        </g>
                      ))}
                      {lane.name && <text x={0} y={px(nameAt)} className={TEXT}>{lane.name}{lane.wrong && <tspan dx="5" className="fill-dash-heading text-[16px] font-semibold">×</tspan>}</text>}
                      {lane.end && (phone
                        ? <text x={under ? 0 : width} y={px(nameAt + (under ? 17 : 0))} textAnchor={under ? 'start' : 'end'} className={TICK}>{lane.end}</text>
                        : <text x={px(x(Math.max(lane.seconds, ...lane.ends)) + 11)} y={px(nameAt)} className={TICK}>{lane.end}</text>)}
                    </g>
                  )
                })}
              </g>
            ))}
          </>
        ),
      }
    },
  }
}
