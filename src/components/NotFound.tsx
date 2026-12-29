import { Link, useSearchParams } from 'react-router-dom'
import PageFrame, { tabAddress, type TabKey } from './PageFrame'

/** For an address that leads nowhere. `what` says what was looked for. */
export default function NotFound({ what = 'There is no page at this address.', under }: { what?: string; under?: TabKey }) {
  const debug = useSearchParams()[0].get('debug') === '1'
  const link = 'text-dash-accent underline underline-offset-4'
  return (
    <PageFrame under={under} title="Page not found">
      <div data-testid="not-found" className="max-w-[640px] py-10 md:py-16">
        <h1 className="font-serif text-[28px]/[1.15] font-semibold tracking-[-0.3px] text-dash-heading md:text-[40px]/[1.12]">Page not found</h1>
        <p className="mt-4 text-base text-dash-text">{what}</p>
        <p className="mt-6 text-base text-dash-text">
          Go to the <Link to={tabAddress('results', debug)} className={link}>results</Link>, or to the <Link to={tabAddress('runs', debug)} className={link}>list of all runs</Link>.
        </p>
      </div>
    </PageFrame>
  )
}
