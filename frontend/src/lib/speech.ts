/** Sound for practice rounds (lib/practice.ts): playing the computer's sentences in order, and the debater's
 *  microphone. Both only where the practice service has a voice and ears. */
import worklet from './mic-worklet.js?url'

/** Plays sentences one after another, back to back. Browsers only allow sound after a click, so unlock() is called
 *  from one. */
export class Player {
  private ctx: AudioContext | null = null
  private queue: Promise<void> = Promise.resolve()
  private endsAt = 0
  private waiting = 0

  get on() { return this.ctx?.state === 'running' }
  async unlock() { this.ctx ??= new AudioContext(); await this.ctx.resume() }

  add(load: () => Promise<Response>, started: () => void) {
    const ctx = this.ctx
    if (!ctx || !this.on) return
    this.waiting++
    const ready = load().then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)
    this.queue = this.queue.then(async () => {
      const buffer = await ready
      this.waiting--
      if (!buffer || ctx.state === 'closed') return
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(ctx.destination)
      const at = Math.max(ctx.currentTime + 0.05, this.endsAt)
      source.start(at)
      this.endsAt = at + buffer.duration
      setTimeout(started, Math.max(0, (at - ctx.currentTime) * 1000))
    })
  }

  /** Whether the computer can still be heard. */
  get busy() { return this.on && (this.waiting > 0 || (this.ctx?.currentTime ?? 0) < this.endsAt) }
  stop() { void this.ctx?.close().catch(() => {}); this.ctx = null; this.queue = Promise.resolve(); this.endsAt = 0; this.waiting = 0 }
}

/** The microphone as 16 kHz, 16-bit sound, a quarter of a second at a time (mic-worklet.js). */
export class Mic {
  private stream: MediaStream | null = null
  private ctx: AudioContext | null = null
  private node: AudioWorkletNode | null = null

  async start(onPiece: (pcm: Int16Array) => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser can’t use a microphone. Type your turn instead.')
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    } catch { throw new Error('Scythe wasn’t allowed to use the microphone. Allow it in the browser, or type your turn.') }
    this.ctx = new AudioContext()
    await this.ctx.audioWorklet.addModule(worklet)
    this.node = new AudioWorkletNode(this.ctx, 'pcm16k')
    this.node.port.onmessage = (e) => onPiece((e.data as { pcm: Int16Array }).pcm)
    this.ctx.createMediaStreamSource(this.stream).connect(this.node)
  }

  async stop() {
    if (this.node) { this.node.port.postMessage('flush'); await new Promise((ok) => setTimeout(ok, 80)) } // the last piece
    this.stream?.getTracks().forEach((t) => t.stop())
    this.node?.disconnect()
    await this.ctx?.close().catch(() => {})
    this.stream = this.ctx = this.node = null
  }
}
