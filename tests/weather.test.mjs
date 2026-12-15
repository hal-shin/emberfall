import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWeather } from '../src/engine/weather.ts'

test('learned weather is seedable and responds to the prescribed regime', () => {
  const generate = (mode, seed) => {
    const model = createWeather(mode, seed)
    return Array.from({ length: 80 }, (_, i) => model(i))
  }
  const reference = generate('rain', 22)
  assert.deepEqual(reference, generate('rain', 22))
  assert.notDeepEqual(reference, generate('rain', 23))
  assert.notDeepEqual(reference, generate('swell', 22))
})

for (const mode of ['calm', 'rain', 'swell', 'convection']) {
  test(mode + ' has continuous, varied controls across phrase boundaries for an hour', () => {
    const model = createWeather(mode, 29723)
    let prev = model(0)
    const seen = new Set()
    const min = [1, 1, 1, 1]
    const max = [0, 0, 0, 0]
    for (let i = 1; i <= 36000; i++) {
      const w = model(i / 10)
      const values = Object.values(w)
      for (const [k, v] of values.entries()) {
        assert.ok(v >= 0 && v <= 1)
        min[k] = Math.min(v, min[k])
        max[k] = Math.max(v, max[k])
        assert.ok(Math.abs(v - Object.values(prev)[k]) < 0.43)
      }
      prev = w
      if (i % 10 === 0) seen.add(values.map((v) => v.toFixed(5)).join())
    }
    assert.equal(seen.size, 3600)
    assert.ok(max.every((v, i) => v - min[i] > 0.65))
  })
}
