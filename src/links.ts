import { sceneIds, soundIds, styleIds, type SceneId, type SoundId, type Style } from './catalog.ts'
import { defaults, get, maxLayers, set, usePlayer, type Layer, type Recipe } from './state.ts'
import { pixelSizes } from './engine/pixels.ts'
import { pageAt, pagePath, syncMetadata } from './pages.ts'
import { portable } from './assets.ts'

type MixLink = { scene: SceneId; style: Style; recipe: Recipe }
const pct = (value: number) => Math.round(100 * value)

// Only the picture and its layers travel. The fragment stays out of the HTTP
// request and contains no library names, random seeds, timers or device volume.
export function mixHash({ scene, style, recipe }: MixLink) {
  const layers = recipe.layers.map(({ id, level, muted }) => id + pct(level) + (muted ? 'm' : ''))
  const size =
    style === 'pixel' && recipe.pixelSize ? '-' + (pixelSizes.indexOf(recipe.pixelSize) + 1) : ''
  const controls = pct(recipe.strength) + '-' + pct(recipe.brightness) + size
  return '#' + [scene, style, controls, layers.join('.') || 'silent'].join('/')
}

export function parseMixHash(hash: string): MixLink | null {
  if (!hash.startsWith('#') || hash.length > 180) return null
  const parts = hash.slice(1).split('/')
  const scene = sceneIds.find((id) => id === parts[0])
  const style = styleIds.find((id) => id === (parts[1] ?? 'natural'))
  if (!scene || !style) return null
  if (parts.length <= 2) return { scene, style, recipe: defaults(scene) }
  const controls = /^(\d{1,3})-(\d{1,3})(?:-([123]))?$/.exec(parts[2])
  if (parts.length !== 4 || !controls) return null
  if (controls[3] && style !== 'pixel') return null
  const pixelSize = pixelSizes[Number(controls[3]) - 1]
  const strength = Number(controls[1]) / 100
  const brightness = Number(controls[2]) / 100
  if (strength > 1 || brightness < 0.15 || brightness > 1) return null
  const layers: Layer[] = []
  const tracks = parts[3] === 'silent' ? [] : parts[3].split('.')
  if (tracks.length > maxLayers) return null
  for (const track of tracks) {
    const match = /^([a-z]+)(\d{1,3})(m?)$/.exec(track)
    if (!match) return null
    const id = match[1] as SoundId
    const level = Number(match[2]) / 100
    if (!soundIds.includes(id) || layers.some((layer) => layer.id === id) || level > 1) return null
    layers.push({ id, level, muted: match[3] === 'm' })
  }
  return { scene, style, recipe: { strength, brightness, layers, ...(pixelSize && { pixelSize }) } }
}

export const aboutHref = () => (portable ? '#about' : '/about')
export const sceneHref = (id: SceneId) => (portable ? '#' + id : pagePath(id))
const isAbout = () =>
  location.hash === '#about' || (location.protocol !== 'file:' && /^\/about\/?$/.test(location.pathname))

export function openLocation(previousMix?: string) {
  if (isAbout()) {
    if (get().mode !== 'asleep') set({ panel: 'about', hidden: false })
    return
  }
  if (get().panel === 'about') set({ panel: null })
  // Returning from About should leave the running mix and any newly opened
  // guide alone. Browsers can send both events for one history traversal.
  if (location.hash === previousMix) return
  const link = parseMixHash(location.hash)
  if (!link) {
    const page = pageAt(location.pathname)
    if (page && page !== 'home' && page !== 'about') set({ scene: page, linked: null })
    else if (get().linked) set({ linked: null })
    return
  }
  const { scene, style, recipe } = link
  set({ scene, style, linked: recipe, panel: null, hidden: get().mode === 'asleep' })
}

// About shares the running player. The previous history entry keeps the exact
// mix URL, including any edits. A direct visit has no player entry to go back to.
function syncAbout(open: boolean) {
  if (open === isAbout()) return
  const file = location.protocol === 'file:'
  try {
    if (open) {
      history.pushState({ fromEmberfall: true }, '', aboutHref())
    } else if (history.state?.fromEmberfall) {
      history.back()
    } else {
      history.replaceState(null, '', file ? location.href.split('#')[0] : '/')
    }
  } catch {
    // Sandboxed documents may disallow history changes. The page still works.
  }
}

// Edits stay in the shared URL for this visit. Leaving the mix returns to
// the device's normal sound settings. Save mix can keep it permanently.
export function listenForNavigation() {
  let playerHash = isAbout() ? '' : location.hash
  function updateHead() {
    syncMetadata(get().panel === 'about' ? 'about' : (pageAt(location.pathname) ?? 'home'))
  }
  updateHead()
  function navigate() {
    openLocation(playerHash)
    if (!isAbout()) playerHash = location.hash
    updateHead()
  }
  window.addEventListener('popstate', navigate)
  window.addEventListener('hashchange', navigate)
  const stop = usePlayer.subscribe(({ panel, scene, style, linked }, prev) => {
    if ((prev.panel === 'about') !== (panel === 'about')) {
      syncAbout(panel === 'about')
      updateHead()
    }
    // Player navigation should not fill the Back stack during auto-rotation.
    if (prev.scene !== scene && !portable && !linked && panel !== 'about' && !isAbout()) {
      try {
        history.replaceState(history.state, '', pagePath(scene) + location.search)
        playerHash = ''
        updateHead()
      } catch {
        // Embedded players may be denied access to history.
      }
    }
    if (!prev.linked || (linked === prev.linked && prev.style === style)) return
    const hash = linked ? mixHash({ scene, style, recipe: linked }) : ''
    if (location.hash === hash || !parseMixHash(location.hash)) return
    try {
      history.replaceState(history.state, '', location.pathname + location.search + hash)
      playerHash = hash
    } catch {
      // A sandboxed or file: document may block URL changes.
    }
  })
  return () => {
    stop()
    window.removeEventListener('popstate', navigate)
    window.removeEventListener('hashchange', navigate)
  }
}
