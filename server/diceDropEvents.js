'use strict';

const Shared = require('../shared/constants');
const { DICE_DROP_CFG, DICE_EVENTS, clamp } = Shared;

const randInt = n => Math.floor(Math.random() * n);
const randRange = (a, b) => a + Math.random() * (b - a);

function triggerDieSlamEvent(eng) {
  eng.dropCount++;
  const d = eng.die;
  d.state = 'LANDED';
  if (!d.face) d.face = eng.targetFace || 1;
  d.timer = d.face === 6 ? 0.72 : (eng.timeLeft < 20 ? 0.85 : DICE_DROP_CFG.LINGER_SEC);
  d.z = 0;
  const cx = d.gx + 1, cy = d.gy + 1;
  eng.events.push({ type: 'dice_slam', x: 560, y: 360 });

  eng.players.forEach(p => {
    if (p.gx >= d.gx - 0.22 && p.gx <= d.gx + 2.22 && p.gy >= d.gy - 0.22 && p.gy <= d.gy + 2.22) {
      const dx = p.gx - cx || (Math.random() - 0.5);
      const dy = p.gy - cy || (Math.random() - 0.5);
      const len = Math.max(0.01, Math.hypot(dx, dy));
      if (eng.hurtPlayer(p, 4, (dx / len) * 5.6, (dy / len) * 5.6, 1.3)) {
        eng.events.push({ type: 'dice_crush', playerId: p.id, x: 560, y: 360 });
      }
    }
  });

  const ev = DICE_EVENTS[d.face] || DICE_EVENTS[1];
  eng.banner = `${ev.name} — ${ev.desc}`;
  if (d.face === 1) {
    for (let i = 0; i < 9; i++) {
      eng.hazards.push({ kind: 'lightning', gx: randInt(DICE_DROP_CFG.COLS) + 0.5, gy: randInt(DICE_DROP_CFG.ROWS) + 0.5, r: 0.72, waitT: 0.58 + (i % 3) * 0.14, fired: false, life: 1.05 });
    }
  } else if (d.face === 2) {
    for (let i = 0; i < 6; i++) {
      const hx = randInt(DICE_DROP_CFG.COLS), hy = randInt(DICE_DROP_CFG.ROWS);
      const isCenter = hx === Math.floor(DICE_DROP_CFG.COLS * 0.5) && hy === Math.floor(DICE_DROP_CFG.ROWS * 0.5);
      if (!isCenter && Math.hypot(hx + 0.5 - cx, hy + 0.5 - cy) > 1.0 && !eng.holes.some(h => h.gx === hx && h.gy === hy)) {
        eng.holes.push({ gx: hx, gy: hy, warnT: 0.65, life: 6.2 });
      }
    }
  } else if (d.face === 3) {
    const cap = Math.max(0, 8 - eng.monsters.length);
    for (let i = 0; i < Math.min(4, cap); i++) {
      const ang = (i / 4) * Math.PI * 2;
      eng.monsters.push({
        id: `m_${eng.dropCount}_${i}`,
        gx: clamp(cx + Math.cos(ang) * 1.25, 0.4, DICE_DROP_CFG.COLS - 0.4),
        gy: clamp(cy + Math.sin(ang) * 1.15, 0.4, DICE_DROP_CFG.ROWS - 0.4),
        life: 7.5, speed: 2.35 + i * 0.16
      });
    }
    eng.events.push({ type: 'dice_monster' });
  } else if (d.face === 4) {
    eng.hazards.push({ kind: 'wave', gx: cx, gy: cy, r: 0.5, maxR: 4.1, waitT: 0.05, fired: false, life: 0.72 });
    for (let i = 0; i < 8; i++) {
      eng.inkTiles.push({ gx: randInt(DICE_DROP_CFG.COLS), gy: randInt(DICE_DROP_CFG.ROWS), life: 6.5 });
    }
  } else if (d.face === 5) {
    for (let i = 0; i < 11; i++) {
      eng.hazards.push({ kind: 'mini_die', gx: randRange(0.45, DICE_DROP_CFG.COLS - 0.45), gy: randRange(0.45, DICE_DROP_CFG.ROWS - 0.45), r: 0.6, waitT: 0.56 + i * 0.06, fired: false, life: 1.3 });
    }
  } else {
    eng.spawnPickup(5);
    eng.players.forEach(p => { p.boostT = Math.max(p.boostT, 3.0); });
  }
}

function stepWorldEntities(eng, dt) {
  eng.holes = eng.holes.filter(h => { h.warnT = Math.max(0, h.warnT - dt); h.life -= dt; return h.life > 0; });
  eng.inkTiles = eng.inkTiles.filter(t => { t.life -= dt; return t.life > 0; });
  eng.pickups.forEach(pk => { pk.t += dt; });

  eng.monsters = eng.monsters.filter(m => {
    m.life -= dt;
    if (m.life <= 0) return false;
    let best = null, bestD = Infinity;
    eng.players.forEach(p => {
      const d = Math.hypot(p.gx - m.gx, p.gy - m.gy);
      if (d < bestD) { bestD = d; best = p; }
    });
    if (best && bestD > 0.05) {
      m.gx = clamp(m.gx + ((best.gx - m.gx) / bestD) * m.speed * dt, 0.2, DICE_DROP_CFG.COLS - 0.2);
      m.gy = clamp(m.gy + ((best.gy - m.gy) / bestD) * m.speed * dt, 0.2, DICE_DROP_CFG.ROWS - 0.2);
      if (bestD < 0.42 && eng.hurtPlayer(best, 2, (best.gx - m.gx) * 5, (best.gy - m.gy) * 5, 0.3)) {
        eng.events.push({ type: 'bite', playerId: best.id });
      }
    }
    return true;
  });

  eng.hazards = eng.hazards.filter(hz => {
    hz.life -= dt;
    if (hz.kind === 'wave') {
      hz.r += 5.4 * dt;
      eng.players.forEach(p => {
        const dist = Math.hypot(p.gx - hz.gx, p.gy - hz.gy);
        if (Math.abs(dist - hz.r) < 0.42) {
          const nx = (p.gx - hz.gx) / Math.max(0.1, dist), ny = (p.gy - hz.gy) / Math.max(0.1, dist);
          eng.hurtPlayer(p, 1, nx * 5.2, ny * 5.2, 0.2);
        }
      });
      return hz.r < hz.maxR && hz.life > 0;
    }
    if (!hz.fired) {
      hz.waitT -= dt;
      if (hz.waitT <= 0) {
        hz.fired = true;
        eng.events.push({ type: hz.kind === 'lightning' ? 'lightning' : 'hit_block' });
        eng.players.forEach(p => {
          if (Math.hypot(p.gx - hz.gx, p.gy - hz.gy) <= hz.r) eng.hurtPlayer(p, 2, 0, 0, 0.4);
        });
      }
    }
    return hz.life > 0;
  });
}

module.exports = { triggerDieSlamEvent, stepWorldEntities };
