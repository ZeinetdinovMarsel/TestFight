'use strict';

const { MARBLE_CFG } = require('../shared/constants');

function makeBuilder(out, y0, H, rnd) {
  const W = MARBLE_CFG.TRACK_W, cx = W * 0.5, flip = rnd() > 0.5;
  const mx = x => (flip ? W - x : x);
  const seg = (x1, y1, x2, y2, kind = 'wall', rest = 0.54) => out.segments.push({
    x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2), kind, rest
  });
  const mseg = (x1, y1, x2, y2, k = 'wall', r = 0.54) => seg(mx(x1), y1, mx(x2), y2, k, r);
  const bumper = (x, y, r = 24, power = 325) => out.bumpers.push({ x: Math.round(x), y: Math.round(y), r, power });
  const mbumper = (x, y, r = 24, power = 325) => bumper(mx(x), y, r, power);
  const peg = (x, y, r = 13) => out.pegs.push({ x: Math.round(x), y: Math.round(y), r });
  const mover = (x, y, w, h, amp, speed, phase = 0) => out.movers.push({
    id: out.nextId++, x: Math.round(x), y: Math.round(y), w, h, amp, speed, phase, curX: Math.round(x), vx: 0
  });
  const barrier = (kind, x1, y1, x2, y2, opts = {}) => out.barriers.push({
    id: out.nextId++, kind,
    x1: Math.round(x1), y1: Math.round(y1), x2: Math.round(x2), y2: Math.round(y2),
    hp: opts.hp || 5, maxHp: opts.hp || 5, curVal: 0, reqCount: opts.req || 2, speedReq: opts.speed || 275,
    slot: out.colorSlots++, ownerIdx: 0, ownerColor: '#e11d48', ownerName: '?',
    linkId: opts.linkId || 0, opened: false, lockTimer: 0
  });
  const swPad = (x, y, linkId) => out.switches.push({ id: out.nextId++, x: Math.round(x), y: Math.round(y), r: 22, linkId, pressed: false });
  return { W, H, cx, flip, mx, seg, mseg, bumper, mbumper, peg, mover, barrier, swPad };
}

