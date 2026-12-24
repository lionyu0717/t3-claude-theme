import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';

// Lossless indexed-color PNG (PLTE + tRNS + Sub scanline filter).
// Pixel-art atlases use only a handful of colors, so 1 byte per pixel with
// horizontal delta filtering is roughly half the size of 32-bit RGBA.
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const x of buf) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const pngChunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

export function encodeIndexedPng(width, height, rgba) {
  const palette = new Map();
  const colors = [];
  const indices = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    const key = rgba[o + 3] === 0 ? 0 : ((rgba[o] << 24) | (rgba[o + 1] << 16) | (rgba[o + 2] << 8) | 255) >>> 0;
    let idx = palette.get(key);
    if (idx === undefined) {
      if (colors.length >= 256) throw new Error('Atlas exceeds 256 colors');
      idx = colors.length;
      palette.set(key, idx);
      colors.push(key === 0 ? [0, 0, 0, 0] : [(key >>> 24) & 255, (key >>> 16) & 255, (key >>> 8) & 255, 255]);
    }
    indices[i] = idx;
  }
  // Sort palette by luminance so transparent (0) stays index 0 and similar hues
  // sit next to each other (helps horizontal delta compression).
  const order = colors.map((c, i) => ({ c, i })).sort((a, b) => {
    if (a.i === 0) return -1;
    if (b.i === 0) return 1;
    return (a.c[0] * 3 + a.c[1] * 6 + a.c[2]) - (b.c[0] * 3 + b.c[1] * 6 + b.c[2]);
  });
  const remap = new Uint8Array(colors.length);
  order.forEach(({ i }, next) => { remap[i] = next; });
  const sorted = order.map(({ c }) => c);

  const plte = Buffer.alloc(sorted.length * 3);
  const trns = Buffer.alloc(sorted.length);
  sorted.forEach((c, i) => {
    plte[i * 3] = c[0]; plte[i * 3 + 1] = c[1]; plte[i * 3 + 2] = c[2];
    trns[i] = c[3];
  });

  // Pick the best PNG filter per scanline (0=None, 1=Sub, 2=Up) by minimum
  // sum of absolute signed bytes, the standard PNG heuristic.
  const rows = [];
  let prev = new Uint8Array(width);
  for (let y = 0; y < height; y += 1) {
    const cur = new Uint8Array(width);
    for (let x = 0; x < width; x += 1) cur[x] = remap[indices[y * width + x]];
    let best = null;
    let bestScore = Infinity;
    const paeth = (a, b, c) => {
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    };
    for (const filter of [1, 2, 3, 4, 0]) {
      const line = Buffer.alloc(width + 1);
      line[0] = filter;
      let score = 0;
      for (let x = 0; x < width; x += 1) {
        const a = x > 0 ? cur[x - 1] : 0;
        const b = prev[x];
        const c = x > 0 ? prev[x - 1] : 0;
        const pred = filter === 1 ? a : filter === 2 ? b : filter === 3 ? ((a + b) >> 1) : filter === 4 ? paeth(a, b, c) : 0;
        const v = (cur[x] - pred) & 255;
        line[x + 1] = v;
        score += v < 128 ? v : 256 - v;
      }
      if (score < bestScore) { bestScore = score; best = line; }
    }
    rows.push(best);
    prev = cur;
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 3; // indexed color
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('PLTE', plte),
    pngChunk('tRNS', trns),
    pngChunk('IDAT', zlib.deflateSync(Buffer.concat(rows), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Lossless WebP through Pillow. With one 48px column every frame sits right
// under its near-identical neighbour, which halves the size of the PNG atlas.
export function encodeWebp(width, height, rgba) {
  const script = 'import sys,io;from PIL import Image;b=io.BytesIO();Image.frombytes("RGBA",(int(sys.argv[1]),int(sys.argv[2])),sys.stdin.buffer.read()).save(b,"WEBP",lossless=True,quality=100,method=6);sys.stdout.buffer.write(b.getvalue())';
  const run = () => execFileSync('python3', ['-c', script, String(width), String(height)], { input: Buffer.from(rgba), maxBuffer: 1 << 26, timeout: 20_000 });
  // The pipe to Python has hung once; time out and try again instead of waiting forever.
  try { return run(); } catch (error) { if (error.code !== 'ETIMEDOUT') throw error; return run(); }
}
