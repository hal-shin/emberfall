import type { Style } from '../catalog.ts'
import type { Painter } from './gl.ts'
import type { Motion } from './motion.ts'
import { LEAF, MOTE, PETAL, SPARK } from './motion.ts'
import { makeMask } from './masks.ts'
import { roomAnchor, type Anchor } from './rooms.ts'
import { paintRoom } from './software-rooms.ts'
import { randomStream } from './weather.ts'
import { softwareColor } from './software-color.ts'

const TAU = 2 * Math.PI
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

// Software renderer for devices with WebGL disabled. Advect a small heat grid
// instead of running a full-screen fragment shader on the CPU.
function emberBed(style: Style) {
  const surface = document.createElement('canvas')
  const w = (surface.width = 184),
    h = (surface.height = 184)
  const ctx = surface.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const heat = new Float32Array(w * h)
  let warmed = false
  let clock = 0
  let last = -1
  return (c: CanvasRenderingContext2D, m: Motion, mask: HTMLCanvasElement) => {
    const hearth = m.scene.id === 'hearth'
    const base = m.tall ? 0.493 : hearth ? 0.78 : 0.759
    const size = m.tall ? 0.36 : hearth ? 0.61 : 0.292
    const stoke = m.pulse[3] * Math.min(1, m.pulse[2] * 6) * Math.exp(-1.48 * m.pulse[2])
    const height =
      (m.tall ? 0.185 : hearth ? 0.647 : 0.46) * (0.27 + 1.13 * m.power * (1 + 0.49 * stoke))
    if (m.power === 0) return
    const r = m.random
    const steps = !warmed ? 144 : Math.min(8, Math.max(0, Math.round(m.time * 40) - last))
    last = Math.round(m.time * 40)
    for (let s = 0; s < steps; s++) {
      clock++
      for (let x = 0; x < w; x++) {
        const profile = 1 - Math.pow(Math.abs(x - w * 0.5) / (w * 0.48), 1.6)
        heat[(h - 1) * w + x] = profile * (0.47 + 1.74 * r() + 0.36 * Math.sin(x * 0.18 + clock * 0.11))
      }
      for (let y = 0; y < h - 1; y++) {
        const drift = Math.sin(y * 0.116 + clock * 0.158) * 0.81 + 0.27 * (m.weather.wind - 0.5)
        for (let x = 4; x < w - 4; x++) {
          const i = y * w + x
          const dx = drift + Math.sin(0.066 * x + clock * 0.068 + y * 0.071) * 1.16
          const j = i + w + Math.floor(dx),
            k = dx - Math.floor(dx)
          const a = (1 - k) * heat[j] + k * heat[j + 1]
          heat[i] = Math.max(
            0,
            a * 0.79 + 0.11 * heat[j - 1] + 0.1 * heat[j + 2] - 0.0048 - r() * 0.0031,
          )
        }
      }
    }
    warmed = true
    for (let i = 0; i < heat.length; i++) {
      const hot =
        style === 'pixel' || style === 'wood' || style === 'paper' || style === 'glass'
          ? Math.round(heat[i] * 7) / 7
          : heat[i]
      img.data[i * 4] = 255
      img.data[i * 4 + 1] = Math.min(247, 28 + hot * 260)
      img.data[i * 4 + 2] = Math.max(2, (hot - 0.41) * 245)
      if (style === 'neon') {
        img.data[i * 4 + 1] = Math.max(8, hot * 325 - 65)
        img.data[i * 4 + 2] = Math.max(48, 244 - hot * 202)
      }
      img.data[i * 4 + 3] = 255 * clamp01(hot * 3.54) * clamp01((h - i / w) * 0.095)
    }
    ctx.putImageData(img, 0, 0)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = 0.8
    ctx.drawImage(
      mask,
      (0.5 - size * 0.5) * mask.width,
      (base - height) * mask.height,
      mask.width * size,
      mask.height * height,
      0,
      0,
      w,
      h,
    )
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    c.drawImage(surface, 0.5 - size * 0.5, base - height, size, height)
  }
}

function glow(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tint: string,
  opacity: number,
) {
  const g = c.createRadialGradient(x, y, 0, x, y, size)
  g.addColorStop(0, tint)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.globalAlpha = opacity
  c.fillRect(x - size, y - size, size * 2, size * 2)
  c.globalAlpha = 1
}

