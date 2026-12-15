import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import test from 'node:test'
import { AmbienceEngine, LAYERS } from '../public/audio/engine.js'

const RATE = 44100
const SEED = 'emberfall-demo'
const ALL = Object.fromEntries(LAYERS.map((name) => [name, 1]))

function stereo(length) {
  return [new Float32Array(length), new Float32Array(length)]
}

function render(engine, frames, blockSize = 128) {
  const [left, right] = stereo(frames)
  for (let i = 0; i < frames; i += blockSize) {
    engine.process(left.subarray(i, i + blockSize), right.subarray(i, i + blockSize))
  }
  return [left, right]
}

function engineWith(mix, seed = SEED, rate = RATE) {
  const engine = new AmbienceEngine(rate, seed)
  engine.setMix(mix)
  return engine
}

function stats([left, right]) {
  let energy = 0
  let leftEnergy = 0
  let rightEnergy = 0
  let cross = 0
  let sum = 0
  let peak = 0
  let step = 0
  for (let i = 0; i < left.length; i++) {
    const l = left[i]
    const r = right[i]
    leftEnergy += l * l
    rightEnergy += r * r
    energy += (l * l + r * r) / 2
    cross += l * r
    sum += (l + r) / 2
    peak = Math.max(peak, Math.abs(l), Math.abs(r))
    if (i > 0) step = Math.max(step, Math.abs(l - left[i - 1]), Math.abs(r - right[i - 1]))
  }
  return {
    rms: Math.sqrt(energy / left.length),
    peak,
    step,
    mean: sum / left.length,
    correlation: cross / Math.sqrt(leftEnergy * rightEnergy),
  }
}

function rms(signal) {
  return Math.sqrt(signal.reduce((sum, sample) => sum + sample * sample, 0) / signal.length)
}

function blockCorrelation(one, two) {
  let dot = 0
  let energyOne = 0
  let energyTwo = 0
  for (let i = 0; i < one.length; i++) {
    dot += one[i] * two[i]
    energyOne += one[i] ** 2
    energyTwo += two[i] ** 2
  }
  return dot / Math.sqrt(energyOne * energyTwo)
}

test('layer order is stable and idle renders exact silence into dirty buffers', () => {
  assert.deepEqual(LAYERS, [
    'fire',
    'rain',
    'thunder',
    'wind',
    'waves',
    'stream',
    'city',
    'birds',
    'crickets',
    'chimes',
    'drone',
    'white',
    'pink',
    'brown',
    'room',
    'pages',
    'pencil',
    'murmur',
    'cups',
    'window',
    'carriage',
    'rails',
  ])
  const e = new AmbienceEngine(RATE, SEED)
  const [left, right] = stereo(1031)
  left.fill(1)
  right.fill(-1)
  e.process(left, right)
  assert(left.every((sample) => sample === 0))
  assert(right.every((sample) => sample === 0))
  e.process(...stereo(0))
})

test('seeded rendering is sample-exact across different block boundaries', () => {
  const mix = { fire: 0.7, birds: 0.6, waves: 0.55, chimes: 0.3, white: 0.11 }
  const a = engineWith(mix, 0)
  const b = engineWith(mix, 0)
  const c = engineWith(mix, 1)
  assert.deepEqual(render(a, 26_141, 128), render(b, 26_141, 223))
  a.setMix({ fire: 0.2, stream: 0.7 })
  b.setMix({ fire: 0.2, stream: 0.7 })
  a.setWeather({ wind: 0.8, movement: 0.1 })
  b.setWeather({ wind: 0.8, movement: 0.1 })
  const next = render(a, RATE * 2 + 11, 512)
  assert.deepEqual(next, render(b, RATE * 2 + 11, 1))
  assert.notDeepEqual(next, render(c, RATE * 2 + 11))
})

