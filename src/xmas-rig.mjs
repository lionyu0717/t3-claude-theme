// Christmas outfit rig.
//
// The hat and scarf are not stickers: every frame is measured first (sheared
// head-top line, turn shading, squash, raised arms), then the pompom and the
// scarf tail are simulated as spring-mounted weights that lag behind the head.
export const XMAS = {
  R: [200, 50, 60, 255], r: [150, 34, 47, 255],
  W: [255, 248, 236, 255], w: [212, 193, 168, 255], P: [240, 226, 203, 255],
  c: [217, 119, 87, 255],
  K: [38, 34, 36, 255], Y: [232, 176, 74, 255],
  G: [47, 122, 85, 255], g: [31, 90, 63, 255],
};

const near = (c, r, g, b) => Math.abs(c[0] - r) <= 4 && Math.abs(c[1] - g) <= 4 && Math.abs(c[2] - b) <= 6;
const kindOf = (c) => {
  if (!c[3]) return '.';
  if (near(c, 217, 119, 87)) return 'c'; // clay
  if (near(c, 190, 104, 77)) return 'd'; // clay in shade
  if (c[0] <= 24 && c[1] <= 24 && c[2] <= 24) return 'k'; // eyes, outlines
  return 'p'; // props: bulb, bubble, laptop, skirt, confetti
};

export function readGrid(canvas, w, h) {
  const grid = [];
  for (let y = 0; y < h; y += 1) {
    let row = '';
    for (let x = 0; x < w; x += 1) row += kindOf(canvas.subarray((y * w + x) * 4, (y * w + x) * 4 + 4));
    grid.push(row);
  }
  return grid;
}

// Head pose of one frame, or null when the head is upside down / not readable.
export function measure(grid) {
  const h = grid.length, w = grid[0].length;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '.' : grid[y][x]);
  const body = (x, y) => 'cdk'.includes(at(x, y));
  const eyes = [];
  // Eyes are black pixels embedded in clay (props' black pixels are not).
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    if (at(x, y) !== 'k') continue;
    let clay = 0;
    for (let i = -3; i <= 3; i += 1) for (let j = -3; j <= 3; j += 1) if ('cd'.includes(at(x + i, y + j))) clay += 1;
    if (clay >= 12) eyes.push([x, y]);
  }
  if (!eyes.length) return null;
  const minX = Math.min(...eyes.map(e => e[0])), maxX = Math.max(...eyes.map(e => e[0]));
  const eyeTop = Math.min(...eyes.map(e => e[1])), eyeBottom = Math.max(...eyes.map(e => e[1]));
  const cx = Math.round((minX + maxX) / 2);
  const topAt = (x, from) => { let y = from; while (body(x, y - 1)) y -= 1; return y; };
  if (!body(cx, eyeTop)) return null;
  const top = new Map([[cx, topAt(cx, eyeTop)]]);
  const arm = new Set();
  // Walk outwards along the head's top edge. One-pixel steps are the original
  // art's shear; bigger jumps up are a raised arm standing in front of the head.
  for (const dir of [-1, 1]) {
    let last = top.get(cx);
    for (let x = cx + dir; ; x += dir) {
      if (!body(x, last + 1) && !body(x, last + 2)) break;
      if (Math.abs(x - cx) > 11) break;
      let y = body(x, last) ? topAt(x, last) : body(x, last + 1) ? last + 1 : last + 2;
      if (last - y >= 2) { arm.add(x); y = last; }
      top.set(x, y); last = y;
    }
  }
  // The head is always 16 columns wide. An arm held level with the forehead can
  // extend the run, so trim outer columns that have no tall torso below them.
  let L = Math.min(...top.keys()), R = Math.max(...top.keys());
  const depth = (x) => { let n = 0; while (body(x, top.get(x) + n)) n += 1; return n; };
  while (R - L + 1 > 16) { if (depth(L) < depth(R)) { top.delete(L); arm.delete(L); L += 1; } else { top.delete(R); arm.delete(R); R -= 1; } }
  if (R - L !== 15) return null;
  const t0 = top.get(cx);
  // Shaded side panel = head turned away from that side.
  const panel = (from, dir) => {
    let n = 0;
    for (let x = from; n < 7; x += dir) {
      const y = top.get(x); if (y === undefined) break;
      if (at(x, y + 1) === 'd' && at(x, y + 2) === 'd') n += 1; else break;
    }
    return n;
  };
  return { L, R, cx, t0, top, arm, eyeTop, eyeBottom, eyeMinX: minX, eyeMaxX: maxX, leftPanel: panel(L, 1), rightPanel: panel(R, -1) };
}

