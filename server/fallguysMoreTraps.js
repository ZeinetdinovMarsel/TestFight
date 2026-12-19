'use strict';

const { clamp } = require('../shared/constants');

function pointSeg(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1, vy = y2 - y1, l2 = vx * vx + vy * vy || 1;
  const t = clamp(((px - x1) * vx + (py - y1) * vy) / l2, 0, 1);
  const cx = x1 + vx * t, cy = y1 + vy * t;
  return { cx, cy, dist: Math.hypot(px - cx, py - cy) };
}

function inBox(x, y, rc, pad = 0) {
  return x >= rc.x - pad && x <= rc.x + rc.w + pad && y >= rc.y - pad && y <= rc.y + rc.h + pad;
}

function pushBox(r, rc, rad, bounceX = 0) {
  const cx = clamp(r.x, rc.x, rc.x + rc.w), cy = clamp(r.y, rc.y, rc.y + rc.h);
  const dx = r.x - cx, dy = r.y - cy, d = Math.hypot(dx, dy);
  if (d >= rad) return false;
  const nx = d > 0.01 ? dx / d : (r.x < rc.x + rc.w * 0.5 ? -1 : 1);
  const ny = d > 0.01 ? dy / d : 0;
  r.x = cx + nx * rad; r.y = cy + ny * rad;
  if (bounceX) { r.kbVx = nx * bounceX; r.kbVy = ny * (bounceX * 0.65); }
  return true;
}

function stepMoreCourseTraps(eng, dt) {
  const c = eng.course;
  for (const tr of c.trampolines || []) tr.bounceT = Math.max(0, tr.bounceT - dt);
  for (const tb of c.thiccBonkus || []) tb.angle += tb.speed * dt;
  for (const sb of c.slidingBlocks || []) sb.curY = sb.baseY + Math.sin(eng.elapsed * sb.speed + sb.phase) * sb.amp;

  for (const sb of c.sawblades || []) {
    const f = 0.5 - 0.5 * Math.cos(eng.elapsed * sb.speed);
    sb.x = sb.x1 + (sb.x2 - sb.x1) * f;
    sb.y = sb.y1 + (sb.y2 - sb.y1) * f;
    sb.angle += 10.5 * dt;
  }

  for (const sw of c.sweeperBars || []) {
    sw.lowA += sw.lowSpeed * dt;
    sw.highA += sw.highSpeed * dt;
  }

  for (const pk of c.popSpikes || []) {
    const ph = ((eng.elapsed + (pk.phase || 0)) % (pk.period || 2.4)) / (pk.period || 2.4);
    pk.warn = ph >= 0.44 && ph < 0.68;
    pk.active = ph >= 0.68 && ph < 0.90;
  }

  for (const rh of c.rhinos || []) {
    rh.timer -= dt;
    if (rh.state === 'patrol') {
      rh.x += Math.cos(rh.aimAngle) * 55 * dt; rh.y += Math.sin(rh.aimAngle) * 55 * dt;
      if (rh.x <= rh.minX || rh.x >= rh.maxX) { rh.x = clamp(rh.x, rh.minX, rh.maxX); rh.aimAngle = Math.PI - rh.aimAngle; }
      if (rh.y <= rh.minY || rh.y >= rh.maxY) { rh.y = clamp(rh.y, rh.minY, rh.maxY); rh.aimAngle = -rh.aimAngle; }
      const target = eng.runners.find(r => !r.finished && r.airRespawn <= 0 && r.x >= rh.minX - 60 && r.x <= rh.maxX + 60);
      if (rh.timer <= 0 && target) {
        rh.state = 'aim'; rh.timer = 0.85; rh.aimAngle = Math.atan2(target.y - rh.y, target.x - rh.x);
      }
    } else if (rh.state === 'aim') {
      const target = eng.runners.find(r => !r.finished && r.airRespawn <= 0 && r.x >= rh.minX - 60 && r.x <= rh.maxX + 60);
      if (target) rh.aimAngle = Math.atan2(target.y - rh.y, target.x - rh.x);
      if (rh.timer <= 0) { rh.state = 'charge'; rh.timer = 0.72; }
    } else if (rh.state === 'charge') {
      rh.x += Math.cos(rh.aimAngle) * 440 * dt; rh.y += Math.sin(rh.aimAngle) * 440 * dt;
      if (rh.x < rh.minX || rh.x > rh.maxX || rh.y < rh.minY || rh.y > rh.maxY || rh.timer <= 0) {
        rh.x = clamp(rh.x, rh.minX, rh.maxX); rh.y = clamp(rh.y, rh.minY, rh.maxY);
        rh.state = 'recover'; rh.timer = 0.85;
      }
    } else {
      if (rh.timer <= 0) { rh.state = 'patrol'; rh.timer = 0.9; rh.aimAngle += Math.PI * 0.7; }
    }
  }
}

