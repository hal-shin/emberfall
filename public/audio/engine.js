// The same sample clock and random streams drive the worklet and offline renders.
export const LAYERS = Object.freeze([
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
])

const TAU = 2 * Math.PI
const UINT_SCALE = 1 / 4294967296
const quiet = 0.00008
const smooth = (x) => x * x * (3 - 2 * x)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const poleAmount = (hz, rate) => 1 - Math.exp((-TAU * Math.min(hz, rate * 0.45)) / rate)
const decay = (seconds, rate) => Math.exp(-1 / (seconds * rate))
const wrap = (radians) => (radians >= TAU ? radians - TAU : radians)

function hash(value) {
  let state = 2166136261
  for (const character of String(value ?? 'emberfall')) {
    state = Math.imul(state ^ character.codePointAt(0), 16777619)
  }
  return (state ^ (state >>> 16)) >>> 0
}

class Voice {
  constructor(rate, seed) {
    this.rate = rate
    this.r0 = seed | 0
    this.r1 = hash(seed + ':phase') | 0
    this.r2 = hash(seed + ':space') | 0
    this.r3 = hash(seed + ':color') | 1
    this.noiseLevel = Math.sqrt(rate / 44100)
    this.side = 0
  }

  // xoshiro128++ keeps four words of state for each independent stream.
  // A 32-bit noise stream can wrap within one long listening session.
  random() {
    let a = this.r0,
      b = this.r1,
      c = this.r2,
      d = this.r3
    const sum = (a + d) | 0
    const value = (((sum << 7) | (sum >>> 25)) + a) >>> 0
    const shift = b << 9
    c ^= a
    d ^= b
    this.r1 = b ^ c
    this.r0 = a ^ d
    this.r2 = c ^ shift
    this.r3 = (d << 11) | (d >>> 21)
    return value * UINT_SCALE
  }

  noise() {
    return (2 * this.random() - 1) * this.noiseLevel
  }

  between(min, max) {
    return min + (max - min) * this.random()
  }

  seconds(min, max) {
    return Math.round(this.rate * this.between(min, max))
  }

  pitch(hz) {
    return (TAU * Math.min(hz, this.rate * 0.43)) / this.rate
  }
}

class Pole {
  constructor(hz, rate) {
    this.amount = poleAmount(hz, rate)
    this.value = 0
  }

  next(input) {
    this.value += this.amount * (input - this.value)
    return this.value
  }

  high(input) {
    return input - this.next(input)
  }
}

// Constant-peak bandpass, with transposed state to keep narrow bands stable.
class Band {
  constructor(hz, q, rate) {
    const omega = (TAU * Math.min(hz, rate * 0.42)) / rate
    const alpha = Math.sin(omega) / (2 * q)
    this.gain = alpha / (1 + alpha)
    this.feedback1 = (-2 * Math.cos(omega)) / (1 + alpha)
    this.feedback2 = (1 - alpha) / (1 + alpha)
    this.z1 = 0
    this.z2 = 0
  }

  next(input) {
    const source = this.gain * input
    const output = source + this.z1
    this.z1 = this.z2 - this.feedback1 * output
    this.z2 = -source - this.feedback2 * output
    return output
  }
}

// A small pool of damped resonances models individual pops, impacting drops and bubbles.
class Particles {
  constructor(voice, polyphony) {
    this.voice = voice
    this.notes = Array.from({ length: polyphony }, () => ({ age: 0, level: 0 }))
    this.side = 0
  }

  strike({ frequency, length, attack, amplitude, pan, rasp, glide }) {
    let note = this.notes[0]
    for (const candidate of this.notes) {
      if (candidate.level < note.level) note = candidate
    }
    // Protect overlapping transients from being cut off by a new event.
    if (note.level >= quiet) return
    const { voice } = this
    note.age = 0
    note.level = amplitude
    note.decay = decay(length, voice.rate)
    note.attack = 1 / (attack * voice.rate)
    note.pan = pan
    note.rasp = rasp
    note.phase = 0
    note.pitch = voice.pitch(frequency)
    note.bend = voice.pitch(frequency * (1 + glide)) - note.pitch
    note.slide = decay(length * 0.6, voice.rate)
  }

  next(noise) {
    let mid = 0
    let side = 0
    for (let i = 0; i < this.notes.length; i++) {
      const note = this.notes[i]
      if (note.level < quiet) continue
      const attack = Math.min(1, note.age * note.attack)
      const sample = note.level * attack * (Math.sin(note.phase) + note.rasp * noise)
      note.age++
      note.level *= note.decay
      note.phase = wrap(note.phase + note.pitch + note.bend)
      note.bend *= note.slide
      mid += sample
      side += sample * note.pan
    }
    this.side = side
    return mid
  }
}

class Reflections {
  constructor(rate, early, lateral, late) {
    this.early = Math.round(rate * early)
    this.lateral = Math.round(rate * lateral)
    this.late = Math.round(rate * late)
    this.history = new Float32Array(this.late + 1)
    this.position = 0
    this.side = 0
  }

  next(input) {
    const { history, position } = this
    const early = history[(position + history.length - this.early) % history.length]
    const lateral = history[(position + history.length - this.lateral) % history.length]
    const late = history[(position + history.length - this.late) % history.length]
    history[position] = input
    this.position = (position + 1) % history.length
    this.side = 0.1 * early - 0.077 * lateral + 0.036 * late
    return 0.13 * early + 0.095 * lateral + 0.046 * late
  }
}