test('partial mixes preserve other layers and leave their random streams independent', () => {
  const composite = engineWith({ rain: 0.24 })
  const rain = engineWith({ rain: 0.24 })
  const drone = engineWith({ drone: 0.31 })
  assert.deepEqual(render(composite, 29_993), render(rain, 29_993))
  composite.setMix({ drone: 0.31 })
  const sum = render(composite, RATE)
  const expectedRain = render(rain, RATE)
  const expectedDrone = render(drone, RATE)
  let error = 0
  let energy = 0
  for (let channel = 0; channel < 2; channel++) {
    for (let i = 0; i < RATE; i++) {
      error = Math.max(
        error,
        Math.abs(sum[channel][i] - expectedRain[channel][i] - expectedDrone[channel][i]),
      )
      energy += expectedDrone[channel][i] ** 2
    }
  }
  assert(error < 2e-8, `unexpected layer interaction, peak error ${error}`)
  assert(energy > 1, 'the new layer must contribute to the composite')
})

test('mix transitions are smooth, time-based, and reach exact zero', () => {
  for (const rate of [22050, 44100, 48000, 96000]) {
    const frames = Math.round(rate * 0.6)
    const a = engineWith({ white: 1 }, SEED, rate)
    const ref = engineWith({ white: 1 }, SEED, rate)
    assert.deepEqual(render(a, frames), render(ref, frames))
    a.setMix({ white: 0 })
    const fading = render(a, frames + 256)[0]
    const sustained = render(ref, frames + 256)[0]
    let error = 0
    for (let i = 0; i < frames; i++) {
      const t = (i + 1) / frames
      const gain = 1 - t * t * (3 - 2 * t)
      error = Math.max(error, Math.abs(fading[i] - sustained[i] * gain))
    }
    assert(error < 5e-8, `${rate} Hz fade error ${error}`)
    assert(fading.subarray(frames - 1).every((sample) => sample === 0))
    assert(rms(sustained.subarray(frames)) > 0.06)
    assert(render(a, 273)[1].every((sample) => sample === 0))
    a.setMix({ white: 1 })
    assert(rms(render(a, rate)[0]) > 0.05)
  }
})

test('scene changes take 2.4 seconds and keep a steady power through the midpoint', () => {
  const e = engineWith({ rain: 0.5 })
  render(e, RATE)
  const outgoing = e.slots[LAYERS.indexOf('rain')]
  const incoming = e.slots[LAYERS.indexOf('fire')]
  e.setMix({ rain: 0, fire: 0.5 }, true)
  for (let i = 1; i <= 24; i++) {
    render(e, RATE / 10)
    assert(Math.abs(outgoing.level ** 2 + incoming.level ** 2 - 0.25) < 1e-10)
    if (i < 24) assert(outgoing.level > 0)
    if (i === 12) assert(Math.abs(outgoing.level - incoming.level) < 1e-10)
  }
  assert.equal(outgoing.level, 0)
  assert.equal(incoming.level, 0.5)
})

test('repeated targets, clamping and malformed values do not reset active fades', () => {
  const a = engineWith({ fire: 1, wind: 0.35 })
  const b = engineWith({ fire: 1, wind: 0.35 })
  assert.deepEqual(render(a, 8400), render(b, 8400))
  a.setMix({ fire: 3, wind: NaN, rain: -2, badLayer: 1 })
  a.setMix(null)
  assert.deepEqual(render(a, 8400), render(b, 8400))
  a.setMix({ fire: 0.35 })
  const retargeted = render(a, 4)[0]
  const continued = render(b, 4)[0]
  assert(Math.abs(retargeted[0] - continued[0]) < 0.0001)
})

