import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sceneIds, styleIds } from '../src/catalog.ts'
import { mixHash, parseMixHash } from '../src/links.ts'
import { defaults } from '../src/state.ts'

test('every short scene link opens the correct mix and every detailed link round-trips', () => {
  for (const scene of sceneIds) {
    const recipe = defaults(scene)
    assert.deepEqual(parseMixHash('#' + scene), { scene, style: 'natural', recipe })
    for (const style of styleIds) {
      const mix = { scene, style, recipe }
      assert.deepEqual(parseMixHash('#' + scene + '/' + style), mix)
      assert.deepEqual(parseMixHash(mixHash(mix)), mix)
    }
  }
})

test('a link preserves silence, level order and mutes and contains no unrelated settings', () => {
  for (const layers of [
    [],
    [
      { id: 'white', level: 0, muted: false },
      { id: 'crickets', level: 1, muted: true },
      { id: 'drone', level: 0.05, muted: false },
      { id: 'birds', level: 0.98, muted: false },
      { id: 'wind', level: 0.4, muted: true },
      { id: 'rain', level: 0.67, muted: false },
    ],
  ]) {
    const mix = { scene: 'hearth', style: 'oil', recipe: { strength: 0, brightness: 0.15, layers } }
    const hash = mixHash({ ...mix, volume: 1, name: 'Private', timer: 6000 })
    assert.deepEqual(parseMixHash(hash), mix)
    assert.equal(hash, mixHash(mix))
    assert.ok(hash.length < 120)
  }
})

test('unknown values, duplicates and malformed mixes fall back to local settings as a whole', () => {
  for (const hash of [
    '#',
    '/tokyo',
    '#toString',
    '#tokyo/bad',
    '#hearth/oil/-1-100/fire87',
    '#alpine/pixel/101-100/rain0',
    '#alpine/oil/1-14/fire100',
    '#hearth/oil/90-90/fire100.fire87',
    '#hearth/oil/90-90/rain101',
    '#tokyo/oil/37-85/__proto__2',
    '#tokyo/oil/60-89/',
    '#alpine/pixel/60-89/white2.pink3.rain1.stream5.city9.chimes61.fire2',
    '#hearth/oil/0-15/fire100/extra',
    '#hearth/oil/0-15/' + 'fire100.'.repeat(60),
  ])
    assert.equal(parseMixHash(hash), null, hash)
})
