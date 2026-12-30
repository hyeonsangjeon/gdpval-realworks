import { useId, useLayoutEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { aboutContent } from '../../data/tooltipTexts'
import { substituteTaskTotal } from '../../lib/textFormat'

/** The window "How to read this". On a phone it takes the whole screen. */
export default function AboutModal({ onClose, totalTasks }: { onClose: () => void; totalTasks: number }) {
  const window = useRef<HTMLDialogElement>(null)
  const title = useId()
  // The browser's own window keeps the keyboard inside and gives the focus back, if it closes before React takes it off the page.
  useLayoutEffect(() => {
    const dialog = window.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={window}
      aria-labelledby={title}
      data-testid="about"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto overscroll-contain bg-dash-modal p-0 text-sm text-dash-text backdrop:bg-black/60 motion-safe:animate-in motion-safe:fade-in sm:m-auto sm:h-fit sm:max-h-[86vh] sm:w-[640px] sm:rounded-md sm:border sm:border-dash-border"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-dash-border bg-dash-modal px-4 py-3 md:px-6">
        <h2 id={title} className="font-serif text-[21px]/[1.25] font-semibold text-dash-heading">{aboutContent.title}</h2>
        <button type="button" onClick={onClose} autoFocus aria-label="Close" className="-mr-2 grid h-10 w-10 shrink-0 place-items-center rounded-md text-dash-text-secondary hover:bg-dash-card-hover hover:text-dash-heading"><X aria-hidden="true" className="h-5 w-5" /></button>
      </header>
      <div className="space-y-6 px-4 pb-8 pt-4 leading-relaxed md:px-6">
        {aboutContent.sections.map(({ heading, ...section }) => (
          <section key={heading}>
            <h3 className="text-base font-semibold text-dash-heading">{heading}</h3>
            {'body' in section && <p className="mt-1.5">{substituteTaskTotal(section.body, totalTasks)}</p>}
            {'words' in section && (
              <dl className="mt-1.5 space-y-2">
                {section.words.map(([word, meaning]) => (
                  <div key={word}>
                    <dt className="inline font-semibold text-dash-heading">{word}: </dt>
                    <dd className="inline">{substituteTaskTotal(meaning, totalTasks)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
        ))}
        <button type="button" onClick={onClose} className="min-h-10 w-full rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Got it</button>
      </div>
    </dialog>
  )
}
