import { useReducedMotion } from 'framer-motion'
import { Box } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTheme } from '../../../contexts/ThemeContext'
import { STAND_NAMES, blocks, sameBlocks, stands, type StandName } from '../../../notes/charts/blocks'
import { chartText } from '../../../notes/charts/text'
import { useNotes } from '../../../notes/NotesProvider'
import type { BlockColours, BlockScene } from './blockScene'
import ChartControl from './ChartControl'
import { ChartFrame, Legend } from './NoteChart'
import Plot, { Tip } from './Plot'

/** Reads the colours of the page as it is now: the scene has no access to the style sheet. */
const pageColours = (): BlockColours => {
  const style = getComputedStyle(document.documentElement)
  const read = (name: string) => style.getPropertyValue(name).trim()
  return { low: read('--chart-failed'), error: read('--chart-error'), dim: read('--chart-same'), floor: read('--chart-context') }
}

const canDraw = () => {
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return Boolean(context)
  } catch {
    return false
  }
}
/** A big screen, a reader who did not ask for stillness, and no data saver: then the depth comes by itself. */
const comesByItself = () => window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)').matches
  && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/**
 * Every result that got stuck as one block, stacked by experiment or by task:
 * the one picture of the notes that has a third dimension, on the list page
 * only. A flat map stands there first and stays complete without the rest;
 * three.js is asked for 300 px before the picture comes into view, on a wide
 * screen, without reduced motion and without a data saver, and everywhere else
 * at the press of a button.
 */
export default function RunBlocks() {
  const { language } = useNotes()
  const text = chartText[language]
  const { labels, alt } = sameBlocks.words[language]
  const flat = useMemo(() => sameBlocks.flat(language), [language])
  const [stand, setStand] = useState<StandName>('run')
  const [deep, setDeep] = useState<'flat' | 'loading' | 'deep'>('flat')
  const [can, setCan] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!canDraw()) return undefined
    setCan(true)
    if (!comesByItself() || !box.current) return undefined
    // Asked for a little before it comes into view, and never on a page nobody scrolls down.
    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      watcher.disconnect()
      setDeep('loading')
    }, { rootMargin: '300px' })
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [])

  const control = (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChartControl control={{ kind: 'pick', name: labels.how, options: [labels.byRun, labels.byTask] }} value={STAND_NAMES.indexOf(stand)} onChange={(index) => setStand(STAND_NAMES[index])} />
      {can && (
        <button type="button" aria-pressed={deep !== 'flat'} onClick={() => setDeep((now) => (now === 'flat' ? 'loading' : 'flat'))} className="chart-no-print inline-flex min-h-8 items-center gap-1.5 rounded border border-dash-border-active px-2.5 text-[12px] text-dash-text-secondary hover:text-dash-heading aria-pressed:bg-dash-card-active aria-pressed:text-dash-heading">
          <Box className="h-3.5 w-3.5" aria-hidden="true" /> {labels.solid}
        </button>
      )}
    </div>
  )
  return (
    <ChartFrame chart={sameBlocks} table={flat[stand].table} control={control}>
      <div ref={box} className="relative md:min-h-[500px]">
        {/* The flat twin stays in the page: it is what a printer, a small screen and a machine without WebGL get. */}
        <div data-flat className={deep === 'deep' ? 'invisible print:visible' : undefined} aria-hidden={deep === 'deep'}>
          <Plot alt={alt} keys={text.keys} layout={flat[stand].layout} />
        </div>
        {deep !== 'flat' && <Depth stand={stand} alt={alt} flat={flat} onReady={() => setDeep('deep')} onFail={() => { setDeep('flat'); setCan(false) }} />}
      </div>
    </ChartFrame>
  )
}

