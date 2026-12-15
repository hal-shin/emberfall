export const pixelSizes = ['Fine', 'Classic', 'Chunky'] as const
export type PixelSize = (typeof pixelSizes)[number]

// Pick a whole number of physical pixels per cell. A fractional enlargement
// lets the compositor soften edges on some displays, particularly at HiDPI.
export function pixelGrid(width: number, height: number, density: number, size: PixelSize) {
  const long = Math.max(width, height)
  const at = (detail: number, min: number) => Math.round(Math.max(min, long / detail) * density)
  const fine = Math.max(1, at(940, 1.35))
  const classic = Math.max(fine + 1, at(600, 2))
  const chunky = Math.max(classic + 1, at(384, 3))
  const pitch = size === 'Chunky' ? chunky : size === 'Classic' ? classic : fine
  const cellsX = Math.ceil((width * density) / pitch)
  const cellsY = Math.ceil((height * density) / pitch)
  return {
    width: cellsX,
    height: cellsY,
    cssWidth: (cellsX * pitch) / density,
    cssHeight: (cellsY * pitch) / density,
  }
}