// A two-pole low pass keeps energy outside a source's audible range from
// leaking through the wide skirts of a single resonator.
class LowPass {
  constructor(hz, rate, q = 0.68) {
    const omega = TAU * Math.min(hz / rate, 0.43)
    const cos = Math.cos(omega)
    const alpha = Math.sin(omega) / (2 * q)
    this.gain = ((1 - cos) * 0.5) / (1 + alpha)
    this.feedback1 = (2 * cos) / (1 + alpha)
    this.feedback2 = (alpha - 1) / (1 + alpha)
    this.z1 = this.z2 = 0
  }

  next(input) {
    const x = this.gain * input
    const y = x + this.z1
    this.z1 = x + x + this.z2 + this.feedback1 * y
    this.z2 = x + this.feedback2 * y
    return y
  }
}

// Reflections arrive at different times from each side. Scatter their energy
// between paths on each bounce and absorb treble faster than low frequencies.
class Space {
  constructor(rate, scale, feedback, cutoff) {
    const path = (seconds) => new Float32Array(Math.max(2, Math.round(seconds * scale * rate)))
    this.a = path(0.0113)
    this.b = path(0.0179)
    this.c = path(0.0233)
    this.d = path(0.0317)
    this.ia = this.ib = this.ic = this.id = 0
    this.ta = this.tb = this.tc = this.td = 0
    this.feedback = feedback
    this.damp = poleAmount(cutoff, rate)
    this.side = 0
  }

  next(input) {
    const k = this.damp
    const a = (this.ta += k * (this.a[this.ia] - this.ta))
    const b = (this.tb += k * (this.b[this.ib] - this.tb))
    const c = (this.tc += k * (this.c[this.ic] - this.tc))
    const d = (this.td += k * (this.d[this.id] - this.td))
    const common = (a + b + c + d) * 0.5
    this.a[this.ia] = input + this.feedback * (common - a)
    this.b[this.ib] = input + this.feedback * (common - b)
    this.c[this.ic] = -input + this.feedback * (common - c)
    this.d[this.id] = input + this.feedback * (common - d)
    if (++this.ia === this.a.length) this.ia = 0
    if (++this.ib === this.b.length) this.ib = 0
    if (++this.ic === this.c.length) this.ic = 0
    if (++this.id === this.d.length) this.id = 0
    this.side = 0.5 * (a - b - c + d)
    return 0.5 * (a + b - c - d)
  }
}

// One patch of burning wood. Splinters release a cluster of pressure
// impulses, with short noisy tails in the grain and a lower knock in the
// log. No pitch oscillator or pitch envelope is involved in a crack.
class Kindling {
  constructor(voice, color) {
    this.rate = voice.rate
    this.grain = new Band(2270 * color, 0.8, voice.rate)
    this.bark = new Band(830 * color, 0.93, voice.rate)
    this.wood = new Band(260 * color, 0.68, voice.rate)
    this.edge = new LowPass(6700 * color, voice.rate)
    this.wait = voice.seconds(0.03, 0.37)
    this.crack = this.flake = this.fragments = 0
    this.activity = 0.5
    this.coal = new Band(3680 * color, 0.68, voice.rate)
    this.cinder = 0
    this.grit = 0
    this.lull = voice.between(0.35, 0.98)
    this.sparkle = this.lull
    this.inertia = 1 - decay(0.23, this.rate)
    this.turn = 0
    this.fade = decay(0.012, voice.rate)
    this.quick = decay(0.0021, voice.rate)
    this.period = 0
    this.force = 0
  }

  stoke(voice) {
    this.wait = voice.seconds(0.004, 0.052)
    this.fragments = 0
    this.force = 1
    this.turn = voice.seconds(0.52, 1.38)
    this.lull = 1.0
  }

  next(voice, heat) {
    let impulse = 0
    if (--this.turn <= 0) {
      this.turn = voice.seconds(0.31, 3.1)
      this.lull = 0.068 + 0.932 * voice.random() ** 1.65
    }
    this.sparkle += this.inertia * (this.lull - this.sparkle)
    if (--this.period <= 0) {
      this.period = voice.seconds(0.35, 2.3)
      this.activity = 0.32 + 1.3 * voice.random() ** 2
    }
    if (--this.wait <= 0) {
      if (!this.fragments) {
        // A larger split leaves a trail of smaller ones nearby.
        const size = this.force || voice.random() ** 4
        this.force = 0
        this.fragments =
          voice.random() < 0.24 + size * 0.5 ? Math.ceil(voice.between(1, 5 + size * 6)) : 0
        this.mass = (0.088 + 0.7 * size) * heat
        this.fade = decay(voice.between(0.0028, 0.01) * (0.64 + size), this.rate)
      } else {
        this.mass *= voice.between(0.28, 0.81)
        this.fragments--
      }
      this.wait = this.fragments
        ? voice.seconds(0.001, 0.009) + Math.round(voice.random() ** 3 * 0.096 * this.rate)
        : voice.seconds(0.018, 0.36) / (this.activity * heat)
      impulse = (voice.random() < 0.5 ? -1 : 1) * this.mass
      this.crack = Math.max(this.crack, this.mass)
      this.flake = this.mass
    }
    // Very small pockets fracture much more frequently than whole logs.
    // Separate their timing from the louder splits and vary the density.
    if (--this.cinder <= 0) {
      this.cinder = voice.seconds(0.0002, 0.017) / ((0.52 + 0.82 * this.sparkle) * heat)
      this.grit = voice.noise() * (0.018 + 0.29 * voice.random() ** 3) * (0.25 + this.sparkle)
    }
    this.grit *= this.quick
    this.crack *= this.fade
    this.flake *= this.quick
    const splinters = this.crack * voice.noise()
    const burst = impulse * (this.rate / 44100)
    const sharp = this.grain.next(burst * 0.88 + splinters * 0.45)
    const shell = this.bark.next(burst * 0.93 + splinters * 0.52)
    const body = this.wood.next(burst * 0.97 + splinters * 0.5)
    const sparks = this.coal.next(this.grit * voice.noise() + this.flake * 0.4 * voice.noise())
    return this.edge.next(sharp + shell + body + sparks)
  }
}

