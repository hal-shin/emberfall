import { expect, test } from '@playwright/test'
import robotsParser from 'robots-parser'
import { scenes, sounds, styles } from '../src/catalog.ts'
import { markdownPath, pageIds, pagePath, pageDetails, story } from '../src/pages.ts'
import { parseMixHash } from '../src/links.ts'

test.skip(process.env.EMBERFALL_URL?.startsWith('file:') === true, 'Hosted site only')

test('search and agent resources agree with the player and use real HTTP status codes', async ({
  request,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'HTTP responses are shared across engines')
  const get = async (path: string) => {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    return response
  }
  const catalog = await (await get('/catalog.json')).json()
  const origin = new URL(catalog.url).origin
  expect(catalog.sounds).toEqual(sounds)
  expect(catalog.styles).toEqual(styles)
  expect(catalog.scenes).toHaveLength(scenes.length)
  const robots = await (await get('/robots.txt')).text()
  expect(robots).toContain('Sitemap: ' + origin + '/sitemap.xml')
  expect(robots).not.toContain('<html')
  // A host can add rules for named training crawlers. Check the effective
  // permissions for search and retrieval rather than unrelated bot groups.
  const policy = robotsParser(origin + '/robots.txt', robots)
  expect(policy.isDisallowed(origin + '/Emberfall.html', '*')).toBe(true)
  const resources = [
    ...pageIds.flatMap((id) => [pagePath(id), markdownPath(id)]),
    '/llms.txt',
    '/catalog.json',
    '/.well-known/ard.json',
    '/sitemap.xml',
  ]
  for (const agent of [
    '*',
    'Googlebot',
    'bingbot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'Claude-SearchBot',
    'Claude-User',
  ]) {
    for (const path of resources) {
      expect(policy.isAllowed(origin + path, agent), agent + ' ' + path).toBe(true)
    }
  }
  const map = await (await get('/sitemap.xml')).text()
  const list = Array.from(map.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1])
  expect(list).toEqual(pageIds.map((id) => origin + pagePath(id)))
  const guide = await (await get('/llms.txt')).text()
  expect(guide.startsWith('# Emberfall')).toBe(true)
  const manifest = await (await get('/.well-known/ard.json')).json()
  expect(manifest.entries[0].url).toBe(origin + '/catalog.json')
  const titles = new Set<string>(),
    descriptions = new Set<string>()
  for (const id of pageIds) {
    const path = pagePath(id)
    const page = pageDetails(id, origin)
    const html = await (await get(path)).text()
    const md = await (await get(markdownPath(id))).text()
    expect(guide).toContain(origin + markdownPath(id))
    expect(md).toContain(page.scene?.name ?? 'Emberfall')
    if (id === 'about') expect(md).toContain(story.join('\n\n'))
    expect(html).toContain('rel="canonical" href="' + origin + path + '"')
    expect(html).toContain('name="description" content="' + page.description + '"')
    expect(html).toContain('rel="alternate" type="text/markdown" href="' + markdownPath(id) + '"')
    expect(html).toContain('property="og:image"')
    expect(html).toContain('data-page="' + id + '"')
    const json = JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/)![1])
    const [app, current] = json['@graph']
    expect(app.creator.name).toBe('Hal Shin')
    expect(app.publisher.name).toBe('Overseed AI')
    expect(current.url).toBe(page.url)
    expect(current.name).toBe(page.title)
    expect(current.description).toBe(page.description)
    const image = new URL(current.primaryImageOfPage.url)
    expect(image.origin).toBe(origin)
    expect((await get(image.pathname)).headers()['content-type']).toContain('image/jpeg')
    descriptions.add(page.description)
    titles.add(page.title)
  }
  expect(descriptions.size).toBe(pageIds.length)
  expect(titles.size).toBe(pageIds.length)
  for (const { id, url, defaultMixURL, layers } of catalog.scenes) {
    expect(url).toBe(origin + pagePath(id))
    const mix = parseMixHash(new URL(defaultMixURL).hash)
    expect(mix?.scene).toBe(id)
    expect(mix?.recipe.layers).toEqual(layers)
  }
  expect((await request.get('/scenes/missing-scene')).status()).toBe(404)
  expect((await request.get('/missing.webp')).status()).toBe(404)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 740 } })
  test('scenes and creator links are readable without rendering a canvas', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Emberfall' })).toBeVisible()
    for (const s of scenes)
      await expect(page.getByRole('link', { name: s.name, exact: true })).toHaveAttribute(
        'href',
        pagePath(s.id),
      )
    await page.getByRole('link', { name: 'Corner Café' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Corner Café' })).toBeVisible()
    await expect(page.getByRole('main')).toContainText('Rain on glass')
    await expect(page.getByRole('main')).toContainText('JavaScript')
    await page.getByRole('link', { name: 'All of Emberfall' }).click()
    await page.getByRole('link', { name: 'About Emberfall' }).click()
    await expect(page.locator('.about-story p')).toHaveText(story)
    await expect(page.getByRole('link', { name: 'Hal Shin', exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Back to player' }).click()
    await expect(page.getByRole('main')).toContainText('13 scenes')
  })
})

test('a direct scene opens silently, updates metadata on selection and survives an About visit', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/scenes/midnight-library')
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', 'library')
  await expect(page.getByRole('button', { name: 'Play with sound' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Midnight Library', exact: true })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await page.getByRole('link', { name: 'Tokyo Rain', exact: true }).click()
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', 'tokyo')
  await expect(page).toHaveURL(/\/scenes\/tokyo-rain$/)
  await expect(page).toHaveTitle(/^Tokyo Rain/)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/scenes\/tokyo-rain$/)
  await page.getByRole('link', { name: 'Emberfall About' }).click()
  await expect(page).toHaveTitle(/^About Emberfall/)
  await page.goBack()
  await expect(page).toHaveTitle(/^Tokyo Rain/)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /tokyo-share.jpg/)
  await page.reload()
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', 'tokyo')
  expect(errors).toEqual([])
})

test('a cold phone load fetches one backdrop and only nearby tiles, with no audio until requested', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'Transfer budget for a cold Chrome session')
  await page.setViewportSize({ width: 390, height: 844 })
  const requests: string[] = []
  page.on('request', (r) => requests.push(new URL(r.url()).pathname))
  await page.goto('/')
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', 'alpine')
  await expect(page.locator('.tile-picture img').nth(2)).toBeVisible()
  expect(requests.filter((url) => url.endsWith('.avif') || url.startsWith('/art/'))).toEqual([
    '/optimized/alpine-tall.avif',
  ])
  expect(
    requests.filter((url) => url.includes('-tile.') || url.startsWith('/thumbs/')).length,
  ).toBeLessThanOrEqual(5)
  expect(requests).not.toContain('/audio/engine.js')
  expect(requests).not.toContain('/Emberfall.html')
  expect(requests).toContain('/optimized/alpine-portrait.webp')
  expect(requests).not.toContain('/optimized/alpine-poster.webp')
  await page.getByRole('link', { name: 'Stardust', exact: true }).focus()
  await expect(page.locator('[data-scene=galaxy] img')).toBeVisible()
})

