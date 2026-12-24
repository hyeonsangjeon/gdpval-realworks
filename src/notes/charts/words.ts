import { inSlots, written } from '../../components/notes/charts/view'
import type { NoteLanguage } from '../language'
import { chartText } from './text'

/**
 * The words of a chart, typed so that a number cannot be typed.
 *
 * A text names a number by its slot, `{marchLow}`, and the build puts the
 * number there. No digit may stand in a text, in either language: not 47, not
 * "5점", not "exp013", and a name with a digit in it is a slot as well ("S&P
 * {sp500}"). So a Korean and an English text can only differ in a
 * number if they name different slots, and that does not compile. English has
 * one word for one thing and another for many: '{low} {low:task|tasks}'.
 */
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

/** The `{slots}` of a text. */
type Slots<Text extends string> = Text extends `${string}{${infer Slot}}${infer Rest}` ? Slot | Slots<Rest> : never
/** The number a slot is about. `{tasks:task|tasks}` is not the number but the word that goes with it, one or many. */
type Named<Slot extends string> = Slot extends `${infer Name}:${string}|${string}` ? Name : Slot

/** What every chart says. `labels` and `marks` are for the names in the drawing and the line a mark shows. */
export interface ChartWords {
  /** What the reader will see, in plain words: at most 36 Korean letters or 72 English ones, so two lines on a phone. */
  readonly title: string
  /** One or two sentences: how to read it. */
  readonly description: string
  /** The drawing in words, with its main numbers, for a reader who cannot see it. */
  readonly alt: string
  /** What the chart may not be taken to say, in five sentences at most. */
  readonly caption: string
  readonly labels?: Readonly<Record<string, string>>
  /** Texts for one mark. Their slots are filled by the form, not from the chart's numbers. */
  readonly marks?: Readonly<Record<string, string>>
}

/** What the build hands over for one chart. */
export interface ChartFile {
  readonly numbers: Readonly<Record<string, number | string>>
  readonly data: unknown
  readonly sources: readonly string[]
  /** 'own-score' where the chart called a low score of a run before May 17 'failed'. The build writes it, and `common.states` reads it. */
  readonly below?: string
}

type Known<File> = File extends { numbers: infer Numbers } ? Extract<keyof Numbers, string> : never

/** What is wrong with one text of the Korean: nothing (`never`), or a sentence that says where and what. */
type InKorean<Place extends string, Text extends string, Numbers extends string> =
  Text extends `${string}${Digit}${string}` ? `${Place}: a number is typed, name it by its {slot}`
    : [Exclude<Named<Slots<Text>>, Numbers>] extends [never] ? never
      : `${Place}: the build gives no {${Exclude<Named<Slots<Text>>, Numbers>}}`

/** The same for the English of that text, which has to name the same numbers. */
type InEnglish<Place extends string, Text extends string, Korean extends string> =
  Text extends `${string}${Digit}${string}` ? `${Place}: a number is typed, name it by its {slot}`
    : | ([Exclude<Slots<Korean>, Slots<Text>>] extends [never] ? never : `${Place}: {${Exclude<Slots<Korean>, Slots<Text>>}} of the Korean is missing`)
      | ([Exclude<Named<Slots<Text>>, Slots<Korean>>] extends [never] ? never : `${Place}: {${Exclude<Named<Slots<Text>>, Slots<Korean>>}} is not in the Korean`)

type KoreanProblems<Words, Files> = {
  [Id in keyof Words & string]: {
    [Key in keyof Words[Id] & string]: Words[Id][Key] extends string
      ? InKorean<`${Id}.${Key}`, Words[Id][Key], Id extends keyof Files ? Known<Files[Id]> : never>
      : { [Name in keyof Words[Id][Key] & string]: Words[Id][Key][Name] extends string
          ? InKorean<`${Id}.${Key}.${Name}`, Words[Id][Key][Name], Key extends 'marks' ? string : Id extends keyof Files ? Known<Files[Id]> : never>
          : never }[keyof Words[Id][Key] & string]
  }[keyof Words[Id] & string]
}[keyof Words & string]

type EnglishProblems<Words, Korean, Place extends string = ''> = {
  [Key in keyof Words & string]: Key extends keyof Korean
    ? Words[Key] extends string
      ? Korean[Key] extends string ? InEnglish<`${Place}${Key}`, Words[Key], Korean[Key]> : never
      : EnglishProblems<Words[Key], Korean[Key], `${Place}${Key}.`>
    : `${Place}${Key} is not in the Korean`
}[keyof Words & string]

/** Without a problem, nothing more is asked for. With one, the compiler asks for `PROBLEM` and prints what it says. */
type NoProblem<Problem> = [Problem] extends [never] ? unknown : { readonly PROBLEM: Problem }

/** The Korean of a note's charts: one entry for each chart of its file, and no number in any of them. */
export const koreanCharts = <Files>() => <const Words extends { readonly [Id in keyof Files]: ChartWords }>(
  words: Words & NoProblem<KoreanProblems<Words, Files>>,
): Words => words

type SameShape<Korean> = Korean extends string ? string : { readonly [Key in keyof Korean]: SameShape<Korean[Key]> }

/** The English of the same charts: the same entries, and in each text the same numbers as in the Korean. */
export const englishCharts = <Korean>() => <const Words extends SameShape<Korean>>(
  words: Words & NoProblem<EnglishProblems<Words, Korean>>,
): SameShape<Korean> => words as unknown as SameShape<Korean>

/**
 * One number as a text prints it. 1177 is '1,177' and the string '1177' stays
 * as it is, for a year or a number that keeps its zeros ('6.0'). A date is
 * written the way the language writes it: '2026-05-17' is 5월 17일 / May 17,
 * '2026-05' is 2026년 5월 / May 2026, and '--05' is 5월 / May. 'gpt-5.6-sol' is
 * 'GPT-5.6 Sol'.
 */
export function show(value: number | string, language: NoteLanguage): string {
  if (typeof value === 'number') return written(value)
  const text = chartText[language]
  if (/^--\d{2}$/.test(value)) return text.monthAlone(Number(value.slice(2)))
  const [, year, month, day] = (value.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/) ?? []).map(Number)
  if (!month) return value.replace(/^gpt-(?=\d)/, 'GPT-').replace(/-(sol|astra|luna)$/, (_, name: string) => ` ${name.charAt(0).toUpperCase()}${name.slice(1)}`)
  return day ? text.day(month, day) : text.month(year, month)
}

/** A text with its numbers in it. A slot nobody fills is an error, never a gap in the page. */
export function fill(text: string, numbers: Readonly<Record<string, number | string>>, language: NoteLanguage): string {
  return inSlots(text, (slot) => {
    if (!(slot in numbers)) throw new Error(`no number for {${slot}} in: ${text}`)
    return show(numbers[slot], language)
  })
}

/** All the texts of a chart with its numbers in them. `marks` keep their slots: the form fills those. */
export function fillWords<Words extends ChartWords>(words: Words, numbers: ChartFile['numbers'], language: NoteLanguage): Words {
  const each = (value: unknown, key = ''): unknown => (
    key === 'marks' ? value
      : typeof value === 'string' ? fill(value, numbers, language)
        : Object.fromEntries(Object.entries(value as object).map(([name, item]) => [name, each(item, name)]))
  )
  return each(words) as Words
}
