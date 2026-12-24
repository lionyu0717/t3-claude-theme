import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { encodeIndexedPng, encodeWebp } from './atlas.mjs';
import { REST, dress, measure, readGrid, settled, step } from './xmas-rig.mjs';
import { SCENE_H, SCENE_W, buildScene } from './xmas-scene.mjs';

const root = new URL('./', import.meta.url);
// Clawd's Quest artwork is not licensed for redistribution, so it is not in this
// repository. Point CLAWD_REFERENCE at a folder with anims.json and game.pretty.js.
const reference = process.env.CLAWD_REFERENCE ? pathToFileURL(`${process.env.CLAWD_REFERENCE}/`) : new URL('reference/', root);
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toRGBA = (indices, palette) => {
  const out = new Uint8Array(indices.length * 4);
  indices.forEach((v, i) => { if (v !== 255 && palette[v]) out.set([...palette[v], 255], i * 4); });
  return out;
};
const animations = JSON.parse(await readFile(new URL('anims.json', reference), 'utf8'));
const source = await readFile(new URL('game.pretty.js', reference), 'utf8');
const anchors = {};

for (const match of source.matchAll(/(\w+):\{\s*cat:[\s\S]*?a0:\[([\d,]+)\]/g)) {
  const [x, y, width, height] = match[2].split(',').map(Number);
  anchors[match[1]] = { ax: x + width / 2, ay: y + height };
}

const cellWidth = 48;
const cellHeight = 40;
const columns = 32;

// All 25 original Clawd's Quest animations go into the sprite sheet. Pose tracks
// are shared between wide and compact routes so everything fits the 100k budget.
const USED = ['Walking', 'Running', 'CrabWalking', 'Waving', 'LookingAroundEyesOnly', 'LookingAround', 'Swaying', 'Meditating', 'Pointing', 'Lightbulb', 'Jumping', 'JumpingHappy', 'DancingHappy', 'BreakDancing', 'Hula', 'Turning', 'Thinking', 'Facepalm', 'Disappointed', 'Dizzy', 'Spark', 'Desktop', 'Laptop', 'Confetti', 'Excited'];

function buildSkinAtlas(christmas = false) {
  const frames = [];
  const frameIds = new Map();
  const sequences = {};
  const addFrame = (canvas) => {
    const key = Buffer.from(canvas).toString('base64');
    if (!frameIds.has(key)) {
      frameIds.set(key, frames.length);
      frames.push(canvas);
    }
    return frameIds.get(key);
  };

  // The Christmas edition swaps the Spark easter egg for the tree and snowman.
  // Its frames are dressed on demand while the scripts play (see Wardrobe).
  const raw = {};
  const usedList = christmas ? USED.filter(name => name !== 'Spark') : USED;
  for (const name of usedList) {
    const animation = animations[name];
    if (!anchors[name]) throw new Error(`Missing original anchor for ${name}`);
    const palette = animation.palette.map(hex);
    sequences[name] = animation.frames.map(frame => {
      const canvas = new Uint8Array(cellWidth * cellHeight * 4);
      const image = toRGBA(frame, palette);
      const offsetX = cellWidth / 2 - anchors[name].ax;
      const offsetY = cellHeight - anchors[name].ay;
      for (let y = 0; y < animation.h; y += 1) {
        for (let x = 0; x < animation.w; x += 1) {
          const targetX = x + offsetX;
          const targetY = y + offsetY;
          if (targetX < 0 || targetX >= cellWidth || targetY < 0 || targetY >= cellHeight) {
            throw new Error(`Original frame exceeds atlas cell for ${name}`);
          }
          const start = (y * animation.w + x) * 4;
          canvas.set(image.subarray(start, start + 4), (targetY * cellWidth + targetX) * 4);
        }
      }
      if (christmas) { (raw[name] ??= []).push(canvas); return null; }
      return addFrame(canvas);
    });
  }
  const wardrobe = christmas ? new Wardrobe(raw, addFrame) : null;

  const finish = () => {
  const cols = christmas ? 1 : columns;
  const sheetWidth = cols * cellWidth;
  const sheetHeight = Math.ceil(frames.length / cols) * cellHeight;
  if (sheetHeight > 16383) throw new Error(`Atlas too tall: ${frames.length} frames`);
  const sheet = new Uint8Array(sheetWidth * sheetHeight * 4);
  frames.forEach((frame, index) => {
    const offsetX = (index % cols) * cellWidth;
    const offsetY = Math.floor(index / cols) * cellHeight;
    for (let y = 0; y < cellHeight; y += 1) {
      const row = frame.subarray(y * cellWidth * 4, (y + 1) * cellWidth * 4);
      sheet.set(row, ((offsetY + y) * sheetWidth + offsetX) * 4);
    }
  });
  return { sheetWidth, sheetHeight, image: (christmas ? encodeWebp : encodeIndexedPng)(sheetWidth, sheetHeight, sheet), frameCount: frames.length };
  };
  return { sequences, wardrobe, finish };
}

// Dresses raw frames while carrying the hat and scarf physics from one frame to
// the next, across the whole script. After every move the outfit keeps swinging
// on the idle body until it comes to rest, so nothing snaps back into place.
class Wardrobe {
  constructor(raw, addFrame) {
    this.raw = raw;
    this.addFrame = addFrame;
    this.poses = {};
    this.loops = new Map();
    for (const [name, list] of Object.entries(raw)) this.poses[name] = list.map(c => measure(readGrid(c, cellWidth, cellHeight)));
    // Hands meet above the head here, which hides the head's top edge.
    const spin = this.poses.BreakDancing, held = spin[71], low = (i) => {
      const grid = readGrid(raw.BreakDancing[i], cellWidth, cellHeight);
      return grid.findIndex(row => row.includes('k'));
    };
    if (!spin[72]) {
      const dy = low(72) - low(71);
      spin[72] = { ...held, t0: held.t0 + dy, eyeTop: held.eyeTop + dy, eyeBottom: held.eyeBottom + dy, top: new Map([...held.top].map(([x, y]) => [x, y + dy])) };
    }
    this.reset();
    this.IDLE = this.idle();
    this.FLIP = this.idle({ phi: 0, psi: 0 }, 2);
  }

  reset() { this.state = { ...REST }; this.prev = this.poses.Walking[0]; }
  settled() { return settled(this.state); }
  idle(state = REST, centre = 0) { return this.addFrame(dress(this.raw.Walking[0], cellWidth, cellHeight, 'Walking', this.poses.Walking[0], { ...REST, ...state }, { centre })); }

  // wind: pixels per frame the whole body travels through the lane.
  frame(name, index, wind = 0) {
    const raw = this.raw[name][index], opts = {};
    let m = this.poses[name][index];
    if (name === 'BreakDancing') {
      // The hat is flung off when the spin starts and caught again on the jump.
      const flat = (i, dy) => { const p = this.poses[name][i]; return { ...p, leftPanel: 0, rightPanel: 0, arm: new Set(), top: new Map([...p.top.keys()].map(x => [x, p.t0 + dy])) }; };
      const up = { 31: [30, -4], 32: [30, -11], 33: [30, -19], 34: [30, -28], 67: [71, -27], 68: [71, -20], 69: [71, -13], 70: [71, -6] }[index];
      if (index >= 31 && index <= 70) {
        let canvas = raw;
        if (index >= 69) canvas = dress(raw, cellWidth, cellHeight, name, m, REST, { noHat: true });
        if (up) canvas = dress(canvas, cellWidth, cellHeight, name, flat(...up), { ...REST, phi: 0 }, { noScarf: true, hatOffset: { dx: 0, dy: 0 } });
        this.state = { ...REST, phi: 0 }; this.prev = m ?? this.prev;
        return this.addFrame(canvas);
      }
    }
    if (m) {
      const side = m.rightPanel >= 3 && m.rightPanel < 7 ? 1 : -1;
      this.state = step(this.state, m.L - this.prev.L + wind, m.t0 - this.prev.t0, side);
      this.prev = m;
    }
    if (name === 'Running' && index >= 4) { opts.stream = (index >> 1) & 1 ? 'streamB' : 'streamA'; opts.flutter = (index >> 1) & 1; }
    return this.addFrame(dress(raw, cellWidth, cellHeight, name, m, this.state, opts));
  }

  // One settled cycle of a repeating clip.
  loop(name, from, to, wind = 0) {
    const key = `${name}-${from}-${to}`;
    if (!this.loops.has(key)) {
      this.reset();
      let ids = [];
      const dry = this.addFrame; this.addFrame = () => null;
      for (let round = 0; round < 4; round += 1) for (let i = from; i <= to; i += 1) this.frame(name, i, wind);
      this.addFrame = dry;
      for (let i = from; i <= to; i += 1) ids.push(this.frame(name, i, wind));
      this.loops.set(key, { ids, state: { ...this.state }, prev: this.prev });
    }
    const { ids, state, prev } = this.loops.get(key);
    this.state = { ...state }; this.prev = prev;
    return ids;
  }

  swing() { return this.frame('Walking', 0); }
}

// ---------------------------------------------------------------------------
// Clawd's home: the strip on top of the composer card.
//
//   walk  = Walking, loop 5-9 at up to 19 fps   (game R0.walk)
//   run   = Running, start frame 5, loop 5-16   (game R0.run)
//   crab  = CrabWalking, loop 4-10              (game R0.crabRun minus duplicate 11)
//   idle  = Walking frame 0, a symmetric front pose
// ---------------------------------------------------------------------------
const HOME = 6;
const HOME_FACING = -1;
const SCENE_RIGHT = 108; // scenery starts right next to Clawd's home spot

// stride = how far a planted foot travels per frame, measured on the sprites
// (walk 1.8, run 3.75, crab 3.7 sprite px) and equal to the game's own speeds.
// The body must move exactly this far per frame or the feet slide.
const gaits = {
  walk: { name: 'Walking', start: [3], loop: [5, 9], stop: [3], fps: 12, stride: 3.6 },
  amble: { name: 'Walking', start: [3], loop: [5, 9], stop: [3], fps: 10, stride: 3.6 },
  run: { name: 'Running', start: [3, 4], loop: [5, 8], stop: [3], fps: 16, stride: 7.5 },
  crab: { name: 'CrabWalking', start: [3], loop: [4, 7], stop: [3], fps: 13, stride: 7.4 },
};
// Head wind felt by the hat and scarf while travelling (sprite px per frame).
const gaitWind = { Walking: 0.6, Running: 3, CrabWalking: 0.8 };

// Every lane width shares one route in real pixels, so strides are always true
// and resizing the window can never put legs and position out of step.
const LANE = 230;
const LANE_MIN = 340;

const cssPx = (n) => n === 0 ? '0' : `${n}px`;
let atlasColumns = columns; // set per skin while its CSS is generated
const position = (index) => `${cssPx(-(index % atlasColumns) * cellWidth * 2)} ${cssPx(-Math.floor(index / atlasColumns) * cellHeight * 2)}`;
const pct = (time, duration, digits = duration > 200 ? 3 : 2) => `${Number((time / duration * 100).toFixed(digits))}%`;

class Script {
  // x is the distance from home in CSS pixels (0 = home on the right).
  constructor(wardrobe = null) {
    this.t = 0;
    this.x = 0;
    this.facing = HOME_FACING;
    this.frame = null;
    this.bg = [];
    this.pos = [];
    this.moves = [];
    this.marks = [];
    this.wardrobe = wardrobe;
    this.prop = [];
    wardrobe?.reset();
    this.key();
  }

  mark(label) { this.marks.push({ label, t: this.t }); return this; }

  show(frame) {
    if (frame !== this.frame) { this.bg.push([this.t, frame]); this.frame = frame; }
    return this;
  }

  key(steps) { this.pos.push({ t: this.t, x: this.x, facing: this.facing, steps }); return this; }

  // Christmas scenery changes (tree, snowman, gifts).
  scene(name) { this.prop.push({ t: this.t, name }); return this; }

  // Let hat and scarf swing out on the idle body.
  settle() {
    if (!this.wardrobe) return this;
    for (let i = 0; i < 16 && !this.wardrobe.settled(); i += 1) { this.show(this.wardrobe.swing()); this.t += 1 / 12; }
    this.wardrobe.reset();
    return this.show(this.IDLE);
  }

  rest(seconds) { this.show(this.IDLE); this.t += seconds; return this; }

  // Repeating clip, written frame by frame into the one pose timeline. (Separate
  // overlay animations ran only once and lost sync after the first cycle.)
  cycle(name, from, to, fps, count, wind = 0) {
    const ids = this.wardrobe ? this.wardrobe.loop(name, from, to, wind) : this.sequences[name].slice(from, to + 1);
    const start = this.t;
    for (let i = 0; i < count; i += 1) { this.show(ids[i % ids.length]); this.t = start + (i + 1) / fps; }
    return ids;
  }

  play(name, from, to, fps = 12, repeat = 1, cut = false) {
    const sequence = this.sequences[name];
    if (to >= sequence.length) throw new Error(`${name} has no frame ${to}`);
    if (repeat > 1) {
      this.cycle(name, from, to, fps, (to - from + 1) * repeat);
      return cut ? this : this.show(this.IDLE);
    }
    if (this.wardrobe) {
      for (let index = from; index <= to; index += 1) { this.show(this.wardrobe.frame(name, index)); this.t += 1 / fps; }
      return cut ? this : this.settle();
    }
    for (let round = 0; round < repeat; round += 1) {
      for (let index = from; index <= to; index += 1) {
        this.show(sequence[index]);
        this.t += 1 / fps;
      }
    }
    this.show(this.IDLE);
    return this;
  }

  // Turn only while showing the symmetric front pose, so the flip is invisible.
  face(direction) {
    if (direction === this.facing) return this;
    if (this.wardrobe) {
      // The pompom tips over the head: upright (symmetric) at the instant of the flip.
      const w = this.wardrobe, pose = (phi, centre, dt) => { this.show(centre === 2 ? w.FLIP : w.idle({ phi }, centre)); this.t += dt; };
      this.show(this.IDLE); this.t += 0.12;
      pose(-0.7, 0, 0.07); pose(-0.38, 1, 0.07); pose(0, 2, 0.07);
      this.facing = direction;
      this.key();
      pose(0, 2, 0.07); pose(-0.38, 1, 0.07); pose(-0.7, 0, 0.07); pose(-1.32, 0, 0.12);
      return this.show(this.IDLE);
    }
    this.show(this.IDLE);
    this.t += 0.3;
    this.facing = direction;
    this.key();
    this.t += 0.18;
    return this;
  }

  // Walk to a point `steps` strides away from home, or back home with steps = 0.
  go(steps, gaitName = 'walk') { return this.travel(steps * gaits[gaitName].stride, gaitName); }

  travel(target, gaitName) {
    const gait = gaits[gaitName], from = this.x, distance = Math.abs(target - from);
    if (distance < 1e-6) return this;
    const steps = Math.round(distance / gait.stride);
    this.face(target > from ? -1 : 1);
    const stepFrame = (index) => (this.wardrobe ? this.wardrobe.frame(gait.name, index, gaitWind[gait.name]) : this.sequences[gait.name][index]);
    for (const index of gait.start) { this.show(stepFrame(index)); this.t += 1 / gait.fps; }
    this.key(steps);
    const start = this.t;
    const ids = this.cycle(gait.name, gait.loop[0], gait.loop[1], gait.fps, steps, gaitWind[gait.name]);
    this.x = target;
    this.key();
    this.moves.push({ start, end: this.t, from, to: target, steps, fps: gait.fps, gait: gaitName, ids });
    for (const index of gait.stop) { this.show(stepFrame(index)); this.t += 1 / gait.fps; }
    return this.wardrobe ? this.settle() : this.show(this.IDLE);
  }

  home(gaitName = 'walk') { return this.travel(0, gaitName).face(HOME_FACING); }

  finish(period) {
    if (this.x !== 0 || this.facing !== HOME_FACING) throw new Error('Script must end at home');
    if (this.t > period) throw new Error(`Script runs ${this.t.toFixed(1)}s, longer than ${period}s`);
    this.show(this.IDLE);
    this.period = period;
    return this;
  }
}

// Rare, unhurried 12-minute idle cycle. The Christmas scenery only visits: the
// tree and the snowman are each put up, enjoyed and cleared away again, because
// the lane is transparent and the conversation scrolls behind it.
function ambient(script) {
  const xmas = Boolean(script.wardrobe);
  const s = script;
  if (xmas) s.scene('none');
  s.rest(0.5).mark('打招呼').play('Waving', 3, 15)
    .rest(30).mark('眨眼张望').play('LookingAroundEyesOnly', 1, 40)
    .rest(46).mark('散步哼歌')
    .go(36, 'amble').rest(0.9).play('LookingAround', 4, 29).rest(0.7)
    .go(60, 'amble').play('Swaying', 4, 47).rest(1.2)
    .home('amble');
  if (xmas) {
    s.rest(36).mark('装点圣诞树')
      .play('JumpingHappy', 3, 8, 14, 1, true).scene('tree').play('JumpingHappy', 9, 19, 14).rest(0.4)
      .go(14, 'amble').rest(0.3).play('Excited', 2, 20, 14).scene('balls').rest(0.8)
      .play('JumpingHappy', 3, 8, 14, 1, true).scene('star').play('JumpingHappy', 9, 19, 14).rest(0.6)
      .play('Pointing', 3, 15).scene('gifts').rest(1)
      .mark('拆礼物').play('Excited', 2, 20, 14).scene('open').play('Confetti', 2, 32).rest(2)
      .play('Waving', 3, 15).rest(1.5).scene('none').home('amble');
  }
  s.rest(xmas ? 44 : 62).mark(xmas ? '冥想' : '冥想与晨星').play('Meditating', 2, 58).rest(1.2);
  if (!xmas) s.play('Spark', 2, 67, 13);
  s.rest(xmas ? 52 : 72).mark('远足探险')
    .go(63, 'walk').rest(0.8).play('Pointing', 3, 41).rest(0.5).play('Lightbulb', 2, 47)
    .play('JumpingHappy', 3, 19, 14).rest(0.25)
    .home('run').rest(0.3).play('DancingHappy', 4, 37);
  if (xmas) {
    s.rest(48).mark('堆雪人')
      .play('Excited', 2, 11, 14, 1, true).scene('roll').play('Excited', 12, 20, 14).rest(0.4)
      .scene('base').play('Swaying', 4, 24).rest(0.3)
      .play('Excited', 2, 20, 14).scene('body').rest(0.6)
      .play('JumpingHappy', 3, 10, 14, 1, true).scene('snowman').play('JumpingHappy', 11, 19, 14).rest(0.6)
      .play('Waving', 3, 15).rest(4).scene('none');
  }
  return s
    .rest(xmas ? 52 : 68).mark('螃蟹步与草裙舞')
    .go(18, 'crab').rest(0.4).play('Hula', 2, 52).rest(0.5).play('Turning', 2, 25).rest(0.4)
    .home('crab')
    .rest(xmas ? 56 : 64).mark('想太多')
    .go(20, 'amble').rest(0.6).play('Thinking', 2, 35).rest(0.6).play('Facepalm', 2, 32).rest(0.4)
    .play('Disappointed', 2, 41).rest(0.6).play('Dizzy', 2, 39).rest(0.5)
    .home('amble')
    .rest(xmas ? 90 : 158).mark('压轴街舞派对')
    .play('Jumping', 3, 19, 14).rest(0.2).play('BreakDancing', 2, 96, 14).rest(0.3)
    .play('Confetti', 2, 32).rest(0.3).play('Excited', 2, 20, 14)
    .finish(720);
}

// 3-minute working cycle.
function working(script) {
  if (script.wardrobe) script.scene('none');
  const laptop = () => script.play('Laptop', 2, 16, 12, 1, true).play('Laptop', 17, 33, 12, 4, true).play('Laptop', 34, 41, 16);
  script.rest(0.35).mark('开工').play('JumpingHappy', 3, 19, 14)
    .rest(1.0).mark('打开笔记本'); laptop();
  script.rest(3.5).mark('思考').play('Thinking', 2, 35)
    .rest(2.5).mark('搬出台式机')
    .go(32, 'amble').rest(0.4)
    .play('Desktop', 2, 14, 12, 1, true).play('Desktop', 15, 75, 12, 1, true).play('Desktop', 76, 86, 16)
    .rest(0.6).home('amble')
    .rest(3.5).mark('遇到 bug').play('Dizzy', 2, 39).rest(0.4).play('Facepalm', 2, 32)
    .rest(3).mark('灵光一闪').play('Lightbulb', 2, 47).rest(0.3).play('Excited', 2, 20, 14)
    .rest(2).mark('赶紧记下来'); laptop();
  script.rest(5).mark('哼歌松口气').play('Swaying', 4, 47)
    .rest(4).mark('最后一轮冲刺'); laptop();
  return script.rest(6).mark('眨眼休息').play('LookingAroundEyesOnly', 1, 40)
    .finish(180);
}

function backgroundKeyframes(events, duration, idleFrame, exact = new Set()) {
  const groups = new Map();
  for (const [time, frame] of [...events, [duration, idleFrame]]) {
    if (!groups.has(frame)) groups.set(frame, []);
    // Leg poses get one more decimal, so they change within 1ms of the body moving.
    groups.get(frame).push(pct(time, duration, duration < 20 ? 2 : exact.has(frame) ? 4 : 3));
  }
  return [...groups].map(([frame, list]) => `${[...new Set(list)].join(',')}{background-position:${position(frame)}}`).join('');
}

function buildSkin({ id, prefix, pngName, christmas = false }) {
  const atlas = buildSkinAtlas(christmas);
  const { sequences, wardrobe } = atlas;
  atlasColumns = christmas ? 1 : columns;
  const IDLE = christmas ? wardrobe.IDLE : sequences.Walking[0];
  if (IDLE !== 0) throw new Error('Reduced-motion rule expects the idle pose at 0 0');
  if (anchors.Walking.ax !== animations.Walking.w / 2) throw new Error('Idle pose is not centred');
  {
    const frame = animations.Walking.frames[0];
    const { w, h } = animations.Walking;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      if (frame[y * w + x] !== frame[y * w + (w - 1 - x)]) throw new Error('Idle pose is not symmetric');
    }
  }
  const makeScript = () => {
    const s = new Script(wardrobe);
    s.sequences = sequences;
    s.IDLE = IDLE;
    return s.show(IDLE);
  };
  const scripts = { home: ambient(makeScript()), work: working(makeScript()) };
  const GAIT_FRAMES = new Set(Object.values(scripts).flatMap(script => script.moves.flatMap(move => move.ids)));
  const poseKeyframes = (key, script) => `@keyframes ${prefix}-pose-${key}{${backgroundKeyframes(script.bg, script.period, IDLE, GAIT_FRAMES)}}`;
  const routeKeyframes = (key, script) => {
    const points = [...script.pos, { t: script.period, x: 0, facing: HOME_FACING }];
    const route = points.map(({ t, x, facing, steps }) => `${pct(t, script.period, 4)}{right:${cssPx(Number((HOME + x).toFixed(2)))};scale:${facing} 1${steps ? `;animation-timing-function:steps(${steps},end)` : ''}}`).join('');
    return `@keyframes ${prefix}-route-${key}{${route}}`;
  };
  // Scenery stage on the y axis; the fairy lights toggle on the x axis.
  const propKeyframes = (key, script) => {
    const groups = new Map();
    script.prop.forEach(({ t, name }, i) => {
      const list = groups.get(name) ?? [];
      list.push(pct(t, script.period, 3));
      if (i === script.prop.length - 1) list.push('100%');
      groups.set(name, list);
    });
    return `@keyframes ${prefix}-prop-${key}{${[...groups].map(([name, list]) => `${list.join(',')}{background-position-y:${cssPx(-scene.row[name] * SCENE_H * 2)}}`).join('')}}`;
  };
  const actionKeyframes = (name, sourceName, from, to, fps = animations[sourceName].fps) => {
    const events = [];
    wardrobe?.reset();
    for (let index = from; index <= to; index += 1) events.push([(index - from) / fps, wardrobe ? wardrobe.frame(sourceName, index) : sequences[sourceName][index]]);
    const duration = (to - from + 1) / fps;
    return { name, css: `@keyframes ${prefix}-${name}{${backgroundKeyframes(events, duration, IDLE)}}`, duration };
  };
  const wave = actionKeyframes('wave', 'Waving', 3, 15);
  const confetti = actionKeyframes('confetti', 'Confetti', 2, 32);
  const excited = actionKeyframes('excited', 'Excited', 2, 20, 14);
  const { sheetWidth, sheetHeight, image, frameCount } = atlas.finish();
  const scene = christmas ? buildScene() : null;

  const themeSel = `html[data-theme-id="${id}"]`;
  const shell = `${themeSel} [data-slot="composer-shell"]`;
  const host = '[data-slot="composer-host"]';
  const activeButtons = 'button[aria-label="Stop generation"],button[aria-label="Stopping"],button[aria-label="Steer message"],button[aria-label="Queue message"],button[aria-label="Update queued message"]';
  const running = `${shell}:has(${activeButtons})`;
  const track = (key) => `${prefix}-pose-${key} ${scripts[key].period}s steps(1, end) infinite, ${prefix}-route-${key} ${scripts[key].period}s steps(1, end) infinite`;
  const reactions = [
    [`${shell}:hover:not(:has(${host}:hover))`, wave, true],
    [`${shell}:active:not(:has(${host}:active))`, confetti],
    [`${shell}:has(button[aria-label="Submit message"]:active)`, excited],
  ];
  // Pose, route and scenery pause together, so they resume in step.
  const reactionCss = reactions.map(([sel, action, hover]) => {
    const rule = `${sel}::after { animation: var(--clawd-track), ${prefix}-${action.name} ${action.duration}s steps(1, end) 1 forwards; animation-play-state: paused, paused, running; }${christmas ? `\n${sel}::before { animation-play-state: paused, running; }` : ''}`;
    return hover ? `@media (hover: hover) and (pointer: fine) {\n${rule}\n}` : rule;
  }).join('\n');

  const xmasCss = christmas ? `
/* Scenery behind Clawd: tree, snowman, gifts (composer-shell::before). */
${shell}::before {
  content: "" !important;
  display: block !important;
  position: absolute !important;
  inset: auto ${SCENE_RIGHT}px calc(100% - var(--clawd-lane-height)) auto !important;
  width: ${SCENE_W * 2}px !important;
  height: ${SCENE_H * 2}px !important;
  border: 0 !important;
  border-radius: 0 !important;
  z-index: 0 !important;
  opacity: 1 !important;
  background-color: transparent !important;
  background-image: url("data:image/webp;base64,${encodeWebp(scene.w, scene.h, scene.sheet).toString('base64')}") !important;
  background-size: ${scene.w * 2}px ${scene.h * 2}px !important;
  background-repeat: no-repeat !important;
  background-position: 0 0; /* animated: must not be !important */
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  image-rendering: pixelated;
  pointer-events: none !important;
  animation: var(--xmas-scene), ${prefix}-lights 4s steps(1, end) infinite;
}
/* A new conversation has no text to cover, so there the whole scene stays up. */
${themeSel} [data-chat-composer-stack]:has(> div:first-child h1) [data-slot="composer-shell"]::before {
  animation-name: none, ${prefix}-lights;
  background-position: 0 ${cssPx(-scene.row.full * SCENE_H * 2)};
}
${propKeyframes('home', scripts.home)}
@keyframes ${prefix}-lights { 50% { background-position-x: ${-SCENE_W * 2}px; } }
@media (prefers-reduced-motion: reduce) {
  ${shell}::before { animation: none !important; }
}
` : '';

  const css = `/* Clawd's home is the strip above the composer card. One pose timeline and
 * one route timeline per state, always started together. Generated by build-clawd.mjs; edit the script there.
 */
/* T3 0.1.15 moved composer-shell/host outside <form data-chat-composer-form>.
 * A container query only matches descendants of the container, so put the size
 * container on whichever ancestor wraps composer-shell (stack in 0.1.15+, form in older builds). */
${themeSel} :is([data-chat-composer-stack], [data-chat-composer-form]) {
  container: t3-clawd / inline-size;
}

${shell} {
  --clawd-lane-height: 80px;
  --clawd-sprite: var(--theme-background-image);
  --clawd-track: none;
${christmas ? '  --xmas-scene: none;\n' : ''}  position: relative;
  padding-block-start: var(--clawd-lane-height) !important;
}

@container t3-clawd (min-width: ${LANE_MIN}px) {
  ${shell} { --clawd-track: ${track('home')};${christmas ? ` --xmas-scene: ${prefix}-prop-home 720s steps(1, end) infinite;` : ''} }
  ${running} { --clawd-track: ${track('work')};${christmas ? ' --xmas-scene: none;' : ''} }
}

${shell}::after {
  content: "";
  position: absolute;
  inset: auto ${HOME}px calc(100% - var(--clawd-lane-height)) auto;
  width: 96px;
  height: 80px;
  z-index: 1;
  opacity: 1 !important;
  background: var(--clawd-sprite) ${position(IDLE)} / ${sheetWidth * 2}px ${sheetHeight * 2}px no-repeat;
  image-rendering: pixelated;
  pointer-events: auto;
  scale: ${HOME_FACING} 1;
  animation: var(--clawd-track);
}

/* Reactions borrow the sprite while pose and route hold their place. */
${reactionCss}

${shell}[data-clawd-runtime]::after,
${shell}[data-clawd-runtime]::before {
  content: none !important;
}

${Object.entries(scripts).map(([key, script]) => [
  poseKeyframes(key, script),
  routeKeyframes(key, script),
].join('\n')).join('\n')}
${wave.css}
${confetti.css}
${excited.css}
${xmasCss}
`;

  // Build-time invariants: a failure stops the build.
  for (const [key, script] of Object.entries(scripts)) {
    for (const point of script.pos) {
      if (point.x < -1e-6 || point.x > LANE) throw new Error(`${key} leaves lane at ${point.t}`);
    }
    const frameAt = (time) => {
      let current = IDLE;
      for (const [t, frame] of script.bg) { if (t <= time + 1e-9) current = frame; else break; }
      return current;
    };
    for (const [time, frame] of script.bg) {
      if (!GAIT_FRAMES.has(frame)) continue;
      const move = script.moves.find(m => time >= m.start - 1e-6 && time < m.end - 1e-6);
      if (!move) throw new Error(`${id}/${key}: gait frame shown while standing at ${time.toFixed(3)}s`);
    }
    for (const move of script.moves) {
      const gait = gaits[move.gait], stride = Math.abs(move.to - move.from) / move.steps;
      if (Math.abs(stride / gait.stride - 1) > 0.05) throw new Error(`${id}/${key}: feet slide, ${stride.toFixed(2)}px per ${move.gait} frame instead of ${gait.stride}`);
      for (let i = 0; i < move.steps; i += 1) {
        if (frameAt(move.start + i / move.fps + 1e-4) !== move.ids[i % move.ids.length]) throw new Error(`${id}/${key}: wrong leg pose at step ${i} of the ${move.gait} at ${move.start.toFixed(2)}s`);
      }
      if (GAIT_FRAMES.has(frameAt(move.end + 1e-4))) throw new Error(`${id}/${key}: still walking after arrival`);
    }
    for (let i = 1; i < script.pos.length; i += 1) {
      if (script.pos[i].facing !== script.pos[i - 1].facing && frameAt(script.pos[i].t) !== (wardrobe ? wardrobe.FLIP : IDLE)) throw new Error(`${id}/${key}: turned mid-pose`);
    }
  }

  const report = Object.fromEntries(Object.entries(scripts).map(([key, script]) => [key, {
    period: script.period,
    active: Number(script.t.toFixed(1)),
    marks: script.marks.map(m => `${m.label}@${m.t.toFixed(1)}s`),
  }]));
  return { id, pngName, png: image, css, scripts, report, frameCount, prefix };
}

