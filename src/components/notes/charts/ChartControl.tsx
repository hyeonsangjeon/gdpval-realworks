import { RotateCcw } from 'lucide-react'
import { useId, useMemo, type KeyboardEvent } from 'react'
import type { Control } from './view'

const pill = 'inline-flex min-h-8 cursor-pointer items-center rounded border border-dash-border-active px-3 py-1 text-[12px]/[1.5] break-keep text-dash-text-secondary hover:text-dash-heading'

/**
 * The one place in a chart where a reader can change something: a few choices,
 * or a place on a scale with a way back. The browser's own radio buttons and
 * range input do the work, so the keys, a screen reader and a finger find what
 * they know. On paper only the choice in force is left.
 */
export default function ChartControl({ control, value, onChange }: { control: Control; value: number; onChange: (value: number) => void }) {
  const id = useId()
  if (control.kind === 'pick') {
    return (
      <div data-chart-control="pick" role="radiogroup" aria-label={control.name} className="flex flex-wrap gap-1.5">
        {control.options.map((option, index) => (
          <label
            key={option}
            className={`${pill} has-[:checked]:border-dash-text-secondary has-[:checked]:bg-dash-card-active has-[:checked]:font-semibold has-[:checked]:text-dash-heading has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-dash-heading ${index === value ? '' : 'chart-no-print'}`}
          >
            <input type="radio" name={id} checked={index === value} onChange={() => onChange(index)} className="sr-only" />
            {option}
          </label>
        ))}
      </div>
    )
  }
  const { name, from, to, start, page, back, says } = control
  const jump = (event: KeyboardEvent) => {
    const step = event.key === 'PageUp' ? page : event.key === 'PageDown' ? -(page ?? 0) : undefined
    if (!step) return
    event.preventDefault()
    onChange(Math.max(from, Math.min(to, value + step)))
  }
  return (
    <div data-chart-control="slide" className="text-[12px]/[1.6] text-dash-text-secondary">
      <label htmlFor={id} className="chart-no-print block">{name}</label>
      <div className="chart-no-print flex flex-wrap items-center gap-x-3 gap-y-1">
        <input
          id={id} type="range" min={from} max={to} step={1} value={value} aria-valuetext={says(value)}
          onChange={(event) => onChange(event.currentTarget.valueAsNumber)} onKeyDown={jump}
          className="chart-slide h-8 min-w-[180px] flex-1 cursor-pointer"
        />
        {/* Not `disabled`: that would take the focus away from whoever has just pressed it, and Tab would begin at the top of the page. */}
        <button type="button" aria-disabled={value === start} onClick={() => { if (value !== start) onChange(start) }} className={`${pill} gap-1.5 aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:text-dash-text-secondary`}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> {back}
        </button>
      </div>
      <Says control={control} value={value} />
    </div>
  )
}

/**
 * The sentence under a scale. It gets a line longer or shorter as the reader
 * moves along, in one font sooner than in another, and nothing on the page may
 * move with it. So every sentence the scale can say lies in the same place,
 * unseen, and the longest of them keeps the room for all.
 */
function Says({ control: { from, to, says }, value }: { control: Extract<Control, { kind: 'slide' }>; value: number }) {
  const all = useMemo(() => [...new Set(Array.from({ length: to - from + 1 }, (_, step) => says(from + step)))], [from, to, says])
  const line = 'col-start-1 row-start-1 text-pretty break-keep'
  return (
    <div className="mt-1 grid text-dash-text">
      <p data-says className={line}>{says(value)}</p>
      {all.map((sentence) => <span key={sentence} aria-hidden="true" className={`${line} invisible`}>{sentence}</span>)}
    </div>
  )
}