class Fire extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.base = new Band(92, 0.63, rate)
    this.draft = new LowPass(174, rate)
    this.hollow = new Band(275, 0.85, rate)
    this.heat = new LowPass(760, rate)
    this.flue = new LowPass(420, rate)
    this.sideAir = new Band(230, 0.61, rate)
    this.air = new LowPass(2120, rate)
    this.flicker = new Pole(5, rate)
    this.eddy = new Pole(27, rate)
    this.left = new Kindling(this, 0.79)
    this.right = new Kindling(this, 1.23)
    this.stone = new Space(rate, 0.5, 0.41, 4150)
    this.current = this.goal = 0.78
    this.drift = 1 - decay(0.38, rate)
    this.wait = this.boost = 0
    this.release = decay(1.28, rate)
  }

  cue() {
    this.left.stoke(this)
    this.right.stoke(this)
    this.boost = 1
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.goal = this.between(0.38, 1.02)
      this.wait = this.seconds(0.17, 1.92)
    }
    this.current += this.drift * (this.goal - this.current)
    this.boost *= this.release
    const fuel = 0.74 + 0.47 * weather.intensity + 0.28 * this.boost
    const gust = this.current + 6.1 * this.flicker.next(this.noise())
    const flutter = Math.max(0, gust + 6 * this.eddy.next(this.noise()))
    const roar = this.draft.next(this.base.next(this.noise()))
    const air = this.heat.next(this.hollow.next(this.noise()))
    const bed = fuel * (roar * (0.88 + 0.69 * gust) + air * (0.27 + 0.47 * flutter))
    const airSide = this.flue.next(this.sideAir.next(this.noise())) * (0.11 + 0.19 * flutter)
    const flame = this.air.next(this.noise()) * (0.017 + 0.063 * flutter * flutter)
    const activity = (0.76 + weather.detail * 0.31 + 0.17 * this.current) * (1 + 0.19 * this.boost)
    const l = this.left.next(this, activity)
    const r = this.right.next(this, activity)
    const crack = (l + r) * 0.84
    const reflection = this.stone.next(crack + flame + bed * 0.47)
    this.side = airSide + (l - r) * 0.44 + this.stone.side * 0.26 + flame * 0.28
    return bed + flame + crack + 0.14 * reflection
  }
}

class Rain extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.floor = new Band(720, 0.75, rate)
    this.spray = new Band(3790, 0.58, rate)
    this.sides = new Band(2500, 0.7, rate)
    this.patter = new Particles(this, 14)
    this.event = { attack: 0.0012 }
    this.wait = this.seconds(0.02, 0.05)
    this.breath = 0
  }

  next(weather) {
    const noise = this.noise()
    const spray = this.spray.next(noise)
    const sheet = (0.86 + 0.27 * weather.intensity) * (0.85 + 0.15 * Math.sin(this.breath))
    this.breath = wrap(this.breath + (0.5 + 0.45 * weather.wind) / this.rate)
    if (--this.wait <= 0) {
      const event = this.event
      const near = this.random() < 0.19
      event.frequency = near ? this.between(575, 1550) : this.between(1400, 4600)
      event.length = near ? this.between(0.008, 0.022) : this.between(0.002, 0.006)
      event.amplitude = near ? this.between(0.047, 0.12) : this.between(0.013, 0.068)
      event.pan = this.between(-0.92, 0.92)
      event.rasp = near ? 1.3 : 2
      event.glide = this.between(-0.28, 0.38)
      this.patter.strike(event)
      this.wait = this.seconds(0.002, 0.049) / (0.72 + 0.63 * weather.detail)
    }
    const drops = this.patter.next(spray)
    this.side = 0.43 * sheet * this.sides.next(this.noise()) + this.patter.side
    return sheet * (0.66 * this.floor.next(noise) + 0.37 * spray) + drops
  }
}

class Thunder extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.low = new Band(61, 0.75, rate)
    this.roll = new Band(108, 1.15, rate)
    this.rip = new Band(255, 0.88, rate)
    this.sky = new Band(420, 0.68, rate)
    this.sides = new Band(125, 0.85, rate)
    this.pressure = new Pole(8.9, rate)
    this.wait = this.seconds(1.0, 2.2)
    this.time = -10
    this.pan = 0
    this.mass = 1
    this.echoDelay = 1.3
    this.aftershock = 0.4
  }

  cue() {
    // Give the light a head start and let the previous roll decay.
    this.wait = Math.max(this.seconds(1.45, 3.45), this.time < 0 ? 0 : this.rate * (5 - this.time))
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.wait = this.seconds(6.7, 15) / (0.78 + 0.44 * weather.movement)
      this.time = 0
      this.pan = this.between(-0.52, 0.52)
      this.mass = this.between(0.74, 1.26)
      this.echoDelay = this.between(0.55, 1.8)
      this.aftershock = this.between(0.25, 0.7)
    }
    this.time += 1 / this.rate
    const t = this.time
    let front = 0
    let tail = 0
    if (t >= 0 && t < 8) {
      front = Math.min(1, t * 19) * Math.exp(-3.7 * t)
      const lag = Math.max(0, t - this.echoDelay)
      const echo = (1 - Math.exp(-4.2 * lag)) * Math.exp(-0.9 * lag)
      tail = ((1 - Math.exp(-3.4 * t)) * Math.exp(-0.72 * t) + this.aftershock * echo) * this.mass
    }
    const noise = this.noise()
    const pressure = 1 + 3.3 * this.pressure.next(noise)
    const bass = this.low.next(noise)
    const roll = this.roll.next(noise)
    const crack = this.rip.next(noise)
    const sky = this.sky.next(noise)
    const body =
      pressure * (tail * (2.45 * bass + 1.92 * roll + 0.4 * crack) + front * (1.5 * crack + 0.52 * sky))
    this.side = body * this.pan * 0.6 + (0.2 + tail * 0.85) * this.sides.next(this.noise())
    const distance = 0.78 + 0.48 * weather.intensity
    return distance * (body + 0.48 * bass + 0.36 * roll + 0.062 * sky)
  }
}