const cssUrl = new URL('theme.css', root);
const currentCss = await readFile(cssUrl, 'utf8');
const markers = ["/* Clawd's home is the strip", '/* One sprite, one position track', '/* Layout reserves', '/* A small CSS state machine'];
const existing = markers.map(marker => currentCss.indexOf(marker)).find(index => index >= 0) ?? -1;
const ending = currentCss.indexOf('body {', existing);
if (existing < 0 || ending < 0) throw new Error('Clawd CSS region missing');
const headCss = currentCss.slice(0, existing);
const baseCss = currentCss.slice(ending);

const classic = buildSkin({ id: 't3-claude', prefix: 't3-clawd', pngName: 'clawd.png', christmas: false });
const christmas = buildSkin({ id: 't3-claude-christmas', prefix: 't3-xmas', pngName: 'clawd-christmas.webp', christmas: true });

// Tiny pixel-art ornaments for the interface, as inline SVG (2px per pixel).
const pixelSvg = (rows, palette) => {
  const paths = Object.entries(palette).map(([key, color]) => {
    let d = '';
    rows.forEach((row, y) => { for (const run of row.matchAll(new RegExp(`${key}+`, 'g'))) d += `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`; });
    return d ? `%3Cpath fill='${color.replace('#', '%23')}' d='${d}'/%3E` : '';
  }).join('');
  return `url("data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${rows[0].length} ${rows.length}' shape-rendering='crispEdges'%3E${paths}%3C/svg%3E")`;
};
const LIGHT_STRING = pixelSvg([
  'gg..............gggg..............gggg..............gg',
  '..ggg........ggg....ggg........ggg....ggg........ggg..',
  '.....gg.kk.gg..........gg.kk.gg..........gg.kk.gg.....',
  '.......grrg..............gyyg..............gllg.......',
  '........rR................yY................lL........',
  '........rr................yy................ll........',
], { g: '#2f7a55', k: '#1f5a3f', r: '#c8323c', R: '#f08a86', y: '#e3a83a', Y: '#ffe2a0', l: '#4b8fc4', L: '#a9d4f2' });
const HOLLY = pixelSvg([
  '..gg..........gg..',
  '.gGGgg..rr..ggGGg.',
  'gGGlGGgrRrrgGGlGGg',
  '.gGGlGGrrrrGGlGGg.',
  'gGGGGlrRrrrRlGGGGg',
  '.ggGGGrrrrrrGGGgg.',
  '...ggg.rr.rrggg...',
], { g: '#1f5a3f', G: '#34855d', l: '#6fb58c', r: '#c8323c', R: '#f6a5a0' });
const BOW = pixelSvg([
  '.rrr......rrr.',
  'rRRRrrWWrrRRRr',
  'rRRRRWWWWRRRRr',
  'rRRRRWWWWRRRRr',
  'rRRrrrWWrrrRRr',
  '.rr.rRr.rRr.r.',
  '...rRr...rRr..',
], { r: '#a62a35', R: '#d6464e', W: '#e3a83a' });
const CANDY = 'repeating-linear-gradient(135deg, #c8323c 0 4px, #fff8ec 4px 8px)';

