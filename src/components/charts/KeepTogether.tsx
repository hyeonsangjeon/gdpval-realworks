/**
 * What a browser cuts in half even with `break-keep`: a Korean ending after
 * "%" or ")", which leaves a lone "가" or "에서" on the next line, a name at its
 * hyphen or space ("GPT-" / "5.4", "S&P" / "500"), a date ("2026-12-" / "22"),
 * and a range of line numbers ("L47-" / "L60"). Each of them stays on one line.
 * \uAC00-\uD7A3 is every Korean syllable, so in English only the names, the
 * dates and the ranges are left.
 */
const KEEP_TOGETHER = /([^\s(]*[%)][\uAC00-\uD7A3]+|[A-Za-z]+-[\w.-]*\w|S&P 500|\d{4}-\d{2}-\d{2}|L\d+-L\d+)/

export default function KeepTogether({ children }: { children: string }) {
  return (
    <>
      {children.split(KEEP_TOGETHER).map((part, index) => (
        index % 2 === 1 ? <span key={index} className="whitespace-nowrap">{part}</span> : part
      ))}
    </>
  )
}
