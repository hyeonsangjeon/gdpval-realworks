import { Component, useState, type ReactNode } from 'react'
import { NotLoaded, loadAgain, reloadOnce } from '../lib/reloadOnce'

interface Props {
  children: ReactNode
  /** Where the reader is. A new place is a new try, so the way back leads out of a page that failed. */
  at?: unknown
  /** The message is the title of its page, or stands below the title. */
  heading?: 'h1' | 'h2'
  /** What stands around the message. */
  frame: (message: ReactNode) => ReactNode
}

/** Says so where a page or a part of it cannot be shown, instead of leaving the screen empty. */
export default class Boundary extends Component<Props, { error: Error | null; at: unknown }> {
  state = { error: null as Error | null, at: this.props.at }
  static getDerivedStateFromProps({ at }: Props, state: { at: unknown }) {
    return at === state.at ? null : { error: null, at }
  }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error) {
    // React keeps a failed fetch for good. If the line is back since then, only loading the page again brings the part.
    if (error instanceof NotLoaded) reloadOnce()
  }
  render() {
    const { error } = this.state
    return error ? this.props.frame(<Message error={error} heading={this.props.heading ?? 'h1'} />) : this.props.children
  }
}

function Message({ error, heading: Heading }: { error: Error; heading: 'h1' | 'h2' }) {
  const [tried, setTried] = useState<'no' | 'now' | 'in vain'>('no')
  const again = async () => {
    if (tried === 'now') return
    setTried('now')
    if (!(await loadAgain())) setTried('in vain')
  }
  return (
    <div data-testid="error-boundary" className="max-w-[640px] py-10 md:py-16">
      <div role="alert">
        <Heading className="font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading md:text-[40px]/[1.12]">This page could not be shown</Heading>
        <p className="mt-4 text-base text-dash-text">{error instanceof NotLoaded ? 'A part of it did not arrive. The connection may have dropped.' : 'Something in it went wrong.'}</p>
        {!(error instanceof NotLoaded) && <p className="mt-2 break-words text-[13px] text-dash-text-muted">{error.message}</p>}
      </div>
      <button type="button" onClick={again} className="mt-6 min-h-10 rounded-md border border-dash-border-active bg-dash-card px-4 text-sm font-semibold text-dash-heading hover:bg-dash-card-hover">Try again</button>
      <p role="status" className="mt-3 text-sm text-dash-text">{tried === 'now' ? 'Trying' : tried === 'in vain' ? 'The server does not answer. Is this device online?' : ''}</p>
    </div>
  )
}