const X = 'html[data-theme-id="t3-claude-christmas"]';
const xmasUiCss = `
/* Christmas interface: still ornaments only, nothing falls or blinks here. */

/* Fairy lights along the chat header. Dim while idle, lit while an agent works. */
${X} [data-chat-header] { position: relative; z-index: 1; }
${X} [data-chat-header]::after {
  content: "";
  position: absolute;
  inset: auto 0 -10px;
  height: 12px;
  background: ${LIGHT_STRING} 50% 0 / 108px 12px repeat-x;
  opacity: 0.62;
  pointer-events: none;
  transition: opacity 400ms ease, filter 400ms ease;
}
${X} [data-chat-header]:has(~ * button[aria-label="Stop generation"])::after {
  opacity: 1;
  filter: brightness(1.12) drop-shadow(0 1px 3px #e3a83a99);
}

/* Candy-cane marker on the open thread. */
${X} [data-thread-item] { position: relative; transition: background-color 120ms ease; }
${X} [data-thread-item]:has([data-sidebar-row][aria-current]:not([aria-current="false"]))::after {
  content: "";
  position: absolute;
  inset: 7px auto 7px 0;
  width: 4px;
  border-radius: 2px;
  background: ${CANDY};
  pointer-events: none;
}

/* Keep long greetings above the tree. */
${X} [data-chat-composer-stack] > div:first-child:has([data-draft-project-trigger], > div > div > h1) { bottom: 100% !important; }

/* Holly on the greeting and on the composer's corner. */
${X} [data-chat-composer-stack] > div:first-child h1::before {
  content: "";
  display: inline-block;
  width: 36px;
  height: 14px;
  margin-inline-end: 10px;
  vertical-align: 0.1em;
  background: ${HOLLY} center / contain no-repeat;
}
${X} [data-slot="composer-shell"] [data-slot="composer-host"]::before {
  content: "" !important;
  position: absolute !important;
  inset: -8px auto auto 22px !important;
  width: 36px !important;
  height: 14px !important;
  z-index: 2 !important;
  border-radius: 0 !important;
  background: ${HOLLY} center / contain no-repeat !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  pointer-events: none;
}

/* Your messages are gift cards tied with a bow. */
${X} [data-user-message-bubble] {
  border-color: color-mix(in srgb, var(--accent) 24%, var(--border)) !important;
  background: ${BOW} right 12px top 0 / 28px 14px no-repeat, var(--message-surface) !important;
}

${X} [data-slot="composer-host"]:focus-within {
  border-color: color-mix(in srgb, var(--accent) 48%, var(--border)) !important;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 13%, transparent), 0 3px 12px rgb(20 20 19 / 5%) !important;
}
${X} [data-slot="switch"][data-state="checked"] { background: #2f6b4f !important; }
html.dark[data-theme-id="t3-claude-christmas"] [data-slot="switch"][data-state="checked"] { background: #5a9e78 !important; }

/* Replies: pine links, berry and pine bullets, candy-cane rules. */
${X} .chat-markdown a {
  color: #2f6b4f;
  text-decoration-color: color-mix(in srgb, #2f6b4f 45%, transparent);
  text-underline-offset: 3px;
}
html.dark[data-theme-id="t3-claude-christmas"] .chat-markdown a { color: #84c29b; }
${X} .chat-markdown ul > li::marker { color: var(--accent); }
${X} .chat-markdown ul > li:nth-child(even)::marker { color: var(--update); }
${X} .chat-markdown hr { height: 4px; border: 0; border-radius: 2px; background: ${CANDY}; opacity: 0.75; }

${X} ::-webkit-scrollbar-thumb:hover { background: ${CANDY} padding-box !important; }
`;

