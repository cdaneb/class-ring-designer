import type { Artwork } from './personalization'

// Decode locally and discard the original bytes, metadata and filename.
// Compare the mark with the paper at its edges. Preserve soft contours,
// including dark strokes on transparent backgrounds.
export async function readArtwork(file: File): Promise<Artwork> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('Choose a PNG, JPEG or WebP image.')
  if (file.size > 10 * 1024 * 1024) throw Error('Choose an image smaller than 10 MB.')
  let image: ImageBitmap
  try {
    image = await createImageBitmap(file)
  } catch {
    throw Error('Cannot read this image. Try a PNG, JPEG or WebP file.')
  }
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, 1024 / Math.max(image.width, image.height))
  const w = (canvas.width = Math.max(1, Math.round(image.width * scale)))
  const h = (canvas.height = Math.max(1, Math.round(image.height * scale)))
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, w, h)
  image.close()
  const rgba = ctx.getImageData(0, 0, w, h).data
  const light = new Float32Array(w * h),
    borders: number[] = []
  let transparent = 0
  for (let i = 0; i < w * h; i++) {
    const j = 4 * i
    light[i] = 0.2126 * rgba[j] + 0.7152 * rgba[j + 1] + 0.0722 * rgba[j + 2]
    if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) {
      borders.push(light[i])
      if (rgba[j + 3] < 32) transparent++
    }
  }
  const alpha = transparent > borders.length / 2
  const paper = borders.sort((a, b) => a - b)[borders.length >> 1]
  const ink = new Uint8Array(w * h)
  let x0 = w,
    y0 = h,
    x1 = 0,
    y1 = 0,
    visible = 0
  for (let i = 0; i < w * h; i++) {
    const a = rgba[4 * i + 3]
    const contrast = paper > 128 ? paper - light[i] : light[i] - paper
    const v = alpha ? a : Math.min(1, Math.max(0, (contrast - 16) / 132)) * a
    ink[i] = v
    if (v < 70) continue
    visible++
    x0 = Math.min(x0, i % w)
    x1 = Math.max(x1, i % w)
    y0 = Math.min(y0, Math.floor(i / w))
    y1 = Math.max(y1, Math.floor(i / w))
  }
  if (visible < 12 || x1 - x0 < 2 || y1 - y0 < 2)
    throw Error('No clear design found. Use a dark mark on white or a transparent background.')
  const width = x1 - x0 + 1,
    height = y1 - y0 + 1
  let raw = ''
  for (let y = y0; y <= y1; y++) raw += String.fromCharCode(...ink.subarray(y * w + x0, y * w + x1 + 1))
  return { width, height, mask: btoa(raw) }
}

// A preview photo is re-encoded locally. The 5:7 crop matches the frame insert.
export async function readFramePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10485760)
    throw Error('Choose a PNG, JPEG or WebP up to 10 MB.')
  const img = await createImageBitmap(file)
  const c = document.createElement('canvas')
  c.width = 600
  c.height = 840
  const ctx = c.getContext('2d')!
  const s = Math.max(c.width / img.width, c.height / img.height)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    img,
    (c.width - img.width * s) / 2,
    (c.height - img.height * s) / 2,
    img.width * s,
    img.height * s,
  )
  img.close()
  return c.toDataURL('image/jpeg', 0.92)
}
