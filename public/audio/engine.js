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

  // Reserve quiet around a whole phrase, including its decaying tail. Other
  // foreground voices wait for an opening. The underlying ambience never ducks.
  defer(space, min, max) {
    if (space.remaining > 0) return space.remaining + this.seconds(0.65, 2.6)
    space.remaining = this.seconds(min, max)
    return 0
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

// Water falling on a surface produces a brief impact and a much shorter,
// higher splash. A submerged bubble resonates for several cycles. Allocate
// the voices once and retire each one when its energy has dissipated.
class Drops {
  constructor(voice, count) {
    this.voice = voice
    this.pool = Array.from({ length: count }, () => ({
      x: 0,
      y: 0,
      cos: 0,
      sin: 0,
      wet: 0,
      loss: 0,
      pan: 0,
      life: 0,
    }))
    this.count = 0
    this.side = 0
  }

  hit(frequency, cycles, strength, width, pan) {
    if (this.count >= this.pool.length) return
    const v = this.voice
    const drop = this.pool[this.count++]
    const angle = v.pitch(frequency)
    const decayTime = cycles / frequency
    const loss = decay(decayTime, v.rate)
    drop.x = v.random() < 0.5 ? -strength : strength
    drop.y = 0
    drop.cos = Math.cos(angle) * loss
    drop.sin = Math.sin(angle) * loss
    drop.wet = strength * width
    drop.loss = decay(0.72 * decayTime, v.rate)
    drop.pan = pan
    drop.life = Math.ceil(v.rate * decayTime * 8)
  }

  next(spray) {
    let mid = 0
    let side = 0
    const pool = this.pool
    for (let i = this.count - 1; i >= 0; i--) {
      const drop = pool[i]
      const x = drop.x
      drop.x = drop.cos * x - drop.sin * drop.y
      drop.y = drop.sin * x + drop.cos * drop.y
      const sample = drop.y + drop.wet * spray
      drop.wet *= drop.loss
      mid += sample
      side += sample * drop.pan
      if (--drop.life <= 0) {
        pool[i] = pool[--this.count]
        pool[this.count] = drop
      }
    }
    this.side = side
    return mid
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
      this.turn = voice.seconds(0.62, 4.9)
      this.lull = 0.04 + 0.96 * voice.random() ** 2
    }
    this.sparkle += this.inertia * (this.lull - this.sparkle)
    if (--this.period <= 0) {
      this.period = voice.seconds(0.35, 2.3)
      this.activity = 0.22 + 1.19 * voice.random() ** 2
    }
    if (--this.wait <= 0) {
      if (!this.fragments) {
        // A larger split leaves a trail of smaller ones nearby.
        const size = this.force || voice.random() ** 4
        this.force = 0
        this.fragments =
          voice.random() < 0.24 + size * 0.5 ? Math.ceil(voice.between(1, 5 + size * 6)) : 0
        this.mass = (0.094 + 0.62 * size) * heat
        this.fade = decay(voice.between(0.0028, 0.01) * (0.64 + size), this.rate)
      } else {
        this.mass *= voice.between(0.28, 0.81)
        this.fragments--
      }
      this.wait = this.fragments
        ? voice.seconds(0.001, 0.009) + Math.round(voice.random() ** 3 * 0.096 * this.rate)
        : voice.seconds(0.045, 0.46) / (this.activity * heat)
      impulse = (voice.random() < 0.5 ? -1 : 1) * this.mass
      this.crack = Math.max(this.crack, this.mass)
      this.flake = this.mass
    }
    // Very small pockets fracture much more frequently than whole logs.
    // Separate their timing from the louder splits and vary the density.
    if (--this.cinder <= 0) {
      this.cinder = voice.seconds(0.0006, 0.024) / ((0.41 + 0.82 * this.sparkle) * heat)
      this.grit = voice.noise() * (0.015 + 0.24 * voice.random() ** 3) * (0.23 + this.sparkle)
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
    return this.edge.next(0.84 * sharp + shell + body + sparks)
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
    const flame = this.air.next(this.noise()) * (0.014 + 0.052 * flutter * flutter)
    const activity = (0.76 + weather.detail * 0.31 + 0.17 * this.current) * (1 + 0.19 * this.boost)
    const l = this.left.next(this, activity)
    const r = this.right.next(this, activity)
    const crack = (l + r) * 0.84
    const reflection = this.stone.next(crack + flame + bed * 0.47)
    this.side = airSide + (l - r) * 0.44 + this.stone.side * 0.26 + flame * 0.28
    return bed + flame + crack + 0.14 * reflection
  }
}

// Uneven patter on leaves, wet paving and the near side of the window.
// The far field is muffled. Individual droplets supply the bright detail.
class Rain extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.near = new Drops(this, 18)
    this.sill = new LowPass(4950, rate)
    this.sillSide = new LowPass(4650, rate)
    this.spray = new Band(3300, 0.65, rate)
    this.glass = new Band(460, 0.91, rate)
    this.wall = new LowPass(980, rate)
    this.floor = new Band(216, 0.72, rate)
    this.sheet = new LowPass(2900, rate)
    this.stereo = new Band(1350, 0.66, rate)
    this.size = new LowPass(3500, rate)
    this.porch = new Space(rate, 0.54, 0.44, 3450)
    this.wait = this.drift = this.drip = 0
    this.current = this.rateTarget = 1
    this.ease = 1 - decay(0.81, rate)
    this.run = 0
    this.direction = 1
  }

  next(weather) {
    if (--this.drift <= 0) {
      this.drift = this.seconds(0.63, 4.6)
      this.rateTarget = this.between(0.76, 1.22)
    }
    this.current += this.ease * (this.rateTarget - this.current)
    const pressure = this.current * (0.82 + 0.34 * weather.intensity)
    if (--this.wait <= 0) {
      const size = this.random() ** 3
      const surface = this.random()
      const large = surface < 0.175
      const frequency =
        (large ? this.between(435, 1150) : this.between(1150, 3950)) / (0.9 + size * 0.34)
      const strength = (large ? 0.199 : 0.168) * (0.24 + size) * this.between(0.6, 1.15)
      this.near.hit(
        frequency,
        this.between(0.69, 1.74),
        strength,
        large ? 0.92 : 1.16,
        this.between(-0.82, 0.82),
      )
      this.wait = Math.ceil(
        (this.rate * (0.00034 + 0.014 * this.random() ** 1.75)) /
          (pressure * (0.8 + 0.43 * weather.detail)),
      )
    }
    if (--this.drip <= 0) {
      if (this.run === 0) {
        this.run = 1 + Math.floor(this.random() ** 2 * 5)
        this.direction = this.between(-0.7, 0.7)
      }
      const size = this.random()
      this.near.hit(
        this.between(345, 870),
        this.between(1.65, 2.52),
        0.138 + 0.146 * size,
        0.56,
        this.direction,
      )
      this.near.hit(this.between(1280, 2680), 1.4, 0.081 + 0.148 * size, 1.35, this.direction)
      this.drip = --this.run ? this.seconds(0.086, 0.213) : this.seconds(0.16, 0.83)
    }
    const haze = this.noise()
    const spray = this.spray.next(this.noise())
    const drops = this.sill.next(this.near.next(spray))
    const floor = this.wall.next(0.51 * this.floor.next(haze) + 0.31 * this.glass.next(haze))
    const behind = this.sheet.next(0.094 * this.noise() + 0.073 * spray)
    const air = this.size.next(this.stereo.next(this.noise()))
    const reflection = this.porch.next(drops + behind)
    this.side =
      0.84 * this.sillSide.next(this.near.side) + 0.27 * this.porch.side + 0.168 * air * pressure
    return pressure * (floor + behind) + 1.01 * drops + 0.27 * reflection
  }
}

