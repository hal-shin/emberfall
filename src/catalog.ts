import { asset } from './assets.ts'
import type { Regime } from './engine/weather.ts'

export const sounds = {
  fire: 'Crackling fire',
  rain: 'Rainfall',
  thunder: 'Distant thunder',
  wind: 'Soft wind',
  waves: 'Ocean waves',
  stream: 'Running water',
  city: 'City traffic',
  birds: 'Birdsong',
  crickets: 'Night insects',
  chimes: 'Wind chimes',
  drone: 'Ambient tones',
  white: 'White noise',
  pink: 'Pink noise',
  brown: 'Brown noise',
} as const
export type SoundId = keyof typeof sounds
export const soundIds = Object.keys(sounds) as SoundId[]
export const styles = {
  natural: 'Realistic',
  oil: 'Van Gogh',
  pixel: 'Pixel art',
  wood: 'Woodblock',
  wash: 'Watercolor',
  paper: 'Paper cut',
  neon: 'Neon',
  glass: 'Stained glass',
  noir: 'Film noir',
} as const
export type Style = keyof typeof styles
export const styleIds = Object.keys(styles) as Style[]
export type Mix = Partial<Record<SoundId, number>>

export const scenes = [
  {
    id: 'alpine',
    name: 'Lakeside Fire',
    alt: 'Sparks rise from a campfire by a mountain lake and a lantern-lit tent at twilight.',
    regime: 'convection',
    mix: { fire: 0.85, crickets: 0.22, wind: 0.27 },
    focus: 0.5,
    effect: 'Flame height',
    hint: 'Tap the logs to send sparks into the air.',
  },
  {
    id: 'tokyo',
    name: 'Tokyo Rain',
    alt: 'Rain falls over the glowing Tokyo skyline. A train crosses above a narrow lantern-lit street.',
    regime: 'rain',
    mix: { rain: 0.62, city: 0.53, thunder: 0.21 },
    focus: 0.588,
    effect: 'Rainfall',
    hint: 'Tap the city to call a passing train.',
  },
  {
    id: 'hearth',
    name: 'Stone Hearth',
    alt: 'Firelight across the hot coals and blackened logs of a fieldstone fireplace.',
    regime: 'convection',
    mix: { fire: 0.91, brown: 0.19 },
    focus: 0.5,
    effect: 'Flame height',
    hint: 'Tap the logs to send sparks into the air.',
  },
  {
    id: 'coast',
    name: 'Amalfi Sunset',
    alt: 'A rippling sea reflects the last golden light below a hillside village in Italy.',
    regime: 'swell',
    mix: { waves: 0.7, wind: 0.32 },
    focus: 0.59,
    effect: 'Sea breeze',
    hint: 'Touch the sea to send ripples across the water.',
  },
  {
    id: 'forest',
    name: 'Fern Hollow',
    alt: 'A waterfall flows into a forest pool. Sunlight streams between mossy cedars.',
    regime: 'rain',
    mix: { stream: 0.66, birds: 0.34, wind: 0.26 },
    focus: 0.55,
    effect: 'Water flow',
    hint: 'Tap the canopy to shake loose a few leaves.',
  },
  {
    id: 'aurora',
    name: 'Northern Lights',
    alt: 'Green curtains of light drift over a fjord dotted with red cabins.',
    regime: 'calm',
    mix: { wind: 0.39, drone: 0.62, pink: 0.04 },
    focus: 0.42,
    effect: 'Sky glow',
    hint: 'Tap the sky to send a shooting star across the fjord.',
  },
  {
    id: 'sakura',
    name: 'Kyoto Spring',
    alt: 'Cherry blossoms drift across a Japanese garden, a red bridge and a clear pond.',
    regime: 'calm',
    mix: { birds: 0.44, chimes: 0.26, stream: 0.59 },
    focus: 0.5,
    effect: 'Falling petals',
    hint: 'Tap a branch to release petals, or touch the pond to make ripples.',
  },
  {
    id: 'snow',
    name: 'First Snow',
    alt: 'Snow settles on a chalet and warm lamplight spills across the path.',
    regime: 'rain',
    mix: { wind: 0.49, fire: 0.65, pink: 0.05 },
    focus: 0.55,
    effect: 'Snowfall',
    hint: 'Touch the snow to stir up a little flurry.',
  },
  {
    id: 'jellies',
    name: 'Blue Drift',
    alt: 'Luminous jellyfish drift through a deep ocean of suspended specks of light.',
    regime: 'swell',
    mix: { brown: 0.58, waves: 0.24, drone: 0.54 },
    focus: 0.5,
    effect: 'Bioluminescence',
    hint: 'Touch the water to wake the glowing plankton.',
  },
  {
    id: 'galaxy',
    name: 'Stardust',
    alt: 'A river of violet starlight and glowing interstellar dust.',
    regime: 'calm',
    mix: { drone: 0.69, brown: 0.16, chimes: 0.15 },
    focus: 0.5,
    effect: 'Nebula glow',
    hint: 'Tap anywhere to send a shooting star across the sky.',
  },
] as const satisfies readonly {
  id: string
  name: string
  alt: string
  regime: Regime
  mix: Mix
  focus: number
  effect: string
  hint: string
}[]

export type Scene = (typeof scenes)[number]
export type SceneId = Scene['id']
export const sceneIds = scenes.map((scene) => scene.id)
export const sceneById = (id: SceneId) => scenes.find((s) => s.id === id) ?? scenes[0]

export const thumbnail = (scene: SceneId, style: Style) =>
  asset('/thumbs/' + scene + '-' + style + '.webp')
export function backdrop(scene: SceneId, style: Style, tall = false) {
  if (scene === 'galaxy' || scene === 'jellies') return null
  const variant = tall && scene === 'alpine' ? '-tall' : ''
  const illustrated = style !== 'natural' && style !== 'noir' && !(style === 'oil' && scene === 'aurora')
  return asset('/art/' + scene + variant + (illustrated ? '-' + style : '') + '.webp')
}
