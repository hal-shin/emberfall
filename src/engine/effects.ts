import type { SceneId } from '../catalog.ts'

// Positions are in the same normalized artwork coordinates as Motion.interact.
// Alternate actions are for scenes where a tap on the sky, glass or water has
// a different effect from a tap on the foreground subject.
type Effect = readonly [label: string, x: number, y: number, portraitY?: number]
export const effects: Record<SceneId, readonly Effect[]> = {
  alpine: [
    ['Stoke the fire', 0.5, 0.57, 0.46],
    ['Send a shooting star', 0.48, 0.1],
  ],
  hearth: [['Stoke the fire', 0.5, 0.57]],
  tokyo: [['Call a train', 0.4, 0.48]],
  library: [['Turn a page', 0.5, 0.68, 0.49]],
  cafe: [
    ['Stir the steam', 0.52, 0.66, 0.46],
    ['Trace a raindrop', 0.72, 0.28, 0.24],
  ],
  train: [['Cross a bridge', 0.5, 0.4, 0.34]],
  coast: [['Ripple the sea', 0.5, 0.58]],
  forest: [
    ['Shake the leaves', 0.49, 0.33],
    ['Ripple the pool', 0.48, 0.73],
  ],
  aurora: [['Send a shooting star', 0.5, 0.2]],
  sakura: [
    ['Release petals', 0.48, 0.33],
    ['Ripple the pond', 0.5, 0.74],
  ],
  snow: [['Stir up snow', 0.55, 0.45]],
  jellies: [['Light up plankton', 0.49, 0.46]],
  galaxy: [['Send a shooting star', 0.49, 0.24]],
}

export function triggerEffect(index: number) {
  window.dispatchEvent(new CustomEvent('emberfall-effect', { detail: index }))
}
