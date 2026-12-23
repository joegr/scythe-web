import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import ReadLines from '../components/ReadLines'
import {
  after, begin, current, draftFor, follow, fresh, keepDraft, leave, letGo, offer, savePractice, sideName, sound, tell,
  type MyTurn, type Offer, type Practice, type Side, type Turn, type View,
} from '../lib/practice'
import type { SavedRound } from '../lib/round'
import { Mic, Player } from '../lib/speech'
import { useTopic } from '../lib/topic'

/** Practice rounds against the computer (features/26): setting one up, debating it, and saving it. */
export default function PracticePage() {
  const [round, setRound] = useState<Practice | null>(current)
  const [player] = useState(() => new Player())
  useEffect(() => () => player.stop(), [player])
  return round ? <InRound key={round.id} p={round} player={player} onDone={() => setRound(null)} /> : <Setup player={player} onStart={setRound} />
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)

// ---------------------------------------------------------------- setting a round up

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <h3>{label}</h3>
      <div className="row">
        {options.map(([v, name]) => <button key={v} className={`link${v === value ? ' on' : ''}`} aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
      </div>
    </div>
  )
}

function Setup({ player, onStart }: { player: Player; onStart: (p: Practice) => void }) {
  const { current: topic, choose } = useTopic()
  const [o, setOffer] = useState<Offer | null>(null)
  const [format, setFormat] = useState('ld')
  const [side, setSide] = useState<Side>('pro')
  const [first, setFirst] = useState<Side>('pro')
  const [judge, setJudge] = useState(true)
  const [aloud, setAloud] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { offer().then(setOffer).catch((e) => setError((e as Error).message)) }, [])

  if (error && !o) return <p className="error">{error}</p>
  if (!o) return null
  if (!o.available || o.trouble) return (
    <section className="stack">
      <h2>Practice round</h2>
      <p>{o.trouble ?? 'Practice rounds aren’t set up for your team.'}</p>
      <div className="row"><Link className="link" to="/timer">back to the timer</Link></div>
    </section>
  )

  const go = async () => {
    setBusy(true); setError(null)
    try {
      if (aloud && o.speak) await player.unlock().catch(() => {}) // from this click, or the browser keeps quiet
      onStart(await begin({ resolution: topic!.resolution, topic: topic!.slug, format, side, first: format === 'pf' ? first : 'pro', judge,
        speak: aloud && !!o.speak, listen: !!o.listen }))
    } catch (e) { setError((e as Error).message); setBusy(false) }
  }
  const goes = listed(o.sent_to?.text ?? [])
  return (
    <section className="stack">
      <div className="gap">
        <h2>Practice round</h2>
        <p>Debate the computer. It argues from your team’s own cards, and you answer it.</p>
      </div>
      <div>
        <h3>Resolution</h3>
        <p>{topic ? topic.resolution : 'Choose the resolution to debate.'}</p>
        <div className="row"><button className="link" onClick={() => void choose().catch(() => {})}>{topic ? 'choose another' : 'choose a resolution'}</button></div>
      </div>
      <Choice label="Format" value={format} options={(o.formats ?? []).map((f) => [f.name, capital(f.title)] as [string, string])} onChange={setFormat} />
      <Choice label="Your side" value={side} options={(['pro', 'con'] as Side[]).map((s) => [s, sideName(format, s)])} onChange={setSide} />
      {format === 'pf' && <Choice label="Who speaks first" value={first} options={[['pro', 'Pro'], ['con', 'Con']]} onChange={setFirst} />}
      <div className="gap">
        <label className="check"><input type="checkbox" checked={judge} onChange={(e) => setJudge(e.target.checked)} /> The computer judges the round at the end</label>
        {o.speak && <label className="check"><input type="checkbox" checked={aloud} onChange={(e) => setAloud(e.target.checked)} /> Hear the computer’s speeches</label>}
      </div>
      <p className="note">Starting sends the resolution and the team’s cards that fit it to Scythe’s practice service, and what you say in the round
        goes there too.{goes && ` ${goes} writes the computer’s side from them.`}{o.listen && o.sent_to?.voice && ` ${o.sent_to.voice} writes down what you say aloud.`}
        {' '}The service keeps the round only until you save it or let it go.</p>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="action" disabled={busy || !topic} onClick={go}>{busy ? 'starting…' : 'start the round'}</button>
        <Link className="link" to="/timer">back to the timer</Link>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- the round

function InRound({ p, player, onDone }: { p: Practice; player: Player; onDone: () => void }) {
  const [v, setView] = useState<View>(fresh)
  const [lost, setLost] = useState(false)
  const [gone, setGone] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [spoken, setSpoken] = useState<{ text: string; n: number }>({ text: '', n: 0 })

  useEffect(() => {
    const ctl = new AbortController()
    const joined = Date.now() / 1000
    setView(fresh)
    void follow(p, (e) => {
      if (ctl.signal.aborted) return
      setView((x) => after(x, e))
      if (e.event === 'transcribed') setSpoken((s) => ({ text: e.text ?? '', n: s.n + 1 }))
      const at = (e as { at?: number }).at ?? 0
      if (e.event === 'audio' && at >= joined - 3) player.add(() => sound(p, e.n!), () => void tell(p, 'played', { n: e.n }).catch(() => {}))
    }, setLost, ctl.signal).then((how) => { if (how === 'gone') setGone(true) })
    return () => ctl.abort()
  }, [p, player])

  // Once the computer's last sentence is written, the newest words are kept in view, if the debater was at the foot.
  const foot = useRef<HTMLDivElement>(null)
  const last = v.turns[v.turns.length - 1]
  useEffect(() => {
    if (window.innerHeight + window.scrollY > document.body.scrollHeight - 240) foot.current?.scrollIntoView({ block: 'end' })
  }, [v.turns.length, last?.text.length, v.waiting?.turn])

  if (gone && !v.over) return (
    <section className="stack">
      <h2>That round isn’t there any more</h2>
      <p>It was saved or let go, or it was left too long.</p>
      <div className="row"><button className="action" onClick={() => { leave(); onDone() }}>start another</button></div>
    </section>
  )

  const fmt = p.setup.format
  const status = v.over ? null : lost ? 'Can’t reach the round. Trying again…'
    : v.waiting ? null
      : !last ? 'Getting ready…'
        : last.done || last.mine ? 'The computer is thinking…'
          : last.text ? 'The computer is speaking.' : 'The computer is reading its cards…'
  return (
    <section className="stack">
      <div className="gap">
        <h2>Practice round</h2>
        <p>{p.setup.resolution}</p>
        <p>You are the {sideName(fmt, p.setup.side)}.</p>
      </div>
      {v.turns.map((t, i) => <Said key={i} t={t} before={v.turns[i - 1]} format={fmt} />)}
      <p role="status" aria-live="polite" className="practice-status">{status}</p>
      {v.waiting && last && <Mine key={v.waiting.turn} p={p} w={v.waiting} t={last} heard={v.heard} spoken={spoken} player={player} />}
      {!v.over && (
        <div className="row">
          <button className="link" disabled={stopping} onClick={() => {
            setStopping(true); setError(null)
            tell(p, 'stop').catch((e) => { setError((e as Error).message); setStopping(false) })
          }}>{stopping ? 'ending…' : 'end the round'}</button>
        </div>
      )}
      {error && <p className="error">{error}</p>}
      {v.over && <Over p={p} v={v} onDone={onDone} />}
      <div ref={foot} />
    </section>
  )
}

/** One turn as it's said, and once it's finished with its quotes underlined, each opening its card. */
function Said({ t, before, format }: { t: Turn; before?: Turn; format: string }) {
  if (!t.text) return null
  const who = `${sideName(format, t.side)}${t.mine ? ' (you)' : ''}`
  const speech = t.kind === 'speech'
  return (
    <article className="gap practice-turn">
      {speech ? <h3>{who}: {t.name}</h3> : before?.name !== t.name && <h3>{capital(t.name)}</h3>}
      {!speech && <p><strong>{who} {t.kind === 'question' ? 'asks' : 'answers'}</strong></p>}
      <ReadLines text={t.text} />
    </article>
  )
}

const words = (text: string) => (text.match(/\S+/g) ?? []).length

/** The debater's turn: typed, or spoken where the practice service can write it down. */
function Mine({ p, w, t, heard, spoken, player }: { p: Practice; w: MyTurn; t: Turn; heard: string; spoken: { text: string; n: number }; player: Player }) {
  const [text, setText] = useState(() => draftFor(w.turn))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mic, setMic] = useState<'off' | 'on' | 'writing'>('off')
  const micRef = useRef<Mic | null>(null)
  const uploads = useRef<Promise<void>>(Promise.resolve())
  const write = useCallback((s: string) => { setText(s); keepDraft(w.turn, s) }, [w.turn])
  useEffect(() => () => { void micRef.current?.stop() }, [])

  // What was said aloud, written down, goes after anything already typed.
  const since = useRef(spoken.n)
  useEffect(() => {
    if (spoken.n === since.current) return
    since.current = spoken.n
    setMic('off')
    if (spoken.text) setText((x) => { const s = `${x.trim()} ${spoken.text}`.trim(); keepDraft(w.turn, s); return s })
    else setError('Nothing was heard. Try again closer to the microphone, or type.')
  }, [spoken, w.turn])

  const speak = async () => {
    setError(null)
    if (mic === 'on') {
      setMic('writing')
      await micRef.current?.stop()
      await uploads.current
      await tell(p, 'mic/done').catch((e) => { setError((e as Error).message); setMic('off') })
      return
    }
    micRef.current = new Mic()
    try {
      await micRef.current.start((pcm) => { uploads.current = uploads.current.then(() => tell(p, 'mic', pcm)).catch((e) => setError((e as Error).message)) })
      setMic('on')
    } catch (e) { setError((e as Error).message) }
  }
  const send = async () => {
    setBusy(true); setError(null)
    try { await tell(p, 'answer', { text: text.trim(), turn_id: w.turn }) } catch (e) { setError((e as Error).message); setBusy(false) }
  }

  const title = w.kind === 'question' ? 'Your question' : w.kind === 'answer' ? 'Your answer' : `Your ${t.name}`
  // The service says what the speech is for ("Your constructive, as CON 1. Give your side's case…"): its own label goes.
  const task = w.kind === 'question' || w.kind === 'answer' ? '' : w.ask.replace(/^Your .*?, as [A-Z]+ \d\. /, '')
  return (
    <section className="gap practice-mine">
      <h3>{title}</h3>
      {task && <p>{task}</p>}
      {t.cards.length > 0 && (
        <div>
          <p>Your team’s cards that fit:</p>
          <ul className="list">{t.cards.map((c) => <li key={c.id}><Link to={`/cards/${c.id}`}>#{c.id} {c.title || 'Untagged'}</Link>{c.cite ? `, ${c.cite}` : ''}</li>)}</ul>
        </div>
      )}
      <textarea className="field" rows={w.kind === 'speech' ? 10 : 3} maxLength={20_000} aria-label={title} value={text} onChange={(e) => write(e.target.value)}
        placeholder={w.listen ? 'Speak, or write here.' : 'Write what you’d say.'} />
      {heard && <p className="note">{heard}</p>}
      <p>{words(text)} of {w.words} words{words(text) > w.words ? '. What runs over is cut.' : ''}</p>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="action" disabled={busy || mic !== 'off' || !text.trim()} onClick={send}>{busy ? 'sending…' : 'say it'}</button>
        {w.listen && <button className="link" disabled={mic === 'writing' || (mic === 'off' && player.busy)} onClick={speak}>
          {mic === 'on' ? 'stop speaking' : mic === 'writing' ? 'writing it down…' : 'speak'}</button>}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- the round is over

function Over({ p, v, onDone }: { p: Practice; v: View; onDone: () => void }) {
  const [title, setTitle] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedRound | null>(null)
  const act = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null)
    try { await fn() } catch (e) { setError(`${(e as Error).message} The round stays here for now.`) } finally { setBusy(false) }
  }
  if (saved) return (
    <section className="gap">
      <h2>Saved</h2>
      <p>Round {saved.id}, {saved.title}, is in the team’s record.</p>
      <div className="row">
        <Link className="action" to={`/rounds/${saved.id}`}>read it</Link>
        <button className="link" onClick={onDone}>another practice round</button>
      </div>
    </section>
  )
  const said = v.turns.some((t) => t.done)
  return (
    <section className="gap">
      <h2>The round is over</h2>
      {v.over!.early && !v.over!.stopped && <p>It ended early. What was said until then is here.</p>}
      {v.decision && <p>{v.decision.winner ? <><strong>{sideName(p.setup.format, v.decision.winner)} wins.</strong> {v.decision.reason}</> : 'The computer couldn’t decide.'}</p>}
      {said && <>
        <p>Save it to the team’s record with your notes, or let it go.</p>
        <input className="field" placeholder="Practice on the new case" aria-label="Round title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Notes
          <textarea className="field" rows={5} maxLength={50_000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>
      </>}
      {error && <p className="error">{error}</p>}
      <div className="row">
        {said && <button className="action" disabled={busy} onClick={() => act(async () => setSaved(await savePractice(p, title, notes)))}>{busy ? 'saving…' : 'save the round'}</button>}
        <button className="link" disabled={busy} onClick={() => act(async () => { await letGo(p); onDone() })}>let it go without saving</button>
      </div>
    </section>
  )
}
