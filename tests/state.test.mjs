import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import {
  backdrop,
  compactTile,
  compressedArt,
  entryLevel,
  hasPortrait,
  poster,
  sceneById,
  scenes,
  soundIds,
  styleIds,
  thumbnail,
} from '../src/catalog.ts'
import { LAYERS } from '../public/audio/engine.js'
import { defaults, levels, parseSettings, sleepProgress } from '../src/state.ts'
import { Motion } from '../src/engine/motion.ts'
import { roomAnchor } from '../src/engine/rooms.ts'

test('web previews and compressed textures cover the catalog without increasing the offline file', () => {
  for (const { id } of scenes) {
    assert.ok(existsSync('public/optimized/' + id + '-share.jpg'))
    assert.ok(statSync('public' + compactTile(id, 'natural')).size < 22000)
    for (const tall of [true, false]) {
      assert.ok(existsSync('public' + poster(id, 'natural', tall)))
      const original = backdrop(id, 'natural', tall)
      const compact = compressedArt(id, 'natural', tall)
      if (!original) assert.equal(compact, null)
      else assert.ok(statSync('public' + compact).size < statSync('public' + original).size)
      assert.equal(compressedArt(id, 'pixel', tall), null)
    }
  }
})

test('every combination has a local preview and all the art and sound it needs', () => {
  assert.deepEqual(soundIds, LAYERS)
  for (const scene of scenes) {
    for (const style of styleIds) {
      const url = backdrop(scene.id, style)
      if (url) assert.ok(existsSync('public' + url), url)
      assert.ok(existsSync('public' + thumbnail(scene.id, style)))
      const portrait = backdrop(scene.id, style, true)
      if (hasPortrait(scene.id)) {
        assert.notEqual(portrait, url)
        assert.ok(existsSync('public' + portrait), portrait)
      } else assert.equal(portrait, url)
    }
    assert.ok(
      defaults(scene.id).layers.every((s) => s.level > 0 && s.level <= 1 && LAYERS.includes(s.id)),
    )
  }
})

test('the quieter defaults reach visual-only edits without overwriting any personal mixes', () => {
  const layers = [
    { id: 'fire', level: 0.91, muted: false },
    { id: 'brown', level: 0.19, muted: false },
  ]
  const recipe = { layers, strength: 0.38, brightness: 0.7, pixelSize: 'Chunky' }
  const preset = { id: 'one', name: 'My fireplace', scene: 'hearth', style: 'pixel', recipe }
  const previous = {
    scene: 'hearth',
    mixes: { hearth: recipe },
    sharedLayers: layers,
    presets: [preset],
  }
  const saved = parseSettings(JSON.stringify(previous))
  assert.deepEqual(saved.mixes.hearth, { ...recipe, layers: defaults('hearth').layers })
  assert.deepEqual(saved.presets, [preset])
  assert.deepEqual(saved.sharedLayers, layers)
  assert.deepEqual(parseSettings(JSON.stringify({ ...previous, mixVersion: 2 })).mixes.hearth, recipe)
  for (const layers of [
    [{ id: 'fire', level: 0.89, muted: false }, recipe.layers[1]],
    [recipe.layers[0], { ...recipe.layers[1], muted: true }],
    recipe.layers.toReversed(),
    [],
  ]) {
    const custom = { ...recipe, layers }
    assert.deepEqual(parseSettings(JSON.stringify({ mixes: { hearth: custom } })).mixes.hearth, custom)
  }
})

test('new accents enter gently and each room round-trips its default sound and personal mutes', () => {
  assert.deepEqual(Object.keys(entryLevel), soundIds)
  for (const id of soundIds) assert.ok(entryLevel[id] > 0 && entryLevel[id] <= 0.25, id)
  for (const scene of ['library', 'cafe', 'train']) {
    const recipe = defaults(scene)
    recipe.layers[0].muted = true
    recipe.layers[1].level = 0.07
    const saved = parseSettings(JSON.stringify({ scene, mixes: { [scene]: recipe } }))
    assert.deepEqual(saved.mixes[scene], recipe)
    assert.equal(levels(saved.mixes[scene].layers)[recipe.layers[0].id], 0)
    assert.equal(levels(saved.mixes[scene].layers)[recipe.layers[1].id], 0.07)
    assert.equal(defaults(scene).layers[0].muted, false)
  }
})

