import type { NoteLanguage } from '../language'
import { chartText } from './text'

/**
 * The words of a chart, typed so that a number cannot be typed.
 *
 * A text names a number by its slot, `{marchLow}`, and the build puts the
 * number there. No digit may stand in a text, in either language: not 47, not
 * "5점", not "exp013". So a Korean and an English text can only differ in a
 * number if they name different slots, and that does not compile.
 */
type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'

/** The names of the `{slots}` of a text. */
export type Slots<Text extends string> = Text extends `${string}{${infer Slot}}${infer Rest}` ? Slot | Slots<Rest> : never

/** What every chart says. `labels` and `marks` are for the names in the drawing and the line a mark shows. */
export interface ChartWords {
  /** What the reader will see, in plain words. */
  readonly title: string
  /** One sentence: how to read it. */
  readonly description: string
  /** The drawing in words, with its main numbers, for a reader who cannot see it. */
  readonly alt: string
  /** What the chart may not be taken to say. */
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
}

type Known<File> = File extends { numbers: infer Numbers } ? Extract<keyof Numbers, string> : never

/** What is wrong with one text of the Korean: nothing (`never`), or a sentence that says where and what. */
type InKorean<Place extends string, Text extends string, Numbers extends string> =
  Text extends `${string}${Digit}${string}` ? `${Place}: a number is typed, name it by its {slot}`
    : [Exclude<Slots<Text>, Numbers>] extends [never] ? never
      : `${Place}: the build gives no {${Exclude<Slots<Text>, Numbers>}}`

/** The same for the English of that text, which has to name the same numbers. */
type InEnglish<Place extends string, Text extends string, Korean extends string> =
  Text extends `${string}${Digit}${string}` ? `${Place}: a number is typed, name it by its {slot}`
    : | ([Exclude<Slots<Korean>, Slots<Text>>] extends [never] ? never : `${Place}: {${Exclude<Slots<Korean>, Slots<Text>>}} of the Korean is missing`)
      | ([Exclude<Slots<Text>, Slots<Korean>>] extends [never] ? never : `${Place}: {${Exclude<Slots<Text>, Slots<Korean>>}} is not in the Korean`)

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

/** One number as a text prints it: 1177 is '1,177', a date is written the way the language writes it, and 'gpt-5.4' is 'GPT-5.4'. */
export function show(value: number | string, language: NoteLanguage): string {
  if (typeof value === 'number') return value.toLocaleString('en-US')
  const [, year, month, day] = (value.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/) ?? []).map(Number)
  if (!month) return value.replace(/^gpt-/, 'GPT-')
  return day ? chartText[language].day(month, day) : chartText[language].month(year, month)
}

/** A text with its numbers in it. A slot nobody fills is an error, never a gap in the page. */
export function fill(text: string, numbers: Readonly<Record<string, number | string>>, language: NoteLanguage): string {
  return text.replace(/\{([^}]*)\}/g, (_, slot: string) => {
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