test('weather changes enter gently and keep noise energy stable', () => {
  const a = engineWith({ wind: 1, waves: 0.6, fire: 0.7 })
  const b = engineWith({ wind: 1, waves: 0.6, fire: 0.7 })
  assert.deepEqual(render(a, RATE), render(b, RATE))
  a.setWeather({ wind: 5, movement: -4, intensity: 1, detail: 1 })
  b.setWeather({ wind: 0, movement: 1, intensity: 0, detail: 0 })
  const active = render(a, RATE * 5)
  const calm = render(b, RATE * 5)
  assert(Math.abs(active[0][0] - calm[0][0]) < 0.0001)
  assert(Math.abs(rms(active[0]) - rms(calm[0])) > 0.004)
  for (const id of ['white', 'pink', 'brown']) {
    const noise = engineWith({ [id]: 1 })
    const noiseRef = engineWith({ [id]: 1 })
    noise.setWeather({ wind: 1, movement: 1, intensity: 1, detail: 1 })
    noise.setWeather(null)
    const changed = render(noise, RATE * 6)
    const steady = render(noiseRef, RATE * 6)
    assert.notDeepEqual(changed, steady)
    assert(Math.abs(stats(changed).rms / stats(steady).rms - 1) < 0.012)
    assert(Math.abs(stats(changed).correlation - stats(steady).correlation) < 0.035)
  }
})

test('every solo layer is balanced, stereo, finite, and free of sustained DC or hard clipping', () => {
  for (const name of LAYERS) {
    const e = engineWith({ [name]: 1 })
    render(e, RATE)
    const channels = render(e, RATE * 35)
    const sound = stats(channels)
    const detail = `${name} ${JSON.stringify(sound)}`
    // An occasional sound should have clear peaks and long, genuinely quiet rests.
    const [low, high] = {
      birds: [0.008, 0.02],
      crickets: [0.009, 0.02],
      chimes: [0.01, 0.03],
      thunder: [0.04, 0.075],
      city: [0.055, 0.08],
      pages: [0.007, 0.02],
      pencil: [0.004, 0.014],
      cups: [0.003, 0.011],
    }[name] ?? [0.067, 0.119]
    assert(sound.rms >= low && sound.rms <= high, detail)
    assert(sound.peak > 0.13 && sound.peak < 0.9, detail)
    assert(sound.correlation > -0.1 && sound.correlation < 0.985, detail)
    assert(Math.abs(sound.mean) < 0.002, detail)
    if (!['birds', 'fire', 'white'].includes(name)) assert(sound.step < 0.49, detail)
    const signatures = new Set()
    for (let start = 0; start < channels[0].length; start += RATE) {
      const samples = []
      for (let i = 0; i < RATE; i += 613) samples.push(channels[0][start + i])
      if (!samples.some(Boolean)) continue
      const signature = samples.join(',')
      assert(!signatures.has(signature), `${name} repeated a solo segment at ${start / RATE}s`)
      signatures.add(signature)
    }
    if (['pages', 'cups', 'pencil'].includes(name)) {
      const quiet = channels[0].filter((v) => Math.abs(v) < 1e-5).length
      assert(quiet > channels[0].length * 0.73 && quiet < channels[0].length * 0.997, detail)
    } else assert(signatures.size > 14, `${name} needs sustained variation`)
  }
})

test('solo brings the next sparse detail forward and preserves the chosen level', () => {
  for (const name of ['pages', 'pencil', 'cups', 'birds', 'chimes']) {
    const e = engineWith({ [name]: 0.13 })
    const control = engineWith({ [name]: 0.13 })
    e.setMix({ [name]: 0.13 }, false, name)
    assert(stats(render(e, RATE * 2)).peak > 0.008, name)
    assert.equal(stats(render(control, RATE)).peak, 0)
    assert.equal(e.slots[LAYERS.indexOf(name)].level, 0.13)
  }
})

