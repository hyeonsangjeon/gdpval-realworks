import type { ReactNode } from 'react'

/** A part of a page that most readers do not need at first: closed, with what is in it beside its name. */
export default function Fold({ title, more, open, onOpen, children }: { title: string; more: string; open?: string; onOpen?: () => void; children: ReactNode }) {
  return (
    <details data-fold={open} onToggle={(event) => { if (event.currentTarget.open) onOpen?.() }} className="scroll-mt-20 rounded-md border border-dash-border bg-dash-card px-4 py-3 md:px-6">
      <summary className="cursor-pointer rounded-sm"><h2 className="inline font-serif text-[19px]/[1.3] font-semibold text-dash-heading">{title}</h2> <span className="block pl-[15px] text-sm text-dash-text-muted sm:ml-1 sm:inline sm:pl-0">{more}</span></summary>
      <div className="mt-4 pb-2">{children}</div>
    </details>
  )
}
