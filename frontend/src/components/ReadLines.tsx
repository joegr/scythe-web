import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** A line read from a card, as cases and rounds keep it: the card's exact words in quotes, linked to them. */
const READ = /\[“((?:[^\\\]\n]|\\.)*)”\]\(\/#\/cards\/(\d+)\?words=(\d+)-(\d+)\)/g

function lines(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const m of text.matchAll(READ)) {
    out.push(text.slice(at, m.index), <Link key={m.index} to={`/cards/${m[2]}?words=${m[3]}-${m[4]}`} title={`Card #${m[2]}`}>“{m[1].replace(/\\(.)/g, '$1')}”</Link>)
    at = m.index + m[0].length
  }
  return [...out, text.slice(at)]
}

/** What was said in a round, or written about it: paragraphs, headings and bold, with each line read from a card
 *  underlined and opening the card at those words. Nothing else in the text is turned into a link. */
export default function ReadLines({ text }: { text: string }) {
  return (
    <div className="said">
      {text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p, i) => {
        const h = /^#{2,3} (.+)$/.exec(p)
        if (h) return p.startsWith('###') ? <h4 key={i}>{h[1]}</h4> : <h3 key={i}>{h[1]}</h3>
        const bold = /^\*\*([^*\n]+)\*\*$/.exec(p)
        return bold ? <p key={i}><strong>{bold[1]}</strong></p> : <p key={i}>{lines(p)}</p>
      })}
    </div>
  )
}
