import { readStored, storedThisVisit, writeStored } from '../lib/storage'

/** The languages of the Field Notes. The rest of the site is English for everyone. */
export const NOTE_LANGUAGES = ['ko', 'en'] as const

export type NoteLanguage = (typeof NOTE_LANGUAGES)[number]

/** Each language by its own name, which is the same whichever one the page is in. */
export const languageNames: Record<NoteLanguage, string> = { ko: '한국어', en: 'English' }

/** `/notes/360-minute-experiment?lang=en` */
export const LANGUAGE_PARAM = 'lang'

const STORAGE_KEY = 'notes-language'

/** 'ko' and 'ko-KR' are Korean, 'en' and 'en-US' are English, and anything else names neither. */
export function parseLanguage(value: string | null | undefined): NoteLanguage | null {
  const language = value?.trim().toLowerCase().split('-')[0]
  return NOTE_LANGUAGES.find((known) => known === language) ?? null
}

/**
 * Which language a note opens in. The address comes first, so that a shared
 * link opens in the language it was shared in. Then what this reader picked
 * before. Then the browser: Korean for a Korean one, English for all others.
 *
 * Back and Forward lead to an address from before the reader's last pick.
 * There the pick comes first (`pickedSince`), or going back would undo it.
 */
export function chooseLanguage({ pickedSince, address, remembered, browser }: {
  pickedSince?: NoteLanguage | null
  address: string | null
  remembered: string | null
  browser: string | undefined
}): NoteLanguage {
  return pickedSince
    ?? parseLanguage(address)
    ?? parseLanguage(remembered)
    ?? (parseLanguage(browser) === 'ko' ? 'ko' : 'en')
}

/** What the reader last picked with the switch. Opening a shared link is not a pick, so it is not kept. */
export const rememberedLanguage = () => readStored(STORAGE_KEY)

/** The same, if it was since the page was loaded. */
export const pickedThisVisit = () => parseLanguage(storedThisVisit(STORAGE_KEY))

export const rememberLanguage = (language: NoteLanguage) => writeStored(STORAGE_KEY, language)

export const browserLanguage = () => navigator.language
