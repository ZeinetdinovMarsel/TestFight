'use strict';

const { makeBuilder } = require('./marbleZonesA');

function addForkVariant(b, out, y0, H, rnd) {
  const { W, cx, flip, mx, seg, mseg, bumper, mbumper, peg, mover, barrier, swPad } = b;
  const variant = Math.floor(rnd() * 4);
  seg(24, y0 + 25, cx - 108, y0 + 145);
  seg(W - 24, y0 + 25, cx + 108, y0 + 145);
  const fy = y0 + 235;
  seg(cx, fy + 45, cx - 44, fy + 155);
  seg(cx, fy + 45, cx + 44, fy + 155);
  seg(cx, fy + 155, cx, y0 + H - 170, 'div', 0.48);
  out.flipGates.push({ id: out.nextId++, x: cx, y: fy - 5, len: 92, dir: flip ? 1 : -1, timer: 2.1 + rnd(), manualT: 0 });

  const labels = [
    ['ТАРАН [4]', 'ПЛИНКО'],
    ['ЦВЕТ.ЗАМОК', 'СЛИЗЬ'],
    ['РУБИЛЬНИК', 'ПОРШНИ'],
    ['ВЕС [x2]', 'ЛАБИРИНТ']
  ][variant];
  out.forks.push({ x: cx, y: fy + 25, leftLabel: flip ? labels[1] : labels[0], rightLabel: flip ? labels[0] : labels[1] });

  if (variant === 0) {
    // Lane A (mx < cx): steep boosters + pendulum + break_hp wall; Lane B: tight Plinko + speed_gate!
    mseg(24, y0 + 445, 225, y0 + 575);
    out.boosts.push({ x: mx(265), y: y0 + 625, r: 32, vx: flip ? -80 : 80, vy: 365 });
    out.pendulums.push({ id: out.nextId++, px: mx(225), py: y0 + 675, len: 132, speed: 2.4, amp: 0.92, r: 22, bx: mx(225), by: y0 + 807 });
    barrier('break_hp', mx(24), y0 + 965, mx(cx), y0 + 965, { hp: 4 });
    for (let r = 0; r < 5; r++) {
      for (let c = -1; c <= 1; c++) peg(mx(cx + 215 + c * 84 + (r % 2 ? 28 : -28)), y0 + 465 + r * 112, 13);
    }
    mbumper(cx + 215, y0 + 1065, 24, 300);
  } else if (variant === 1) {
    // Lane A: Sealed Color-Gate waiting chamber; Lane B: Slime slow gauntlet + coins + zig-zag!
    mseg(24, y0 + 470, 145, y0 + 575);
    mseg(cx, y0 + 470, cx - 125, y0 + 575);
    mseg(145, y0 + 575, 145, y0 + 660, 'wall', 0.55);
    mseg(cx - 125, y0 + 575, cx - 125, y0 + 660, 'wall', 0.55);
    mbumper(230, y0 + 545, 19, 260);
    barrier('color_gate', mx(145), y0 + 660, mx(cx - 125), y0 + 660, {});
    mseg(24, y0 + 755, cx - 135, y0 + 915);
    out.slimes.push({ x: flip ? 55 : (cx + 45), y: y0 + 505, w: 340, h: 245 });
    mseg(W - 24, y0 + 595, cx + 110, y0 + 745);
    mseg(cx + 5, y0 + 825, W - 115, y0 + 975);
    out.coins.push({ id: out.nextId++, x: mx(cx + 225), y: y0 + 905, r: 13 });
  } else if (variant === 2) {
    // Lane A: Switch Pad opens Lane B's locked shortcut; Lane B: Piston & linked door!
    const lk = out.nextId++;
    mseg(24, y0 + 475, 265, y0 + 625);
    swPad(mx(225), y0 + 705, lk);
    out.tubes.push({ x1: mx(115), y1: y0 + 865, x2: mx(295), y2: y0 + 1145, r: 28, vx: 0, vy: 280 });
    mover(mx(cx + 215), y0 + 565, 165, 22, 85, 2.2, 0);
    barrier('linked_door', mx(cx), y0 + 765, mx(W - 24), y0 + 765, { linkId: lk });
    mbumper(cx + 220, y0 + 950, 25, 315);
  } else {
    // Lane A: Weight Bridge (2 marbles) + Boost; Lane B: Micro switchback labyrinth + updraft fan!
    barrier('weight_gate', mx(24), y0 + 645, mx(cx), y0 + 645, { req: 2 });
    out.boosts.push({ x: mx(225), y: y0 + 860, r: 32, vx: 0, vy: 360 });
    mseg(cx + 5, y0 + 445, W - 115, y0 + 595);
    mseg(W - 24, y0 + 665, cx + 115, y0 + 815);
    mseg(cx + 5, y0 + 885, W - 115, y0 + 1025);
    out.fans.push({ id: out.nextId++, x: mx(cx + 220), y: y0 + 740, r: 85, fx: flip ? 140 : -140, fy: -195, revT: 0 });
  }

  seg(24, y0 + H - 155, cx - 105, y0 + H - 12);
  seg(W - 24, y0 + H - 155, cx + 105, y0 + H - 12);
}