class Wind extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.body = new Band(215, 0.55, rate)
    this.air = new Band(1030, 0.67, rate)
    this.leaves = new Band(3100, 0.75, rate)
    this.sides = new Band(530, 0.67, rate)
    this.turbulence = new Pole(2.2, rate)
    this.phase = 0
    this.veer = 0.54
    this.strength = 0.42
    this.target = 0.42
    this.wait = this.seconds(1.1, 2.4)
    this.lag = 1 - decay(0.9, rate)
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.wait = this.seconds(0.95, 4.8) / (0.7 + 0.6 * weather.movement)
      this.target = this.between(0.15, 0.88)
    }
    this.strength += (this.target - this.strength) * this.lag
    this.phase = wrap(this.phase + (0.52 + 0.62 * weather.movement) / this.rate)
    this.veer = wrap(this.veer + 0.43 / this.rate)
    const noise = this.noise()
    const billow = 0.39 + this.strength * (0.49 + 0.34 * weather.wind) + Math.sin(this.phase) * 0.12
    const eddy = 1 + 2.7 * this.turbulence.next(noise)
    const middle = billow * eddy * (1.8 * this.body.next(noise) + 0.65 * this.air.next(noise))
    const leaves = this.leaves.next(noise) * (0.06 + 0.32 * billow * billow * eddy) * weather.detail
    this.side = billow * this.sides.next(this.noise()) * 0.56 + middle * 0.33 * Math.sin(this.veer)
    return middle + leaves
  }
}

class Waves extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.deep = new Band(130, 0.77, rate)
    this.surf = new Band(575, 0.71, rate)
    this.foam = new Band(2240, 0.68, rate)
    this.pebbles = new Band(3750, 0.78, rate)
    this.sides = new Band(780, 0.59, rate)
    this.gurgle = new Pole(12, rate)
    this.phase = 0.16
    this.period = this.between(5.3, 8.8)
    this.height = this.between(0.72, 0.96)
    this.pan = this.between(-0.48, 0.48)
    this.nextHeight = this.height
    this.nextPan = this.pan
  }

  next(weather) {
    this.phase += (0.8 + 0.42 * weather.movement) / (this.period * this.rate)
    if (this.phase >= 1) {
      this.phase -= 1
      this.period = this.between(5.3, 9.9)
      this.nextHeight = this.between(0.56, 1.2)
      this.nextPan = this.between(-0.68, 0.68)
    }
    this.height += ((this.nextHeight - this.height) / this.rate) * 1.9
    this.pan += ((this.nextPan - this.pan) / this.rate) * 1.6
    const phase = this.phase
    const surge = Math.sin(Math.PI * phase)
    const breakAt = 0.37
    const crest =
      phase < breakAt
        ? smooth(phase / breakAt) ** 3
        : Math.exp(-(phase - breakAt) * 5.0) * (1 - smooth((phase - breakAt) / (1 - breakAt)))
    const wash = surge * surge * (1 - Math.exp(-phase * 6.5))
    const power = this.height * (0.78 + 0.44 * weather.intensity)
    const noise = this.noise()
    const deep = this.deep.next(noise)
    const surf = this.surf.next(noise)
    const foam = this.foam.next(noise)
    const stones = this.pebbles.next(noise) * (1 + 4.8 * this.gurgle.next(noise))
    const body =
      power * ((0.23 + 1.66 * surge * surge) * deep + (0.07 + 1.35 * crest + 0.47 * wash) * surf)
    const texture =
      power *
      ((0.63 * crest + 0.25 * wash) * foam + 0.27 * wash * stones) *
      (0.76 + 0.47 * weather.detail)
    this.side =
      (0.17 + 0.69 * power * wash) * this.sides.next(this.noise()) + this.pan * (body + texture) * 0.45
    return body + texture
  }
}

class Stream extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.flow = new Band(860, 0.65, rate)
    this.splash = new Band(2280, 0.62, rate)
    this.sides = new Band(1420, 0.76, rate)
    this.eddies = new Pole(17, rate)
    this.bubbles = new Particles(this, 18)
    this.event = { attack: 0.0015, rasp: 0.38 }
    this.wait = this.seconds(0.008, 0.04)
    this.phase = 0
  }

  next(weather) {
    const noise = this.noise()
    const eddies = 1 + 4.2 * this.eddies.next(noise)
    const ripple = 0.88 + 0.14 * Math.sin(this.phase) + 0.1 * Math.sin(this.phase * 2)
    this.phase = wrap(this.phase + (0.75 + 0.64 * weather.movement) / this.rate)
    if (--this.wait <= 0) {
      const event = this.event
      const hollow = this.random() < 0.22
      event.frequency = hollow ? this.between(430, 820) : this.between(805, 2280)
      event.length = hollow ? this.between(0.013, 0.031) : this.between(0.004, 0.017)
      event.amplitude = hollow ? this.between(0.052, 0.16) : this.between(0.027, 0.105)
      event.pan = this.between(-0.82, 0.82)
      event.glide = this.between(-0.46, -0.13)
      this.bubbles.strike(event)
      this.wait = this.seconds(0.003, 0.031) / (0.72 + 0.56 * weather.detail)
    }
    const splash = this.splash.next(noise)
    const bubbles = this.bubbles.next(splash)
    const volume = (0.87 + 0.26 * weather.intensity) * ripple
    this.side = volume * (0.49 * this.sides.next(this.noise()) + this.bubbles.side)
    return volume * (0.65 * this.flow.next(noise) * eddies + 0.31 * splash + bubbles)
  }
}

