'use strict';

const { MARBLE_CFG } = require('../shared/constants');

function makePrng(seed) {
  let s = (seed >>> 0) || 4242;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function addZone(out, kind, y0, H, rnd) {
  const W = MARBLE_CFG.TRACK_W;
  const cx = W * 0.5;
  const seg = (x1, y1, x2, y2, k = 'wall', rest = 0.48) => out.segments.push({
    x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2), kind: k, rest
  });
  const flip = rnd() > 0.5;

  // Gentle side funnel at top of every zone keeps flow centered
  if (kind === 'zigzag') {
    for (let i = 0; i < 4; i++) {
      const sy = y0 + 95 + i * 315;
      const goRight = (i % 2 === 0) ? flip : !flip;
      if (goRight) seg(28, sy, W - 155, sy + 205);
      else seg(W - 28, sy, 155, sy + 205);
      if (i < 3) out.bumpers.push({ x: goRight ? W - 82 : 82, y: sy + 185, r: 24, power: 290 });
      out.coins.push({ id: out.nextId++, x: goRight ? W - 190 : 190, y: sy + 115, r: 13 });
    }
    out.gates.push({ id: out.nextId++, x: cx, y: y0 + 680, w: 185, phase: rnd() * 3, period: 4.4, closedDur: 1.5 });
    return;
  }

  if (kind === 'fork_split') {
    // Center Y-divider + pivoting flap gate -> Risk Turbo vs Safe Plinko!
    seg(28, y0 + 20, cx - 108, y0 + 135);
    seg(W - 28, y0 + 20, cx + 108, y0 + 135);
    const fy = y0 + 255;
    // Triangle splitter wedge below the flap
    seg(cx, fy + 45, cx - 42, fy + 165);
    seg(cx, fy + 45, cx + 42, fy + 165);
    seg(cx, fy + 165, cx, y0 + H - 170, 'div', 0.42);
    out.flipGates.push({ id: out.nextId++, x: cx, y: fy - 5, len: 88, dir: flip ? 1 : -1, timer: 2.2 + rnd() * 1.4, manualT: 0 });
    out.forks.push({ x: cx, y: fy + 25, leftLabel: flip ? 'ПЛИНКО' : 'РИСК [!]', rightLabel: flip ? 'РИСК [!]' : 'ПЛИНКО' });

    const riskSide = flip ? 1 : -1;
    const rxMid = cx + riskSide * 205;
    const sxMid = cx - riskSide * 205;
    // Risk lane: fast steep chute + speed booster + pendulum challenge
    seg(cx + riskSide * 385, y0 + 360, rxMid + riskSide * 45, y0 + 540);
    out.boosts.push({ x: rxMid - riskSide * 45, y: y0 + 590, r: 34, vx: 0, vy: 360 });
    out.pendulums.push({ id: out.nextId++, px: rxMid, py: y0 + 620, len: 138, speed: 2.35, amp: 0.92, r: 22, bx: rxMid, by: y0 + 620 + 138 });
    out.boosts.push({ x: rxMid, y: y0 + 980, r: 34, vx: 0, vy: 340 });
    out.coins.push({ id: out.nextId++, x: rxMid, y: y0 + 490, r: 13 }, { id: out.nextId++, x: rxMid, y: y0 + 880, r: 13 });

    // Safe Plinko lane: staggered pegs + bouncy side bumpers
    for (let r = 0; r < 5; r++) {
      const py = y0 + 460 + r * 125;
      for (let c = -1; c <= 1; c++) {
        out.pegs.push({ x: sxMid + c * 84 + (r % 2 ? 32 : -32), y: py, r: 13 });
      }
    }
    out.bumpers.push({ x: sxMid, y: y0 + 1140, r: 25, power: 280 });
    // Converge funnel at exit
    seg(28, y0 + H - 155, cx - 105, y0 + H - 15);
    seg(W - 28, y0 + H - 155, cx + 105, y0 + H - 15);
    return;
  }

  if (kind === 'plinko') {
    seg(28, y0 + 25, cx - 140, y0 + 140);
    seg(W - 28, y0 + 25, cx + 140, y0 + 140);
    for (let r = 0; r < 7; r++) {
      const py = y0 + 250 + r * 145;
      const cols = r % 2 === 0 ? 6 : 5;
      const span = 620;
      for (let c = 0; c < cols; c++) {
        const px = (W - span) * 0.5 + (cols > 1 ? (c / (cols - 1)) * span : span * 0.5);
        out.pegs.push({ x: px, y: py, r: 13 });
      }
      if (r === 2 || r === 5) out.coins.push({ id: out.nextId++, x: cx + (r === 2 ? -130 : 130), y: py + 68, r: 13 });
    }
    out.bumpers.push({ x: 115, y: y0 + 620, r: 28, power: 330 }, { x: W - 115, y: y0 + 890, r: 28, power: 330 });
    seg(28, y0 + H - 145, cx - 110, y0 + H - 12);
    seg(W - 28, y0 + H - 145, cx + 110, y0 + H - 12);
    return;
  }

  if (kind === 'windmills') {
    seg(28, y0 + 40, cx - 95, y0 + 210);
    seg(W - 28, y0 + 40, cx + 95, y0 + 210);
    out.spinners.push({ id: out.nextId++, x: cx - 135, y: y0 + 440, arm: 110, blades: 4, speed: flip ? 2.2 : -2.2, angle: rnd() * Math.PI });
    out.spinners.push({ id: out.nextId++, x: cx + 135, y: y0 + 440, arm: 110, blades: 4, speed: flip ? -2.2 : 2.2, angle: rnd() * Math.PI });
    seg(cx - 210, y0 + 690, cx - 35, y0 + 810);
    seg(cx + 210, y0 + 690, cx + 35, y0 + 810);
    out.spinners.push({ id: out.nextId++, x: cx, y: y0 + 1015, arm: 128, blades: 3, speed: flip ? -2.6 : 2.6, angle: rnd() * Math.PI });
    out.slimes.push({ x: flip ? 115 : W - 265, y: y0 + 860, w: 155, h: 210 });
    out.coins.push({ id: out.nextId++, x: cx, y: y0 + 600, r: 13 });
    return;
  }

  if (kind === 'tubes_fans') {
    seg(28, y0 + 60, W - 230, y0 + 275);
    out.fans.push({ id: out.nextId++, x: W - 135, y: y0 + 430, r: 95, fx: -310, fy: -115, revT: 0 });
    out.tubes.push({ x1: 115, y1: y0 + 485, x2: W - 150, y2: y0 + 935, r: 30, vx: -120, vy: 280 });
    out.tubes.push({ x1: W - 115, y1: y0 + 625, x2: 150, y2: y0 + 1065, r: 30, vx: 120, vy: 280 });
    seg(W - 28, y0 + 540, 210, y0 + 790);
    seg(28, y0 + 870, cx - 105, y0 + 1090);
    out.bumpers.push({ x: cx, y: y0 + 1210, r: 28, power: 340 });
    out.coins.push({ id: out.nextId++, x: cx + 95, y: y0 + 470, r: 13 });
    return;
  }

  if (kind === 'slime_ice') {
    seg(28, y0 + 45, cx - 85, y0 + 195);
    seg(W - 28, y0 + 45, cx + 85, y0 + 195);
    // Ice slide chute vs sticky center puddle + crushers
    out.ices.push({ x: 55, y: y0 + 250, w: 230, h: 460 }, { x: W - 285, y: y0 + 250, w: 230, h: 460 });
    out.slimes.push({ x: cx - 125, y: y0 + 360, w: 250, h: 310 });
    seg(cx, y0 + 760, cx - 175, y0 + 920);
    seg(cx, y0 + 760, cx + 175, y0 + 920);
    out.pendulums.push({ id: out.nextId++, px: cx, py: y0 + 940, len: 165, speed: 2.5, amp: 0.96, r: 24, bx: cx, by: y0 + 940 + 165 });
    out.boosts.push({ x: cx - 230, y: y0 + 1140, r: 32, vx: 80, vy: 310 }, { x: cx + 230, y: y0 + 1140, r: 32, vx: -80, vy: 310 });
    out.coins.push({ id: out.nextId++, x: cx, y: y0 + 520, r: 13 });
    return;
  }

  // Default: 'pinball_vortex'
  for (let i = 0; i < 4; i++) {
    const px = 175 + i * 175;
    out.bumpers.push({ x: px, y: y0 + 260 + (i % 2) * 105, r: 26, power: 340 });
  }
  out.blackholes.push({ id: out.nextId++, x: cx + (flip ? -85 : 85), y: y0 + 660, r: 96, pull: 250 });
  seg(28, y0 + 780, cx - 155, y0 + 975);
  seg(W - 28, y0 + 780, cx + 155, y0 + 975);
  out.spinners.push({ id: out.nextId++, x: cx, y: y0 + 1135, arm: 120, blades: 4, speed: 2.4, angle: rnd() * Math.PI });
  out.coins.push({ id: out.nextId++, x: cx - (flip ? -170 : 170), y: y0 + 640, r: 13 });
}

