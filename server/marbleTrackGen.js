'use strict';

const { MARBLE_CFG } = require('../shared/constants');
const { addZoneA } = require('./marbleZonesA');
const { addZoneB } = require('./marbleZonesB');

function makePrng(seed) {
  let s = (seed >>> 0) || 4242;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shuffledPool(rnd) {
  const must = ['tilted_maze', 'color_arena'];
  const rest = [
    'honeycomb_maze', 'switch_vault', 'piston_gauntlet', 'brake_pinball',
    'carousel_crush', 'stair_tumble', 'vortex_tubes', 'slime_ice_movers', 'windmills_heavy'
  ];
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const bag = [...must, ...rest.slice(0, 6)];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function buildMarbleCourse(seed = Date.now()) {
  const rnd = makePrng(seed);
  const W = MARBLE_CFG.TRACK_W;
  const H = MARBLE_CFG.TRACK_H;
  const cx = W * 0.5;
  const out = {
    seed, w: W, h: H, finishY: MARBLE_CFG.FINISH_Y, nextId: 1, colorSlots: 0,
    segments: [], pegs: [], bumpers: [], boosts: [], fans: [], tubes: [],
    slimes: [], ices: [], blackholes: [], coins: [], spinners: [],
    pendulums: [], flipGates: [], gates: [], forks: [],
    movers: [], barriers: [], switches: []
  };

  // Tight Mosh-Pit Start Funnel forces immediate marble-to-marble collisions from second 1!
  out.segments.push({ x1: 24, y1: 115, x2: cx - 102, y2: 248, kind: 'wall', rest: 0.56 });
  out.segments.push({ x1: W - 24, y1: 115, x2: cx + 102, y2: 248, kind: 'wall', rest: 0.56 });
  out.bumpers.push({ x: cx - 64, y: 215, r: 19, power: 285 }, { x: cx + 64, y: 215, r: 19, power: 285 });

  // 11 Zones (~1365px each from y=265 to y=15280): 3 varied Forks + 8 unique shuffled obstacle zones
  const bag = shuffledPool(rnd);
  const zoneH = 1365;
  let bi = 0;
  for (let z = 0; z < 11; z++) {
    const y0 = 265 + z * zoneH;
    const kind = (z === 2 || z === 5 || z === 8) ? 'fork_split' : bag[bi++];
    if (!addZoneA(out, kind, y0, zoneH, rnd)) addZoneB(out, kind, y0, zoneH, rnd);
  }

  // Final photo-finish gauntlet: sweeping piston + twin bumpers + tight chute -> FINISH_Y
  const fy = 15280;
  out.movers.push({ id: out.nextId++, x: cx, y: fy + 75, w: 205, h: 24, amp: 195, speed: 2.3, phase: rnd() * 3, curX: cx, vx: 0 });
  out.bumpers.push({ x: cx - 135, y: fy + 165, r: 24, power: 300 }, { x: cx + 135, y: fy + 165, r: 24, power: 300 });
  out.segments.push({ x1: 24, y1: fy + 150, x2: cx - 76, y2: MARBLE_CFG.FINISH_Y - 10, kind: 'wall', rest: 0.5 });
  out.segments.push({ x1: W - 24, y1: fy + 150, x2: cx + 76, y2: MARBLE_CFG.FINISH_Y - 10, kind: 'wall', rest: 0.5 });

  return out;
}

module.exports = { buildMarbleCourse };
