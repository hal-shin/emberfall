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
    [1366, 768],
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
        assert.ok(Number.isInteger(p.cssWidth) && Number.isInteger(p.cssHeight))
        assert.ok(p.cssWidth >= w && p.cssWidth < w + (5 * pitch) / dpr)
        assert.ok(p.cssHeight >= h && p.cssHeight < h + (5 * pitch) / dpr)
        previous = pitch
      }
    }
  }
  const tokyo = pixelGrid(2000, 1255, 1, 'Fine')
  assert.deepEqual(tokyo, { width: 1000, height: 628, cssWidth: 2000, cssHeight: 1256 })
  assert.equal(pixelGrid(390, 844, 3, 'Fine').cssWidth, 392)
  assert.equal(pixelGrid(1366, 768, 1.25, 'Fine').cssWidth, 1368)
})

test('fractional phone and desktop scales keep whole rows and columns after layout rounding', () => {
  for (const [w, h, dpr] of [
    [393, 852, 2.75],
    [412, 915, 2.625],
    [1440, 900, 1.75],
    [1366, 768, 1.1],
    [1366, 768, 0.9],
  ]) {
    for (const size of pixelSizes) {
      const grid = pixelGrid(w, h, dpr, size)
      const pitch = Math.round((grid.cssWidth * dpr) / grid.width)
      const label = [w, h, dpr, size].join(', ')
      assert.equal(Math.round(Math.round(grid.cssWidth) * dpr), grid.width * pitch, label)
      assert.equal(Math.round(Math.round(grid.cssHeight) * dpr), grid.height * pitch, label)
      assert.ok(grid.cssWidth >= w && grid.cssWidth < w + (21 * pitch) / dpr, label)
      assert.ok(grid.cssHeight >= h && grid.cssHeight < h + (21 * pitch) / dpr, label)
    }
  }
})

test('pixel settings round-trip through saved and shared mixes, including legacy links', () => {
  const old = {
    scene: 'tokyo',
    style: 'pixel',
    recipe: {
      ...defaults('tokyo'),
      layers: [
        { id: 'rain', level: 0.62, muted: false },
        { id: 'city', level: 0.53, muted: false },
        { id: 'thunder', level: 0.21, muted: false },
      ],
    },
  }
  const oldHash = '#tokyo/pixel/65-100/rain62.city53.thunder21'
  assert.deepEqual(parseMixHash(oldHash), old)
  assert.equal(mixHash(old), oldHash)
  for (const pixelSize of pixelSizes) {
    const recipe = { ...old.recipe, pixelSize }
    const mix = { ...old, recipe }
    assert.deepEqual(parseMixHash(mixHash(mix)), mix)
    const preset = { ...mix, id: 'night', name: 'Night' }
    const current = { mixVersion: 2, presets: [preset], mixes: { tokyo: recipe } }
    const saved = parseSettings(JSON.stringify(current))
    assert.deepEqual(saved.presets, [preset])
    assert.deepEqual(saved.mixes.tokyo, recipe)
    const legacy = parseSettings(JSON.stringify({ presets: [preset], mixes: { tokyo: recipe } }))
    assert.deepEqual(legacy.presets, [preset])
    assert.deepEqual(legacy.mixes.tokyo, { ...defaults('tokyo'), pixelSize })
  }
  assert.equal(parseMixHash('#tokyo/oil/65-100-2/rain60'), null)
  assert.equal(parseMixHash('#tokyo/pixel/65-100-4/rain60'), null)
  const invalid = { ...old.recipe, pixelSize: 'busy' }
  const current = parseSettings(JSON.stringify({ mixVersion: 2, mixes: { tokyo: invalid } }))
  assert.deepEqual(current.mixes.tokyo, old.recipe)
})
