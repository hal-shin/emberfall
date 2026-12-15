import type { SceneId, Style } from '../catalog.ts'

export type Anchor = [number, number, number, number]

// Measured against the un-cropped paintings. The code and software renderers
// use the same spine, coffee surface, and inner edges of the carriage window.
const windows: Partial<Record<Style, Anchor>> = {
  oil: [0.186, 0.176, 0.618, 0.462],
  pixel: [0.187, 0.176, 0.617, 0.452],
  wood: [0.184, 0.174, 0.623, 0.47],
  wash: [0.188, 0.176, 0.615, 0.462],
  paper: [0.188, 0.166, 0.62, 0.469],
  neon: [0.181, 0.171, 0.629, 0.467],
  glass: [0.187, 0.176, 0.616, 0.457],
}

export function roomAnchor(id: SceneId, tall: boolean, style: Style): Anchor | null {
  if (id === 'train') {
    if (tall)
      return [
        0.189,
        0.242,
        0.62,
        style === 'pixel' || style === 'natural' || style === 'oil' || style === 'noir' ? 0.191 : 0.197,
      ]
    return windows[style] ?? [0.187, 0.175, 0.618, 0.452]
  }
  if (id === 'cafe') return tall ? [0.533, 0.43, 0.073, 0.165] : [0.5, 0.581, 0.078, 0.31]
  if (id === 'library') return tall ? [0.503, 0.482, 0.151, 0.022] : [0.51, 0.652, 0.142, 0.06]
  return null
}

export const turnSeconds = 1.24
