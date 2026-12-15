import type { Scene } from '../catalog.ts'
import { createWeather, randomStream, type Weather } from './weather.ts'

const tau = 2 * Math.PI
const seed32 = () => crypto.getRandomValues(new Uint32Array(1))[0]
export type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  time: number
  life: number
  offset: number
  spin: number
  kind: number
  angle: number
  opacity: number
}
export const SPARK = 1,
  SNOW = 2,
  PETAL = 3,
  MOTE = 4,
  PLANKTON = 5,
  LEAF = 6,
  SPRAY = 7

export class Motion {
  scene: Scene
  tall: boolean
  seed: number
  random: () => number
  time = 0
  drift = 0
  motion = 1
  flicker = 0.5
  power = 0.65
  brightness = 1
  weather: Weather
  events = new Float32Array([-1, 1, -1, 0])
  particles: Particle[] = []
  private forecast: (t: number) => Weather
  private trainAt = 0
  private meteorAt = 0
  private lightningAt = 0
  private trainLength = 0
  private sparkAt = 0
  private simulationSeconds = 0

  constructor(scene: Scene, tall: boolean, source = seed32()) {
    this.scene = scene
    this.tall = tall
    this.random = randomStream(source)
    this.seed = this.random() * 125
    this.forecast = createWeather(scene.regime, source ^ 0x62042ace)
    this.weather = this.forecast(0)
    this.time = 2 + this.random() * 77
    this.drift = this.time
    this.trainAt = this.time + 4 + this.random() * 6
    this.trainLength = 7 + this.random() * 6
    this.meteorAt = this.time + 12 + this.random() * 55
    this.lightningAt = this.time + 9 + this.random() * 45
    this.sparkAt = this.time
    this.populate()
  }

