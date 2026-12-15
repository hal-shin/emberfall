import assert from 'node:assert/strict'
import test from 'node:test'
import { AmbienceEngine } from '../public/audio/engine.js'
import { BufferedPlayback } from '../src/engine/buffered.ts'

function clock(sampleRate) {
  const sources = []
  const fades = new Map()
  const context = {
    sampleRate,
    currentTime: 0,
    createGain: () => ({
      connect() {},
      disconnect() {},
      gain: {
        setValueAtTime(value, time) {
          fades.set(time, value)
        },
        linearRampToValueAtTime(value, time) {
          fades.set(time, value)
        },
        cancelScheduledValues(time) {
          for (const at of fades.keys()) if (at >= time) fades.delete(at)
        },
      },
    }),
    createBuffer(channels, frames, rate) {
      assert.equal(channels, 2)
      assert.equal(rate, sampleRate)
      const data = [new Float32Array(frames), new Float32Array(frames)]
      return { length: frames, getChannelData: (index) => data[index] }
    },
    createBufferSource() {
      return {
        connect() {},
        disconnect() {
          this.stopped = true
        },
        stop() {
          this.stopped = true
        },
        start(time) {
          assert(time > context.currentTime, 'only schedule new frames in the future')
          this.startFrame = Math.round(time * sampleRate)
          this.endFrame = this.startFrame + this.buffer.length
          sources.push(this)
        },
      }
    },
  }
  function advance(seconds) {
    context.currentTime += seconds
    const ended = sources.filter((s) => !s.stopped && s.endFrame <= context.currentTime * sampleRate)
    for (const source of ended) source.onended()
  }
  return { context, sources, fades, advance }
}

function fireplace(rate) {
  const engine = new AmbienceEngine(rate, 'hearth')
  engine.setMix({ fire: 0.91, brown: 0.19 })
  return engine
}

test('buffered playback stays sample-exact while the main thread stalls', () => {
  for (const rate of [44100, 48000, 96000]) {
    const { context, sources, fades, advance } = clock(rate)
    const queue = new BufferedPlayback(context, {}, fireplace(rate), assert.fail)
    queue.start()
    for (const step of [0.06, 0.185, 0.04, 0.185, 0.1, 0.25, 0.07, 0.185]) {
      advance(step)
      assert(sources.at(-1).endFrame > context.currentTime * rate)
      assert(sources.filter((s) => !s.stopped).length <= 10)
    }
    const reference = fireplace(rate)
    const length = sources.reduce((sum, s) => sum + s.buffer.length, 0)
    const left = new Float32Array(length)
    const right = new Float32Array(length)
    reference.process(left, right)
    let offset = 0
    for (const { startFrame, buffer } of sources) {
      assert.equal(startFrame, sources[0].startFrame + offset)
      const end = offset + buffer.length
      assert.deepEqual(buffer.getChannelData(0), left.subarray(offset, end))
      assert.deepEqual(buffer.getChannelData(1), right.subarray(offset, end))
      offset = end
    }
    // Only the two ends of the entire run can fade, never a chunk boundary.
    assert.deepEqual([...fades.values()], [0, 1, 1, 0])
    queue.dispose()
    assert(sources.every((s) => s.stopped))
    assert.equal(fades.size, 0)
  }
})

test('a long interruption fades out and restarts fresh, and pause discards unheard frames', () => {
  const rate = 48000
  const { context, sources, fades, advance } = clock(rate)
  const queue = new BufferedPlayback(context, {}, fireplace(rate), assert.fail)
  queue.start()
  const first = sources.length
  queue.start()
  assert.equal(sources.length, first)
  advance(0.75)
  assert.deepEqual([...fades.values()], [0, 1, 1, 0, 0, 1, 1, 0])
  assert.notDeepEqual(sources[0].buffer.getChannelData(0), sources[first].buffer.getChannelData(0))
  queue.clear()
  const paused = sources.length
  advance(1)
  assert.equal(sources.length, paused)
  assert(sources.every((s) => s.stopped && !s.onended))
  queue.start()
  assert(sources[paused].startFrame > context.currentTime * rate)
  queue.dispose()
})