test('each painting has an aligned, rate-limited contact in both orientations', () => {
  for (const [id, kind] of [
    ['library', 'page'],
    ['cafe', 'cup'],
    ['train', 'bridge'],
  ]) {
    for (const tall of [false, true])
      for (const style of styleIds) {
        const [x, y, w, h] = roomAnchor(id, tall, style)
        assert.ok(x >= 0 && x + w <= 1 && y >= 0 && y + h <= 1)
        const point = id === 'train' ? [x + w / 2, y + h / 2] : [x, y]
        const m = new Motion(sceneById(id), tall, 90210)
        const cues = []
        m.onCue = ({ kind }) => cues.push(kind)
        m.interact(0.03, 0.18)
        for (let i = 0; i < 60; i++) m.advance(0.1, 0.1)
        m.power = 0
        m.interact(...point)
        m.power = 0.65
        m.motion = 0.24
        m.interact(...point)
        assert.deepEqual(cues, [])
        m.motion = 1
        m.interact(...point)
        m.advance(0.1, 0.1)
        m.interact(...point)
        m.advance(0.43, 0.43)
        m.interact(...point)
        assert.equal(m.pulse[3], 1)
        assert.deepEqual(cues, [kind])
        for (let i = 0; i < 60; i++) m.advance(0.1, 0.1)
        m.interact(...point)
        assert.deepEqual(cues, [kind, kind])
      }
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

test('contacts trigger localized movement, honor reduced motion and stop on zero strength', () => {
  const motion = (id, tall = false) =>
    new Motion(
      scenes.find((s) => s.id === id),
      tall,
      1814,
    )
  const cues = []
  for (const [id, tall] of [
    ['hearth', false],
    ['alpine', false],
    ['alpine', true],
  ]) {
    const fire = motion(id, tall)
    fire.onCue = (event) => cues.push(event)
    fire.advance(0.01, 0.01)
    fire.interact(0.52, tall ? 0.41 : 0.585)
    fire.interact(0.52, tall ? 0.41 : 0.585)
    assert.equal(fire.pulse[3], 1)
    fire.advance(0.4, 0.4)
    assert.ok(fire.particles.slice(0, 20).filter((p) => p.opacity > 0.17).length >= 12)
    fire.power = 0
    fire.interact(0.52, tall ? 0.41 : 0.585)
    fire.advance(0.4, 0.4)
    assert.ok(fire.particles.filter((p) => p.kind === 1).every((p) => p.opacity === 0))
  }
  assert.deepEqual(cues, Array(3).fill({ kind: 'stoke' }))
  const city = motion('tokyo')
  city.onCue = (event) => cues.push(event)
  city.interact(0.27, 0.44)
  city.advance(0.05, 0.05)
  assert.equal(cues.at(-1).kind, 'train')
  assert.equal(cues.at(-1).direction, 1)
  const before = city.events[0]
  city.advance(0.5, 0.5)
  city.interact(0.83, 0.5)
  city.advance(0.5, 0.5)
  assert.ok(city.events[0] > before && cues.length === 4)
  for (let i = 0; i < 640; i++) city.advance(0.1, 0.1)
  assert.ok(cues.some((e) => e.kind === 'lightning'))
  const galaxy = motion('galaxy')
  galaxy.interact(0.3, 0.27)
  galaxy.advance(0.1, 0.1)
  assert.ok(Math.abs(galaxy.streak[0] - 0.3) < 1e-6)
  assert.ok(galaxy.events[2] > 0 && galaxy.events[2] < 1)
  for (const scene of scenes) {
    const m = motion(scene.id)
    m.motion = 0.24
    m.interact(0.48, 0.44)
    assert.equal(m.pulse[2], 10)
    m.motion = 1
    const n = m.particles.length
    for (let i = 0; i < 60; i++) {
      m.interact(0.47, 0.28)
      m.advance(0.37, 0.37)
      assert.equal(m.particles.length, n)
      assert.ok(m.streak.every(Number.isFinite))
    }
  }
})
