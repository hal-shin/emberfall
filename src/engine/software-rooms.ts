import type { Style } from '../catalog.ts'
import type { Motion } from './motion.ts'
import { turnSeconds, type Anchor } from './rooms.ts'
import { randomStream } from './weather.ts'

type Context = CanvasRenderingContext2D
const clamp = (n: number) => Math.max(0, Math.min(1, n))

function light(c: Context, x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
  c.save()
  c.translate(x, y)
  c.scale(rx, ry)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.globalCompositeOperation = 'screen'
  c.globalAlpha = clamp(alpha)
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}

function library(c: Context, m: Motion, style: Style, [x, y, w, h]: Anchor) {
  const t = m.drift
  const [u, v, age, turn] = m.pulse
  const moon = 0.26 + 0.12 * Math.sin(t * 0.21 + m.seed) + 0.06 * Math.cos(t * 0.51)
  const warm = style === 'neon' ? '#ff3e76' : '#ffb554'
  light(
    c,
    m.tall ? 0.596 : 0.612,
    m.tall ? 0.274 : 0.145,
    0.16,
    m.tall ? 0.08 : 0.257,
    '#407fff',
    moon * m.power,
  )
  light(
    c,
    m.tall ? 0.313 : 0.34,
    m.tall ? 0.45 : 0.54,
    0.19,
    m.tall ? 0.08 : 0.27,
    warm,
    (0.22 + 0.07 * Math.sin(t * 0.67)) * m.power,
  )
  if (age < 3) light(c, u, v, 0.16, m.tall ? 0.09 : 0.28, warm, Math.exp(-age * 1.72) * m.power)
  if (!turn || age >= turnSeconds) return

  // Trace the two curved edges of the same bending sheet as page.vert.
  const a = age / turnSeconds
  const k = Math.sin(a * Math.PI)
  const progress = a * a * (3 - 2 * a)
  c.globalAlpha = clamp(Math.min(a, 1 - a) / 0.16) * clamp(3 * m.power)
  const sheet = c.createLinearGradient(x - w, 0, x + w, 0)
  sheet.addColorStop(0, '#ffe1ac')
  sheet.addColorStop(0.5, style === 'neon' ? '#bc537c' : '#b48550')
  sheet.addColorStop(1, '#ffe4b2')
  c.fillStyle = sheet
  c.beginPath()
  for (let side = 0; side < 2; side++) {
    const arc = 0.0008 + k * (0.96 + 0.22 * side)
    const start = Math.PI * progress + (0.19 * side - 0.11) * k - 0.39 * arc
    const width = w * (1 + 0.21 * side)
    for (let i = 0; i <= 24; i++) {
      const s = side ? 1 - i / 24 : i / 24
      const angle = start + s * arc
      const dx = (Math.sin(angle) - Math.sin(start)) / arc
      const z = (Math.cos(start) - Math.cos(angle)) / arc + 0.073 * Math.sin(s * Math.PI) + 0.053 * s
      c.lineTo(x + width * dx, y + h * side - 0.89 * z * width * (m.tall ? 0.56 : 1.775))
    }
  }
  c.closePath()
  c.fill()
}

function cafe(c: Context, m: Motion, [x, y, w, h]: Anchor, points: number[][]) {
  const [u, v, age, cup] = m.pulse
  const tall = m.tall
  const power = clamp(1.43 * m.power)
  c.save()
  c.beginPath()
  if (tall) {
    c.rect(0.321, 0.18, 0.056, 0.217)
    c.rect(0.4, 0.175, 0.416, 0.228)
    c.rect(0.87, 0.134, 0.067, 0.22)
    c.rect(0.56, 0.11, 0.254, 0.02)
  } else {
    c.rect(0.334, 0, 0.054, 0.54)
    c.rect(0.41, 0, 0.407, 0.537)
    c.rect(0.855, 0, 0.098, 0.423)
  }
  c.clip()
  const t = m.flow
  c.lineWidth = tall ? 0.00144 : 0.00069
  c.strokeStyle = '#e0f0ff'
  c.globalAlpha = power * 0.38
  c.beginPath()
  for (const [a, b, d] of points) {
    const j = (b + t * (0.54 + 0.51 * d)) % 1
    const i = a - 0.059 * j
    c.moveTo(i, j)
    c.lineTo(i + 0.0015, j - (tall ? 0.009 : 0.024))
  }
  c.stroke()
  const aspect = tall ? 0.56 : 1.777
  for (const [a, b, d] of points) {
    const running = d < 0.13
    const k = b + t * (0.03 + 0.049 * d)
    const s = k % 1
    const i = a + (running ? Math.sin(t * 1.8 + b * 91) * 0.002 : 0)
    const j = running ? s : b
    const r = (0.0012 + 0.0019 * d) * (tall ? 1.52 : 1) * (running ? 2 : 1)
    c.globalAlpha = power * Math.sin(s * Math.PI) * 0.52
    c.beginPath()
    c.ellipse(i, j, r, r * aspect * (running ? 1.6 : 1.11), 0, 0, Math.PI * 2)
    c.fillStyle = '#192646'
    c.fill()
    c.fillStyle = '#f9fbff'
    c.fillRect(i - r * 0.38, j + 0.25 * r * aspect, r, r * aspect * 0.7)
  }
  if (!cup && age < 2.85) {
    const i = u - 0.005 * Math.sin(age * 5)
    const j = v + age * age * (tall ? 0.025 : 0.046)
    c.globalAlpha = power * clamp(2.85 - age) * 0.73
    c.beginPath()
    c.ellipse(i, j, tall ? 0.009 : 0.0053, tall ? 0.008 : 0.014, 0, 0, Math.PI * 2)
    c.stroke()
    c.fillStyle = '#ffffff'
    c.fillRect(i - 0.001, j + 0.004, 0.003, 0.002)
  }
  c.restore()
  const puff = cup * Math.exp(-age * 1.43) * clamp(age / 0.19)
  const vapor = c.createLinearGradient(x, y, x, y - h)
  vapor.addColorStop(0, '#fff8e400')
  vapor.addColorStop(0.16, '#fff8e4')
  vapor.addColorStop(1, '#fff8e400')
  c.strokeStyle = vapor
  c.lineCap = 'round'
  for (let i = 0; i < 3; i++) {
    c.beginPath()
    for (let j = 0; j <= 36; j++) {
      const a = j / 36
      const sway =
        0.19 * Math.sin(a * 5.3 - m.drift * 0.62 + i * 0.38) +
        0.14 * Math.sin(a * 9.2 - m.drift * 0.41 + i * 0.88)
      c.lineTo(x + w * ((i - 1) * 0.267 + sway * (0.4 + a * 1.65)), y - a * h)
    }
    for (let width = 1; width < 7; width++) {
      c.lineWidth = (0.04 + width * 0.074) * w
      c.globalAlpha = power * (0.04 + 0.051 * puff) * (1 - width * 0.07)
      c.stroke()
    }
  }
  if (puff > 0) light(c, x, y, w * 1.1, h * 0.21, '#ffc48c', puff * power * 0.34)
}