function computeRunnerFloorZ(c, r, rad, onSupport) {
  let floorZ = onSupport ? 4 : 0, slopeFactor = 1;
  for (const sw of c.seesaws || []) {
    if (inBox(r.x, r.y, sw, 4) && r.jumpTimer <= 0.14) {
      const f = clamp((r.y - (sw.y + sw.h * 0.5)) / Math.max(1, sw.h * 0.5), -1, 1);
      floorZ = Math.max(floorZ, clamp(14 + (sw.tilt || 0) * 22 * f, 2, 36));
      onSupport = true;
    }
  }
  for (const rp of c.ramps || []) {
    if (inBox(r.x, r.y, rp, 6)) {
      const frac = rp.axis === 'y'
        ? clamp((r.y - rp.y) / Math.max(1, rp.h), 0, 1)
        : clamp((r.x - rp.x) / Math.max(1, rp.w), 0, 1);
      const t = rp.axis === 'y' && rp.dir < 0 ? 1 - frac : frac;
      const rz = rp.z0 + t * (rp.z1 - rp.z0);
      if (r.z >= rz - 18) {
        floorZ = Math.max(floorZ, rz);
        onSupport = true;
        slopeFactor = rp.axis === 'y' ? 0.92 : (rp.z1 > rp.z0 ? 0.86 : 1.28);
      }
    }
  }
  for (const el of c.elevations || []) {
    const pad = r.z >= el.z - 16 ? 8 : 2;
    if (inBox(r.x, r.y, el, pad)) {
      if (r.z >= el.z - 16) { floorZ = Math.max(floorZ, el.z); onSupport = true; }
      else if (!el.underpass) pushBox(r, el, rad, 0);
    } else if (!el.underpass && r.z < el.z - 16) {
      pushBox(r, el, rad, 0);
    }
  }
  return { floorZ, onSupport, slopeFactor };
}

