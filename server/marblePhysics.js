'use strict';

const Shared = require('../shared/constants');
const { MARBLE_CFG, clamp } = Shared;

function resolveSegment(b, x1, y1, x2, y2, rad, rest, pushOutMult = 1) {
  const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy || 1;
  const t = clamp(((b.x - x1) * vx + (b.y - y1) * vy) / len2, 0, 1);
  const cx = x1 + vx * t, cy = y1 + vy * t;
  const dx = b.x - cx, dy = b.y - cy, dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || !(dist < rad)) return false;

  const nx = dist > 0.001 ? dx / dist : 0;
  const ny = dist > 0.001 ? dy / dist : -1;
  b.x = cx + nx * (rad + 0.25);
  b.y = cy + ny * (rad + 0.25);

  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    const bounce = rest * pushOutMult;
    b.vx -= (1 + bounce) * vn * nx;
    b.vy -= (1 + bounce) * vn * ny;
    // Encourage downhill roll along angled segments
    const tx = -ny, ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.spin += (vt / Math.max(1, rad)) * 0.04;
  }
  return true;
}

function stepDynamicObstacles(eng, dt) {
  const c = eng.course;
  for (const sp of c.spinners) sp.angle = (sp.angle || 0) + sp.speed * dt;
  for (const pd of c.pendulums) {
    const ang = Math.sin(eng.elapsed * pd.speed + pd.id) * pd.amp;
    pd.bx = pd.px + Math.sin(ang) * pd.len;
    pd.by = pd.py + Math.cos(ang) * pd.len;
  }
  for (const fg of c.flipGates) {
    fg.manualT = Math.max(0, fg.manualT - dt);
    if (fg.manualT <= 0) {
      fg.timer -= dt;
      if (fg.timer <= 0) { fg.dir = -fg.dir; fg.timer = 2.6; }
    }
  }
  for (const fn of c.fans) {
    if (fn.revT > 0) fn.revT = Math.max(0, fn.revT - dt);
  }
  for (const gt of c.gates) {
    const ph = ((eng.elapsed + gt.phase) % gt.period);
    gt.closed = ph < gt.closedDur;
  }
}

