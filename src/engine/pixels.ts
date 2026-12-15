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
  // Browsers may first round the layout box to a whole CSS pixel, then
  // composite it at the display scale. Cover the viewport with complete
  // cells on both grids. Up to four extra cells cover all quarter steps
  // through 1.5x, plus the common 2x and 3x phone scales.
  function cover(span: number) {
    const min = Math.ceil((span * density) / pitch)
    for (let cells = min; cells < min + 5; cells++) {
      const css = (cells * pitch) / density
      if (Math.abs(css - Math.round(css)) < 0.001) return cells
    }
    return min
  }
  const cellsX = cover(width)
  const cellsY = cover(height)
  return {
    width: cellsX,
    height: cellsY,
    cssWidth: (cellsX * pitch) / density,
    cssHeight: (cellsY * pitch) / density,
  }
}
