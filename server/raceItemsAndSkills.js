'use strict';

const Shared = require('../shared/constants');
const { RACE_ITEMS, nearestTrackInfo, clamp } = Shared;

function rollItemForRank(place, total) {
  const r = Math.random();
  if (place === 1 && total > 1) {
    if (r < 0.35) return 'trap';
    if (r < 0.70) return 'shield';
    if (r < 0.90) return 'shell';
    return 'turbo';
  }
  if (place >= Math.ceil(total * 0.65) && total > 2) {
    if (r < 0.24) return 'lightning';
    if (r < 0.56) return 'turbo';
    if (r < 0.86) return 'rocket';
    return 'shield';
  }
  if (r < 0.28) return 'rocket';
  if (r < 0.52) return 'shell';
  if (r < 0.74) return 'turbo';
  if (r < 0.88) return 'trap';
  return 'shield';
}

function hitRacer(eng, target, spinSec, label, shooterId) {
  if (!target) return;
  if (target.shieldTimer > 0) {
    target.shieldTimer = 0;
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: target.x, y: target.y, radius: 34, color: '#38bdf8', t: 0.35, maxT: 0.35 });
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: target.x, y: target.y - 24, color: '#0284c7', text: '[Щит] БЛОК!', t: 0.7, maxT: 0.7 });
    return;
  }
  const res = (target.kart && target.kart.hitRes) || 1;
  const keepSpd = 0.35 + (1 - res) * 0.35;
  target.spinTimer = Math.max(target.spinTimer, spinSec * res);
  target.vx *= keepSpd;
  target.vy *= keepSpd;
  target.speed *= keepSpd;
  target.coins = Math.max(0, (target.coins || 0) - 2);
  target.driftDir = 0;
  target.driftCharge = 0;
  target.boostTimer = 0;
  eng.effects.push({ id: eng.nextId++, kind: 'boom', x: target.x, y: target.y, radius: 42, color: '#ef4444', t: 0.35, maxT: 0.35 });
  eng.effects.push({ id: eng.nextId++, kind: 'text', x: target.x, y: target.y - 24, color: '#dc2626', text: label || ' БАХ!', t: 0.75, maxT: 0.75 });
  void shooterId;
}

function findAheadRacer(eng, src, maxDist = Infinity) {
  let best = null, bestScore = Infinity;
  for (const r of eng.racers) {
    if (r.id === src.id || r.finished) continue;
    const d = Math.hypot(r.x - src.x, r.y - src.y);
    if (d > maxDist) continue;
    const aheadDelta = r.progress - src.progress;
    const score = aheadDelta > 0 ? aheadDelta : 9000 + d;
    if (score < bestScore) { bestScore = score; best = r; }
  }
  return best;
}

function triggerRaceItem(eng, r) {
  const item = r.item;
  if (!item) return false;
  r.item = null;
  const ang = r.angle;

  if (item === 'turbo') {
    r.boostTimer = Math.max(r.boostTimer, 2.2);
    r.nitro = clamp(r.nitro + 40, 0, 100);
    r.offroadImmuneTimer = Math.max(r.offroadImmuneTimer, 2.2);
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#16a34a', text: ' ТУРБО!', t: 0.7, maxT: 0.7 });
    eng.events.push({ kind: 'dash', playerId: r.id, x: r.x, y: r.y });
  } else if (item === 'shield') {
    r.shieldTimer = Math.max(r.shieldTimer, 6.0);
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: r.x, y: r.y, radius: 34, color: '#38bdf8', t: 0.4, maxT: 0.4 });
    eng.events.push({ kind: 'special', playerId: r.id, x: r.x, y: r.y });
  } else if (item === 'trap') {
    eng.traps.push({
      id: eng.nextId++, ownerId: r.id, kind: 'banana',
      x: r.x - Math.cos(ang) * 28, y: r.y - Math.sin(ang) * 28,
      radius: 15, t: 0, armTime: 0.35, maxT: 22
    });
    eng.events.push({ kind: 'mine', playerId: r.id, x: r.x, y: r.y });
  } else if (item === 'shell' || item === 'rocket') {
    const target = item === 'rocket' ? findAheadRacer(eng, r) : null;
    const spd = item === 'rocket' ? 620 : 690;
    const sx = r.x + Math.cos(ang) * 18, sy = r.y + Math.sin(ang) * 18;
    const info = nearestTrackInfo(eng.track.samples, sx, sy);
    const maxR = eng.track.roadHalfWidth + 24;
    const fx = info.dist > maxR ? info.sample.x + ((sx - info.sample.x) / info.dist) * maxR : sx;
    const fy = info.dist > maxR ? info.sample.y + ((sy - info.sample.y) / info.dist) * maxR : sy;
    eng.projectiles.push({
      id: eng.nextId++, ownerId: r.id, kind: item, color: r.color,
      targetId: target ? target.id : null, x: fx, y: fy,
      vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, speed: spd,
      radius: 10, bounces: item === 'shell' ? 3 : 12, t: 0, maxT: 4.0
    });
    eng.events.push({ kind: 'shoot', playerId: r.id, weaponId: 'cannon', x: r.x, y: r.y });
  } else if (item === 'lightning') {
    for (const enemy of eng.racers) {
      if (enemy.id !== r.id && !enemy.finished && enemy.progress >= r.progress) {
        enemy.slowTimer = Math.max(enemy.slowTimer, 2.2);
        hitRacer(eng, enemy, 0.75, '[!] МОЛНИЯ!', r.id);
      }
    }
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 26, color: '#ca8a04', text: '[!] ШТОРМ!', t: 0.9, maxT: 0.9 });
    eng.events.push({ kind: 'tesla', playerId: r.id, x: r.x, y: r.y });
  }
  return true;
}