class City extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.road = new Band(180, 0.75, rate)
    this.haze = new Band(540, 0.62, rate)
    this.alley = new Band(340, 0.69, rate)
    this.tires = new Band(960, 0.72, rate)
    this.motor = new Band(105, 1.05, rate)
    this.breath = 0
    this.wait = this.seconds(0.3, 1.1)
    this.cars = Array.from({ length: 3 }, () => ({ position: 1 }))
    this.train = 1
    this.axle = new Band(675, 1.6, rate)
    this.rail = new Band(82, 1.2, rate)
  }

  cue({ duration, direction }) {
    if (this.train < 1 || !Number.isFinite(duration)) return
    this.train = 0
    this.trainStep = 1 / (Math.max(1, Math.min(duration, 60)) * this.rate)
    this.trainDirection = direction === -1 ? -1 : 1
    this.wheel = 0
    this.whine = this.pitch(this.between(315, 427))
  }

  next(weather) {
    const noise = this.noise()
    const road = this.road.next(noise)
    const haze = this.haze.next(noise)
    const tires = this.tires.next(noise)
    const motor = this.motor.next(noise)
    if (--this.wait <= 0) {
      const car = this.cars.find((candidate) => candidate.position >= 1)
      if (car) {
        car.position = 0
        car.step = 1 / this.seconds(3.5, 8.0)
        car.direction = this.random() < 0.5 ? -1 : 1
        car.gain = this.between(0.42, 1.1)
        car.weight = this.between(0.29, 0.87)
        car.pitch = this.pitch(this.between(68, 132))
        car.rattle = this.pitch(this.between(13, 23))
        car.phase = 0
        car.rattlePhase = 0
      }
      this.wait = this.seconds(1.9, 5.1) / (0.75 + 0.57 * weather.movement)
    }
    let traffic = 0
    let passingSide = 0
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i]
      if (car.position >= 1) continue
      const pos = car.position
      const near = Math.sin(Math.PI * pos) ** 2
      const doppler = Math.tanh((0.47 - pos) * 8.0) * (0.085 + car.weight * 0.095)
      const engine = Math.sin(car.phase) + 0.28 * Math.sin(car.phase * 2)
      const flutter = 0.86 + 0.14 * Math.sin(car.rattlePhase)
      const sample =
        car.gain *
        near *
        (car.weight * (1.4 * motor + 0.073 * engine * flutter) +
          (0.54 + 0.52 * near) * tires +
          0.68 * road)
      passingSide += sample * car.direction * (pos * 2 - 1) * 1.15
      traffic += sample
      car.position += car.step
      car.phase = wrap(car.phase + car.pitch * (1 + doppler))
      car.rattlePhase = wrap(car.rattlePhase + car.rattle)
    }
    if (this.train < 1) {
      // Six carriages cross the viaduct. Follow the two sets of wheels
      // under each car as they reach the joint in the middle of the bridge.
      const pos = this.train
      const atJoint = (1.51 * pos + 0.121 - 0.5) * 7.82
      const near = Math.sin(Math.PI * pos) ** 2
      const gap = Math.abs(atJoint - Math.round(atJoint))
      const click = atJoint > 0 && atJoint < 6 ? Math.exp(-43 * Math.abs(gap - 0.14)) : 0
      const rail = this.rail.next(noise)
      const metal = this.axle.next(noise)
      const wheels = (1.55 + click * 1.9) * rail + (0.27 + click) * metal
      const brake = Math.sin(this.wheel) * (0.013 + 0.012 * weather.intensity)
      const train = near * (wheels + brake + 0.36 * tires)
      traffic += train
      passingSide += train * this.trainDirection * (pos * 2 - 1) * 0.86
      this.wheel = wrap(this.wheel + this.whine * (1.03 - 0.06 * pos))
      this.train += this.trainStep
    }
    this.breath = wrap(this.breath + (TAU * 60) / this.rate)
    const hum =
      0.007 * Math.sin(this.breath) +
      0.016 * Math.sin(this.breath * 2) +
      0.006 * Math.sin(this.breath * 3)
    this.side = 0.31 * this.alley.next(this.noise()) + passingSide
    return (0.84 + 0.31 * weather.intensity) * (1.35 * road + 0.28 * haze + hum + traffic)
  }
}

// Frequency contours for liquid two-tone whistles, short tweets, and rolling trills.
const SONGS = [
  { center: 2450, length: 0.145, rise: 0.63, end: 0.86, harmonics: 0.17, flutter: 0.013 },
  { center: 3300, length: 0.096, rise: 1.03, end: 0.67, harmonics: 0.11, flutter: 0.025 },
  { center: 1860, length: 0.235, rise: 0.5, end: 1.14, harmonics: 0.24, flutter: 0.038 },
  { center: 4010, length: 0.074, rise: 0.91, end: 0.78, harmonics: 0.065, flutter: 0.017 },
]

