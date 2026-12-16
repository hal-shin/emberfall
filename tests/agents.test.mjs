import { test } from 'node:test'
import assert from 'node:assert/strict'
import { publicCatalog, registerTools } from '../src/agents.ts'
import { parseMixHash } from '../src/links.ts'
import { defaults, get, set } from '../src/state.ts'
import { sceneIds, sounds, styles, entryLevel } from '../src/catalog.ts'

const origin = 'https://emberfall.example'
async function connect() {
  const tools = new Map()
  await registerTools(
    {
      modelContext: {
        registerTool(tool) {
          tools.set(tool.name, tool)
        },
      },
    },
    origin,
  )
  assert.equal(tools.size, 2)
  for (const t of tools.values()) assert.equal(t.annotations.readOnlyHint, true)
  return {
    list: tools.get('list_emberfall_scenes').execute,
    mix: tools.get('create_emberfall_mix_link').execute,
  }
}

test('agent tools use public defaults and never read a private mix or change playback', async () => {
  const before = get()
  try {
    set({
      mode: 'playing',
      favorites: ['forest'],
      presets: [{ name: 'Private title' }],
      mixes: { cafe: { ...defaults('cafe'), layers: [] } },
    })
    const active = get()
    const { list, mix } = await connect()
    const catalog = JSON.parse(await list({}))
    assert.deepEqual(catalog, publicCatalog(origin))
    assert.equal(JSON.stringify(catalog).includes('Private title'), false)
    assert.deepEqual(catalog.sounds, sounds)
    assert.deepEqual(catalog.styles, styles)
    assert.equal(catalog.scenes.length, sceneIds.length)
    for (const entry of catalog.scenes) {
      const result = JSON.parse(await mix({ scene: entry.id }))
      assert.equal(result.url, entry.defaultMixURL)
      assert.deepEqual(parseMixHash(new URL(result.url).hash)?.recipe, defaults(entry.id))
    }
    assert.equal(get(), active)
  } finally {
    set(before, true)
  }
})

test('agent links round-trip to a scene with custom levels, quiet defaults and silence', async () => {
  const { mix } = await connect()
  const input = {
    scene: 'cafe',
    style: 'wood',
    layers: [
      { sound: 'window', level: 40 },
      { sound: 'cups', level: 10 },
    ],
  }
  const result = JSON.parse(await mix(input))
  assert.equal(result.url, origin + '/scenes/corner-cafe#cafe/wood/65-100/window40.cups10')
  const custom = JSON.parse(await mix({ scene: 'forest', layers: [{ sound: 'birds' }] }))
  assert.equal(parseMixHash(new URL(custom.url).hash).recipe.layers[0].level, entryLevel.birds)
  assert.match(JSON.parse(await mix({ scene: 'snow', layers: [] })).url, /\/silent$/)
})

test('agent calls reject invalid or excessive layers, percentages and unsupported scenes', async () => {
  const { mix } = await connect()
  for (const input of [
    null,
    {},
    { scene: 'missing' },
    { scene: 'alpine', style: 'other' },
    { scene: 'snow', layers: {} },
    ...[
      [null],
      [{ sound: 'other' }],
      [{ sound: 'cups' }, { sound: 'cups' }],
      Object.keys(sounds)
        .slice(0, 7)
        .map((sound) => ({ sound })),
      ...[-1, 0.5, 101, Infinity, NaN, '40', null].map((level) => [{ sound: 'fire', level }]),
    ].map((layers) => ({ scene: 'hearth', layers })),
  ]) {
    await assert.rejects(mix(input), TypeError)
  }
})

test('a missing or restricted browser API does not interrupt startup', async () => {
  await registerTools({}, origin)
  await registerTools(
    {
      get modelContext() {
        throw new Error('Blocked')
      },
    },
    origin,
  )
  await registerTools(
    {
      modelContext: {
        registerTool() {
          throw new Error('Unavailable')
        },
      },
    },
    origin,
  )
})