// The first pressure front is followed by a rolling series of more distant,
// bass-heavy returns. Their direction and spacing change with every strike.
class Thunder extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.bass = new Band(54, 0.83, rate)
    this.roll = new Band(104, 0.88, rate)
    this.front = new Band(210, 0.83, rate)
    this.wall = new LowPass(226, rate)
    this.ground = new LowPass(176, rate)
    this.horizon = new LowPass(680, rate)
    this.ridge = new Space(rate, 5.41, 0.74, 650)
    this.rattle = new Pole(5.6, rate)
    this.wait = this.seconds(9, 20)
    this.time = -12
    this.mass = this.echo = this.target = this.pan = 0
    this.returns = this.lag = 0
    this.rise = 1 - decay(0.096, rate)
    this.release = decay(0.56, rate)
  }

  cue() {
    // Give lightning a head start and let an earlier roll decay.
    this.wait = Math.max(this.seconds(1.45, 3.45), this.time < 0 ? 0 : this.rate * (5 - this.time))
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.time = 0
      this.wait = this.seconds(28, 56) / (0.81 + 0.38 * weather.movement)
      this.mass = this.between(0.65, 0.98)
      this.pan = this.between(-0.33, 0.33)
      this.returns = 4 + Math.floor(this.random() * 5)
      this.lag = this.seconds(0.21, 0.67)
    }
    this.time += 1 / this.rate
    const t = this.time
    if (this.returns && --this.lag <= 0) {
      this.target = this.between(0.36, 0.96) * this.mass * Math.exp(-0.24 * t)
      this.lag = this.seconds(0.13, 1.1)
      this.returns--
    }
    this.echo += (this.target - this.echo) * this.rise
    this.target *= this.release
    const near = t < 0 || t > 3 ? 0 : smooth(Math.min(1, t * 9.8)) * Math.exp(-3.1 * t) * this.mass
    const rumble = t < 0 || t > 11 ? 0 : smooth(Math.min(1, t * 3.7)) * Math.exp(-0.65 * t) * this.mass
    const flicker = 1 + 8.3 * this.rattle.next(this.noise())
    const low = this.ground.next(this.bass.next(this.noise()))
    const shake = this.wall.next(this.roll.next(this.noise()))
    const roll = (rumble + this.echo) * flicker * (1.75 * low + 1.28 * shake)
    const impact = near * this.horizon.next(this.front.next(this.noise())) * 1.34
    const distance = 0.8 + 0.41 * weather.intensity
    const valley = this.ridge.next(impact + roll)
    this.side = distance * (this.pan * (impact + roll) + this.ridge.side * 0.37 + 0.13 * shake)
    return distance * (0.67 * low + 0.34 * shake + impact + roll + 0.39 * valley)
  }
}