function addZoneB(out, kind, y0, H, rnd) {
  const b = makeBuilder(out, y0, H, rnd);
  const { W, cx, flip, mx, seg, mseg, bumper, peg, mover, barrier } = b;

  if (kind === 'fork_split') {
    addForkVariant(b, out, y0, H, rnd);
    return true;
  }

  if (kind === 'carousel_crush') {
    seg(24, y0 + 35, cx - 130, y0 + 175);
    seg(W - 24, y0 + 35, cx + 130, y0 + 175);
    out.spinners.push({ id: out.nextId++, x: cx - 190, y: y0 + 365, arm: 120, blades: 4, speed: flip ? 2.2 : -2.2, angle: rnd() * 3 });
    out.spinners.push({ id: out.nextId++, x: cx + 190, y: y0 + 365, arm: 120, blades: 4, speed: flip ? -2.2 : 2.2, angle: rnd() * 3 });
    out.spinners.push({ id: out.nextId++, x: cx, y: y0 + 565, arm: 145, blades: 3, speed: flip ? -2.6 : 2.6, angle: rnd() * 3 });
    out.pendulums.push({ id: out.nextId++, px: cx, py: y0 + 755, len: 148, speed: 2.5, amp: 0.96, r: 24, bx: cx, by: y0 + 903 });
    // Crowd weight bridge funnel at exit: leaders wait for pack!
    seg(24, y0 + 985, cx - 150, y0 + 1145);
    seg(W - 24, y0 + 985, cx + 150, y0 + 1145);
    barrier('weight_gate', cx - 150, y0 + 1145, cx + 150, y0 + 1145, { req: 2 });
    out.coins.push({ id: out.nextId++, x: cx, y: y0 + 725, r: 13 });
    return true;
  }

  if (kind === 'stair_tumble') {
    // 5 well-spaced diagonal cascade stairs + center pegs + wide outer drop zones
    for (let i = 0; i < 5; i++) {
      const sy = y0 + 85 + i * 215;
      const leftSide = (i % 2 === 0) ? flip : !flip;
      if (leftSide) {
        seg(24, sy, cx + 115, sy + 110, 'wall', 0.56);
        seg(W - 24, sy + 20, W - 195, sy + 115, 'wall', 0.56);
        peg(cx + 150, sy + 155, 13);
      } else {
        seg(W - 24, sy, cx - 115, sy + 110, 'wall', 0.56);
        seg(24, sy + 20, 195, sy + 115, 'wall', 0.56);
        peg(cx - 150, sy + 155, 13);
      }
      if (i === 1 || i === 3) bumper(cx, sy + 150, 20, 250);
    }
    seg(24, y0 + 1185, cx - 115, y0 + 1345);
    seg(W - 24, y0 + 1185, cx + 115, y0 + 1345);
    return true;
  }

  if (kind === 'vortex_tubes') {
    seg(24, y0 + 40, cx - 120, y0 + 175);
    seg(W - 24, y0 + 40, cx + 120, y0 + 175);
    out.blackholes.push({ id: out.nextId++, x: cx - 145, y: y0 + 395, r: 102, pull: 255 });
    out.blackholes.push({ id: out.nextId++, x: cx + 145, y: y0 + 575, r: 102, pull: 255 });
    bumper(cx, y0 + 475, 24, 325);
    out.tubes.push({ x1: 105, y1: y0 + 735, x2: W - 155, y2: y0 + 1065, r: 30, vx: -135, vy: 270 });
    out.tubes.push({ x1: W - 105, y1: y0 + 765, x2: 155, y2: y0 + 1125, r: 30, vx: 135, vy: 270 });
    mseg(24, y0 + 845, 610, y0 + 1015);
    bumper(cx, y0 + 1195, 28, 345);
    out.coins.push({ id: out.nextId++, x: cx + (flip ? 110 : -110), y: y0 + 335, r: 13 });
    return true;
  }

  if (kind === 'slime_ice_movers') {
    seg(24, y0 + 45, cx - 95, y0 + 195);
    seg(W - 24, y0 + 45, cx + 95, y0 + 195);
    out.ices.push({ x: 52, y: y0 + 235, w: 235, h: 430 }, { x: W - 287, y: y0 + 235, w: 235, h: 430 });
    out.slimes.push({ x: cx - 130, y: y0 + 315, w: 260, h: 320 });
    // Moving blocker bar sweeps fast across bottom of ice rails!
    mover(cx, y0 + 685, 230, 25, 225, 2.5, rnd() * 3);
    seg(24, y0 + 775, cx - 120, y0 + 935);
    seg(W - 24, y0 + 775, cx + 120, y0 + 935);
    barrier('break_hp', cx - 120, y0 + 935, cx + 120, y0 + 935, { hp: 5 });
    out.pendulums.push({ id: out.nextId++, px: cx, py: y0 + 1025, len: 145, speed: 2.4, amp: 0.94, r: 23, bx: cx, by: y0 + 1170 });
    out.boosts.push({ x: cx - 210, y: y0 + 1185, r: 30, vx: 80, vy: 310 }, { x: cx + 210, y: y0 + 1185, r: 30, vx: -80, vy: 310 });
    return true;
  }

  // Default: 'windmills_heavy'
  seg(24, y0 + 45, cx - 140, y0 + 185);
  seg(W - 24, y0 + 45, cx + 140, y0 + 185);
  out.spinners.push({ id: out.nextId++, x: cx - 215, y: y0 + 390, arm: 115, blades: 4, speed: 2.2, angle: rnd() * 3 });
  out.spinners.push({ id: out.nextId++, x: cx + 215, y: y0 + 390, arm: 115, blades: 4, speed: -2.2, angle: rnd() * 3 });
  out.spinners.push({ id: out.nextId++, x: cx, y: y0 + 615, arm: 138, blades: 3, speed: flip ? 2.5 : -2.5, angle: rnd() * 3 });
  mseg(24, y0 + 775, cx - 55, y0 + 945);
  mseg(W - 24, y0 + 775, cx + 55, y0 + 945);
  out.flipGates.push({ id: out.nextId++, x: cx, y: y0 + 975, len: 118, dir: flip ? 1 : -1, timer: 1.9, manualT: 0 });
  bumper(cx - 195, y0 + 1135, 25, 320);
  bumper(cx + 195, y0 + 1135, 25, 320);
  seg(24, y0 + 1195, cx - 95, y0 + 1345);
  seg(W - 24, y0 + 1195, cx + 95, y0 + 1345);
  return true;
}

module.exports = { addZoneB };
