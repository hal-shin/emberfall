import { test, expect, type Page } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { scenes, sounds, styleIds, styles } from '../src/catalog.ts'

declare global {
  interface Window {
    meter?: AnalyserNode
    offset: number
    sourceType?: string
  }
}

const button = (page: Page, name: string) => {
  if (name === 'Back to player' || scenes.some((scene) => scene.name === name))
    return page.getByRole('link', { name, exact: true })
  const controlNames: Record<string, RegExp> = {
    'Sound mixer': /^Sounds, open sound mixer$/,
    'Visual style': /, visual style$/,
    'Sleep timer': /^Sleep timer/,
  }
  return page.getByRole('button', { name: controlNames[name] ?? name, exact: true })
}
const stage = (page: Page) => page.locator('.stage')
const screen = (page: Page) => page.locator('.stage canvas').first()
const errors = new WeakMap<Page, string[]>()
const closePanel = (page: Page) => button(page, 'Close panel').click()
const aboutLink = (page: Page) => page.getByRole('link', { name: 'Emberfall About' })
const url = process.env.EMBERFALL_URL || '/'
test.beforeEach(async ({ page }) => {
  const messages: string[] = []
  errors.set(page, messages)
  if (url.startsWith('file:')) {
    await page.context().setOffline(true)
    page.on('request', (request) => {
      if (/^https?:/.test(request.url()))
        messages.push('Network request from offline file: ' + request.url())
    })
  }
  page.on('pageerror', (error) => messages.push(error.message))
  page.on('response', (res) => {
    if (res.status() >= 400) messages.push(res.status() + ' ' + res.url())
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') messages.push(msg.text())
  })
  await page.addInitScript(() => {
    // Observe signal at the actual output of the production graph. Do not
    // replace the audio context, sample clock, worklet, or renderer.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (this: AudioNode, ...args: Parameters<typeof connect>) {
      if (
        this.constructor.name === 'AudioWorkletNode' ||
        this.constructor.name === 'AudioBufferSourceNode'
      )
        window.sourceType = this.constructor.name
      if (this instanceof DynamicsCompressorNode) {
        const meter = (window.meter = this.context.createAnalyser())
        meter.fftSize = 2048
        Reflect.apply(connect, this, [meter])
      }
      return Reflect.apply(connect, this, args)
    } as typeof connect
    const now = Date.now.bind(Date)
    window.offset = 0
    Date.now = () => now() + window.offset
  })
})
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([])
})

async function open(page: Page) {
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  await expect(stage(page)).toHaveAttribute('data-scene', 'alpine')
  await page.evaluate(() => document.fonts.ready)
}
async function frame(page: Page) {
  return screen(page).evaluate((element: HTMLCanvasElement) => {
    const c = document.createElement('canvas')
    c.width = 140
    c.height = 91
    const ctx = c.getContext('2d')!
    ctx.drawImage(element, 0, 0, c.width, c.height)
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    let hash = 0,
      energy = 0,
      chroma = 0
    for (let i = 0; i < data.length; i += 4) {
      hash = Math.imul(hash ^ data[i] ^ (data[i + 1] << 8) ^ (data[i + 2] << 16), 16777619)
      energy += data[i] + data[i + 1] + data[i + 2]
      chroma += Math.abs(data[i] - data[i + 1]) + Math.abs(data[i + 1] - data[i + 2])
    }
    return { hash, energy, chroma }
  })
}
async function rms(page: Page) {
  return page.evaluate(() => {
    const meter = window.meter
    if (!meter || meter.context.state !== 'running') return 0
    const s = new Float32Array(meter.fftSize)
    meter.getFloatTimeDomainData(s)
    return Math.sqrt(s.reduce((a, b) => a + b * b, 0) / s.length)
  })
}
async function audible(page: Page) {
  await expect.poll(() => rms(page), { timeout: 11000 }).toBeGreaterThan(0.001)
}

test('live silent preview, audio through the output graph, pause and resume', async ({
  page,
  browserName,
}) => {
  await open(page)
  const first = await frame(page)
  expect(first.energy).toBeGreaterThan(70000)
  await expect.poll(async () => (await frame(page)).hash).not.toBe(first.hash)
  expect(await rms(page)).toBe(0)
  await button(page, 'Play with sound').click()
  await audible(page)
  const engine = await page.evaluate(() => ({
    source: window.sourceType,
    secure: window.isSecureContext,
  }))
  console.log(browserName, engine, await stage(page).getAttribute('data-renderer'))
  if (engine.secure) expect(engine.source).toBe('AudioWorkletNode')
  const bars = page.locator('.equalizer i')
  await expect(bars).toHaveCount(4)
  const levels = () => bars.evaluateAll((nodes) => nodes.map((n) => (n as HTMLElement).style.transform))
  const firstLevels = await levels()
  await expect.poll(levels).not.toEqual(firstLevels)
  await page.keyboard.press('m')
  await expect(bars).toHaveCount(0)
  await expect.poll(() => rms(page)).toBeLessThan(0.0001)
  await page.keyboard.press('m')
  await audible(page)
  await button(page, 'Pause').click()
  await expect.poll(() => page.evaluate(() => window.meter?.context.state)).toBe('suspended')
  const paused = await frame(page)
  await page.waitForTimeout(350)
  expect(await frame(page)).toEqual(paused)
  await page.keyboard.press('Space')
  await audible(page)
})

test('an immediate pause cancels a pending first start, then playback still works', async ({ page }) => {
  await open(page)
  // Issue both actions within the same frame, before a cold audio device
  // can finish opening. No later completion may undo the second action.
  await page.locator('.play').evaluate((el: HTMLButtonElement) => {
    el.click()
    el.click()
  })
  await expect(button(page, 'Play with sound')).toBeVisible()
  // Check past both the first-paint deadline and the normal fade timer.
  await page.waitForTimeout(750)
  expect(await page.evaluate(() => window.meter?.context.state ?? 'closed')).toBe('closed')
  expect(await rms(page)).toBe(0)
  await button(page, 'Play with sound').click()
  await audible(page)
})