// A slow gust travels across the trees. The low movement of air stays
// centered, while separate branches rustle at slightly different times.
class Wind extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.bough = new Band(147, 0.82, rate)
    this.hollow = new Band(416, 2.12, rate)
    this.valley = new LowPass(638, rate)
    this.cloud = new LowPass(298, rate)
    this.sideBody = new Band(184, 0.73, rate)
    this.leaves = new Band(1180, 0.77, rate)
    this.tree = new LowPass(2520, rate)
    this.sideTree = new LowPass(1770, rate)
    this.turbulence = new Pole(1.4, rate)
    this.flurry = new Pole(14, rate)
    this.wait = this.tick = 0
    this.path = this.toward = this.stir = this.breeze = 0
    this.gust = this.speed = 0.43
    this.inertia = 1 - decay(1.2, rate)
    this.tilt = 1 - decay(1.84, rate)
    this.fade = decay(0.093, rate)
    this.swish = 1 - decay(0.04, rate)
  }

  next(weather) {
    if (--this.wait <= 0) {
      this.wait = this.seconds(0.94, 5.1) / (0.77 + 0.45 * weather.movement)
      this.toward = this.between(-0.55, 0.55)
      this.speed = this.between(0.21, 0.96)
    }
    this.gust += (this.speed - this.gust) * this.inertia
    this.path += (this.toward - this.path) * this.tilt
    const eddy = 5.1 * this.turbulence.next(this.noise())
    const speed = Math.max(0.05, this.gust * (0.61 + 0.78 * weather.wind) + eddy)
    if (--this.tick <= 0) {
      this.stir += this.random() ** 2 * 0.35
      this.tick = this.seconds(0.023, 0.149) / (speed + 0.19)
    }
    this.stir *= this.fade
    this.breeze += (this.stir - this.breeze) * this.swish
    const leaves = this.leaves.next(this.noise())
    const rustle =
      (0.16 + speed) *
      (0.42 + 0.32 * weather.detail) *
      (0.375 + 0.81 * this.breeze + 0.77 * this.flurry.next(this.noise()))
    const canopy = this.tree.next(leaves * rustle)
    const side = this.cloud.next(this.sideBody.next(this.noise()))
    const drift = this.bough.next(this.noise()) * (0.46 + 0.71 * speed)
    const sigh = this.hollow.next(this.noise()) * (0.22 + 0.66 * speed)
    const body = this.valley.next(drift + sigh)
    this.side =
      body * this.path + side * (0.23 + speed * 0.34) + this.sideTree.next(this.noise()) * rustle * 0.53
    return body + canopy
  }
}

// The incoming swell, breaking lip and receding wash do not peak together.
// A second, more distant breaker fills some of the space between arrivals.
class Breaker {
  constructor(voice, phase) {
    this.phase = phase
    this.speed = 1 / (voice.rate * voice.between(5.7, 9.6))
    this.height = voice.between(0.68, 1.01)
    this.breakAt = voice.between(0.29, 0.44)
    this.direction = 1
    this.crest = this.surge = this.wash = this.pan = 0
  }

  next(voice, weather) {
    this.phase += this.speed * (0.87 + 0.27 * weather.movement)
    if (this.phase >= 1) {
      this.phase -= 1
      this.speed = 1 / (voice.rate * voice.between(5.3, 9.9))
      this.height = voice.between(0.62, 1.06)
      this.breakAt = voice.between(0.26, 0.45)
      this.direction = voice.random() < 0.5 ? -1 : 1
    }
    const t = this.phase
    const front = t / this.breakAt
    const back = (t - this.breakAt) / (1 - this.breakAt)
    const a = smooth(Math.min(front, 1))
    const b = smooth(Math.max(back, 0))
    this.surge = this.height * a * (1 - b)
    this.crest = this.height * (front < 1 ? a * a * a : (1 - b) / (1 + 4.7 * back))
    this.wash = 4 * b * this.surge
    this.pan = this.direction * (t - 0.48) * 0.8
  }
}

class Waves extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.near = new Breaker(this, 0.09)
    this.far = new Breaker(this, 0.58)
    this.distant = new LowPass(450, rate)
    this.swell = new Band(99, 0.72, rate)
    this.shallows = new Band(296, 0.68, rate)
    this.breaker = new LowPass(1040, rate)
    this.froth = new Band(1140, 0.73, rate)
    this.edge = new LowPass(2850, rate)
    this.sideEdge = new LowPass(2600, rate)
    this.sideBody = new LowPass(504, rate)
    this.foam = new Drops(this, 12)
    this.spray = new Band(3170, 0.8, rate)
    this.churn = new Pole(3.7, rate)
    this.ripple = new Pole(12.5, rate)
    this.wait = 0
  }

  next(weather) {
    const near = this.near,
      far = this.far
    near.next(this, weather)
    far.next(this, weather)
    const height = 0.78 + 0.39 * weather.intensity
    const surge = near.surge * height
    const crest = near.crest * height
    const wash = near.wash * (0.83 + 0.35 * weather.detail)
    if (--this.wait <= 0) {
      const size = this.random()
      this.foam.hit(
        524 + 2530 * size,
        this.between(1.17, 2.96),
        this.between(0.042, 0.195),
        0.9,
        this.between(-0.87, 0.87),
      )
      this.wait = this.seconds(0.00048, 0.014) / (0.16 + wash + 0.5 * crest)
    }
    const distance = this.distant.next(this.noise()) * (0.17 + 0.47 * far.surge)
    const rough = 1 + 8.7 * this.churn.next(this.noise())
    const swell = this.swell.next(this.noise()) * (0.21 + 1.65 * surge)
    const beach = this.shallows.next(this.noise()) * (0.39 * wash + 1.02 * crest)
    const body = this.breaker.next(swell + beach * rough)
    const hiss = this.froth.next(this.noise())
    const bubbles = this.foam.next(this.spray.next(this.noise()))
    const ripples = 1 + 6.5 * this.ripple.next(this.noise())
    const retreat = (0.26 * crest + 1.32 * wash) * ripples
    const surf = 0.072 + 0.2 * wash + 0.48 * crest * rough
    const foam = this.edge.next(hiss * surf + bubbles * retreat)
    const side = this.sideEdge.next(this.noise() * surf * 0.39 + this.foam.side * retreat)
    this.side =
      side +
      this.sideBody.next(this.noise()) * (0.11 + 0.32 * near.surge + 0.14 * far.surge) +
      near.pan * (foam + body)
    return distance + body + foam
  }
}

