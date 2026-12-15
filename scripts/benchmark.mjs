import { AmbienceEngine, LAYERS } from '../public/audio/engine.js'
import { performance } from 'node:perf_hooks'

const mixes = {
  idle: [],
  fire: ['fire'],
  six: ['fire', 'rain', 'city', 'stream', 'birds', 'drone'],
  café: ['murmur', 'window', 'cups', 'pencil', 'pages', 'room'],
  // The UI caps a mix at six. Also measure the engine with all voices on.
  all: LAYERS,
}
console.log('Rate | Mix | Median ms | p99 ms | Max ms | CPU % | Deadline misses')
for (const rate of [44100, 48000, 96000, 192000]) {
  for (const [name, tracks] of Object.entries(mixes)) {
    const e = new AmbienceEngine(rate, 'benchmark')
    const frames = 128
    const left = new Float32Array(frames)
    const right = new Float32Array(frames)
    e.setMix(Object.fromEntries(tracks.map((layer) => [layer, 1])))
    e.setWeather({ wind: 0.9, movement: 0.8, intensity: 0.85, detail: 0.95 })
    const limit = (1000 * frames) / rate
    for (let i = 0; i < Math.ceil((rate * 4) / frames); i++) e.process(left, right)
    const timings = new Float64Array(Math.ceil((rate * 20) / frames))
    let total = 0
    let missed = 0
    for (let i = 0; i < timings.length; i++) {
      const start = performance.now()
      e.process(left, right)
      const elapsed = performance.now() - start
      timings[i] = elapsed
      total += elapsed
      if (elapsed > limit) missed++
    }
    timings.sort()
    const median = timings[Math.floor(timings.length * 0.5)]
    const p99 = timings[Math.floor(timings.length * 0.99)]
    const max = timings.at(-1)
    const cpu = (100 * total) / (timings.length * limit)
    console.log(
      rate,
      name.padEnd(4),
      median.toFixed(4),
      p99.toFixed(4),
      max.toFixed(4),
      cpu.toFixed(2),
      missed,
    )
  }
}
