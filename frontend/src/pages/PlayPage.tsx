import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import Words, { Drawn, Strip } from '../components/Words'
import { api } from '../lib/api'
import { mountField } from '../lib/field'
import { addMark, aloud, ends, isWord, LABELS, minutes, nudge, plural, textIn, tidy, wordsIn, type Claim, type Field, type Guess,
  type Label, type Mark, type Marked, type PlayText, type Range, type Seen } from '../lib/play'
import { useUser } from '../lib/session'

const ASK: Record<Label, string> = { underline: 'Underline what matters.', highlight: 'Highlight only what you’d say aloud.', emphasis: 'Emphasize the word or two you’d stress.' }
const YES: Record<Label, string> = { underline: 'Does this matter?', highlight: 'Would you say this aloud?', emphasis: 'Would you stress this?' }
const DRAWN: Record<Label, string> = { underline: 't-u', highlight: 't-hl', emphasis: 't-em' }
const SIZES: [number, string][] = [[1, 'one text'], [2, 'two texts and some guesses'], [Infinity, 'all of it']]

type Job = number | 'guesses' // a claim, by its card, or the guesses
interface Run { jobs: Job[]; at: number; quotes: number; marks: number; answers: number; seconds: number; felled: number[] }
const key = (t: PlayText) => t.claims[0].card

/** The quote game (features/29): find the words that prove a claim before seeing where anyone else cut them, narrow them
 *  down, and say yes or no to Scythe's guesses. The field shows what stands; a run goes through some of it. */
export default function PlayPage() {
  const [field, setField] = useState<Field | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  const [last, setLast] = useState<Run | null>(null)
  const load = useCallback(() => { api<Field>('GET', '/play').then(setField).catch((e) => setError(e.message)) }, [])
  useEffect(load, [load])

  const start = (jobs: Job[]) => { setLast(null); setRun({ jobs, at: 0, quotes: 0, marks: 0, answers: 0, seconds: 0, felled: [] }); scrollTo(0, 0) }
  const stop = (r: Run) => { setRun(null); setField(null); setLast(r); load(); scrollTo(0, 0) }
  const count = useCallback((made: Partial<Run>) => setRun((r) => r && { ...r, quotes: r.quotes + (made.quotes ?? 0), marks: r.marks + (made.marks ?? 0),
    answers: r.answers + (made.answers ?? 0), seconds: r.seconds + (made.seconds ?? 0), felled: [...r.felled, ...(made.felled ?? [])] }), [])
  const next = useCallback(() => { setRun((r) => r && { ...r, at: r.at + 1 }); scrollTo(0, 0) }, [])

  if (run) {
    const job = run.jobs[run.at], more = run.at + 1 < run.jobs.length
    const tally = <><span className="spacer num">{run.quotes + run.marks + run.answers} so far</span><button className="link" onClick={() => stop(run)}>stop here</button></>
    if (job === undefined) return <Finished run={run} done={() => stop(run)} />
    if (job === 'guesses') return <Judge tally={tally} more={more} count={count} next={next} />
    const again = run.at > 0 && field?.texts.some((t) => t.claims.some((c) => c.card === job) && t.claims.some((c) => c.card === run.jobs[run.at - 1]))
    const following = run.jobs[run.at + 1]
    const same = more && !!field?.texts.some((t) => t.claims.some((c) => c.card === job) && t.claims.some((c) => c.card === following))
    return <Find key={job} card={job} tally={tally} again={!!again} button={same ? 'same text, next claim' : more ? 'next' : 'finish'} count={count} next={next} />
  }
  if (error) return <p className="error">{error}</p>
  if (!field) return <p>Looking over the field…</p>
  return <Home field={field} mown={last?.felled ?? []} start={start} />
}

// ---------------------------------------------------------------- the field