function stepMoreRunnerTraps(eng, r, dt, rad) {
  const c = eng.course;
  void dt;

  for (const tr of c.trampolines || []) {
    if (Math.hypot(r.x - tr.x, r.y - tr.y) <= tr.r + 12 && r.z <= r.groundZ + 12) {
      tr.bounceT = 0.34; r.vz = Math.max(r.vz, tr.launchZ || 385);
      r.jumpTimer = 0.85; r.diveTimer = 0.55; r.kbVx = tr.boostVx || 260;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: tr.x, y: tr.y - 24, color: '#0284c7', text: ' БАТУТ!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'spring', playerId: r.id, x: tr.x, y: tr.y });
    }
  }

  for (const sb of c.slidingBlocks || []) {
    if (r.z < (sb.zH || 48) - 8) {
      if (pushBox(r, { x: sb.x, y: sb.curY - sb.h * 0.5, w: sb.w, h: sb.h }, rad, 210)) {
        r.stunTimer = Math.max(r.stunTimer, 0.16);
        eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
      }
    }
  }

  for (const sb of c.sawblades || []) {
    if (r.z < 18 && Math.hypot(r.x - sb.x, r.y - sb.y) < sb.r + rad - 2) {
      const dx = r.x - sb.x, dy = r.y - sb.y, d = Math.hypot(dx, dy) || 1;
      r.kbVx = (dx / d) * 340 - 80; r.kbVy = (dy / d) * 340;
      r.stunTimer = Math.max(r.stunTimer, 0.28); r.flashTimer = 0.2;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#dc2626', text: ' ПИЛА!', t: 0.6, maxT: 0.6 });
      eng.events.push({ kind: 'shove', targetId: r.id, x: sb.x, y: sb.y });
    }
  }

  for (const sw of c.sweeperBars || []) {
    const zb = sw.zBase || 0;
    const checkBar = (ang, spd, zMin, zMax) => {
      if (r.z < zb + zMin || r.z > zb + zMax) return;
      const dx = Math.cos(ang) * sw.arm, dy = Math.sin(ang) * sw.arm;
      const hit = pointSeg(r.x, r.y, sw.x - dx, sw.y - dy, sw.x + dx, sw.y + dy);
      if (hit.dist < rad + 9) {
        const nx = (r.x - hit.cx) / (hit.dist || 1), ny = (r.y - hit.cy) / (hit.dist || 1);
        r.kbVx = nx * 290 - Math.sin(ang) * spd * 45; r.kbVy = ny * 290 + Math.cos(ang) * spd * 45;
        r.stunTimer = Math.max(r.stunTimer, 0.22);
        eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
      }
    };
    checkBar(sw.lowA, sw.lowSpeed, 0, 20);
    checkBar(sw.highA, sw.highSpeed, 22, 54);
  }

  for (const tb of c.thiccBonkus || []) {
    if (r.z > 38) continue;
    const dx = Math.cos(tb.angle) * tb.arm, dy = Math.sin(tb.angle) * tb.arm;
    const hit = pointSeg(r.x, r.y, tb.x - dx, tb.y - dy, tb.x + dx, tb.y + dy);
    if (hit.dist < rad + (tb.r || 22)) {
      const nx = (r.x - hit.cx) / (hit.dist || 1), ny = (r.y - hit.cy) / (hit.dist || 1);
      r.kbVx = nx * 350 - 90; r.kbVy = ny * 350; r.vz = Math.max(r.vz, 200);
      r.stunTimer = Math.max(r.stunTimer, 0.3);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#b91c1c', text: ' БОНКУС!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'boom', x: hit.cx, y: hit.cy });
    }
  }

  for (const rh of c.rhinos || []) {
    if (r.z < 36 && Math.hypot(r.x - rh.x, r.y - rh.y) < rh.r + rad) {
      const spd = rh.state === 'charge' ? 430 : 260;
      r.kbVx = Math.cos(rh.aimAngle) * spd; r.kbVy = Math.sin(rh.aimAngle) * spd;
      r.vz = Math.max(r.vz, 230); r.stunTimer = Math.max(r.stunTimer, 0.32); r.flashTimer = 0.2;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 26, color: '#991b1b', text: ' ТАРАН!', t: 0.65, maxT: 0.65 });
      eng.events.push({ kind: 'boom', x: rh.x, y: rh.y });
    }
  }

  for (const pk of c.popSpikes || []) {
    if (pk.active && r.z < 20 && inBox(r.x, r.y, pk, 6)) {
      r.kbVx = -310; r.kbVy = (r.y - (pk.y + pk.h * 0.5)) * 1.4;
      r.vz = Math.max(r.vz, 170); r.stunTimer = Math.max(r.stunTimer, 0.26); r.flashTimer = 0.18;
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#dc2626', text: ' ШИПЫ!', t: 0.55, maxT: 0.55 });
      eng.events.push({ kind: 'shove', targetId: r.id, x: r.x, y: r.y });
    }
  }
}

module.exports = { stepMoreCourseTraps, stepMoreRunnerTraps, computeRunnerFloorZ };
