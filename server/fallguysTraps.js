'use strict';

const { clamp } = require('../shared/constants');
const { stepMoreCourseTraps, stepMoreRunnerTraps, computeRunnerFloorZ } = require('./fallguysMoreTraps');

function pointSeg(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / l2, 0, 1);
  const cx = x1 + vx * t, cy = y1 + vy * t;
  return { cx, cy, dist: Math.hypot(px - cx, py - cy) };
}

function pushRect(r, rc, radius, bounceX = 0) {
  const cx = clamp(r.x, rc.x, rc.x + rc.w), cy = clamp(r.y, rc.y, rc.y + rc.h);
  const dx = r.x - cx, dy = r.y - cy, d = Math.hypot(dx, dy);
  if (d >= radius) return false;
  const nx = d > 0.01 ? dx / d : (r.x < rc.x + rc.w * 0.5 ? -1 : 1);
  const ny = d > 0.01 ? dy / d : 0;
  r.x = cx + nx * radius; r.y = cy + ny * radius;
  if (bounceX) { r.kbVx = nx * bounceX; r.kbVy = ny * (bounceX * 0.65); }
  return true;
}

function stepExtraCourseTraps(eng, dt) {
  const c = eng.course;
  for (const yt of c.yeetuses || []) yt.angle += yt.speed * dt;
  for (const ts of c.turnstiles || []) ts.angle += ts.speed * dt;
  for (const tb of c.turntables || []) tb.angle += tb.speed * dt;

  for (const cr of c.crushers || []) {
    const ph = ((eng.elapsed + cr.phase) % cr.period) / cr.period;
    const mg = cr.maxGap || 240;
    cr.warn = ph >= 0.44 && ph < 0.68;
    cr.closed = ph >= 0.68 && ph < 0.84;
    if (ph < 0.44) cr.curGap = mg;
    else if (cr.warn) cr.curGap = mg - ((ph - 0.44) / 0.24) * (mg - cr.minGap);
    else if (cr.closed) cr.curGap = cr.minGap;
    else cr.curGap = cr.minGap + ((ph - 0.84) / 0.16) * (mg - cr.minGap);
  }

  for (const gs of c.geysers || []) {
    const ph = ((eng.elapsed + gs.phase) % gs.period) / gs.period;
    gs.warn = ph >= 0.45 && ph < 0.72;
    gs.active = ph >= 0.72;
  }

  for (const rb of c.rollBoulders || []) {
    rb.x += rb.vx * dt; rb.y += rb.vy * dt;
    rb.angle += (rb.vx < 0 ? -1 : 1) * 4.2 * dt;
    if (rb.y < 38 + rb.r) { rb.y = 38 + rb.r; rb.vy = Math.abs(rb.vy); }
    else if (rb.y > c.h - 38 - rb.r) { rb.y = c.h - 38 - rb.r; rb.vy = -Math.abs(rb.vy); }
    if (rb.x < rb.minX) { rb.x = rb.maxX; rb.y = clamp(rb.spawnY, 80, c.h - 80); }
    else if (rb.x > rb.maxX + 40) { rb.x = rb.minX; }
  }

  for (const sw of c.shockwaves || []) {
    const ph = ((eng.elapsed + sw.phase) % sw.period) / sw.period;
    sw.active = ph >= 0.22 && ph <= 0.86;
    sw.ringR = sw.active ? ((ph - 0.22) / 0.64) * sw.maxR : 0;
  }

  stepMoreCourseTraps(eng, dt);
}

