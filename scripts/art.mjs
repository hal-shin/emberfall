// Re-encode the source paintings without sending large PNGs to the player.
// Keep the generation prompts in docs/artwork.md alongside the originals.
import { mkdirSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const source = 'docs/originals'
const output = process.argv[2] ?? 'public/art'
mkdirSync(output, { recursive: true })
const paintings = readdirSync(source)
  .filter((file) => file.endsWith('.png'))
  .sort()
for (const file of paintings) {
  execFileSync('cwebp', [
    '-mt',
    '-sharp_yuv',
    '-quiet',
    '-q',
    file.endsWith('-pixel.png') ? '94' : /-(wood|wash|paper|glass|neon)\.png$/.test(file) ? '86' : '93',
    '-m',
    '5',
    join(source, file),
    '-o',
    join(output, file.replace(/\.png$/, '.webp')),
  ])
}
console.log('Encoded', paintings.length, 'paintings in', output)