// Seed by world position, independently of display refresh and camera size.
// Only trees inside the window need to be built.
function grove(c: Context, m: Motion, speed: number, count: number, height: number, color: string) {
  const travel = m.flow * speed * count
  c.fillStyle = color
  c.beginPath()
  for (let i = Math.floor(travel) - 1; i <= Math.ceil(travel) + count; i++) {
    const seed = Math.imul(i, 7919) ^ Math.floor(m.seed * 4857) ^ count
    const r = randomStream(seed)
    const group = 0.57 + 0.37 * Math.sin(i * 0.82 + count) + 0.23 * Math.cos(i * 0.31 + m.seed)
    const x = (i + r() * 0.75 - travel) / count
    const h = height * (0.21 + 0.79 * r()) * clamp(group)
    if (h < 0.018) continue
    const y = 1.014 - h
    const halfWidth = (0.063 + r() * 0.05) * h
    const tiers = 6 + Math.floor(20 * h)
    c.moveTo(x, y)
    for (let j = 1; j <= tiers; j++) {
      const a = j / tiers
      c.lineTo(x + halfWidth * a * (0.83 + 0.31 * r()), y + h * a)
      c.lineTo(x + halfWidth * a * 0.51, y + h * (a - 0.033))
    }
    c.lineTo(x, 1.07)
    for (let j = tiers; j >= 1; j--) {
      const a = j / tiers
      c.lineTo(x - halfWidth * a * (0.83 + 0.31 * r()), y + h * a)
      c.lineTo(x - halfWidth * a * 0.48, y + h * (a - 0.044))
    }
    c.closePath()
  }
  c.fill()
}

function train(c: Context, m: Motion, style: Style, [x, y, w, h]: Anchor) {
  const power = clamp(m.power * 1.46)
  light(
    c,
    m.tall ? 0.4 : 0.408,
    m.tall ? 0.477 : 0.724,
    0.062,
    m.tall ? 0.038 : 0.115,
    '#ff9c30',
    power * (0.14 + m.flicker * 0.23),
  )
  c.translate(x, y)
  c.scale(w, h)
  c.beginPath()
  c.roundRect(0, 0, 1, 1, { x: 0.068, y: 0.158 })
  c.clip()
  c.globalAlpha = power * 0.86
  grove(c, m, 0.0072, 66, 0.134, '#383961')
  c.globalAlpha = power * 0.94
  grove(c, m, 0.031, 32, 0.249, '#1b2140')
  c.globalAlpha = power
  if (m.motion > 0.5)
    grove(
      c,
      m,
      0.105,
      12,
      0.548,
      style === 'neon' ? '#190526' : style === 'wash' ? '#2c2b4c' : '#101426',
    )
  const age = m.pulse[2]
  if (!m.pulse[3] || age >= 4.7) return
  c.translate(1 - (age * 6.8) / 8.2, 0)
  c.fillStyle = '#101325'
  c.fillRect(0, 0.77, 23.76 / 8.2, 0.027)
  c.fillRect(0, 0.905, 23.76 / 8.2, 0.11)
  c.lineWidth = 0.0082
  c.strokeStyle = '#111428'
  c.beginPath()
  for (let i = 0; i < 24; i++) {
    const x = (i + 0.5) / 8.2
    c.fillRect(x - 0.004, 0.79, 0.008, 0.12)
    c.moveTo((i + 0.02) / 8.2, 0.9)
    c.lineTo(x, 0.793)
    c.lineTo((i + 0.98) / 8.2, 0.9)
    if (i % 5 === 2) {
      c.fillRect(x - 0.0084, 0.6, 0.0168, 0.18)
      light(c, x, 0.6, 0.044, 0.107, '#ffc387', power * 0.83)
      light(c, x, 0.6, 0.011, 0.027, '#fff2bb', power)
    }
  }
  c.stroke()
}

export function paintRoom(c: Context, m: Motion, style: Style, anchor: Anchor, points: number[][]) {
  if (m.power <= 0.001) return
  c.save()
  if (m.scene.id === 'library') library(c, m, style, anchor)
  else if (m.scene.id === 'cafe') cafe(c, m, anchor, points)
  else if (m.scene.id === 'train') train(c, m, style, anchor)
  c.restore()
}
