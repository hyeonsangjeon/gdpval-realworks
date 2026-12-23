import { paint, type ChartView, type Role } from '../view'
import { dumbbell } from './dumbbell'
import { px } from './parts'

/**
 * A dumbbell in which what lies between the two dots is a thing of its own:
 * the successes that scored below the pass mark. The line has the colour such
 * tasks have in the whole note, and a key in the legend.
 *
 * The line runs where the form's own line does. Each mark of a dumbbell is the
 * box around its row's two dots with 8 px of air at both ends, so the place of
 * the dots is known from there.
 */
const AIR = 8
const DOT = 6.5

export function dumbbellOfLosses({ lost, ...given }: Parameters<typeof dumbbell>[0] & { lost: { role: Role; name: string } }): ChartView {
  const view = dumbbell(given)
  return {
    ...view,
    legend: [...(view.legend ?? []), { ...lost, shape: 'line' }],
    layout: (width) => {
      const drawing = view.layout(width)
      return {
        ...drawing,
        draw: () => (
          <>
            {drawing.draw()}
            {drawing.marks.map(({ x, y, w = 0, h = 0 }, row) => <path key={row} data-lost d={`M${px(x + AIR + DOT)} ${px(y + h / 2)}H${px(x + w - AIR - DOT)}`} strokeWidth="4" stroke={paint(lost.role)} />)}
          </>
        ),
      }
    },
  }
}