test('compose, save, restore, rename and delete an independent mix', async ({ page }) => {
  await open(page)
  await button(page, 'Sound mixer').click()
  await button(page, 'Replace Night insects').click()
  await button(page, 'Brown noise').click()
  await audible(page)
  await button(page, 'Mute Brown noise').click()
  await button(page, 'Add sound').click()
  await button(page, 'White noise').click()
  await page.getByRole('slider', { name: 'White noise volume' }).press('End')
  await page.getByRole('slider', { name: 'White noise volume' }).press('ArrowLeft')
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('99')
  await button(page, 'Remove Soft wind').click()
  await button(page, 'Save mix').click()
  await page.getByLabel('Mix name').fill('Fireside focus')
  await button(page, 'Save mix').click()
  await closePanel(page)
  await button(page, 'Add to favorites').click()
  await button(page, 'Tokyo Rain').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tokyo Rain')
  await button(page, 'Sound mixer').click()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveCount(0)
  await closePanel(page)
  await button(page, 'Lakeside Fire').click()
  await button(page, 'Sound mixer').click()
  await expect(button(page, 'Unmute Brown noise')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('99')
  await button(page, 'Reset').click()
  await closePanel(page)
  await page.reload()
  await expect(button(page, 'Remove from favorites')).toBeVisible()
  await expect(button(page, 'Play with sound')).toBeVisible()
  expect(await rms(page)).toBe(0)
  await button(page, 'Library').click()
  await button(page, 'Edit Fireside focus').click()
  await page.getByLabel('Mix name').fill('Quiet fire')
  await button(page, 'Update mix').click()
  await page.getByRole('button', { name: /^Quiet fire/ }).click()
  await audible(page)
  await button(page, 'Sound mixer').click()
  await expect(button(page, 'Unmute Brown noise')).toBeVisible()
  await closePanel(page)
  await button(page, 'Library').click()
  await button(page, 'Delete Quiet fire').click()
  await button(page, 'Delete').click()
  await expect(page.getByText('Quiet fire')).toHaveCount(0)
})

test('sleep ends in darkness and silence, first tap only wakes the scene', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  await button(page, 'Sleep timer').click()
  await page.getByLabel('Custom minutes').fill('1')
  await button(page, 'Start').click()
  await audible(page)
  await button(page, 'Sleep timer').click()
  await page.getByRole('switch', { name: 'Wind down' }).click()
  await page.getByRole('switch', { name: 'Wind down' }).click()
  await button(page, '15 min').click()
  await expect(page.locator('.panel .remaining')).toHaveText(/^(15|16):/)
  await closePanel(page)
  await aboutLink(page).click()
  await expect(page.getByRole('heading', { name: 'About Emberfall' })).toBeVisible()
  await page.evaluate(() => (window.offset += 960500))
  await expect(page.locator('.player')).toHaveClass(/asleep/)
  await expect(page).toHaveURL(url)
  await expect(page.locator('.about-page')).toHaveCount(0)
  await expect.poll(() => rms(page)).toBe(0)
  await page.mouse.click(189, 560)
  await expect(page.locator('.player')).not.toHaveClass(/asleep/)
  await expect(button(page, 'Play with sound')).toBeVisible()
  await expect(page.locator('.panel')).toHaveCount(0)
  await button(page, 'Play with sound').click()
  await audible(page)
})

test('the gallery rests the canvas while audio and the sleep timer continue', async ({ page }) => {
  await open(page)
  await button(page, 'Sleep timer').click()
  await page.getByLabel('Custom minutes').fill('1')
  await button(page, 'Start').click()
  await audible(page)
  await button(page, 'Browse scenes').click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(page.viewportSize()!.height)
  await expect(page.locator('.scene-card').first()).toBeInViewport()
  await audible(page)
  const resting = await frame(page)
  await page.waitForTimeout(375)
  expect(await frame(page)).toEqual(resting)
  await page.keyboard.press('Escape')
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect.poll(async () => (await frame(page)).hash).not.toBe(resting.hash)
  await button(page, 'Browse scenes').click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(page.viewportSize()!.height)
  await page.evaluate(() => (window.offset += 61000))
  await expect(page.locator('.player')).toHaveClass(/asleep/)
  await expect(page.locator('.scene-browser')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect.poll(() => rms(page)).toBe(0)
  await page.mouse.click(100, 250)
  await expect(button(page, 'Play with sound')).toBeInViewport()
  await expect(page.locator('.scene-browser')).not.toBeInViewport()
})

test('keyboard access, auto-hide, focus and recovery', async ({ page }) => {
  await open(page)
  await page.keyboard.press('Space')
  await audible(page)
  await expect(page.locator('.controls')).toHaveAttribute('inert', '', { timeout: 9000 })
  await page.mouse.move(55, 221)
  await expect(button(page, 'Pause')).toBeVisible()
  await page.keyboard.press('s')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.keyboard.press('ArrowRight')
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await page.keyboard.press('ArrowLeft')
  await expect(stage(page)).toHaveAttribute('data-scene', 'alpine')
  await page.keyboard.press('h')
  await expect(page.locator('.controls')).toHaveAttribute('inert', '')
  await page.keyboard.press('Escape')
  await expect(button(page, 'Pause')).toBeVisible()
})

test('motion can stop independently, and a reduced-motion preference is respected on every visit', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page)
  const still = await frame(page)
  await expect(button(page, 'Resume motion')).toBeVisible()
  await page.waitForTimeout(450)
  expect(await frame(page)).toEqual(still)
  await button(page, 'Play with sound').press('Enter')
  await audible(page)
  const listening = await frame(page)
  await page.waitForTimeout(1100)
  expect(await frame(page)).toEqual(listening)
  await expect(page.locator('.equalizer')).toHaveCount(0)
  await button(page, 'Resume motion').press('Enter')
  await expect.poll(async () => (await frame(page)).hash).not.toBe(listening.hash)
  await audible(page)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  await expect(button(page, 'Resume motion')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await button(page, 'Pause motion').press('Enter')
  expect(await rms(page)).toBe(0)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  await expect(button(page, 'Resume motion')).toBeVisible()
  await button(page, 'Play with sound').press('Enter')
  await audible(page)
  await button(page, 'Pause').press('Enter')
  await expect.poll(() => rms(page)).toBe(0)
  const paused = await frame(page)
  await button(page, 'Resume motion').press('Enter')
  await expect.poll(async () => (await frame(page)).hash).not.toBe(paused.hash)
  expect(await rms(page)).toBe(0)
})

test('the guide scrolls on a phone and single-key shortcuts can be disabled and restored', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await page.keyboard.press('?')
  const content = page.locator('.panel-help .panel-inner')
  await content.focus()
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => content.evaluate((el) => el.scrollTop)).toBeGreaterThan(0)
  expect(await rms(page)).toBe(0)
  await expect(page.locator('.transport [aria-label="Play with sound"]')).toHaveCount(1)
  const keys = page.getByRole('switch', { name: 'Single-key shortcuts' })
  await keys.press('Space')
  await expect(keys).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  for (const key of ['l', 'm', 't', 'b', 's', 'v', '?', 'h']) await page.keyboard.press(key)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(button(page, 'Add to favorites')).toBeVisible()
  await expect(button(page, 'Play with sound')).toBeVisible()
  await aboutLink(page).press('Enter')
  await page.getByRole('button', { name: /Player guide/ }).press('Enter')
  await expect(keys).toHaveAttribute('aria-checked', 'false')
  await keys.press('Space')
  await page.keyboard.press('Escape')
  await page.keyboard.press('?')
  await button(page, 'Stoke the fire').press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await rms(page)).toBe(0)
  await page.keyboard.press('v')
  await expect(page.getByRole('dialog', { name: 'Visual style' })).toBeVisible()
})

test('keyboard focus follows mixer, library and timer controls as their content changes', async ({
  page,
}) => {
  await open(page)
  const press = (name: string) => button(page, name).press('Enter')
  const focus = (name: string) => expect(button(page, name)).toBeFocused()
  await press('Sound mixer')
  await expect(page.locator('.controls')).toHaveAttribute('inert', '')
  await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
  await press('Remove Night insects')
  await focus('Undo')
  await press('Undo')
  await focus('Replace Night insects')
  await press('Save mix')
  await expect(page.getByLabel('Mix name')).toBeFocused()
  await press('Cancel')
  await focus('Save mix')
  await page.keyboard.press('Escape')
  await focus('Sound mixer')
  await press('Library')
  await press('Save current')
  await page.getByLabel('Mix name').fill('Late light')
  await press('Save mix')
  await focus('Save current')
  await press('Edit Late light')
  await press('Cancel')
  await focus('Edit Late light')
  await press('Delete Late light')
  await focus('Cancel')
  await press('Cancel')
  await focus('Delete Late light')
  await press('Delete Late light')
  await press('Delete')
  await focus('Save current')
  if (!url.startsWith('file:')) {
    await press('Share current mix')
    await focus('Back to library')
    await press('Back to library')
    await focus('Share current mix')
  }
  await page.keyboard.press('Escape')
  await focus('Library')
  await press('Sleep timer')
  await press('120 min')
  await focus('Sleep timer')
  for (const width of [320, 366, 390, 768]) {
    await page.setViewportSize({ width, height: 690 })
    await expect(button(page, 'Full screen')).toBeInViewport({ ratio: 0.99 })
    const gap = await page.evaluate(
      () =>
        document.querySelector('.tools')!.getBoundingClientRect().left -
        document.querySelector('.brand')!.getBoundingClientRect().right,
    )
    expect(gap).toBeGreaterThanOrEqual(0)
  }
  await press('Sleep timer')
  await press('Turn off')
  await focus('15 min')
})