function addZoneA(out, kind, y0, H, rnd) {
  const b = makeBuilder(out, y0, H, rnd);
  const { W, cx, flip, mx, seg, mseg, bumper, mbumper, peg, mover, barrier, swPad } = b;

  if (kind === 'tilted_maze') {
    // 5 full-width overlapping switchbacks + hanging baffles + break_hp trapdoor + side kickers!
    mseg(24, y0 + 45, 745, y0 + 215, 'wall', 0.52);
    mbumper(828, y0 + 145, 19, 220);
    mseg(856, y0 + 310, 145, y0 + 485, 'wall', 0.52);
    mseg(350, y0 + 200, 350, y0 + 305, 'div', 0.58);
    peg(mx(540), y0 + 310, 13);
    mbumper(52, y0 + 415, 19, 220);

    // Shelf 3 with center break_hp shortcut across middle gap!
    mseg(24, y0 + 565, 365, y0 + 665, 'wall', 0.52);
    barrier('break_hp', mx(365), y0 + 665, mx(525), y0 + 685, { hp: 4 });
    mseg(525, y0 + 685, 755, y0 + 765, 'wall', 0.52);
    out.coins.push({ id: out.nextId++, x: mx(445), y: y0 + 615, r: 13 });

    // Shelf 4 with gentle updraft brake fan & slime deceleration strip
    out.slimes.push({ x: Math.min(mx(220), mx(460)), y: y0 + 795, w: 230, h: 140 });
    out.fans.push({ id: out.nextId++, x: mx(680), y: y0 + 875, r: 90, fx: flip ? 140 : -140, fy: -120, revT: 0 });
    mseg(856, y0 + 855, 145, y0 + 1030, 'wall', 0.54);
    mbumper(52, y0 + 965, 20, 225);

    // Exit funnel squeezing everyone together
    mseg(24, y0 + 1125, cx - 88, y0 + 1285, 'wall', 0.54);
    mseg(856, y0 + 1145, cx + 88, y0 + 1300, 'wall', 0.54);
    peg(cx, y0 + 1215, 13);
    return true;
  }

  if (kind === 'color_arena') {
    // Tight holding chamber: everyone piles in & bounces until target color marble breaks the gate!
    seg(24, y0 + 25, cx - 210, y0 + 210, 'wall', 0.5);
    seg(W - 24, y0 + 25, cx + 210, y0 + 210, 'wall', 0.5);
    seg(cx - 210, y0 + 210, cx - 210, y0 + 470, 'wall', 0.65);
    seg(cx + 210, y0 + 210, cx + 210, y0 + 470, 'wall', 0.65);
    seg(cx - 210, y0 + 470, cx - 140, y0 + 535, 'wall', 0.5);
    seg(cx + 210, y0 + 470, cx + 140, y0 + 535, 'wall', 0.5);
    // Internal mixer keeps waiting pack brawling & bouncing visibly!
    out.spinners.push({ id: out.nextId++, x: cx, y: y0 + 355, arm: 76, blades: 3, speed: flip ? 2.1 : -2.1, angle: rnd() * 3.14 });
    bumper(cx - 142, y0 + 410, 20, 270);
    bumper(cx + 142, y0 + 410, 20, 270);
    barrier('color_gate', cx - 140, y0 + 535, cx + 140, y0 + 535, {});

    // Burst zone below gate: diamond wedge -> sweeping piston & staggered bumpers
    seg(cx, y0 + 665, cx - 180, y0 + 805, 'wall', 0.56);
    seg(cx, y0 + 665, cx + 180, y0 + 805, 'wall', 0.56);
    seg(24, y0 + 735, 165, y0 + 845, 'wall', 0.52);
    seg(W - 24, y0 + 735, W - 165, y0 + 845, 'wall', 0.52);
    mover(cx, y0 + 935, 195, 24, 175, 1.9, rnd() * 4);
    bumper(cx - 190, y0 + 1065, 25, 330);
    bumper(cx + 190, y0 + 1065, 25, 330);
    out.coins.push({ id: out.nextId++, x: cx, y: y0 + 605, r: 13 });
    seg(24, y0 + 1165, cx - 95, y0 + 1330, 'wall', 0.52);
    seg(W - 24, y0 + 1165, cx + 95, y0 + 1330, 'wall', 0.52);
    return true;
  }

  if (kind === 'honeycomb_maze') {
    // Diagonal honeycomb chutes + flipGates + internal pendulums & break_hp center lock
    seg(cx, y0 + 55, cx - 220, y0 + 215, 'wall', 0.55);
    seg(cx, y0 + 55, cx + 220, y0 + 215, 'wall', 0.55);
    seg(24, y0 + 225, cx - 110, y0 + 360, 'wall', 0.52);
    seg(W - 24, y0 + 225, cx + 110, y0 + 360, 'wall', 0.52);
    out.flipGates.push({ id: out.nextId++, x: cx, y: y0 + 395, len: 112, dir: flip ? 1 : -1, timer: 2.0, manualT: 0 });

    // Dual inner vertical bays + center destructible barrier
    seg(cx - 145, y0 + 475, cx - 145, y0 + 745, 'div', 0.55);
    seg(cx + 145, y0 + 475, cx + 145, y0 + 745, 'div', 0.55);
    barrier('break_hp', cx - 145, y0 + 685, cx + 145, y0 + 685, { hp: 5 });
    out.pendulums.push({ id: out.nextId++, px: cx - 275, py: y0 + 495, len: 135, speed: 2.4, amp: 0.9, r: 22, bx: cx - 275, by: y0 + 630 });
    out.pendulums.push({ id: out.nextId++, px: cx + 275, py: y0 + 495, len: 135, speed: -2.4, amp: 0.9, r: 22, bx: cx + 275, by: y0 + 630 });

    // Dense diagonal peg lattice below
    for (let r = 0; r < 4; r++) {
      const py = y0 + 810 + r * 105;
      const cols = r % 2 === 0 ? 7 : 6;
      for (let c = 0; c < cols; c++) peg(105 + (c / Math.max(1, cols - 1)) * (W - 210) + (r % 2 ? 22 : 0), py, 13);
    }
    seg(24, y0 + 1175, cx - 95, y0 + 1340, 'wall', 0.52);
    seg(W - 24, y0 + 1175, cx + 95, y0 + 1340, 'wall', 0.52);
    return true;
  }

  if (kind === 'switch_vault') {
    const linkId = out.nextId++;
    seg(24, y0 + 30, cx - 115, y0 + 150, 'wall', 0.5);
    seg(W - 24, y0 + 30, cx + 115, y0 + 150, 'wall', 0.5);
    out.flipGates.push({ id: out.nextId++, x: cx, y: y0 + 205, len: 98, dir: flip ? 1 : -1, timer: 2.1, manualT: 0 });
    seg(cx, y0 + 255, cx, y0 + 660, 'div', 0.5);

    // Switch side (mx < cx side): zig-zag ramp across glowing Switch Pad + coins
    mseg(cx - 10, y0 + 295, 115, y0 + 425, 'wall', 0.52);
    mseg(24, y0 + 465, cx - 95, y0 + 615, 'wall', 0.52);
    swPad(mx(165), y0 + 505, linkId);
    out.coins.push({ id: out.nextId++, x: mx(260), y: y0 + 390, r: 13 });

    // Locked Vault side (other half): walled funnel held by linked_door + open-bay peg!
    mseg(W - 24, y0 + 345, cx + 165, y0 + 485, 'wall', 0.55);
    barrier('linked_door', mx(cx), y0 + 565, mx(W - 24), y0 + 565, { linkId });
    peg(mx(cx + 85), y0 + 435, 13);

    // Rejoin & slow turbulent lower section
    mseg(cx - 12, y0 + 735, 165, y0 + 915, 'wall', 0.5);
    mseg(cx + 12, y0 + 735, W - 165, y0 + 915, 'wall', 0.5);
    mover(cx, y0 + 985, 210, 24, 195, 2.2, rnd() * 3);
    out.fans.push({ id: out.nextId++, x: cx, y: y0 + 1140, r: 115, fx: flip ? -200 : 200, fy: -150, revT: 0 });
    seg(24, y0 + 1195, cx - 105, y0 + 1340, 'wall', 0.52);
    seg(W - 24, y0 + 1195, cx + 105, y0 + 1340, 'wall', 0.52);
    return true;
  }

  if (kind === 'piston_gauntlet') {
    seg(24, y0 + 35, 175, y0 + 175, 'wall', 0.52);
    seg(W - 24, y0 + 35, W - 175, y0 + 175, 'wall', 0.52);
    mover(cx - 145, y0 + 225, 165, 24, 125, 2.3, 0);
    bumper(cx, y0 + 325, 22, 290);
    mover(cx + 145, y0 + 425, 165, 24, 125, -2.3, 1.4);

    // Side deflection fins push outer runners back onto moving blocks + updraft fans slow drop
    seg(24, y0 + 505, 230, y0 + 640, 'wall', 0.52);
    seg(W - 24, y0 + 505, W - 230, y0 + 640, 'wall', 0.52);
    out.slimes.push({ x: cx - 125, y: y0 + 555, w: 250, h: 155 });
    out.fans.push({ id: out.nextId++, x: cx - 220, y: y0 + 705, r: 90, fx: 175, fy: -140, revT: 0 });
    out.fans.push({ id: out.nextId++, x: cx + 220, y: y0 + 705, r: 90, fx: -175, fy: -140, revT: 0 });

    mover(cx, y0 + 845, 235, 26, 200, 1.85, 0.7);
    out.spinners.push({ id: out.nextId++, x: cx - 225, y: y0 + 995, arm: 88, blades: 4, speed: 2.3, angle: rnd() * 3 });
    out.spinners.push({ id: out.nextId++, x: cx + 225, y: y0 + 995, arm: 88, blades: 4, speed: -2.3, angle: rnd() * 3 });
    out.gates.push({ id: out.nextId++, x: cx, y: y0 + 1145, w: 195, phase: rnd() * 3, period: 4.1, closedDur: 1.5 });
    seg(24, y0 + 1145, cx - 100, y0 + 1320, 'wall', 0.52);
    seg(W - 24, y0 + 1145, cx + 100, y0 + 1320, 'wall', 0.52);
    return true;
  }

  if (kind === 'brake_pinball') {
    // Rich bouncy pinball & slime brake field + central speed_gate ram!
    seg(24, y0 + 30, cx - 135, y0 + 150, 'wall', 0.52);
    seg(W - 24, y0 + 30, cx + 135, y0 + 150, 'wall', 0.52);
    out.slimes.push({ x: 35, y: y0 + 205, w: 170, h: 250 }, { x: W - 205, y: y0 + 205, w: 170, h: 250 });
    for (let r = 0; r < 3; r++) {
      const py = y0 + 225 + r * 115;
      for (let c = 0; c < (r % 2 ? 7 : 8); c++) peg(82 + (c / (r % 2 ? 6 : 7)) * (W - 164), py, 13);
    }
    bumper(cx - 190, y0 + 575, 28, 350);
    bumper(cx, y0 + 530, 30, 360);
    bumper(cx + 190, y0 + 575, 28, 350);

    // Side boost pocket charges balls down into speed_gate funnel!
    out.boosts.push({ x: mx(175), y: y0 + 735, r: 34, vx: flip ? -130 : 130, vy: 390 });
    seg(24, y0 + 740, cx - 145, y0 + 910, 'wall', 0.52);
    seg(W - 24, y0 + 740, cx + 145, y0 + 910, 'wall', 0.52);
    barrier('speed_gate', cx - 145, y0 + 910, cx + 145, y0 + 910, { speed: 265 });
    mseg(24, y0 + 1020, 625, y0 + 1165, 'wall', 0.52);
    mseg(856, y0 + 1150, cx + 70, y0 + 1320, 'wall', 0.52);
    out.coins.push({ id: out.nextId++, x: cx, y: y0 + 685, r: 13 });
    return true;
  }

  return false;
}

module.exports = { addZoneA, makeBuilder };