function stepBallEnvironment(eng, b, dt, rad) {
  const c = eng.course;
  const shielded = b.shieldT > 0;
  let speedMul = b.speedBonus * (b.turboT > 0 ? 1.38 : 1) * (shielded ? 1.16 : 1);
  if (b.turboT > 0) b.turboT = Math.max(0, b.turboT - dt);

  const onIce = c.ices.some(iz => b.x >= iz.x && b.x <= iz.x + iz.w && b.y >= iz.y && b.y <= iz.y + iz.h);
  const inSlime = !shielded && c.slimes.some(sz => b.x >= sz.x && b.x <= sz.x + sz.w && b.y >= sz.y && b.y <= sz.y + sz.h);

  // Check if auto profit shield absorbs slime once
  if (!shielded && b.slimeHitCd <= 0 && c.slimes.some(sz => b.x >= sz.x && b.x <= sz.x + sz.w && b.y >= sz.y && b.y <= sz.y + sz.h)) {
    if (b.shields > 0) {
      b.shields--; b.shieldT = 1.6; b.slimeHitCd = 2.0;
      eng.events.push({ kind: 'reflect', playerId: b.id, x: b.x, y: b.y });
    }
  }
  if (b.slimeHitCd > 0) b.slimeHitCd = Math.max(0, b.slimeHitCd - dt);

  const drag = onIce ? 0.14 : (inSlime ? 3.2 : 0.48);
  const grav = MARBLE_CFG.GRAVITY * (onIce ? 1.25 : 1) * b.speedBonus;
  b.vy += grav * dt;
  b.vx *= Math.exp(-drag * dt);
  b.vy *= Math.exp(-drag * dt);

  // Catch-up draft when trailing > 750px behind leader
  const dyTrail = Math.max(0, eng.leaderY - b.y);
  const catchMult = 1 + clamp((dyTrail - 750) / 2400, 0, 1) * 0.18;
  const maxVy = (inSlime ? 120 : MARBLE_CFG.TERM_VY) * speedMul * catchMult;
  if (b.vy > maxVy) b.vy = maxVy;

  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.spin += (b.vx + b.vy * 0.35) * dt * 0.04;

  // Outer bounds walls (x = 24 .. W-24)
  if (b.x < 24 + rad) { b.x = 24 + rad; b.vx = Math.abs(b.vx) * 0.55; }
  if (b.x > c.w - 24 - rad) { b.x = c.w - 24 - rad; b.vx = -Math.abs(b.vx) * 0.55; }
  if (b.y < 30 + rad) { b.y = 30 + rad; b.vy = Math.abs(b.vy) * 0.4; }

  // Skip interior solid collisions briefly during anti-stuck ghost rescue
  if (b.ghostT > 0) { b.ghostT = Math.max(0, b.ghostT - dt); return; }

  for (const s of c.segments) resolveSegment(b, s.x1, s.y1, s.x2, s.y2, rad, s.rest);

  for (const fg of c.flipGates) {
    const dx = Math.cos(fg.dir * 0.62) * (fg.len * 0.5);
    const dy = Math.sin(0.55) * (fg.len * 0.5);
    resolveSegment(b, fg.x - dx, fg.y - dy, fg.x + dx, fg.y + dy, rad + 2, 0.55);
  }
  for (const gt of c.gates) {
    if (!gt.closed) continue;
    // Peaked V-deflector gate roof ensures clean bounce side-to-side once opened
    resolveSegment(b, gt.x - gt.w * 0.5, gt.y + 8, gt.x, gt.y - 6, rad + 2, 0.42);
    resolveSegment(b, gt.x, gt.y - 6, gt.x + gt.w * 0.5, gt.y + 8, rad + 2, 0.42);
  }

  for (const sp of c.spinners) {
    for (let k = 0; k < sp.blades; k++) {
      const a = sp.angle + (k * Math.PI * 2) / sp.blades;
      const dx = Math.cos(a) * sp.arm, dy = Math.sin(a) * sp.arm;
      if (resolveSegment(b, sp.x, sp.y, sp.x + dx, sp.y + dy, rad + 3, 0.62)) {
        const hitX = b.x - sp.x, hitY = b.y - sp.y;
        b.vx += -sp.speed * hitY * 0.25;
        b.vy += sp.speed * hitX * 0.25;
      }
    }
  }

  for (const p of c.pegs) {
    const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < rad + p.r) {
      const nx = dx / d, ny = dy / d;
      b.x = p.x + nx * (rad + p.r + 0.5);
      b.y = p.y + ny * (rad + p.r + 0.5);
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 1.78 * vn * nx; b.vy -= 1.78 * vn * ny; }
    }
  }

  for (const bm of c.bumpers) {
    const dx = b.x - bm.x, dy = b.y - bm.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < rad + bm.r) {
      const nx = dx / d, ny = dy / d;
      b.x = bm.x + nx * (rad + bm.r + 1); b.y = bm.y + ny * (rad + bm.r + 1);
      b.vx = nx * bm.power; b.vy = ny * bm.power * 0.85;
      if (b.sndCd <= 0) { b.sndCd = 0.25; eng.events.push({ kind: 'spring', playerId: b.id, x: bm.x, y: bm.y }); }
    }
  }

  for (const pd of c.pendulums) {
    const dx = b.x - pd.bx, dy = b.y - pd.by, d = Math.hypot(dx, dy) || 0.01;
    if (d < rad + pd.r) {
      const nx = dx / d, ny = dy / d;
      const kb = shielded ? 110 : 280 * (1 - b.kbResist * 0.6);
      b.x = pd.bx + nx * (rad + pd.r + 1); b.y = pd.by + ny * (rad + pd.r + 1);
      b.vx = nx * kb; b.vy = Math.min(180, ny * kb);
      if (b.sndCd <= 0) { b.sndCd = 0.28; eng.events.push({ kind: 'shove', targetId: b.id, x: pd.bx, y: pd.by }); }
    }
  }

  for (const bs of c.boosts) {
    if (Math.hypot(b.x - bs.x, b.y - bs.y) < bs.r + rad && b.turboT < 0.85) {
      b.turboT = 1.15;
      b.vx += bs.vx * 0.6;
      b.vy = Math.max(b.vy, bs.vy);
      eng.events.push({ kind: 'pickup', playerId: b.id, x: bs.x, y: bs.y });
    }
  }

  for (const fn of c.fans) {
    if (Math.hypot(b.x - fn.x, b.y - fn.y) < fn.r + rad) {
      const sgn = fn.revT > 0 ? -1 : 1;
      b.vx += fn.fx * sgn * dt * 2.2;
      b.vy += fn.fy * sgn * dt * 1.4;
    }
  }

  for (const tb of c.tubes) {
    if (b.tubeCd <= 0 && Math.hypot(b.x - tb.x1, b.y - tb.y1) < tb.r + rad) {
      b.tubeCd = 2.4; b.x = tb.x2; b.y = tb.y2; b.vx = tb.vx; b.vy = tb.vy;
      eng.events.push({ kind: 'ufo', playerId: b.id, x: tb.x2, y: tb.y2 });
    }
  }

  for (const bh of c.blackholes) {
    if (b.bhImmT > 0) continue;
    const dx = bh.x - b.x, dy = bh.y - b.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < bh.r) {
      b.bhOrbitT += dt;
      if (b.bhOrbitT >= 1.55) {
        b.bhOrbitT = 0; b.bhImmT = 2.6;
        b.vx = (dx >= 0 ? -1 : 1) * 210; b.vy = 290;
        eng.events.push({ kind: 'dash', playerId: b.id, x: b.x, y: b.y });
      } else {
        b.vx += (dx / d) * bh.pull * dt - (dy / d) * 180 * dt;
        b.vy += (dy / d) * bh.pull * dt + (dx / d) * 180 * dt;
      }
    }
  }

  for (const cn of c.coins) {
    if (!b.gotCoins.has(cn.id) && Math.hypot(b.x - cn.x, b.y - cn.y) < cn.r + rad) {
      b.gotCoins.add(cn.id);
      b.energy = Math.min(MARBLE_CFG.ENERGY_MAX, b.energy + 12);
      b.turboT = Math.max(b.turboT, 0.55);
      eng.events.push({ kind: 'pickup', playerId: b.id, x: cn.x, y: cn.y });
    }
  }
}