// Air entrained at a rock lip makes overlapping, short-lived resonances.
// Big bubbles release in spurts. A separate current carries smaller ones.
class Stream extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.pool = new Drops(this, 28)
    this.rock = new Band(222, 0.93, rate)
    this.channel = new LowPass(490, rate)
    this.foam = new Band(1370, 0.7, rate)
    this.air = new LowPass(2510, rate)
    this.sideAir = new LowPass(1470, rate)
    this.edge = new Band(3160, 0.82, rate)
    this.edges = new LowPass(3410, rate)
    this.sideDrops = new LowPass(3160, rate)
    this.eddy = new Pole(6.7, rate)
    this.bank = new Space(rate, 0.97, 0.54, 2950)
    this.step = 1 - decay(0.17, rate)
    this.current = this.target = 0.68
    this.wait = this.flurry = this.turn = this.drips = 0
    this.pan = 0
  }

  next(weather) {
    if (--this.turn <= 0) {
      this.turn = this.seconds(0.15, 1.46)
      this.target = this.between(0.44, 1.17)
    }
    this.current += (this.target - this.current) * this.step
    const flow = (0.84 + 0.38 * weather.intensity) * (0.57 + 0.62 * this.current)
    if (--this.wait <= 0) {
      const size = this.random() ** 1.95
      const pitch = 595 + 2150 * (1 - size) ** 1.83
      this.pool.hit(
        pitch,
        this.between(1.55, 5.1),
        this.between(0.019, 0.112) * (0.8 + 0.17 * size),
        0.54,
        this.between(-0.72, 0.72),
      )
      this.wait = this.seconds(0.00059, 0.0084) / (flow * (0.68 + weather.detail * 0.67))
    }
    if (--this.flurry <= 0) {
      if (!this.drips) {
        this.drips = 3 + Math.floor(this.random() * 6)
        this.pan = this.between(-0.71, 0.71)
      }
      const radius = this.random()
      this.pool.hit(
        382 + 740 * radius,
        this.between(3.22, 6.74),
        this.between(0.05, 0.117),
        0.49,
        this.pan,
      )
      this.pool.hit(this.between(1150, 2540), 1.94, this.between(0.031, 0.138), 0.94, this.pan)
      this.flurry = --this.drips ? this.seconds(0.012, 0.053) : this.seconds(0.21, 1.02)
    }
    const eddy = this.eddy.next(this.noise()) * 10.5
    const body = this.channel.next(this.rock.next(this.noise())) * (0.441 + 0.253 * this.current)
    const splash = this.edge.next(this.noise())
    const drops = this.edges.next(this.pool.next(splash))
    const foam = this.air.next(0.151 * this.foam.next(this.noise()) + 0.073 * splash)
    const side = this.sideAir.next(this.noise()) * 0.138
    const echo = this.bank.next(drops + foam)
    this.side =
      flow * (side + this.sideDrops.next(this.pool.side) + eddy * 0.47 * foam + 0.36 * this.bank.side)
    return flow * (body + foam * (0.85 + eddy) + drops + 0.37 * echo)
  }
}

// Each passing car has its own stretch of pavement, engine load and speed.
// Angle drives both the stereo position and the small change in pitch as
// the car approaches and recedes. Only near tires carry the sound of spray.
class Car {
  constructor(rate) {
    this.position = 1
    this.body = new Band(135, 1.1, rate)
    this.rubber = new Band(690, 0.85, rate)
    this.street = new LowPass(1480, rate)
    this.puddle = new LowPass(2750, rate)
  }

  enter(city) {
    this.position = 0
    this.step = 1 / city.seconds(3.7, 8.4)
    this.direction = city.random() < 0.5 ? -1 : 1
    this.gain = city.between(0.49, 0.95)
    this.weight = city.between(0.44, 0.93)
    this.pitch = city.pitch(city.between(76, 124) - 43 * this.weight)
    this.rattle = city.pitch(city.between(9, 17))
    this.speed = city.between(0.023, 0.048)
    this.phase = this.tread = 0
    this.distance = city.between(3.8, 8.7)
    this.splash = city.between(0.38, 0.69)
    this.spray = 0.024 + 0.273 * city.random() ** 1.6
    this.bump = city.between(17, 46)
  }

  next(noise) {
    const x = (0.5 - this.position) * this.distance
    const near = 1 / Math.sqrt(1 + x * x)
    const angle = x * near
    const level = this.gain * near * smooth(Math.min(1, (0.5 - Math.abs(this.position - 0.5)) * 7))
    const engine =
      Math.sin(this.phase) + 0.61 * Math.sin(this.phase * 2) + 0.38 * Math.sin(this.phase * 3)
    const flutter = Math.sin(this.tread)
    const pitch = 1 + this.speed * angle
    const weight = this.weight * (this.body.next(noise) * 1.2 + 0.112 * engine * (1 + 0.07 * flutter))
    const spray = 1 / (1 + ((this.position - this.splash) * this.bump) ** 2)
    const tire =
      this.street.next(this.rubber.next(noise)) *
      (0.43 - 0.25 * this.weight + 0.16 * near + 0.025 * flutter)
    const wet = this.puddle.next(noise) * spray * this.spray
    this.phase = wrap(this.phase + this.pitch * pitch)
    this.tread = wrap(this.tread + this.rattle * pitch)
    this.pan = angle * this.direction * 0.82
    this.position += this.step
    return level * (weight + tire + wet)
  }
}