test('4K controls, remote playback, focus and gallery dragging', async ({ page }) => {
  await page.setViewportSize({ width: 3840, height: 2160 })
  await open(page)
  const tool = button(page, 'Sound mixer')
  expect((await tool.boundingBox())!.height).toBeGreaterThan(80)
  await page.keyboard.press('Enter')
  await audible(page)
  await page.keyboard.press('h')
  await expect(page.locator('.controls')).toHaveAttribute('inert', '')
  await page.keyboard.press('Enter')
  await expect(button(page, 'Play with sound')).toBeVisible()
  await expect.poll(() => rms(page)).toBe(0)
  await page.keyboard.press('ArrowLeft')
  await expect(stage(page)).toHaveAttribute('data-scene', 'galaxy')
  await expect(button(page, 'Stardust')).toBeInViewport({ ratio: 0.95 })
  await page.keyboard.press('ArrowRight')
  await expect(stage(page)).toHaveAttribute('data-scene', 'alpine')
  const first = button(page, 'Lakeside Fire')
  await expect.poll(() => page.locator('.reel').evaluate((el) => el.scrollLeft)).toBeLessThan(2)
  const origin = (await first.boundingBox())!
  const x = origin.x + origin.width / 2
  const y = origin.y + origin.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 200, y, { steps: 6 })
  await page.mouse.up()
  await expect
    .poll(async () => Math.abs((await first.boundingBox())!.x - origin.x + 200))
    .toBeLessThan(5)
  await tool.press('Enter')
  await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 0.99 })
  await expect(button(page, 'Play with sound')).toBeVisible()
  await closePanel(page)
})

test('Pixel art keeps a crisp integer grid and remembers its size for each scene', async ({ page }) => {
  await page.setViewportSize({ width: 2000, height: 1255 })
  await open(page)
  await button(page, 'Tokyo Rain').click()
  await button(page, 'Visual style').click()
  await button(page, 'Pixel art').click()
  await expect(stage(page)).toHaveAttribute('data-style', 'pixel')
  const width = () => screen(page).evaluate((canvas: HTMLCanvasElement) => canvas.width)
  await expect(screen(page)).toHaveCSS('image-rendering', 'pixelated')
  await expect(button(page, 'Fine')).toHaveAttribute('aria-pressed', 'true')
  const fine = await width()
  expect(fine).toBeGreaterThanOrEqual(900)
  await button(page, 'Classic').click()
  await expect.poll(width).toBeLessThan(fine)
  const classic = await width()
  await button(page, 'Chunky').click()
  await expect.poll(width).toBeLessThan(classic)
  const chunky = await width()
  await closePanel(page)
  await button(page, 'Stone Hearth').click()
  await expect.poll(width).toEqual(fine)
  await button(page, 'Tokyo Rain').click()
  await expect.poll(width).toEqual(chunky)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('data-style', 'pixel')
  await expect.poll(width).toEqual(chunky)
  await button(page, 'Visual style').click()
  await expect(button(page, 'Chunky')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Realistic').click()
  await expect(stage(page)).toHaveAttribute('data-style', 'natural')
  await expect(screen(page)).toHaveCSS('image-rendering', 'auto')
  await expect(button(page, 'Chunky')).toHaveCount(0)
})

test('Tokyo Tower stays sharp in the composited 2000 × 1255 picture', async ({ page }) => {
  await page.setViewportSize({ width: 2000, height: 1255 })
  await page.goto(url + '#tokyo/pixel', { waitUntil: 'domcontentloaded' })
  await expect(stage(page)).toHaveAttribute('data-style', 'pixel')
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await page.keyboard.press('h')
  await expect(page.locator('.controls')).toHaveCSS('opacity', '0')

  // The canvas itself can be sharp while the browser blurs it during display.
  // Sample a screenshot, with the crop aligned to the 2 × 2 Fine grid.
  const image = await page.screenshot({ clip: { x: 1084, y: 234, width: 350, height: 316 } })
  const details = await page.evaluate(async (png) => {
    const picture = new Image()
    picture.src = 'data:image/png;base64,' + png
    await picture.decode()
    const canvas = document.createElement('canvas')
    const w = (canvas.width = picture.naturalWidth)
    const h = (canvas.height = picture.naturalHeight)
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(picture, 0, 0)
    const rgb = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer)
    let splitCells = 0
    let edges = 0
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = y * w + x
        const c = rgb[i]
        if (rgb[i + 1] !== c || rgb[i + w] !== c || rgb[i + w + 1] !== c) splitCells++
        if (x && rgb[i - 1] !== c) edges++
      }
    }
    return { splitCells, edgeFraction: edges / ((w / 2 - 1) * (h / 2)) }
  }, image.toString('base64'))
  expect(details.splitCells).toBe(0)
  expect(details.edgeFraction).toBeGreaterThan(0.55)
})