function stepBallCollisionsAndUnstick(eng, dt, rad) {
  const balls = eng.marbles;
  for (let i = 0; i < balls.length; i++) {
    for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j];
      if (a.finished || b.finished) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > 0.001 && d < rad * 2) {
        const nx = dx / d, ny = dy / d, ov = rad * 2 - d;
        a.x -= nx * ov * 0.5; a.y -= ny * ov * 0.5;
        b.x += nx * ov * 0.5; b.y += ny * ov * 0.5;
        const rvx = b.vx - a.vx, rvy = b.vy - a.vy, vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -0.85 * vn;
          const aMul = a.shieldT > 0 ? 0.4 : (1 - a.kbResist * 0.4);
          const bMul = b.shieldT > 0 ? 0.4 : (1 - b.kbResist * 0.4);
          a.vx -= imp * nx * aMul; a.vy -= imp * ny * aMul;
          b.vx += imp * nx * bMul; b.vy += imp * ny * bMul;
        }
      }
    }
  }

  for (const b of balls) {
    if (b.finished) continue;
    if (b.y > b.maxY + 10) { b.maxY = b.y; b.stuckT = 0; }
    else if (Math.abs(b.vy) < 22 && Math.abs(b.vx) < 26) {
      b.stuckT += dt;
      if (b.stuckT >= 1.4 && !b.hopped) {
        b.hopped = true;
        b.vx = (b.x < MARBLE_CFG.TRACK_W * 0.5 ? 1 : -1) * 195;
        b.vy = -195;
      } else if (b.stuckT >= 3.0) {
        b.stuckT = 0; b.hopped = false;
        b.vy = 220; b.ghostT = 0.52;
      }
    } else {
      b.stuckT = Math.max(0, b.stuckT - dt * 0.5);
      b.hopped = false;
    }
  }
}

module.exports = { stepDynamicObstacles, stepBallEnvironment, stepBallCollisionsAndUnstick };
