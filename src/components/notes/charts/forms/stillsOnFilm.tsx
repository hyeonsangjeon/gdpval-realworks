import { scaleLinear } from 'd3-scale'
import { PHONE, paint, type ChartView, type Mark, type State } from '../view'
import { Boxes, legendOf, type Box } from './looks'
import { STRONG, TICK, boxPath, headOf, held, px, textWidth, type Part } from './parts'

/*
 * A film as a band of time, and below it the stills taken from it, each under
 * the time printed on it. A line leads from every still up to the moment its
 * picture really comes from.
 *
 *   stillsOnFilm({
 *     films: [{
 *       name: 'An ad of 15 seconds', end: '…', seconds: 15, ticks: [{ at: 0, name: '0 s' }, …],
 *       stretches: [{ from: 0, to: 0.9, text: '–' }, …],       // what is on screen, one after the other
 *       full: [0, 2, 4, …],                                    // where the file holds a full picture
 *       stills: [{ printed: 1.25, shown: 0, text: '–', fits: false, value: '…', about: '…' }, …],
 *     }, …],
 *     fits: { role: 'b', look: 'soft', name: … }, misses: { role: 'ink', look: 'outline', name: … }, words: { full: 'a full picture' }, table,
 *   })
 *
 * - The stills stand where their printed time is on the axis of the band, so a
 *   still that fits has an upright line, or nearly.
 * - `text` is what can be read on the band and on the still: a sign or a number,
 *   short enough for a still on a phone.
 * - Every other stretch of the band is a little stronger, so that a change is
 *   seen where the text has no room.
 */

export interface Still { printed: number; shown: number; text: string; fits: boolean; value: string; about: string }

export function stillsOnFilm({ films, fits, misses, words, table }: {
  films: readonly {
    name: string
    /** At the right of the name. */
    end: string
    seconds: number
    ticks: readonly { at: number; name: string }[]
    stretches: readonly { from: number; to: number; text: string }[]
    full: readonly number[]
    stills: readonly Still[]
  }[]
  /** Its colour is that of the band too. */
  fits: Part
  misses: State
  words: { full: string }
  table: ChartView['table']
}): ChartView {
  return {
    legend: [...legendOf([fits, misses]), { name: words.full, shape: 'tick' }],
    table,
    layout: (width) => {
      const phone = width < PHONE
      const [band, gap] = phone ? [22, 62] : [26, 70]
      let y = 0
      const placed = films.map((film, f) => {
        if (f) y += 26
        const head = headOf(film.name, film.end, width, TICK, 20)
        const headAt = y
        y += head.height + 4
        // Half a still stands left of the first moment, so that each has its middle under its printed time.
        const pitch = (width / (film.seconds + (film.stills[1].printed - film.stills[0].printed))) * (film.stills[1].printed - film.stills[0].printed)
        const wide = pitch * (phone ? 0.84 : 0.8)
        const tall = Math.max(18, wide * 0.5625)
        const x = scaleLinear().domain([0, film.seconds]).range([wide / 2 + 1, width - 1])
        const bandAt = y
        y += band
        const stillsAt = y + gap
        y = stillsAt + tall
        const axisAt = y + 16
        y += 22
        return { film, head, headAt, wide, tall, x, bandAt, stillsAt, axisAt }
      })
      return {
        height: Math.ceil(y),
        marks: placed.flatMap(({ film, wide, tall, x, bandAt, stillsAt }, row) => film.stills.map((still): Mark => ({
          x: x(still.printed) - wide / 2, y: stillsAt, w: wide, h: tall, row, value: still.value, name: still.about,
          trace: `M${px(x(still.printed))} ${px(stillsAt)}L${px(x(still.shown))} ${px(bandAt + band + 5)}V${px(bandAt)}`,
        }))),
        draw: () => placed.map(({ film, head, headAt, wide, tall, x, bandAt, stillsAt, axisAt }, f) => {
          const boxOf = (still: Still): Box => ({ x: x(still.printed) - wide / 2, y: stillsAt, w: wide, h: tall })
          return (
            <g key={f}>
              {head.lines.map((line, index) => <text key={index} x={line.x} y={headAt + line.y} textAnchor={line.anchor} className={line.className}>{line.text}</text>)}
              {film.stretches.map(({ from, to, text }, index) => (
                <g key={index}>
                  <path d={boxPath(px(x(from) + (from ? 0.75 : 0)), px(bandAt), px(Math.max(0.5, x(to) - x(from) - (from ? 0.75 : 0))), band)} fill={paint(fits.role)} fillOpacity={index % 2 ? 0.42 : 0.2} />
                  {textWidth(text, STRONG) + 4 <= x(to) - x(from) && <text x={px((x(from) + x(to)) / 2)} y={px(bandAt + band / 2 + 4.5)} textAnchor="middle" className={STRONG}>{text}</text>}
                </g>
              ))}
              {/* The moments of the full pictures, on the lower edge of the band. */}
              <path d={film.full.map((at) => `M${px(x(at))} ${px(bandAt + band - 5)}v10`).join('')} fill="none" strokeWidth="2.5" className="stroke-dash-heading" />
              <path d={film.stills.map((still) => `M${px(x(still.printed))} ${px(stillsAt - 1)}L${px(x(still.shown))} ${px(bandAt + band + 6)}`).join('')} fill="none" stroke={paint('none')} strokeWidth="1.25" />
              {[fits, misses].map((state, kind) => {
                const own = film.stills.filter((still) => still.fits === (kind === 0))
                return (
                  <g key={kind}>
                    <Boxes state={state} boxes={own.map(boxOf)} />
                    {own.map((still) => <text key={still.printed} x={px(x(still.printed))} y={px(stillsAt + tall / 2 + 4.5)} textAnchor="middle" className={STRONG}>{still.text}</text>)}
                  </g>
                )
              })}
              {film.ticks.map(({ at, name }) => (
                <g key={at}>
                  <path d={`M${px(x(at))} ${px(axisAt - 13)}v4`} fill="none" className="stroke-dash-text-secondary" />
                  <text {...held(x(at), textWidth(name, TICK), width)} y={axisAt + 2} className={TICK}>{name}</text>
                </g>
              ))}
            </g>
          )
        }),
      }
    },
  }
}