function Home({ field, mown, start }: { field: Field; mown: number[]; start: (jobs: Job[]) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [size, setSize] = useState(2)
  const standing = field.texts.filter((t) => t.standing)
  useEffect(() => {
    if (!svg.current || !field.texts.length) return
    // What this run cut still stands until the undertaker gets to it.
    const just = field.texts.filter((t) => !t.standing && t.claims.some((c) => mown.includes(c.card))).map(key)
    const view = mountField(svg.current, field.texts.map((t) => ({ id: key(t), name: t.title, words: t.words, standing: t.standing || just.includes(key(t)) })), { onPick: setPicked })
    view.mow(just)
    return view.stop
  }, [field, mown])
  const claims = (texts: PlayText[]) => texts.flatMap((t) => t.claims.filter((c) => !c.cut).map((c) => c.card))
  const begin = () => {
    const jobs: Job[] = claims(standing.slice(0, size))
    if (size > 1 && field.guesses) jobs.splice(size === 2 ? claims(standing.slice(0, 1)).length : jobs.length, 0, 'guesses')
    start(jobs)
  }
  const text = field.texts.find((t) => key(t) === picked), open = text?.claims.find((c) => !c.cut)
  const { made } = field
  return (
    <div className="stack">
      <section className="gap">
        <h1>{field.waiting ? plural(field.waiting, 'claim needs your quote', 'claims need your quote') : field.texts.length ? 'The field is cut' : 'Nothing to cut yet'}</h1>
        {field.texts.length > 0 && <svg className="field-view" ref={svg} role="group" aria-label="The field: a clump for each text" />}
        <p className="field-caption">
          {text && open ? <><strong>{text.title}</strong>. Find a quote for “{open.tag}” <button className="link" onClick={() => start(claims([text]))}>cut it</button></>
            : text ? <><strong>{text.title}</strong>. You’ve cut every claim here.</>
              : field.waiting ? 'Each clump is a text your team has cut cards from. Find the best quote in it and it’s mown.'
                : field.texts.length ? 'You’ve found a quote for every claim. New cards bring new ones.'
                  : 'The game is made from your team’s own cards: once someone cuts a card from an article, its tag is a claim to prove here.'}
        </p>
      </section>
      {standing.length > 0 && (
        <section className="gap">
          <h2>How much do you want to do?</h2>
          <div className="row">
            {SIZES.map(([n, name]) => <button key={name} className={`link${size === n ? ' on' : ''}`} aria-pressed={size === n} onClick={() => setSize(n)}>{name}</button>)}
          </div>
          <button className="action" onClick={begin}>start</button>
        </section>
      )}
      {field.guesses > 0 && (
        <section className="gap">
          <h2>Only got a minute?</h2>
          <p>{plural(field.guesses, 'guess', 'guesses')} at what to mark. Keep each one or drop it.</p>
          <button className="link" onClick={() => start(['guesses'])}>judge the guesses</button>
        </section>
      )}
      {made.quotes + made.marks + made.kept + made.dropped > 0 && (
        <section className="gap">
          <h2>What you’ve made</h2>
          <p>{plural(made.quotes, 'quote')} in {minutes(made.seconds.find)}, {plural(made.marks, 'mark')} in {minutes(made.seconds.mark)}, and {plural(made.kept + made.dropped, 'guess judged', 'guesses judged')} in {minutes(made.seconds.guess)}.</p>
          <p><Link to="/team">See how far the team is</Link></p>
        </section>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- a round

/** Seconds since this last asked. Five minutes at the most, so a tab left open doesn't count as reading. */
function useClock() {
  const from = useRef(0)
  useEffect(() => { from.current = performance.now() }, [])
  return useCallback(() => {
    const now = performance.now(), s = Math.round(Math.min(now - from.current, 300_000) / 1000)
    from.current = now
    return s
  }, [])
}

/** Keys that work anywhere on the page, but not on a button or link that has its own use for them. */
function useKeys(on: (e: KeyboardEvent) => void) {
  const latest = useRef(on)
  useEffect(() => { latest.current = on })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || (e.key === 'Enter' && (e.target as HTMLElement).closest?.('button, a'))) return
      latest.current(e)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}

function Head({ title, tally }: { title: string; tally: ReactNode }) {
  return <div className="row"><h1>{title}</h1>{tally}</div>
}

interface RoundProps { card: number; tally: ReactNode; again: boolean; button: string; count: (made: Partial<Run>) => void; next: () => void }

/** One claim: find the quote, see everyone's, narrow it. */
function Find({ card, tally, again, button, count, next }: RoundProps) {
  const [claim, setClaim] = useState<Claim | null>(null)
  const [chosen, setChosen] = useState<Range | null>(null) // while dragging
  const [kept, setKept] = useState<Range | null>(null) // when they let go
  const [seen, setSeen] = useState<Seen | null>(null)
  const [quote, setQuote] = useState<Range | null>(null)
  const [cutting, setCutting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lap = useClock()
  useEffect(() => { api<Claim>('GET', `/play/claims/${card}`).then((c) => { setClaim(c); lap() }).catch((e) => setError(e.message)) }, [card, lap])

  const set = (r: Range | null) => { const has = r && r[0] < r[1] ? r : null; setChosen(has); setKept(has) }
  const cut = async (none = false) => {
    if (cutting || (!none && !kept)) return
    setCutting(true); setError(null)
    const seconds = lap()
    if (none) set(null)
    const falling = none || matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900
    try {
      const [s] = await Promise.all([api<Seen>('POST', `/play/claims/${card}/cut`, none ? { none, seconds } : { start_tok: kept![0], end_tok: kept![1], seconds }),
        new Promise((r) => setTimeout(r, falling))])
      count({ quotes: none ? 0 : 1, seconds, felled: [card] })
      setSeen(s)
      scrollTo(0, 0)
    } catch (e) { setError((e as Error).message) }
    setCutting(false)
  }
  useKeys((e) => { if (e.key === 'Enter' && claim && !seen) { e.preventDefault(); cut() } })

  if (!claim) return error ? <section className="gap"><Head title="Find the quote" tally={tally} /><p className="error">{error}</p><button className="link" onClick={next}>skip it</button></section> : <p>Fetching the text…</p>
  if (quote) return <Narrow claim={claim} quote={quote} tally={tally} button={button} count={count} next={next} />
  if (seen) return <Everyone claim={claim} seen={seen} tally={tally} count={count} pick={(r) => { if (r) { setQuote(r); scrollTo(0, 0) } else next() }} />

  const { tokens } = claim, n = chosen ? wordsIn(tokens, chosen) : 0
  const tap = (i: number) => { // a tap moves the nearer edge there; the first one takes the sentence
    if (kept) { const [a, b] = kept; set(Math.abs(i - a) < Math.abs(i - b + 1) ? [i, b] : [a, i + 1]); return }
    const from = Math.max(0, ...claim.sentences.filter((s) => s <= i)), to = claim.sentences.find((s) => s > i) ?? tokens.length
    set(tidy(tokens, [from, to]))
  }
  const arrow = (edge: 'first' | 'last', by: 1 | -1, says: string) => {
    const to = kept && nudge(tokens, kept, edge, by)
    return <button className="link" aria-label={says} disabled={!to || to[0] < 0} onClick={() => to && set(to)}>{by < 0 ? '←' : '→'}</button>
  }
  return (
    <div className="stack">
      <section className="gap">
        <Head title="Find the quote" tally={tally} />
        <p className="claim">{claim.tag}</p>
        <p>{again ? 'Same text, new claim.' : 'Drag across the words that prove it best.'} You’ll see where your teammates cut it after you do.</p>
      </section>
      <section className="gap">
        <Strip tokens={tokens} chosen={chosen} cut={cutting} />
        <Words tokens={tokens} chosen={chosen} label="The text." onDrag={(r) => setChosen(r ?? kept)} onDone={(r) => set(tidy(tokens, r))} onTap={tap} />
        <p>{claim.cite || claim.title}</p>
      </section>
      <section className="gap play-bar">
        {error && <p className="error">{error}</p>}
        <p className="num" role="status">{n ? `${plural(n, 'word')}, ${aloud(n)}.` : 'Nothing chosen yet.'}</p>
        {kept && (
          <div className="row">
            <span className="nudge">First word {arrow('first', -1, 'Start one word earlier')}{arrow('first', 1, 'Start one word later')}</span>
            <span className="nudge">Last word {arrow('last', -1, 'End one word earlier')}{arrow('last', 1, 'End one word later')}</span>
          </div>
        )}
        <div className="row">
          <button className="action" disabled={!kept || cutting} onClick={() => cut()}>cut it</button>
          <button className="link" disabled={cutting} onClick={() => cut(true)}>nothing here proves it</button>
        </div>
      </section>
    </div>
  )
}

/** Where everyone cut it, once you have. Close enough to someone's and it's settled; if not, you choose. */
function Everyone({ claim, seen, tally, count, pick }: { claim: Claim; seen: Seen; tally: ReactNode; count: (made: Partial<Run>) => void; pick: (r: Range | null) => void }) {
  const me = useUser()?.handle
  const lap = useClock()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { tokens } = claim
  const own: Range | null = seen.own && [seen.own.start_tok, seen.own.end_tok]
  const name = (by: string, before: boolean) => (before ? 'you, on the card' : by === me ? 'you' : by || 'the card')
  const all = [...(own ? [{ name: 'you', range: own, choice: { choice: 'own' } }] : []), ...seen.others.map((o) => ({
    name: name(o.by, o.you_before), range: [o.start_tok, o.end_tok] as Range, choice: o.card ? { choice: 'card' } : { choice: 'member', by: o.by } }))]
  const chose = (i: number) => all.filter(({ range: [a, b] }) => i >= a && i < b).length
  const agreed = seen.others.find((o) => o.by === seen.agreed_with), closest = seen.others[0]
  const percent = (share: number) => `${Math.round(share * 100)}%`
  const choose = async (body: object, range: Range | null) => {
    if (busy) return
    setBusy(true); setError(null)
    const seconds = lap()
    try { await api('POST', `/play/claims/${claim.card}/choice`, { ...body, seconds }); count({ seconds }); pick(range) } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  useKeys((e) => { if (e.key === 'Enter' && agreed) { e.preventDefault(); pick(own) } })
  return (
    <div className="stack">
      <section className="gap">
        <Head title={!own ? 'Here’s what was cut' : agreed ? (agreed.share === 1 ? `You and ${name(agreed.by, false)} cut exactly the same words` : `You and ${name(agreed.by, false)} agree`) : closest?.you_before && seen.others.length === 1 ? 'Your card, and your cut now' : 'You cut it differently'} tally={tally} />
        <p className="claim">{claim.tag}</p>
        <p>{!own ? 'Your “nothing here” is kept as an answer too. Would you use any of these?'
          : agreed ? `${agreed.share < 1 ? `Your cuts share ${percent(agreed.share)} of their words, and n` : 'N'}either of you saw the other’s. That settles it: this is the quote.`
            : `${closest?.share ? `The closest shares ${percent(closest.share)} of your words.` : 'None of them share a word with yours.'} Which would you read in a round?`}</p>
      </section>
      <section className="gap">
        <Strip tokens={tokens} count={chose} />
        <p className="words still"><Drawn tokens={tokens} look={(i) => { const n = chose(i); return n ? `by-${Math.min(3, n)}` : 'by-none' }} /></p>
        <p>The thicker the line, the more of you chose that word.</p>
        <ul className="list">
          {all.map((c) => (
            <li key={`${c.name}-${c.range}`} className="who">
              <span><strong>{c.name}</strong>, {plural(wordsIn(tokens, c.range), 'word')}. {ends(tokens, c.range)}</span>
              {!agreed && <button className="link" disabled={busy} aria-label={`choose the cut by ${c.name}`} onClick={() => choose(c.choice, c.range)}>choose</button>}
            </li>
          ))}
        </ul>
      </section>
      <section className="gap play-bar">
        {error && <p className="error">{error}</p>}
        {agreed ? <button className="action" onClick={() => pick(own)}>mark it</button>
          : <button className="link" disabled={busy} onClick={() => choose({ choice: 'neither' }, null)}>none of them</button>}
      </section>
    </div>
  )
}

/** The marks inside the quote, one label at a time. What's left alone was left out on purpose, so they go in together. */
function Narrow({ claim, quote, tally, button, count, next }: { claim: Claim; quote: Range; tally: ReactNode; button: string; count: (made: Partial<Run>) => void; next: () => void }) {
  const tokens = useMemo(() => claim.tokens.slice(...quote), [claim, quote])
  const [at, setAt] = useState(0)
  const [marks, setMarks] = useState<Mark[]>([])
  const [undo, setUndo] = useState<Mark[][]>([])
  const [drag, setDrag] = useState<Range | null>(null)
  const [saved, setSaved] = useState<Marked | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lap = useClock()
  const label = LABELS[at]
  const change = (to: Mark[]) => { setUndo([...undo, marks]); setMarks(to) }
  const add = (r: Range) => { const t = tidy(tokens, r); if (wordsIn(tokens, t)) change(addMark(marks, label, t)) }
  const tap = (i: number) => {
    const hit = marks.find((m) => m.label === label && i >= m.start_tok && i < m.end_tok)
    if (hit) change(marks.filter((m) => m !== hit))
    else if (isWord(tokens[i])) add([i, i + 1])
  }
  const finish = async () => {
    if (busy) return
    setBusy(true); setError(null)
    const seconds = lap()
    try {
      const out = await api<Marked>('POST', `/play/claims/${claim.card}/marks`, { seconds, marks: marks.map((m) => ({ ...m, start_tok: m.start_tok + quote[0], end_tok: m.end_tok + quote[0] })) })
      count({ marks: out.made, seconds })
      setSaved(out)
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  const on = () => (at < 2 ? setAt(at + 1) : finish())
  useKeys((e) => {
    if (saved) { if (e.key === 'Enter') next() } else if ('123'.includes(e.key)) setAt(Number(e.key) - 1)
    else if (e.key === 'Enter') { e.preventDefault(); on() }
  })
  const drawn = (i: number) => LABELS.filter((l) => marks.some((m) => m.label === l && i >= m.start_tok && i < m.end_tok)).map((l) => DRAWN[l]).join(' ')

  if (saved) return (
    <div className="stack">
      <section className="gap">
        <Head title={saved.made ? `${plural(saved.made, 'mark')} on one quote` : 'No marks on this one'} tally={tally} />
        <p className="words still"><Drawn tokens={tokens} look={drawn} /></p>
        <p>{!saved.made ? 'Only the quote is kept.'
          : saved.saved ? <>Nobody had marked this card yet, so yours are on it now. <Link to={`/cards/${claim.card}`}>open the card</Link></>
            : saved.team ? `The card is already marked: ${saved.same ? `${saved.same} of yours ${saved.same === 1 ? 'is' : 'are'} in the same place.` : 'none of yours are in the same place.'} Yours are kept beside it.`
              : 'They’re kept with your cut.'}</p>
      </section>
      <button className="action" autoFocus onClick={next}>{button}</button>
    </div>
  )
  return (
    <div className="stack">
      <section className="gap">
        <Head title="Now narrow it" tally={tally} />
        <p className="claim">{ASK[label]}</p>
        <p>Drag across the words. Tap a mark to take it off.</p>
      </section>
      <Words tokens={tokens} chosen={drag} look={drawn} label="Your quote." onDrag={setDrag} onDone={(r) => { setDrag(null); add(r) }} onTap={tap} />
      <section className="gap play-bar">
        {error && <p className="error">{error}</p>}
        <div className="row" role="group" aria-label="Mark">
          {LABELS.map((l, i) => <button key={l} className={`link${i === at ? ' on' : ''}`} aria-pressed={i === at} onClick={() => setAt(i)}><kbd>{i + 1}</kbd> {l}</button>)}
        </div>
        <div className="row">
          <button className="action" disabled={busy} onClick={on}>{at < 2 ? `next, ${LABELS[at + 1]}` : 'that’s everything'}</button>
          <button className="link" disabled={!undo.length} onClick={() => { setMarks(undo[undo.length - 1]); setUndo(undo.slice(0, -1)) }}>undo</button>
        </div>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------- keep or drop

const WHY: Record<Guess['why'], string> = {
  model: 'Scythe guessed this from the cards your team has marked.',
  paper: 'Scythe read this mark off paper and isn’t sure of it.',
  grammar: 'A guess from the grammar alone, until your team has marked more cards.',
}

function Judge({ tally, more, count, next }: { tally: ReactNode; more: boolean; count: (made: Partial<Run>) => void; next: () => void }) {
  const [list, setList] = useState<Guess[] | null>(null)
  const [at, setAt] = useState(0)
  const [kept, setKept] = useState(0)
  const [moved, setMoved] = useState<Range | null>(null)
  const [drag, setDrag] = useState<Range | null>(null)
  const [said, setSaid] = useState<ReactNode>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lap = useClock()
  useEffect(() => { api<Guess[]>('GET', '/play/guesses').then((g) => { setList(g); lap() }).catch((e) => setError(e.message)) }, [lap])
  const guess = list?.[at]
  const say = async (keep: boolean) => {
    if (!guess || busy) return
    setBusy(true); setError(null)
    const seconds = lap(), { card, label, start_tok, end_tok } = guess
    try {
      await api('POST', '/play/guesses', { card, label, start_tok, end_tok, keep, seconds, ...(keep && moved ? { to_start: moved[0], to_end: moved[1] } : {}) })
      count({ answers: 1, seconds })
      if (keep) setKept(kept + 1)
      setSaid(keep ? <>Kept{moved ? ', with your words' : ''}. It’s on <Link to={`/cards/${card}`}>the card</Link> now.</> : 'Dropped.')
      setAt(at + 1)
    } catch (e) { setError((e as Error).message); if ((e as { status?: number }).status === 409) setAt(at + 1) } // someone else got to it
    setMoved(null); setBusy(false)
  }
  useKeys((e) => { if (e.key === 'Enter') { e.preventDefault(); if (guess) say(true); else if (list) next() } else if (e.key === 'x') say(false) })
  if (!list) return error ? <p className="error">{error}</p> : <p>Looking for something to ask…</p>
  if (!guess) return (
    <div className="stack">
      <section className="gap">
        <Head title={list.length ? `${plural(list.length, 'guess', 'guesses')} judged` : 'No guesses to judge'} tally={tally} />
        {list.length > 0 && <p>You kept {kept} and dropped {list.length - kept}. A dropped guess is worth having too: it shows Scythe what not to mark.</p>}
      </section>
      <button className="action" autoFocus onClick={next}>{more ? 'next' : 'finish'}</button>
    </div>
  )
  const [a, b] = moved ?? [guess.start_tok, guess.end_tok]
  return (
    <div className="stack">
      <section className="gap">
        <Head title={`Keep or drop, ${at + 1} of ${list.length}`} tally={tally} />
        <p className="claim">{YES[guess.label]}</p>
        <p>{WHY[guess.why]} If it’s nearly right, drag across the right words, then keep it.</p>
      </section>
      <section className="gap">
        <Words tokens={guess.tokens} chosen={drag} label={`The card. The guess: ${textIn(guess.tokens, [a, b])}.`} look={(i) => (i >= a && i < b ? 't-suggested guess' : '')}
          onDrag={setDrag} onDone={(r) => { setDrag(null); const t = tidy(guess.tokens, r); if (wordsIn(guess.tokens, t)) setMoved(t) }} />
        <p><strong>{guess.tag}</strong>{guess.cite && <><br />{guess.cite}</>}</p>
      </section>
      <section className="gap play-bar">
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="action" disabled={busy} onClick={() => say(true)}>keep</button>
          <button className="link" disabled={busy} onClick={() => say(false)}><kbd>x</kbd> drop</button>
        </div>
        <p role="status">{said}</p>
      </section>
    </div>
  )
}

function Finished({ run, done }: { run: Run; done: () => void }) {
  const got = [run.quotes && plural(run.quotes, 'quote'), run.marks && plural(run.marks, 'mark'), run.answers && plural(run.answers, 'guess judged', 'guesses judged')].filter(Boolean)
  return (
    <div className="stack">
      <section className="gap">
        <h1>That’s the run</h1>
        <p>{got.length ? `${got.join(', ')}, in ${minutes(run.seconds)}.` : 'Nothing this time.'}</p>
      </section>
      <button className="action" autoFocus onClick={done}>back to the field</button>
    </div>
  )
}