// ---------------------------------------------------------------------------
// Hat poses. 24 columns; column 4 is the head's left edge (L). The last row
// sits directly on the brim unless `sink` lets the pompom hang below it.
// Right-hand poses are mirrored, so an upright hat is perfectly symmetric.
// ---------------------------------------------------------------------------
const HAT = {
  up: { rows: [
    '..........WWWW..........',
    '.........PPPPPP.........',
    '.........wPPPPw.........',
    '..........wwww..........',
    '..........RRRR..........',
    '.........RRRRRR.........',
    '........RRRRRRRR........',
    '.......RRRRRRRRRR.......',
    '......RRRRRRRRRRRR......'] },
  high: { rows: [
    '.....PWW................',
    '....wPPPP...............',
    '....wPPPPRRR............',
    '.....wwwrRRRR...........',
    '.......rRRRRRR..........',
    '........RRRRRRRR........',
    '.......RRRRRRRRRR.......',
    '......RRRRRRRRRRRR......'] },
  lift: { rows: [
    '.........RRRRR..........',
    '..PWW..RRRRRRRR.........',
    '.wPPPPRRRRRRRRRR........',
    '.wPPPPrrRRRRRRRRR.......',
    '..wwwrrRRRRRRRRRR.......',
    '......RRRRRRRRRRRR......'] },
  rest: { rows: [
    '.........RRRRRR.........',
    '.......RRRRRRRRR........',
    '.....RRRRRRRRRRRR.......',
    '..PWWRRRrRRRRRRRR.......',
    '.wPPPPrrRRRRRRRRR.......',
    '.wPPPPRRRRRRRRRRRR......',
    '..www...................'], sink: 1 },
  droop: { rows: [
    '.........RRRRRRR........',
    '......RRRRRRRRRRR.......',
    '....RRRRRRRRRRRRR.......',
    '...RRRRrRRRRRRRRRR......',
    '..PWWr..................',
    '.wPPPP..................',
    '.wPPPP..................',
    '..www...................'], sink: 4 },
  streamA: { rows: [
    '..........RRRRR.........',
    '.PWW.RRRRRRRRRRR........',
    'wPPPPRRRRRRRRRRRR.......',
    'wPPPPrrrRRRRRRRRR.......',
    '.www..RRRRRRRRRRRR......'] },
  streamB: { rows: [
    '.........RRRRRR.........',
    '.......RRRRRRRRR........',
    '.PWWRRRRRRRRRRRRR.......',
    'wPPPPRRrrRRRRRRRR.......',
    'wPPPPrRRRRRRRRRRRR......',
    '.www....................'], sink: 1 },
};
const mirror = (pose) => ({ rows: pose.rows.map(r => [...r].reverse().join('')), sink: pose.sink });
const LEFT = [['up', 0], ['high', 0.38], ['lift', 0.7], ['rest', 1], ['droop', 1.32]];
function hatPose(phi, stream) {
  if (stream) return { key: stream, ...HAT[stream] };
  const mag = Math.abs(phi);
  const [name] = LEFT.reduce((best, item) => (Math.abs(item[1] - mag) < Math.abs(best[1] - mag) ? item : best));
  const right = phi > 0 && name !== 'up';
  return { key: `${name}${right ? 'R' : ''}`, ...(right ? mirror(HAT[name]) : HAT[name]) };
}

const SHADE = { R: 'r', W: 'w', G: 'g', r: 'r', w: 'w', g: 'g' };

export function makePainter(canvas, w, h) {
  const put = (x, y, key) => { if (x >= 0 && y >= 0 && x < w && y < h) canvas.set(XMAS[key], (y * w + x) * 4); };
  return put;
}

function drawHat(put, m, pose, { dx = 0, dy = 0 } = {}) {
  const topOf = (x) => m.top.get(Math.max(m.L, Math.min(m.R, x)));
  // Side shading continues the head's own dark panel, so hat and head turn together.
  const shaded = (x) => (m.leftPanel < 7 && x < m.L + m.leftPanel) || (m.rightPanel < 7 && x > m.R - m.rightPanel);
  const px = (x, y, key) => put(x + dx, y + dy, shaded(x) && x >= m.L && x <= m.R ? SHADE[key] : key);
  for (let x = m.L; x <= m.R; x += 1) {
    const t = topOf(x), edge = x === m.L || x === m.R;
    if (!edge) px(x, t - 2, 'W');
    px(x, t - 1, 'W');
    if (!edge) px(x, t, 'w');
  }
  const base = -3 + (pose.sink || 0);
  // The crown shears with the head; the free tip keeps one common height.
  pose.rows.forEach((row, j) => [...row].forEach((key, i) => {
    if (key === '.') return;
    const x = m.L - 4 + i;
    const y = topOf(x) + base - (pose.rows.length - 1 - j);
    if ('WwP'.includes(key)) put(x + dx, y + dy, key); else px(x, y, key);
  }));
}