test('continuous rendering evolves across a 75-second span', () => {
  const e = engineWith(ALL)
  const result = render(e, RATE * 75)
  const { peak } = stats(result)
  assert(peak > 0.22 && peak < 0.6, `full mix peak ${peak}`)
  const signatures = new Set()
  const width = Math.floor(RATE / 2)
  for (let offset = RATE; offset < result[0].length - width; offset += width) {
    const samples = []
    for (let i = 0; i < width; i += 137) samples.push(result[0][offset + i])
    const key = samples.join(',')
    assert(!signatures.has(key), `repeated segment at frame ${offset}`)
    signatures.add(key)
  }
  for (const lagSeconds of [1, 2, 4, 8, 16, 30, 60]) {
    const start = 2 * RATE
    const lag = lagSeconds * RATE
    assert(
      Math.abs(
        blockCorrelation(
          result[0].subarray(start, start + RATE * 6),
          result[0].subarray(start + lag, start + lag + RATE * 6),
        ),
      ) < 0.4,
      `correlation spike at a lag of ${lagSeconds}s`,
    )
  }
})

test('weather beds sound different and birds have room to rest between calls', () => {
  const leftFor = (name) => {
    const engine = engineWith({ [name]: 1 })
    render(engine, RATE)
    return render(engine, RATE * 14)[0]
  }
  const rain = leftFor('rain')
  const stream = leftFor('stream')
  const wind = leftFor('wind')
  const waves = leftFor('waves')
  assert(Math.abs(blockCorrelation(rain, stream)) < 0.15)
  assert(Math.abs(blockCorrelation(wind, waves)) < 0.15)

  const windows = (signal) => {
    const values = []
    const frames = RATE / 10
    for (let i = 0; i < signal.length; i += frames) values.push(rms(signal.subarray(i, i + frames)))
    return values
  }
  const surf = windows(waves)
  const shower = windows(rain)
  assert(Math.max(...surf) > 3 * Math.min(...surf), 'surf needs arrivals and receding gaps')
  assert(Math.max(...shower) < 2.5 * Math.min(...shower), 'rain should maintain a continuous sheet')
  const birds = windows(leftFor('birds'))
  assert(birds.filter((value) => value < 0.0001).length > 95, 'birdsong needs quiet between phrases')
  assert(birds.filter((value) => value > 0.035).length > 3, 'birdsong needs audible phrases')
})

test('birdsong and chimes leave room for one another and for quiet', () => {
  const e = engineWith({ birds: 1, chimes: 1 })
  const birds = e.slots[LAYERS.indexOf('birds')].voice
  const chimes = e.slots[LAYERS.indexOf('chimes')].voice
  const starts = []
  // Force both voices to request exactly the same starting instant.
  chimes.wait = birds.callers[0].wait = 1
  const sing = birds.sing.bind(birds)
  const ring = chimes.ring.bind(chimes)
  let step = 0
  birds.sing = (bird, weather) => {
    if (!bird.left) starts.push({ step, kind: 'song' })
    sing(bird, weather)
  }
  chimes.ring = (weather) => {
    if (!chimes.left) starts.push({ step, kind: 'chime' })
    ring(weather)
  }
  const block = stereo(RATE / 10)
  for (; step < 600; step++) e.process(...block)
  assert.equal(new Set(starts.map((s) => s.kind)).size, 2)
  assert(starts.length >= 5 && starts.length <= 13)
  for (let i = 1; i < starts.length; i++) assert(starts[i].step - starts[i - 1].step >= 36)
})

test('pages, pencil and cups take turns and leave the room quiet between gestures', () => {
  // Isolate the details so the continuous room tone cannot mask overlaps.
  const engine = engineWith({ pages: 0.14, pencil: 0.12, cups: 0.08 })
  const [page, pencil, cups] = ['pages', 'pencil', 'cups'].map(
    (id) => engine.slots[LAYERS.indexOf(id)].voice,
  )
  // All three ask to start one second in, after the initial fade.
  page.wait = pencil.wait = cups.wait = RATE
  const block = stereo(RATE / 20)
  const heard = [0, 0, 0]
  let quiet = 0
  for (let i = 0; i < 1200; i++) {
    engine.process(...block)
    const active = [page.time < 1, pencil.time < 1 || pencil.left > 0, cups.left > 0 || cups.tap > 0.01]
    assert(active.filter(Boolean).length <= 1, 'overlapping gestures at ' + i / 20 + ' seconds')
    for (let j = 0; j < active.length; j++) if (active[j]) heard[j]++
    if (rms(block[0]) < 0.0001 && rms(block[1]) < 0.0001) quiet++
  }
  assert(
    heard.every((count) => count > 1),
    'all three layers should have a turn',
  )
  assert(quiet > 1200 * 0.7, 'most of the minute should belong to the background')
})

