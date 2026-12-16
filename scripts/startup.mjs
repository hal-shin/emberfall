// The static painting can finish loading before the scene moves. Measure
// first contentful paint and the first draw on the live canvas separately.
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const url = new URL(process.env.EMBERFALL_URL || 'http://127.0.0.1:4187/')
const runs = Number(process.env.AUDIT_RUNS || 1)
if (!Number.isInteger(runs) || runs < 1 || runs > 9) throw Error('Set AUDIT_RUNS to 1–9')
const dir = '.work/audit/' + url.host.replace(':', '-')
await mkdir(dir, { recursive: true })

const viewport = { width: 390, height: 844 }
const network = {
  offline: false,
  latency: 150,
  downloadThroughput: 1_600_000 / 8,
  uploadThroughput: 750_000 / 8,
  connectionType: 'cellular4g',
}
const browser = await chromium.launch({
  channel: process.env.EMBERFALL_CHROMIUM ? 'chromium' : 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const results = []
try {
  for (let run = 1; run <= runs; run++) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions', network)
    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype
      const draw = gl.drawArrays
      gl.drawArrays = function (...args) {
        if (this.canvas.closest?.('.stage')) {
          window.firstSceneDraw = performance.now()
          gl.drawArrays = draw
        }
        return Reflect.apply(draw, this, args)
      }
    })
    for (const cache of ['cold', 'warm']) {
      const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' })
      if (!response?.ok()) throw Error('Unexpected HTTP status ' + response?.status())
      const stage = page.locator('.stage[aria-busy="false"]')
      await stage.waitFor({ timeout: 30000 })
      if ((await stage.getAttribute('data-renderer')) !== 'webgl2')
        throw Error('Live draw measurement requires WebGL 2')
      await page.waitForFunction(
        () => window.firstSceneDraw && performance.getEntriesByName('first-contentful-paint').length,
      )
      const metrics = await page.evaluate(() => ({
        firstPaintMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime),
        firstDrawMs: Math.round(window.firstSceneDraw),
      }))
      results.push({ run, cache, ...metrics })
      console.log(run, cache, metrics)
    }
    await context.close()
  }
  const report = { url: url.href, chrome: browser.version(), viewport, network, results }
  await writeFile(dir + '/startup.json', JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser.close()
}
