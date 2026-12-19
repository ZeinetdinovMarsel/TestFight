'use strict';

const Shared = require('../shared/constants');
const { MARBLE_CFG, MARBLE_SKILLS, clamp } = Shared;

function tryUseSkill(eng, b, skillId, tx, ty) {
  if (!eng.skillsEnabled || typeof skillId !== 'string' || !Object.prototype.hasOwnProperty.call(MARBLE_SKILLS, skillId)) return false;
  const sk = MARBLE_SKILLS[skillId];
  if (!sk || b.finished || eng.phase !== 'RACE') return false;
  if (b.energy < sk.cost || (b.skillCds[skillId] || 0) > 0) return false;
  b.energy = Math.max(0, b.energy - sk.cost);
  b.skillCds[skillId] = sk.cd;

  const mult = b.skillMult;
  if (skillId === 'impulse') {
    const dx = Number.isFinite(tx) ? clamp(tx - b.x, -260, 260) : 0;
    const dirX = Math.abs(dx) > 12 ? Math.sign(dx) : (b.vx >= 0 ? 1 : -1);
    b.vx += dirX * 235 * mult;
    b.vy = Math.max(b.vy, Math.min(340, b.vy + 145 * mult));
    b.turboT = Math.max(b.turboT, 0.8 + 0.65 * mult);
    eng.fx.push({ id: eng.nextId++, kind: 'ring', x: b.x, y: b.y, r: Math.round(42 * mult), col: '#0284c7', t: 0.45, maxT: 0.45 });
    eng.fx.push({ id: eng.nextId++, kind: 'text', x: b.x, y: b.y - 22, col: '#0284c7', text: `РЫВОК x${mult.toFixed(2)}`, t: 0.9, maxT: 0.9 });
    eng.events.push({ kind: 'dash', playerId: b.id, x: b.x, y: b.y });
    return true;
  }

  if (skillId === 'blast') {
    const rawCx = Number.isFinite(tx) ? tx : b.x, rawCy = Number.isFinite(ty) ? ty : (b.y + 70);
    const cdx = rawCx - b.x, cdy = rawCy - b.y, cd = Math.hypot(cdx, cdy), maxRange = 280;
    const cx = clamp(cd > maxRange ? b.x + (cdx / cd) * maxRange : rawCx, 30, MARBLE_CFG.TRACK_W - 30);
    const cy = clamp(cd > maxRange ? b.y + (cdy / cd) * maxRange : rawCy, 40, MARBLE_CFG.TRACK_H - 40);
    const R = 68 * mult;
    const force = 375 * mult;
    for (const o of eng.marbles) {
      if (o.finished) continue;
      const dx = o.x - cx, dy = o.y - cy, d = Math.hypot(dx, dy);
      if (d <= R + MARBLE_CFG.BALL_R) {
        const res = o.shieldT > 0 ? 0.2 : (o.id === b.id ? 0.95 : (1 - o.kbResist * 0.5));
        const nx = d > 1 ? dx / d : 0, ny = d > 1 ? dy / d : -1;
        o.vx += nx * force * res;
        o.vy += ny * force * res;
      }
    }
    for (const br of (eng.course.barriers || [])) {
      if (br.opened) continue;
      const bx = (br.x1 + br.x2) * 0.5, by = (br.y1 + br.y2) * 0.5;
      if (Math.hypot(bx - cx, by - cy) <= R + 95) {
        if (br.kind === 'break_hp') {
          br.hp = Math.max(0, br.hp - Math.ceil(2 * mult)); br.curVal = br.hp;
          if (br.hp <= 0) br.opened = true;
        } else if (br.kind === 'speed_gate') {
          br.opened = true;
        } else {
          br.lockTimer += 1.6 * mult;
        }
      }
    }
    eng.fx.push({ id: eng.nextId++, kind: 'blast', x: cx, y: cy, r: Math.round(R), col: '#dc2626', t: 0.48, maxT: 0.48 });
    eng.fx.push({ id: eng.nextId++, kind: 'text', x: cx, y: cy - 20, col: '#dc2626', text: `БУМ x${mult.toFixed(2)}`, t: 0.95, maxT: 0.95 });
    eng.events.push({ kind: 'boom', x: cx, y: cy });
    return true;
  }

  if (skillId === 'shield') {
    b.shieldT = Math.max(b.shieldT, 1.55 * mult);
    b.shields = Math.max(b.shields, 1);
    eng.fx.push({ id: eng.nextId++, kind: 'ring', x: b.x, y: b.y, r: Math.round(38 * mult), col: '#f59e0b', t: 0.55, maxT: 0.55 });
    eng.fx.push({ id: eng.nextId++, kind: 'text', x: b.x, y: b.y - 24, col: '#d97706', text: `ЩИТ ${(1.55 * mult).toFixed(1)}с`, t: 0.95, maxT: 0.95 });
    eng.events.push({ kind: 'reflect', playerId: b.id, count: 1, x: b.x, y: b.y });
    return true;
  }

  if (skillId === 'sabotage') {
    const rawCx = Number.isFinite(tx) ? tx : b.x, rawCy = Number.isFinite(ty) ? ty : (b.y + 120);
    const sdx = rawCx - b.x, sdy = rawCy - b.y, sd = Math.hypot(sdx, sdy), maxRange = 360;
    const cx = sd > maxRange ? b.x + (sdx / sd) * maxRange : rawCx;
    const cy = sd > maxRange ? b.y + (sdy / sd) * maxRange : rawCy;
    const dur = 2.0 * mult;
    let bestFg = null, bestFgD = 9999;
    for (const fg of eng.course.flipGates) {
      const d = Math.hypot(fg.x - cx, fg.y - cy);
      if (d < bestFgD) { bestFgD = d; bestFg = fg; }
    }
    let bestFn = null, bestFnD = 9999;
    for (const fn of eng.course.fans) {
      const d = Math.hypot(fn.x - cx, fn.y - cy);
      if (d < bestFnD) { bestFnD = d; bestFn = fn; }
    }
    let bestMv = null, bestMvD = 9999;
    for (const mv of (eng.course.movers || [])) {
      const d = Math.hypot((mv.curX || mv.x) - cx, mv.y - cy);
      if (d < bestMvD) { bestMvD = d; bestMv = mv; }
    }
    let gx = cx, gy = cy;
    if (bestMv && bestMvD < bestFgD && bestMvD < bestFnD) {
      bestMv.revDir = (bestMv.revDir || 1) * -1; gx = bestMv.curX || bestMv.x; gy = bestMv.y;
    } else if (bestFg && (!bestFn || bestFgD <= bestFnD + 160)) {
      bestFg.dir = -bestFg.dir; bestFg.manualT = Math.max(bestFg.manualT, dur);
      gx = bestFg.x; gy = bestFg.y;
    } else if (bestFn) {
      bestFn.revT = Math.max(bestFn.revT, dur);
      gx = bestFn.x; gy = bestFn.y;
    }
    eng.fx.push({ id: eng.nextId++, kind: 'ring', x: gx, y: gy, r: Math.round(52 * mult), col: '#7c3aed', t: 0.6, maxT: 0.6 });
    eng.fx.push({ id: eng.nextId++, kind: 'text', x: gx, y: gy - 26, col: '#7c3aed', text: `ЗАСЛОНКА x${mult.toFixed(2)}`, t: 0.95, maxT: 0.95 });
    eng.events.push({ kind: 'wheel_tick', x: gx, y: gy });
    return true;
  }
  return false;
}

