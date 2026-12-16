import {
  entryLevel,
  poster,
  sceneIds,
  sceneById,
  scenes,
  soundIds,
  sounds,
  styles,
  styleIds,
} from './catalog.ts'
import { markdownPath, pagePath, listeningNotes, summary } from './pages.ts'
import { defaults, maxLayers, type Layer } from './state.ts'
import { mixHash } from './links.ts'

// The build and browser tools expose the same public data. Neither needs the
// active player, storage, URL fragments, saved mixes or the audio context.
export const playback =
  'Press Play with sound to listen. Mix up to ' +
  maxLayers +
  ' layers in Sounds. Use the visual style menu to change the artwork and brightness. Pause motion keeps the sound playing. Sleep timer fades the scene to black and silence.'

export function publicCatalog(origin: string) {
  return {
    name: 'Emberfall',
    url: origin + '/',
    description: summary,
    about: origin + pagePath('about'),
    creator: { name: 'Hal Shin', url: 'https://halshin.com/' },
    publisher: { name: 'Overseed AI', url: 'https://overseed.ai/' },
    playback,
    maxLayers,
    styles,
    sounds,
    scenes: scenes.map((s) => {
      const url = origin + pagePath(s.id)
      const recipe = defaults(s.id)
      return {
        id: s.id,
        name: s.name,
        url,
        markdown: origin + markdownPath(s.id),
        description: listeningNotes[s.id],
        image: origin + poster(s.id, 'natural'),
        action: s.hint,
        control: s.effect,
        layers: recipe.layers,
        defaultMixURL: url + mixHash({ scene: s.id, style: 'natural', recipe }),
      }
    }),
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function mixLink(origin: string, params: unknown) {
  if (!record(params)) throw new TypeError('Supply an Emberfall scene ID.')
  const scene = sceneIds.find((id) => id === params.scene)
  const style = styleIds.find((id) => id === (params.style === undefined ? 'natural' : params.style))
  if (!scene || !style) throw new TypeError('Choose scene and style IDs from list_emberfall_scenes.')
  const recipe = defaults(scene)
  if (params.layers !== undefined) {
    if (!Array.isArray(params.layers) || params.layers.length > maxLayers)
      throw new TypeError('Choose up to ' + maxLayers + ' sounds.')
    const layers: Layer[] = []
    for (const item of params.layers) {
      const id = record(item) && soundIds.find((id) => id === item.sound)
      if (!id || layers.some((l) => l.id === id))
        throw new TypeError('Choose distinct sound IDs from list_emberfall_scenes.')
      const pct = item.level
      if (
        pct !== undefined &&
        (typeof pct !== 'number' || !Number.isInteger(pct) || pct < 0 || pct > 100)
      )
        throw new TypeError('Use whole percentages from 0 to 100.')
      layers.push({ id, level: pct === undefined ? entryLevel[id] : pct / 100, muted: false })
    }
    recipe.layers = layers
  }
  return {
    scene: sceneById(scene).name,
    style: styles[style],
    url: origin + pagePath(scene) + mixHash({ scene, style, recipe }),
    layers: recipe.layers.map(({ id, level }) => ({ sound: id, percent: Math.round(100 * level) })),
    playback: 'Opening this link is silent. The listener controls playback and volume.',
  }
}

type Tool = {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations: { readOnlyHint: true }
  execute: (input: unknown) => Promise<string>
}
type ModelContext = { registerTool: (tool: Tool) => void | Promise<void> }

// WebMCP is optional. Ordinary browsers and the offline file make no extra
// requests. Evolving or disabled implementations must never block playback.
export async function registerTools(doc: Document & { modelContext?: ModelContext }, origin: string) {
  let context: ModelContext | undefined
  try {
    context = doc.modelContext
    if (!context?.registerTool) return
  } catch {
    // A permissions policy can deny access to the interface.
    return
  }
  const tools: Tool[] = [
    {
      name: 'list_emberfall_scenes',
      description:
        'Look up Emberfall ambient scenes, themes, art styles, synthesized sounds, default levels (0–1) and listening links.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async () => JSON.stringify(publicCatalog(origin)),
    },
    {
      name: 'create_emberfall_mix_link',
      description:
        'Build a shareable Emberfall link for a scene and optional custom sounds. This leaves playback and saved settings unchanged.',
      inputSchema: {
        type: 'object',
        required: ['scene'],
        additionalProperties: false,
        properties: {
          scene: { type: 'string', enum: sceneIds, description: 'Scene ID from list_emberfall_scenes.' },
          style: { type: 'string', enum: styleIds, description: 'Art style ID. Defaults to natural.' },
          layers: {
            type: 'array',
            maxItems: maxLayers,
            description: 'Distinct sounds. Omit to use the scene mix or use an empty list for silence.',
            items: {
              type: 'object',
              required: ['sound'],
              additionalProperties: false,
              properties: {
                sound: { type: 'string', enum: soundIds },
                level: {
                  type: 'integer',
                  minimum: 0,
                  maximum: 100,
                  description: 'Volume percentage. Omit for the gentle starting level.',
                },
              },
            },
          },
        },
      },
      annotations: { readOnlyHint: true },
      execute: async (input) => JSON.stringify(mixLink(origin, input)),
    },
  ]
  await Promise.allSettled(tools.map(async (tool) => context.registerTool(tool)))
}
