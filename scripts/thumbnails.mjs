// Re-render the filmstrip from real shader output. Only the filmstrip has a
// fixed seed and frame time. The player draws a fresh seed for each visit.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync } from 'node:fs'
import { hasPortrait, sceneIds, styleIds } from '../src/catalog.ts'

const requested = process.argv.slice(2)
const previews = requested[0] === '--previews'
const selected = previews ? ['natural'] : requested.length ? requested : styleIds
const rooms = process.env.EMBERFALL_SCENES?.split(',') ?? sceneIds
if (rooms.some((id) => !sceneIds.includes(id))) throw Error('Unknown scene')
if (selected.some((style) => !styleIds.includes(style))) throw Error('Unknown thumbnail style')
const staging = '.work/thumbnails'
mkdirSync(staging, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 4194, strictPort: true } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    channel: process.env.EMBERFALL_CHROMIUM ? 'chromium' : 'chrome',
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  await page.route('**/studio.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><canvas></canvas>',
    }),
  )
  await page.goto('http://127.0.0.1:4194/studio.html')
  await page.evaluate(async () => {
    const { sceneById, backdrop } = await import('/src/catalog.ts')
    const { Motion } = await import('/src/engine/motion.ts')
    const { makeWebGL } = await import('/src/engine/gl.ts')
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      preserveDrawingBuffer: true,
    })
    if (!gl) throw Error('WebGL2 required for gallery rendering')
    const painter = makeWebGL(gl, 661516)
    window.renderThumbnail = async ({ id, style, tall = false }) => {
      const scene = sceneById(id)
      const source = backdrop(id, style, tall)
      const image = source ? new Image() : null
      if (image) {
        image.src = source
        await image.decode()
      }
      const m = new Motion(scene, tall, 328882)
      const seconds = { alpine: 5, hearth: 5, tokyo: 12 }[id] ?? 1
      painter.switchTo(m, image, style)
      canvas.width = style === 'pixel' ? 384 : tall ? 941 : 1672
      canvas.height = style === 'pixel' ? 216 : tall ? 1672 : 941
      for (let frame = 0; frame < seconds * 45; frame++) m.advance(1 / 45, 1 / 45)
      painter.render(m, { x: 0, y: 0, w: 1, h: 1 })
      const error = gl.getError()
      if (error) throw Error(id + ' GL error ' + error)
      return canvas.toDataURL().split(',')[1]
    }
  })
  for (const id of rooms) {
    for (const style of selected) {
      const frame = await page.evaluate((args) => window.renderThumbnail(args), { id, style })
      if (previews) {
        const write = (file, data, size, quality) => {
          execFileSync(
            'cwebp',
            [
              '-quiet',
              '-sharp_yuv',
              '-m',
              '6',
              '-q',
              quality,
              '-resize',
              ...size,
              '-o',
              file,
              '--',
              '-',
            ],
            { input: Buffer.from(data, 'base64') },
          )
        }
        mkdirSync('public/optimized', { recursive: true })
        const path = 'public/optimized/' + id
        write(path + '-tile.webp', frame, ['260', '146'], '79')
        write(path + '-poster.webp', frame, ['768', '432'], '72')
        if (hasPortrait(id)) {
          const portrait = await page.evaluate((args) => window.renderThumbnail(args), {
            id,
            style,
            tall: true,
          })
          write(path + '-portrait.webp', portrait, ['360', '640'], '74')
        }
        execFileSync(
          'magick',
          ['png:-', '-resize', '1200x', '-strip', '-quality', '86', path + '-share.jpg'],
          { input: Buffer.from(frame, 'base64') },
        )
        continue
      }
      const target = staging + '/' + id + '-' + style + '.webp'
      const options =
        style === 'pixel'
          ? ['-q', '94', '-sharp_yuv']
          : ['-q', '89', '-sharp_yuv', '-resize', '420', '236']
      execFileSync('cwebp', ['-quiet', ...options, '-o', target, '--', '-'], {
        input: Buffer.from(frame, 'base64'),
      })
    }
    console.log('Rendered ' + id)
  }
} finally {
  await browser?.close()
  await server.close()
}
if (previews) process.exit(0)
mkdirSync('public/thumbs', { recursive: true })
for (const id of rooms) {
  for (const style of selected) {
    const file = id + '-' + style + '.webp'
    copyFileSync(staging + '/' + file, 'public/thumbs/' + file)
  }
}