function stepExtraRunnerTraps(eng, r, dt, rad, onSupport) {
  const c = eng.course;
  r.tubeCd = Math.max(0, (r.tubeCd || 0) - dt);

  for (const tb of c.tubes || []) {
    if (r.tubeCd <= 0 && Math.hypot(r.x - tb.x1, r.y - tb.y1) <= tb.r + 12) {
      r.x = tb.x2; r.y = tb.y2; r.tubeCd = 2.2;
      r.jumpTimer = Math.max(r.jumpTimer, 0.54); r.diveTimer = 0.45; r.vz = Math.max(r.vz, 250);
      r.kbVx = tb.boostVx; r.kbVy = tb.boostVy || 0;
      eng.effects.push({ id: eng.nextId++, kind: 'ring', x: tb.x2, y: tb.y2, radius: 46, color: '#06b6d4', t: 0.35, maxT: 0.35 });
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: tb.x2, y: tb.y2 - 26, color: '#0891b2', text: ' ТРУБА!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'dash', playerId: r.id, x: tb.x2, y: tb.y2 });
    }
  }

  for (const tb of c.turntables || []) {
    const dx = r.x - tb.x, dy = r.y - tb.y;
    if (Math.hypot(dx, dy) <= tb.r + 4) {
      onSupport = true;
      if (r.z <= (r.groundZ || 0) + 10) { r.x += -tb.speed * dy * dt * 0.92; r.y += tb.speed * dx * dt * 0.92; }
    }
  }

  for (const gs of c.geysers || []) {
    if (gs.active && Math.hypot(r.x - gs.x, r.y - gs.y) <= gs.r + 10 && r.z <= (r.groundZ || 0) + 22 && r.vz <= 60) {
      r.jumpTimer = 0.74; r.diveTimer = 0.52; r.vz = Math.max(r.vz, 345);
      r.kbVx = gs.fx; r.kbVy = gs.fy;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: gs.x, y: gs.y - 24, color: '#db2777', text: ' ГЕЙЗЕР!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'spring', playerId: r.id, x: gs.x, y: gs.y });
    }
  }

  for (const cr of c.crushers || []) {
    const x0 = cr.x - cr.w * 0.5, minY = cr.minY ?? 32, maxY = cr.maxY ?? (c.h - 32);
    const topJaw = { x: x0, y: minY, w: cr.w, h: Math.max(8, cr.gapY - cr.curGap - minY) };
    const botY = cr.gapY + cr.curGap;
    const botJaw = { x: x0, y: botY, w: cr.w, h: Math.max(8, maxY - botY) };
    const hitT = pushRect(r, topJaw, rad, cr.closed ? 260 : 120);
    const hitB = pushRect(r, botJaw, rad, cr.closed ? 260 : 120);
    if ((hitT || hitB) && cr.closed) {
      const ejDir = r.x >= cr.x ? 1 : -1;
      r.kbVx = ejDir * 240;
      r.stunTimer = Math.max(r.stunTimer, 0.24); r.flashTimer = 0.18;
      eng.events.push({ kind: 'shove', targetId: r.id, x: cr.x, y: r.y });
    }
  }

  for (const ts of c.turnstiles || []) {
    if (r.z > 24) continue;
    for (const off of [0, Math.PI * 0.5]) {
      const a = ts.angle + off, dx = Math.cos(a) * ts.arm, dy = Math.sin(a) * ts.arm;
      const hit = pointSeg(r.x, r.y, ts.x - dx, ts.y - dy, ts.x + dx, ts.y + dy);
      if (hit.dist < rad + 9) {
        const nx = (r.x - hit.cx) / (hit.dist || 1), ny = (r.y - hit.cy) / (hit.dist || 1);
        r.x = hit.cx + nx * (rad + 10); r.y = hit.cy + ny * (rad + 10);
        r.kbVx += nx * 115 - Math.sin(a) * ts.speed * 42;
        r.kbVy += ny * 115 + Math.cos(a) * ts.speed * 42;
      }
    }
  }

  for (const yt of c.yeetuses || []) {
    if (r.z > 30) continue;
    const dx = Math.cos(yt.angle) * yt.arm, dy = Math.sin(yt.angle) * yt.arm;
    const hit = pointSeg(r.x, r.y, yt.x - dx, yt.y - dy, yt.x + dx, yt.y + dy);
    if (hit.dist < rad + 15) {
      const nx = (r.x - hit.cx) / (hit.dist || 1), ny = (r.y - hit.cy) / (hit.dist || 1);
      r.x = hit.cx + nx * (rad + 16); r.y = hit.cy + ny * (rad + 16);
      r.jumpTimer = 0.78; r.diveTimer = 0.55; r.vz = Math.max(r.vz, 330);
      r.kbVx = clamp(nx * 260 + 250, -480, 480); r.kbVy = clamp(ny * 360, -440, 440);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 26, color: '#ec4899', text: ' YEET!', t: 0.7, maxT: 0.7 });
      eng.events.push({ kind: 'boom', x: r.x, y: r.y });
    }
  }

  for (const rb of c.rollBoulders || []) {
    if (r.z > 28) continue;
    const dx = r.x - rb.x, dy = r.y - rb.y, d = Math.hypot(dx, dy) || 1;
    if (d < rb.r + rad) {
      r.x = rb.x + (dx / d) * (rb.r + rad + 2); r.y = rb.y + (dy / d) * (rb.r + rad + 2);
      r.kbVx = (dx / d) * 350 - 95; r.kbVy = (dy / d) * 350;
      r.stunTimer = Math.max(r.stunTimer, 0.26); r.flashTimer = 0.16;
      eng.events.push({ kind: 'boom', x: rb.x, y: rb.y });
    }
  }

  for (const sw of c.shockwaves || []) {
    if (!sw.active || r.z > 20) continue;
    const dx = r.x - sw.x, dy = r.y - sw.y, d = Math.hypot(dx, dy);
    if (d > 16 && Math.abs(d - sw.ringR) < 16) {
      r.kbVx = (dx / d) * 320; r.kbVy = (dy / d) * 320;
      r.stunTimer = Math.max(r.stunTimer, 0.22); r.flashTimer = 0.16;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 22, color: '#dc2626', text: '[!] ВОЛНА!', t: 0.55, maxT: 0.55 });
      eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
    }
  }

  stepMoreRunnerTraps(eng, r, dt, rad);
  const floor = computeRunnerFloorZ(c, r, rad, onSupport);
  r.groundZ = floor.floorZ;
  r.slopeFactor = floor.slopeFactor;
  return floor.onSupport;
}

module.exports = { stepExtraCourseTraps, stepExtraRunnerTraps };
