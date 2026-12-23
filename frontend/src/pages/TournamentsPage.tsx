import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { start, useRound } from '../lib/round'
import { useUser } from '../lib/session'
import { useTopic } from '../lib/topic'
import {
  callOff, decide, draw, formatOf, getTournament, listTournaments, named, partners, teamHandles,
  type Match, type Tournament, type TournamentRef,
} from '../lib/tournaments'

const FORMATS = ['LD', 'PF', 'Policy']

/** The team's tournaments (features/27), and making one. */
export default function TournamentsPage() {
  const [all, setAll] = useState<TournamentRef[] | null>(null)
  const [making, setMaking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { listTournaments().then(setAll).catch((e) => setError((e as Error).message)) }, [])
  if (making) return <Make onBack={() => setMaking(false)} />
  return (
    <section className="stack">
      <div className="gap">
        <h2>Tournaments</h2>
        <p>A knockout between your teammates: Scythe draws the bracket, the timer runs each round, and the winners go on.</p>
      </div>
      {error && <p className="error">{error}</p>}
      {!!all?.length && <ul className="list">
        {all.map((t) => <li key={t.id}><Link to={`/tournaments/${t.id}`}>{t.title}</Link><br />{t.format} · {t.entrants} entries · {
          t.champion ? `${named(t.champion)} won` : t.called_off ? 'called off' : 'going on'}</li>)}
      </ul>}
      <div className="row">
        <button className="action" onClick={() => setMaking(true)}>new tournament</button>
        <Link className="link" to="/timer">back to the timer</Link>
      </div>
    </section>
  )
}

function Make({ onBack }: { onBack: () => void }) {
  const navigate = useNavigate()
  const { current: topic, choose } = useTopic()
  const [members, setMembers] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [format, setFormat] = useState('LD')
  const [entries, setEntries] = useState<string[][]>([])
  const [half, setHalf] = useState<string | null>(null) // the first of two partners, waiting for the second
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { teamHandles().then(setMembers).catch((e) => setError((e as Error).message)) }, [])
  const each = partners(format)
  const taken = new Set([...entries.flat(), half])
  const enter = (h: string) => {
    if (each === 1) setEntries([...entries, [h]])
    else if (half) { setEntries([...entries, [half, h]]); setHalf(null) } else setHalf(h)
  }
  const go = async () => {
    setBusy(true); setError(null)
    try { navigate(`/tournaments/${(await draw({ title: title.trim(), resolution: topic!.resolution, format, entrants: entries })).id}`) }
    catch (e) { setError((e as Error).message); setBusy(false) }
  }
  return (
    <section className="stack">
      <h2>New tournament</h2>
      <input className="field" placeholder="Fall scrimmage" aria-label="Tournament name" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      <div>
        <h3>Resolution</h3>
        <p>{topic ? topic.resolution : 'Choose the resolution to debate.'}</p>
        <div className="row"><button className="link" onClick={() => void choose().catch(() => {})}>{topic ? 'choose another' : 'choose a resolution'}</button></div>
      </div>
      <div role="group" aria-label="Format">
        <h3>Format</h3>
        <div className="row">{FORMATS.map((f) => <button key={f} className={`link${f === format ? ' on' : ''}`} aria-pressed={f === format}
          onClick={() => { if (partners(f) !== each) { setEntries([]); setHalf(null) } setFormat(f) }}>{f}</button>)}</div>
      </div>
      <div role="group" aria-label="Who’s in" className="gap">
        <h3>Who’s in</h3>
        <p>{each === 1 ? 'Press each debater who’s entering.' : half ? `Press ${half}’s partner.` : 'Press two partners for each entry, one after the other.'}</p>
        <div className="row">{members.filter((m) => !taken.has(m)).map((m) => <button key={m} className="link" onClick={() => enter(m)}>{m}</button>)}</div>
        {(entries.length > 0 || half) && <ul className="list" aria-label="Entries">
          {entries.map((e, i) => <li key={e.join()} className="row"><span>{named(e)}</span>
            <button className="link" aria-label={`Take out ${named(e)}`} onClick={() => setEntries(entries.filter((_, j) => j !== i))}>×</button></li>)}
          {half && <li className="row"><span>{half} and …</span><button className="link" aria-label={`Take out ${half}`} onClick={() => setHalf(null)}>×</button></li>}
        </ul>}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="action" disabled={busy || !title.trim() || !topic || entries.length < 2 || !!half} onClick={go}>{busy ? 'drawing…' : 'draw the bracket'}</button>
        <button className="link" onClick={onBack}>back</button>
      </div>
    </section>
  )
}