function buildMarbleCourse(seed = Date.now()) {
  const rnd = makePrng(seed);
  const W = MARBLE_CFG.TRACK_W;
  const H = MARBLE_CFG.TRACK_H;
  const cx = W * 0.5;
  const out = {
    seed, w: W, h: H, finishY: MARBLE_CFG.FINISH_Y, nextId: 1,
    segments: [], pegs: [], bumpers: [], boosts: [], fans: [], tubes: [],
    slimes: [], ices: [], blackholes: [], coins: [], spinners: [],
    pendulums: [], flipGates: [], gates: [], forks: []
  };

  // Start funnel & release bar
  out.segments.push({ x1: 28, y1: 115, x2: cx - 140, y2: 245, kind: 'wall', rest: 0.45 });
  out.segments.push({ x1: W - 28, y1: 115, x2: cx + 140, y2: 245, kind: 'wall', rest: 0.45 });

  // 14 Zones total (~1365px each from y=260 to y=19370): 5 guaranteed Forks at indices 1, 4, 7, 10, 12!
  const midPool = ['zigzag', 'plinko', 'windmills', 'tubes_fans', 'slime_ice', 'pinball_vortex'];
  const zoneH = 1365;
  let prev = '';
  for (let z = 0; z < 14; z++) {
    const y0 = 260 + z * zoneH;
    let kind;
    if (z === 1 || z === 4 || z === 7 || z === 10 || z === 12) kind = 'fork_split';
    else {
      const alts = midPool.filter(k => k !== prev);
      kind = alts[Math.floor(rnd() * alts.length)];
    }
    prev = kind;
    addZone(out, kind, y0, zoneH, rnd);
  }

  // Final sprint zig-zag chute + dramatic narrow Finish Funnel -> FINISH_Y
  const fy = 19380;
  out.segments.push({ x1: 28, y1: fy, x2: cx - 125, y2: fy + 240, kind: 'wall', rest: 0.5 });
  out.segments.push({ x1: W - 28, y1: fy, x2: cx + 125, y2: fy + 240, kind: 'wall', rest: 0.5 });
  out.bumpers.push({ x: cx - 135, y: fy + 335, r: 22, power: 260 }, { x: cx + 135, y: fy + 335, r: 22, power: 260 });
  out.segments.push({ x1: 55, y1: fy + 365, x2: cx - 72, y2: MARBLE_CFG.FINISH_Y - 12, kind: 'wall', rest: 0.45 });
  out.segments.push({ x1: W - 55, y1: fy + 365, x2: cx + 72, y2: MARBLE_CFG.FINISH_Y - 12, kind: 'wall', rest: 0.45 });

  return out;
}

module.exports = { buildMarbleCourse };
