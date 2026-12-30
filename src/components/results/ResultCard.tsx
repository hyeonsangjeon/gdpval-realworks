import { useId, type ReactNode } from 'react'
import KeepTogether from '../charts/KeepTogether'
import { plural } from './readResults'

/** `words` names the columns that hold words. They stand to the left, and all others after the first are numbers. `whole` keeps the short name of a row on one line, and `about` says above the table what is counted in it. */
export interface Table { head: readonly string[]; rows: readonly (readonly ReactNode[])[]; words?: readonly number[]; whole?: boolean; about?: string }

/** One chart with its question above it, what to keep in mind below it, and its numbers one click away. A card that already spells out all of its numbers has no table. The tables of two cards beside each other stand on one line; `close` keeps a table right below its drawing, for two cards of very different height. A link can lead to the `id` of a card. */
export default function ResultCard({ id: place, title, lead, note, table, close = false, children }: { id?: string; title: string; lead: ReactNode; note?: ReactNode; table?: Table; close?: boolean; children: ReactNode }) {
  const id = useId()
  return (
    <section id={place} aria-labelledby={id} data-card className="scroll-mt-20 flex min-w-0 flex-col rounded-md border border-dash-border bg-dash-card px-4 pb-3 pt-4 md:px-6 md:pt-5">
      <h3 id={id} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading text-balance"><KeepTogether>{title}</KeepTogether></h3>
      <p className="mt-1 text-sm text-dash-text-secondary">{lead}</p>
      <div className="mt-4 min-w-0">{children}</div>
      {note && <p className="mt-3 text-sm text-dash-text-muted">{note}</p>}
      {table && <div className={close ? '' : 'mt-auto'}><Numbers table={table} of={title} /></div>}
    </section>
  )
}

/** A table of up to so many rows stands at full height. A longer one scrolls in a window of its own. */
const SHORT = 12

/** The same numbers as the drawing, for a reader who wants to look one up or cannot see the drawing. */
export function Numbers({ table, of }: { table: Table; of: string }) {
  return (
    <details className="group mt-3 border-t border-dash-border-subtle pt-2 text-sm">
      <summary className="w-fit cursor-pointer rounded-sm py-1 text-dash-text-secondary underline-offset-4 hover:text-dash-heading hover:underline">Show the numbers <span className="text-dash-text-muted">({plural(table.rows.length, 'row')})</span><span className="sr-only">: {of}</span></summary>
      {table.about && <p className="mt-1 max-w-[880px] text-dash-text-secondary"><KeepTogether>{table.about}</KeepTogether></p>}
      <div data-numbers className={`mt-2 overflow-auto ${table.rows.length > SHORT ? 'max-h-[440px]' : ''}`} tabIndex={0} role="region" aria-label={`The numbers: ${of}`}>
        <table className="w-full border-collapse text-left text-[13px] tabular-nums sm:text-sm">
          <thead className="sticky top-0 bg-dash-card">
            <tr>{table.head.map((name, index) => <th key={name} scope="col" className={`border-b border-dash-border py-1.5 pr-2 sm:pr-4 font-semibold text-dash-text-secondary ${index && !table.words?.includes(index) ? 'text-right' : ''}`}>{name}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map((row, line) => (
              <tr key={line} className="border-b border-dash-border-subtle last:border-0">
                {row.map((cell, index) => (index === 0
                  ? <th key={index} scope="row" className={`py-1.5 pr-2 sm:pr-4 font-normal text-dash-text ${table.whole ? 'whitespace-nowrap' : ''}`}>{cell}</th>
                  : <td key={index} className={`py-1.5 pr-2 sm:pr-4 text-dash-text ${table.words?.includes(index) ? '' : 'text-right'}`}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

/** The square that stands for a model in a row or a key. */
export const Chip = ({ colour }: { colour: string }) => <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-[2px]" style={{ backgroundColor: colour }} />
