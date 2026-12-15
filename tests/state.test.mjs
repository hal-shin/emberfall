import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { backdrop, scenes, soundIds, styleIds, thumbnail } from '../src/catalog.ts'
import { LAYERS } from '../public/audio/engine.js'
import { defaults, levels, parseSettings, sleepProgress } from '../src/state.ts'
import { Motion } from '../src/engine/motion.ts'

test('every combination has a local preview and all the art and sound it needs', () => {
  assert.deepEqual(soundIds, LAYERS)
  for (const scene of scenes) {
    for (const style of styleIds) {
      const url = backdrop(scene.id, style)
      if (url) assert.ok(existsSync('public' + url), url)
      assert.ok(existsSync('public' + thumbnail(scene.id, style)))
      if (scene.id === 'alpine') assert.ok(existsSync('public' + backdrop(scene.id, style, true)))
    }
    assert.ok(
      defaults(scene.id).layers.every((s) => s.level > 0 && s.level <= 1 && LAYERS.includes(s.id)),
    )
  }
})

test('saved settings reject corrupt, stale and out-of-range data', () => {
  assert.equal(parseSettings('fail').scene, 'alpine')
  const saved = parseSettings(
    JSON.stringify({
      scene: 'typo',
      volume: 100,
      style: 'oil',
      favorites: ['tokyo', null, 'tokyo'],
      mixes: {
        alpine: {
          layers: [{ id: 'wind', level: 0.6 }, { id: 'wind', level: 1 }, { id: 'typo' }],
          brightness: -1,
        },
      },
    }),
  )
  assert.equal(saved.scene, 'alpine')
  assert.equal(saved.volume, 1)
  assert.deepEqual(saved.favorites, ['tokyo'])
  assert.equal(saved.style, 'oil')
  assert.deepEqual(saved.mixes.alpine.layers, [{ id: 'wind', level: 0.6, muted: false }])
  assert.equal(saved.mixes.alpine.brightness, 0.15)
})

test('switching a mix silences all absent and muted layers', () => {
  const mix = levels([
    { id: 'stream', level: 0.9, muted: true },
    { id: 'white', level: 0.2, muted: false },
  ])
  assert.deepEqual(Object.keys(mix), LAYERS)
  assert.equal(mix.white, 0.2)
  assert.ok(LAYERS.filter((layer) => layer !== 'white').every((layer) => mix[layer] === 0))
})

test('sleep timer gradually reduces activity and ends in silence and darkness', () => {
  const timer = { start: 0, end: 30 * 60000 }
  assert.deepEqual(sleepProgress(timer, true, 0), { effect: 1, sound: 1, light: 1 })
  assert.equal(sleepProgress(timer, true, timer.end - 300000).effect, 0.5)
  assert.equal(sleepProgress(timer, false, timer.end - 300000).effect, 1)
  assert.equal(sleepProgress(timer, true, timer.end - 30000).sound, 0.5)
  assert.equal(sleepProgress(timer, false, timer.end - 30000).sound, 1)
  assert.deepEqual(sleepProgress(timer, true, timer.end), { effect: 0, sound: 0, light: 0 })
})
test('motion keeps fixed particle pools with finite coordinates through scene events', () => {
  for (const scene of scenes) {
    const m = new Motion(scene, false, 1234)
    const n = m.particles.length
    for (let i = 0; i < 2700; i++) m.advance(0.1, 0.1)
    assert.equal(m.particles.length, n)
    for (const p of m.particles) assert.ok(Object.values(p).every(Number.isFinite))
    assert.ok(m.events.every(Number.isFinite))
  }
})
