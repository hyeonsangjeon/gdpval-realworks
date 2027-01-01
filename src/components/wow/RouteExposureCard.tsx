import { motion } from 'framer-motion'
import { AudioLines } from 'lucide-react'
import { Card, CardContent } from '../ui/card'
import InfoTooltip from '../common/InfoTooltip'
import { tooltipTexts } from '../../data/tooltipTexts'
import { readRouteExposure, formatRouteShare, AUDIO_ROUTE, type RouteComposition } from './routeExposure'

// The reading rule lives in `./routeExposure` — no imports, so a node test can
// run it — and is re-exported here so importers of this card keep one path.
export { readRouteExposure, AUDIO_ROUTE, formatRouteShare } from './routeExposure'
export type {
  RouteComposition,
  RouteExposureReading,
  RouteExposureState,
  RouteRow,
} from './routeExposure'

interface Props {
  composition?: RouteComposition | null
  delay?: number
}

/** The recorded word for each way of reading, in words of the page. */
const HOW_READ: Record<string, string> = { text: 'as text', visual: 'as pictures', formatting: 'by the layout', [AUDIO_ROUTE]: 'by ear', mixed: 'in several ways' }

/**
 * How much of the score rests on the model that listens for the judge.
 *
 * A diagnostic, shaped like the high-magnitude card beside it rather than like
 * the headline cards above: it reports what was graded, not how well. That
 * model's own two tests (a discrimination of 0.00 against clips whose answers
 * were known, and the listening test of 2026-12-22) are the reason this is
 * worth a card at all, and the reason a run that recorded no route says so
 * instead of showing a zero.
 */
export default function RouteExposureCard({ composition, delay = 0 }: Props) {
  const reading = readRouteExposure(composition)
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay }}
    >
      <Card className="bg-card/30 backdrop-blur border-border border-dashed h-full">
        <CardContent className="p-5">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <AudioLines className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground">
              What was judged by ear
            </span>
            <InfoTooltip content={tooltipTexts.wow.routeExposure} position="top" />
            <span className="px-1.5 py-0.5 rounded-md bg-muted/60 border border-border text-xs text-muted-foreground">
              For information
            </span>
          </div>
          {reading.rows.some(({ route, items }) => route === AUDIO_ROUTE && items > 0) && (
            <p className="text-xs text-muted-foreground mb-3">
              A second model listened to the sound for the judge. In our first test its answers about clips were no better
              than guessing. In the test of 2026-12-22 it named 21 of 25 clips with sound rightly, but its tempos and lengths
              did not follow the sound. So read these lines with care.
            </p>
          )}
          <p className="text-2xl font-bold text-foreground leading-none">
            {reading.value}
          </p>
          <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
            {reading.denominator}
          </p>
          {reading.caveat && (
            <p className="text-xs text-dash-warn mt-1 leading-relaxed">
              {reading.caveat}
            </p>
          )}
          {reading.rows.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-muted-foreground mb-1.5">
                How the lines were read, by their share of the points:
              </p>
              <div className="max-w-[420px] space-y-1">
                {reading.rows.filter(({ scoredItems }) => scoredItems > 0).map((row) => (
                  <div
                    key={row.route}
                    className="flex items-baseline justify-between gap-3 text-xs"
                  >
                    <span
                      className={
                        row.route === AUDIO_ROUTE
                          ? 'shrink-0 font-semibold text-dash-warn'
                          : 'shrink-0 text-muted-foreground'
                      }
                    >
                      {HOW_READ[row.route] ?? row.route}
                    </span>
                    <span className="text-right text-muted-foreground tabular-nums">
                      {formatRouteShare(row.scoredMaxShare)} · {row.scoredItems.toLocaleString('en-US')} {row.scoredItems === 1 ? 'line' : 'lines'} ·{' '}
                      {row.tasks} {row.tasks === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
            Counted from the record of each line. It changes no score.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  )
}