test('the style gallery previews this scene and accepts a TV remote without changing the mix', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await open(page)
  await button(page, 'Tokyo Rain').click()
  await page.keyboard.press('v')
  const box = page.getByRole('group', { name: 'Art styles' })
  await expect(box.getByRole('button')).toHaveCount(styleIds.length)
  await expect
    .poll(() =>
      box
        .locator('img')
        .evaluateAll(
          (nodes) =>
            new Set(
              nodes
                .filter((node) => node instanceof HTMLImageElement && node.naturalWidth > 0)
                .map((node) => node.getAttribute('src')),
            ).size,
        ),
    )
    .toBe(styleIds.length)
  await expect(button(page, 'Realistic')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(button(page, 'Woodblock')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(button(page, 'Watercolor')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(button(page, 'Stained glass')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(stage(page)).toHaveAttribute('data-style', 'glass')
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await closePanel(page)
  await button(page, 'Sound mixer').click()
  await expect(page.getByRole('slider', { name: 'Master volume' })).toHaveValue('56')
  await button(page, 'Save mix').click()
  await page.getByLabel('Mix name').fill('Night glass')
  await button(page, 'Save mix').click()
  await closePanel(page)
  await button(page, 'Visual style').click()
  await button(page, 'Woodblock').click()
  await closePanel(page)
  await button(page, 'Library').click()
  await page.getByRole('button', { name: /^Night glass/ }).click()
  await expect(stage(page)).toHaveAttribute('data-style', 'glass')
  await audible(page)
})

test('nine styles fit the picker from small phones to TV without shifting the choices', async ({
  page,
}) => {
  await open(page)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [844, 390],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1536, 864],
    [2000, 1255],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height })
    await button(page, 'Visual style').click()
    const panel = page.getByRole('dialog')
    await expect(panel).toBeVisible()
    // Clicking a moving sheet can make the driver scroll the target into the
    // middle of the viewport. Measure only movement caused by changing styles.
    await panel.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((animation) => animation.finished))
    })
    await button(page, 'Pixel art').click()
    await expect(stage(page)).toHaveAttribute('data-style', 'pixel')
    await expect(panel).toBeInViewport({ ratio: 0.99 })
    await expect(button(page, 'Film noir')).toBeInViewport({ ratio: 0.99 })
    const failures = await panel.evaluate((root) =>
      Array.from(
        root.querySelectorAll('.style-choice,.styles-grid,.panel-inner,.group-heading,.pixel-size'),
      )
        .filter((el) => el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className),
    )
    expect(failures, width + 'x' + height).toEqual([])
    if (height >= 720) {
      const scroll = await panel
        .locator('.panel-inner')
        .evaluate((el) => el.scrollHeight - el.clientHeight)
      expect(scroll, width + 'x' + height).toBeLessThanOrEqual(1)
    }
    const scrollTop = () => panel.locator('.panel-inner').evaluate((el) => el.scrollTop)
    const initialScroll = await scrollTop()
    const y = (await button(page, 'Pixel art').boundingBox())!.y
    await button(page, 'Stained glass').click()
    await expect(stage(page)).toHaveAttribute('data-style', 'glass')
    const changed = (await button(page, 'Pixel art').boundingBox())!.y
    expect(await scrollTop(), width + '×' + height).toBe(initialScroll)
    expect(Math.abs(y - changed)).toBeLessThan(3)
    await closePanel(page)
    const overlap = await page.evaluate(() => {
      const transport = document.querySelector('.transport')!.getBoundingClientRect()
      const sound = document.querySelector('.scene-tool.sound')!.getBoundingClientRect()
      const style = document.querySelector('.scene-tool.style')!.getBoundingClientRect()
      return (
        style.right > window.innerWidth + 1 || (sound.x > transport.x && sound.x < transport.right - 2)
      )
    })
    expect(overlap, width + '×' + height).toBeFalsy()
  }
})

test('all scenes and styles are distinct, moving, selectable and retain brightness', async ({
  page,
}) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 848, height: 480 })
  await open(page)
  const hashes = new Set()
  for (const style of styleIds) {
    await button(page, 'Visual style').click()
    await button(page, styles[style]).click()
    await expect(stage(page)).toHaveAttribute('data-style', style)
    await closePanel(page)
    for (const scene of scenes) {
      await button(page, scene.name).click()
      await expect(stage(page)).toHaveAttribute('data-scene', scene.id)
      const before = await frame(page)
      expect(before.energy).toBeGreaterThan(75000)
      if (style === 'noir') expect(before.chroma).toBe(0)
      else expect(before.chroma).toBeGreaterThan(100)
      expect(hashes.has(before.hash)).toBeFalsy()
      hashes.add(before.hash)
      await expect.poll(async () => (await frame(page)).hash).not.toEqual(before.hash)
    }
  }
  expect(hashes.size).toEqual(scenes.length * styleIds.length)
  await button(page, 'Visual style').click()
  await page.getByRole('slider', { name: 'Brightness' }).press('Home')
  await closePanel(page)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('data-scene', 'galaxy')
  await expect(stage(page)).toHaveAttribute('data-style', styleIds.at(-1)!)
  await button(page, 'Visual style').click()
  await expect(page.getByRole('slider', { name: 'Brightness' })).toHaveValue('15')
})

test('software fallback draws and plays even without worklets or WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...args: unknown[]
    ) {
      return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args])
    } as typeof original
    Object.defineProperty(AudioContext.prototype, 'audioWorklet', { get: () => undefined })
  })
  await open(page)
  await expect(stage(page)).toHaveAttribute('data-renderer', 'canvas')
  await button(page, 'Play with sound').click()
  await audible(page)
  expect(await page.evaluate(() => window.sourceType)).toBe('AudioBufferSourceNode')
  for (const s of scenes) {
    await button(page, s.name).click()
    await expect(stage(page)).toHaveAttribute('data-scene', s.id)
    const f = await frame(page)
    await expect.poll(async () => (await frame(page)).hash).not.toBe(f.hash)
  }
  // Hold time still so these comparisons test the rendering medium itself.
  await button(page, 'Pause').click()
  await button(page, 'Visual style').click()
  const hashes = new Set<number>()
  for (const id of styleIds) {
    await button(page, styles[id]).click()
    await expect(stage(page)).toHaveAttribute('data-style', id)
    const image = await frame(page)
    expect(image.energy).toBeGreaterThan(75000)
    if (id === 'noir') expect(image.chroma).toBe(0)
    hashes.add(image.hash)
  }
  expect(hashes.size).toBe(styleIds.length)
})

test('controls fit small, tall and wide viewports without horizontal document scrolling', async ({
  page,
}) => {
  await open(page)
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [812, 375],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    await button(page, 'Sound mixer').click()
    const failures = await page.evaluate(() => {
      const list: string[] = []
      for (const el of document.querySelectorAll(
        '.panel, .panel .layer, header, .control-row, .transport, h1,.scene-tool',
      )) {
        const r = el.getBoundingClientRect()
        if (r.left < -1 || r.right > window.innerWidth + 1 || r.top < 0 || r.y > window.innerHeight)
          list.push(el.className)
      }
      for (const el of document.querySelectorAll(
        '.panel-inner, .controls, header, .layer,.control-row',
      )) {
        if (el.scrollWidth > el.clientWidth + 1) list.push('overflow: ' + el.className)
      }
      return list
    })
    expect(failures, width + '×' + height).toEqual([])
    await closePanel(page)
  }
})

test('a zoomed window keeps transport targets separate and allows text-spacing overrides', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 200 })
  await open(page)
  await page.addStyleTag({
    content:
      '* { letter-spacing:.12em !important; word-spacing:.16em !important; line-height:1.5 !important } p {margin-bottom:2em !important}',
  })
  for (const [width, height] of [
    [320, 200],
    [350, 290],
    [400, 455],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const issues = await page.evaluate(() => {
      const targets = Array.from(
        document.querySelectorAll<HTMLElement>('.topbar :is(button,a),.control-row button'),
      ).filter((el) => el.offsetHeight)
      return targets.flatMap((a, index) => {
        const r = a.getBoundingClientRect()
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
          return [a.className + ' clipped']
        return targets
          .slice(index + 1)
          .filter((b) => {
            const s = b.getBoundingClientRect()
            return (
              r.left < s.right - 1 &&
              r.right > s.left + 1 &&
              r.top < s.bottom - 1 &&
              r.bottom > s.top + 1
            )
          })
          .map((b) => a.className + ' crosses ' + b.className)
      })
    })
    expect(issues, width + 'x' + height).toEqual([])
    await button(page, 'Visual style').press('Enter')
    await expect(button(page, 'Close panel')).toBeInViewport({ ratio: 0.99 })
    const overflow = await page.locator('.panel-inner').evaluate((el) => el.scrollWidth - el.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
    await button(page, 'Film noir').focus()
    await expect(button(page, 'Film noir')).toBeInViewport()
    await page.keyboard.press('Escape')
  }
})