class City extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.road = new Band(114, 0.89, rate)
    this.distance = new LowPass(315, rate)
    this.haze = new Band(438, 0.9, rate)
    this.alley = new LowPass(560, rate)
    this.walls = new Space(rate, 1.45, 0.55, 1740)
    this.wait = this.seconds(1.4, 5)
    this.cars = Array.from({ length: 3 }, () => new Car(rate))
    this.train = 1
    this.axle = new Band(675, 2.6, rate)
    this.rail = new Band(86, 1.25, rate)
    this.bridge = new Band(228, 1.5, rate)
    this.iron = new LowPass(1960, rate)
    this.platform = new LowPass(482, rate)
  }

  cue({ duration, direction }) {
    if (this.train < 1 || !Number.isFinite(duration)) return
    this.train = 0
    this.trainStep = 1 / (Math.max(1, Math.min(duration, 60)) * this.rate)
    this.trainDirection = direction === -1 ? -1 : 1
    this.wheel = 0
    this.whine = this.pitch(this.between(222, 327))
  }

  crossing(noise) {
    const pos = this.train
    // The same six carriages and speed as the train on the viaduct. Each
    // pair of wheels excites the rail and then the body of the bridge.
    const atJoint = (1.51 * pos + 0.121 - 0.5) * 7.82
    const fraction = atJoint - Math.floor(atJoint)
    const t = fraction < 0.14 ? fraction + 0.14 : fraction - (fraction < 0.86 ? 0.14 : 0.86)
    let click = 0
    if (atJoint > 0.14 && atJoint < 6.14) {
      click = (1 - Math.exp(-250 * t)) * Math.exp(-25 * t)
    }
    const rail = this.rail.next(noise)
    const metal = this.iron.next(this.axle.next(noise))
    const bridge = this.platform.next(this.bridge.next(noise))
    const wheels = rail * 1.72 + (0.53 + 1.77 * click) * metal + (0.9 + 3.18 * click) * bridge
    const brake = Math.sin(this.wheel) + 0.42 * Math.sin(this.wheel * 2)
    this.wheel = wrap(this.wheel + this.whine * (1.022 - 0.044 * pos))
    this.train += this.trainStep
    return Math.sin(Math.PI * pos) ** 2 * (wheels + 0.043 * brake)
  }

  next(weather) {
    if (--this.wait <= 0) {
      for (let i = 0; i < this.cars.length; i++) {
        if (this.cars[i].position >= 1) {
          this.cars[i].enter(this)
          break
        }
      }
      this.wait = this.seconds(3.8, 9) / (0.75 + 0.57 * weather.movement)
    }
    let traffic = 0
    let side = 0
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i]
      if (car.position >= 1) continue
      const sample = car.next(this.noise())
      traffic += sample
      side += sample * car.pan
    }
    if (this.train < 1) {
      const train = this.crossing(this.noise())
      traffic += train
      side += train * this.trainDirection * (1 - this.train * 2) * 0.95
    }
    const street = this.road.next(this.noise()) + this.haze.next(this.noise()) * 0.31
    const bed = this.distance.next(street) * (0.86 + 0.38 * weather.intensity)
    const echo = this.walls.next(traffic)
    this.side = 0.28 * this.alley.next(this.noise()) + side + this.walls.side * 0.21
    return bed + traffic + 0.26 * echo
  }
}

// Short contours for the start, middle and end of a call. The birds vary
// their register, phrasing and timing independently on either side of the trees.
// Each syllable has three pitches (Hz), a duration and a rest (milliseconds).
const SONGS = [
  [
    [1670, 1850, 1790, 218, 46],
    [2170, 2030, 1720, 118, 24],
    [1530, 2260, 2340, 149, 83],
    [1870, 1660, 1740, 116, 32],
    [2300, 2610, 1890, 81, 38],
  ],
  [
    [2450, 2280, 2340, 177, 64],
    [2120, 2130, 2050, 115, 26],
    [2130, 2090, 2020, 164, 170],
    [2210, 2540, 2650, 84, 27],
    [2470, 2700, 2620, 93, 32],
  ],
  [
    [3000, 3600, 3330, 78, 61],
    [2920, 3130, 2410, 83, 43],
    [2910, 3470, 3260, 67, 32],
    [2510, 3120, 2670, 55, 28],
    [2670, 3190, 2630, 57, 34],
    [2740, 3490, 2560, 58, 26],
  ],
  [
    [1990, 2180, 2370, 110, 28],
    [2510, 2470, 2220, 92, 32],
    [1900, 1800, 1730, 198, 128],
    [1410, 1780, 2110, 92, 68],
    [2340, 2200, 1870, 184, 36],
  ],
]

