import { asset, portable } from './assets.ts'
import { scenes, sceneById, sounds, soundIds, styleIds, type SceneId, type SoundId } from './catalog.ts'

// Paths stay stable even if the display names or gallery order change.
const slugs: Record<SceneId, string> = {
  alpine: 'lakeside-fire',
  tokyo: 'tokyo-rain',
  hearth: 'stone-hearth',
  library: 'midnight-library',
  cafe: 'corner-cafe',
  train: 'sleeper-train',
  coast: 'amalfi-sunset',
  forest: 'fern-hollow',
  aurora: 'northern-lights',
  sakura: 'kyoto-spring',
  snow: 'first-snow',
  jellies: 'blue-drift',
  galaxy: 'stardust',
}

export const listeningNotes: Record<SceneId, string> = {
  alpine:
    'A fire crackles at the edge of a mountain lake. Night insects call between gusts of wind as sparks drift past the tent.',
  tokyo:
    'Listen to rain on a Tokyo street, traffic below the railway and thunder in the distance. Tap the skyline to bring a train across the bridge.',
  hearth:
    'Watch flames curl around the logs of a stone fireplace. A quiet layer of brown noise fills the spaces between crackles.',
  library:
    'Read by the light of a green desk lamp. A page turns and a pencil moves across paper in the hush of a moonlit library.',
  cafe: 'Rain runs down the window of a Paris coffee shop. Hear the murmur of conversation and the occasional clink of a cup.',
  train:
    'Watch the Alps slip past a sleeper cabin at dusk. The steady hum of the carriage gives way to the sound of wheels crossing a bridge.',
  coast:
    'Waves roll in below an Italian hillside village. A sea breeze breaks up the path of sunlight across the water.',
  forest:
    'A waterfall feeds a pool beneath the cedars. Listen for birdsong above the running water and a breeze moving through the leaves.',
  aurora:
    'The northern lights move across a fjord above a handful of cabins. Soft wind and long, low tones drift beneath the light.',
  sakura:
    'Cherry blossoms fall into a pond in Kyoto. A breeze carries birdsong across the garden and catches the wind chimes.',
  snow: 'Snow settles on a mountain chalet. Hear the fire inside through the soft rush of wind along the path.',
  jellies:
    'Follow luminous jellyfish through deep water. Brown noise blends with distant waves and slowly shifting tones.',
  galaxy:
    'Drift through a field of violet stars. Listen for a single wind chime above a bed of slowly changing tones.',
}

export const profiles = [
  ['youtube', 'YouTube', 'https://www.youtube.com/@halshin'],
  ['discord', 'Discord', 'https://discord.gg/PgGCvmBde6'],
  ['github', 'GitHub', 'https://github.com/hal-shin'],
  ['x', '@_halshin', 'https://x.com/_halshin'],
  ['linkedin', 'LinkedIn', 'https://www.linkedin.com/in/halshin/'],
] as const

export type PageId = 'home' | 'about' | SceneId
export const pageIds: PageId[] = ['home', 'about', ...scenes.map((scene) => scene.id)]
export const pagePath = (id: PageId) =>
  id === 'home' ? '/' : id === 'about' ? '/about' : '/scenes/' + slugs[id]
export const pageAt = (path: string) =>
  pageIds.find((id) => pagePath(id) === (path.replace(/\/$/, '') || '/'))
export const markdownPath = (id: PageId) => (id === 'home' ? '/index.md' : pagePath(id) + '.md')
export const sceneSounds = (id: SceneId) =>
  (Object.keys(sceneById(id).mix) as SoundId[]).map((key) => sounds[key])
export const summary =
  'Choose a fireplace, a rainy café or a midnight library. Mix ' +
  soundIds.length +
  ' sounds across ' +
  scenes.length +
  ' scenes with light, weather and audio generated live on your device.'
