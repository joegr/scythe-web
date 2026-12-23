/**
 * Practice rounds against the computer (features/26). The team's server starts one on the shared practice service
 * with the team's cards, and hands back a ticket to that round alone; from there this device follows the round
 * directly, as live rounds do (lib/live.ts). The round is a numbered list of what has happened, so a reload, or a
 * look at a card in the middle of it, reads it again from the start and loses nothing. Saving it goes through the
 * team's server, which checks every quote against the card before the round enters the record.
 */
import { api } from './api'
import type { SavedRound } from './round'

export type Side = 'pro' | 'con'
export interface PracticeFormat { name: string; title: string; coin_toss: boolean }
export interface Offer {
  available: boolean
  trouble?: string
  formats?: PracticeFormat[]
  speak?: boolean
  listen?: boolean
  sent_to?: { text: string[]; voice: string | null; speech: string | null }
}
export interface Setup { resolution: string; topic: string | null; format: string; side: Side; first: Side; judge: boolean; speak: boolean; listen: boolean }
/** The round this device is in: where it runs, and the ticket to it. */
export interface Practice { id: string; service: string; ticket: string; setup: Setup }

const KEY = 'scythe:practice'
const DRAFT = 'scythe:practice-draft'

function put(key: string, value: unknown) {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage blocked: it lasts as long as the page */ }
}
function get<T>(key: string): T | null {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null } catch { return null }
}

export const current = () => get<Practice>(KEY)
export const leave = () => { put(KEY, null); put(DRAFT, null) }

/** Words written for a turn and not sent yet, kept through a reload or a look at a card. */
export const draftFor = (turn: number) => { const d = get<{ turn: number; text: string }>(DRAFT); return d?.turn === turn ? d.text : '' }
export const keepDraft = (turn: number, text: string) => put(DRAFT, { turn, text })

export const offer = () => api<Offer>('GET', '/practice')

export async function begin(setup: Setup): Promise<Practice> {
  const { id, service, ticket } = await api<Omit<Practice, 'setup'>>('POST', '/practice', setup)
  const p = { id, service, ticket, setup }
  put(KEY, p)
  return p
}

export async function savePractice(p: Practice, title: string, notes: string): Promise<SavedRound> {
  const saved = await api<SavedRound>('POST', `/practice/${p.id}/save`, { title: title.trim(), notes })
  leave()
  return saved
}

export async function letGo(p: Practice) {
  await api('DELETE', `/practice/${p.id}`)
  leave()
}

// ---------------------------------------------------------------- the round, from the service

export const sideName = (format: string, side: Side) =>
  format === 'pf' ? (side === 'pro' ? 'Pro' : 'Con') : side === 'pro' ? 'Affirmative' : 'Negative'

export interface CardRef { id: number; title: string; cite: string }
export interface Turn { key: string; side: Side; kind: 'speech' | 'question' | 'answer'; name: string; mine: boolean; text: string; done: boolean; cards: CardRef[] }
export interface MyTurn { turn: number; kind: string; ask: string; words: number; listen: boolean }
export interface View {
  begun: boolean
  turns: Turn[]
  waiting: MyTurn | null
  /** What's been made out of the debater's own speech so far, while they speak. */
  heard: string
  over: { stopped: boolean; early: string | null } | null
  decision: { winner: Side | null; reason: string } | null
}
export const fresh: View = { begun: false, turns: [], waiting: null, heard: '', over: null, decision: null }

interface Event {
  seq: number; event: string; id?: string; seat?: string; side?: Side; kind?: string; person?: boolean; text?: string
  cards?: CardRef[]; item?: Record<string, unknown>; turn_id?: number; ask?: string; words?: number; listen?: boolean
  state?: string; error?: string | null; n?: number | null; url?: string
}

/** "CON 1 closing rebuttal" → "closing rebuttal"; "cross-examination: PRO 1 question" → "cross-examination". */
const partOf = (id: string, seat: string) => (id.includes(':') ? id.split(':')[0] : id.slice(seat.length).trim())

