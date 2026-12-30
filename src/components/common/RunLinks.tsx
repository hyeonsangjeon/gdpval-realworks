import { Link } from 'react-router-dom'
import { pageAddress, useDebug } from '../PageFrame'

/**
 * A sentence in which the id of every run, such as exp042, leads to the page of that run.
 * `above` is for a row of a list that is one link as a whole: these links then lie over it.
 */
export default function RunLinks({ children, above = false }: { children: string; above?: boolean }) {
  const debug = useDebug()
  // Split at a group, every second part is what the group found.
  return (
    <>
      {children.split(/\b(exp\d{3}[a-z]?)\b/).map((part, index) => (index % 2
        ? <Link key={index} data-run-link={part} to={pageAddress('experiments', part, debug)} className={`${above ? 'relative z-10 ' : ''}underline decoration-dash-text-faint decoration-1 underline-offset-[3px] hover:text-dash-accent hover:decoration-dash-accent`}>{part}</Link>
        : part))}
    </>
  )
}
