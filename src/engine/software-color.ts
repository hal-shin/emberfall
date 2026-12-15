import type { Style } from '../catalog.ts'
import { randomStream } from './weather.ts'

// Simple color ramps keep the generated worlds distinct on devices without
// WebGL. Bake the gradient once when changing medium, never in the draw loop.
const colors = {
  oil: [0x071644, 0x133f89, 0x1364bd, 0x168baa, 0x2ac3cc, 0xffa41b, 0xffdb64, 0xffefba],
  pixel: [
    0x070415, 0x110d31, 0x241b4d, 0x382b72, 0x593d9c, 0x6967d2, 0x86b5ff, 0xeaaeea, 0xffd9b0, 0xfffaef,
  ],
  wood: [0x091728, 0x142b43, 0x1a4861, 0x336f83, 0x609da4, 0xa2c4b4, 0xe88b41, 0xffefc7],
  wash: [0x243a6b, 0x476794, 0x6983b4, 0x8ea7d0, 0xabbdde, 0xc6dde7, 0xffe5dc, 0xfff9ec],
  paper: [0x090d1c, 0x0e1b38, 0x16375d, 0x0e5670, 0x15808d, 0x63b6af, 0xff7c50, 0xffbc64, 0xffe4af],
  neon: [0x04001f, 0x1b045d, 0x46048f, 0x8915c4, 0xec058b, 0x9991ff, 0x1be9ff, 0xedffff],
  glass: [0x0a1046, 0x201884, 0x3634a8, 0x4363c7, 0x35c5d3, 0x6ae7cc, 0xf99716, 0xffec89],
}

export function softwareColor(style: Style, illustrated: boolean) {
  if (style === 'natural' || (illustrated && style !== 'noir')) return
  const ramp = new Uint8ClampedArray(256 * 3)
  const stepped = style === 'wood' || style === 'paper' || style === 'pixel'
  for (let k = 0; k < 256; k++) {
    const t = k / 255
    if (style === 'noir') {
      const a = Math.max(0, Math.min(1, (t - 0.04) / 0.84))
      ramp.fill((0.012 + 0.44 * t + 0.55 * a * a * (3 - 2 * a)) * 255, k * 3, k * 3 + 3)
      continue
    }
    const levels = colors[style]
    const pos = (levels.length - 1) * Math.sqrt(t)
    const first = Math.floor(pos)
    const start = levels[first]
    const end = levels[first + 1] ?? start
    const f = stepped ? 0 : pos - first
    for (let j = 0; j < 3; j++) {
      const shift = 16 - j * 8
      ramp[k * 3 + j] = ((start >> shift) & 255) * (1 - f) + ((end >> shift) & 255) * f
    }
  }
  const random = randomStream(88728)
  const grain = Int8Array.from({ length: 32768 }, () =>
    Math.round((random() - 0.5) * (style === 'noir' ? 10 : 24)),
  )
  const grainy = style === 'noir' || style === 'wash' || style === 'oil' || style === 'wood'
  return (c: CanvasRenderingContext2D, time: number) => {
    const { width, height } = c.canvas
    const img = c.getImageData(0, 0, width, height)
    const data = img.data
    const offset = style === 'noir' ? Math.floor(time * 16) * 7297 : 0
    for (let i = 0; i < data.length; i += 4) {
      const shade = ((92 * data[i] + 131 * data[i + 1] + 33 * data[i + 2]) >> 8) * 3
      const noise = grainy ? grain[((i >> 2) + offset) & 32767] : 0
      data[i] = ramp[shade] + noise
      data[i + 1] = ramp[shade + 1] + noise
      data[i + 2] = ramp[shade + 2] + noise
    }
    c.putImageData(img, 0, 0)
  }
}
