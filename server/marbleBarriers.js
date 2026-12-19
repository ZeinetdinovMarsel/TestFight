'use strict';

const Shared = require('../shared/constants');
const { clamp } = Shared;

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
    const tx = -ny, ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.spin += (vt / Math.max(1, rad)) * 0.04;
  }
  return true;
}

function bindCourseBarriersToPlayers(course, marbles) {
  if (!course || !course.barriers || !marbles || !marbles.length) return;
  const order = marbles.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  let ptr = 0;
  for (const br of course.barriers) {
    if (br.kind === 'color_gate') {
      const m = marbles[order[ptr++ % order.length]];
      br.ownerIdx = m.idx; br.ownerColor = m.color; br.ownerName = m.name;
    } else if (br.kind === 'weight_gate') {
      br.reqCount = marbles.length <= 1 ? 1 : Math.min(br.reqCount || 2, Math.max(2, marbles.length - 1));
    } else if (br.kind === 'break_hp') {
      br.curVal = br.hp;
    }
  }
}

function stepDynamicObstacles(eng, dt, simT) {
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
      if (fg.timer <= 0) { fg.dir = -fg.dir; fg.timer = 2.4; }
    }
  }
  for (const fn of c.fans) {
    if (fn.revT > 0) fn.revT = Math.max(0, fn.revT - dt);
  }
  for (const gt of c.gates) {
    const ph = ((eng.elapsed + gt.phase) % gt.period);
    gt.closed = ph < gt.closedDur;
  }
  for (const mv of (c.movers || [])) {
    const prevX = Number.isFinite(mv.curX) ? mv.curX : mv.x;
    const tVal = Number.isFinite(simT) ? simT : eng.elapsed;
    const dir = mv.revDir || 1;
    mv.curX = mv.x + Math.sin(tVal * mv.speed * dir + mv.phase) * mv.amp;
    mv.vx = dt > 0.0001 ? (mv.curX - prevX) / dt : 0;
  }

  for (const br of (c.barriers || [])) {
    if (br.opened) continue;
    const minX = Math.min(br.x1, br.x2) - 26, maxX = Math.max(br.x1, br.x2) + 26;
    const minY = Math.min(br.y1, br.y2), maxY = Math.max(br.y1, br.y2);
    const waiting = eng.marbles.filter(m => !m.finished && m.x >= minX && m.x <= maxX && m.y >= minY - 96 && m.y <= maxY + 18);
    if (waiting.length > 0) br.lockTimer += dt;

    if (br.kind === 'weight_gate') {
      br.curVal = waiting.length;
      const activeAbove = eng.marbles.filter(m => !m.finished && !m.disconnected && m.y <= maxY + 40).length;
      const need = Math.min(br.reqCount, Math.max(1, activeAbove));
      if (waiting.length >= need || br.lockTimer >= 8.2) {
        br.opened = true;
        eng.fx.push({ id: eng.nextId++, kind: 'ring', x: (br.x1 + br.x2) * 0.5, y: maxY, r: 72, col: '#16a34a', t: 0.55, maxT: 0.55 });
        eng.fx.push({ id: eng.nextId++, kind: 'text', x: (br.x1 + br.x2) * 0.5, y: maxY - 18, col: '#15803d', text: 'МОСТ ОТКРЫТ!', t: 1.1, maxT: 1.1 });
        eng.events.push({ kind: 'boom', x: (br.x1 + br.x2) * 0.5, y: maxY });
      }
    } else if (br.kind === 'color_gate') {
      const owner = eng.marbles[br.ownerIdx];
      if (!owner || owner.finished || owner.disconnected || owner.y > maxY + 145) {
        const cands = eng.marbles.filter(m => !m.finished && !m.disconnected && m.y <= maxY + 50);
        if (!cands.length) {
          br.opened = true;
        } else {
          cands.sort((a, b) => a.y - b.y);
          const pick = cands[0];
          br.ownerIdx = pick.idx; br.ownerColor = pick.color; br.ownerName = pick.name;
          br.lockTimer = Math.max(0, br.lockTimer * 0.45);
        }
      }
      if (!br.opened && br.lockTimer >= 10.5) {
        br.opened = true;
        eng.fx.push({ id: eng.nextId++, kind: 'ring', x: (br.x1 + br.x2) * 0.5, y: maxY, r: 78, col: br.ownerColor, t: 0.55, maxT: 0.55 });
        eng.fx.push({ id: eng.nextId++, kind: 'text', x: (br.x1 + br.x2) * 0.5, y: maxY - 18, col: '#dc2626', text: 'ПРОРЫВ ЗАМКА!', t: 1.15, maxT: 1.15 });
        eng.events.push({ kind: 'boom', x: (br.x1 + br.x2) * 0.5, y: maxY });
      }
    } else if (br.lockTimer >= 9.2) {
      br.opened = true;
      eng.fx.push({ id: eng.nextId++, kind: 'ring', x: (br.x1 + br.x2) * 0.5, y: maxY, r: 66, col: '#f59e0b', t: 0.5, maxT: 0.5 });
      eng.events.push({ kind: 'boom', x: (br.x1 + br.x2) * 0.5, y: maxY });
    }
  }
}