export const story = [
  'Emberfall began with a fireplace that could burn all night without looping.',
  'A small neural network trained on 32,768 simulations runs on your device. It turns random numbers into patterns that guide motion and sound.',
  'In Tokyo Rain, a gust tilts the raindrops. As the shower builds, the streaks brighten and the patter quickens.',
]

export function pageDetails(id: PageId, origin: string) {
  const scene = id === 'home' || id === 'about' ? null : sceneById(id)
  const title =
    id === 'about'
      ? 'About Emberfall · Hal Shin & Overseed AI'
      : scene
        ? scene.name + ' · ' + sceneSounds(scene.id).slice(0, 2).join(' & ') + ' · Emberfall'
        : 'Emberfall · Live ambient sounds and scenes'
  const description =
    id === 'about'
      ? 'Meet Hal Shin, creator of Emberfall at Overseed AI. Learn how the scenes work, find his links and download Emberfall for offline listening.'
      : scene
        ? listeningNotes[scene.id]
        : summary
  const url = origin + pagePath(id)
  const image = portable ? '' : origin + asset('/optimized/' + (scene?.id ?? 'alpine') + '-share.jpg')
  const alt = (scene ?? scenes[0]).alt
  return { id, scene, title, description, url, image, alt }
}

export function structuredData(page: ReturnType<typeof pageDetails>, origin: string) {
  const creator = {
    '@type': 'Person',
    '@id': 'https://halshin.com/#hal-shin',
    name: 'Hal Shin',
    url: 'https://halshin.com/',
    sameAs: profiles.filter(([name]) => name !== 'discord').map(([, , link]) => link),
  }
  const publisher = { '@type': 'Organization', name: 'Overseed AI', url: 'https://overseed.ai/' }
  const app = {
    '@type': 'WebApplication',
    '@id': origin + '/#app',
    name: 'Emberfall',
    url: origin + '/',
    description: summary,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    browserRequirements: 'JavaScript and Web Audio. WebGL 2 is optional.',
    isAccessibleForFree: true,
    featureList: [
      scenes.length + ' interactive scenes',
      styleIds.length + ' visual styles',
      soundIds.length + ' synthesized sounds',
      'Sleep timer',
      'Offline player',
    ],
    creator,
    publisher,
  }
  const scene = page.scene
  const current = {
    '@type': page.id === 'about' ? 'AboutPage' : 'WebPage',
    '@id': page.url + '#page',
    url: page.url,
    name: page.title,
    description: page.description,
    inLanguage: 'en',
    primaryImageOfPage: { '@type': 'ImageObject', url: page.image, caption: page.alt },
    mainEntity: scene
      ? {
          '@type': 'CreativeWork',
          name: scene.name,
          url: page.url,
          description: page.description,
          image: page.image,
          isPartOf: { '@id': app['@id'] },
          creator: { '@id': creator['@id'] },
        }
      : { '@id': app['@id'] },
  }
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [app, current] }).replaceAll(
    '<',
    '\\u003c',
  )
}

// The canonical origin is chosen at build time. Share links always use the
// listener's current host. Neither type of metadata contains a private mix.
export function syncMetadata(id: PageId) {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  const origin = canonical ? new URL(canonical.href).origin : location.origin
  const page = pageDetails(id, origin)
  document.title = page.title
  if (!canonical || canonical.href === page.url) return
  canonical.href = page.url
  for (const [key, value] of Object.entries({
    title: page.title,
    description: page.description,
    url: page.url,
    image: page.image,
    'image:alt': page.alt,
  })) {
    for (const el of document.querySelectorAll<HTMLMetaElement>(
      `meta[property="og:${key}"],meta[name="twitter:${key}"],meta[name="${key}"]`,
    ))
      el.content = value
  }
  const data = document.getElementById('page-schema')
  if (data) data.textContent = structuredData(page, origin)
  document.querySelector('link[type="text/markdown"]')?.setAttribute('href', markdownPath(id))
}
