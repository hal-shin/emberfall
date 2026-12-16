// Encode from the source paintings once. WebGL sees the same pixels and
// framing at every viewport. Older browsers and the offline file use WebP.
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { backdrop, hasPortrait, sceneIds } from '../src/catalog.ts'

mkdirSync('public/optimized', { recursive: true })
for (const id of sceneIds) {
  for (const tall of hasPortrait(id) ? [false, true] : [false]) {
    const file = backdrop(id, 'natural', tall)
    if (!file) continue
    const name = file.split('/').pop().replace('.webp', '')
    execFileSync('avifenc', [
      '-j',
      '4',
      '-y',
      '444',
      '-q',
      '65',
      '-s',
      '5',
      'docs/originals/' + name + '.png',
      'public/optimized/' + name + '.avif',
    ])
    console.log('Encoded', name)
  }
}
