import { create } from 'zustand'
import { entryLevel, sceneById, sceneIds, soundIds, styleIds } from './catalog.ts'
import type { Mix, SceneId, SoundId, Style } from './catalog.ts'
import { pixelSizes, type PixelSize } from './engine/pixels.ts'

export type Layer = { id: SoundId; level: number; muted: boolean }
export type Recipe = { layers: Layer[]; strength: number; brightness: number; pixelSize?: PixelSize }
export type Preset = { id: string; name: string; scene: SceneId; style: Style; recipe: Recipe }
export const maxLayers = 6

export function defaults(scene: SceneId): Recipe {
  const mix: Mix = sceneById(scene).mix
  return {
    layers: (Object.keys(mix) as SoundId[]).map((id) => ({ id, level: mix[id]!, muted: false })),
    strength: 0.65,
    brightness: 1,
  }
}

export function levels(layers: Layer[]): Required<Mix> {
  const result = Object.fromEntries(soundIds.map((id) => [id, 0])) as Required<Mix>
  for (const layer of layers) result[layer.id] = layer.muted ? 0 : layer.level
  return result
}

type Settings = {
  scene: SceneId
  style: Style
  mixes: Partial<Record<SceneId, Recipe>>
  sharedLayers: Layer[] | null
  favorites: SceneId[]
  presets: Preset[]
  volume: number
  muted: boolean
  burnDown: boolean
  keepAwake: boolean
  freeze: boolean
  shortcuts: boolean
}
export type Panel = 'mix' | 'style' | 'timer' | 'library' | 'help' | 'about'
export type Timer = { start: number; end: number }
type Session = {
  linked: Recipe | null
  panel: Panel | null
  solo: SoundId | null
  mode: 'preview' | 'playing' | 'paused' | 'asleep'
  timer: Timer | null
  hidden: boolean
  browsing: boolean
  fullScreen: boolean
  reduced: boolean
  allowMotion: boolean
  rotate: number
  message: string
}
const initial: Settings = {
  scene: 'alpine',
  style: 'natural',
  mixes: {},
  sharedLayers: null,
  favorites: [],
  presets: [],
  volume: 0.56,
  muted: false,
  burnDown: true,
  keepAwake: true,
  freeze: false,
  shortcuts: true,
}
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(n, max))
const unit = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value) : fallback
const storageKey = 'emberfall:settings:v1'
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
function validRecipe(value: unknown): Recipe | undefined {
  if (!isObject(value) || !Array.isArray(value.layers)) return
  const layers: Layer[] = []
  for (const item of value.layers) {
    if (!isObject(item)) continue
    const id = item.id as SoundId
    if (soundIds.includes(id) && !layers.some((l) => l.id === id))
      layers.push({ id, level: unit(item.level, entryLevel[id]), muted: item.muted === true })
    if (layers.length === maxLayers) break
  }
  return {
    layers,
    strength: unit(value.strength, 0.65),
    brightness: Math.max(0.15, unit(value.brightness, 1)),
    ...(pixelSizes.includes(value.pixelSize as PixelSize) && {
      pixelSize: value.pixelSize as PixelSize,
    }),
  }
}

// A visual edit used to save a copy of the factory sound levels. Upgrade only
// an exact, unmuted copy from that release. Named mixes, shared layers, links
// and every user-adjusted recipe keep their original values.
const oldDefaults: Partial<Record<SceneId, Mix>> = {
  alpine: { fire: 0.85, crickets: 0.22, wind: 0.27 },
  tokyo: { rain: 0.62, city: 0.53, thunder: 0.21 },
  hearth: { fire: 0.91, brown: 0.19 },
  coast: { waves: 0.7, wind: 0.32 },
  forest: { stream: 0.66, birds: 0.34, wind: 0.26 },
  aurora: { wind: 0.39, drone: 0.62, pink: 0.04 },
  sakura: { birds: 0.44, chimes: 0.26, stream: 0.59 },
  snow: { wind: 0.49, fire: 0.65, pink: 0.05 },
  jellies: { brown: 0.58, waves: 0.24, drone: 0.54 },
  galaxy: { drone: 0.69, brown: 0.16, chimes: 0.15 },
}
function upgradeLayers(scene: SceneId, recipe: Recipe) {
  const old = oldDefaults[scene]
  if (!old) return recipe
  const names = Object.keys(old)
  if (
    recipe.layers.length === names.length &&
    recipe.layers.every(({ id, level, muted }, i) => !muted && id === names[i] && level === old[id])
  )
    return { ...recipe, layers: defaults(scene).layers }
  return recipe
}

