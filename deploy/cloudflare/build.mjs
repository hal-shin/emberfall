import { execFileSync } from 'node:child_process'
import { copyFileSync, createReadStream, mkdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import config from './wrangler.json' with { type: 'json' }

const root = fileURLToPath(new URL('../../', import.meta.url))
const assets = join(root, '.work/cloudflare/assets')
const origin = 'https://' + config.routes[0].pattern
// Docker's local exporter merges files into its destination. Always start
// fresh so a retired page or a previous JS bundle cannot go live again.
rmSync(join(root, '.work/cloudflare'), { recursive: true, force: true })
execFileSync(
  'docker',
  [
    'build',
    '--target',
    'site',
    '--build-arg',
    'EMBERFALL_ORIGIN=' + origin,
    '--output',
    'type=local,dest=' + assets,
    '.',
  ],
  { cwd: root, stdio: 'inherit' },
)
copyFileSync(new URL('_headers', import.meta.url), join(assets, '_headers'))

// Cloudflare accepts assets up to 25 MiB each. Only the offline download
// needs splitting. Its manifest ships with the Worker, outside the web root.
const file = join(assets, 'Emberfall.html')
const parts = []
let size = 0
mkdirSync(join(assets, '_offline'))
for await (const chunk of createReadStream(file, { highWaterMark: 20 * 1024 * 1024 })) {
  const path = '/_offline/' + parts.length + '.bin'
  writeFileSync(join(assets, path), chunk)
  parts.push(path)
  size += chunk.length
}
unlinkSync(file)
writeFileSync(join(root, '.work/cloudflare/download.json'), JSON.stringify({ size, parts }))
console.log('Ready for ' + origin + ' with ' + parts.length + ' offline download parts.')
