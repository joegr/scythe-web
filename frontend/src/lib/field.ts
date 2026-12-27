/** The field on the play page: every text with a claim to prove is a clump of stalks, a stalk for about four words. A text
 *  whose claims you've all cut is stubble. The undertaker (lib/undertaker.js, the landing's) strolls along it and mows
 *  what you've just done. Still for anyone who asks their device for less motion. */

export interface Clump { id: number; name: string; words: number; standing: boolean }
export interface FieldView { mow(ids: number[]): void; pick(id: number): void; stop(): void }
type At = [number, number]

const NS = 'http://www.w3.org/2000/svg', GROUND = 192, SCALE = 0.92
const THIGH = 27, SHIN = 28, TORSO = 36, NECK = 5, HEAD = 6.5, UPPER = 20, FORE = 19, REACH = THIGH + SHIN, STRIDE = 40

function el<K extends keyof SVGElementTagNameMap>(parent: Element, tag: K, at: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag)
  for (const k in at) e.setAttribute(k, String(at[k]))
  parent.appendChild(e)
  return e
}
/** The same scatter every time for the same number, so a text's clump keeps its shape. */
const scatter = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
const down = (p: At, a: number, l: number): At => [p[0] + Math.sin(a) * l, p[1] + Math.cos(a) * l]
const up = (p: At, a: number, l: number): At => [p[0] + Math.sin(a) * l, p[1] - Math.cos(a) * l]
const line = (...pts: At[]) => 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join('L')

function stalk(x: number, seed: number): string {
  const h = 58 + scatter(seed) * 34, bend = (scatter(seed + 9) - 0.5) * 14, top: At = [x + bend, GROUND - h]
  let d = `M${x},${GROUND}Q${x + bend * 0.2},${GROUND - h * 0.6} ${top}`
  for (let i = 0; i < 4; i++) {
    const y = top[1] + i * 5.5, tx = top[0] - bend * 0.06 * i
    d += `M${tx},${y + 5}l-3.6,-5.5M${tx},${y + 5}l3.6,-5.5`
  }
  return d
}
const stub = (x: number, seed: number) => `M${x},${GROUND}l${(scatter(seed) - 0.5) * 3},${-6 - scatter(seed + 4) * 7}`

/** A leg from the hip to a foot at (x, y), bent at the knee: the heel-to-toe, the foot and the knee. */
function leg(x: number, y: number): [At, At, At] {
  const d = Math.min(REACH - 0.05, Math.hypot(x, y)), a = Math.atan2(y, x)
  const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d))
  return [[x + 5, y], [x, y], [Math.cos(a - bend) * THIGH, Math.sin(a - bend) * THIGH]]
}

