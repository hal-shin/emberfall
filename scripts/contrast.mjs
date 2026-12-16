import { sample } from './glyphs.mjs'
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { sceneIds, styleIds } from '../src/catalog.ts'

const base = new URL(process.env.EMBERFALL_URL || 'http://127.0.0.1:4187/')
const selectors = [
  '.brand > span:nth-child(2)',
  '.brand-about',
  '.tool[data-panel="library"] > span',
  '.tool[data-panel="timer"] > span',
  '.name-row h1',
  '.tracklist > span',
  '.tile[aria-current] .tile-name',
  '.scene-tool.sound > span',
  '.scene-tool.style > span',
  '.start-hint',
  '.browse-scenes',
]
const profiles = [
  [1280, 800],
  [320, 568],
]
const measurements = []
const browser = await chromium.launch({
  channel: process.env.EMBERFALL_CHROMIUM ? 'chromium' : 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})

const dir = '.work/audit/' + base.host.replace(':', '-')
await mkdir(dir, { recursive: true })
try {
  for (const [width, height] of profiles) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    await page.goto(base.href, { waitUntil: 'domcontentloaded' })
    await page.evaluate(() => document.fonts.ready)
    for (const scene of sceneIds) {
      for (const style of styleIds) {
        await page.evaluate(
          (hash) => {
            location.hash = hash
          },
          scene + '/' + style,
        )
        await page
          .locator('.stage[data-scene="' + scene + '"][data-style="' + style + '"][aria-busy="false"]')
          .waitFor({ state: 'attached', timeout: 12000 })
        await page.locator('.tile[aria-current][data-scene="' + scene + '"]').waitFor()
        const parts = await sample(page, selectors)
        const issues = parts.filter((p) => p.failed || !p.count)
        measurements.push({ width, height, scene, style, parts })
        if (issues.length || !parts.length) {
          console.error(width, scene, style, issues)
          process.exitCode = 1
        }
      }
      console.log(width, scene, styleIds.length, 'styles checked')
    }
    await page.close()
  }
} finally {
  await browser.close()
  await writeFile(dir + '/contrast.json', JSON.stringify(measurements, null, 2) + '\n')
  const parts = measurements.flatMap((m) => m.parts)
  console.log(
    measurements.length,
    'views,',
    parts.length,
    'text areas,',
    parts.filter((p) => p.failed).length,
    'below threshold,',
    parts.filter((p) => !p.count).length,
    'without a sample',
  )
}