function Depth({ stand, alt, flat, onReady, onFail }: {
  stand: StandName
  alt: string
  flat: ReturnType<typeof sameBlocks.flat>
  onReady: () => void
  onFail: () => void
}) {
  const { isDark } = useTheme()
  const { language } = useNotes()
  const { labels } = sameBlocks.words[language]
  const still = useReducedMotion() ?? false
  const holder = useRef<HTMLDivElement>(null)
  const names = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<BlockScene | null>(null)
  const [hand, setHand] = useState<{ index: number; x: number; y: number } | null>(null)
  const [width, setWidth] = useState(0)
  const drag = useRef<number | null>(null)
  const floor = useRef(stands[stand].floor)
  floor.current = stands[stand].floor

  useEffect(() => {
    let gone = false
    let made: BlockScene | null = null
    const lost = () => onFail()
    import('./blockScene').then(({ createBlockScene }) => {
      if (gone || !holder.current) return
      made = createBlockScene({
        blocks, still, colours: pageColours(),
        // The names of the rows stand on the page, not in the scene, and follow it.
        onFrame: (toScreen) => {
          const [wide, rows] = floor.current
          names.current?.querySelectorAll<HTMLElement>('[data-row]').forEach((label, row) => {
            const { x, y } = toScreen(wide + 0.35, row + 0.5)
            label.style.transform = `translate(${x}px, ${y}px) translateY(-50%)`
          })
          names.current?.querySelectorAll<HTMLElement>('[data-end]').forEach((label, end) => {
            const { x, y } = toScreen(end ? wide : 0, rows + 0.7)
            label.style.transform = `translate(${x}px, ${y}px) translate(${end ? '-100%' : '0'}, 4px)`
          })
        },
      })
      made.canvas.className = 'block h-full w-full'
      made.canvas.addEventListener('webglcontextlost', lost)
      holder.current.prepend(made.canvas)
      setScene(made)
      onReady()
    }).catch(onFail)
    return () => {
      gone = true
      made?.canvas.removeEventListener('webglcontextlost', lost)
      made?.canvas.remove()
      made?.dispose()
    }
    // One scene for as long as the picture is in depth; what changes is told to it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useLayoutEffect(() => {
    if (!scene || !holder.current) return undefined
    const measure = () => { if (holder.current) { setWidth(holder.current.clientWidth); scene.resize(holder.current.clientWidth, holder.current.clientHeight) } }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(holder.current)
    return () => watcher.disconnect()
  }, [scene])
  useLayoutEffect(() => { scene?.show(stands[stand].stand, stands[stand].floor); setHand(null) }, [scene, stand])
  // After the theme's own effect has changed the class of the page.
  useEffect(() => { const later = requestAnimationFrame(() => scene?.recolour(pageColours())); return () => cancelAnimationFrame(later) }, [scene, isDark])
  useEffect(() => { scene?.pick(hand?.index ?? null) }, [scene, hand])

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!scene) return
    if (drag.current !== null && event.buttons) {
      scene.turnBy((drag.current - event.clientX) * 0.25)
      drag.current = event.clientX
      setHand(null)
      return
    }
    const { left, top } = event.currentTarget.getBoundingClientRect()
    const index = scene.at(event.clientX - left, event.clientY - top)
    setHand(index === null ? null : { index, x: event.clientX - left, y: event.clientY - top })
  }
  const keys = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    scene?.turnBy(event.key === 'ArrowLeft' ? -6 : 6)
  }
  const ends = stand === 'run' ? [labels.first, labels.last] : [labels.often, labels.seldom]
  return (
    <div className="chart-no-print absolute inset-0 flex flex-col">
      {/* The keys to the colours stand in the stage. Above it they would push the page down as soon as the scene is there. */}
      <div className={`flex flex-wrap items-baseline justify-between gap-x-4 ${scene ? '' : 'invisible'}`}>
        <Legend items={flat.legend} />
        <span className="text-[11px] text-dash-text-secondary">{labels.turn}</span>
      </div>
      <div
        ref={holder}
        data-depth={scene ? 'ready' : 'loading'}
        role="group"
        aria-label={labels.turn}
        tabIndex={0}
        className="relative min-h-0 flex-1 cursor-grab select-none active:cursor-grabbing"
        style={{ touchAction: 'pan-y' }}
        onPointerDown={(event) => { drag.current = event.clientX; move(event) }}
        onPointerMove={move}
        onPointerUp={() => { drag.current = null }}
        onPointerLeave={() => { drag.current = null; setHand(null) }}
        onKeyDown={keys}
      >
        <span className="sr-only" role="img" aria-label={alt} />
        <div ref={names} aria-hidden="true" className="pointer-events-none absolute inset-0 text-[11px] text-dash-text-secondary">
          {width >= 600 && flat.rows.map((name) => <span key={name} data-row className="absolute left-0 top-0 whitespace-nowrap">{name}</span>)}
          {width > 0 && ends.map((name) => <span key={name} data-end className="absolute left-0 top-0 whitespace-nowrap">{name}</span>)}
        </div>
        {hand && width > 0 && <Tip mark={{ x: hand.x, y: hand.y - 6, r: 6, ...flat.blockName(hand.index) }} width={width} />}
      </div>
    </div>
  )
}
