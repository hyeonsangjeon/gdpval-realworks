/**
 * What a browser cuts in half even with `break-keep`: a Korean ending after
 * "%" or ")", which leaves a lone "가" or "에서" on the next line, a name at its
 * hyphen or space ("GPT-" / "5.4", "S&P" / "500"), and a range of line numbers
 * ("L47-" / "L60"). Each of them stays on one line.
 */
const KEEP_TOGETHER = /([^\s(]*[%)][가-힣]+|[A-Za-z]+-[\w.-]*\w|S&P 500|L\d+-L\d+)/

export default function KoreanText({ children }: { children: string }) {
  return (
    <>
      {children.split(KEEP_TOGETHER).map((part, index) => (
        index % 2 === 1 ? <span key={index} className="whitespace-nowrap">{part}</span> : part
      ))}
    </>
  )
}
