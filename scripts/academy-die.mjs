// Rebuild the Academy-side die. Run with the Vite dev server started.
// Hand-drawn tooling in a front elevation. Each level is a height, never
// a sample of photographed brightness. No source photo is needed at runtime.
import { chromium } from 'playwright'
import { writeFile } from 'node:fs/promises'
import { deflateSync, crc32 } from 'node:zlib'

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(new URL('src/model/body.ts', process.env.BASE_URL ?? 'http://127.0.0.1:5175/').href)
  const { w, h, data } = await page.evaluate(async () => {
    const { shoulderPoint } = await import('/src/model/body.ts')
    const slab = document.createElement('canvas')
    const scale = 5
    slab.width = 360 * scale
    slab.height = 460 * scale
    const ctx = slab.getContext('2d')
    ctx.scale(scale, scale)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    const z = (n) => (typeof n === 'number' ? 'rgb(' + n + ' ' + n + ' ' + n + ')' : n)
    function stroke(d, r = 2, v = 235) {
      ctx.lineWidth = r
      ctx.strokeStyle = z(v)
      ctx.stroke(typeof d === 'string' ? new Path2D(d) : d)
    }
    function plate(d, v = 215, cut = 2.1, low = 30) {
      const p = typeof d === 'string' ? new Path2D(d) : d
      if (cut) stroke(p, cut * 2, low)
      ctx.fillStyle = z(v)
      ctx.fill(p)
    }
    function fall(x, y, x1, y1, ...values) {
      const grad = ctx.createLinearGradient(x, y, x1, y1)
      values.forEach((v, i) => grad.addColorStop(i / (values.length - 1), z(v)))
      return grad
    }
    function pair(draw) {
      ctx.save()
      draw()
      ctx.translate(360, 0)
      ctx.scale(-1, 1)
      draw()
      ctx.restore()
    }
    function ellipse(x, y, rx, ry) {
      const p = new Path2D()
      p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      return p
    }
    plate('M0 0H360V460H0Z', 12, 0)
    // Escutcheon with a lined chief and thirteen paly stripes, under the casque.
    const shield = 'M84 248 Q180 257 276 248 L237 399 Q217 421 180 440 Q142 421 123 399Z'
    plate(shield, 191, 3)
    ctx.save()
    ctx.clip(new Path2D(shield))
    plate('M80 251H280V450H80Z', 76, 0)
    for (let y = 255; y < 313; y += 4.6) stroke('M80 ' + y + 'H280', 2.1, 155)
    for (let i = -6; i <= 6; i++) {
      const x = 180 + i * 12
      const top = 315 + Math.abs(i) * 0.1
      const d = 'M' + (x - 5.15) + ' ' + top + 'h10.3V445h-10.3Z'
      plate(
        d,
        i % 2 === 0
          ? fall(x - 5, 0, x + 5, 0, 160, 202, 184, 126)
          : fall(x - 5, 0, x + 5, 0, 115, 146, 103),
        0.9,
        42,
      )
    }
    stroke('M88 313 H271', 4, 193)
    ctx.restore()
    stroke(shield, 3, 230)
    // Curved ribbon backs and tucked ends.
    pair(() => {
      plate(
        'M17 135 Q68 145 120 175 L117 249 L86 259 Q69 267 87 271 L74 285 Q56 283 61 259 Q63 234 38 203 Z',
        32,
        2,
      )
      plate('M53 237Q41 214 60 203L87 214L62 219L85 243Z', 117, 1.8)
      plate('M30 182 Q24 155 54 148 L88 177 Q49 158 38 188Z', 159, 2)
      plate('M64 253 Q73 251 95 256 Q73 259 79 268 Q56 266 64 253', 184, 2)
      // Primary flight feathers taper outwards, with shorter overlapping coverts.
      plate(
        'M5 87 Q58 93 108 91 Q130 93 131 119 Q134 141 160 144 L149 181 Q112 159 82 136 Q49 116 10 119Z',
        147,
        1,
      )
      const feathers = [
        'M117 98 Q81 96 15 90 Q34 108 106 107 Q117 106 117 98Z',
        'M114 105 Q75 111 13 99 Q36 120 98 116 Q111 114 114 105Z',
        'M108 115 Q64 122 14 107 Q32 128 89 127 Q102 124 108 115Z',
        'M100 124 Q52 132 17 118 Q28 143 81 139 Q97 137 100 124Z',
        'M125 100 Q115 96 69 97 Q82 110 108 109 Q122 110 125 100Z',
        'M127 108 Q109 116 79 111 Q90 124 112 122 Q123 121 127 108Z',
        'M128 120 Q116 127 92 125 Q108 139 124 132 Q129 130 128 120Z',
        'M133 130 Q124 139 108 137 Q120 149 132 143 Q137 139 133 130Z',
        'M141 139 Q135 148 120 148 Q133 159 141 152 L149 143Z',
      ]
      feathers.forEach((path, i) => plate(path, i < 4 ? 195 : 217, 1.65, 57))
      for (let i = 0; i < 5; i++) {
        ctx.save()
        ctx.translate(112 + 4 * i, 98 + 10 * i)
        ctx.rotate(-0.24 * i)
        plate('M0 4Q10 -6 16 5 Q12 14 0 4Z', 211, 1, 68)
        ctx.restore()
      }
    })
    // Stroke lettering mapped between the upper and lower Bézier edges.
    const alphabet = {
      A: '00 15 25 40/13 33',
      C: '45 15 04 01 10 40',
      D: '00 05 35 44 41 30 00',
      E: '45 05 00 40/02 32',
      H: '05 00/03 43/45 40',
      I: '25 20/15 35/10 30',
      M: '00 05 22 45 40',
      N: '00 05 40 45',
      O: '10 01 04 15 35 44 41 30 10',
      P: '00 05 35 44 43 32 02',
      R: '00 05 35 44 43 32 02/22 40',
      S: '45 15 04 03 42 41 30 00',
      T: '05 45/25 20',
      U: '05 01 10 30 41 45',
      W: '05 10 23 30 45',
      Y: '05 23 45/23 20',
    }
    function scroll(label, a, b, width) {
      const curve = ([x0, y0, x1, y1, x2, y2, x3, y3], u) => {
        const w = 1 - u
        return [
          x0 * w ** 3 + 3 * x1 * w * w * u + 3 * x2 * w * u * u + x3 * u ** 3,
          y0 * w ** 3 + 3 * y1 * w * w * u + 3 * y2 * w * u * u + y3 * u ** 3,
        ]
      }
      const xy = (u, v) => {
        const top = curve(a, u),
          bottom = curve(b, u)
        return top.map((value, i) => value * v + bottom[i] * (1 - v))
      }
      const border = new Path2D()
      for (let j = 0; j <= 90; j++) border.lineTo(...xy(j / 90, 1))
      for (let j = 90; j >= 0; j--) border.lineTo(...xy(j / 90, 0))
      border.closePath()
      plate(border, 198, 3, 22)
      stroke(border, 1.85, 242)
      const advances = Array.from(label, (l) =>
        l === 'I' ? 0.6 : l === ' ' ? 0.29 : l === 'M' || l === 'W' ? 1.25 : 1,
      )
      const total = advances.reduce((n, x) => n + x, 0)
      let index = 0
      Array.from(label).forEach((letter, k) => {
        const size = advances[k]
        if (letter !== ' ')
          for (const line of alphabet[letter].split('/')) {
            const path = new Path2D()
            for (const [x, y] of line.split(' ')) {
              const inner = {
                'WEST POINT': 0.126,
                COUNTRY: 0.095,
                HONOR: 0.096,
                MDCCCII: 0.096,
                USMA: 0.085,
                DUTY: 0.056,
              }[label]
              const u =
                (a[0] > 180 ? inner : 0.026) +
                ((1 - inner - 0.026) * (index + size * (0.19 + (0.62 * Number(x)) / 4))) / total
              path.lineTo(...xy(u, 0.191 + (0.618 * Number(y)) / 5))
            }
            stroke(path, width, 18)
          }
        index += size
      })
    }
    scroll('COUNTRY', [19, 130, 56, 97, 94, 136, 151, 161], [32, 161, 74, 131, 104, 180, 141, 190], 2.56)
    scroll(
      'WEST POINT',
      [209, 161, 266, 136, 304, 97, 341, 130],
      [219, 190, 256, 180, 286, 131, 328, 161],
      2.42,
    )
    scroll('HONOR', [38, 175, 61, 158, 95, 186, 132, 195], [52, 205, 79, 192, 96, 218, 124, 224], 2.85)
    scroll(
      'MDCCCII',
      [228, 195, 265, 186, 299, 158, 322, 175],
      [236, 224, 264, 218, 281, 192, 308, 205],
      2.48,
    )
    scroll('DUTY', [59, 218, 77, 210, 97, 221, 116, 225], [74, 249, 89, 243, 99, 248, 109, 252], 2.45)
    scroll(
      'USMA',
      [244, 225, 263, 221, 283, 210, 301, 218],
      [251, 252, 261, 248, 271, 243, 286, 249],
      2.45,
    )
    // Tail, thighs, breast and the feet clutching the top of the shield.
    pair(() => {
      for (let i = 0; i < 4; i++) {
        ctx.save()
        ctx.translate(179 - i * 8, 216)
        ctx.rotate(0.08 + i * 0.24)
        plate('M0 0 Q-16 15 -6 49 Q-4 56 3 51 Q10 34 0 0Z', fall(-9, 0, 6, 0, 139, 216, 174), 1.5, 68)
        ctx.restore()
      }
      plate(
        'M142 152Q126 177 137 200L117 225 L132 220 L127 228 L165 225 L180 196 L180 150Z',
        140,
        1.5,
        38,
      )
      for (let i = 0; i < 3; i++) {
        ctx.save()
        ctx.translate(145 - i * 5, 182 + i * 11)
        plate('M1 0 Q-4 12 -16 18 Q0 21 7 13 L10 18 Q19 18 19 1', 198, 1.5, 100)
        ctx.restore()
      }
    })
    plate('M146 140 Q131 152 149 179 Q154 191 180 199 Q206 191 211 179 Q229 152 214 140Z', 185, 2.5, 60)
    for (const [x, y, s] of [
      [163, 159, 1],
      [197, 159, 1],
      [181, 162, 1.05],
      [150, 143, 0.83],
      [210, 143, 0.83],
      [165, 145, 0.95],
      [195, 145, 0.95],
      [180, 144, 1],
    ]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(s, s)
      plate('M-14 3 Q-16 18 0 28 Q16 18 14 3 Q4 -2 -14 3Z', fall(0, 0, 0, 28, 150, 238, 199), 1.65, 67)
      ctx.restore()
    }
    pair(() => {
      plate('M155 174Q144 194 141 218 Q144 232 158 226 L178 194 L178 178Z', 185, 1.7, 73)
      plate(
        'M158 179 Q151 195 146 207 Q155 206 161 197 Q163 208 166 208 Q177 184 171 182Z',
        222,
        1.4,
        87,
      )
      plate(
        'M159 201 Q150 217 139 223 L152 221 L149 232 L165 223 L169 232 L175 211 L167 214Z',
        220,
        1.4,
        72,
      )
      plate('M131 229Q147 215 171 225 L181 234 L145 241 L126 238Z', 211, 2.1)
      for (let i = 0; i < 3; i++) {
        ctx.save()
        ctx.translate(136 + i * 17, 228 + (i === 0 ? 4 : 0))
        plate(
          'M3 2C-6 -4 -14 11 -4 23 Q-5 13 2 11 Q9 13 8 22 C16 10 11 2 3 2Z',
          fall(-9, 0, 10, 0, 139, 249, 197),
          2,
          51,
        )
        ctx.restore()
      }
    })
    // Left-facing eagle. A continuous head and throat carry the eye ridge,
    // hooked beak and a collar of neck feathers.
    plate(
      'M144 103 Q156 93 175 95 Q204 92 214 122 Q218 135 228 142 L209 139 L217 152 L193 144 L188 154 L173 145 L158 151 L160 137 L147 141 L154 127Z',
      fall(144, 110, 214, 132, 189, 243, 184),
      2.3,
    )
    plate(
      'M174 98Q201 93 209 115Q199 111 194 104Q194 118 209 125 Q200 126 189 116 Q191 126 197 131 Q181 130 177 115Z',
      213,
      1.5,
      84,
    )
    plate('M145 112 L164 107 Q176 112 182 109 Q182 125 165 120 L147 119Z', 126, 1.3, 85)
    plate(ellipse(169, 113, 4.2, 3.8), 33, 1.3, 237)
    plate(ellipse(168, 112, 1.1, 1.1), 213, 0)
    plate('M155 108 Q167 102 181 104 L189 101 Q185 110 176 110 L168 108 L159 113 Z', 237, 1.5, 77)
    plate('M139 120 Q148 120 158 125 L176 124 Q173 133 153 131 L144 127Z', 218, 1.4, 68)
    plate(
      'M157 110 C135 100 124 114 136 132 Q136 120 144 121 Q155 126 174 124 Q164 121 157 110Z',
      fall(0, 109, 0, 130, 179, 247, 187),
      1.8,
      47,
    )
    stroke('M146 114Q150 113 152 115', 2.3, 65)
    // Sword, lower helmet and plumed comb.
    plate('M119 295 L125 287 L230 374 L221 382 Z', 196, 2.4, 50)
    plate('M115 294 L111 287 Q111 280 120 283 L148 306 L140 315 Z', 218, 2.3)
    for (let i = 0; i < 4; i++) stroke('M' + (123 + 5 * i) + ' ' + (287 + 4 * i) + 'l-6 8', 1.7, 64)
    plate('M134 322 L149 300 Q157 298 160 304 L143 326 Q134 330 134 322Z', 225, 2)
    plate(
      'M210 374 Q229 359 235 370 Q241 385 228 391 L213 389 Q208 386 215 382 L223 385 Q230 381 227 374 L214 382Z',
      207,
      2,
    )
    const plume = 'M153 286 C181 257 229 266 239 299 Q252 337 221 355 L210 339 C229 309 198 282 177 308Z'
    plate(plume, fall(166, 271, 223, 334, 168, 202, 152), 2.8, 34)
    stroke(plume, 3.6, 244)
    for (const d of [
      'M169 276 L184 301',
      'M188 271 L194 297',
      'M209 273 L205 299',
      'M226 282 L213 305',
      'M237 298 L218 315',
      'M241 318 L219 324',
      'M236 337 L216 332',
    ]) {
      stroke(d, 6.6, 85)
      stroke(d, 3.3, 239)
    }
    plate(
      'M171 306 Q185 295 202 299 Q220 305 218 327 L203 347 L188 337 Q208 327 200 315 Q190 305 178 316Z',
      189,
      2,
    )
    plate(
      'M124 377 L141 350 L158 336 Q166 314 192 316 Q215 316 215 337 Q206 366 206 381 L178 378 L160 383 L128 381Z',
      fall(157, 330, 171, 384, 181, 237, 165),
      3,
    )
    plate('M127 371 L144 351 L154 344 Q160 360 176 364 L166 368 Q150 373 127 371', 231, 1.8, 68)
    plate('M141 351 Q147 344 156 338 L166 347 Q156 354 141 351Z', 61, 1.3, 36)
    stroke('M147 345 Q154 341 160 332', 2.1, 224)
    stroke('M132 368 Q146 365 153 358', 1.9, 190)
    stroke('M159 338Q172 319 197 319', 3.2, 243)
    const pivot = ctx.createRadialGradient(187, 331, 1, 189, 338, 22)
    ;[247, 236, 185, 131].forEach((v, i) => pivot.addColorStop(i / 3, z(v)))
    plate(ellipse(189, 338, 23, 21), pivot, 2.4, 60)
    stroke(ellipse(189, 338, 18, 16.2), 4, 97)
    stroke(ellipse(189, 338, 19.8, 18), 3.5, 240)
    plate(
      'M125 373 Q148 378 171 369 Q185 376 206 375 L207 382 Q184 384 171 378 Q145 386 124 380Z',
      231,
      1.9,
      67,
    )
    plate('M207 370 L222 345 Q227 340 226 348 L212 374Z', 221, 1.7, 54)

    // Bake rolled edges and sample the elevation in the curved shank's own UVs.
    const smooth = document.createElement('canvas')
    smooth.width = slab.width
    smooth.height = slab.height
    const g = smooth.getContext('2d')
    g.filter = 'blur(2.65px)'
    g.drawImage(slab, 0, 0)
    g.globalAlpha = 0.175
    g.filter = 'blur(8px)'
    g.drawImage(slab, 0, 0)
    const px = g.getImageData(0, 0, slab.width, slab.height).data
    const w = 880,
      h = 960
    const bytes = new Uint8Array((w + 1) * h)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const p = shoulderPoint(-1, i / (w - 1), j / (h - 1))
        const depth = (-p.x + 0.2 * (p.y - 2)) / Math.hypot(1, 0.2)
        const s = (19.8 * 84.7) / (84.7 - depth)
        const x = 180 + p.z * s,
          y = 255 - ((p.y - 2 + 0.2 * p.x) * s) / Math.hypot(1, 0.2)
        const X = Math.floor(x * scale),
          Y = Math.floor(y * scale)
        const dx = x * scale - X,
          dy = y * scale - Y
        const n = 4 * (slab.width * Y + X),
          m = n + 4 * slab.width
        bytes[j * (w + 1) + 1 + i] = Math.round(
          (1 - dy) * ((1 - dx) * px[n] + dx * px[n + 4]) + dy * ((1 - dx) * px[m] + dx * px[m + 4]),
        )
      }
    let raw = ''
    for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.slice(i, i + 8192))
    return { w, h, data: btoa(raw) }
  })
  // Grayscale, lossless. Row filter 0 is already present in the elevation buffer.
  function uint(n) {
    const b = Buffer.alloc(4)
    b.writeUInt32BE(n)
    return b
  }
  function chunk(id, ...parts) {
    const bytes = Buffer.concat([Buffer.from(id), ...parts])
    return Buffer.concat([uint(bytes.length - 4), bytes, uint(crc32(bytes))])
  }
  await writeFile(
    'src/model/academy-elevation.png',
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', uint(w), uint(h), Buffer.from([8, 0, 0, 0, 0])),
      chunk('IDAT', deflateSync(Buffer.from(data, 'base64'), { level: 9 })),
      chunk('IEND'),
    ]),
  )
} finally {
  await browser.close()
}
