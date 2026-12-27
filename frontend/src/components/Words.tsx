import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Range, Token } from '../lib/play'

interface Props {
  tokens: Token[]
  /** The words chosen now. */
  chosen?: Range | null
  /** How a word is drawn. */
  look?: (i: number) => string
  /** What this is, for someone who can't see it. */
  label: string
  /** The pointer or the arrow keys are still moving; null when a finger turned out to be scrolling. */
  onDrag: (r: Range | null) => void
  onDone: (r: Range) => void
  onTap?: (i: number) => void
}

/** A passage whose words can be dragged across, with a mouse, a finger or the keyboard (arrows move, Shift chooses, Space
 *  takes). Every word is one of the server's, so there is nothing to snap: a drag is already a span. A finger moving up or
 *  down scrolls the page as usual. */
export default function Words({ tokens, chosen, look, label, onDrag, onDone, onTap }: Props) {
  const box = useRef<HTMLParagraphElement>(null)
  const drag = useRef<{ from: number; to: number; moved: boolean } | null>(null)
  const [cursor, setCursor] = useState<number | null>(null) // drawn only while the keyboard is in use
  const at = useRef(0)
  const anchor = useRef<number | null>(null)
  const range = (x: number, y: number): Range => [Math.min(x, y), Math.max(x, y) + 1]

  /** The word under a point, or the nearest one when it is between words or past the end of a line. */
  const near = (x: number, y: number, otherwise: number) => {
    const hit = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-i]')
    if (hit && box.current!.contains(hit)) return Number(hit.dataset.i)
    let best = otherwise, least = Infinity
    for (const e of box.current!.children) for (const r of e.getClientRects()) {
      const d = Math.max(r.top - y, 0, y - r.bottom) * 4 + Math.max(r.left - x, 0, x - r.right)
      if (d < least) { least = d; best = Number((e as HTMLElement).dataset.i) }
    }
    return best
  }
  const down = (e: PointerEvent) => {
    const w = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
    if (e.button || !w) return
    drag.current = { from: Number(w.dataset.i), to: Number(w.dataset.i), moved: false }
    box.current!.setPointerCapture(e.pointerId)
    if (e.pointerType === 'mouse') e.preventDefault()
    setCursor(null)
    at.current = drag.current.from
    box.current!.focus({ preventScroll: true })
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const i = near(e.clientX, e.clientY, d.to)
    if (i === d.to) return
    d.to = i
    d.moved = true
    onDrag(range(d.from, i))
  }
  const release = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) onDone(range(d.from, d.to))
    else onTap?.(d.from)
  }
  const key = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10 }[e.key]
    if (step) {
      e.preventDefault()
      if (!e.shiftKey) anchor.current = null
      else anchor.current ??= at.current
      at.current = Math.max(0, Math.min(tokens.length - 1, at.current + step))
      setCursor(at.current)
      if (anchor.current !== null) onDrag(range(anchor.current, at.current))
    } else if (e.key === ' ') {
      e.preventDefault()
      const from = anchor.current
      anchor.current = null
      if (from !== null) onDone(range(from, at.current))
      else onTap?.(at.current)
    }
  }
  return (
    <p className="words" ref={box} tabIndex={0} role="application" aria-label={`${label} Arrow keys move, Shift and the arrows choose, Space takes them.`}
      onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={() => { drag.current = null; onDrag(null) }}
      onKeyDown={key} onBlur={() => setCursor(null)}>
      <Drawn tokens={tokens} look={(i) => `${chosen && i >= chosen[0] && i < chosen[1] ? 'sel ' : ''}${i === cursor ? 'at ' : ''}${look?.(i) ?? ''}`} />
    </p>
  )
}

/** The words, each drawn as `look` says. The space after a word is drawn with it only when the next word is drawn too, so
 *  a line under the last word of a mark ends with the word. */
export function Drawn({ tokens, look }: { tokens: Token[]; look: (i: number) => string }) {
  const looks = tokens.map((_, i) => look(i).trim())
  return tokens.map((t, i) => (
    <span key={i} data-i={i}><span className={`w ${looks[i]}`.trim()}>{t.text}{looks[i + 1] ? t.ws : ''}</span>{looks[i + 1] ? '' : t.ws}</span>
  ))
}

/** The passage as a row of stalks, one a word: leaning where you've chosen, falling where you cut; or, once everyone's
 *  cuts are in, standing as tall as the number of people who chose that word. */
export function Strip({ tokens, chosen, cut, count }: { tokens: Token[]; chosen?: Range | null; cut?: boolean; count?: (i: number) => number }) {
  const W = 1000, n = tokens.length
  const x = (i: number) => (((i + 0.5) * W) / n).toFixed(1)
  const height = (i: number) => (/[\p{L}\p{N}]/u.test(tokens[i].text) ? 22 + Math.min(10, tokens[i].text.length) * 2 + ((i * 7919) % 8) : 6)
  const inside = (i: number) => !!chosen && i >= chosen[0] && i < chosen[1]
  return (
    <svg className="strip" viewBox={`0 0 ${W} 62`} preserveAspectRatio="none" aria-hidden="true">
      {tokens.map((_, i) => (
        <path key={i} vectorEffect="non-scaling-stroke" d={`M${x(i)},60v${-(count ? 3 + count(i) * 18 : height(i)).toFixed(1)}`}
          className={count ? 'share' : inside(i) ? (cut ? 'cut' : 'lean') : undefined}
          style={cut && inside(i) ? { animationDelay: `${((i - chosen![0]) / (chosen![1] - chosen![0])) * 0.35}s` } : undefined} />
      ))}
    </svg>
  )
}
