import { chromium } from '@playwright/test'
import { AxeBuilder } from '@axe-core/playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { sample } from './glyphs.mjs'

// Freeze the app only after axe has inspected the interactive page. This
// keeps weather, fading notifications and playback on the same frame for
// all three captures without changing the listener's motion preference.
async function reviewColors(page, incomplete) {
  const candidates = incomplete
    .filter((rule) => rule.id === 'color-contrast')
    .flatMap((rule) => rule.nodes.map((n) => n.target[0]))
  if (!candidates.length) return []
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 100))
  const targets = await page.evaluate((selectors) => {
    const scroll = document.querySelector('.panel-inner, .about-page')
    const nodes = selectors.filter((s) => !document.querySelector(s)?.closest('button:disabled'))
    const stops = [0]
    while (scroll && stops.at(-1) + scroll.clientHeight < scroll.scrollHeight) {
      if (scroll.clientHeight < 32) throw Error('Scrollable area too short')
      stops.push(stops.at(-1) + scroll.clientHeight - 24)
    }
    return { nodes, stops }
  }, candidates)
  const covered = new Map()
  async function measure(selectors) {
    const parts = await sample(page, selectors)
    for (const part of parts) {
      const existing = covered.get(part.selector)
      if (!existing || (part.count && (!existing.count || existing.min > part.min)))
        covered.set(part.selector, part)
    }
  }
  for (const stop of targets.stops) {
    await page.evaluate((y) => {
      document.querySelector('.panel-inner, .about-page')?.scrollTo({ top: y, behavior: 'instant' })
    }, stop)
    await measure(targets.nodes)
  }
  // Axe can flag labels beyond the visible stretch of the filmstrip. Scroll
  // just that strip, keeping the player (and its backdrop) in the same place.
  for (const selector of targets.nodes) {
    if (covered.get(selector)?.count) continue
    const moved = await page.evaluate((selector) => {
      const tile = document.querySelector(selector)?.closest('.tile')
      const reel = tile?.closest('.reel')
      if (!reel) return false
      const left = tile.offsetLeft - (reel.clientWidth - tile.offsetWidth) / 2
      reel.scrollTo({ left, behavior: 'instant' })
      return true
    }, selector)
    if (moved) await measure(targets.nodes.filter((s) => !covered.get(s)?.count))
  }
  for (const selector of targets.nodes) {
    if (!covered.has(selector)) throw Error('Could not inspect ' + selector)
  }
  return [...covered.values()]
}