test('white, pink, and brown noise have progressively more low-frequency energy', () => {
  const ratios = []
  for (const name of ['white', 'pink', 'brown']) {
    const e = engineWith({ [name]: 1 })
    render(e, RATE)
    const [left] = render(e, RATE * 3)
    const amount = 1 - Math.exp((-2 * Math.PI * 240) / RATE)
    let low = 0
    let energy = 0
    for (const sample of left) {
      low += (sample - low) * amount
      energy += low * low
    }
    ratios.push(Math.sqrt(energy / left.length) / rms(left))
  }
  assert(ratios[0] < 0.22 && ratios[1] > 2 * ratios[0], JSON.stringify(ratios))
  assert(ratios[2] > 0.7 && ratios[2] > 1.55 * ratios[1], JSON.stringify(ratios))
})

// The first difference emphasizes fast changes. Compare 10 ms windows so
// an occasional dry crack can still stand out above a quiet fire.
function texture(name, rate, seed) {
  const e = engineWith({ [name]: 1 }, seed, rate)
  render(e, rate)
  const [samples] = render(e, 12 * rate)
  const size = rate / 100
  const windows = []
  let changes = 0
  let previous = samples[0]
  for (let i = 0; i < samples.length; i += size) {
    let energy = 0
    for (let n = i; n < i + size; n++) {
      energy += (samples[n] - previous) ** 2
      previous = samples[n]
    }
    windows.push(Math.sqrt(energy / size))
    changes += energy
  }
  windows.sort((a, b) => a - b)
  const at = (p) => windows[Math.floor(p * windows.length)]
  return {
    brightness: Math.sqrt(changes / samples.length) / rms(samples),
    burst: at(0.99) / at(0.5),
    peak: at(0.999) / at(0.5),
  }
}

test('brown noise stays deep and even while fire has distinct, intermittent crackles', () => {
  for (const rate of [44100, 48000]) {
    for (const seed of ['quiet', 'listening', 'hearth-listening']) {
      const noise = texture('brown', rate, seed)
      assert(noise.brightness < 0.04 && noise.peak < 2, JSON.stringify(noise))
      const fire = texture('fire', rate, seed)
      assert(fire.brightness < 0.1 && fire.burst > 2.2 && fire.peak > 3, JSON.stringify(fire))
    }
  }
})

test('outdoor scenes keep broadband hiss below the foreground', () => {
  for (const id of ['rain', 'stream', 'waves', 'wind', 'city']) {
    const sound = texture(id, 48000, 'weather')
    assert(sound.brightness < 0.28, id + ' has too much steady treble')
    assert(sound.burst > 1.5, id + ' is missing foreground variations')
  }
})

test('the train follows the direction of the on-screen crossing in stereo', () => {
  function crossing(direction) {
    const city = engineWith({ city: 0.6 })
    city.cue({ kind: 'train', duration: 8, direction })
    const [left, right] = render(city, RATE * 8)
    const balance = (start, end) => {
      const level = (channel) => rms(channel.subarray(start * RATE, end * RATE))
      return level(left) - level(right)
    }
    return [balance(1, 3.5), balance(4.5, 7)]
  }
  const [eastIn, eastOut] = crossing(1)
  const [westIn, westOut] = crossing(-1)
  assert(eastIn > westIn && eastOut < westOut)
})

