import layers from './weather.json' with { type: 'json' }

export type Weather = { wind: number; intensity: number; movement: number; detail: number }
export type Regime = 'convection' | 'rain' | 'swell' | 'calm'
const regimes: Regime[] = ['convection', 'rain', 'swell', 'calm']

export function randomStream(seed: number) {
  // Each world has independent particle, weather, and audio streams.
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let x = Math.imul(state ^ (state >>> 15), 1 | state)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const net = layers.map(({ w, s, b }) => {
  // Store the quantized values as bytes so the browser doesn't have to
  // parse tens of thousands of individual numbers before the first frame.
  const packed = Int8Array.from(atob(w), (byte) => byte.charCodeAt(0))
  const inputs = packed.length / b.length
  const weights = Float32Array.from(packed, (value, i) => value * s[Math.floor(i / inputs)])
  return (x: Float32Array, y: Float32Array, hidden: boolean) => {
    let k = 0
    for (let row = 0; row < b.length; row++) {
      let sum = b[row]
      for (let i = 0; i < inputs; i++) sum += weights[k++] * x[i]
      y[row] = hidden ? Math.tanh(sum) : sum
    }
  }
})

const channels = 4
const frames = 24
const size = frames * channels

// Integrate the trained velocity field from a fresh Gaussian point to a
// correlated, scene-conditioned trajectory. About 250k multiply-adds per phrase.
function generate(regime: Regime, random: () => number) {
  const x = new Float32Array(size + 7)
  const a = new Float32Array(size)
  const b = new Float32Array(size)
  for (let i = 0; i < size; i += 2) {
    const r = Math.sqrt(-2 * Math.log(1 - random()))
    const angle = 2 * Math.PI * random()
    x[i] = r * Math.cos(angle)
    x[i + 1] = r * Math.sin(angle)
  }
  x[size + regimes.indexOf(regime)] = 2
  const steps = 10
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps
    x[size + 4] = 2 * t - 1
    x[size + 5] = Math.cos(t * 3.14)
    x[size + 6] = Math.sin(t * 3.14)
    net[0](x, a, true)
    net[1](a, b, true)
    net[2](b, a, false)
    for (let j = 0; j < size; j++) x[j] += a[j] / steps
  }
  return x
}

function cubic(x: Float32Array, position: number, c: number) {
  const frame = Math.floor(position)
  const f = position - frame
  const i = frame * channels + c
  const a = x[frame === 0 ? i : i - channels]
  const b = x[i]
  const d = x[Math.min(frames - 1, frame + 1) * channels + c]
  const e = x[Math.min(frames - 1, frame + 2) * channels + c]
  const m = 0.5 * (d - a)
  return b + f * (m + f * (3 * (d - b) - 2 * m - 0.5 * (e - b) + f * (2 * (b - d) + m + 0.5 * (e - b))))
}

// Overlap at half-length. Every phrase is generated once from new noise.
// A second time scale broadens quiet and busy spells over several minutes.
function timeline(regime: Regime, random: () => number) {
  let older = generate(regime, random)
  let newer = generate(regime, random)
  let last = 0
  return (t: number, c: number) => {
    const half = frames / 2
    const k = Math.floor(t / half)
    if (k !== last) {
      older = k === last + 1 ? newer : generate(regime, random)
      newer = generate(regime, random)
      last = k
    }
    const phase = t - k * half
    const angle = (phase / half) * (Math.PI * 0.5)
    const alpha = Math.sin(angle) ** 2
    return (
      (cubic(older, half + phase, c) * (1 - alpha) + cubic(newer, phase, c) * alpha) /
      Math.hypot(1 - alpha, alpha)
    )
  }
}

export function createWeather(regime: Regime, seed: number) {
  const random = randomStream(seed)
  const fast = timeline(regime, random)
  const slow = timeline(regime, random)
  const channel = (seconds: number, c: number) =>
    0.5 + 0.5 * Math.tanh(0.47 * fast(seconds * 2, c) + 0.38 * slow(seconds * 0.077, c))
  return (seconds: number): Weather => ({
    wind: channel(seconds, 0),
    intensity: channel(seconds, 1),
    movement: channel(seconds, 2),
    detail: channel(seconds, 3),
  })
}