class Birds extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.callers = [
      { wait: this.seconds(1.6, 4.8), direction: -1, left: 0, progress: 1 },
      { wait: this.seconds(6, 12), direction: 1, left: 0, progress: 1 },
    ]
    this.breath = new Band(2850, 1.42, rate)
    this.waver = new LowPass(116, rate)
    this.air = new LowPass(4750, rate)
    this.sideAir = new LowPass(4300, rate)
    this.trees = new Space(rate, 1.97, 0.71, 4650)
  }

  sing(bird, weather) {
    if (!bird.left) {
      bird.song = SONGS[Math.floor(this.random() * SONGS.length)]
      bird.index = this.random() < 0.77 ? 0 : 1
      bird.left = bird.song.length - bird.index - Math.floor(this.random() ** 1.5 * 3.65)
      bird.shift = this.between(0.89, 1.09)
      bird.pace = this.between(0.69, 1.09)
      bird.pan = bird.direction * this.between(0.2, 0.64)
      bird.distance = this.between(0.54, 0.85)
    }
    const [start, bend, end, duration, rest] = bird.song[bird.index++]
    const factor = bird.shift * this.between(0.965, 1.035)
    bird.start = this.pitch(start * factor)
    bird.bend = this.pitch(bend * factor)
    bird.end = this.pitch(end * factor)
    bird.turn = this.between(0.28, 0.7)
    bird.phase = bird.progress = 0
    bird.step = 1000 / (this.rate * duration * bird.pace * this.between(0.85, 1.13))
    bird.volume = this.between(0.68, 1.02) * bird.distance
    bird.flutter = this.pitch(this.between(15, 32))
    bird.vibrato = this.between(0, TAU)
    bird.depth = this.between(0.006, 0.031)
    bird.left--
    const gap = bird.left
      ? 0.001 * this.rate * rest * bird.pace * this.between(0.67, 1.42)
      : this.seconds(8, 18)
    bird.wait = Math.ceil(1 / bird.step + gap / (0.81 + 0.39 * weather.detail))
  }

  next(weather, space) {
    const breath = this.breath.next(this.noise())
    const flutter = this.waver.next(this.noise())
    let mid = 0
    let side = 0
    for (let i = 0; i < this.callers.length; i++) {
      const bird = this.callers[i]
      if (--bird.wait <= 0) {
        if (!bird.left) bird.wait = this.defer(space, 3.6, 6.7)
        if (bird.wait <= 0) this.sing(bird, weather)
      }
      const t = bird.progress
      if (t >= 1) continue
      const turn = bird.turn
      const pitch =
        t < turn
          ? bird.start + (bird.bend - bird.start) * smooth(t / turn)
          : bird.bend + (bird.end - bird.bend) * smooth((t - turn) / (1 - turn))
      const trill = Math.sin(bird.vibrato)
      const envelope = smooth(Math.min(t * 6, 1)) * smooth(Math.min((1 - t) * 2.7, 1))
      const partial = pitch * (1 + bird.depth * trill + 0.14 * flutter)
      const upper = clamp01((0.24 - partial / TAU) / 0.045)
      const whistle = Math.sin(bird.phase) + upper * 0.18 * Math.sin(bird.phase * 2 + 0.23 * trill)
      const sample =
        envelope * bird.volume * (0.74 + 0.23 * trill + 1.33 * flutter) * (whistle + 0.34 * breath)
      mid += sample
      side += sample * bird.pan
      bird.phase = wrap(bird.phase + partial)
      bird.vibrato = wrap(bird.vibrato + bird.flutter)
      bird.progress += bird.step
    }
    const dry = this.air.next(mid)
    const echo = this.trees.next(dry)
    const energy = 0.87 + 0.24 * weather.intensity
    this.side = (this.sideAir.next(side) + this.trees.side * 0.56) * energy
    return (0.83 * dry + echo * 0.74) * energy
  }
}

// A field of insects. A scrape excites each wing for a few milliseconds.
// Individual groups pause, fall back into the distance and answer each other.
class Crickets extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.insects = [3630, 3260, 2220, 4530, 2840, 3910, 2600, 4950].map((frequency, i) => {
      const hz = frequency * this.between(0.94, 1.06)
      return {
        phase: 0,
        pitch: this.pitch(hz),
        frequency: hz,
        wing: new Band(hz, this.between(8, 21), rate),
        pan: (i % 2 ? -1 : 1) * this.between(0.21, 0.81),
        left: 0,
        wait: this.seconds(0.4, 2.9),
        age: 1,
        strength: this.between(0.33, 0.83),
        pace: this.between(0.023, 0.047),
        tide: this.between(0, TAU),
        speed: this.pitch(this.between(0.037, 0.126)),
        gain: 0,
      }
    })
    this.meadow = new Space(rate, 1.34, 0.72, 5440)
    this.leaves = new LowPass(4560, rate)
    this.sideLeaves = new LowPass(4610, rate)
    this.wait = this.seconds(5, 12)
    this.resting = false
  }

  next(weather) {
    let mid = 0
    let side = 0
    const pace = 0.88 + 0.25 * weather.movement
    if (--this.wait <= 0) {
      this.resting = !this.resting
      this.wait = this.resting ? this.seconds(2.3, 6.8) : this.seconds(5, 12)
    }
    for (let i = 0; i < this.insects.length; i++) {
      const insect = this.insects[i]
      if ((insect.wait -= pace) <= 0) {
        if (!insect.left) {
          if (this.resting) {
            insect.wait = this.seconds(0.24, 1.62)
            continue
          }
          insect.left = 3 + Math.floor(this.random() * 4)
          insect.gain = insect.strength * this.between(0.32, 1)
          insect.pitch = this.pitch(insect.frequency * this.between(0.983, 1.018))
        }
        const interval = this.seconds(0.88, 1.14) * insect.pace
        insect.step = 1 / (interval * this.between(0.54, 0.81))
        insect.age = 0
        insect.left--
        insect.wait = insect.left ? interval : this.seconds(0.38, 1.57) / (0.71 + 0.47 * weather.detail)
      }
      insect.tide = wrap(insect.tide + insect.speed)
      const t = insect.age
      if (t >= 1) continue
      const wings = smooth(Math.min(t * 5, 1)) * smooth(Math.min((1 - t) * 1.68, 1))
      const presence = 0.23 + 0.77 * smooth(0.5 + 0.5 * Math.sin(insect.tide))
      const rub = insect.wing.next(this.noise())
      const sample = insect.gain * wings * presence * (0.46 * Math.sin(insect.phase) + 1.75 * rub)
      mid += sample
      side += sample * insect.pan
      insect.phase = wrap(insect.phase + insect.pitch * (1.013 - 0.031 * t + 0.054 * rub))
      insect.age += insect.step * pace
    }
    const chirp = this.leaves.next(mid)
    const echo = this.meadow.next(chirp)
    this.side = this.sideLeaves.next(side) + 0.56 * this.meadow.side
    return 0.79 * chirp + 0.64 * echo
  }
}