function resolveBallMoversAndBarriers(eng, b, rad) {
  const c = eng.course;
  for (const sw of (c.switches || [])) {
    if (!sw.pressed && Math.hypot(b.x - sw.x, b.y - sw.y) < sw.r + rad + 2) {
      sw.pressed = true;
      for (const br of (c.barriers || [])) {
        if (br.kind === 'linked_door' && br.linkId === sw.linkId && !br.opened) br.opened = true;
      }
      eng.fx.push({ id: eng.nextId++, kind: 'ring', x: sw.x, y: sw.y, r: 68, col: '#16a34a', t: 0.55, maxT: 0.55 });
      eng.fx.push({ id: eng.nextId++, kind: 'text', x: sw.x, y: sw.y - 20, col: '#15803d', text: 'КНОПКА!', t: 1.15, maxT: 1.15 });
      eng.events.push({ kind: 'boom', x: sw.x, y: sw.y });
    }
  }

  for (const mv of (c.movers || [])) {
    const mx = Number.isFinite(mv.curX) ? mv.curX : mv.x;
    const x0 = mx - mv.w * 0.5, x1 = mx + mv.w * 0.5;
    const y0 = mv.y - mv.h * 0.5, y1 = mv.y + mv.h * 0.5;
    const qx = clamp(b.x, x0, x1), qy = clamp(b.y, y0, y1);
    const dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy);
    if (d < rad) {
      if (d > 0.001) {
        const nx = dx / d, ny = dy / d;
        b.x = qx + nx * (rad + 0.4);
        b.y = qy + ny * (rad + 0.4);
        const rvx = b.vx - mv.vx, vn = rvx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.58 * vn * nx - mv.vx * 0.25; b.vy -= 1.58 * vn * ny; b.spin += mv.vx * 0.008; }
      } else {
        const goUp = Math.abs(b.y - y0) <= Math.abs(y1 - b.y);
        b.y = goUp ? y0 - rad - 0.5 : y1 + rad + 0.5;
        b.vy = goUp ? Math.min(b.vy, -80) : Math.max(b.vy, 80);
      }
    }
  }

  for (const br of (c.barriers || [])) {
    if (br.opened) continue;
    const preSpd = Math.hypot(b.vx, b.vy);
    if (!resolveSegment(b, br.x1, br.y1, br.x2, br.y2, rad + 4, 0.72)) continue;
    b.waitingBarrier = true;
    const cx = (br.x1 + br.x2) * 0.5, cy = (br.y1 + br.y2) * 0.5;

    if (br.kind === 'color_gate') {
      if (b.idx === br.ownerIdx) {
        br.opened = true;
        b.turboT = Math.max(b.turboT, 0.7);
        eng.fx.push({ id: eng.nextId++, kind: 'blast', x: cx, y: cy, r: 95, col: br.ownerColor, t: 0.55, maxT: 0.55 });
        eng.fx.push({ id: eng.nextId++, kind: 'text', x: cx, y: cy - 22, col: br.ownerColor, text: `ОТКРЫЛ ${(b.name || '').slice(0, 9)}!`, t: 1.35, maxT: 1.35 });
        eng.events.push({ kind: 'boom', x: cx, y: cy });
      } else {
        b.vx += ((b.idx % 2 === 0 ? 1 : -1) * 55) + (Math.random() - 0.5) * 60;
        b.vy = Math.min(b.vy, -85);
        if (b.clackCd <= 0) { b.clackCd = 0.24; eng.fx.push({ id: eng.nextId++, kind: 'spark', x: b.x, y: b.y, r: 18, col: br.ownerColor, t: 0.24, maxT: 0.24 }); }
      }
    } else if (br.kind === 'break_hp') {
      if (preSpd > 38 || b.turboT > 0 || b.shieldT > 0) {
        const dmg = (b.turboT > 0 || b.shieldT > 0) ? 2 : 1;
        br.hp = Math.max(0, br.hp - dmg); br.curVal = br.hp;
        eng.fx.push({ id: eng.nextId++, kind: 'spark', x: b.x, y: b.y, r: 22, col: '#f59e0b', t: 0.26, maxT: 0.26 });
        if (b.sndCd <= 0) { b.sndCd = 0.18; eng.events.push({ kind: 'hit_block', x: b.x, y: b.y }); }
        if (br.hp <= 0) {
          br.opened = true;
          eng.fx.push({ id: eng.nextId++, kind: 'blast', x: cx, y: cy, r: 82, col: '#d97706', t: 0.5, maxT: 0.5 });
          eng.fx.push({ id: eng.nextId++, kind: 'text', x: cx, y: cy - 18, col: '#b45309', text: 'ПРОБИТО!', t: 1.1, maxT: 1.1 });
          eng.events.push({ kind: 'boom', x: cx, y: cy });
        }
      }
    } else if (br.kind === 'speed_gate') {
      if (preSpd >= br.speedReq || b.turboT > 0 || b.shieldT > 0) {
        br.opened = true;
        eng.fx.push({ id: eng.nextId++, kind: 'blast', x: cx, y: cy, r: 85, col: '#0284c7', t: 0.5, maxT: 0.5 });
        eng.fx.push({ id: eng.nextId++, kind: 'text', x: cx, y: cy - 18, col: '#0284c7', text: 'ПРОБИТ С РАЗГОНУ!', t: 1.1, maxT: 1.1 });
        eng.events.push({ kind: 'boom', x: cx, y: cy });
      } else {
        if (b.clackCd <= 0) { b.clackCd = 0.22; br.curVal++; }
        b.vy = Math.min(b.vy, -175);
        b.vx += (b.x < cx ? -1 : 1) * 145;
        eng.fx.push({ id: eng.nextId++, kind: 'spark', x: b.x, y: b.y, r: 20, col: '#0284c7', t: 0.24, maxT: 0.24 });
        if (br.curVal >= 6) { br.opened = true; eng.events.push({ kind: 'boom', x: cx, y: cy }); }
      }
    } else {
      b.vx += (Math.random() - 0.5) * 65;
      b.vy = Math.min(b.vy, -75);
    }
  }
}

module.exports = { resolveSegment, bindCourseBarriersToPlayers, stepDynamicObstacles, resolveBallMoversAndBarriers };
