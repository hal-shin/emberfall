// Build the hosted documents after packaging the offline player. Nothing here
// needs a server at runtime. The scene catalog drives every representation.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from '../src/App.tsx'
import { usePlayer } from '../src/state.ts'
import { scenes, sounds, styles, sceneById, poster, hasPortrait } from '../src/catalog.ts'
import {
  markdownPath,
  pageDetails,
  pageIds,
  pagePath,
  profiles,
  sceneSounds,
  story,
  structuredData,
  summary,
  type PageId,
} from '../src/pages.ts'
import { playback as info, publicCatalog } from '../src/agents.ts'

const base = new URL(process.env.EMBERFALL_ORIGIN || 'http://localhost:4187')
if (!['http:', 'https:'].includes(base.protocol) || base.href !== base.origin + '/')
  throw Error('EMBERFALL_ORIGIN must be a bare HTTP(S) origin')
const origin = base.origin
const output = '.work/dist'
const template = readFileSync(join(output, 'index.html'), 'utf8')
function write(path: string, content: string) {
  const target = join(output, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content + '\n')
}
const fonts = readdirSync(join(output, 'assets'))
  .sort()
  .filter((name) => /^(marcellus-latin-400|commissioner-latin-wght)-normal-.*\.woff2$/.test(name))
const pageURL = (id: PageId) => origin + pagePath(id)
const escape = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;')

function head(id: PageId) {
  const p = pageDetails(id, origin)
  return [
    '<title>' + escape(p.title) + '</title>',
    '<link rel="canonical" href="' + escape(p.url) + '">',
    '<link rel="describedby" href="/llms.txt" type="text/plain">',
    '<link rel="ard" href="/.well-known/ard.json">',
    '<link rel="alternate" type="text/markdown" href="' + markdownPath(id) + '">',
    '<link rel="alternate" type="application/json" title="Emberfall scene catalog" href="/catalog.json">',
    ...fonts.map(
      (file) =>
        '<link rel="preload" href="/assets/' + file + '" as="font" type="font/woff2" crossorigin>',
    ),
    ...Object.entries({
      description: p.description,
      robots: 'index,follow,max-image-preview:large',
      'og:site_name': 'Emberfall',
      'og:type': 'website',
      'og:url': p.url,
      'og:title': p.title,
      'og:description': p.description,
      'og:image': p.image,
      'og:image:alt': p.alt,
      'og:image:width': '1200',
      'og:image:height': '675',
      'twitter:card': 'summary_large_image',
      'twitter:creator': '@_halshin',
      'twitter:title': p.title,
      'twitter:description': p.description,
      'twitter:image': p.image,
      'twitter:image:alt': p.alt,
    }).map(
      ([key, value]) =>
        '<meta ' +
        (key.startsWith('og:') ? 'property' : 'name') +
        '="' +
        key +
        '" content="' +
        escape(value) +
        '">',
    ),
    '<script type="application/ld+json" id="page-schema">' + structuredData(p, origin) + '</script>',
  ].join('\n    ')
}

// The player itself is server-rendered. With scripting disabled, keep the still
// and replace controls that cannot play audio with a browsable listening guide.
function ReadingView({ id }: { id: PageId }) {
  const { scene, description } = pageDetails(id, origin)
  const hero = scene ?? scenes[0]
  return (
    <main className="player reading">
      <div className="stage">
        <picture className="poster">
          {hasPortrait(hero.id) && (
            <source media="(aspect-ratio < 946/1000)" srcSet={poster(hero.id, 'natural', true)} />
          )}
          <img src={poster(hero.id, 'natural')} alt={hero.alt} />
        </picture>
      </div>
      <div className="about-page">
        <a className="about-back" href={scene ? '/' : '/about'}>
          {scene ? 'All of Emberfall' : 'About Emberfall'}
        </a>
        <div className="about-content">
          <h1>{scene?.name ?? 'Emberfall'}</h1>
          <p className="about-story">{description}</p>
          {scene && <p className="about-story">{sceneSounds(scene.id).join(' · ')}</p>}
          <p className="about-story">
            Enable JavaScript for live motion and sound. Press Play with sound to listen. Use Sounds to
            adjust the mix.
          </p>
          <nav aria-label="Scenes" className="reading-links">
            {scenes.map((item) => (
              <a
                href={pagePath(item.id)}
                key={item.id}
                aria-current={scene?.id === item.id ? 'page' : undefined}
              >
                {item.name}
              </a>
            ))}
          </nav>
          <p className="about-story">
            By <a href="https://halshin.com/">Hal Shin</a> at{' '}
            <a href="https://overseed.ai/">Overseed AI</a>.
          </p>
        </div>
      </div>
    </main>
  )
}

const credit = 'Created by [Hal Shin](https://halshin.com/) at [Overseed AI](https://overseed.ai/).'
const sceneIndex = scenes
  .map((s) => '- [' + s.name + '](' + pageURL(s.id) + ') — ' + sceneSounds(s.id).join(', '))
  .join('\n')