// Hollow tubes hung around a wooden clapper. The first two modes are
// slightly split, so the tail beats gently. Higher bending modes die away
// much faster. Striking a ringing tube adds energy to its existing motion.
const CHIME_PITCHES = [369.994, 587.33, 440, 739.989, 493.883, 659.255, 880, 987.767]
const TUBE_MODES = [
  // frequency ratio, strength, decay in seconds
  [1, 1, 1.47],
  [1, 0.38, 1.16],
  [2.757, 0.42, 0.4],
  [5.404, 0.22, 0.115],
  [8.933, 0.12, 0.049],
]

class Chimes extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    this.tubes = CHIME_PITCHES.map((frequency, index) => {
      const key = frequency * this.between(0.998, 1.002)
      return {
        pan: 0.52 * Math.sin((TAU * index) / CHIME_PITCHES.length),
        modes: TUBE_MODES.map(([ratio, weight, duration], i) => {
          const hz = i === 1 ? key + this.between(0.66, 1.62) : key * ratio
          const length = duration * (1.29 - 0.00047 * frequency)
          const loss = decay(length, rate)
          const step = this.pitch(hz)
          return {
            x: 0,
            y: 0,
            life: 0,
            cos: Math.cos(step) * loss,
            sin: Math.sin(step) * loss,
            tail: Math.round(length * rate * 7),
            weight: weight * clamp01((0.44 - hz / rate) / 0.11),
          }
        }),
      }
    })
    this.wait = this.seconds(3, 9)
    this.index = this.left = this.tap = 0
    this.attack = decay(0.003, rate)
    this.clapper = new Band(1710, 0.74, rate)
    this.wood = new LowPass(3560, rate)
    this.garden = new Space(rate, 1.85, 0.77, 3610)
  }

  ring(weather) {
    if (!this.left) {
      this.left = 1 + Math.floor(this.random() * 3)
      this.index = Math.floor(this.random() * this.tubes.length)
      this.direction = this.random() < 0.5 ? -1 : 1
      this.force = this.between(0.092, 0.17) * (0.84 + 0.32 * weather.intensity)
    } else {
      // A side strike brushes a neighbour or swings back across the circle.
      const offset = this.random() < 0.42 ? 4 : this.direction
      this.index = (this.index + offset + this.tubes.length) % this.tubes.length
    }
    const tube = this.tubes[this.index]
    const gain = this.force * this.between(0.71, 1.12)
    this.tap = gain
    for (let i = 0; i < tube.modes.length; i++) {
      const mode = tube.modes[i]
      mode.x += gain * mode.weight * this.between(0.76, 1.12)
      mode.life = mode.tail
    }
    this.force *= this.between(0.73, 0.98)
    this.left--
    this.wait =
      (this.left ? this.seconds(0.14, 0.56) : this.seconds(9, 20)) / (0.73 + 0.51 * weather.wind)
  }

  next(weather, space) {
    if (--this.wait <= 0) {
      if (!this.left) this.wait = this.defer(space, 4.8, 7.5)
      if (this.wait <= 0) this.ring(weather)
    }
    let mid = 0
    let side = 0
    for (let i = 0; i < this.tubes.length; i++) {
      const tube = this.tubes[i]
      if (!tube.modes[0].life) continue
      let sound = 0
      for (let j = 0; j < tube.modes.length; j++) {
        const mode = tube.modes[j]
        if (!mode.life) continue
        const x = mode.x
        mode.x = mode.cos * x - mode.sin * mode.y
        mode.y = mode.sin * x + mode.cos * mode.y
        sound += mode.y
        if (!--mode.life) mode.x = mode.y = 0
      }
      mid += sound
      side += sound * tube.pan
    }
    this.tap = this.tap > 1e-6 ? this.tap * this.attack : 0
    mid += this.wood.next(this.clapper.next(this.noise())) * this.tap * 1.4
    const echo = this.garden.next(mid)
    this.side = side + this.garden.side * 0.51
    return mid + echo * 0.57
  }
}

