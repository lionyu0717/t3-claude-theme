// Pixel-art Christmas scenery: one 72x40 cell per story stage, two columns.
// Column 0 and 1 differ only in which fairy lights glow, so a slow
// background-position-x toggle makes the tree twinkle at no extra cost.
export const SCENE_W = 72, SCENE_H = 40;
const C = Object.fromEntries(Object.entries({
  g: '#1f5a3f', G: '#2f7a55', l: '#4b9a6d', t: '#7a4f35', T: '#96653f',
  R: '#c8323c', r: '#96222f', W: '#fff8ec', w: '#d4c1a8', Y: '#f2bd4b', y: '#c98a2c', F: '#fff0b8',
  s: '#f4f8fa', m: '#cfdeea', o: '#9db2c4', H: '#454541', K: '#1c1e22', c: '#e67e34',
  P: '#f0e2cb', B: '#b9753f', b: '#8f5429', q: '#6fa8d6',
}).map(([k, v]) => [k, [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)).concat(255)]));

class Cell {
  constructor() { this.data = new Uint8Array(SCENE_W * SCENE_H * 4); }
  put(x, y, k) { if (C[k] && x >= 0 && y >= 0 && x < SCENE_W && y < SCENE_H) this.data.set(C[k], (y * SCENE_W + x) * 4); }
  art(x0, bottom, rows) { rows.forEach((row, j) => [...row].forEach((k, i) => this.put(x0 + i, bottom - rows.length + 1 + j, k))); return this; }
}

const CX = 17; // tree axis
const TIERS = [[6, 12, 1, 5], [11, 20, 3, 8], [18, 30, 5, 12]]; // y0, y1, half-width top, bottom
function tree(cell) {
  for (let y = 31; y <= 34; y += 1) for (let x = -2; x <= 1; x += 1) cell.put(CX + x, y, x < 0 ? 'T' : 't');
  cell.art(CX - 6, 39, ['.RRRRRRRRRR.', '.RRRRRRRRrr.', '..RRRRRRrr..', '..RRRRRRrr..', '..rrrrrrrr..']);
  for (const [y0, y1, a, b] of [...TIERS].reverse()) for (let y = y0; y <= y1; y += 1) {
    const half = Math.round(a + (b - a) * Math.floor((y - y0) / 2) * 2 / (y1 - y0));
    for (let x = -half; x < half; x += 1) {
      const low = y === y1, k = low || x >= half - Math.ceil(half / 3) ? 'g' : x < -half + 2 && y < y1 - 1 ? 'l' : 'G';
      if (low && (x + half) % 4 === 3) continue; // notched hem, like fir branches
      cell.put(CX + x, y, k);
    }
  }
}
const GARLAND = [[-3, 9], [-2, 10], [-1, 10], [0, 10], [1, 9], [2, 9], [-6, 16], [-5, 17], [-4, 17], [-3, 18], [-2, 18], [-1, 18], [0, 18], [1, 17], [2, 17], [3, 16], [4, 16], [5, 15],
  [-9, 25], [-8, 26], [-7, 26], [-6, 27], [-5, 27], [-4, 27], [-3, 28], [-2, 28], [-1, 28], [0, 28], [1, 27], [2, 27], [3, 27], [4, 26], [5, 26], [6, 25], [7, 25], [8, 24]];
const BALLS = [[-4, 13, 'R'], [3, 19, 'Y'], [-6, 21, 'Y'], [0, 23, 'R'], [7, 28, 'R'], [-9, 28, 'R'], [-1, 14, 'q']];
const LIGHTS = [[0, 9], [-2, 12], [3, 13], [-5, 19], [0, 20], [5, 22], [-3, 24], [-7, 23], [4, 24], [-6, 29], [3, 29], [9, 29]];