export function parseSettings(json: string | null): Settings {
  try {
    const raw: unknown = json && JSON.parse(json)
    if (!isObject(raw)) return initial
    const result: Settings = { ...initial, mixes: {}, presets: [] }
    if (sceneIds.includes(raw.scene as SceneId)) result.scene = raw.scene as SceneId
    if (styleIds.includes(raw.style as Style)) result.style = raw.style as Style
    const sharedRecipe = validRecipe({ layers: raw.sharedLayers })
    if (sharedRecipe) result.sharedLayers = sharedRecipe.layers
    if (isObject(raw.mixes)) {
      for (const key of sceneIds) {
        const recipe = validRecipe(raw.mixes[key])
        if (recipe)
          result.mixes[key] = raw.mixVersion === undefined ? upgradeLayers(key, recipe) : recipe
      }
    }
    if (Array.isArray(raw.presets)) {
      for (const preset of raw.presets) {
        if (
          !isObject(preset) ||
          typeof preset.id !== 'string' ||
          typeof preset.name !== 'string' ||
          !sceneIds.includes(preset.scene as SceneId) ||
          !styleIds.includes(preset.style as Style)
        )
          continue
        const recipe = validRecipe(preset.recipe)
        if (recipe && !result.presets.some((p) => p.id === preset.id))
          result.presets.push({
            id: preset.id,
            name: preset.name.slice(0, 48),
            scene: preset.scene as SceneId,
            style: preset.style as Style,
            recipe,
          })
      }
    }
    const favorites = raw.favorites
    if (Array.isArray(favorites)) result.favorites = sceneIds.filter((id) => favorites.includes(id))
    result.volume = unit(raw.volume, initial.volume)
    result.muted = raw.muted === true
    result.burnDown = raw.burnDown !== false
    result.keepAwake = raw.keepAwake !== false
    result.freeze = raw.freeze === true
    result.shortcuts = raw.shortcuts !== false
    return result
  } catch {
    return initial
  }
}

export function readSettings() {
  try {
    return parseSettings(localStorage.getItem(storageKey))
  } catch {
    return initial
  }
}
// React hydrates the static snapshot first. The live store is restored from
// the listener's settings before effects (including the renderer) run.
const page = typeof document === 'undefined' ? null : document.getElementById('root')?.dataset.page
export const usePlayer = create<Settings & Session>(() => ({
  ...initial,
  scene: sceneIds.find((id) => id === page) ?? initial.scene,
  linked: null,
  panel: page === 'about' ? 'about' : null,
  solo: null,
  timer: null,
  mode: 'preview',
  hidden: false,
  browsing: false,
  fullScreen: false,
  reduced: false,
  allowMotion: false,
  rotate: 0,
  message: '',
}))
export const get = usePlayer.getState
export const set = usePlayer.setState
export const motionPaused = (state: Settings & Session) =>
  state.mode === 'paused' ||
  state.mode === 'asleep' ||
  state.freeze ||
  (state.reduced && !state.allowMotion)

// Starting motion against a system preference is an explicit, per-visit choice.
export function toggleMotion() {
  const state = get()
  const resume = motionPaused(state)
  set({
    mode: state.mode === 'paused' ? 'preview' : state.mode,
    freeze: !resume,
    allowMotion: resume && state.reduced,
  })
}
const recipes = Object.fromEntries(sceneIds.map((id) => [id, defaults(id)])) as Record<SceneId, Recipe>
type MixState = Settings & Pick<Session, 'linked'>
export const sceneMix = (state: MixState) =>
  state.linked ?? state.mixes[state.scene] ?? recipes[state.scene]