// Same track, speed and direction as the WebGL train and the stereo pass-by.
function commuter(c: CanvasRenderingContext2D, m: Motion, style: Style) {
  c.save()
  c.beginPath()
  for (const [start, end] of [
    [0.221, 0.385],
    [0.397, 0.699],
    [0.71, 0.857],
  ]) {
    c.rect(start, 0.467, end - start, 0.076)
  }
  c.clip()
  if (m.events[1] < 0) {
    c.translate(1, 0)
    c.scale(-1, 1)
  }
  c.translate(0.121 + m.events[0] * 1.51, 0.467)
  c.scale(1 / 7.82, 1 / 12.2)
  c.fillStyle = '#0c1122'
  c.fillRect(-6, 0.05, 6, 0.88)
  for (let car = 1; car <= 6; car++) {
    c.fillStyle = style === 'neon' ? '#151659' : style === 'wood' ? '#2a485b' : '#545973'
    c.fillRect(-car + 0.01, 0.03, 0.98, 0.81)
    c.fillStyle = '#b4b8ca'
    c.fillRect(-car + 0.01, 0.06, 0.98, 0.05)
    c.fillStyle = style === 'neon' ? '#fb1388' : '#d6321c'
    c.fillRect(-car + 0.01, 0.62, 0.98, 0.11)
    for (let j = 0; j < 7; j++) {
      const x = -car + j / 8 + 0.07
      c.fillStyle = '#0b1127'
      c.fillRect(x - 0.009, 0.16, 0.122, 0.41)
      c.fillStyle =
        style === 'neon'
          ? (j + car) % 3
            ? '#7bfaff'
            : '#ff8ccc'
          : (j + car) % 3 === 0
            ? '#ffbb6b'
            : '#ffe5a0'
      c.fillRect(x, 0.2, 0.105, 0.33)
    }
  }
  c.fillStyle = '#fff2c6'
  c.fillRect(-0.059, 0.62, 0.054, 0.12)
  c.restore()
}