const gift = (body, shade, ribbon, w, h) => {
  const mid = Math.floor(w / 2) - 1, rows = [];
  rows.push([...'.'.repeat(w)].map((_, i) => ([mid - 2, mid - 1, mid + 2, mid + 3].includes(i) ? ribbon : '.')).join(''));
  rows.push([...'.'.repeat(w)].map((_, i) => ([mid - 2, mid, mid + 1, mid + 3].includes(i) ? ribbon : '.')).join(''));
  for (let y = 0; y < h; y += 1) rows.push([...'.'.repeat(w)].map((_, i) => (i === mid || i === mid + 1 ? ribbon : y === 2 || i >= w - 2 || y === h - 1 ? shade : body)).join(''));
  return rows;
};
const OPEN = ['.WW.......WW.', '..rrrrrrrrr..', '.RRRRRWWRRrr.', '.RRRRRWWRRrr.', '.RRRRRWWRRrr.', '.RRRRRWWRRrr.', '.rrrrrWWrrrr.'];
const CANE = ['.RRPP.', 'PPRRPP', 'PP..RR', 'RR..RR', '....PP', '....PP', '....RR', '....RR', '....PP', '....PP', '....RR', '....RR'];
const GINGER = ['..BBBBB..', '..BKBKB..', '..BBBBb..', '...BWb...', 'WBBBBBBbW', '..BBWBb..', '...BBb...', '..BBWBb..', '..BB.Bb..', '..WW.WW..'];
const SNOWBALL = ['...mssss....', '..msssssss..', '.mmssssssss.', '.mmmsssssmm.', '..ooooooooo.'];
const BASE = ['....mssssssss...', '..mmssssssssss..', '.mmmsssssssssss.', '.mmmsssssssssmm.', '.mmmmmmssssmmmm.', '..mmmmmmmmmmmm..', '...oooooooooo...'];
const BODY = ['.....msssss.....', '....mmsssssss...', '....mmssKssss...', '....mmsssssss...', '....mmmsKssmm...', '.....mmmmmmm....'];
const HEAD = ['.....HHHHHH.....', '.....HHHHHH.....', '.....RRRRRR.....', '....HHHHHHHH....', '.....msssss.....', '....mmsKssKs....', '....mmssscccc...', '....mmmsssss....', '...GGGGGGGGGG...', '....gGG.........'];

// stage flags -> cell
const DECKED = { tree: 1, garland: 1, balls: 1, star: 1 };
export const STAGES = {
  none: {}, tree: { tree: 1, garland: 1 }, balls: { tree: 1, garland: 1, balls: 1 }, star: DECKED,
  gifts: { ...DECKED, gifts: 2 }, open: { ...DECKED, gifts: 3 },
  roll: { snow: 1 }, base: { snow: 2 }, body: { snow: 3 }, snowman: { snow: 4 },
  full: { ...DECKED, gifts: 4, snow: 4 },
};
function draw(flags, phase) {
  const cell = new Cell(), f = flags;
  if (f.tree) tree(cell);
  if (f.garland) for (const [x, y] of GARLAND) cell.put(CX + x, y, 'W');
  if (f.balls) for (const [x, y, k] of BALLS) { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) cell.put(CX + x + i, y + j, k === 'R' && i && j ? 'r' : k === 'Y' && i && j ? 'y' : k); }
  if (f.star) {
    cell.art(CX - 5, 7, ['....YY....', '....YY....', '.YYYFFYYY.', '..YYFFYY..', '...YYYY...', '..YY..YY..'].map(r => r));
    LIGHTS.forEach(([x, y], i) => { const on = i % 2 === phase; cell.put(CX + x, y, on ? 'F' : i % 3 ? 'y' : 'r'); });
  }
  if (f.gifts >= 4) cell.art(31, 39, CANE);
  if (f.gifts >= 1) cell.art(0, 39, gift('Y', 'y', 'R', 10, 8));
  if (f.gifts === 2) cell.art(21, 39, gift('R', 'r', 'W', 12, 7));
  if (f.gifts === 3) { cell.art(22, 34, GINGER); cell.art(20, 39, OPEN); }
  if (f.gifts >= 4) { cell.art(22, 39, GINGER); cell.art(38, 39, gift('G', 'g', 'P', 8, 5)); }
  const sx = 46;
  if (f.snow === 1) cell.art(sx + 2, 39, SNOWBALL);
  if (f.snow >= 2) cell.art(sx, 39, BASE);
  if (f.snow >= 3) cell.art(sx, 33, BODY);
  if (f.snow >= 4) { cell.art(sx, 29, HEAD); for (const [x, y] of [[14, 29], [15, 28], [16, 27], [17, 27], [16, 26]]) cell.put(sx + x, y, 'T'); }
  return cell.data;
}
export function buildScene() {
  const names = Object.keys(STAGES), w = SCENE_W * 2, h = SCENE_H * names.length, sheet = new Uint8Array(w * h * 4);
  names.forEach((name, row) => { for (const phase of [0, 1]) {
    const data = draw(STAGES[name], phase);
    for (let y = 0; y < SCENE_H; y += 1) sheet.set(data.subarray(y * SCENE_W * 4, (y + 1) * SCENE_W * 4), ((row * SCENE_H + y) * w + phase * SCENE_W) * 4);
  } });
  return { sheet, w, h, row: Object.fromEntries(names.map((n, i) => [n, i])) };
}