test('a direct link loads the visible strip before the player script, without a jump', async ({
  page,
}) => {
  const script = '**/assets/*.js'
  await page.route(script, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
  const requested = new Set<string>()
  page.on('request', (req) => {
    const tile = new URL(req.url()).pathname.match(/^\/optimized\/(.+)-tile\.webp$/)
    if (tile) requested.add(tile[1])
  })
  const current = page.getByRole('link', { name: 'Stardust', exact: true })
  const position = () => current.evaluate((el) => el.getBoundingClientRect().x)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/scenes/stardust')
  await expect(current).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.stage canvas')).toHaveCount(0)
  expect([...requested].sort()).toEqual(['galaxy', 'jellies', 'snow'])
  const start = await position()
  await page.unroute(script)
  await page.reload()
  await expect(page.locator('.stage')).toHaveAttribute('data-scene', 'galaxy')
  await expect(page.locator('.reel')).toHaveAttribute('data-ready', '')
  expect(Math.abs((await position()) - start)).toBeLessThan(2)
  expect(requested.has('alpine')).toBe(false)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route(script, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
  await page.goto('/scenes/corner-cafe')
  const visible = await page.locator('.tile img').evaluateAll((images) =>
    images
      .filter((el) => {
        const rect = el.getBoundingClientRect()
        return rect.left < innerWidth && rect.right > 0
      })
      .map((el) => (el as HTMLImageElement).currentSrc),
  )
  expect(visible.length).toBeGreaterThan(6)
  for (const src of visible) expect(src).toMatch(/^https?:/)
})
