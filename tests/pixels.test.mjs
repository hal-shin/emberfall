import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pixelGrid, pixelSizes } from '../src/engine/pixels.ts'
import { mixHash, parseMixHash } from '../src/links.ts'
import { defaults, parseSettings } from '../src/state.ts'

test('pixel sizes are distinct integer multiples of display pixels and cover the viewport', () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1280, 720],
    [1440, 900],
    [2000, 1255],
    [3840, 2160],
  ]) {
    for (const dpr of [1, 1.25, 1.5, 2, 3]) {
      let previous = 0
      for (const size of pixelSizes) {
        const p = pixelGrid(w, h, dpr, size)
        const pitch = Math.round((p.cssWidth * dpr) / p.width)
        assert.ok(pitch > previous, [w, h, dpr, size].join(','))
        assert.ok(Math.abs(p.cssWidth * dpr - pitch * p.width) < 0.001)
        assert.ok(Math.abs(p.cssHeight * dpr - pitch * p.height) < 0.001)
        assert.ok(p.cssWidth >= w && p.cssWidth < w + pitch / dpr)
        assert.ok(p.cssHeight >= h && p.cssHeight < h + pitch / dpr)
        previous = pitch
      }
    }
  }
  const tokyo = pixelGrid(2000, 1255, 1, 'Fine')
  assert.ok(tokyo.width >= 900 && tokyo.height >= 560)
})

test('pixel settings round-trip through saved and shared mixes, including legacy links', () => {
  const old = { scene: 'tokyo', style: 'pixel', recipe: defaults('tokyo') }
  const oldHash = '#tokyo/pixel/65-100/rain62.city53.thunder21'
  assert.deepEqual(parseMixHash(oldHash), old)
  assert.equal(mixHash(old), oldHash)
  for (const pixelSize of pixelSizes) {
    const recipe = { ...old.recipe, pixelSize }
    const mix = { ...old, recipe }
    assert.deepEqual(parseMixHash(mixHash(mix)), mix)
    const preset = { ...mix, id: 'night', name: 'Night' }
    const saved = parseSettings(JSON.stringify({ presets: [preset], mixes: { tokyo: recipe } }))
    assert.deepEqual(saved.presets, [preset])
    assert.deepEqual(saved.mixes.tokyo, recipe)
  }
  assert.equal(parseMixHash('#tokyo/oil/65-100-2/rain60'), null)
  assert.equal(parseMixHash('#tokyo/pixel/65-100-4/rain60'), null)
  const invalid = { ...old.recipe, pixelSize: 'busy' }
  assert.deepEqual(parseSettings(JSON.stringify({ mixes: { tokyo: invalid } })).mixes.tokyo, old.recipe)
})