test('full mixes sustain real-time processing with headroom at context sample rates', () => {
  for (const rate of [8000, 16000, 22050, 32000, 44100, 48000, 88200, 96000, 192000]) {
    const e = engineWith(ALL, 'rate-test', rate)
    e.setWeather({ wind: 1, movement: 1, intensity: 1, detail: 1 })
    const start = performance.now()
    const output = render(e, Math.round(rate * 1.5))
    const elapsed = performance.now() - start
    const { peak, rms: overall } = stats(output)
    assert(elapsed < 1500, `${rate} Hz processed 1.5 seconds in ${elapsed.toFixed(1)} ms`)
    assert(peak < 0.55 && overall > 0.045 && overall < 0.11, `${rate} Hz peak ${peak}, RMS ${overall}`)
  }
})

test('muted render cost is a small fraction of the full mixer', () => {
  const frames = 128
  const blocks = 1800
  const empty = new AmbienceEngine(48000, SEED)
  const busy = engineWith(ALL, SEED, 48000)
  const [left, right] = stereo(frames)
  const time = (e) => {
    const start = performance.now()
    for (let i = 0; i < blocks; i++) e.process(left, right)
    return performance.now() - start
  }
  time(empty)
  time(busy)
  const idle = time(empty)
  const all = time(busy)
  assert(idle < all * 0.35, `idle ${idle.toFixed(2)} ms, active ${all.toFixed(2)} ms`)
})

test('worklet registers a seeded stereo renderer and handles both message types', async () => {
  let registered
  globalThis.AudioWorkletProcessor = class {
    port = { onmessage: null }
  }
  globalThis.sampleRate = 48000
  globalThis.registerProcessor = (name, processor) => {
    assert.equal(name, 'emberfall')
    registered = processor
  }
  try {
    await import('../public/audio/engine.js?worklet-test')
    assert.equal(typeof registered, 'function')
    const worklet = new registered({ processorOptions: { seed: 'worklet' } })
    const reference = new AmbienceEngine(48000, 'worklet')
    const actual = stereo(128)
    const expected = stereo(128)
    assert.equal(worklet.process([], [actual]), true)
    assert.deepEqual(actual, expected)
    const levels = { fire: 0.6, waves: 0.7 }
    const weather = { wind: 0.92, movement: 0.12 }
    worklet.port.onmessage({ data: { type: 'mix', levels } })
    worklet.port.onmessage({ data: { type: 'weather', weather } })
    worklet.port.onmessage({ data: null })
    reference.setMix(levels)
    reference.setWeather(weather)
    for (let i = 0; i < 200; i++) {
      reference.process(...expected)
      assert.equal(worklet.process([], [actual]), true)
      assert.deepEqual(actual, expected)
    }
    assert(actual[0].some(Boolean))
    assert.notDeepEqual(actual[0], actual[1])
    assert.equal(worklet.process([], []), true)
  } finally {
    delete globalThis.AudioWorkletProcessor
    delete globalThis.sampleRate
    delete globalThis.registerProcessor
  }
})

test('scene events affect their own voices, respect mute, and stay within headroom', () => {
  for (const [id, event] of [
    ['fire', { kind: 'stoke' }],
    ['city', { kind: 'train', duration: 6, direction: -1 }],
    ['thunder', { kind: 'lightning' }],
    ['pages', { kind: 'page' }],
    ['cups', { kind: 'cup' }],
    ['rails', { kind: 'bridge' }],
  ]) {
    const heard = engineWith({ [id]: 0.83 })
    const control = engineWith({ [id]: 0.83 })
    const muted = engineWith({ [id]: 0 })
    heard.cue(event)
    muted.cue(event)
    const sample = render(heard, RATE * 9)
    assert.notDeepEqual(sample, render(control, RATE * 9), id)
    assert(stats(sample).peak < 0.94, id)
    assert.equal(stats(render(muted, RATE)).rms, 0)
    const unrelated = engineWith({ pink: 0.62 })
    unrelated.cue(event)
    assert.deepEqual(render(unrelated, RATE), render(engineWith({ pink: 0.62 }), RATE))
  }
})