class Birds extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.callers = [
      { wait: this.seconds(0.44, 0.95), direction: -1, syllable: 0, progress: 1 },
      { wait: this.seconds(2.5, 5.5), direction: 1, syllable: 0, progress: 1 },
    ]
    this.breath = new Band(3550, 0.79, rate)
    this.reflections = new Reflections(rate, 0.022, 0.043, 0.074)
  }

  sing(bird, weather) {
    if (!bird.syllable) {
      bird.song = SONGS[Math.floor(this.random() * SONGS.length)]
      bird.syllable = 2 + Math.floor(this.random() * 5)
      bird.shift = this.between(0.84, 1.16)
      bird.pan = bird.direction * this.between(0.29, 0.74)
      bird.distance = this.between(0.5, 1.0)
    }
    const { song } = bird
    bird.progress = 0
    bird.step = 1 / (this.rate * song.length * this.between(0.74, 1.38))
    bird.pitch = this.pitch(
      Math.min(this.rate * 0.39, song.center * bird.shift * this.between(0.91, 1.07)),
    )
    bird.phase = 0
    bird.volume = this.between(0.53, 0.88) * bird.distance
    bird.bend = this.between(0.38, 0.63)
    bird.flutter = this.between(2.0, 5.8)
    bird.syllable--
    const gap = bird.syllable ? this.seconds(0.032, 0.19) : this.seconds(1.1, 5.2)
    bird.wait = Math.ceil(1 / bird.step + gap / (0.79 + 0.43 * weather.detail))
  }

  next(weather) {
    const breath = this.breath.next(this.noise())
    let mid = 0
    let side = 0
    for (let i = 0; i < this.callers.length; i++) {
      const bird = this.callers[i]
      if (--bird.wait <= 0) this.sing(bird, weather)
      const t = bird.progress
      if (t >= 1) continue
      const { song, bend } = bird
      const arch =
        t < bend
          ? song.rise + (1 - song.rise) * smooth(t / bend)
          : 1 + (song.end - 1) * smooth((t - bend) / (1 - bend))
      const trill = Math.sin(TAU * t * bird.flutter)
      const envelope = smooth(Math.min(t * 11, 1)) * smooth(Math.min((1 - t) * 3.2, 1))
      const partial = bird.pitch * (arch + song.flutter * trill)
      const upper = clamp01((0.24 - partial / TAU) / 0.045)
      const overtones = upper * song.harmonics * Math.sin(bird.phase * 2 + 0.2 * trill)
      const sample =
        envelope *
        bird.volume *
        (0.85 + 0.15 * trill) *
        (Math.sin(bird.phase) + overtones + 0.14 * breath)
      mid += sample
      side += sample * bird.pan
      bird.phase = wrap(bird.phase + partial)
      bird.progress += bird.step
    }
    const reflection = this.reflections.next(mid)
    const energy = 0.9 + 0.22 * weather.intensity
    this.side = (side + this.reflections.side) * energy
    return (mid + reflection) * energy
  }
}

class Crickets extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.insects = [3940, 4480, 3220, 4760, 2910].map((frequency, index) => {
      const pitch = this.pitch(frequency * this.between(0.91, 1.09))
      return {
        phase: 0,
        pitch,
        harmonic: 0.12 * clamp01((0.24 - pitch / TAU) / 0.045),
        chirp: this.between(0.03, 0.91),
        pace: this.between(0.95, 2.75) / rate,
        pulses: 3 + (index % 3),
        pan: [-0.64, 0.52, -0.18, 0.81, 0.24][index],
        timing: this.between(0.64, 1.24),
        gain: [0.19, 0.17, 0.23, 0.125, 0.095][index],
        time: this.between(0, TAU),
        pattern: (TAU * this.between(0.034, 0.113)) / rate,
      }
    })
    this.grit = new Band(3760, 1.25, rate)
  }

  next(weather) {
    let mid = 0
    let side = 0
    const grit = this.grit.next(this.noise())
    const pace = 0.88 + 0.25 * weather.movement
    const dwell = 0.5 + 0.13 * weather.detail
    for (let i = 0; i < this.insects.length; i++) {
      const insect = this.insects[i]
      insect.chirp += insect.pace * insect.timing * pace
      if (insect.chirp >= 1) {
        insect.chirp -= 1
        insect.timing = this.between(0.71, 1.32)
        insect.pulses = 3 + Math.floor(this.random() * 3)
      }
      insect.time = wrap(insect.time + insect.pattern)
      insect.phase = wrap(insect.phase + insect.pitch)
      if (insect.chirp >= dwell) continue
      const pattern = (insect.chirp / dwell) * insect.pulses
      const t = (pattern % 1) * 1.36
      if (t >= 1) continue
      const wings = smooth(Math.min(t * 5, 1)) * smooth(Math.min((1 - t) * 2.8, 1))
      const grouping = 0.84 + 0.16 * Math.sin((Math.PI * pattern) / insect.pulses)
      const presence = 0.3 + 0.7 * smooth(0.5 + 0.5 * Math.sin(insect.time))
      const sample =
        insect.gain *
        wings *
        grouping *
        presence *
        (Math.sin(insect.phase) + 0.17 * grit + insect.harmonic * Math.sin(insect.phase * 2 + 0.53))
      mid += sample
      side += sample * insect.pan
    }
    this.side = side
    return mid
  }
}

const CHIME_PITCHES = [293.665, 369.994, 440, 493.883, 554.365, 587.33, 739.989, 880]
const BELL_RATIOS = [1, 2.004, 2.79, 4.08, 5.44, 7.23]
const BELL_WEIGHTS = [1, 0.285, 0.38, 0.24, 0.13, 0.075]
const BELL_DAMPING = [1.24, 0.73, 0.6, 0.35, 0.19, 0.096]