/** One tournament: its bracket, round by round, each match started on the timer and decided here. */
export function TournamentPage() {
  const n = Number(useParams().id)
  const me = useUser()
  const [t, setT] = useState<Tournament | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ending, setEnding] = useState(false)
  // Teammates decide their own matches on their own devices, so the bracket is read again now and then.
  const load = useCallback(() => getTournament(n).then(setT, (e) => setError((e as Error).message)), [n])
  useEffect(() => { void load(); const i = setInterval(load, 15_000); return () => clearInterval(i) }, [load])
  if (!t) return error ? <p className="error">{error}</p> : null
  const runs = me?.handle === t.organizer || me?.role === 'admin'
  const act = async (fn: () => Promise<Tournament>) => { setError(null); try { setT(await fn()) } catch (e) { setError((e as Error).message); void load() } }
  return (
    <section className="stack">
      <div className="gap">
        <h2>{t.title}</h2>
        <p>{t.resolution}</p>
        <p>{t.format} · drawn by {t.organizer}{t.called_off ? ' · called off' : ''}</p>
        {t.champion !== null && <p><strong>{named(t.entrants[t.champion])} won the tournament.</strong></p>}
      </div>
      {error && <p className="error">{error}</p>}
      {t.rounds.map((r, k) => (
        <section key={r.name} aria-label={r.name}>
          <h3>{r.name}</h3>
          <ul className="list">
            {r.matches.map((m, i) => <MatchLine key={m.id} t={t} m={m} name={r.name} runs={runs} me={me?.handle}
              open={!t.called_off && (t.rounds[k + 1]?.matches[Math.floor(i / 2)].winner ?? null) === null} act={act} />)}
          </ul>
        </section>
      ))}
      <div className="row">
        <Link className="link" to="/tournaments">all tournaments</Link>
        {runs && !t.called_off && t.champion === null && (ending
          ? <><button className="action" onClick={() => { setEnding(false); void act(() => callOff(t.id)) }}>yes, call it off</button>
            <button className="link" onClick={() => setEnding(false)}>keep it</button></>
          : <button className="link" onClick={() => setEnding(true)}>call it off</button>)}
      </div>
    </section>
  )
}

function MatchLine({ t, m, name, runs, me, open, act }: {
  t: Tournament; m: Match; name: string; runs: boolean; me?: string; open: boolean; act: (fn: () => Promise<Tournament>) => void
}) {
  const navigate = useNavigate()
  const running = useRound()
  const who = (i: number | null) => (i === null ? 'to be decided' : named(t.entrants[i]))
  const side = (i: number | null) => <span className={i !== null && i === m.winner ? 't-hl' : undefined}>{who(i)}</span>
  if (m.bye) return <li>{side(m.winner)} · goes through without a round</li>
  const mine = m.sides.some((i) => i !== null && t.entrants[i].includes(me ?? ''))
  const [a, b] = m.sides
  return (
    <li>
      <p>{side(a)} vs {side(b)}{m.winner !== null && <> · {who(m.winner)} won{m.round ? <>, <Link to={`/rounds/${m.round}`}>round {m.round}</Link></> : ''}</>}</p>
      {m.ready && open && (mine || runs) && (
        <div className="row">
          {m.winner === null ? <>
            <button className="action" disabled={!!running} title={running ? 'A round is already on the timer' : undefined} onClick={() => {
              start(formatOf(t.format), { tournament: t.id, match: m.id, title: `${name}: ${who(a)} vs ${who(b)}`, sides: [{ place: a!, name: who(a) }, { place: b!, name: who(b) }] })
              navigate('/timer')
            }}>start this round</button>
            {[a!, b!].map((i) => <button key={i} className="link" onClick={() => act(() => decide(t.id, m.id, i))}>{who(i)} won</button>)}
          </> : <button className="link" onClick={() => act(() => decide(t.id, m.id, null))}>take that back</button>}
        </div>
      )}
    </li>
  )
}