function triggerKartSkill(eng, r) {
  if (r.skillCd > 0) return false;
  r.skillCd = r.kart.skillCd;
  const kid = r.kart.id;

  if (kid === 'pencil_f1') {
    r.boostTimer = Math.max(r.boostTimer, 1.3);
    r.nitro = clamp(r.nitro + 25, 0, 100);
    for (const e of eng.racers) {
      if (e.id !== r.id && Math.hypot(e.x - r.x, e.y - r.y) < 58) hitRacer(eng, e, 0.55, ' ТАРАН!', r.id);
    }
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#2563eb', text: ' ФОРСАЖ!', t: 0.75, maxT: 0.75 });
  } else if (kid === 'eraser_drift') {
    r.airTimer = Math.max(r.airTimer, 0.6);
    r.shieldTimer = Math.max(r.shieldTimer, 3.5);
    eng.traps = eng.traps.filter(t => Math.hypot(t.x - r.x, t.y - r.y) > 130);
    eng.projectiles = eng.projectiles.filter(p => p.ownerId === r.id || Math.hypot(p.x - r.x, p.y - r.y) > 130);
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: r.x, y: r.y, radius: 95, color: '#ec4899', t: 0.35, maxT: 0.35 });
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#db2777', text: ' СТЁРТО!', t: 0.75, maxT: 0.75 });
  } else if (kid === 'pen_rocket') {
    r.boostTimer = Math.max(r.boostTimer, 1.9);
    for (let k = 0; k < 3; k++) {
      const dist = 26 + k * 24;
      eng.traps.push({
        id: eng.nextId++, ownerId: r.id, kind: 'ink_spill',
        x: r.x - Math.cos(r.angle) * dist, y: r.y - Math.sin(r.angle) * dist,
        radius: 17, t: 0, armTime: 0.35, maxT: 10
      });
    }
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#7c3aed', text: ' ШЛЕЙФ!', t: 0.75, maxT: 0.75 });
  } else if (kid === 'magnet_kart') {
    for (const e of eng.racers) {
      if (e.id !== r.id && Math.hypot(e.x - r.x, e.y - r.y) < 170) hitRacer(eng, e, 0.8, ' ЭМИ!', r.id);
    }
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: r.x, y: r.y, radius: 170, color: '#ef4444', t: 0.4, maxT: 0.4 });
  } else if (kid === 'sharpener_4x4') {
    r.shieldTimer = Math.max(r.shieldTimer, 3.0);
    r.ramTimer = Math.max(r.ramTimer, 3.0);
    r.boostTimer = Math.max(r.boostTimer, 0.9);
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#059669', text: ' БРОНЯ!', t: 0.75, maxT: 0.75 });
  } else if (kid === 'tesla_scooter') {
    const tgt = findAheadRacer(eng, r, 400);
    if (tgt) {
      eng.effects.push({ id: eng.nextId++, kind: 'chain', x: r.x, y: r.y, x2: tgt.x, y2: tgt.y, color: '#38bdf8', t: 0.35, maxT: 0.35 });
      hitRacer(eng, tgt, 0.75, '[!] ШОК!', r.id);
    } else {
      r.nitro = clamp(r.nitro + 30, 0, 100);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#0284c7', text: '[!] ЗАРЯД!', t: 0.7, maxT: 0.7 });
    }
  } else if (kid === 'tesla_roadster') {
    r.boostTimer = Math.max(r.boostTimer, 1.9);
    r.airTimer = Math.max(r.airTimer, 0.38);
    r.nitro = clamp(r.nitro + 36, 0, 100);
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 26, color: '#0ea5e9', text: ' SPACEX!', t: 0.75, maxT: 0.75 });
  } else if (kid === 'changan_uni') {
    r.shieldTimer = Math.max(r.shieldTimer, 2.8);
    r.nitro = clamp(r.nitro + 30, 0, 100);
    let picked = 0;
    for (const c of eng.track.coins) {
      if (c.respawn <= 0 && Math.hypot(c.x - r.x, c.y - r.y) < 250) { c.respawn = 10; r.coins = Math.min(10, (r.coins || 0) + 1); picked++; }
    }
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: r.x, y: r.y, radius: 130, color: '#06b6d4', t: 0.35, maxT: 0.35 });
    if (picked > 0) eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#0891b2', text: ` +${picked}`, t: 0.7, maxT: 0.7 });
  } else if (kid === 'skoda_octavia') {
    if (!r.item) {
      r.item = rollItemForRank(r.place, eng.racers.length);
      eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#16a34a', text: ' ПРЕДМЕТ!', t: 0.7, maxT: 0.7 });
    } else {
      const savedItem = r.item;
      r.item = 'shell'; triggerRaceItem(eng, r);
      r.item = savedItem;
      r.boostTimer = Math.max(r.boostTimer, 0.9);
    }
  } else if (kid === 'oka_mini' || kid === 'drift_silvia') {
    r.boostTimer = Math.max(r.boostTimer, kid === 'drift_silvia' ? 1.6 : 1.3);
    if (kid === 'oka_mini') r.shieldTimer = Math.max(r.shieldTimer, 2.2);
    r.nitro = clamp(r.nitro + (kid === 'drift_silvia' ? 34 : 24), 0, 100);
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#f59e0b', text: kid === 'oka_mini' ? ' ЮРКИЙ!' : ' УГОЛ!', t: 0.7, maxT: 0.7 });
  } else if (kid === 'rally_hatch' || kid === 'mega_dump') {
    const cnt = kid === 'mega_dump' ? 3 : 1;
    r.offroadImmuneTimer = Math.max(r.offroadImmuneTimer, kid === 'rally_hatch' ? 4.0 : 2.5);
    r.boostTimer = Math.max(r.boostTimer, 1.4);
    for (let s = 0; s < cnt; s++) {
      const side = (s - (cnt - 1) * 0.5) * 0.45;
      eng.traps.push({ id: eng.nextId++, ownerId: r.id, kind: 'ink_spill', x: r.x - Math.cos(r.angle + side) * 28, y: r.y - Math.sin(r.angle + side) * 28, radius: 17, t: 0, armTime: 0.35, maxT: 11 });
    }
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#d97706', text: kid === 'mega_dump' ? ' ЩЕБЕНЬ!' : ' ГРАВИЙ!', t: 0.7, maxT: 0.7 });
  } else if (kid === 'muscle_v8' || kid === 'city_bus') {
    if (kid === 'muscle_v8') r.boostTimer = Math.max(r.boostTimer, 1.6);
    else r.shieldTimer = Math.max(r.shieldTimer, 2.8);
    for (const e of eng.racers) {
      if (e.id === r.id || Math.hypot(e.x - r.x, e.y - r.y) > (kid === 'city_bus' ? 250 : 145)) continue;
      if (kid === 'city_bus') e.slowTimer = Math.max(e.slowTimer, 2.2);
      else hitRacer(eng, e, 0.55, '[x2] БЕРНАУТ!', r.id);
    }
    eng.effects.push({ id: eng.nextId++, kind: 'ring', x: r.x, y: r.y, radius: kid === 'city_bus' ? 220 : 145, color: kid === 'city_bus' ? '#ef4444' : '#f97316', t: 0.4, maxT: 0.4 });
  } else if (kid === 'cyber_pickup' || kid === 'kamaz_rally') {
    r.ramTimer = Math.max(r.ramTimer, kid === 'kamaz_rally' ? 3.8 : 3.2);
    r.shieldTimer = Math.max(r.shieldTimer, kid === 'kamaz_rally' ? 3.8 : 3.0);
    r.offroadImmuneTimer = Math.max(r.offroadImmuneTimer, 3.8);
    r.boostTimer = Math.max(r.boostTimer, kid === 'kamaz_rally' ? 1.8 : 1.0);
    eng.effects.push({ id: eng.nextId++, kind: 'text', x: r.x, y: r.y - 24, color: '#0284c7', text: kid === 'kamaz_rally' ? ' ПАРОВОЗ!' : '[Щит] ТАРАН!', t: 0.75, maxT: 0.75 });
  }
  eng.events.push({ kind: 'special', playerId: r.id, x: r.x, y: r.y });
  return true;
}

