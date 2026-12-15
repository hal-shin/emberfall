// Optional mix calibration. Render three distinct minutes for every scene
// and measure their perceived loudness with FFmpeg. No audio files are kept.
import { spawnSync } from 'node:child_process'
import { AmbienceEngine } from '../public/audio/engine.js'
import { scenes } from '../src/catalog.ts'
import { createWeather } from '../src/engine/weather.ts'
import { parseSettings } from '../src/state.ts'

const rate = 48000
const seconds = 60
const frames = rate / 8
const master = parseSettings(null).volume ** 1.4
const left = new Float32Array(frames)
const right = new Float32Array(frames)
const output = new Float32Array(seconds * rate * 2)

function measure(scene, seed) {
  const engine = new AmbienceEngine(rate, 168781 + seed * 4211)
  const weather = createWeather(scene.regime, 9686 + seed * 4352)
  engine.setMix(scene.mix)
  for (let i = 0; i < seconds * rate; i += frames) {
    engine.setWeather(weather(i / rate))
    engine.process(left, right)
    for (let j = 0; j < frames; j++) {
      output[(i + j) * 2] = left[j] * master
      output[(i + j) * 2 + 1] = right[j] * master
    }
  }
  const result = spawnSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-nostats',
      '-f',
      'f32le',
      '-ar',
      String(rate),
      '-ac',
      '2',
      '-i',
      'pipe:0',
      '-filter:a',
      'ebur128=peak=sample',
      '-f',
      'null',
      '-',
    ],
    { input: Buffer.from(output.buffer), encoding: 'utf8' },
  )
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(result.stderr.slice(-500))
  const report = result.stderr.split('Summary:').pop()
  const integrated = Number(report.match(/I:\s+([-\d.]+) LUFS/)?.[1])
  const peak = Number(report.match(/Peak:\s+([-\d.]+) dBFS/)?.[1])
  if (!Number.isFinite(integrated) || !Number.isFinite(peak)) throw Error(report)
  return { integrated, peak }
}

const results = scenes.map((scene) => {
  const samples = [0, 1, 2].map((seed) => measure(scene, seed))
  const levels = samples.map(({ integrated }) => integrated)
  return {
    scene: scene.name,
    'mean LUFS': (levels.reduce((sum, x) => sum + x, 0) / levels.length).toFixed(1),
    'min LUFS': Math.min(...levels),
    'max LUFS': Math.max(...levels),
    'peak dBFS': Math.max(...samples.map(({ peak }) => peak)),
  }
})
console.table(results)

// Check the sound as shipped, including relative scene levels and master
// gain. A layer can pass its individual test and still dominate a scene.
if (process.argv.includes('--check')) {
  const means = results.map((row) => Number(row['mean LUFS']))
  const spread = Math.max(...means) - Math.min(...means)
  const warnings = []
  if (spread > 2) warnings.push('The scene averages span ' + spread.toFixed(1) + ' LU.')
  for (const row of results) {
    const mean = Number(row['mean LUFS'])
    if (mean < -35 || mean > -32) warnings.push(row.scene + ' averaged ' + mean + ' LUFS.')
    if (row['peak dBFS'] > -12) warnings.push(row.scene + ' peaked at ' + row['peak dBFS'] + ' dBFS.')
  }
  if (warnings.length) throw Error(warnings.join('\n'))
  console.log('Default mixes passed. Loudness spread was ' + spread.toFixed(1) + ' LU.')
}
