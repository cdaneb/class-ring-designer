// Numerical shoulder relief, shared between the worker and the fallback.
export const RELIEF_DEPTH = 0.225
export interface DieInput {
  width: number
  height: number
  pixels: Uint8Array
  spans: Float64Array
}
function smoothstep(value: number, min: number, max: number) {
  const t = Math.min(1, Math.max(0, (value - min) / (max - min)))
  return t * t * (3 - 2 * t)
}
export function bakeDetail({ width, height, pixels, spans }: DieInput) {
  // Bake the visible sky at each sample. Pad with the height of the frame
  // so even the outermost texels catch the shadows of the rim and rails.
  const stride = width
  const padding = 24,
    pitch = width + padding * 2
  const elevations = new Uint8Array(pitch * (height + 2 * padding)).fill(224)
  for (let y = 0; y < height; ++y) {
    const start = (y + padding) * pitch + padding
    for (let x = 0; x < width; ++x) elevations[start + x] = pixels[y * stride + x]
  }
  const offsets = [-pitch - 1, -pitch, 1 - pitch, 1, pitch + 1, pitch, pitch - 1, -1]
  const weights = [0.21, 0.19, 0.14, 0.09, 0.06, 0.07, 0.09, 0.15]
  const slopes = new Float32Array(8)
  // Encode tangent normal XY in RG, light access in B, exposed metal in A.
  // The horizontally compressed lower shank needs a larger dH/dX scale.
  const data = new Uint8Array(pixels.length * 4)
  for (let y = 0; y < height; ++y) {
    const span = spans[y]
    const du = span / width,
      dv = 18.5 / height
    const sx = 0.13 / (2 * 255 * du)
    const sy = 0.13 / (2 * 255 * dv)
    for (let d = 0; d < 8; ++d) {
      const distance = d % 2 === 0 ? Math.hypot(du, dv) : d === 1 || d === 5 ? dv : du
      slopes[d] = RELIEF_DEPTH / (255 * distance)
    }
    for (let x = 0; x < width; ++x) {
      const index = y * width + x
      const offset = index * 4
      const dx = x === 0 || x === width - 1 ? 0 : (pixels[index - 1] - pixels[index + 1]) * sx
      const dy = y === 0 || y === height - 1 ? 0 : (pixels[index + stride] - pixels[index - stride]) * sy
      const scale = 127.5 / Math.sqrt(dx * dx + dy * dy + 1)
      data[offset] = Math.round(127.5 + dx * scale)
      data[offset + 1] = Math.round(127.5 + dy * scale)
      let occlusion = 0
      const elevation = pixels[index]
      const i = (y + padding) * pitch + x + padding
      // Eight directional horizons, weighted toward the upper softboxes.
      // Increasing steps approximate the spread of nearby light sources.
      for (let d = 0; d < 8 && elevation < 242; ++d) {
        const k = offsets[d]
        const slope = Math.max(
          0,
          (elevations[i + 2 * k] - elevation) / 2,
          (elevations[i + 4 * k] - elevation) / 4,
          (elevations[i + 7 * k] - elevation) / 7,
          (elevations[i + 11 * k] - elevation) / 11,
          (elevations[i + 17 * k] - elevation) / 17,
          (elevations[i + 24 * k] - elevation) / 24,
        )
        const horizon = slope * slopes[d]
        occlusion += (weights[d] * horizon) / Math.sqrt(1 + horizon * horizon)
      }
      data[offset + 2] = Math.round(255 * Math.exp(-2.65 * occlusion))
      data[offset + 3] = Math.round(255 * smoothstep(elevation, 36, 173))
    }
  }
  return data
}
