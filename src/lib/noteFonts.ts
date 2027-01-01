/**
 * The two Korean typefaces of the Notes, from Google. No other page needs them,
 * so the first page of the Notes that is opened asks for them, once.
 */
const FAMILIES = 'family=Gowun+Batang:wght@400;700&family=Noto+Sans+KR:wght@400;500;600&display=swap'

for (const [rel, href, foreign] of [
  ['preconnect', 'https://fonts.gstatic.com', true],
  ['stylesheet', `https://fonts.googleapis.com/css2?${FAMILIES}`, false],
] as const) {
  document.head.append(Object.assign(document.createElement('link'), { rel, href, ...(foreign && { crossOrigin: '' }) }))
}
