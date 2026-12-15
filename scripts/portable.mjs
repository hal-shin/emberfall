// Package the same production bundle for file://. Cached object URLs let the
// renderer request only the paintings it needs and keep the DOM small.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'

const root = process.argv[2] ?? '.work/dist'
const output = join(root, 'Emberfall.html')
const mime = {
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
function encoded(file) {
  const type = mime[extname(file)]
  if (!type) throw Error('Unexpected asset type in ' + file)
  return [type, readFileSync(join(root, file)).toString('base64')]
}
function dataUri(file) {
  const [type, data] = encoded(file)
  return 'data:' + type + ';base64,' + data
}
function installAssets(assets) {
  const urls = new Map()
  window.emberfallAsset = (path) => {
    if (urls.has(path)) return urls.get(path)
    if (!Object.hasOwn(assets, path)) throw Error('Unbundled asset ' + path)
    const [type, base64] = assets[path]
    // File origins are opaque. A blob: URL may work for import() but fail
    // the AudioWorklet module fetch in Chrome and WebKit.
    if (type === 'text/javascript') return 'data:' + type + ';base64,' + base64
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const url = URL.createObjectURL(new Blob([bytes], { type }))
    urls.set(path, url)
    delete assets[path]
    return url
  }
}

const assets = { '/ember.svg': encoded('/ember.svg') }
for (const dir of ['art', 'thumbs', 'audio']) {
  for (const file of readdirSync(join(root, dir)).sort()) {
    if (file.startsWith('.')) continue
    const path = '/' + dir + '/' + file
    assets[path] = encoded(path)
  }
}
const html = readFileSync(join(root, 'index.html'), 'utf8')
const js = /<script type="module"[^>]* src="([^"]+)"><\/script>/
const css = /<link rel="stylesheet"[^>]* href="([^"]+)"[^>]*>/
if (!js.test(html) || !css.test(html)) throw Error('Expected one Vite module and stylesheet')
const notices = readFileSync(join(root, 'THIRD_PARTY_NOTICES.txt'), 'utf8')
const bundle = html
  .replace(
    '</body>',
    () =>
      '<template id="notices">' +
      notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  )
  .replace('/ember.svg', () => dataUri('/ember.svg'))
  .replace(css, (_, path) => {
    const stylesheet = readFileSync(join(root, path), 'utf8').replace(
      /url\(["']?(\/assets\/[^)"']+)["']?\)/g,
      (_, font) => 'url(' + dataUri(font) + ')',
    )
    return '<style>' + stylesheet + '</style>'
  })
  .replace(js, (_, path) => {
    const code = readFileSync(join(root, path), 'utf8').replace(/<\/script/gi, '<\\/script')
    return (
      '<script>(' +
      installAssets.toString() +
      ')(' +
      JSON.stringify(assets) +
      ')</script>\n<script type="module">' +
      code +
      '</script>'
    )
  })
if (/(?:src|href)="\//.test(bundle) || /url\(["']?\//.test(bundle))
  throw Error('External asset found in portable build')
writeFileSync(output, bundle)
console.log(
  'Packaged ' +
    output +
    ' (' +
    (Buffer.byteLength(bundle) / 1e6).toFixed(1) +
    ' MB, ' +
    Object.keys(assets).length +
    ' bundled assets)',
)
