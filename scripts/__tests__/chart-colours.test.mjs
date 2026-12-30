// The colours of the charts, read from the style sheet and measured on the
// colours of the page they stand on. A chart asks for a meaning ("failed"), so
// a colour changed here changes in every note, and has to pass here first.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'

const css = await readFile(new URL('../../src/index.css', import.meta.url), 'utf8')
const blockOf = (selector) => { const start = css.indexOf(`${selector} {`); return css.slice(start, css.indexOf('}', start)) }
const hsl = ([h, s, l]) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  return [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return l / 100 - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1))) })
}
/** Every colour of one theme as red, green and blue from 0 to 1. */
const theme = (selector) => {
  const block = blockOf(selector)
  return {
    ...Object.fromEntries([...block.matchAll(/--dash-([\w-]+): ([\d.]+) ([\d.]+)% ([\d.]+)%;/g)].map(([, name, ...rest]) => [name, hsl(rest.map(Number))])),
    ...Object.fromEntries([...block.matchAll(/--((?:chart|model|score|on-score)-[\w-]+): #([0-9a-f]{6});/g)].map(([, name, hex]) => [name, [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)])),
  }
}
const THEMES = { light: theme(':root'), dark: theme('.dark') }

const linear = (rgb) => rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
const light = (rgb) => { const [r, g, b] = linear(rgb); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (one, other) => { const [low, high] = [light(one), light(other)].sort((a, b) => a - b); return (high + 0.05) / (low + 0.05) }
/** What a reader without red or without green cones gets (Machado, Oliveira and Fernandes 2009, full strength). */
const EYES = {
  all: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'no red': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'no green': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
}
const seen = (rgb, eye) => { const given = linear(rgb); return EYES[eye].map((row) => Math.max(0, Math.min(1, row.reduce((sum, weight, at) => sum + weight * given[at], 0)))) }
const oklab = ([r, g, b]) => {
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const apart = (one, other, eye) => 100 * Math.hypot(...oklab(seen(one, eye)).map((value, at) => value - oklab(seen(other, eye))[at]))

const MEANINGS = ['success', 'failed', 'error', 'a', 'b', 'c']
const PAGES = ['page', 'surface', 'card']
/** What a large area of a colour looks like at `SOFT` strength on the page. */
const SOFT = Number((await readFile(new URL('../../src/components/charts/view.ts', import.meta.url), 'utf8')).match(/export const SOFT = ([\d.]+)/)[1])
const softOn = (colour, page, strength = SOFT) => colour.map((value, at) => value * strength + page[at] * (1 - strength))
/** Success has a strength of its own in each theme, because the dark page nearly swallows it at `SOFT`. */
const SOFT_SUCCESS = Object.fromEntries([['light', ':root'], ['dark', '.dark']].map(([name, selector]) => [name, Number(blockOf(selector).match(/--chart-soft-success: ([\d.]+);/)[1])]))

test('any two meanings can stand side by side, for every reader, in both themes', () => {
  for (const [name, colours] of Object.entries(THEMES)) for (const [index, one] of MEANINGS.entries()) {
    for (const page of PAGES) assert.ok(contrast(colours[`chart-${one}`], colours[page]) >= 3, `${name}: ${one} on ${page} is ${contrast(colours[`chart-${one}`], colours[page]).toFixed(2)}`)
    for (const other of MEANINGS.slice(index + 1)) {
      const pair = [colours[`chart-${one}`], colours[`chart-${other}`]]
      assert.ok(apart(...pair, 'all') >= 15, `${name}: ${one} and ${other} are ${apart(...pair, 'all').toFixed(1)} apart`)
      for (const eye of ['no red', 'no green']) assert.ok(apart(...pair, eye) >= 8, `${name}, ${eye}: ${one} and ${other} are ${apart(...pair, eye).toFixed(1)} apart`)
    }
  }
})

test('a number in a mark can be read on it', () => {
  for (const [name, colours] of Object.entries(THEMES)) {
    for (const role of [...MEANINGS, 'context']) assert.ok(contrast(colours[`chart-on-${role}`], colours[`chart-${role}`]) >= 4.5, `${name}: on ${role}`)
    for (const role of ['less-2', 'context-strong', 'ink']) assert.ok(contrast(colours[`chart-on-${role}`], colours[`chart-${role}`]) >= 4.5, `${name}: on ${role} is ${contrast(colours[`chart-on-${role}`], colours[`chart-${role}`]).toFixed(2)}`)
    for (const [role, step] of [['less', 'less-3'], ['more', 'more-3']]) assert.ok(contrast(colours[`chart-on-${role}`], colours[`chart-${step}`]) >= 4.5, `${name}: on ${role}`)
    const dark = [0.043, 0.043, 0.043]
    for (let step = 0; step < 7; step += 1) {
      const paleInk = name === 'light' ? step >= 5 : step <= 3
      assert.ok(contrast(paleInk ? [1, 1, 1] : dark, colours[`chart-seq-${step}`]) >= 4.5, `${name}: on seq-${step}`)
    }
  }
})

test('more is always further from the page, and less and more are told apart', () => {
  for (const [name, colours] of Object.entries(THEMES)) {
    const away = (token) => contrast(colours[token], colours.page)
    for (let step = 1; step < 7; step += 1) assert.ok(away(`chart-seq-${step}`) > away(`chart-seq-${step - 1}`) * 1.12, `${name}: seq-${step}`)
    for (const arm of ['less', 'more']) {
      assert.ok(away(`chart-${arm}-1`) >= 2 && away(`chart-${arm}-1`) < away(`chart-${arm}-2`) && away(`chart-${arm}-2`) < away(`chart-${arm}-3`), `${name}: ${arm}`)
    }
    for (const step of [1, 2, 3]) for (const eye of Object.keys(EYES)) assert.ok(apart(colours[`chart-less-${step}`], colours[`chart-more-${step}`], eye) >= 15, `${name}, ${eye}: step ${step}`)
  }
})

test('a large area at `SOFT` strength is still seen, still told apart, and can carry a number in the colour of the text', () => {
  for (const [name, colours] of Object.entries(THEMES)) {
    const soft = Object.fromEntries([...MEANINGS, 'context'].map((role) => [role, softOn(colours[`chart-${role}`], colours.page, role === 'success' ? SOFT_SUCCESS[name] : SOFT)]))
    for (const role of MEANINGS) {
      assert.ok(contrast(colours.heading, soft[role]) >= 4.5, `${name}: a number on soft ${role} is ${contrast(colours.heading, soft[role]).toFixed(2)}`)
      assert.ok(apart(soft[role], colours.page, 'all') >= 8, `${name}: soft ${role} is ${apart(soft[role], colours.page, 'all').toFixed(1)} from the page`)
    }
    // Three quarters of a bar must not look empty, nor its key in the legend, and here nothing but the area shows it.
    assert.ok(contrast(soft.success, colours.page) >= (name === 'dark' ? 1.45 : 1.35), `${name}: soft success on the page is ${contrast(soft.success, colours.page).toFixed(2)}`)
    // Success is the one that is drawn like this most, beside the other two at full strength.
    for (const other of ['failed', 'error']) for (const eye of Object.keys(EYES)) assert.ok(apart(soft.success, colours[`chart-${other}`], eye) >= 15, `${name}, ${eye}: soft success and ${other}`)
  }
})

test('the quiet shades step up from the page to the text, and are taken for none of the meanings', () => {
  for (const [name, colours] of Object.entries(THEMES)) {
    const away = (token) => contrast(colours[token], colours.page)
    assert.ok(away('chart-context') * 1.5 < away('chart-context-strong') && away('chart-context-strong') * 1.5 < away('chart-ink'), `${name}: ${['context', 'context-strong', 'ink'].map((role) => away(`chart-${role}`).toFixed(2))}`)
    assert.ok(away('chart-context-strong') >= 3)
    // By colour for everyone who sees it; without red or green the greys are close to some, so such a chart also says it with an outline, a place or a word.
    for (const quiet of ['context', 'context-strong', 'ink']) for (const role of MEANINGS) assert.ok(apart(colours[`chart-${quiet}`], colours[`chart-${role}`], 'all') >= 10, `${name}: ${quiet} and ${role} are ${apart(colours[`chart-${quiet}`], colours[`chart-${role}`], 'all').toFixed(1)} apart`)
  }
})

test('both themes name the same colours, and paper always gets the light ones', () => {
  const names = (colours) => Object.keys(colours).filter((name) => /^chart-(?!ink-|grid|tick)/.test(name)).sort()
  assert.deepEqual(names(THEMES.dark), names(THEMES.light))
  assert.match(css, /@media screen \{\s+\.dark \{/)
})

const MODELS = ['gpt-5-2-chat', 'gpt-5-4', 'gpt-5-4-mini', 'gpt-5-6-sol', 'gpt-6-astra', 'gpt-6-2-astra']

test('every model has a colour of its own, seen on every page colour and told apart by every reader', () => {
  for (const [name, colours] of Object.entries(THEMES)) for (const [index, one] of MODELS.entries()) {
    for (const page of PAGES) assert.ok(contrast(colours[`model-${one}`], colours[page]) >= 3, `${name}: ${one} on ${page} is ${contrast(colours[`model-${one}`], colours[page]).toFixed(2)}`)
    for (const other of MODELS.slice(index + 1)) {
      const pair = [colours[`model-${one}`], colours[`model-${other}`]]
      assert.ok(apart(...pair, 'all') >= 15, `${name}: ${one} and ${other} are ${apart(...pair, 'all').toFixed(1)} apart`)
      for (const eye of ['no red', 'no green']) assert.ok(apart(...pair, eye) >= 8, `${name}, ${eye}: ${one} and ${other} are ${apart(...pair, eye).toFixed(1)} apart`)
    }
  }
})

test('a score in a field can be read, and a higher score is always further from the card', () => {
  for (const [name, colours] of Object.entries(THEMES)) for (let step = 0; step < 6; step += 1) {
    assert.ok(contrast(colours[`on-score-${step}`], colours[`score-${step}`]) >= 4.5, `${name}: on score-${step}`)
    if (step) assert.ok(contrast(colours[`score-${step}`], colours.card) > contrast(colours[`score-${step - 1}`], colours.card) * 1.12, `${name}: score-${step}`)
  }
})

test('text of every strength can be read on the page and on a card', () => {
  for (const [name, colours] of Object.entries(THEMES)) for (const ink of ['heading', 'text', 'text-secondary', 'text-muted', 'text-faint', 'accent', 'good', 'warn', 'bad']) for (const page of PAGES) {
    assert.ok(contrast(colours[ink], colours[page]) >= 4.5, `${name}: ${ink} on ${page} is ${contrast(colours[ink], colours[page]).toFixed(2)}`)
  }
})

test('the outline of a finished task and of a pale bar is seen on the card', async () => {
  const outline = Number((await readFile(new URL('../../src/components/errors/Reasons.tsx', import.meta.url), 'utf8')).match(/export const OUTLINE = ([\d.]+)/)[1])
  for (const [name, colours] of Object.entries(THEMES)) {
    const drawn = contrast(softOn(colours['text-muted'], colours.card, outline), colours.card)
    assert.ok(drawn >= 3, `${name}: a finished task on the card is ${drawn.toFixed(2)}`)
    assert.ok(contrast(colours['chart-success'], colours.card) >= 3, name)
  }
})

test('every reason why a task did not finish has a colour that is seen on the card, told apart by every reader, and taken for no model', async () => {
  const sheet = await readFile(new URL('../../src/components/errors/reasons.css', import.meta.url), 'utf8')
  const { REASONS } = await import('../../src/lib/whyNotFinished.js')
  const why = [...sheet.matchAll(/--why-([a-z]+): #([0-9a-f]{6});/g)].map(([, id, hex]) => [id, [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)])
  const half = why.length / 2
  // "No reason recorded" is drawn hollow, in the colour of the text.
  for (const [at, name] of ['light', 'dark'].entries()) {
    const own = why.slice(at * half, (at + 1) * half)
    assert.deepEqual(own.map(([id]) => id), REASONS.map(({ id }) => id).filter((id) => id !== 'none'), name)
    for (const [index, [one, colour]] of own.entries()) {
      assert.ok(contrast(colour, THEMES[name].card) >= 3, `${name}: ${one} on the card is ${contrast(colour, THEMES[name].card).toFixed(2)}`)
      for (const said of ['success', 'failed', 'error']) assert.ok(apart(colour, THEMES[name][`chart-${said}`], 'all') >= 10, `${name}: ${one} could be taken for ${said}`)
      for (const model of MODELS) assert.ok(apart(colour, THEMES[name][`model-${model}`], 'all') >= 10, `${name}: ${one} could be taken for ${model}, they are ${apart(colour, THEMES[name][`model-${model}`], 'all').toFixed(1)} apart`)
      for (const [other, beside] of own.slice(index + 1)) for (const [eye, least] of [['all', 15], ['no red', 8], ['no green', 8]]) assert.ok(apart(colour, beside, eye) >= least, `${name}, ${eye}: ${one} and ${other} are ${apart(colour, beside, eye).toFixed(1)} apart`)
    }
  }
})
