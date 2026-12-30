/**
 * Can this page be read at this size and in this theme? Runs inside the page, so
 * it uses nothing from outside itself. It returns what is wrong, by kind:
 * `small` text under 12 pixels, text that reaches `out` of the screen, words in a
 * drawing that lie `over` each other, and `faint` text, under 4.5 to 1 against
 * what is behind it (3 to 1 where the text is large). A box that scrolls by
 * itself may hold more than fits.
 */
export function lookAtPage() {
  const inside = document.documentElement.clientWidth
  const small = [], out = [], over = [], faint = []
  const parse = (colour) => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return [r, g, b, a] }
  const mix = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)]
  const light = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const behind = (node) => {
    const layers = []
    for (let one = node; one; one = one.parentElement) { const colour = parse(getComputedStyle(one).backgroundColor); if (colour[3] > 0) layers.push(colour); if (colour[3] === 1) break }
    return layers.reverse().reduce((under, layer) => mix(layer, under), [255, 255, 255])
  }
  const seen = (node) => { let share = 1; for (let one = node; one; one = one.parentElement) share *= Number(getComputedStyle(one).opacity); return share }
  const scrolls = (node) => { for (let one = node.parentElement; one; one = one.parentElement) if (/auto|scroll/.test(getComputedStyle(one).overflowX)) return true; return false }
  for (const node of document.querySelectorAll('main *')) {
    if (![...node.childNodes].some((child) => child.nodeType === 3 && child.textContent.trim())) continue
    const box = node.getBoundingClientRect()
    if (!box.width || node.closest('.sr-only, option') || node.closest('details:not([open]) > :not(summary)')) continue
    const style = getComputedStyle(node), size = parseFloat(style.fontSize), said = node.textContent.trim().slice(0, 40)
    if (size < 12) small.push(said)
    if ((box.left < -0.5 || box.right > inside + 0.5) && !scrolls(node)) out.push(said)
    const back = behind(node), ink = parse(node instanceof SVGElement ? style.fill : style.color)
    const [one, two] = [light(mix([ink[0], ink[1], ink[2], ink[3] * seen(node)], back)), light(back)]
    const contrast = (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05)
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    // A number on a coloured square of a drawing is checked where the colours are chosen.
    const onColour = node instanceof SVGElement && node.closest('g')?.querySelector('rect')
    if (!onColour && seen(node) > 0 && contrast < (large ? 3 : 4.5)) faint.push(`${said} (${contrast.toFixed(2)})`)
  }
  for (const svg of document.querySelectorAll('main svg')) {
    const texts = [...svg.querySelectorAll('text')].map((node) => ({ words: node.textContent, box: node.getBoundingClientRect() }))
    texts.forEach((one, index) => { for (const other of texts.slice(index + 1)) if (Math.min(one.box.right, other.box.right) - Math.max(one.box.left, other.box.left) > 1 && Math.min(one.box.bottom, other.box.bottom) - Math.max(one.box.top, other.box.top) > 3) over.push(`${one.words} / ${other.words}`) })
  }
  return { sideways: document.documentElement.scrollWidth - inside, small, out, over, faint, dark: document.documentElement.classList.contains('dark') }
}