// Scarf: two rows wrapped around the torso, under the chin, plus a short tail.
const TAIL = {
  '0': [0, 0, 0, 0, 0], '-1': [0, 0, -1, -1, -2], '-2': [0, -1, -2, -3, -4], '1': [0, 0, 1, 1, 2], '2': [0, 1, 2, 3, 4],
};
function drawScarf(put, m, grid, { psi = 0, flutter = null, centre = 0 }) {
  const at = (x, y) => (y < 0 || y >= grid.length ? '.' : grid[y][x] ?? '.');
  const mid = Math.round((m.top.get(m.L + 7) + m.top.get(m.L + 8)) / 2);
  const drop = Math.max(5, Math.min(9, m.eyeBottom + 2 - mid));
  const neck = (x) => m.top.get(Math.max(m.L, Math.min(m.R, x))) + drop;
  const shaded = (x) => (m.leftPanel < 7 && x < m.L + m.leftPanel) || (m.rightPanel < 7 && x > m.R - m.rightPanel);
  for (let x = m.L; x <= m.R; x += 1) for (let j = 0; j < 2; j += 1) {
    if (!'cd'.includes(at(x, neck(x) + j))) continue; // never over eyes or props
    put(x, neck(x) + j, shaded(x) || (j === 1 && (x === m.L || x === m.R)) ? 'g' : 'G');
  }
  if (flutter !== null) {
    // Running: the tail streams out behind the back.
    const y = neck(m.L);
    const wave = [[0, 0, -1, -1, 0, 0], [0, 0, 1, 1, 0, 0]][flutter];
    wave.forEach((dy, i) => { for (let j = 0; j < 2; j += 1) put(m.L - 1 - i, y + dy + j, i === 3 ? 'W' : 'G'); });
    return;
  }
  const width = centre === 2 ? 2 : 3;
  const shift = m.leftPanel >= 3 && m.leftPanel < 7 ? 2 : m.rightPanel >= 3 && m.rightPanel < 7 ? -1 : 0;
  const x0 = m.L + (centre === 2 ? 7 : centre === 1 ? 5 : 2 + shift);
  const y0 = neck(x0 + 1) + 2;
  TAIL[psi].forEach((dx, j) => {
    for (let i = 0; i < width; i += 1) {
      if (j === 4 && width === 3 && i === 1) continue; // fringe
      put(x0 + i + dx, y0 + j - (Math.abs(psi) === 2 && j > 2 ? 1 : 0), j === 3 ? 'W' : j === 0 ? 'g' : 'G');
    }
  });
}

// Santa's outfit: a belted red coat over the lower body and a short white beard.
// Both follow the head's sheared top line, like the scarf does.
function drawSuit(put, m, grid) {
  const at = (x, y) => (y < 0 || y >= grid.length ? '.' : grid[y][x] ?? '.');
  const mid = Math.round((m.top.get(m.L + 7) + m.top.get(m.L + 8)) / 2);
  const turned = (n) => (n >= 1 && n < 7 ? n : 0);
  const left = turned(m.leftPanel), right = turned(m.rightPanel);
  const shaded = (x) => x < m.L + left || x > m.R - right;
  const shift = left >= 3 ? 1 : right >= 3 ? -1 : 0;
  const face = Math.max(4, m.eyeBottom + 1 - mid);
  const waist = Math.max(8, face + 3);
  for (let x = m.L; x <= m.R; x += 1) for (let j = 0; j < 4; j += 1) {
    const y = m.top.get(x) + waist + j, i = x - m.L - shift;
    if (waist + j > 11 || !'cd'.includes(at(x, y))) continue;
    const buckle = j === 1 && i >= 6 && i <= 9;
    put(x, y, buckle ? 'Y' : j === 1 ? 'K' : j === 3 ? (shaded(x) ? 'w' : 'W') : shaded(x) ? 'r' : 'R');
  }
  // Beard: cheek to cheek, with a small mouth, tapering over the belt.
  [[1, 14], [1, 14], [2, 13], [4, 11], [6, 9]].forEach(([a, b], j) => {
    for (let i = a; i <= b; i += 1) {
      const x = m.L + i + shift * 2, y = (m.top.get(x) ?? mid) + face + j;
      if (x < m.L || x > m.R || face + j > 11 || !'cd'.includes(at(x, y))) continue;
      if ((j === 0 && i >= 5 && i <= 10) || (j === 1 && (i === 7 || i === 8))) continue;
      put(x, y, j === 4 || i === a || i === b ? 'w' : 'W');
    }
  });
}

