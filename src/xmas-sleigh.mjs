// Reindeer, reins and sleigh, with Clawd on board, drawn as one wide sprite so
// they can never drift apart. Everything faces right; CSS mirrors it.
export const RIDE_W = 104, RIDE_H = 50, UNDER = 6; // UNDER: rows below ground, for tilting
export const SEAT = 27; // Clawd's centre: 54px, exactly his spot at home
const C = Object.fromEntries(Object.entries({
  B: '#a9693f', b: '#7f4a29', l: '#dcae7c', a: '#8a6040', K: '#1c1a1b', n: '#e2333f', R: '#c8323c', r: '#96222f',
  W: '#fff8ec', w: '#d4c1a8', Y: '#e8b04a', y: '#b98127', L: '#6f3f2a', F: '#ffe39a',
}).map(([k, v]) => [k, [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)).concat(255)]));

const GROUND = RIDE_H - 1 - UNDER;
const DEER = 72; // left end of the reindeer's body

// Hoof offsets per frame: planted hooves move back by exactly `stride` cells.
export const GAITS = {
  trot: { stride: 2, phases: [[3, 0], [1, 0], [-1, 0], [-3, 0], [-3, 1], [-1, 2], [1, 2], [3, 1]], order: [0, 4, 4, 0] },
  gallop: { stride: 4, phases: [[4, 0], [0, 0], [-4, 0], [-4, 2], [0, 3], [4, 2]], order: [0, 1, 3, 4] },
};
const STAND = [[0, 0], [0, 0], [0, 0], [0, 0]];

function reindeer(put, hooves, bob, blink) {
  const x0 = DEER, y0 = GROUND - 15 + bob;
  const px = (x, y, k) => put(x0 + x, y0 + y, k);
  const rect = (x, y, w, h, k) => { for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) px(x + i, y + j, k); };
  // far legs first (shaded), then near legs: [rear far, front far, rear near, front near]
  const roots = [3, 14, 1, 12];
  hooves.forEach(([dx, lift], i) => {
    const far = i < 2, top = 7, foot = 15 - bob - lift, x = roots[i];
    for (let y = top; y <= foot; y += 1) {
      const t = (y - top) / Math.max(1, 15 - bob - top), sx = Math.round(x + dx * t);
      const k = y >= foot - 1 ? 'K' : far ? 'b' : 'B';
      px(sx, y, k); px(sx + 1, y, k);
    }
  });
  rect(0, 1, 17, 7, 'B'); rect(1, 0, 15, 1, 'B'); rect(2, 7, 13, 1, 'l');
  rect(0, 1, 2, 5, 'b');
  rect(-2, 1, 2, 2, 'W'); // tail
  rect(13, -4, 5, 6, 'B'); rect(13, -4, 1, 5, 'b'); // neck
  rect(14, -9, 8, 6, 'B'); rect(20, -7, 4, 4, 'l'); rect(23, -8, 2, 2, 'n'); // head, muzzle, red nose
  if (blink) rect(18, -7, 2, 1, 'K'); else rect(18, -8, 2, 2, 'K');
  rect(12, -8, 2, 2, 'b'); // ear
  for (const [x, y] of [[15, -10], [15, -11], [14, -12], [14, -13], [13, -14], [13, -15], [16, -12], [17, -13], [17, -14], [12, -12], [11, -13],
    [19, -10], [19, -11], [20, -12], [20, -13], [21, -14], [21, -15], [18, -13], [22, -12], [23, -13]]) px(x, y, 'a');
  rect(12, -1, 6, 1, 'R'); rect(12, 0, 2, 7, 'R'); rect(12, 7, 2, 1, 'r'); rect(16, 0, 2, 2, 'Y'); // collar, girth, bell
}

function sleigh(put, y0) {
  const rows = [
    '.RR...............................',
    'RRRR.........................RR...',
    'RRRR........................RRRR..',
    'rRRRR.......................RR.R..',
    '.rRRRWWWWWWWWWWWWWWWWWWWWWWWRR....',
    '.rRRRRRRRRRRRRRRRRRRRRRRRRRRRR....',
    '..rRRRRYRRRRRRRYRRRRRRRYRRRRR.....',
    '..rRRRYYYRRRRRYYYRRRRRYYYRRRR.....',
    '...rRRRYRRRRRRRYRRRRRRRYRRRR......',
    '....rrrrrrrrrrrrrrrrrrrrrrr.......',
    '.......y.............y............',
    '.......y.............y.........YY.',
    '......yy............yy..........YY',
    'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY.',
  ];
  rows.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') put(SEAT - 16 + i, y0 - rows.length + 1 + j, k); }));
}

// passenger: a dressed 48x40 Clawd canvas, or null for an empty sleigh.
// up: how far he is above the ground; front: he is still outside the sleigh.
export const SEATED = 4;
export function drawRide(passenger, { gait = null, frame = 0, pitch = 0, dust = -1, blink = false, up = SEATED, front = false }) {
  const data = new Uint8Array(RIDE_W * RIDE_H * 4);
  // Pitch shears the whole team, the way the original art tilts Clawd.
  const tilt = (x) => (pitch ? -Math.round((x - 52) * pitch) : 0);
  const raw = (x, y, c) => { y += tilt(x); if (x >= 0 && y >= 0 && x < RIDE_W && y < RIDE_H) data.set(c, (y * RIDE_W + x) * 4); };
  const put = (x, y, k) => raw(x, y, C[k]);
  const g = GAITS[gait], n = g?.phases.length;
  const bob = !g ? 0 : gait === 'trot' ? [0, -1, -1, 0, 0, -1, -1, 0][frame % 8] : [0, 0, -1, -2, -2, -1][frame % 6];
  const jolt = gait === 'gallop' && frame % 6 > 2 ? -1 : 0;
  const clawd = () => {
    if (!passenger) return;
    for (let y = 0; y < 40; y += 1) for (let x = 0; x < 48; x += 1) {
      const c = passenger.subarray((y * 48 + x) * 4, (y * 48 + x) * 4 + 4);
      if (c[3]) raw(x + SEAT - 24, y + GROUND - 39 - up + jolt, c);
    }
  };
  if (!front) clawd();
  sleigh(put, GROUND);
  // Reins: from Clawd's front hand (or the sleigh's curl) to the collar, plus the trace.
  const held = passenger && !front;
  const hx = SEAT + (held ? 11 : 15), hy = GROUND - (held ? 13 : 11) + jolt, cx = DEER + 12, cy = GROUND - 15 + bob;
  for (let x = hx; x <= cx; x += 1) { const t = (x - hx) / (cx - hx); put(x, Math.round(hy + (cy - hy) * t + Math.sin(t * Math.PI) * (gait ? 1.4 : 3)), 'L'); }
  for (let x = SEAT + 15; x <= DEER; x += 1) put(x, GROUND - 9 + Math.round((x - SEAT - 15) / 14), 'y');
  reindeer(put, g ? g.order.map(o => g.phases[(frame + o) % n]) : STAND, bob, blink);
  if (front) clawd();
  // Magic dust behind the runners while flying.
  if (dust >= 0) for (const [i, [x, y]] of [[8, 43], [5, 40], [2, 44], [6, 36], [1, 38], [9, 33], [3, 33]].entries()) if ((i + dust) % 3) put(x - (dust % 2), y - 1, (i + dust) % 2 ? 'Y' : 'F');
  return data;
}