const guide =
  '# Emberfall\n\n> ' +
  summary +
  '\n\n' +
  credit +
  '\n\n' +
  info +
  '\n\nMotion and audio are generated on the device. Eleven scenes use AI-generated background artwork. Blue Drift and Stardust are drawn in code. Playback uses no recorded audio or video. No account or API key is required.' +
  '\n\n## Scenes\n\n' +
  sceneIndex +
  '\n\n## Visual styles\n\n' +
  Object.values(styles).join(', ') +
  '\n\n## Sounds\n\n' +
  Object.values(sounds).join(', ') +
  '\n\n## Using Emberfall\n\n- [Open the player](' +
  origin +
  '/)\n- [About the creator and offline download](' +
  pageURL('about') +
  ')\n- [Scene and sound catalog](' +
  origin +
  '/catalog.json)' +
  '\n\n## Links for agents\n\nEach catalog entry includes a scene link and a default mix link. Open either silently. The listener chooses when to start sound. Where WebMCP is available, list_emberfall_scenes returns this catalog and create_emberfall_mix_link builds a custom URL. Neither tool accesses saved mixes.' +
  '\n\nFor a custom URL, append #scene/style/strength-brightness/layers to the scene URL. Use the IDs from the catalog. Strength and layer levels are whole percentages from 0 to 100. Brightness ranges from 15 to 100. Separate up to six distinct sound IDs with dots, each followed by its level, or use silent. For example, [rain on glass with occasional cups](' +
  origin +
  pagePath('cafe') +
  '#cafe/wood/65-100/window40.cups10).'
function markdown(id: PageId) {
  if (id === 'home') return guide
  if (id === 'about')
    return (
      '# About Emberfall\n\n' +
      story.join('\n\n') +
      '\n\n' +
      credit +
      '\n\n' +
      profiles.map(([, label, url]) => '- [' + label + '](' + url + ')').join('\n') +
      '\n\n[Open About for the offline download](' +
      pageURL(id) +
      ').'
    )
  const s = sceneById(id)
  return (
    '# ' +
    s.name +
    ' · Emberfall\n\n' +
    pageDetails(id, origin).description +
    '\n\n[Open ' +
    s.name +
    '](' +
    pageURL(id) +
    ')\n\n## Default sounds\n\n' +
    sceneSounds(id).join(', ') +
    '\n\n## Listening\n\n' +
    info +
    ' ' +
    s.hint +
    ' Adjust “' +
    s.effect +
    '” in the visual style menu.\n\n[All scenes](' +
    origin +
    '/index.md) · [About](' +
    pageURL('about') +
    ')'
  )
}

for (const id of pageIds) {
  // Only this single-process build shares its initial snapshot. Reset both
  // route-specific values before every synchronous server render.
  Object.assign(usePlayer.getInitialState(), {
    scene: id === 'home' || id === 'about' ? 'alpine' : id,
    panel: id === 'about' ? 'about' : null,
  })
  const app = renderToString(<App />)
  const reading =
    id === 'about'
      ? '<style>.about-page button{display:none}</style>'
      : '<style>#root{display:none}</style>' + renderToStaticMarkup(<ReadingView id={id} />)
  const html = template
    .replace(/<meta name="description" [^>]*>/, '')
    .replace(/<title>.*?<\/title>/, () => head(id))
    .replace(/<div id="root"><\/div>/, () => '<div id="root" data-page="' + id + '">' + app + '</div>')
    .replace(/<noscript>.*?<\/noscript>/, () => '<noscript>' + reading + '</noscript>')
  if (!html.includes('data-page=') || !html.includes('page-schema') || !html.includes(reading))
    throw Error('Unexpected Vite document structure')
  write(id === 'home' ? 'index.html' : pagePath(id) + '.html', html)
  write(markdownPath(id), markdown(id))
}

const catalog = publicCatalog(origin)
write('/catalog.json', JSON.stringify(catalog, null, 2))
write(
  '/.well-known/ard.json',
  JSON.stringify(
    {
      entries: [
        {
          identifier: 'urn:air:overseed:emberfall:catalog',
          displayName: 'Emberfall scene and sound catalog',
          type: 'application/json',
          url: origin + '/catalog.json',
          description:
            'List the scenes, styles, sound layers, and links that open Emberfall mixes in a browser.',
          representativeQueries: [
            'Which Emberfall scenes have a crackling fire?',
            'Open a quiet library with turning pages.',
            'Find a rainy coffee shop soundscape.',
          ],
        },
      ],
    },
    null,
    2,
  ),
)
write(
  'llms.txt',
  '# Emberfall\n\n> ' +
    summary +
    '\n\n' +
    credit +
    '\n\n## Resources\n\n- [Player guide](' +
    origin +
    '/index.md) — How playback, local generation and sound mixing work.\n- [Catalog](' +
    origin +
    '/catalog.json) — Scene IDs, default layers, visual styles and direct mix links.\n- [About](' +
    origin +
    '/about.md) — Generative digital art, how the neural network guides motion and sound, and creator credits.' +
    '\n\n## Scenes\n\n' +
    scenes
      .map(
        (s) =>
          '- [' + s.name + '](' + origin + markdownPath(s.id) + ') — ' + sceneSounds(s.id).join(', '),
      )
      .join('\n'),
)
write(
  'robots.txt',
  'User-agent: *\nAllow: /\nDisallow: /Emberfall.html\n\nSitemap: ' + origin + '/sitemap.xml',
)
write(
  'sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    pageIds.map((id) => '  <url><loc>' + escape(pageURL(id)) + '</loc></url>').join('\n') +
    '\n</urlset>',
)
write(
  '404.html',
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Scene not found · Emberfall</title><style>body{background:#0a1422;color:#fffaf2;display:grid;place-items:center;height:100dvh;margin:0;font:1.1rem system-ui}main{padding:2rem}a{color:#ffac6d}h1{font:2.6rem Georgia}</style></head><body><main><h1>Scene not found</h1><a href="/">Explore Emberfall</a></main></body></html>',
)
console.log(
  'Rendered ' + pageIds.length + ' documents, Markdown, catalog and discovery files for ' + origin,
)
