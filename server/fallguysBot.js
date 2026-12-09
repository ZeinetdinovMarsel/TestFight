'use strict';

const { clamp } = require('../shared/constants');

function computeFallBotInput(eng, r) {
  const c = eng.course;
  let mx = 1, my = Math.sin(eng.elapsed * 2.2 + r.aiSeed) * 0.35;
  let jump = false, shove = false;

  const tube = (c.tubes || []).find(tb => tb.x1 > r.x && tb.x1 < r.x + 150 && Math.abs(tb.y1 - r.y) < 150);
  if (tube) my = clamp((tube.y1 - r.y) * 0.04, -1, 1);

  const badDoor = c.doors.find(d => !d.broken && d.revealFake && d.x > r.x - 10 && d.x < r.x + 125 && r.y >= d.y - 10 && r.y <= d.y + d.h + 10);
  if (badDoor) {
    const alt = c.doors.find(d => d.x === badDoor.x && (d.broken || !d.revealFake));
    if (alt) my = clamp(((alt.y + alt.h * 0.5) - r.y) * 0.04, -1, 1);
  }

  const crusher = (c.crushers || []).filter(cr => cr.x > r.x - 16 && cr.x < r.x + 125 && r.y >= (cr.minY ?? 32) - 20 && r.y <= (cr.maxY ?? c.h) + 20)
    .sort((a, b) => Math.abs(a.gapY - r.y) - Math.abs(b.gapY - r.y))[0];
  if (crusher) {
    my = clamp((crusher.gapY - r.y) * 0.05, -1, 1);
    if (crusher.closed && Math.abs(crusher.x - r.x) < 55) mx = 0.08;
  }

  const ramp = (c.ramps || []).find(rp => rp.axis !== 'y' && rp.x > r.x - 20 && rp.x < r.x + 150 && Math.abs((rp.y + rp.h * 0.5) - r.y) < 160);
  if (ramp) my = clamp(((ramp.y + ramp.h * 0.5) - r.y) * 0.04, -1, 1);

  const nearPit = c.pits.find(p => r.x + 95 >= p.x && r.x <= p.x + p.w && r.y >= p.y - 18 && r.y <= p.y + p.h + 18);
  if (nearPit) {
    const insidePit = x => x >= nearPit.x - 24 && x <= nearPit.x + nearPit.w + 15;
    const inPitY = y => y >= nearPit.y - 20 && y <= nearPit.y + nearPit.h + 20;
    const trmp = (c.trampolines || []).filter(tr => tr.x > r.x - 10 && tr.x < nearPit.x && inPitY(tr.y))
      .sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y))[0];
    const bridge = (c.elevations || []).find(el => el.x + el.w > r.x && el.x < r.x + 180 && r.z >= el.z - 18 && inPitY(el.y + el.h * 0.5));
    const lily = c.lilies.filter(l => l.x > r.x + 8 && l.x < r.x + 185 && inPitY(l.y)).sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y))[0];
    const plat = c.platforms.filter(pl => insidePit(pl.x + pl.w * 0.5) && pl.x + pl.w > r.x && pl.x < r.x + 190 && inPitY(pl.y + pl.h * 0.5))
      .sort((a, b) => Math.abs((a.y + a.h * 0.5) - r.y) - Math.abs((b.y + b.h * 0.5) - r.y))[0];
    const disc = (c.turntables || []).filter(tb => insidePit(tb.x) && tb.x + tb.r > r.x && tb.x - tb.r < r.x + 210 && inPitY(tb.y))
      .sort((a, b) => Math.abs(a.y - r.y) - Math.abs(b.y - r.y))[0];
    const seesaw = c.seesaws.filter(sw => insidePit(sw.x + sw.w * 0.5) && sw.x + sw.w > r.x && sw.x < r.x + 210 && inPitY(sw.y + sw.h * 0.5))
      .sort((a, b) => Math.abs((a.y + a.h * 0.5) - r.y) - Math.abs((b.y + b.h * 0.5) - r.y))[0];
    const revTiles = c.tiles.filter(tl => tl.state === 'revealed' && tl.x > r.x - 10 && tl.x < r.x + 145)
      .sort((a, b) => (b.x - a.x) || (Math.abs((a.y + a.h * 0.5) - r.y) - Math.abs((b.y + b.h * 0.5) - r.y)));
    const solTiles = c.tiles.filter(tl => tl.state === 'solid' && tl.x > r.x - 6 && tl.x < r.x + 135)
      .sort((a, b) => (a.x - b.x) || (Math.abs((a.y + a.h * 0.5) - r.y) - Math.abs((b.y + b.h * 0.5) - r.y)));
    const tile = revTiles[0] || solTiles[0];
    let targetY = null;
    if (bridge) targetY = bridge.y + bridge.h * 0.5;
    else if (trmp && r.x < trmp.x + 12) targetY = trmp.y;
    else if (lily) {
      targetY = lily.y;
      if (r.x >= nearPit.x - 14 && (r.x < lily.x - lily.r * 0.35 || r.x > lily.x + lily.r * 0.32)) jump = true;
    } else if (plat) {
      targetY = plat.y + plat.h * 0.5;
      if ((r.x >= nearPit.x - 14 && r.x < plat.x - 4) || r.x > plat.x + plat.w * 0.65) jump = true;
    } else if (disc) {
      targetY = disc.y;
      if ((r.x >= nearPit.x - 14 && r.x < disc.x - disc.r + 6) || r.x > disc.x + disc.r * 0.45) jump = true;
    } else if (seesaw) {
      targetY = seesaw.y + seesaw.h * 0.5;
      if ((r.x >= nearPit.x - 14 && r.x < seesaw.x - 4) || r.x > seesaw.x + seesaw.w * 0.68) jump = true;
    }
    else if (tile) targetY = tile.y + tile.h * 0.5;
    else if (nearPit.y > 100 && nearPit.y + nearPit.h < 560) targetY = r.y < nearPit.y + nearPit.h * 0.5 ? nearPit.y - 68 : nearPit.y + nearPit.h + 68;
    else if (nearPit.h < 500) targetY = nearPit.y <= 80 ? nearPit.y + nearPit.h + 80 : nearPit.y - 80;
    else if (r.x + 35 >= nearPit.x) jump = true;
    if (targetY !== null) {
      my = clamp((targetY - r.y) * 0.055, -1, 1);
      if (r.x < nearPit.x && r.x + 48 >= nearPit.x && Math.abs(targetY - r.y) > 42) mx = 0.02;
    }
  }

  const aheadWall = c.walls.find(w => w.x > r.x - 14 && w.x < r.x + 110 && r.y >= w.y - 20 && r.y <= w.y + w.h + 20);
  if (aheadWall) {
    const hasTopMate = c.walls.some(o => o !== aheadWall && Math.abs(o.x - aheadWall.x) < 30 && o.y < 150);
    const openY = aheadWall.y > 140 ? (hasTopMate ? aheadWall.y - 75 : 95) : aheadWall.y + aheadWall.h + 65;
    my = clamp((openY - r.y) * 0.05, -1, 1);
    mx = r.x + 28 >= aheadWall.x ? -0.1 : 0.78;
  }

  if (c.spinners.some(sp => Math.hypot(sp.x - r.x, sp.y - r.y) < sp.arm + 22)
    || c.rollers.some(rl => Math.abs(rl.x - r.x) < 42)
    || (c.lasers || []).some(ls => (ls.active || ls.warn) && ls.x > r.x && ls.x - r.x < 48)
    || (c.sawblades || []).some(sb => Math.hypot(sb.x - r.x, sb.y - r.y) < sb.r + 36)
    || (c.sweeperBars || []).some(sw => Math.hypot(sw.x - r.x, sw.y - r.y) < sw.arm + 22)
    || (c.rollBoulders || []).some(rb => Math.hypot(rb.x - r.x, rb.y - r.y) < rb.r + 34)
    || (c.shockwaves || []).some(sw => sw.active && Math.abs(Math.hypot(r.x - sw.x, r.y - sw.y) - sw.ringR) < 38)) jump = true;

  if (r.shoveCd <= 0 && eng.runners.some(o => o.id !== r.id && !o.finished && Math.hypot(o.x - r.x, o.y - r.y) < 48) && Math.random() < 0.08) shove = true;
  return { moveX: mx, moveY: my, jump, shove };
}

module.exports = { computeFallBotInput };
