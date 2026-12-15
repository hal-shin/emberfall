type Synth = { process(left: Float32Array, right: Float32Array): void }

// Plain HTTP on a home network cannot use an AudioWorklet. Render only new
// samples and let the audio clock join them. Ended events replenish the queue
// even when background tabs have their JS timers throttled.
export class BufferedPlayback {
  private context: AudioContext
  private synth: Synth
  private onError: () => void
  private output: GainNode
  private pending = new Set<AudioBufferSourceNode>()
  private next = 0

  constructor(context: AudioContext, target: AudioNode, synth: Synth, onError: () => void) {
    this.context = context
    this.synth = synth
    this.onError = onError
    this.output = context.createGain()
    this.output.connect(target)
  }

  start() {
    if (!this.pending.size) this.fill()
  }

  private fill() {
    const ctx = this.context
    const rate = ctx.sampleRate
    const now = Math.ceil(ctx.currentTime * rate)
    const frames = Math.round(rate * 0.04)
    const horizon = now + Math.ceil(rate * 0.32)
    if (this.next >= horizon) return

    // A very long stall can outlast the queue. A short release and attack
    // surround that gap. During normal playback the release never sounds.
    const gain = this.output.gain
    if (this.next <= now + rate * 0.009) {
      this.next = now + Math.ceil(rate * 0.02)
      gain.setValueAtTime(0, this.next / rate)
      gain.linearRampToValueAtTime(1, this.next / rate + 0.008)
    } else {
      gain.cancelScheduledValues(this.next / rate - 0.008)
    }

    // Count in integer sample frames so even hours of playback have no drift.
    while (this.next < horizon) {
      const buffer = ctx.createBuffer(2, frames, rate)
      this.synth.process(buffer.getChannelData(0), buffer.getChannelData(1))
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(this.output)
      this.pending.add(source)
      source.onended = () => {
        source.onended = null
        source.disconnect()
        if (!this.pending.delete(source)) return
        try {
          this.fill()
        } catch {
          this.onError()
        }
      }
      source.start(this.next / rate)
      this.next += frames
    }
    gain.setValueAtTime(1, this.next / rate - 0.008)
    gain.linearRampToValueAtTime(0, this.next / rate)
  }

  clear() {
    for (const source of this.pending) {
      source.onended = null
      source.stop()
      source.disconnect()
    }
    this.pending.clear()
    this.output.gain.cancelScheduledValues(0)
    this.next = 0
  }

  dispose() {
    this.clear()
    this.output.disconnect()
  }
}