export function activeMix(state: MixState) {
  const local = sceneMix(state)
  return state.sharedLayers && !state.linked ? { ...local, layers: state.sharedLayers } : local
}

// Solo is only for listening. Saving, sharing and switching scenes always
// operate on the intact mix, including the listener's individual mutes.
export function listeningLayers(state: MixState & Pick<Session, 'solo' | 'panel'>) {
  const { layers } = activeMix(state)
  if (!state.solo || state.panel !== 'mix') return layers
  const selected = layers.find((layer) => layer.id === state.solo)
  return selected && !selected.muted && selected.level > 0 ? [selected] : layers
}

export function carrySounds(enabled: boolean) {
  const state = get()
  const sharedLayers = enabled ? activeMix(state).layers : null
  if (!state.linked) return set({ sharedLayers })
  const { strength, brightness, pixelSize } = state.linked
  const local = state.mixes[state.scene] ?? recipes[state.scene]
  set({
    sharedLayers,
    linked: null,
    mixes: { ...state.mixes, [state.scene]: { ...local, strength, brightness, pixelSize } },
  })
}

// Keep local sound recipes intact when the listener carries a common mix
// through the gallery. Visual settings always belong to their own scene.
export function updateMix(patch: Partial<Recipe>) {
  const state = get()
  if (state.linked) return set({ linked: { ...state.linked, ...patch } })
  if (state.sharedLayers && patch.layers) {
    const { layers, ...visuals } = patch
    set({
      sharedLayers: layers,
      ...(Object.keys(visuals).length && {
        mixes: { ...state.mixes, [state.scene]: { ...sceneMix(state), ...visuals } },
      }),
    })
    return
  }
  set({ mixes: { ...state.mixes, [state.scene]: { ...sceneMix(state), ...patch } } })
}

export function persistSettings() {
  let timeout: ReturnType<typeof setTimeout> | undefined
  const keys = Object.keys(initial) as (keyof Settings)[]
  function write() {
    if (!timeout) return
    clearTimeout(timeout)
    timeout = undefined
    const state = get()
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ mixVersion: 2, ...Object.fromEntries(keys.map((key) => [key, state[key]])) }),
      )
    } catch {
      notify('Storage is unavailable. Changes will last for this visit.')
    }
  }
  const unsubscribe = usePlayer.subscribe((state, prev) => {
    if (keys.some((key) => state[key] !== prev[key])) {
      clearTimeout(timeout)
      timeout = setTimeout(write, 125)
    }
  })
  window.addEventListener('pagehide', write)
  return () => {
    write()
    unsubscribe()
    window.removeEventListener('pagehide', write)
  }
}

let toast: ReturnType<typeof setTimeout>
export function notify(message: string) {
  clearTimeout(toast)
  set({ message })
  toast = setTimeout(() => set({ message: '' }), 2800)
}

export function toggleFavorite(scene = get().scene) {
  const { favorites } = get()
  const saved = favorites.includes(scene)
  set({ favorites: saved ? favorites.filter((s) => s !== scene) : [...favorites, scene] })
  notify(saved ? 'Removed from favorites' : 'Added to favorites')
}

export function sleepProgress(timer: Timer | null, burnDown: boolean, now: number) {
  if (!timer) return { sound: 1, effect: 1, light: 1 }
  const left = timer.end - now
  const full = timer.end - timer.start
  return {
    sound: clamp(left / (burnDown ? Math.min(60_000, full / 3) : 1000)),
    effect: burnDown ? clamp(left / Math.min(600_000, full / 2)) : 1,
    light: clamp(left / (burnDown ? Math.min(90_000, full / 3) : 1500)),
  }
}