class Drone extends Voice {
  constructor(rate, seed) {
    super(rate, seed)
    // A low open fifth with slow, independent swells of upper voices.
    this.parts = [
      [73.416, 0.099, -0.08],
      [110, 0.071, 0.16],
      [146.832, 0.057, -0.38],
      [220, 0.064, 0.53],
      [293.665, 0.076, -0.35],
      [329.628, 0.038, 0.45],
      [369.994, 0.045, -0.52],
      [440, 0.036, 0.42],
      [493.883, 0.023, -0.18],
      [587.33, 0.022, 0.16],
      [659.255, 0.013, -0.31],
    ].map(([frequency, level, pan], i) => ({
      level,
      pan,
      phase: this.between(0, TAU),
      twin: this.between(0, TAU),
      pitch: this.pitch(frequency * this.between(0.999, 1.001)),
      detune: this.pitch(this.between(0.16, 0.76)),
      wait: 0,
      intensity: i < 3 ? 0.95 : this.random(),
      floor: i < 3 ? 0.71 : 0.02,
      ease: 1 - decay(this.between(1.72, 4.51), rate),
    }))
    this.sky = new Space(rate, 2.73, 0.78, 1880)
  }

  next(weather) {
    let mid = 0
    let side = 0
    const movement = 0.71 + 0.57 * weather.movement
    const warmth = 0.85 + 0.28 * weather.intensity
    for (let i = 0; i < this.parts.length; i++) {
      const part = this.parts[i]
      if (--part.wait <= 0) {
        part.target = part.floor + (1 - part.floor) * this.random() ** 1.74
        part.wait = this.seconds(2.86, 12) / movement
      }
      part.intensity += (part.target - part.intensity) * part.ease
      const volume = part.level * warmth * part.intensity
      const color = 0.061 + 0.094 * part.intensity + 0.083 * weather.detail
      const bowed = Math.sin(part.phase) + color * Math.sin(part.phase * 2 + 0.27)
      const twin = 0.34 * Math.sin(part.twin)
      mid += volume * (bowed + twin)
      side += volume * part.pan * (bowed - twin)
      part.phase = wrap(part.phase + part.pitch)
      part.twin = wrap(part.twin + part.pitch + part.detune * (0.5 + part.intensity))
    }
    const echo = this.sky.next(mid)
    this.side = side + 0.34 * this.sky.side
    return mid + 0.25 * echo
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
const GAINS = [1.065, 1.13, 1.58, 1.11, 0.85, 1.29, 0.96, 0.187, 0.27, 0.69, 0.82, 0.137, 0.199, 4.35]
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
    this.space = { remaining: 0 }
    this.slots = LAYERS.map((name, index) => ({
      voice: new VOICES[index](sampleRate, hash(`${seed ?? 'emberfall'}:${name}`), name),
      trim: GAINS[index],
      level: 0,
      origin: 0,
      target: 0,
      frame: this.fadeFrames,
      duration: this.fadeFrames,
    }))
    this.active = new Array(LAYERS.length)
  }

  setMix(levels, sceneChange = false) {
    for (let i = 0; i < LAYERS.length; i++) {
      const value = levels?.[LAYERS[i]]
      if (!Number.isFinite(value)) continue
      const target = clamp01(value)
      const slot = this.slots[i]
      if (target === slot.target) continue
      slot.origin = slot.level
      slot.target = target
      slot.frame = 0
      slot.duration = sceneChange ? this.fadeFrames * 4 : this.fadeFrames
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
    const space = this.space
    if (activeCount === 0) {
      left.fill(0)
      right.fill(0)
      space.remaining = Math.max(0, space.remaining - left.length)
      const elapsed = 1 - (1 - amount) ** left.length
      for (const key of WEATHER) weather[key] += (target[key] - weather[key]) * elapsed
      return
    }

    for (let i = 0; i < left.length; i++) {
      if (space.remaining > 0) space.remaining--
      weather.wind += (target.wind - weather.wind) * amount
      weather.intensity += (target.intensity - weather.intensity) * amount
      weather.movement += (target.movement - weather.movement) * amount
      weather.detail += (target.detail - weather.detail) * amount
      let l = 0
      let r = 0
      let power = 0
      for (let j = 0; j < activeCount; j++) {
        const slot = this.active[j]
        if (slot.frame < slot.duration) {
          if (++slot.frame === slot.duration) slot.level = slot.target
          else {
            // Crossfade scenes by power without a dip or bump in the middle.
            // A fader edit stays short and follows its actual amplitude.
            const t = smooth(slot.frame / slot.duration)
            slot.level =
              slot.duration === this.fadeFrames
                ? slot.origin + (slot.target - slot.origin) * t
                : Math.sqrt(slot.origin ** 2 * (1 - t) + slot.target ** 2 * t)
          }
        }
        if (slot.level === 0) continue
        power += slot.level * slot.level
        const volume = slot.level * slot.trim
        const mid = slot.voice.next(weather, space)
        const side = slot.voice.side
        l += (mid + side) * volume
        r += (mid - side) * volume
      }
      // Reserve headroom for large custom mixes based only on fader position.
      // A passing car or a crackle cannot turn the other sounds down.
      const headroom = power > 1 ? 1 / Math.sqrt(power) : 1
      left[i] = protect(l * headroom)
      right[i] = protect(r * headroom)
    }
  }
}

if (typeof AudioWorkletProcessor === 'function' && typeof registerProcessor === 'function') {
  class EmberfallProcessor extends AudioWorkletProcessor {
    constructor(options) {
      super()
      this.engine = new AmbienceEngine(sampleRate, options?.processorOptions?.seed)
      this.port.onmessage = ({ data }) => {
        if (data?.type === 'mix') this.engine.setMix(data.levels, data.sceneChange)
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