class Chimes extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.bells = Array.from({ length: 8 }, () => ({
      strength: 0,
      age: 0,
      pan: 0,
      modes: BELL_RATIOS.map(() => ({ phase: 0, pitch: 0, gain: 0, loss: 0 })),
    }))
    this.wait = this.seconds(0.27, 0.71)
    this.previous = -1
    this.rings = 0
    this.attack = 1 / (rate * 0.012)
    this.reflections = new Reflections(rate, 0.038, 0.069, 0.118)
  }

  ring(weather) {
    let bell = this.bells[0]
    for (const candidate of this.bells) {
      if (candidate.strength < bell.strength) bell = candidate
    }
    if (bell.strength > 0.014) return

    let index = Math.floor(this.random() * CHIME_PITCHES.length)
    if (index === this.previous) index = (index + 3) % CHIME_PITCHES.length
    this.previous = index
    const fundamental = CHIME_PITCHES[index] * this.between(0.995, 1.005)
    const duration = this.between(1.22, 2.38) * (1.1 - index * 0.025)
    bell.age = 0
    bell.pan = this.between(-0.72, 0.72)
    bell.strength = this.between(0.15, 0.31) * (0.87 + 0.28 * weather.intensity)
    for (let i = 0; i < bell.modes.length; i++) {
      const mode = bell.modes[i]
      const hz = fundamental * BELL_RATIOS[i]
      mode.phase = this.between(0, TAU)
      mode.pitch = this.pitch(hz)
      mode.gain =
        bell.strength *
        BELL_WEIGHTS[i] *
        this.between(0.8, 1.16) *
        clamp01((0.43 - hz / this.rate) / 0.06)
      mode.loss = decay(duration * BELL_DAMPING[i], this.rate)
    }
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.ring(weather)
      if (!this.rings && this.random() < 0.4) this.rings = 1 + Math.floor(this.random() * 2)
      this.wait =
        (this.rings ? this.seconds(0.32, 1.16) : this.seconds(2.6, 6.3)) / (0.77 + 0.45 * weather.wind)
      if (this.rings) this.rings--
    }
    let mid = 0
    let side = 0
    for (let i = 0; i < this.bells.length; i++) {
      const bell = this.bells[i]
      if (bell.strength < quiet) continue
      let sample = 0
      for (let j = 0; j < bell.modes.length; j++) {
        const mode = bell.modes[j]
        if (mode.gain < quiet) continue
        sample += mode.gain * Math.sin(mode.phase)
        mode.gain *= mode.loss
        mode.phase = wrap(mode.phase + mode.pitch)
      }
      bell.strength = bell.modes[0].gain
      sample *= smooth(Math.min(1, bell.age * this.attack))
      bell.age++
      mid += sample
      side += sample * bell.pan
    }
    const reflection = this.reflections.next(mid)
    this.side = side + this.reflections.side
    return mid + reflection
  }
}

class Drone extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    // D, A, E, F# form an open major/add-nine chord with room between the low voices.
    this.parts = [
      [73.416, 0.097, -0.11],
      [110, 0.063, 0.25],
      [146.832, 0.049, -0.52],
      [220, 0.047, 0.52],
      [293.665, 0.051, -0.37],
      [369.994, 0.032, 0.33],
      [329.628, 0.03, -0.61],
      [440, 0.021, 0.65],
      [659.255, 0.012, -0.08],
    ].map(([frequency, level, pan]) => ({
      level,
      pan,
      phase: this.between(0, TAU),
      pitch: this.pitch(frequency * this.between(0.998, 1.002)),
      tide: this.between(0, TAU),
      speed: this.pitch(this.between(0.026, 0.092)),
      tremolo: this.between(0.26, 0.63),
    }))
    this.air = new Band(460, 0.63, rate)
    this.sideAir = new Band(640, 0.73, rate)
  }

  next(weather) {
    const air = 0.045 + 0.065 * weather.detail
    let mid = air * this.air.next(this.noise())
    let side = air * this.sideAir.next(this.noise()) * 0.71
    const movement = 0.72 + 0.54 * weather.movement
    const warmth = 0.84 + 0.3 * weather.intensity
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i]
      const tide = Math.sin(part.tide)
      const color = 0.075 + 0.053 * tide
      const sample =
        part.level *
        warmth *
        (1 - part.tremolo * (0.5 + 0.5 * tide)) *
        (Math.sin(part.phase) + color * Math.sin(part.phase * 2 + 0.73))
      mid += sample
      side += sample * (part.pan + 0.12 * tide)
      part.phase = wrap(part.phase + part.pitch * (1 + 0.0016 * tide))
      part.tide = wrap(part.tide + part.speed * movement)
    }
    this.side = side
    return mid
  }
}

// Integrate independent samples for the low, steady sound of brown noise.
// A small leak prevents drift. Very low bass and the residual top octave
// are rolled off so it stays smooth on both small speakers and headphones.
class NoiseColor {
  constructor(rate, color) {
    this.color = color
    this.dc = new Pole(color === 'brown' ? 18 : 24, rate)
    if (color === 'brown') {
      this.integrator = new Pole(31, rate)
      this.soft = new LowPass(1150, rate, 0.57)
      this.air = new Pole(480, rate)
    } else if (color === 'pink') {
      this.bands = [32, 122, 475, 1840, 7190].map((hz) => new Pole(hz, rate))
      this.air = new Pole(9900, rate)
    } else {
      this.air = new LowPass(16200, rate)
    }
  }

  next(noise) {
    if (this.color === 'brown') {
      const brown = this.dc.high(this.integrator.next(noise))
      const body = this.soft.next(brown)
      return 0.34 * body + 0.66 * this.air.next(body)
    }
    if (this.color === 'pink') {
      const b = this.bands
      return this.dc.high(
        this.air.next(
          3.16 * b[0].next(noise) +
            1.64 * b[1].next(noise) +
            0.84 * b[2].next(noise) +
            0.41 * b[3].next(noise) +
            0.21 * b[4].next(noise) +
            0.13 * noise,
        ),
      )
    }
    return this.dc.high(this.air.next(noise))
  }
}