test('system contrast colors preserve solid dialogs, slider tracks and visible switch positions', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Forced palette emulation in Chromium')
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' })
  await open(page)
  for (const palette of ['dark', 'light'] as const) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme: palette })
    await button(page, 'Sound mixer').press('Enter')
    const panel = page.getByRole('dialog')
    await expect(panel).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(panel.getByRole('slider', { name: 'Master volume' })).not.toHaveCSS(
      'background-image',
      'none',
    )
    const carry = page.getByRole('switch', { name: 'Keep sounds across scenes' })
    const state = () =>
      carry.evaluate((el) => {
        const knob = getComputedStyle(el.querySelector('span')!)
        return {
          position: knob.transform,
          ink: knob.backgroundColor,
          track: getComputedStyle(el, '::before').backgroundColor,
        }
      })
    const before = await state()
    expect(before.ink).not.toBe(before.track)
    await carry.press('Space')
    await expect.poll(async () => (await state()).position).not.toBe(before.position)
    const after = await state()
    expect(after.ink).not.toBe(after.track)
    await page.keyboard.press('Escape')
  }
})

test('accessibility scan of the player and every panel', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Scan in Chromium')
  await open(page)
  if (url.startsWith('file:')) {
    const missing = await page
      .locator('.tile')
      .evaluateAll((tiles) =>
        tiles
          .filter((tile) => !document.getElementById((tile as HTMLAnchorElement).hash.slice(1)))
          .map((tile) => tile.textContent),
      )
    expect(missing).toEqual([])
  }
  for (const name of [
    '',
    'Browse scenes',
    'Sound mixer',
    'Add sound',
    'Visual style',
    'Library',
    'Sleep timer',
    'About',
    'Player guide',
  ]) {
    if (name === 'Add sound') await button(page, 'Sound mixer').click()
    if (name === 'About') await aboutLink(page).click()
    else if (name === 'Player guide') await page.keyboard.press('?')
    else if (name) await button(page, name).click()
    if (name === 'Browse scenes')
      await expect(page.locator('.scene-card').first()).toBeInViewport({ ratio: 0.99 })
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'])
      .analyze()
    expect
      .soft(
        violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
        name || 'Default player',
      )
      .toEqual([])
    if (name === 'Browse scenes') {
      await page.keyboard.press('Escape')
      await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
    } else if (name === 'About') await button(page, 'Back to player').click()
    else if (name) await closePanel(page)
  }
})

test('the room mixer on a phone can audition a single page and softly swap in any other layer', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(url + '#library', { waitUntil: 'domcontentloaded' })
  await expect(stage(page)).toHaveAttribute('data-scene', 'library')
  await button(page, 'Sound mixer').click()
  await button(page, 'Solo Turning pages').click()
  await expect(button(page, 'Full mix')).toBeVisible()
  await expect.poll(() => rms(page), { intervals: [50, 50, 100], timeout: 7000 }).toBeGreaterThan(0.0003)
  await button(page, 'Full mix').click()
  await button(page, 'Add sound').click()
  for (const label of ['Rooms & travel', 'Outdoors', 'Tones & noise']) {
    await expect(page.getByRole('group', { name: label })).toBeVisible()
  }
  const available = page.locator('.sound-option')
  expect((await available.allTextContents()).sort()).toEqual(
    Object.values(sounds)
      .filter((name) => !['Room tone', 'Turning pages', 'Soft pencil'].includes(name))
      .sort(),
  )
  await button(page, 'Train wheels').click()
  await expect(button(page, 'Replace Train wheels')).toBeInViewport()
  const level = (name: string) => page.getByRole('slider', { name: name + ' volume' })
  await expect(level('Train wheels')).toHaveValue('18')
  await button(page, 'Replace Train wheels').click()
  await button(page, 'Coffee cups').click()
  await expect(level('Coffee cups')).toHaveValue('8')
  await button(page, 'Replace Coffee cups').click()
  await button(page, 'Rain on glass').click()
  await expect(level('Rain on glass')).toHaveValue('8')
  await level('Rain on glass').press('Home')
  await button(page, 'Unmute Rain on glass').click()
  await expect(level('Rain on glass')).toHaveValue('20')
  await button(page, 'Reset').click()
  await expect(level('Rain on glass')).toHaveCount(0)
  await expect(level('Turning pages')).toHaveValue('14')
  await closePanel(page)
  await audible(page)
})

test('the selected room stays visible through rotation and keeps the same live mix', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await open(page)
  await button(page, 'Sleeper Train').click()
  await expect(stage(page)).toHaveAttribute('data-scene', 'train')
  await audible(page)
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [768, 1024],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
    await expect(button(page, 'Sleeper Train')).toBeInViewport({ ratio: 0.95 })
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sleeper Train')
    const image = await frame(page)
    await expect.poll(async () => (await frame(page)).hash).not.toEqual(image.hash)
    await audible(page)
    await page.mouse.move(width * 0.43, height * 0.39)
  }
  await button(page, 'Sound mixer').click()
  await expect(button(page, 'Replace Carriage hum')).toBeVisible()
  await expect(button(page, 'Replace Train wheels')).toBeVisible()
})

test('Solo isolates the selected sound at the output without rewriting the mix', async ({ page }) => {
  const hash = '#hearth/glass/65-100/white45.brown50.rain31m'
  await page.goto(url + hash, { waitUntil: 'domcontentloaded' })
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  await button(page, 'Sound mixer').click()
  const solo = button(page, 'Solo Brown noise')
  const brightness = () =>
    page.evaluate(() => {
      const meter = window.meter!
      const data = new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(data)
      let power = 0
      let difference = 0
      for (let i = 1; i < data.length; i++) {
        power += data[i] ** 2
        difference += (data[i] - data[i - 1]) ** 2
      }
      // Silence should fail both the dark and bright signal checks.
      return power > 0.0005 ? Math.sqrt(difference / power) : NaN
    })
  await expect(button(page, 'Solo Rainfall')).toBeDisabled()
  await solo.click()
  await expect(solo).toHaveAttribute('aria-pressed', 'true')
  await audible(page)
  await expect.poll(brightness).toBeLessThan(0.08)
  await button(page, 'Solo White noise').click()
  await expect(solo).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(brightness).toBeGreaterThan(0.95)
  await solo.click()
  await expect.poll(brightness).toBeLessThan(0.08)
  await button(page, 'Full mix').click()
  await expect.poll(brightness).toBeGreaterThan(0.3)
  await solo.click()
  await expect.poll(brightness).toBeLessThan(0.08)
  await closePanel(page)
  await expect.poll(brightness).toBeGreaterThan(0.3)
  await button(page, 'Sound mixer').click()
  await expect(solo).toHaveAttribute('aria-pressed', 'false')
  await expect(button(page, 'Unmute Rainfall')).toBeVisible()
  expect(new URL(page.url()).hash).toBe(hash)
})