const classicFullCss = `${headCss}${classic.css}${baseCss}`;
const christmasFullCss = `${headCss}${christmas.css}${baseCss}${xmasUiCss}`.replaceAll('data-theme-id="t3-claude"', 'data-theme-id="t3-claude-christmas"');

await writeFile(new URL('../t3-claude.png', root), classic.png);
await writeFile(new URL('clawd-christmas.webp', root), christmas.png);
await writeFile(cssUrl, classicFullCss);
await writeFile(new URL('theme.christmas.css', root), christmasFullCss);

// Standalone preview with a Classic / Christmas skin switcher.
const theme = JSON.parse(await readFile(new URL('../t3-claude.json', root), 'utf8'));
const fonts = theme.css.match(/@font-face\s*\{[^}]+\}/g).join('\n');
const classicPreviewCss = classicFullCss.replaceAll('var(--theme-background-image)', `url("data:image/png;base64,${classic.png.toString('base64')}")`);
const xmasPreviewCss = christmasFullCss.replaceAll('var(--theme-background-image)', `url("data:image/webp;base64,${christmas.png.toString('base64')}")`);
const jumps = {
  classic: Object.fromEntries(Object.entries(classic.scripts).map(([k, s]) => [k, s.marks])),
  christmas: Object.fromEntries(Object.entries(christmas.scripts).map(([k, s]) => [k, s.marks])),
};
const demo = `<!doctype html><html lang="zh-CN" data-theme-id="t3-claude-christmas"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Clawd Home Preview</title>
<style>${fonts}
${classicPreviewCss}
${xmasPreviewCss}
:root{--bg:#f5f4ed;--fg:#141413;--muted:#73726c;--card:#fffdf7;--line:#e8e6dc}
@media (prefers-color-scheme:dark){:root{--bg:#262624;--fg:#f5f4ed;--muted:#a6a39a;--card:#30302e;--line:#454540}}
*{box-sizing:border-box}body{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font:14px Georgia,serif}
.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 auto 10px;max-width:900px}
.bar button,.bar label{font:inherit;font-size:13px;padding:5px 10px;border:1px solid var(--line);border-radius:8px;color:var(--fg);background:var(--card);cursor:pointer}
.bar span{color:var(--muted);font-size:12px;margin-right:4px}
#clock{color:var(--muted);font:12px ui-monospace,Menlo,monospace;margin-left:auto}
[data-chat-composer-stack]{margin:40px auto 0;max-width:900px;width:var(--w,720px)}
[data-slot="composer-host"]{background:var(--card)!important;border:1px solid var(--line)!important;padding:16px;min-height:110px}
.note{max-width:900px;margin:14px auto;color:var(--muted);font-size:12px;line-height:1.6}
</style>
<div class="bar"><span>皮肤</span><button id="skinClassic">经典</button><button id="skinXmas">🎄 圣诞限定</button></div>
<div class="bar"><span>空闲</span><span id="home"></span></div>
<div class="bar"><span>工作中</span><span id="work"></span></div>
<div class="bar"><label><input type="checkbox" id="busy"> Agent 工作中</label><label>宽度 <input type="range" id="width" min="300" max="900" value="720"> <b id="wv">720</b>px</label><span id="clock"></span></div>
<div data-chat-composer-stack="true"><div data-slot="composer-shell"><div data-slot="composer-host"><form data-chat-composer-form="true"><div class="composer-tiptap" contenteditable="true">悬停输入框上方的活动区会招手，按下会撒花。</div></form></div></div></div>
<p class="note">按钮把时间线跳到该片段前 1 秒，之后按真实速度播放。宽度 ≥ ${LANE_MIN}px 时会走动，更窄时只原地待着。</p>
<script>
const jumps=${JSON.stringify(jumps)};
let skin='christmas';
const shell=document.querySelector('[data-slot="composer-shell"]'),host=shell.firstElementChild;
const sprite=()=>document.getAnimations().find(a=>a.effect&&a.effect.pseudoElement==='::after'&&/-pose-/.test(a.animationName));
const tracks=()=>document.getAnimations().filter(a=>/::(after|before)/.test(a.effect?.pseudoElement)&&/-(pose|route|prop)/.test(a.animationName));
function render(){for(const kind of ['home','work']){const box=document.getElementById(kind);box.textContent='';for(const m of jumps[skin][kind]){const b=document.createElement('button');b.textContent=m.label;b.onclick=()=>{busy.checked=kind==='work';setBusy();requestAnimationFrame(()=>{for(const a of tracks())a.currentTime=Math.max(0,m.t-1)*1000})};box.append(b)}}}
function setSkin(next){skin=next;document.documentElement.dataset.themeId=next==='christmas'?'t3-claude-christmas':'t3-claude';render()}
document.getElementById('skinClassic').onclick=()=>setSkin('classic');
document.getElementById('skinXmas').onclick=()=>setSkin('christmas');
const busy=document.getElementById('busy');
function setBusy(){const old=host.querySelector('button');if(busy.checked&&!old){const b=document.createElement('button');b.setAttribute('aria-label','Stop generation');b.hidden=true;host.append(b)}if(!busy.checked&&old)old.remove()}
busy.onchange=setBusy;
const width=document.getElementById('width');width.oninput=()=>{document.querySelector('[data-chat-composer-stack]').style.setProperty('--w',width.value+'px');document.getElementById('wv').textContent=width.value};
setInterval(()=>{const a=sprite();document.getElementById('clock').textContent=a?a.animationName+' '+(a.currentTime/1000).toFixed(1)+'s':'静止'},200);
render();
</script></html>`;
await writeFile(new URL('clawd-preview.html', root), demo);

if (process.env.CLAWD_DEBUG) {
  const classicSeq = buildSkinAtlas(false).sequences;
  const GAIT_FRAMES = new Set(Object.values(gaits).flatMap(g => classicSeq[g.name].slice(g.loop[0], g.loop[1] + 1)));
  await writeFile(process.env.CLAWD_DEBUG, JSON.stringify({ idle: position(0), gait: [...GAIT_FRAMES].map(position) }));
}
console.log(JSON.stringify({
  classic: { frames: classic.frameCount, pngBytes: classic.png.length, cssChars: classic.css.length, report: classic.report },
  christmas: { frames: christmas.frameCount, pngBytes: christmas.png.length, cssChars: christmas.css.length, report: christmas.report },
}, null, 1));