export function makeSoftware(canvas: HTMLCanvasElement): Painter {
  const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!
  const random = randomStream(839287)
  const points = Array.from({ length: 900 }, () => [random(), random(), random()])
  let art: HTMLImageElement | null = null
  let anchor: Anchor | null = null
  let style: Style = 'natural'
  let mask: HTMLCanvasElement
  let fire: ReturnType<typeof emberBed> | undefined
  let color: ReturnType<typeof softwareColor>
  return {
    switchTo(m, image, nextStyle) {
      style = nextStyle
      art = image
      anchor = roomAnchor(m.scene.id, m.tall, style)
      const zones = makeMask(m.scene.id, m.tall, style)
      const context = zones.getContext('2d')!
      const rgba = context.getImageData(0, 0, zones.width, zones.height)
      for (let i = 0; i < rgba.data.length; i += 4) rgba.data[i + 3] = rgba.data[i + 1]
      context.putImageData(rgba, 0, 0)
      mask = zones
      fire = m.scene.id === 'alpine' || m.scene.id === 'hearth' ? emberBed(style) : undefined
      color = softwareColor(style, !!art)
    },
    render(m, f) {
      const w = canvas.width,
        h = canvas.height
      const t = m.time,
        id = m.scene.id
      c.setTransform(w / f.w, 0, 0, h / f.h, (-f.x * w) / f.w, (-f.y * h) / f.h)
      c.fillStyle = '#050d21'
      c.fillRect(0, 0, 1, 1)
      c.imageSmoothingEnabled = style !== 'pixel'
      if (art) c.drawImage(art, 0, 0, 1, 1)
      if (anchor) paintRoom(c, m, style, anchor, points)
      if (fire) {
        glow(
          c,
          0.5,
          m.tall ? 0.45 : 0.66,
          0.31,
          style === 'neon' ? '#ff0876' : '#ff7924',
          m.power * (0.36 + 0.28 * m.flicker),
        )
        fire(c, m, mask)
      }
      if (id === 'tokyo') {
        c.strokeStyle = '#c1e4ff62'
        c.lineWidth = 0.00063
        c.beginPath()
        for (const [x, y, d] of points) {
          if (d > m.power) continue
          const v = (y + (1 + d) * t) % 1
          c.moveTo((x + 0.08 - 0.067 * v) % 1, v)
          c.lineTo((x + 0.081 - 0.067 * v) % 1, v - 0.021)
        }
        c.stroke()
        if (m.events[0] >= 0) commuter(c, m, style)
      }
      if (id === 'coast' || id === 'forest' || id === 'sakura') {
        c.fillStyle = '#fffcdc'
        for (const [x, y, d] of points) {
          const start = id === 'coast' ? 0.49 : id === 'forest' ? 0.605 : 0.681
          const spread = id === 'coast' ? 0.28 : 0.124
          c.globalAlpha = (0.08 + 0.08 * Math.sin(d * 137 + t * 3)) * m.power
          c.fillRect(x * 0.37 + 0.31, start + y * spread, 0.006 + 0.006 * d, 0.0017)
        }
        if (id === 'forest')
          for (const [x, y, d] of points) {
            c.globalAlpha = d * 0.31
            c.fillRect(0.45 + 0.21 * x, 0.415 + ((y + t * 0.86) % 0.15), 0.00088, 0.028)
          }
        c.globalAlpha = 1
      }
      if (id === 'aurora') {
        for (let i = 0; i < 400; i++) {
          const x = i / 400
          const top = 0.36 + 0.08 * Math.sin(x * 10 + t * 0.14) + 0.03 * Math.sin(x * 28 - t * 0.18)
          const sky = c.createLinearGradient(0, top - 0.26, 0, top + 0.03)
          sky.addColorStop(0, '#ab48ff00')
          sky.addColorStop(0.82, '#42ecafc8')
          sky.addColorStop(1, '#28ffff00')
          c.fillStyle = sky
          c.globalAlpha = m.power * (0.64 + 0.32 * Math.sin(x * 82 - t * 0.697))
          c.fillRect(x, 0, 0.003, top + 0.04)
        }
        c.globalAlpha = 1
      }
      if (id === 'galaxy' || id === 'jellies') {
        c.globalCompositeOperation = 'lighter'
        if (id === 'galaxy') {
          for (const [x, y, d] of points) {
            const u = x + (y - 0.5) * 0.17
            const v = 0.7 - x * 0.38 + 0.15 * Math.sin(5 * x + 0.081 * t + y) + 0.47 * (d - 0.5)
            glow(c, u, v, 0.088, d > 0.49 ? '#c44dad' : '#474ce9', 0.041 * m.power)
          }
        } else {
          glow(c, 0.47, -0.19, 0.95, '#0d75b4', 0.64)
          for (let i = 0; i < 7; i++) {
            const x = ((0.23 + i * 0.295) % 1) + 0.04 * Math.sin(i * 1.95 + 0.31 * t)
            const y = 0.992 - ((i * 0.214 + 0.014 * t) % 1.21)
            const r = 0.033 + 0.022 * (1 + Math.sin(i * 51))
            glow(c, x, y, r * 1.48, '#5979e9', m.power)
            c.fillStyle = '#77dcf5a0'
            c.beginPath()
            c.ellipse(x, y, r, r * (1.28 + 0.2 * Math.sin(t * 1.56 + i)), 0, Math.PI, TAU)
            c.fill()
            c.strokeStyle = '#a0def099'
            c.lineWidth = 0.001
            for (let j = -4; j < 5; j++) {
              c.beginPath()
              for (let b = 0; b < 26; b++)
                c.lineTo(x + j * r * 0.2 + Math.sin(b * 0.4 - t * 2 + j) * r * 0.14, y + b * r * 0.17)
              c.stroke()
            }
          }
        }
        c.globalCompositeOperation = 'source-over'
      }
      const aspect = m.tall ? 0.562 : 1.777
      if (m.events[2] >= 0 && ['alpine', 'galaxy', 'aurora'].includes(id)) {
        const age = m.events[2]
        const dx = (-Math.cos(m.streak[2]) * m.streak[3]) / aspect
        const dy = Math.sin(m.streak[2])
        const x = m.streak[0] + dx * 0.35 * age,
          y = m.streak[1] + dy * 0.35 * age
        c.strokeStyle = '#d9edf9'
        c.lineWidth = 0.0012
        c.globalAlpha = Math.sin(age * Math.PI) * 0.83
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x - dx * 0.055, y - dy * 0.055)
        c.stroke()
        c.globalAlpha = 1
      }
      const [touchX, touchY, age, heat] = m.pulse
      if (age < 3.2 && heat === 0 && ['coast', 'alpine', 'sakura', 'forest', 'aurora'].includes(id)) {
        const r = 0.14 * age - 0.012 * age * age
        const surf = id === 'coast' ? 0.46 : id === 'alpine' ? (m.tall ? 0.33 : 0.48) : 0.6
        if (touchY > surf) {
          c.strokeStyle = '#ccf0ff'
          c.lineWidth = 0.0016
          c.globalAlpha = 0.5 * (1 - age / 3.2) ** 2
          c.beginPath()
          c.ellipse(touchX, touchY, r / aspect, r / 3.2, 0, 0, TAU)
          c.stroke()
          c.globalAlpha = 1
        }
      }
      for (const p of m.particles) {
        if (p.opacity <= 0) continue
        c.fillStyle =
          p.kind === SPARK
            ? '#ffb33b'
            : p.kind === PETAL
              ? '#ffb6cc'
              : p.kind === LEAF
                ? '#f6c967'
                : p.kind === MOTE
                  ? '#fff8a4'
                  : '#eef8ff'
        c.globalAlpha = clamp01(p.opacity)
        c.beginPath()
        c.ellipse(p.x, p.y, (p.size * 0.22) / aspect, p.size * 0.41, p.angle, 0, TAU)
        c.fill()
      }
      color?.(c, m.time)
      c.fillStyle = '#000'
      c.globalAlpha = 1 - m.brightness
      c.fillRect(0, 0, 1, 1)
      c.globalAlpha = 1
    },
    dispose() {
      art = null
      color = undefined
      fire = undefined
    },
  }
}
