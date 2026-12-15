import { sceneIds, soundIds, styleIds, type SceneId, type SoundId, type Style } from './catalog.ts'
import { defaults, get, maxLayers, set, usePlayer, type Layer, type Recipe } from './state.ts'
import { pixelSizes } from './engine/pixels.ts'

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

export function openMixLink() {
  const link = parseMixHash(location.hash)
  if (!link) {
    if (get().linked) set({ linked: null })
    return
  }
  const { scene, style, recipe } = link
  set({ scene, style, linked: recipe, panel: null, hidden: get().mode === 'asleep' })
}

// Edits stay in the shared URL for this visit. Leaving the mix returns to
// the device's normal sound settings. Save mix can keep it permanently.
export function listenForMixLinks() {
  window.addEventListener('hashchange', openMixLink)
  const stop = usePlayer.subscribe(({ scene, style, linked }, prev) => {
    if (!prev.linked || (linked === prev.linked && prev.style === style)) return
    const hash = linked ? mixHash({ scene, style, recipe: linked }) : ''
    if (location.hash === hash || !parseMixHash(location.hash)) return
    try {
      history.replaceState(history.state, '', location.pathname + location.search + hash)
    } catch {
      // A sandboxed or file: document may block URL changes.
    }
  })
  return () => {
    stop()
    window.removeEventListener('hashchange', openMixLink)
  }
}