// ---------------------------------------------------------------------------
// Simulation. phi: hat tip angle (-1 hangs left, 0 upright, +1 hangs right).
// psi: scarf tail swing. Both chase a drag target on an underdamped spring.
// ---------------------------------------------------------------------------
export const REST = { phi: -1, vphi: 0, psi: 0, vpsi: 0 };
export function step(state, vx, vy, side) {
  const s = { ...state };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lift = clamp(1 - vy * 0.24, 0.12, 1.45);
  const phiTarget = clamp(side * lift - vx * 0.22, -1.45, 1.45);
  const psiTarget = clamp(-vx * 0.9 - Math.max(0, vy) * 0.5, -2, 2);
  for (let i = 0; i < 4; i += 1) {
    s.vphi += ((phiTarget - s.phi) * 0.16 - s.vphi * 0.28); s.phi += s.vphi;
    s.vpsi += ((psiTarget - s.psi) * 0.12 - s.vpsi * 0.24); s.psi += s.vpsi;
  }
  s.phi = clamp(s.phi, -1.45, 1.45);
  s.psi = clamp(s.psi, -2, 2);
  return s;
}
export const settled = (s) => Math.abs(s.phi + 1) < 0.12 && Math.abs(s.psi) < 0.45 && Math.abs(s.vphi) < 0.05 && Math.abs(s.vpsi) < 0.12;

// Bulbs and thought bubbles float above the head: raise them to clear the hat.
function raiseProps(canvas, w, h, grid, by) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  grid.forEach((row, y) => [...row].forEach((k, x) => { if (k === 'p') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }));
  if (y1 < 0) return;
  const lift = Math.min(by, y0), moved = [];
  for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) {
    if (!'pk'.includes(grid[y][x])) continue;
    const o = (y * w + x) * 4;
    moved.push([x, y - lift, canvas.slice(o, o + 4)]);
    canvas.fill(0, o, o + 4);
  }
  for (const [x, y, c] of moved) canvas.set(c, (y * w + x) * 4);
}

// Dress one frame. `raw` is untouched; returns a new canvas.
export function dress(raw, w, h, name, m, state, opts = {}) {
  const canvas = raw.slice();
  const grid = readGrid(raw, w, h);
  if (name === 'Lightbulb' || name === 'Thinking') raiseProps(canvas, w, h, grid, name === 'Thinking' ? 8 : 6);
  const put = makePainter(canvas, w, h);
  if (!m) return canvas;
  if (opts.santa) { if (!opts.noScarf) drawSuit(put, m, grid); }
  else if (!opts.noScarf) drawScarf(put, m, grid, { psi: Math.round(state.psi), flutter: opts.flutter ?? null, centre: opts.centre ?? 0 });
  if (opts.noHat) return canvas;
  const clay = (x, y) => 'cd'.includes(grid[y]?.[x] ?? '.');
  const both = [...m.arm].some(x => x < m.cx) && [...m.arm].some(x => x > m.cx);
  if (both && !opts.hatOffset) {
    // Both hands up: the original draws them on top of the head, exactly where
    // the hat sits. Slide them out to the sides so the cheer still reads.
    const reach = Math.max(...[...m.arm].map(x => { let n = 0; while (clay(x, m.top.get(x) - 1 - n)) n += 1; return n; }));
    for (let x = m.L; x <= m.R; x += 1) for (let y = 0; y < m.top.get(x); y += 1) if (clay(x, y)) canvas.fill(0, (y * w + x) * 4, (y * w + x) * 4 + 4);
    drawHat(put, m, hatPose(state.phi, opts.stream));
    for (const [x0, edge] of [[m.L - 3, m.L], [m.R + 1, m.R]]) for (let i = 0; i < 3; i += 1) {
      const t = m.top.get(edge);
      for (let y = t - reach; y < t + 4; y += 1) put(x0 + i, y, 'c');
    }
    return canvas;
  }
  drawHat(put, m, hatPose(state.phi, opts.stream), opts.hatOffset);
  // One raised arm waves in front of the hat.
  if (!opts.hatOffset) for (const x of m.arm) for (let y = 0; y < m.top.get(x) + 2; y += 1) {
    if (clay(x, y)) canvas.set(raw.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (y * w + x) * 4);
  }
  return canvas;
}