export function mountField(svg: SVGSVGElement, clumps: Clump[], { onPick }: { onPick: (id: number) => void }): FieldView {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  svg.replaceChildren()
  const back = el(svg, 'g'), man = el(svg, 'g', { 'aria-hidden': 'true', 'pointer-events': 'none' })
  const groups = new Map<number, SVGGElement>(), places = new Map<number, { x: number; w: number }>()
  const queue: Clump[] = []
  let width = 0, frame = 0, picked: number | null = null
  const me = { x: 40, dir: 1, v: 0, step: 0, swing: -1, hit: false, rest: 0 }

  /** Whichever clump has the keyboard keeps it when it's drawn again. */
  function holding(redraw: () => void) {
    const held = [...groups].find(([, g]) => g === document.activeElement)?.[0]
    redraw()
    if (held !== undefined && groups.get(held) !== document.activeElement) groups.get(held)?.focus({ preventScroll: true })
  }
  function draw(c: Clump) {
    const { x, w } = places.get(c.id)!
    groups.get(c.id)?.remove()
    const g = el(back, 'g', { class: `clump${c.standing ? ' standing' : ''}${picked === c.id ? ' on' : ''}`, tabindex: 0, role: 'button',
      'aria-label': `${c.name}. ${c.standing ? 'Standing' : 'Cut'}.` })
    groups.set(c.id, g)
    el(g, 'rect', { class: 'hit', x, y: 70, width: w, height: 160 })
    const n = Math.max(3, Math.min(Math.round(c.words / 4), Math.floor(w / 4))), gap = (w - 8) / n
    const xs = Array.from({ length: n }, (_, i) => +(x + 4 + gap * (i + 0.5) + (scatter(c.id * 31 + i) - 0.5) * gap * 0.5).toFixed(1))
    const ink = c.standing ? 'ink sway' : 'ink'
    el(g, 'path', { class: ink, 'stroke-width': c.standing ? 1.3 : 1.5, d: xs.map((v, i) => (c.standing ? stalk : stub)(v, c.id * 50 + i)).join(''),
      style: `animation-delay:${-(c.id % 8) * 0.7}s` })
    const fits = Math.floor((w - 4) / 7.6) // letters of its name under it, if enough to tell it by
    if (fits >= Math.min(8, c.name.length)) {
      el(g, 'text', { x: x + w / 2, y: GROUND + 22, 'aria-hidden': 'true' }).textContent = c.name.length <= fits ? c.name : `${c.name.slice(0, fits - 1).trim()}…`
    }
    el(g, 'line', { class: 'pick', x1: x + 3, x2: x + w - 3, y1: GROUND + 30, y2: GROUND + 30 })
    g.addEventListener('click', () => pick(c.id))
    g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pick(c.id) })
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(c.id) } })
  }
  function pick(id: number) {
    picked = id
    groups.forEach((g, k) => g.classList.toggle('on', k === id))
    onPick(id)
  }
  function layout() {
    const w = svg.clientWidth
    if (!w || w === width) return
    const old = width
    width = w
    svg.setAttribute('viewBox', `0 0 ${w} 236`)
    // Half the room is shared out evenly, half by length.
    const gap = w < 500 ? 3 : 9, room = w - gap * (clumps.length - 1), all = clumps.reduce((n, c) => n + c.words, 0)
    let x = 0
    for (const c of clumps) {
      const cw = Math.min(260, (room * 0.5) / clumps.length + (room * 0.5 * c.words) / all)
      places.set(c.id, { x, w: cw })
      x += cw + gap
    }
    holding(() => {
      back.replaceChildren(); groups.clear()
      el(back, 'line', { class: 'ink', 'stroke-width': 1, x1: 0, x2: w, y1: GROUND, y2: GROUND })
      clumps.forEach(draw)
    })
    me.x = old ? (me.x / old) * w : Math.min(70, w / 4)
  }
  function fell(c: Clump) {
    const stood = groups.get(c.id)?.querySelector('.sway')?.getAttribute('d')
    c.standing = false
    holding(() => draw(c))
    if (!stood || still) return
    const falling = el(back, 'path', { class: 'ink felled', 'stroke-width': 1.3, d: stood })
    setTimeout(() => falling.remove(), 950)
  }

  // ---- the undertaker, on undertaker.js's joints
  const halo = [el(man, 'path', { class: 'halo' }), el(man, 'path', { class: 'halo' })]
  const coat = el(man, 'path', { class: 'ink', 'stroke-width': 1.4 }), body = el(man, 'path', { class: 'ink', 'stroke-width': 2.2 })
  const head = el(man, 'circle', { r: HEAD, stroke: 'var(--ink)', 'stroke-width': 2.2, fill: 'var(--paper)' })
  const hat = el(man, 'path', { fill: 'var(--ink)' }), handle = el(man, 'path', { class: 'ink', 'stroke-width': 2.2 }), blade = el(man, 'path', { fill: 'var(--ink)' })
  function drawMan() {
    const pace = Math.min(1, me.v / 45), hipHeight = REACH * 0.955 - (me.swing >= 0 ? 5 : 0)
    const foot = (p: number): At => {
      p %= 1
      if (p < 0.6) return [STRIDE * (0.5 - p / 0.6), 0]
      const v = (p - 0.6) / 0.4
      return [STRIDE * (smooth(v) - 0.5), 8 * Math.sin(Math.PI * v)]
    }
    const legs = [foot(me.step), foot(me.step + 0.5)].map(([x, lift], i) => leg(mix(i ? -5 : 6, x, pace), hipHeight - lift * pace))
    // The swing: back over the shoulder, down through the stalks, and up again.
    const s = me.swing, w = s < 0 ? 0 : s < 0.35 ? -smooth(s / 0.35) : s < 0.6 ? mix(-1, 1, smooth((s - 0.35) / 0.25)) : 1 - smooth((s - 0.6) / 0.4)
    const fore = Math.max(0, w), lean = s < 0 ? 0.07 * pace : w > 0 ? 0.34 * w : 0.12 * w
    const hip: At = [0, 0], shoulder = up(hip, lean, TORSO), neck = up(shoulder, lean, NECK), skull = up(neck, lean, HEAD)
    const arm = 0.42 * pace * Math.sin(me.step * Math.PI * 2 + Math.PI)
    const elbow = down(shoulder, 0.75 + 0.5 * fore - 0.2 * Math.min(0, w), UPPER), hand = down(elbow, 1.9 - 0.75 * fore, FORE)
    const backElbow = down(shoulder, arm - 0.1 + 0.8 * fore, UPPER), backHand = down(backElbow, arm + 0.3 + 0.9 * fore, FORE)
    const tilt = -0.38 + (w < 0 ? 0.75 * w : 2.15 * w), top = up(hand, tilt, 74), butt = up(hand, tilt + Math.PI, 20)
    const u: At = [Math.sin(tilt), -Math.cos(tilt)], q: At = [-u[1], u[0]]
    const edge = (a: number, b: number): At => [top[0] + q[0] * a + u[0] * b, top[1] + q[1] * a + u[1] * b]
    const brim = up(skull, lean, HEAD - 1), crown = up(brim, lean, 15), side = (p: At, k: number): At => [p[0] + Math.cos(lean) * k, p[1] + Math.sin(lean) * k]
    const figure = line(...legs[0], hip, legs[1][2], legs[1][1], legs[1][0]) + line(hip, shoulder, neck) + line(backHand, backElbow, shoulder, elbow, hand)
    body.setAttribute('d', figure); halo[0].setAttribute('d', figure)
    handle.setAttribute('d', line(butt, top)); halo[1].setAttribute('d', line(butt, top))
    coat.setAttribute('d', line(down(hip, -0.35 - 0.2 * pace, 30), hip, down(hip, -0.15 - 0.15 * pace, 26)))
    head.setAttribute('cx', String(skull[0])); head.setAttribute('cy', String(skull[1]))
    hat.setAttribute('d', `${line(side(brim, -9), side(brim, 9), side(brim, 5), side(crown, 5), side(crown, -5), side(brim, -5))}Z`)
    blade.setAttribute('d', `M${top}Q${edge(25, 16)} ${edge(46, -6)}Q${edge(23, 5)} ${top}Z`)
    man.setAttribute('transform', `translate(${me.x.toFixed(1)},${(GROUND - hipHeight * SCALE).toFixed(1)}) scale(${me.dir * SCALE},${SCALE})`)
  }
  function move(dt: number) {
    if (me.swing >= 0) {
      me.v = 0
      me.swing += dt / 0.95
      if (!me.hit && me.swing > 0.5) { me.hit = true; fell(queue[0]) }
      if (me.swing >= 1) { me.swing = -1; me.hit = false; queue.shift(); me.rest = 0.25 }
      return
    }
    if (me.rest > 0) { me.rest -= dt; me.v = 0; return }
    let want = 34, far = Infinity
    if (queue.length) {
      const p = places.get(queue[0].id)!, middle = p.x + p.w / 2, fromRight = middle < 60
      const d = (fromRight ? middle + 52 : Math.max(24, middle - 52)) - me.x
      far = Math.abs(d)
      if (far < 3) { me.dir = fromRight ? -1 : 1; me.swing = 0; me.v = 0; return }
      me.dir = d < 0 ? -1 : 1
      want = Math.min(190, 30 + far * 2.4)
    } else if (me.x > width - 34) me.dir = -1
    else if (me.x < 34) me.dir = 1
    me.v += (want - me.v) * Math.min(1, dt * 6)
    const step = Math.min(me.v * dt, far)
    me.x += me.dir * step
    me.step = (me.step + (step * 0.6) / (STRIDE * SCALE)) % 1
  }
  let last = 0
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    move(Math.min(0.05, last ? (now - last) / 1000 : 0))
    last = now
    drawMan()
  }
  const watch = new ResizeObserver(layout)
  watch.observe(svg)
  layout()
  drawMan()
  if (!still) frame = requestAnimationFrame(tick)
  return {
    mow(ids) { for (const c of clumps) if (c.standing && ids.includes(c.id)) { if (still) fell(c); else queue.push(c) } },
    pick,
    stop() { cancelAnimationFrame(frame); watch.disconnect(); svg.replaceChildren() },
  }
}
