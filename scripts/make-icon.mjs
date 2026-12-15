// Erzeugt build/icon.png (256 px) und build/icon.ico ohne externe Abhängigkeiten:
// abgerundetes Quadrat mit Blau-Violett-Verlauf und weißem Play-Dreieck.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const SIZE = 256
const SS = 4 // Supersampling für weiche Kanten
const out = path.resolve('build')
fs.mkdirSync(out, { recursive: true })

const A = [0x4f, 0x8c, 0xff]
const B = [0x7c, 0x5c, 0xff]
const radius = 56
const tri = [
  [100, 74],
  [100, 182],
  [190, 128]
]

function inRoundedRect(x, y) {
  const m = 8
  const lo = m + radius
  const hi = SIZE - m - radius
  const cx = Math.min(Math.max(x, lo), hi)
  const cy = Math.min(Math.max(y, lo), hi)
  return x >= m && x <= SIZE - m && y >= m && y <= SIZE - m && (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

function inTriangle(x, y) {
  const [[x1, y1], [x2, y2], [x3, y3]] = tri
  const d = (ax, ay, bx, by, cx, cy) => (ax - cx) * (by - cy) - (bx - cx) * (ay - cy)
  const d1 = d(x, y, x1, y1, x2, y2)
  const d2 = d(x, y, x2, y2, x3, y3)
  const d3 = d(x, y, x3, y3, x1, y1)
  const neg = d1 < 0 || d2 < 0 || d3 < 0
  const pos = d1 > 0 || d2 > 0 || d3 > 0
  return !(neg && pos)
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0 // Filter: none
  for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const px = x + (sx + 0.5) / SS
        const py = y + (sy + 0.5) / SS
        if (!inRoundedRect(px, py)) continue
        let c
        if (inTriangle(px, py)) c = [255, 255, 255]
        else {
          const t = (px + py) / (2 * SIZE)
          c = A.map((v, i) => v + (B[i] - v) * t)
        }
        r += c[0]; g += c[1]; b += c[2]; a += 255
      }
    }
    const n = SS * SS
    const cov = a / n
    const o = y * (SIZE * 4 + 1) + 1 + x * 4
    raw[o] = cov ? Math.round((r / n) * (255 / cov)) : 0
    raw[o + 1] = cov ? Math.round((g / n) * (255 / cov)) : 0
    raw[o + 2] = cov ? Math.round((b / n) * (255 / cov)) : 0
    raw[o + 3] = Math.round(cov)
  }
}

function crc32(buf) {
  let c, crc = 0xffffffff
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    crc = (crc >>> 8) ^ c
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // Bittiefe
ihdr[9] = 6 // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])
fs.writeFileSync(path.join(out, 'icon.png'), png)

// ICO mit eingebettetem PNG (ab Windows Vista unterstützt)
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(1, 4)
const entry = Buffer.alloc(16)
entry[0] = 0 // 256
entry[1] = 0
entry.writeUInt16LE(1, 4)
entry.writeUInt16LE(32, 6)
entry.writeUInt32LE(png.length, 8)
entry.writeUInt32LE(6 + 16, 12)
fs.writeFileSync(path.join(out, 'icon.ico'), Buffer.concat([header, entry, png]))
console.log('build/icon.png und build/icon.ico erstellt')