test('layer edits respect master mute and pause, and removal is reversible', async ({ page }) => {
  await open(page)
  await button(page, 'Play with sound').click()
  await audible(page)
  await page.keyboard.press('m')
  await expect.poll(() => rms(page)).toBeLessThan(0.0001)
  await button(page, 'Sound mixer').click()
  await button(page, 'Solo Night insects').click()
  await expect(button(page, 'Full mix')).toBeVisible()
  expect(await rms(page)).toBeLessThan(0.0001)
  await button(page, 'Remove Night insects').click()
  await expect(button(page, 'Full mix')).toHaveCount(0)
  await expect(button(page, 'Replace Night insects')).toHaveCount(0)
  await button(page, 'Undo').click()
  await expect(page.getByRole('slider', { name: 'Night insects volume' })).toHaveValue('10')
  await button(page, 'Add sound').click()
  await button(page, 'Pink noise').click()
  await page.getByRole('slider', { name: 'Pink noise volume' }).press('ArrowRight')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Turn sound on' })).toBeVisible()
  await expect.poll(() => rms(page)).toBeLessThan(0.0001)
  await closePanel(page)
  await page.keyboard.press('m')
  await audible(page)
  await button(page, 'Pause').click()
  await button(page, 'Sound mixer').click()
  await button(page, 'Solo Crackling fire').click()
  await expect(button(page, 'Full mix')).toBeVisible()
  await button(page, 'Replace Soft wind').click()
  await button(page, 'White noise').click()
  await expect.poll(() => page.evaluate(() => window.meter?.context.state)).toBe('suspended')
  await closePanel(page)
  await expect(button(page, 'Play with sound')).toBeVisible()
})

test.describe('touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } })
  test('first tap only reveals controls, including over the play button', async ({ page }) => {
    await open(page)
    await button(page, 'Play with sound').tap()
    await audible(page)
    const bounds = await button(page, 'Pause').boundingBox()
    if (!bounds) throw Error('Pause button not visible')
    await page.keyboard.press('h')
    await expect(page.locator('.controls')).toHaveAttribute('inert', '')
    await page.touchscreen.tap(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    await expect(button(page, 'Pause')).toBeVisible()
    await audible(page)
    await button(page, 'Sleep timer').tap()
    await button(page, '120 min').tap()
    await expect(button(page, 'Sleep timer')).toHaveAccessibleName(/Sleep timer, 120 min left/)
    const header = page.locator('header')
    expect(await header.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await button(page, 'Sleep timer').tap()
    await button(page, 'Turn off').tap()
    await button(page, 'Close panel').tap()
    await expect(page.locator('footer')).toBeVisible()
    await button(page, 'Pause').tap()
    await expect.poll(() => page.evaluate(() => window.meter?.context.state)).toBe('suspended')
  })
})

// Real clocks matter here. The visual fade is scheduled against wall time and
// the audio fade runs independently on a sample clock (even in a hidden tab).
if (process.env.EMBERFALL_STEADY) {
  test('a complete one-minute wind down ends in stillness and silence', async ({ page }) => {
    test.setTimeout(90000)
    await page.setViewportSize({ width: 992, height: 620 })
    await open(page)
    await button(page, 'Sleep timer').click()
    await page.getByLabel('Custom minutes').fill('1')
    await button(page, 'Start').click()
    const started = Date.now()
    await audible(page)
    const samples: { ms: number; light: number; amplitude: number }[] = []
    const hashes = new Set<number>()
    while (Date.now() - started < 57000) {
      await page.waitForTimeout(1800)
      const picture = await frame(page)
      const amplitude = await rms(page)
      hashes.add(picture.hash)
      samples.push({ ms: Date.now() - started, light: picture.energy, amplitude })
    }
    expect(samples.length).toBeGreaterThan(22)
    expect(hashes.size).toBe(samples.length)
    const early = samples.filter((s) => s.ms > 5000 && s.ms < 35000)
    const late = samples.filter((s) => s.ms > 52500)
    for (const key of ['amplitude', 'light'] as const) {
      const average = (set: typeof samples) => set.reduce((n, s) => n + s[key], 0) / set.length
      console.log(key, average(early), average(late))
      expect(average(early)).toBeGreaterThan(0)
      expect(average(late)).toBeLessThan(average(early) * 0.5)
    }
    await expect(page.locator('.player')).toHaveClass(/asleep/)
    await expect(stage(page)).toBeHidden()
    await expect.poll(() => rms(page)).toBe(0)
    await expect.poll(() => page.evaluate(() => window.meter?.context.state)).toBe('suspended')
    await page.mouse.move(103, 51)
    await expect(stage(page)).toBeHidden()
  })
}

test('the stage sends synchronized sound only for intentional taps', async ({ page }) => {
  const cues: string[] = []
  await page.exposeFunction('observeCue', (kind: string) => cues.push(kind))
  await page.addInitScript(() => {
    const send = MessagePort.prototype.postMessage
    MessagePort.prototype.postMessage = function (
      this: MessagePort,
      message: unknown,
      ...args: unknown[]
    ) {
      const m = message as { type?: string; event?: { kind?: string } }
      if (m?.type === 'cue')
        void (window as unknown as { observeCue: (kind?: string) => void }).observeCue(m.event?.kind)
      return Reflect.apply(send, this, [message, ...args])
    } as typeof send
  })
  await open(page)
  await button(page, 'Play with sound').click()
  await audible(page)
  test.skip(
    await page.evaluate(() => window.sourceType !== 'AudioWorkletNode'),
    'Message ports require an audio worklet',
  )
  await page.mouse.click(500, 322)
  await expect.poll(() => cues).toEqual(['stoke'])
  await page.keyboard.press('h')
  await expect(page.locator('.controls')).toHaveAttribute('inert', '')
  await page.mouse.click(500, 322)
  await expect(button(page, 'Pause')).toBeVisible()
  await button(page, 'Sound mixer').click()
  await page.mouse.click(500, 322)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, 'Tokyo Rain').click()
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await page.mouse.click(455, 313)
  await expect.poll(() => cues).toEqual(['stoke', 'train'])
  for (const [width, height] of [
    [1000, 640],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    for (const [id, label, kind, top] of [
      ['library', 'Midnight Library', 'page', width > height ? 0.59 : 0.49],
      ['cafe', 'Corner Café', 'cup', width > height ? 0.5 : 0.45],
      ['train', 'Sleeper Train', 'bridge', width > height ? 0.4 : 0.34],
    ] as const) {
      await button(page, label).click()
      await expect(stage(page)).toHaveAttribute('data-scene', id)
      await screen(page).evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)))
      const previous = cues.length
      await page.mouse.click(width * 0.5, height * top)
      await page.mouse.click(width * 0.5, height * top)
      await expect.poll(() => cues.slice(previous)).toEqual([kind])
    }
  }
})

test('scene rotation waits for a panel to close and sleep takes precedence', async ({ page }) => {
  await open(page)
  await button(page, 'Play with sound').click()
  await audible(page)
  await button(page, 'Visual style').click()
  await page.getByLabel('Change scene').selectOption('5')
  await page.evaluate(() => (window.offset += 302000))
  await page.waitForTimeout(550)
  await expect(stage(page)).toHaveAttribute('data-scene', 'alpine')
  await closePanel(page)
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await button(page, 'Sleep timer').click()
  await button(page, '15 min').click()
  await page.evaluate(() => (window.offset += 910000))
  await expect(page.locator('.player')).toHaveClass(/asleep/)
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
})