function stepMarbleBot(eng, b, dt) {
  if (!eng.skillsEnabled) return;
  b.aiCd -= dt;
  if (b.aiCd > 0) return;
  b.aiCd = 1.4 + Math.random() * 1.9;
  if (b.energy < 34) return;

  const nearWall = (eng.course.barriers || []).find(br => !br.opened && (br.kind === 'break_hp' || br.kind === 'speed_gate')
    && b.y < Math.max(br.y1, br.y2) && b.y > Math.min(br.y1, br.y2) - 110);
  if (nearWall && (b.skillCds.blast || 0) <= 0 && b.energy >= 30) {
    tryUseSkill(eng, b, 'blast', (nearWall.x1 + nearWall.x2) * 0.5, (nearWall.y1 + nearWall.y2) * 0.5);
    return;
  }

  const nearSlime = eng.course.slimes.some(sz => b.x >= sz.x - 10 && b.x <= sz.x + sz.w + 10 && b.y >= sz.y - 35 && b.y <= sz.y + sz.h);
  if (nearSlime && (b.skillCds.shield || 0) <= 0 && b.energy >= 28) {
    tryUseSkill(eng, b, 'shield', b.x, b.y);
    return;
  }
  const rival = eng.marbles.find(o => !o.finished && o.id !== b.id && o.y > b.y && Math.abs(o.y - b.y) < 160 && Math.abs(o.x - b.x) < 190);
  if (rival && (b.skillCds.blast || 0) <= 0 && b.energy >= 30) {
    tryUseSkill(eng, b, 'blast', rival.x, rival.y + 18);
    return;
  }
  const nearFork = eng.course.flipGates.find(fg => fg.y > b.y && fg.y < b.y + 180);
  if (nearFork && Math.random() < 0.45 && (b.skillCds.sabotage || 0) <= 0 && b.energy >= 32) {
    tryUseSkill(eng, b, 'sabotage', nearFork.x, nearFork.y);
    return;
  }
  if ((b.skillCds.impulse || 0) <= 0 && b.energy >= 24 && (b.stuckT > 0.45 || Math.random() < 0.45)) {
    const steer = b.x < MARBLE_CFG.TRACK_W * 0.5 ? b.x + 120 : b.x - 120;
    tryUseSkill(eng, b, 'impulse', steer, b.y + 90);
  }
}

module.exports = { tryUseSkill, stepMarbleBot };
