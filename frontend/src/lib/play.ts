/** The quote game (features/29): what the server says about it, and the arithmetic of a cut. A cut, a mark and a guess
 *  are all stretches of the server's own words (its tokens), so what a member drags across is a span as it stands. */

export interface Token { i: number; text: string; ws: string }
/** From one token up to, but not including, another. */
export type Range = [number, number]
export type Label = 'underline' | 'highlight' | 'emphasis'
export interface Mark { label: Label; start_tok: number; end_tok: number }

export interface PlayText { source: number; title: string; cite: string; words: number; standing: boolean; claims: { card: number; tag: string; cut: boolean }[] }
export interface Field {
  texts: PlayText[]; waiting: number; guesses: number
  made: { quotes: number; marks: number; kept: number; dropped: number; finished: number; seconds: { find: number; mark: number; guess: number } }
}
export interface Claim { card: number; tag: string; cite: string; source: number; title: string; tokens: Token[]; sentences: number[]; others: number }
export interface Cut { by: string; card: boolean; you_before: boolean; start_tok: number; end_tok: number; share: number }
export interface Seen { own: { start_tok: number; end_tok: number } | null; others: Cut[]; agreed_with: string | null; settled: boolean; agree: number }
export interface Marked { made: number; team: number; same: number; saved: boolean }
export interface Guess { card: number; tag: string; cite: string; tokens: Token[]; label: Label; start_tok: number; end_tok: number; why: 'model' | 'paper' | 'grammar' }
export interface TeamPlay {
  claims: { card: number; tag: string; people: number; settled: boolean; agree: number; on_card: boolean }[]
  settled: number; learning_from: number; teach_from: number; taught: boolean
}

export const LABELS: Label[] = ['underline', 'highlight', 'emphasis']
const ALOUD = 150 // words a minute

export const isWord = (t: Token) => /[\p{L}\p{N}]/u.test(t.text)
export const wordsIn = (tokens: Token[], [a, b]: Range) => tokens.slice(a, b).filter(isWord).length
export const textIn = (tokens: Token[], [a, b]: Range) => tokens.slice(a, b).map((t) => t.text + t.ws).join('').replace(/\s+/g, ' ').trim()
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const aloud = (words: number) => `about ${plural(Math.max(1, Math.round((words / ALOUD) * 60)), 'second')} aloud`
export const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`

/** How a long quote starts and ends. */
export function ends(tokens: Token[], [a, b]: Range): string {
  if (wordsIn(tokens, [a, b]) <= 14) return textIn(tokens, [a, b])
  let i = b, left = 5
  while (i > a && left) if (isWord(tokens[--i])) left--
  return `${textIn(tokens, [a, a + 6])} … ${textIn(tokens, [i, b])}`
}

/** A drag, without the spaces and the stray punctuation at its edges. */
export function tidy(tokens: Token[], [a, b]: Range): Range {
  while (a < b && !isWord(tokens[a]) && !/[“‘("']/.test(tokens[a].text)) a++
  while (b > a && !tokens[b - 1].text.trim()) b--
  return [a, b]
}

/** One edge of a cut moved a word: over punctuation, never past the text or the other edge. */
export function nudge(tokens: Token[], [a, b]: Range, edge: 'first' | 'last', by: 1 | -1): Range {
  if (edge === 'first') { do a += by; while (a > 0 && a < b && !isWord(tokens[a])) }
  else { do b += by; while (b > a && b < tokens.length && !isWord(tokens[b - 1])) }
  return a >= 0 && b <= tokens.length && a < b ? [a, b] : [-1, -1]
}

/** The mark added to those of its label, joined with any it touches, as on a card. */
export function addMark(marks: Mark[], label: Label, [a, b]: Range): Mark[] {
  const touching = marks.filter((m) => m.label === label && m.start_tok <= b && m.end_tok >= a)
  return [...marks.filter((m) => !touching.includes(m)),
    { label, start_tok: Math.min(a, ...touching.map((m) => m.start_tok)), end_tok: Math.max(b, ...touching.map((m) => m.end_tok)) }]
}
