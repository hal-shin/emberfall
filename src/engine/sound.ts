import { asset } from '../assets.ts'
import type { SoundId } from '../catalog.ts'
import { levels, type Layer, type Timer, sleepProgress } from '../state.ts'
import { BufferedPlayback } from './buffered.ts'
import type { Cue } from './motion.ts'
import type { Weather } from './weather.ts'

type VoiceBank = {
  setMix(next: ReturnType<typeof levels>, sceneChange: boolean, solo: SoundId | null): void
  setWeather(controls: Weather): void
  cue(event: Cue): void
  process(left: Float32Array, right: Float32Array): void
}

const url = asset('/audio/engine.js')

// One long-lived graph, with independent ramps for the transport, master fader,
// and sleep fade. Changes to one never cancel the automation on another.
export class Sound {
  private context?: AudioContext
  private analyser?: AnalyserNode
  private source?: AudioWorkletNode
  private queue?: BufferedPlayback
  private voices?: VoiceBank
  private volume?: GainNode
  private transport?: GainNode
  private sleep?: GainNode
  private loading?: Promise<void>
  private stopping?: ReturnType<typeof setTimeout>
  private onError: () => void

  constructor(onError: () => void) {
    this.onError = onError
  }

  private async prepare(ctx: AudioContext) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    const master = ctx.createGain()
    const gate = ctx.createGain()
    const timer = ctx.createGain()
    gate.gain.value = 0
    const output = ctx.createDynamicsCompressor()
    output.threshold.value = -5
    output.ratio.value = 8
    output.knee.value = 6
    output.release.value = 0.2
    this.volume = master
    this.transport = gate
    this.sleep = timer
    master.connect(gate).connect(timer).connect(output).connect(ctx.destination)
    this.analyser = ctx.createAnalyser()
    this.analyser.fftSize = 2048
    output.connect(this.analyser)
    if (ctx.audioWorklet) {
      try {
        await ctx.audioWorklet.addModule(url)
        if (ctx !== this.context) return
        const processor = new AudioWorkletNode(ctx, 'emberfall', {
          numberOfInputs: 0,
          numberOfOutputs: 1,
          outputChannelCount: [2],
          processorOptions: { seed },
        })
        processor.onprocessorerror = this.onError
        processor.connect(master)
        this.source = processor
        return
      } catch {
        if (ctx !== this.context) return
        // Some devices expose worklets but cannot load their module.
      }
    }
    const { AmbienceEngine } = await import(/* @vite-ignore */ url)
    if (ctx !== this.context) return
    const voices: VoiceBank = new AmbienceEngine(ctx.sampleRate, seed)
    this.voices = voices
    this.queue = new BufferedPlayback(ctx, master, voices, this.onError)
  }

  async start(cancelled: () => boolean) {
    clearTimeout(this.stopping)
    // Cold device discovery can block Chromium's main thread for >200 ms.
    // Let it paint the transport first. Keep resume synchronous with the
    // gesture on engines that require it, and never wait on a hidden frame.
    if (!this.context && 'chrome' in window && navigator.userActivation?.isActive && !document.hidden) {
      await new Promise<void>((resolve) => {
        const frame = requestAnimationFrame(() => {
          clearTimeout(deadline)
          setTimeout(resolve, 0)
        })
        const deadline = setTimeout(() => {
          cancelAnimationFrame(frame)
          resolve()
        }, 64)
      })
      if (cancelled()) return
    }
    if (!this.context) this.context = new AudioContext({ latencyHint: 'playback' })
    const ctx = this.context
    const resumed = ctx.resume()
    this.loading ??= this.prepare(ctx)
    await Promise.all([this.loading, resumed])
  }

  mix(layers: Layer[], sceneChange = false, solo: SoundId | null = null) {
    const values = levels(layers)
    if (this.voices) {
      this.voices.setMix(values, sceneChange, solo)
      this.queue?.start()
    } else this.source?.port.postMessage({ type: 'mix', levels: values, sceneChange, solo })
  }

  readMeter(samples: Float32Array<ArrayBuffer>) {
    if (!this.analyser || this.context?.state !== 'running') return false
    this.analyser.getFloatTimeDomainData(samples)
    return true
  }

  cue(event: Cue) {
    if (this.voices) this.voices.cue(event)
    else this.source?.port.postMessage({ type: 'cue', event })
  }

  weather(weather: Weather) {
    if (this.voices) this.voices.setWeather(weather)
    else this.source?.port.postMessage({ type: 'weather', weather })
  }

  setVolume(volume: number, muted: boolean) {
    if (!this.context || !this.volume) return
    this.volume.gain.setTargetAtTime(muted ? 0 : volume ** 1.4, this.context.currentTime, 0.028)
  }

  setTimer(timer: Timer | null, burnDown: boolean) {
    if (!this.context || !this.sleep) return
    const param = this.sleep.gain
    const start = this.context.currentTime
    const now = Date.now()
    param.cancelScheduledValues(start)
    const { sound } = sleepProgress(timer, burnDown, now)
    param.setValueAtTime(param.value, start)
    param.linearRampToValueAtTime(sound, start + 0.12)
    if (timer) {
      const end = start + (timer.end - now) / 1000
      const fade = burnDown ? Math.min(60, (timer.end - timer.start) / 3000) : 1
      if (end - fade > start + 0.12) param.setValueAtTime(1, end - fade)
      param.linearRampToValueAtTime(0, Math.max(start + 0.13, end))
    }
  }

  play() {
    if (!this.context || !this.transport) return
    this.transport.gain.setTargetAtTime(1, this.context.currentTime, 0.09)
  }

  pause() {
    if (!this.context || !this.transport) return
    const ctx = this.context
    // A pending resume can finish after the usual fade timer, leaving a
    // silent graph running. There is nothing to fade before the device and
    // source are ready, so cancel that startup completely.
    if (ctx.state !== 'running' || (!this.source && !this.queue)) {
      this.dispose()
      return
    }
    this.transport.gain.setTargetAtTime(0, ctx.currentTime, 0.075)
    clearTimeout(this.stopping)
    this.stopping = setTimeout(() => {
      if (ctx.state === 'running') {
        void ctx.suspend().then(() => {
          if (ctx === this.context && ctx.state === 'suspended') this.queue?.clear()
        })
      }
    }, 560)
  }

  dispose() {
    clearTimeout(this.stopping)
    this.source?.disconnect()
    this.queue?.dispose()
    this.queue = undefined
    this.analyser?.disconnect()
    this.analyser = undefined
    if (this.context) void this.context.close()
    this.loading = undefined
    this.context = undefined
    this.source = undefined
    this.voices = undefined
    this.volume = undefined
    this.transport = undefined
    this.sleep = undefined
  }
}