if (process.env.EMBERFALL_SOAK) {
  test('unattended playback keeps drawing fresh frames and rotates after five minutes', async ({
    page,
  }) => {
    test.setTimeout(344000)
    await page.setViewportSize({ width: 1440, height: 900 })
    await open(page)
    await button(page, 'Play with sound').click()
    await audible(page)
    await button(page, 'Visual style').click()
    await page.getByLabel('Change scene').selectOption('5')
    const start = Date.now()
    await closePanel(page)
    await expect(page.locator('.controls')).toHaveAttribute('inert', '', { timeout: 9500 })
    const samples = new Set<number>()
    let minimum = Infinity
    let maximum = 0
    while (Date.now() - start < 313000) {
      const current = await frame(page)
      expect(samples.has(current.hash)).toBe(false)
      expect(current.energy).toBeGreaterThan(120000)
      samples.add(current.hash)
      const amplitude = await rms(page)
      minimum = Math.min(minimum, amplitude)
      maximum = Math.max(maximum, amplitude)
      expect(amplitude).toBeGreaterThan(0.0004)
      expect(amplitude).toBeLessThan(0.55)
      const elapsedSeconds = (Date.now() - start) / 1000
      if (elapsedSeconds < 299) await expect(stage(page)).toHaveAttribute('data-scene', 'alpine')
      if (elapsedSeconds > 303) await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
      if (samples.size % 10 === 0) {
        const stats = await page.evaluate(() => ({
          elements: document.querySelectorAll('*').length,
          canvases: document.querySelectorAll('canvas').length,
          state: window.meter?.context.state,
          resolution: [
            document.querySelector('canvas')?.width,
            document.querySelector('canvas')?.height,
          ],
          clock: window.meter?.context.currentTime,
        }))
        console.log(Math.round(elapsedSeconds), stats)
        expect(stats.canvases).toBe(2)
        expect(stats.elements).toBeLessThan(260)
        expect(stats.state).toBe('running')
      }
      await page.waitForTimeout(3860)
    }
    await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
    await expect(page.locator('.controls')).toHaveAttribute('inert', '')
    console.log({ unique: samples.size, minimum, maximum })
    expect(samples.size).toBeGreaterThan(65)
  })
}

test('About opens directly, credits Hal Shin and Overseed AI and keeps the photo local', async ({
  page,
}) => {
  const file = url.startsWith('file:')
  await page.goto(file ? url + '#about' : '/about', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'About Emberfall' })).toBeVisible()
  await expect(page).toHaveTitle('About Emberfall · Hal Shin & Overseed AI')
  await expect(page.locator('.about-story p').first()).toHaveText(
    'A collection of living paintings that never play the same way twice.',
  )
  await expect(page.locator('.about-story')).toContainText('generative digital art')
  await expect(page.locator('.about-story')).toContainText(/neural network.*32,768.*on your device/i)
  await expect(page.locator('.about-story')).toContainText(/Tokyo Rain.*patter/)
  await expect(page.locator('.controls')).toHaveAttribute('inert', '')
  const portrait = page.locator('.creator img')
  await portrait.evaluate((el: HTMLImageElement) => el.decode())
  expect(await portrait.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(100)
  await expect(portrait).toHaveAttribute('src', file ? /^blob:/ : /^\/art\/hal-shin\.jpg/)
  for (const [name, href] of [
    ['Hal Shin', 'https://halshin.com/'],
    ['Overseed AI', 'https://overseed.ai/'],
    ['YouTube', 'https://www.youtube.com/@halshin'],
    ['Discord', 'https://discord.gg/PgGCvmBde6'],
    ['GitHub', 'https://github.com/hal-shin'],
    ['@_halshin on X', 'https://x.com/_halshin'],
    ['LinkedIn', 'https://www.linkedin.com/in/halshin/'],
    ['Email', 'mailto:hal@overseed.ai'],
  ]) {
    const link = page.getByRole('link', { name, exact: true })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', href)
    if (href.startsWith('https:')) {
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', /noreferrer/)
    }
  }
  await button(page, 'Back to player').click()
  await expect(page).toHaveTitle('Emberfall · Live ambient sounds and scenes')
  await expect(page).toHaveURL(url)
  await expect(button(page, 'Play with sound')).toBeVisible()
})

test('About and browser history keep a playing, edited mix intact', async ({ page }) => {
  await open(page)
  const target = new URL(page.url())
  target.hash = 'hearth/oil/43-73/fire63m.white15.rain12'
  await page.goto(target.href)
  await expect(stage(page)).toHaveAttribute('data-scene', 'hearth')
  await button(page, 'Sound mixer').click()
  await page.getByRole('slider', { name: 'White noise volume' }).press('ArrowRight')
  await closePanel(page)
  await audible(page)
  target.hash = 'hearth/oil/43-73/fire63m.white16.rain12'
  await expect(page).toHaveURL(target.href)
  const about = page.getByRole('heading', { name: 'About Emberfall' })
  const clock = await page.evaluate(() => window.meter!.context.currentTime)
  await aboutLink(page).click()
  await expect(about).toBeVisible()
  await expect(page).toHaveURL(url.startsWith('file:') ? url + '#about' : '/about')
  await page.keyboard.press('ArrowRight')
  await expect(stage(page)).toHaveAttribute('data-scene', 'hearth')
  await audible(page)
  await page.goBack()
  await expect(page).toHaveURL(target.href)
  await expect(about).toHaveCount(0)
  await expect(button(page, 'Pause')).toBeVisible()
  await page.goForward()
  await expect(about).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(target.href)
  await expect(aboutLink(page)).toBeFocused()
  await aboutLink(page).click()
  await page.getByRole('button', { name: /Player guide/ }).click()
  await expect(page).toHaveURL(target.href)
  await expect(page.getByRole('dialog', { name: 'Player guide' })).toBeVisible()
  await closePanel(page)
  await button(page, 'Sound mixer').click()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('16')
  await expect(button(page, 'Unmute Crackling fire')).toBeVisible()
  await expect(stage(page)).toHaveAttribute('data-style', 'oil')
  await audible(page)
  expect(await page.evaluate(() => window.meter!.context.currentTime)).toBeGreaterThan(clock)
})

test('About keeps every contact reachable across phone rotation and TV sizes', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await open(page)
  await expect(aboutLink(page)).toHaveAttribute('href', url.startsWith('file:') ? '#about' : '/about')
  await aboutLink(page).click()
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [667, 375],
    [844, 390],
    [768, 1024],
    [1366, 768],
    [3840, 2160],
  ]) {
    await page.setViewportSize({ width, height })
    const failures = await page.locator('.about-page').evaluate((root) => {
      const issues: string[] = []
      if (root.scrollWidth > root.clientWidth + 1) issues.push('horizontal scrolling')
      for (const el of root.querySelectorAll('a,button,h1,h2,p')) {
        const r = el.getBoundingClientRect()
        if (r.left < -1 || r.right > window.innerWidth + 1 || r.width < 1)
          issues.push(el.textContent || 'empty')
      }
      return issues
    })
    expect(failures, width + '×' + height).toEqual([])
    await expect(page.getByRole('link', { name: 'Email' })).toBeInViewport()
    await expect(page.getByRole('button', { name: /Player guide/ })).toBeInViewport()
  }
})

test('the hosted player offers a portable file that works without the server', async ({
  page,
}, testInfo) => {
  await open(page)
  await aboutLink(page).click()
  const link = page.getByRole('link', { name: 'Download for offline use' })
  if (url.startsWith('file:')) {
    await expect(link).toHaveCount(0)
    return
  }
  await expect(link).toHaveAttribute('download', 'Emberfall.html')
  const download = page.waitForEvent('download', { timeout: 20000 })
  await link.click()
  const file = await download
  expect(file.suggestedFilename()).toBe('Emberfall.html')
  const path = testInfo.outputPath('offline.html')
  await file.saveAs(path)
  await page.context().setOffline(true)
  const { pathToFileURL } = await import('node:url')
  await page.goto(pathToFileURL(path).href, { waitUntil: 'domcontentloaded' })
  await expect(stage(page)).toHaveAttribute('aria-busy', 'false')
  await button(page, 'Play with sound').click()
  await audible(page)
  await button(page, 'Tokyo Rain').click()
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
})