class NoiseLayer extends Voice {
  constructor(rate, seed, name) {
    super(rate, seed)
    // Above 38 kHz the white spectrum is limited by the listening filter.
    // Below that the output rate sets the bandwidth, so keep its RMS level.
    if (name === 'white') this.noiseLevel = Math.sqrt(Math.max(rate, 38000) / 44100)
    this.middle = new NoiseColor(rate, name)
    this.width = new NoiseColor(rate, name)
    this.spread = name === 'brown' ? 0.43 : 0.67
  }

  next(weather) {
    // Rotate independent fields rather than modulating the volume or pitch.
    const a = this.middle.next(this.noise())
    const b = this.width.next(this.noise())
    const sin = (weather.wind - 0.5) * 0.18 + (weather.detail - 0.5) * 0.07
    const cos = Math.sqrt(1 - sin * sin)
    this.side = this.spread * (b * cos + a * sin)
    return a * cos - b * sin
  }
}

const VOICES = [
  Fire,
  Rain,
  Thunder,
  Wind,
  Waves,
  Stream,
  City,
  Birds,
  Crickets,
  Chimes,
  Drone,
  NoiseLayer,
  NoiseLayer,
  NoiseLayer,
]

// Per-voice trims account for the different spectra, event densities and stereo widths.
const GAINS = [1.065, 0.51, 1.01, 0.43, 0.42, 0.49, 0.37, 0.47, 0.79, 0.79, 0.94, 0.137, 0.199, 4.35]
const WEATHER = ['wind', 'intensity', 'movement', 'detail']

function protect(value) {
  const magnitude = Math.abs(value)
  if (magnitude <= 0.65) return value
  const excess = magnitude - 0.65
  // Unity slope at the start of the knee, asymptotically approaching full scale.
  return Math.sign(value) * (0.65 + (0.346 * excess) / (0.346 + excess))
}

export class AmbienceEngine {
  constructor(sampleRate, seed) {
    this.fadeFrames = Math.max(1, Math.round(sampleRate * 0.6))
    this.weatherAmount = 1 - decay(0.85, sampleRate)
    this.weather = { wind: 0.5, intensity: 0.5, movement: 0.5, detail: 0.5 }
    this.weatherTarget = { ...this.weather }
    this.slots = LAYERS.map((name, index) => ({
      voice: new VOICES[index](sampleRate, hash(`${seed ?? 'emberfall'}:${name}`), name),
      trim: GAINS[index],
      level: 0,
      origin: 0,
      target: 0,
      frame: this.fadeFrames,
    }))
    this.active = new Array(LAYERS.length)
  }

  setMix(levels) {
    for (let i = 0; i < LAYERS.length; i++) {
      const value = levels?.[LAYERS[i]]
      if (!Number.isFinite(value)) continue
      const target = clamp01(value)
      const slot = this.slots[i]
      if (target === slot.target) continue
      slot.origin = slot.level
      slot.target = target
      slot.frame = 0
    }
  }

  cue(event) {
    const name =
      event?.kind === 'stoke'
        ? 'fire'
        : event?.kind === 'train'
          ? 'city'
          : event?.kind === 'lightning'
            ? 'thunder'
            : undefined
    if (!name) return
    const slot = this.slots[LAYERS.indexOf(name)]
    if (slot.target > 0) slot.voice.cue(event)
  }

  setWeather(weather) {
    for (const key of WEATHER) {
      const value = weather?.[key]
      if (Number.isFinite(value)) this.weatherTarget[key] = clamp01(value)
    }
  }

  process(left, right) {
    let activeCount = 0
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]
      if (slot.level > 0 || slot.target > 0) this.active[activeCount++] = slot
    }

    const weather = this.weather
    const target = this.weatherTarget
    const amount = this.weatherAmount
    const fade = this.fadeFrames
    if (activeCount === 0) {
      left.fill(0)
      right.fill(0)
      const elapsed = 1 - (1 - amount) ** left.length
      for (const key of WEATHER) weather[key] += (target[key] - weather[key]) * elapsed
      return
    }

    for (let i = 0; i < left.length; i++) {
      weather.wind += (target.wind - weather.wind) * amount
      weather.intensity += (target.intensity - weather.intensity) * amount
      weather.movement += (target.movement - weather.movement) * amount
      weather.detail += (target.detail - weather.detail) * amount
      let l = 0
      let r = 0
      for (let j = 0; j < activeCount; j++) {
        const slot = this.active[j]
        if (slot.frame < fade) {
          slot.frame++
          slot.level =
            slot.frame === fade
              ? slot.target
              : slot.origin + (slot.target - slot.origin) * smooth(slot.frame / fade)
        }
        if (slot.level === 0) continue
        const volume = slot.level * slot.trim
        const mid = slot.voice.next(weather)
        const side = slot.voice.side
        l += (mid + side) * volume
        r += (mid - side) * volume
      }
      left[i] = protect(l)
      right[i] = protect(r)
    }
  }
}

if (typeof AudioWorkletProcessor === 'function' && typeof registerProcessor === 'function') {
  class EmberfallProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super()
      this.engine = new AmbienceEngine(sampleRate, options?.processorOptions?.seed)
      this.port.onmessage = ({ data }) => {
        if (data?.type === 'mix') this.engine.setMix(data.levels)
        if (data?.type === 'cue') this.engine.cue(data.event)
        if (data?.type === 'weather') this.engine.setWeather(data.weather)
      }
    }

    process(_inputs, outputs) {
      const output = outputs[0]
      if (output?.length === 2) this.engine.process(output[0], output[1])
      return true
    }
  }

  registerProcessor('emberfall', EmberfallProcessor)
}