function stepRaceEntities(eng, dt) {
  const { samples, roadHalfWidth } = eng.track;
  for (let i = eng.traps.length - 1; i >= 0; i--) {
    const t = eng.traps[i];
    t.t += dt;
    if (t.t >= t.maxT) { eng.traps.splice(i, 1); continue; }
    if (t.t < t.armTime) continue;
    for (const r of eng.racers) {
      if (r.finished || r.airTimer > 0) continue;
      if (r.id === t.ownerId && t.t < 1.2) continue;
      if (Math.hypot(r.x - t.x, r.y - t.y) <= t.radius + 14) {
        hitRacer(eng, r, t.kind === 'ink_spill' ? 0.55 : 0.9, t.kind === 'ink_spill' ? ' ЛУЖА!' : ' ПОСКОЛЬЗНУЛСЯ!', t.ownerId);
        eng.traps.splice(i, 1);
        break;
      }
    }
  }

  for (let i = eng.projectiles.length - 1; i >= 0; i--) {
    const p = eng.projectiles[i];
    p.t += dt;
    if (p.t >= p.maxT) { eng.projectiles.splice(i, 1); continue; }

    if (p.kind === 'rocket') {
      const tgt = eng.racers.find(x => x.id === p.targetId && !x.finished);
      if (tgt) {
        const want = Math.atan2(tgt.y - p.y, tgt.x - p.x);
        let diff = Math.atan2(Math.sin(want - Math.atan2(p.vy, p.vx)), Math.cos(want - Math.atan2(p.vy, p.vx)));
        const curA = Math.atan2(p.vy, p.vx) + clamp(diff, -5.2 * dt, 5.2 * dt);
        p.vx = Math.cos(curA) * p.speed; p.vy = Math.sin(curA) * p.speed;
      }
    }

    p.x += p.vx * dt; p.y += p.vy * dt;
    const info = nearestTrackInfo(samples, p.x, p.y);
    if (info.dist > roadHalfWidth + 32) {
      if (p.bounces > 0) {
        p.bounces--;
        const nx = (info.sample.x - p.x) / Math.max(1, info.dist - 0);
        const ny = (info.sample.y - p.y) / Math.max(1, info.dist - 0);
        const dot = p.vx * nx + p.vy * ny;
        if (dot < 0) { p.vx -= 2 * dot * nx; p.vy -= 2 * dot * ny; }
        p.x = info.sample.x - nx * (roadHalfWidth + 28);
        p.y = info.sample.y - ny * (roadHalfWidth + 28);
      } else {
        eng.effects.push({ id: eng.nextId++, kind: 'spark', x: p.x, y: p.y, color: p.color, t: 0.25, maxT: 0.25 });
        eng.projectiles.splice(i, 1);
        continue;
      }
    }

    let hitOne = false;
    for (const r of eng.racers) {
      if (r.finished || (r.id === p.ownerId && p.t < 0.3)) continue;
      if (Math.hypot(r.x - p.x, r.y - p.y) <= p.radius + 15) {
        hitRacer(eng, r, 0.95, p.kind === 'rocket' ? ' РАКЕТА!' : ' ШАР!', p.ownerId);
        hitOne = true;
        break;
      }
    }
    if (hitOne) eng.projectiles.splice(i, 1);
  }
}

module.exports = { RACE_ITEMS, rollItemForRank, hitRacer, triggerRaceItem, triggerKartSkill, stepRaceEntities };