  private populate() {
    const add = (kind: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const p = {} as Particle
        this.spawn(p, kind, true)
        this.particles.push(p)
      }
    }
    switch (this.scene.id) {
      case 'alpine':
        add(SPARK, 122)
        add(MOTE, 18)
        break
      case 'hearth':
        add(SPARK, 102)
        break
      case 'snow':
        add(SNOW, 860)
        break
      case 'forest':
        add(MOTE, 116)
        add(LEAF, 12)
        add(SPRAY, 106)
        break
      case 'sakura':
        add(PETAL, 173)
        add(MOTE, 28)
        break
      case 'coast':
        add(PETAL, 21)
        break
      case 'jellies':
        add(PLANKTON, 550)
        break
      case 'galaxy':
        add(PLANKTON, 650)
        break
    }
  }

  private spawn(p: Particle, kind: number, initial = false) {
    const r = this.random
    const z = r() ** 2
    p.kind = kind
    p.spin = r() * 5 - 2.5
    p.offset = r() * tau
    p.time = 0
    p.angle = p.offset
    p.x = r()
    p.y = r()
    p.size = 0.003 + z * 0.008
    p.opacity = 0
    p.vx = 0
    p.vy = 0
    p.life = 8 + r() * 16
    switch (kind) {
      case SPARK: {
        const home = this.scene.id === 'hearth'
        const spread = home ? 0.45 : this.tall ? 0.215 : 0.179
        p.x = 0.5 + (r() + r() - 1) * spread * 0.77
        p.y = (home ? 0.712 : this.tall ? 0.47 : 0.69) - r() * (this.tall ? 0.042 : 0.116)
        p.vx = (r() - 0.5) * (this.tall ? 0.123 : 0.061)
        p.vy = -(0.065 + r() * 0.231) * (this.tall ? 0.4 : 1)
        p.life = 0.56 + r() * 2.24
        p.size = (0.004 + r() * 0.009) * (this.tall ? 0.52 : 1)
        if (!initial) p.time = -r() * 1.22
        break
      }
      case SNOW:
      case LEAF:
      case PETAL:
        p.x = r() * 1.36 - 0.33
        p.y = initial ? r() : -0.035
        p.size = kind === SNOW ? 0.0025 + 0.013 * z : 0.005 + 0.018 * z
        p.vy = (kind === SNOW ? 0.045 : kind === LEAF ? 0.03 : 0.037) + z * 0.073
        p.vx = kind === LEAF ? -0.013 : 0.007 + 0.028 * z
        p.life = 1.15 / p.vy
        break
      case SPRAY:
        p.x = 0.445 + r() * 0.22
        p.y = 0.59 + r() * 0.009
        p.vy = -0.123 * r()
        p.vx = (r() - 0.5) * 0.065
        p.size = 0.001 + r() * 0.005
        p.life = 0.24 + r() * 0.49
        break
      case PLANKTON:
        p.vx = (r() - 0.4) * 0.005
        p.vy = -(0.001 + z * 0.009)
        p.size = 0.0016 + 0.004 * z
        break
      default:
        if (this.scene.id === 'alpine') {
          p.x = r()
          p.y = this.tall ? 0.32 + r() * 0.14 : 0.432 + r() * 0.3
          p.size *= 0.67
        }
        p.vy = -(0.003 + z * 0.01)
        p.vx = 0.005 + r() * 0.011
    }
    if (initial && kind !== SNOW && kind !== PETAL && kind !== LEAF) {
      p.time = p.life * r()
      p.x += p.vx * p.time
      p.y += p.vy * p.time
      if (kind === SPRAY) p.y += 0.18 * p.time * p.time
    }
  }

  advance(dt: number, realSeconds: number) {
    this.simulationSeconds += realSeconds
    this.weather = this.forecast(this.simulationSeconds)
    this.time += dt
    const t = this.time,
      r = this.random,
      w = this.weather
    this.drift += dt * (0.72 + 0.31 * w.wind + 0.22 * w.movement)
    this.flicker = Math.min(
      0.99,
      Math.max(
        0.03,
        0.5 +
          0.155 * Math.sin(t * 4.96 + 0.54 * Math.sin(t * 8.21)) +
          0.096 * Math.sin(t * 11.452) +
          0.071 * Math.sin(t * 17.1 + 2 * w.detail) +
          0.037 * Math.cos(t * 25.93) +
          0.18 * (w.intensity - 0.5),
      ),
    )
    if (t > this.trainAt + this.trainLength) {
      this.trainAt = t + 20 + r() * 75
      this.trainLength = 6 + r() * 6
      this.events[1] = r() < 0.5 ? -1 : 1
    }
    if (t > this.meteorAt + 0.77) this.meteorAt = t + 22 + r() * 110
    if (t > this.lightningAt + 2) this.lightningAt = t + 18 + r() * 65
    this.events[0] = (t - this.trainAt) / this.trainLength
    this.events[2] = this.motion < 0.5 ? -1 : (t - this.meteorAt) / 0.77
    this.events[3] = this.motion < 0.5 ? 0 : Math.exp(-(((t - this.lightningAt - 0.6) * 4) ** 2))

    let burst = 0
    if (t > this.sparkAt) {
      this.sparkAt = t + 1.5 + r() * 5
      burst = Math.floor(r() * 16 * this.power)
    }
    const breeze = 0.012 * (w.wind - 0.3) + Math.sin(0.825 * this.drift) * 0.009
    const count = this.particles.length
    for (let i = 0; i < count; i++) {
      const p = this.particles[i]
      p.time += dt
      if (
        p.time > p.life ||
        p.y > 1.06 ||
        p.y < -0.06 ||
        p.x > 1.15 ||
        (p.kind === SPARK && burst && p.time < 0)
      ) {
        this.spawn(p, p.kind)
        if (burst && p.kind === SPARK) {
          p.time = 0
          burst--
        }
      }
      if (p.time < 0) {
        p.opacity = 0
        continue
      }
      const life = p.time / p.life
      const fade = Math.min(life * 6, (1 - life) * 3, 1)
      const a = p.offset + t * p.spin
      p.angle = a
      const fraction = i / count
      const enabled = Math.min(1, Math.max(0, (this.power * 1.24 + 0.055 - fraction) * 36))
      switch (p.kind) {
        case SPARK:
          p.vx += dt * (Math.sin(p.y * 29 + t * 4.2 + p.offset) * 0.095 - p.vx * 0.44)
          p.angle = Math.atan2((p.vx + breeze) * 1.777, -p.vy)
          p.opacity =
            enabled * fade * (0.73 + 0.22 * Math.cos(a * 5) + 0.17 * Math.sin(t * 12 + p.offset))
          p.x += dt * (breeze * 2 + 0.009 * Math.sin(a * 2))
          break
        case PETAL:
        case SNOW:
        case LEAF:
          p.x += dt * (breeze + 0.017 * Math.sin(a * 0.74))
          p.y += dt * 0.013 * Math.cos(a)
          p.opacity = enabled * (0.58 + 0.26 * Math.cos(a)) * (p.kind === SNOW ? 0.93 : 1)
          break
        case SPRAY:
          p.vy += dt * 0.41
          p.opacity = fade * 0.5 * this.power
          break
        default:
          p.x += dt * 0.0045 * Math.sin(a)
          p.y += dt * 0.003 * Math.cos(a)
          p.opacity = fade * (0.41 + 0.24 * Math.sin(a * 0.9)) * (p.kind === PLANKTON ? 0.68 : 0.93)
      }
      p.x += dt * p.vx
      p.y += dt * p.vy
    }
  }
}
