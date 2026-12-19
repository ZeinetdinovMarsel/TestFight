'use strict';

const Shared = require('../shared/constants');
const { clamp } = Shared;
const { stepExtraCourseTraps, stepExtraRunnerTraps } = require('./fallguysTraps');

function inRect(x, y, rc, pad = 0) {
  return x >= rc.x - pad && x <= rc.x + rc.w + pad && y >= rc.y - pad && y <= rc.y + rc.h + pad;
}

function pointSegDist(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / l2, 0, 1);
  const cx = x1 + vx * t, cy = y1 + vy * t;
  return { cx, cy, dist: Math.hypot(px - cx, py - cy) };
}

function pushOutRect(r, rc, radius, bounceX = 0) {
  const cx = clamp(r.x, rc.x, rc.x + rc.w), cy = clamp(r.y, rc.y, rc.y + rc.h);
  const dx = r.x - cx, dy = r.y - cy, d = Math.hypot(dx, dy);
  if (d >= radius) return false;
  const nx = d > 0.01 ? dx / d : (r.x < rc.x + rc.w * 0.5 ? -1 : 1);
  const ny = d > 0.01 ? dy / d : 0;
  r.x = cx + nx * radius; r.y = cy + ny * radius;
  if (bounceX) { r.kbVx = nx * bounceX; r.kbVy = ny * (bounceX * 0.65); }
  return true;
}

function stepCourseHazards(eng, dt) {
  const c = eng.course;
  for (const sp of c.spinners) sp.angle += sp.speed * dt;
  for (const sl of c.sliders) sl.curY = sl.baseY + Math.sin(eng.elapsed * sl.speed + sl.phase) * sl.amp;

  for (const pl of c.platforms) {
    if (pl.startX === undefined) pl.startX = pl.x;
    const oldX = pl.x, oldY = pl.y;
    pl.x = pl.startX + (pl.dx ? (0.5 - 0.5 * Math.cos(eng.elapsed * pl.speed + pl.phase)) * pl.dx : 0);
    pl.y = pl.baseY + Math.sin(eng.elapsed * pl.speed + pl.phase) * (pl.dy || 0) - pl.h * 0.5;
    pl.vx = (pl.x - oldX) / Math.max(0.001, dt); pl.vy = (pl.y - oldY) / Math.max(0.001, dt);
  }

  for (const l of c.lilies) l.bounceT = Math.max(0, l.bounceT - dt);
  for (const fl of c.flippers) fl.snapT = Math.max(0, fl.snapT - dt);
  for (const rl of c.rollers) { rl.prevX = rl.x; rl.x = rl.minX + (0.5 - 0.5 * Math.cos(eng.elapsed * rl.speed)) * (rl.maxX - rl.minX); }

  for (const sw of c.seesaws) {
    let torque = 0;
    const midY = sw.y + sw.h * 0.5;
    for (const r of eng.runners) {
      if (!r.finished && r.airRespawn <= 0 && r.jumpTimer <= 0.12 && inRect(r.x, r.y, sw, 4)) {
        torque += clamp((r.y - midY) / (sw.h * 0.5), -1, 1);
      }
    }
    sw.tilt = clamp(sw.tilt + torque * dt * 1.45 - sw.tilt * dt * 0.45, -1, 1);
  }

  for (const pd of c.pendulums) {
    const base = pd.py < 200 ? Math.PI * 0.5 : -Math.PI * 0.5;
    pd.angle = base + Math.sin(eng.elapsed * pd.speed) * pd.amp;
    pd.bx = pd.px + Math.cos(pd.angle) * pd.len;
    pd.by = pd.py + Math.sin(pd.angle) * pd.len;
  }

  for (const ls of c.lasers) {
    const ph = ((eng.elapsed + ls.phase) % ls.period) / ls.period;
    ls.warn = ph >= 0.46 && ph < 0.66;
    ls.active = ph >= 0.66;
  }

  for (const pn of c.punchers) {
    const cyc = ((eng.elapsed + pn.phase) % pn.period) / pn.period;
    pn.ext = cyc < 0.62 ? 0.05 : cyc < 0.78 ? (cyc - 0.62) / 0.16 : 1 - (cyc - 0.78) / 0.22;
    pn.armX = pn.x + pn.dirX * pn.reach * pn.ext; pn.armY = pn.y + pn.dirY * pn.reach * pn.ext;
  }

  for (const tl of c.tiles) {
    if (tl.state === 'warn') {
      tl.timer -= dt;
      if (tl.timer <= 0) { tl.state = 'gone'; tl.timer = tl.tiptoe ? 999 : 3.2; }
    } else if (tl.state === 'gone' && !tl.tiptoe) {
      tl.timer -= dt;
      if (tl.timer <= 0) { tl.state = 'solid'; tl.timer = 0; }
    }
  }

  for (const cn of c.cannons) {
    cn.timer -= dt;
    if (cn.timer <= 0) { cn.timer = cn.cd; eng.balls.push({ id: eng.nextId++, x: cn.x - 16, y: cn.y, vx: cn.vx, vy: cn.vy, r: cn.r }); }
  }

  for (let i = eng.balls.length - 1; i >= 0; i--) {
    const b = eng.balls[i]; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 40 || b.y < 30 || b.y > c.h - 30) { eng.balls.splice(i, 1); continue; }
    for (const r of eng.runners) {
      if (r.finished || r.airRespawn > 0 || r.z > 28) continue;
      const dx = r.x - b.x, dy = r.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d <= b.r + 16) {
        r.kbVx = clamp(r.kbVx + (dx / d) * 350 - 100, -480, 480); r.kbVy = clamp(r.kbVy + (dy / d) * 350, -440, 440);
        r.stunTimer = Math.max(r.stunTimer, 0.34);
        eng.effects.push({ id: eng.nextId++, kind: 'boom', x: b.x, y: b.y, radius: 44, color: '#f97316', t: 0.32, maxT: 0.32 });
        eng.events.push({ kind: 'boom', x: b.x, y: b.y });
        eng.balls.splice(i, 1); break;
      }
    }
  }

  stepExtraCourseTraps(eng, dt);
}

