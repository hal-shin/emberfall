import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const source = process.argv[2] ?? '.work/art'
let docs =
  '# Emberfall artwork\n\nThese original environment paintings were created with the built-in imagegen tool. They are the scenery behind the live renderer. No video, audio or animated image is bundled. Each painting is encoded at its native resolution as WebP.\n\nThe portraits use the landscape camp as their reference. The oil paintings use their matching base scene. The lights in Northern Lights, the jellyfish in Blue Drift and the stars in Stardust are drawn by the app.\n'
for (const file of readdirSync(source)
  .filter((f) => f.endsWith('.png'))
  .sort()) {
  const name = file.slice(0, -4)
  const target = 'public/art/' + name + '.webp'
  docs +=
    '\n## [' +
    name +
    '](../' +
    target +
    ')\n\n' +
    readFileSync(source + '/' + name + '.txt', 'utf8').trim() +
    '\n'
  execFileSync('cwebp', [
    '-mt',
    '-sharp_yuv',
    '-quiet',
    '-q',
    '93',
    '-m',
    '5',
    source + '/' + file,
    '-o',
    target,
  ])
}
writeFileSync('docs/artwork.md', docs)