test('keep sounds across scenes preserves the previous local mixes', async ({ page }) => {
  await open(page)
  const carry = page.getByRole('switch', { name: 'Keep sounds across scenes' })
  await button(page, 'Sound mixer').click()
  await button(page, 'Replace Crackling fire').click()
  await button(page, 'White noise').click()
  await carry.click()
  await closePanel(page)
  await button(page, 'Tokyo Rain').click()
  await button(page, 'Sound mixer').click()
  await expect(carry).toBeChecked()
  await expect(button(page, 'Replace White noise')).toBeVisible()
  await page.getByRole('slider', { name: 'White noise volume' }).press('ArrowLeft')
  await closePanel(page)
  await button(page, 'Visual style').click()
  await page.getByRole('slider', { name: 'Rainfall' }).press('ArrowLeft')
  await closePanel(page)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('data-scene', 'tokyo')
  await button(page, 'Sound mixer').click()
  await expect(carry).toBeChecked()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('6')
  await carry.click()
  await expect(button(page, 'Replace City traffic')).toBeVisible()
  await expect(button(page, 'Replace White noise')).toHaveCount(0)
  await closePanel(page)
  await button(page, 'Lakeside Fire').click()
  await button(page, 'Sound mixer').click()
  await expect(carry).not.toBeChecked()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('7')
})

test('sound startup can be retried while the world keeps moving', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.addInitScript(() => {
    const Ctx = window.AudioContext
    let blocked = true
    window.AudioContext = new Proxy(Ctx, {
      construct(target, args) {
        if (blocked) {
          blocked = false
          throw Error('Output temporarily unavailable')
        }
        return Reflect.construct(target, args)
      },
    })
  })
  await open(page)
  await page.locator('.start-hint').click()
  await expect(page.getByRole('status')).toContainText('Sound unavailable')
  const prior = await frame(page)
  await expect.poll(async () => (await frame(page)).hash).not.toBe(prior.hash)
  await button(page, 'Play with sound').click()
  await audible(page)
})

test('opening a mix link starts silently, keeps library settings and permits an independent save', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Add to favorites').click()
  await button(page, 'Sound mixer').click()
  await page.getByRole('switch', { name: 'Keep sounds across scenes' }).click()
  await closePanel(page)
  const path = new URL(page.url())
  path.hash = 'hearth/oil/43-73/fire63m.white36.rain12'
  await page.goto(path.href)
  await page.reload()
  await expect(stage(page)).toHaveAttribute('data-scene', 'hearth')
  await expect(stage(page)).toHaveAttribute('data-style', 'oil')
  await expect(button(page, 'Play with sound')).toBeVisible()
  expect(await page.evaluate(() => window.meter)).toBeUndefined()
  await button(page, 'Visual style').click()
  await expect(page.getByRole('slider', { name: 'Brightness' })).toHaveValue('73')
  await expect(page.getByRole('slider', { name: 'Flame height' })).toHaveValue('43')
  await closePanel(page)
  await button(page, 'Sound mixer').click()
  await expect(button(page, 'Unmute Crackling fire')).toBeVisible()
  await expect(page.getByRole('slider', { name: 'Master volume' })).toHaveValue('56')
  await page.getByRole('slider', { name: 'White noise volume' }).press('ArrowRight')
  await audible(page)
  await expect(page).toHaveURL(/#hearth\/oil\/43-73\/fire63m.white37.rain12$/)
  await button(page, 'Save mix').click()
  await page.getByLabel('Mix name').fill('On the sofa')
  await button(page, 'Save mix').click()
  await closePanel(page)
  await button(page, 'Tokyo Rain').click()
  await expect.poll(() => new URL(page.url()).hash).toBe('')
  await button(page, 'Sound mixer').click()
  await expect(page.getByRole('switch', { name: 'Keep sounds across scenes' })).toBeChecked()
  await expect(button(page, 'Replace Night insects')).toBeVisible()
  await closePanel(page)
  await button(page, 'Library').click()
  await expect(button(page, 'Remove Lakeside Fire from favorites')).toBeVisible()
  await page.getByRole('button', { name: /^On the sofa/ }).click()
  await expect(stage(page)).toHaveAttribute('data-scene', 'hearth')
  await button(page, 'Sound mixer').click()
  await expect(page.getByRole('slider', { name: 'White noise volume' })).toHaveValue('37')
  await page.getByRole('switch', { name: 'Keep sounds across scenes' }).click()
  await expect(button(page, 'Replace Brown noise')).toBeVisible()
  await expect(button(page, 'Replace White noise')).toHaveCount(0)
})

test('a hosted mix can be copied to another screen without leaking the local path', async ({ page }) => {
  await open(page)
  await button(page, 'Tokyo Rain').click()
  await button(page, 'Library').click()
  const share = button(page, 'Share current mix')
  if (url.startsWith('file:')) {
    await expect(share).toHaveCount(0)
    return
  }
  await share.click()
  const field = page.getByRole('textbox', { name: 'Mix link' })
  const target = new URL(page.url())
  target.hash = 'tokyo/natural/65-100/rain40.city16.thunder9'
  await expect(field).toHaveValue(target.href)
  if (!['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(target.hostname)) {
    await expect(page.getByRole('img', { name: 'QR code for this mix' })).toBeVisible()
  }
  const copied: string[] = []
  await page.exposeFunction('captureCopy', (value: string) => copied.push(value))
  await page.evaluate(() => {
    const spy = (window as unknown as { captureCopy: (value: string) => Promise<void> }).captureCopy
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: spy } })
  })
  await button(page, 'Copy link').click()
  await expect.poll(() => copied).toEqual([target.href])
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
    document.execCommand = () => false
  })
  await button(page, 'Copy link').click()
  await expect(page.getByRole('status')).toContainText('Link selected')
  expect(
    await field.evaluate((el: HTMLInputElement) =>
      el.value.substring(el.selectionStart!, el.selectionEnd!),
    ),
  ).toBe(target.href)
  await button(page, 'Back to library').click()
  await expect(share).toBeVisible()
})

test('a visibility change pauses drawing but keeps the audio clock and sleep timer running', async ({
  page,
}) => {
  await open(page)
  await button(page, 'Sleep timer').click()
  await button(page, '15 min').click()
  await audible(page)
  // Headless browsers can keep every page visible. Deliver the same signal
  // the browser sends on a tab switch while keeping the real audio graph.
  const visibility = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, value })
      document.dispatchEvent(new Event('visibilitychange'))
    }, hidden)
  const clock = () => page.evaluate(() => window.meter!.context.currentTime)
  await visibility(true)
  const still = await frame(page)
  const before = await clock()
  await expect.poll(clock).toBeGreaterThan(before + 1.15)
  expect(await frame(page)).toEqual(still)
  await audible(page)
  await visibility(false)
  await expect.poll(async () => (await frame(page)).hash).not.toBe(still.hash)
  await audible(page)
  await visibility(true)
  await page.evaluate(() => {
    window.offset += 901000
  })
  await expect(page.locator('.player')).toHaveClass(/asleep/)
  await expect.poll(() => page.evaluate(() => window.meter?.context.state)).toBe('suspended')
  await visibility(false)
  await expect(stage(page)).toBeHidden()
  expect(await rms(page)).toBe(0)
})
