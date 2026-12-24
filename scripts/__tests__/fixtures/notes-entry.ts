// What each note's page fetches, all of them at once: the text of the notes that have files of their own, and every note's charts.
import { notePages } from '../../../src/notes/pages'

export const pages = Object.fromEntries(await Promise.all(Object.entries(notePages).map(async ([slug, load]) => [slug, await load()] as const)))
