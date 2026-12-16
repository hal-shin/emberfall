import { asset, portable } from './assets.ts'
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
  room: 'Room tone',
  pages: 'Turning pages',
  pencil: 'Soft pencil',
  murmur: 'Café murmur',
  cups: 'Coffee cups',
  window: 'Rain on glass',
  carriage: 'Carriage hum',
  rails: 'Train wheels',
} as const
export type SoundId = keyof typeof sounds
export const soundIds = Object.keys(sounds) as SoundId[]
// A new layer starts behind the one already playing. Narrow high notes and
// broadband hiss cut through even when their meter reading is very low.
export const entryLevel: Record<SoundId, number> = {
  fire: 0.23,
  rain: 0.17,
  thunder: 0.12,
  wind: 0.19,
  waves: 0.16,
  stream: 0.16,
  city: 0.16,
  birds: 0.14,
  crickets: 0.1,
  chimes: 0.1,
  drone: 0.2,
  white: 0.07,
  pink: 0.1,
  brown: 0.21,
  room: 0.22,
  pages: 0.14,
  pencil: 0.12,
  murmur: 0.15,
  cups: 0.08,
  window: 0.2,
  carriage: 0.21,
  rails: 0.18,
}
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
    mix: { fire: 0.54, crickets: 0.1, wind: 0.13 },
    focus: 0.5,
    effect: 'Flame height',
    hint: 'Tap the logs to send sparks into the air.',
  },
  {
    id: 'tokyo',
    name: 'Tokyo Rain',
    alt: 'Rain falls over the glowing Tokyo skyline. A train crosses above a narrow lantern-lit street.',
    regime: 'rain',
    mix: { rain: 0.4, city: 0.16, thunder: 0.09 },
    focus: 0.588,
    effect: 'Rainfall',
    hint: 'Tap the city to call a passing train.',
  },
  {
    id: 'hearth',
    name: 'Stone Hearth',
    alt: 'Firelight across the hot coals and blackened logs of a fieldstone fireplace.',
    regime: 'convection',
    mix: { fire: 0.54, brown: 0.08 },
    focus: 0.5,
    effect: 'Flame height',
    hint: 'Tap the logs to send sparks into the air.',
  },
  {
    id: 'library',
    name: 'Midnight Library',
    alt: 'Moonlight through a vaulted window meets a green reading lamp and an open book between tall shelves.',
    regime: 'calm',
    mix: { room: 0.44, pages: 0.14, pencil: 0.12 },
    focus: 0.5,
    effect: 'Drifting dust',
    hint: 'Tap the book to turn a page and stir the dust in the lamplight.',
  },
  {
    id: 'cafe',
    name: 'Corner Café',
    alt: 'Steam rises from a cup of coffee at a Paris coffee shop. Rain beads on the window above the wet cobblestones.',
    regime: 'rain',
    mix: { window: 0.36, murmur: 0.23, cups: 0.08 },
    focus: 0.53,
    effect: 'Window rain',
    hint: 'Tap the cup for a curl of steam, or touch the glass to send a raindrop down the window.',
  },
  {
    id: 'train',
    name: 'Sleeper Train',
    alt: 'An amber-lit sleeper cabin looks out over a lake at dusk. Pine trees slide by under the high Alps.',
    regime: 'swell',
    mix: { carriage: 0.46, rails: 0.24 },
    focus: 0.5,
    effect: 'Passing scenery',
    hint: 'Tap the window to cross a railway bridge.',
  },
  {
    id: 'coast',
    name: 'Amalfi Sunset',
    alt: 'A rippling sea reflects the last golden light below a hillside village in Italy.',
    regime: 'swell',
    mix: { waves: 0.41, wind: 0.12 },
    focus: 0.59,
    effect: 'Sea breeze',
    hint: 'Touch the sea to send ripples across the water.',
  },
  {
    id: 'forest',
    name: 'Fern Hollow',
    alt: 'A waterfall flows into a forest pool. Sunlight streams between mossy cedars.',
    regime: 'rain',
    mix: { stream: 0.39, birds: 0.15, wind: 0.13 },
    focus: 0.55,
    effect: 'Water flow',
    hint: 'Tap the canopy to shake loose a few leaves.',
  },
  {
    id: 'aurora',
    name: 'Northern Lights',
    alt: 'Green curtains of light drift over a fjord dotted with red cabins.',
    regime: 'calm',
    mix: { wind: 0.14, drone: 0.4 },
    focus: 0.42,
    effect: 'Sky glow',
    hint: 'Tap the sky to send a shooting star across the fjord.',
  },
  {
    id: 'sakura',
    name: 'Kyoto Spring',
    alt: 'Cherry blossoms drift across a Japanese garden, a red bridge and a clear pond.',
    regime: 'calm',
    mix: { wind: 0.43, birds: 0.18, chimes: 0.13 },
    focus: 0.5,
    effect: 'Falling petals',
    hint: 'Tap a branch to release petals, or touch the pond to make ripples.',
  },
  {
    id: 'snow',
    name: 'First Snow',
    alt: 'Snow settles on a chalet and warm lamplight spills across the path.',
    regime: 'rain',
    mix: { wind: 0.36, fire: 0.26 },
    focus: 0.55,
    effect: 'Snowfall',
    hint: 'Touch the snow to stir up a little flurry.',
  },
  {
    id: 'jellies',
    name: 'Blue Drift',
    alt: 'Luminous jellyfish drift through a deep ocean of suspended specks of light.',
    regime: 'swell',
    mix: { brown: 0.36, waves: 0.1, drone: 0.3 },
    focus: 0.5,
    effect: 'Bioluminescence',
    hint: 'Touch the water to wake the glowing plankton.',
  },
  {
    id: 'galaxy',
    name: 'Stardust',
    alt: 'A river of violet starlight and glowing interstellar dust.',
    regime: 'calm',
    mix: { drone: 0.42, chimes: 0.08 },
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
export const hasPortrait = (scene: SceneId) =>
  scene === 'alpine' || scene === 'library' || scene === 'cafe' || scene === 'train'

export function poster(scene: SceneId, style: Style, portrait = false) {
  if (portable || style !== 'natural') return thumbnail(scene, style)
  return asset(
    '/optimized/' + scene + (portrait && hasPortrait(scene) ? '-portrait' : '-poster') + '.webp',
  )
}

export function compactTile(scene: SceneId, style: Style) {
  if (!portable && style === 'natural') return asset('/optimized/' + scene + '-tile.webp')
  return thumbnail(scene, style)
}

export function compressedArt(scene: SceneId, style: Style, tall: boolean) {
  if (portable || (style !== 'natural' && style !== 'noir') || !backdrop(scene, style, tall)) return null
  return asset('/optimized/' + scene + (tall && hasPortrait(scene) ? '-tall' : '') + '.avif')
}
export function backdrop(scene: SceneId, style: Style, tall = false) {
  if (scene === 'galaxy' || scene === 'jellies') return null
  const variant = tall && hasPortrait(scene) ? '-tall' : ''
  const illustrated = style !== 'natural' && style !== 'noir' && !(style === 'oil' && scene === 'aurora')
  return asset('/art/' + scene + variant + (illustrated ? '-' + style : '') + '.webp')
}