/** The round after one more thing has happened in it. */
export function after(v: View, e: Event): View {
  const last = v.turns[v.turns.length - 1]
  const edit = (patch: Partial<Turn>) => ({ ...v, turns: [...v.turns.slice(0, -1), { ...last, ...patch }] })
  switch (e.event) {
    case 'start': return { ...v, begun: true }
    case 'turn': {
      if (e.kind === 'note' || (last && last.key === e.id && !last.done)) return v // a debater's turn is announced again when they answer
      return { ...v, turns: [...v.turns, { key: e.id!, side: e.side!, kind: e.kind as Turn['kind'], name: partOf(e.id!, e.seat!), mine: !!e.person,
        text: '', done: false, cards: [] }] }
    }
    case 'cards': return last?.key === e.id ? edit({ cards: e.cards ?? [] }) : v
    case 'say': return last?.key === e.id && !last.mine ? edit({ text: last.text + e.text }) : v
    case 'your_turn': return { ...v, heard: '', waiting: { turn: e.turn_id!, kind: e.kind!, ask: e.ask ?? '', words: e.words ?? 0, listen: !!e.listen } }
    case 'heard': return { ...v, heard: `${v.heard} ${e.text}`.trim() }
    case 'transcribed': return { ...v, heard: '' }
    case 'answered': return { ...(last?.mine ? edit({ text: e.text ?? '' }) : v), waiting: null, heard: '' }
    case 'item': {
      const x = e.item!
      if (e.kind === 'ballot') return { ...v, decision: { winner: (x.winner as Side | null) ?? null, reason: String(x.reason ?? '') } }
      if (e.kind === 'note' || !last) return v
      return edit({ text: String(x.case_markdown ?? x.text), done: true })
    }
    case 'result': return { ...v, waiting: null, over: { stopped: e.state === 'stopped', early: e.error ?? null } }
    default: return v
  }
}

export class PracticeError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

const headers = (p: Practice, type?: string) => ({ Authorization: `Bearer ${p.ticket}`, ...(type ? { 'Content-Type': type } : {}) })

/** Tell the round something: a turn, a piece of speech, that it should stop. */
export async function tell(p: Practice, what: string, body?: unknown): Promise<void> {
  const sound = body instanceof Int16Array
  let res: Response
  try {
    res = await fetch(`${p.service}/api/debates/${p.id}/${what}`, { method: 'POST',
      headers: headers(p, sound ? 'application/octet-stream' : 'application/json'),
      body: sound ? body as unknown as BodyInit : JSON.stringify(body ?? {}) })
  } catch { throw new PracticeError(0, 'Can’t reach the round. Check your connection and try again.') }
  if (res.ok) return
  if (res.status === 409) throw new PracticeError(409, 'That turn has already been sent.')
  const said = await res.json().catch(() => ({})) as { detail?: unknown }
  throw new PracticeError(res.status, typeof said.detail === 'string' ? said.detail : 'The round didn’t take that. Try again.')
}

/** A sentence as the computer says it. */
export const sound = (p: Practice, n: number) => fetch(`${p.service}/api/debates/${p.id}/audio/${n}`, { headers: headers(p) })

/** Follow the round from its start until it's over ('over') or isn't there ('gone'), picking up again after a lost
 *  connection. `onTrouble` hears whether the service can be reached. */
export async function follow(p: Practice, onEvent: (e: Event) => void, onTrouble: (lost: boolean) => void, signal: AbortSignal): Promise<'over' | 'gone' | 'left'> {
  let next = 0
  let tries = 0
  while (!signal.aborted) {
    try {
      const res = await fetch(`${p.service}/api/debates/${p.id}/events?after=${next}`, { headers: headers(p), signal })
      if ([401, 403, 404].includes(res.status)) return 'gone'
      if (!res.ok || !res.body) throw new Error(String(res.status))
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        let cut
        while ((cut = buffer.indexOf('\n\n')) >= 0) {
          const data = buffer.slice(0, cut).split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n')
          buffer = buffer.slice(cut + 2)
          if (tries) { tries = 0; onTrouble(false) }
          if (!data) continue
          const e = JSON.parse(data) as Event
          if (e.seq >= 0) next = e.seq + 1
          onEvent(e)
          if (e.event === 'result') return 'over'
        }
      }
    } catch { if (signal.aborted) return 'left' }
    if (++tries > 2) onTrouble(true)
    await new Promise((ok) => setTimeout(ok, Math.min(5000, 300 * 2 ** tries)))
  }
  return 'left'
}
