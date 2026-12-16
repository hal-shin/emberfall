// Axe cannot resolve text over a moving canvas. Freeze the actual renderer,
// isolate glyphs by comparing black and white fills, then read the backdrop
// under those glyphs with transparent fill. Keep the real CSS text shadows.
export async function sample(page, selectors) {
  const parts = await page.evaluate(
    (selectors) =>
      selectors.flatMap((selector) => {
        const el = document.querySelector(selector)
        if (!el || !el.checkVisibility()) return []
        const { left, top, right, bottom, width, height } = el.getBoundingClientRect()
        if (width < 2 || height < 2) return []
        const style = getComputedStyle(el)
        const color = style.color.match(/[\d.]+/g).map(Number)
        const size = parseFloat(style.fontSize)
        const large = size >= 24 || (size >= 18.6667 && Number(style.fontWeight) >= 700)
        return [{ selector, left, top, right, bottom, color, required: large ? 3 : 4.5 }]
      }),
    selectors,
  )

  const frames = []
  for (const fill of ['black', 'white', 'transparent']) {
    await page.evaluate(
      ({ parts, fill }) => {
        for (const { selector } of parts)
          document.querySelector(selector).style.webkitTextFillColor = fill
      },
      { parts, fill },
    )
    frames.push((await page.screenshot()).toString('base64'))
  }

  return page.evaluate(
    async ({ parts, frames }) => {
      for (const { selector } of parts)
        document.querySelector(selector).style.removeProperty('-webkit-text-fill-color')
      async function pixels(encoded) {
        const img = new Image()
        img.src = 'data:image/png;base64,' + encoded
        await img.decode()
        const c = document.createElement('canvas')
        c.width = img.width
        c.height = img.height
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 0, 0)
        return ctx.getImageData(0, 0, c.width, c.height)
      }
      const [black, white, bg] = await Promise.all(frames.map(pixels))
      function luminance(rgb) {
        return rgb.reduce((sum, v, i) => {
          const f = v / 255
          return (
            sum + [0.2126, 0.7152, 0.0722][i] * (f <= 0.04045 ? f / 12.92 : ((f + 0.055) / 1.055) ** 2.4)
          )
        }, 0)
      }
      return parts.map(({ selector, left, top, right, bottom, color, required }) => {
        const alpha = color[3] ?? 1
        let count = 0,
          lowest = Infinity,
          failed = 0
        for (let y = Math.max(0, Math.floor(top)); y < Math.min(bg.height, bottom); y++) {
          for (let x = Math.max(0, Math.floor(left)); x < Math.min(bg.width, right); x++) {
            const i = (y * bg.width + x) * 4
            // Ignore edges of antialiased glyphs and hidden/occluded text.
            if (white.data[i] - black.data[i] < 128) continue
            const back = bg.data.slice(i, i + 3)
            const ink = color.slice(0, 3).map((v, j) => alpha * v + (1 - alpha) * back[j])
            const a = luminance(back),
              b = luminance(ink)
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
            count++
            if (ratio < required) failed++
            lowest = Math.min(lowest, ratio)
          }
        }
        return { selector, required, count, failed, min: count ? Number(lowest.toFixed(3)) : null }
      })
    },
    { parts, frames },
  )
}