const base = new URL(process.env.EMBERFALL_URL || 'http://127.0.0.1:4187/').origin
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice']
const dir = '.work/audit/' + new URL(base).host.replace(':', '-')
await mkdir(dir, { recursive: true })
const output = dir + '/accessibility.json'
const browser = await chromium.launch({
  channel: process.env.EMBERFALL_CHROMIUM ? 'chromium' : 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const results = {
  base,
  timestamp: new Date().toISOString(),
  browser: browser.version(),
  tags,
  scans: [],
  pageErrors: [],
}
const openPanel = (page, name) => page.locator(`button[data-panel="${name}"][aria-expanded]`).click()
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function createPreset(p) {
  await openPanel(p, 'library')
  await button(p, 'Save current').click()
  await p.locator('#mix-name').fill('Audit preset')
  await button(p, 'Save mix').click()
}

const variants = [
  ['Player preview', '/', null, '.tile[aria-current="true"]'],
  [
    'Scene browser',
    '/',
    async (p) => {
      await button(p, 'Browse scenes').press('Enter')
      await p.waitForFunction(
        () => document.querySelector('.scene-browser').getBoundingClientRect().top <= 1,
      )
    },
    '.scene-card img',
  ],
  [
    'Player playing',
    '/',
    (p) => button(p, 'Play with sound').press('Enter'),
    '.transport [aria-label="Pause"]',
  ],
  ['Motion paused', '/', (p) => button(p, 'Pause motion').press('Enter'), '.player[data-still="true"]'],
  ['Direct About', '/about', null, '.about-page'],
  ['In-player About', '/', (p) => p.locator('.brand').press('Enter'), '.about-page'],
  ['Sound mixer', '/', (p) => openPanel(p, 'mix'), '.panel-mix .layer'],
  [
    'Sound picker',
    '/',
    async (p) => {
      await openPanel(p, 'mix')
      await button(p, 'Add sound').click()
    },
    '.sound-option',
  ],
  [
    'Undo removal',
    '/',
    async (p) => {
      await openPanel(p, 'mix')
      await button(p, 'Remove Night insects').click()
    },
    '.undo-row',
  ],
  [
    'Mixer save form',
    '/',
    async (p) => {
      await openPanel(p, 'mix')
      await button(p, 'Save mix').click()
    },
    '#mix-name',
  ],
  ['Empty library', '/', (p) => openPanel(p, 'library'), '.panel-library .muted-copy'],
  [
    'Library save form',
    '/',
    async (p) => {
      await openPanel(p, 'library')
      await button(p, 'Save current').click()
    },
    '#mix-name',
  ],
  [
    'Populated library',
    '/',
    async (p) => {
      await button(p, 'Add to favorites').click()
      await createPreset(p)
    },
    '.saved-choice',
  ],
  [
    'Delete confirmation',
    '/',
    async (p) => {
      await createPreset(p)
      await button(p, 'Delete Audit preset').click()
    },
    '.remove-confirm',
  ],
  [
    'Library edit form',
    '/',
    async (p) => {
      await createPreset(p)
      await button(p, 'Edit Audit preset').click()
    },
    '#mix-name',
  ],
  [
    'Share',
    '/',
    async (p) => {
      await openPanel(p, 'library')
      await button(p, 'Share current mix').click()
    },
    '.share input',
  ],
  ['Inactive timer', '/', (p) => openPanel(p, 'timer'), '.timer-grid'],
  [
    'Active timer',
    '/',
    async (p) => {
      await openPanel(p, 'timer')
      await button(p, '15 min').click()
      await openPanel(p, 'timer')
    },
    '.active-timer',
  ],
  ['Style', '/', (p) => openPanel(p, 'style'), '.style-choice'],
  [
    'Pixel style',
    '/',
    async (p) => {
      await openPanel(p, 'style')
      await p.locator('.style-choice').filter({ hasText: /pixel/i }).click()
    },
    '.pixel-size',
  ],
  ['Help', '/', (p) => p.keyboard.press('?'), '.panel-help .keys'],
  [
    'Shortcuts off',
    '/',
    async (p) => {
      await p.keyboard.press('?')
      await p.getByRole('switch', { name: 'Single-key shortcuts' }).press('Space')
    },
    '.panel-help [aria-checked="false"]',
  ],
]
const profiles = [
  { name: 'Desktop', width: 1280, height: 800, reducedMotion: 'no-preference', variants },
  { name: '320px', width: 320, height: 568, reducedMotion: 'no-preference', variants },
  {
    name: 'Reduced motion',
    width: 1280,
    height: 800,
    reducedMotion: 'reduce',
    variants: variants.filter(([name]) =>
      ['Player preview', 'Scene browser', 'Direct About', 'Style', 'Help'].includes(name),
    ),
  },
]
const selectReport = ({ id, impact, tags, nodes }) => ({
  id,
  impact,
  tags,
  nodes: nodes.map(({ target, failureSummary, any, all, none }) => ({
    target,
    failureSummary,
    checks: [...any, ...all, ...none].map(({ id, data, message }) => ({ id, data, message })),
  })),
})
try {
  for (const { name: profile, width, height, reducedMotion, variants: selected } of profiles) {
    for (const [name, path, setup, ready] of selected) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion })
      const page = await context.newPage()
      await page.clock.install({ time: new Date() })
      page.setDefaultTimeout(8000)
      page.on('pageerror', (error) => results.pageErrors.push({ profile, name, message: error.message }))
      try {
        const response = await page.goto(base + path, { waitUntil: 'domcontentloaded' })
        if (response?.status() !== 200) throw Error('Unexpected HTTP status ' + response?.status())
        await page.locator('.stage[aria-busy="false"]').waitFor({ state: 'attached' })
        await setup?.(page)
        await page.locator(ready).first().waitFor({ state: 'visible' })
        await page.evaluate(() => document.fonts.ready)
        await page.evaluate(() =>
          Promise.allSettled(
            document
              .getAnimations()
              .filter((a) => a.effect?.getTiming().iterations !== Infinity)
              .map((a) => a.finished),
          ),
        )
        const scanner = new AxeBuilder({ page }).withTags(tags)
        // The player and its animated backdrop are entirely above this viewport.
        // Their glyphs are measured separately in the player states.
        if (name === 'Scene browser') scanner.include('.scene-browser')
        const audit = await scanner.analyze()
        const { url, testEngine, violations, incomplete, passes, inapplicable } = audit
        const contrast = await reviewColors(page, incomplete)
        results.scans.push({
          contrast,
          profile,
          name,
          url,
          status: response.status(),
          testEngine,
          passes: passes.length,
          inapplicable: inapplicable.length,
          violations: violations.map(selectReport),
          incomplete: incomplete.map(selectReport),
        })
        process.stdout.write(
          `${profile} / ${name}: ${violations.map((r) => r.id + '(' + r.nodes.length + ')').join(' ') || 'clean'}; manual review: ${incomplete.map((r) => r.id + '(' + r.nodes.length + ')').join(' ')}\n`,
        )
      } catch (error) {
        results.scans.push({ profile, name, error: String(error) })
        process.stderr.write(`${profile} / ${name}: ${error}\n`)
      } finally {
        await context.close()
        await writeFile(output, JSON.stringify(results, null, 2) + '\n')
      }
    }
  }
} finally {
  await browser.close()
}
const failures = results.scans.filter(
  (s) => s.error || s.violations.length || s.contrast.some((c) => c.failed || !c.count),
)
const manual = results.scans.flatMap((s) => s.incomplete ?? []).flatMap((i) => i.nodes)
console.log(
  results.scans.length,
  'scans,',
  failures.length,
  'failed,',
  results.pageErrors.length,
  'page errors,',
  manual.length,
  'inconclusive axe nodes,',
  results.scans.flatMap((s) => s.contrast ?? []).length,
  'text areas sampled',
)
if (failures.length || results.pageErrors.length) process.exitCode = 1
