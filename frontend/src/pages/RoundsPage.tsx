import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ReadLines from '../components/ReadLines'
import { api } from '../lib/api'
import { clock } from '../lib/round'

interface RoundRef { id: number; title: string; format: string; started: string; by: string; practice?: boolean }
interface SavedBlock { name: string; short: string; seconds: number; used: number }
interface LogEntry { at: string; during: string; did: string; card?: number; case?: number; query?: string; by?: string }
interface FullRound extends Omit<RoundRef, 'practice'> {
  ended: string; blocks: SavedBlock[]; log: LogEntry[] | null; notes: string
  practice?: { resolution: string; side: string | null; winner: string | null }
}

const day = (iso: string) => new Date(iso).toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' })

/** Every round in the team's record, newest first: the timer's, tournaments' and practice. */
export default function RoundsPage() {
  const [rounds, setRounds] = useState<RoundRef[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { api<RoundRef[]>('GET', '/rounds').then(setRounds).catch((e) => setError((e as Error).message)) }, [])
  return (
    <section className="stack">
      <h2>Saved rounds</h2>
      {error && <p className="error">{error}</p>}
      {rounds?.length === 0 && <p>No rounds yet. When a round on the <Link to="/timer">timer</Link> ends, you can save it here.</p>}
      {!!rounds?.length && <ul className="list">
        {rounds.map((r) => <li key={r.id}><Link to={`/rounds/${r.id}`}>{r.title}</Link><br />{r.format}{r.practice ? ' practice' : ''} · {day(r.started)} · {r.by}</li>)}
      </ul>}
    </section>
  )
}

/** One round as it was saved: how long each speech ran, what was opened, and what was said or noted. */
export function RoundPage() {
  const n = Number(useParams().id)
  const [r, setRound] = useState<FullRound | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => { setRound(null); setError(null); api<FullRound>('GET', `/rounds/${n}`).then(setRound).catch((e) => setError((e as Error).message)) }, [n])
  if (error) return <p className="error">{error}</p>
  if (!r) return null
  const opened = (r.log ?? []).filter((e) => e.did !== 'began')
  return (
    <section className="stack">
      <div className="gap">
        <h2>{r.title}</h2>
        <p>{r.format} · {day(r.started)} · {r.by}</p>
        {r.practice && <p>Practice against the computer. {r.practice.resolution}{r.practice.side ? ` ${r.by} was the ${r.practice.side}.` : ''}
          {r.practice.winner ? ` ${r.practice.winner} won.` : ''}</p>}
      </div>
      {r.notes && <ReadLines text={r.notes} />}
      <section>
        <h3>Times</h3>
        <ul className="list timer-log">
          {r.blocks.map((b, i) => <li key={i}>{b.short ? `${b.short} · ` : ''}{b.name} · ran {clock(b.used * 1000)} of {clock(b.seconds * 1000)}</li>)}
        </ul>
      </section>
      {opened.length > 0 && <section>
        <h3>Opened during the round</h3>
        <ul className="list timer-log">
          {opened.map((e, i) => <li key={i}>{e.during} · {e.did} {e.card ? <Link to={`/cards/${e.card}`}>#{e.card}</Link> : e.case ?? ''}
            {e.query ? ` (searched “${e.query}”)` : ''}{e.by ? ` · ${e.by}` : ''}</li>)}
        </ul>
      </section>}
      <div className="row"><Link className="link" to="/rounds">all rounds</Link></div>
    </section>
  )
}