function stepRunnerHazards(eng, r, dt) {
  const c = eng.course, rad = 18;
  for (const w of c.walls) pushOutRect(r, w, rad, 0);

  for (const f of c.fans) {
    const y0 = f.vy > 0 ? f.y : f.y - 390, y1 = f.vy > 0 ? f.y + 390 : f.y + f.h;
    if (r.x >= f.x && r.x <= f.x + f.w && r.y >= y0 && r.y <= y1) { r.x += f.vx * dt * 0.95; r.y += f.vy * dt * 0.95; }
  }
  for (const cv of c.conveyors) if (r.z <= (r.groundZ || 0) + 8 && inRect(r.x, r.y, cv)) { r.x += cv.vx * dt; r.y += cv.vy * dt; }

  for (const hp of c.hoops) {
    if (r.hoopCd <= 0 && Math.hypot(r.x - hp.x, r.y - hp.y) <= hp.r + 14) {
      r.hoopCd = 2.0; r.boostTimer = Math.max(r.boostTimer, 1.7);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: hp.x, y: hp.y - 24, color: '#eab308', text: '[!] КОЛЬЦО!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'dash', playerId: r.id, x: hp.x, y: hp.y });
    }
  }

  for (const fl of c.flippers) {
    if (r.z <= (r.groundZ || 0) + 14 && r.vz <= 60 && Math.hypot(r.x - fl.x, r.y - fl.y) <= fl.r + 12) {
      fl.snapT = 0.28; r.jumpTimer = 0.72; r.diveTimer = 0.5; r.vz = Math.max(r.vz, 340);
      r.kbVx = fl.fx; r.kbVy = fl.fy;
      eng.events.push({ kind: 'spring', playerId: r.id, x: fl.x, y: fl.y });
    }
  }

  let onSupport = false;
  for (const pl of c.platforms) {
    if (r.z <= (r.groundZ || 0) + 10 && inRect(r.x, r.y, pl, 4)) { onSupport = true; r.x += pl.vx * dt; r.y += pl.vy * dt; }
  }
  for (const sw of c.seesaws) {
    if (r.z <= (r.groundZ || 0) + 12 && inRect(r.x, r.y, sw, 4)) {
      onSupport = true;
      r.y += sw.tilt * 145 * dt;
    }
  }
  for (const l of c.lilies) {
    if (Math.hypot(r.x - l.x, r.y - l.y) <= l.r + 9) {
      onSupport = true;
      if (r.z <= (r.groundZ || 0) + 12 && r.vz <= 40) {
        r.jumpTimer = 0.72; r.diveTimer = 0.55; r.vz = Math.max(r.vz, 310); l.bounceT = 0.28; r.vx = Math.max(r.vx, 255); r.kbVx = Math.max(r.kbVx, 75);
        eng.events.push({ kind: 'spring', playerId: r.id, x: l.x, y: l.y });
      }
    }
  }
  if (r.z <= (r.groundZ || 0) + 12 && r.vz <= 40) {
    for (const pad of c.pads) if (Math.hypot(r.x - pad.x, r.y - pad.y) <= pad.r + 12) {
      r.jumpTimer = 0.66; r.diveTimer = 0.48; r.vz = Math.max(r.vz, 300); r.vx = Math.max(r.vx, pad.boostVx);
      eng.events.push({ kind: 'spring', playerId: r.id, x: r.x, y: r.y });
    }
  }

  for (const pd of c.pendulums) {
    if (!Number.isFinite(pd.bx) || !Number.isFinite(pd.by)) continue;
    const dx = r.x - pd.bx, dy = r.y - pd.by, d = Math.hypot(dx, dy);
    if (Number.isFinite(d) && d > 0 && d < pd.r + rad && r.z <= 34) {
      r.x = pd.bx + (dx / d) * (pd.r + rad + 2); r.y = pd.by + (dy / d) * (pd.r + rad + 2);
      r.kbVx = (dx / d) * 340 - 90; r.kbVy = (dy / d) * 340;
      r.stunTimer = Math.max(r.stunTimer, 0.28);
      eng.events.push({ kind: 'boom', x: pd.bx, y: pd.by });
    }
  }
  for (const ls of c.lasers) {
    if (ls.active && r.z <= 24 && Math.abs(r.x - ls.x) < 16 && r.y >= ls.y1 && r.y <= ls.y2) {
      r.x = Math.min(r.x, ls.x - 18); r.kbVx = -310; r.stunTimer = Math.max(r.stunTimer, 0.25); r.flashTimer = 0.2;
      eng.events.push({ kind: 'shove', targetId: r.id, x: ls.x, y: r.y });
    }
  }
  for (const pn of c.punchers) {
    if (pn.ext > 0.15 && Math.hypot(r.x - pn.armX, r.y - pn.armY) < 25 + rad) {
      r.kbVx = pn.dirX * 390 + (pn.dirX === 0 ? -90 : 0); r.kbVy = pn.dirY * 390;
      r.stunTimer = Math.max(r.stunTimer, 0.28); r.flashTimer = 0.18;
      eng.events.push({ kind: 'shove', targetId: r.id, x: pn.armX, y: pn.armY });
    }
  }
  for (const bmp of c.bumpers) {
    const dx = r.x - bmp.x, dy = r.y - bmp.y, d = Math.hypot(dx, dy) || 1;
    if (d < bmp.r + rad) {
      r.x = bmp.x + (dx / d) * (bmp.r + rad); r.y = bmp.y + (dy / d) * (bmp.r + rad);
      r.kbVx = (dx / d) * 320; r.kbVy = (dy / d) * 320;
      eng.events.push({ kind: 'spring', playerId: r.id, x: bmp.x, y: bmp.y });
    }
  }
  for (const rl of c.rollers) {
    if (r.z > 22) continue;
    const hit = pointSegDist(r.x, r.y, rl.x, rl.y1, rl.x, rl.y2);
    if (hit.dist < rad + 12) {
      const sgn = r.x >= hit.cx ? 1 : -1;
      r.x = hit.cx + sgn * (rad + 14); r.kbVx = sgn * 290; r.stunTimer = Math.max(r.stunTimer, 0.2);
      eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
    }
  }
  for (const sp of c.spinners) {
    if (r.z > 26) continue;
    const dx = Math.cos(sp.angle) * sp.arm, dy = Math.sin(sp.angle) * sp.arm;
    const hit = pointSegDist(r.x, r.y, sp.x - dx, sp.y - dy, sp.x + dx, sp.y + dy);
    if (hit.dist < rad + 9) {
      const nx = (r.x - hit.cx) / (hit.dist || 1), ny = (r.y - hit.cy) / (hit.dist || 1);
      r.x = hit.cx + nx * (rad + 11); r.y = hit.cy + ny * (rad + 11);
      r.kbVx = nx * 300 - Math.sin(sp.angle) * sp.speed * 55; r.kbVy = ny * 300 + Math.cos(sp.angle) * sp.speed * 55;
      r.stunTimer = Math.max(r.stunTimer, 0.24);
      eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
    }
  }
  for (const sl of c.sliders) {
    if (pushOutRect(r, { x: sl.x - sl.w * 0.5, y: sl.curY - sl.h * 0.5, w: sl.w, h: sl.h }, rad, 250)) {
      r.stunTimer = Math.max(r.stunTimer, 0.16); eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
    }
  }
  for (const d of c.doors) {
    if (!d.broken && pushOutRect(r, d, rad, 0)) {
      if (d.real) { d.broken = true; r.vx = Math.max(r.vx, 200); eng.effects.push({ id: eng.nextId++, kind: 'text', x: d.x + 12, y: r.y - 24, color: '#16a34a', text: ' ПРОБИТО!', t: 0.65, maxT: 0.65 }); eng.events.push({ kind: 'door_break', x: d.x + 12, y: d.y + d.h * 0.5 }); }
      else { d.revealFake = true; r.x = Math.min(r.x, d.x - rad - 2); r.kbVx = -310; r.stunTimer = Math.max(r.stunTimer, 0.28); eng.effects.push({ id: eng.nextId++, kind: 'text', x: d.x, y: r.y - 24, color: '#dc2626', text: ' СТЕНА!', t: 0.65, maxT: 0.65 }); eng.events.push({ kind: 'hit', targetId: r.id, x: d.x, y: r.y }); }
    }
  }
  for (const tl of c.tiles) {
    if (tl.state !== 'gone' && inRect(r.x, r.y, tl, 4)) {
      onSupport = true;
      if (r.z <= (r.groundZ || 0) + 10 && tl.state === 'solid') {
        if (tl.tiptoe && !tl.fake) tl.state = 'revealed';
        else { tl.state = 'warn'; tl.timer = tl.tiptoe ? 0.24 : 0.52; }
      }
    }
  }
  onSupport = stepExtraRunnerTraps(eng, r, dt, rad, onSupport);
  if (r.z <= 8 && r.groundZ <= 4 && !onSupport && c.pits.some(p => inRect(r.x, r.y, p, -8))) {
    r.airRespawn = 0.65; r.stunTimer = 0.65;
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 20, color: '#ef4444', text: ' ОЙ!', t: 0.7, maxT: 0.7 });
    eng.events.push({ kind: 'ko', targetId: r.id, x: r.x, y: r.y });
  }
  for (const w of c.walls) pushOutRect(r, w, rad, 0);
}

module.exports = { stepCourseHazards, stepRunnerHazards, inRect };
