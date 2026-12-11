'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, FPS_SKINS_BY_ID, tileAt, tileHeight, isTileBlocking, castGridRay } = Shared;

function pickBestHeldSlot(p) {
  if (p.slots.primary !== null) return p.slots.primary;
  if (p.slots.secondary !== null) return p.slots.secondary;
  return 0;
}

function spawnGroundItem(engine, opts) {
  if (engine.groundItems.length >= 24) engine.groundItems.shift();
  const it = {
    id: ++engine.nextDropId,
    kindCode: opts.kindCode || 0,
    itemIdx: opts.itemIdx || 0,
    ammo: opts.ammo || 0,
    skinIdx: opts.skinIdx || 0,
    x: opts.x, y: opts.y, z: opts.z || 4,
    vx: opts.vx || 0, vy: opts.vy || 0, vz: opts.vz || 0,
    ownerId: opts.ownerId || null,
    lockUntil: opts.lockUntil || 0
  };
  engine.groundItems.push(it);
  engine.groundVer++;
  return it;
}

function throwWeapon(engine, p, manual, explicitWIdx) {
  if (!p.alive || engine.isGg) return false;
  const wIdx = explicitWIdx !== undefined ? explicitWIdx : p.wIdx;
  const spec = FPS_WEAPONS[wIdx];
  if (!spec || (spec.slot !== 'primary' && spec.slot !== 'secondary')) return false;
  if (p.slots[spec.slot] !== wIdx) return false;

  const oz = (p.z || 0) + 28;
  const cx = Math.cos(p.yaw), cy = Math.sin(p.yaw);
  const wall = castGridRay(engine.map, p.x, p.y, oz, cx, cy, 0, 18);
  const dist = manual ? Math.max(0, Math.min(14, wall.dist - 4)) : 4;
  const spd = manual ? 230 : 75;

  const skObj = FPS_SKINS_BY_ID && FPS_SKINS_BY_ID[p.fpsSkinId || 'classic'];
  spawnGroundItem(engine, {
    kindCode: 0, itemIdx: wIdx, ammo: p.mags[wIdx] || 0, skinIdx: skObj ? skObj.idx : 0,
    x: p.x + cx * dist, y: p.y + cy * dist, z: oz,
    vx: cx * spd, vy: cy * spd, vz: manual ? 85 : 65,
    ownerId: p.id, lockUntil: engine.elapsedMs + (manual ? 550 : 250)
  });

  p.slots[spec.slot] = null;
  if (p.wIdx === wIdx) {
    p.wIdx = pickBestHeldSlot(p); p.lastClientWIdx = p.wIdx; p.sprayStep = 0; p.lastShotMs = 0;
    p.drawCd = 0.25; p.reloadLeft = 0; p.scoped = false;
  }
  return true;
}

function dropOnDeath(engine, p) {
  p.flashLeft = 0; p.reloadLeft = 0; p.interactProg = 0; p.isPlanting = false; p.isDefusing = false; p.scoped = false; p.spawnShield = 0;
  if (engine.isGg) return;
  if (p.slots.primary !== null) throwWeapon(engine, { ...p, alive: true }, false, p.slots.primary);
  else if (engine.isLoot && p.slots.secondary !== null) throwWeapon(engine, { ...p, alive: true }, false, p.slots.secondary);
}

function tryPickupItem(engine, p, item, manualSwap) {
  if (engine.isInfect && p.team === 'T') return false;
  if (item.kindCode === 0) {
    const spec = FPS_WEAPONS[item.itemIdx];
    if (!spec) return false;
    const curInSlot = p.slots[spec.slot];
    if (curInSlot === spec.idx) return false;
    if (curInSlot !== null && !manualSwap) return false;
    if (curInSlot !== null && manualSwap) throwWeapon(engine, p, true, curInSlot);
    p.slots[spec.slot] = spec.idx;
    p.mags[spec.idx] = Number.isInteger(item.ammo) ? Math.max(0, Math.min(spec.mag, item.ammo)) : spec.mag;
    if (engine.isDm) { if (spec.slot === 'primary') p.dmPrimary = spec.idx; else p.dmSecondary = spec.idx; }
    if (p.wIdx === 0 || manualSwap || (spec.slot === 'primary' && p.wIdx <= 2)) {
      p.wIdx = spec.idx; p.lastClientWIdx = p.wIdx; p.sprayStep = 0; p.lastShotMs = 0; p.drawCd = 0.28; p.reloadLeft = 0; p.scoped = false;
    }
    return true;
  }
  if (item.kindCode === 1) {
    if (p.armor >= 100) return false;
    p.armor = Math.min(100, p.armor + item.ammo);
    return true;
  }
  if (item.kindCode === 2) {
    if (p.hp >= 100) return false;
    p.hp = Math.min(100, p.hp + item.ammo);
    return true;
  }
  if (item.kindCode === 3) {
    if (!p.nades || p.nades[item.itemIdx] >= 2) return false;
    p.nades[item.itemIdx]++;
    return true;
  }
  return false;
}

function spawnLootSet(engine, fullReset) {
  const pool = engine.map.lootSpawns && engine.map.lootSpawns.length ? engine.map.lootSpawns : engine.map.dmSpawns;
  if (!pool.length) return;
  const target = fullReset ? 14 : 6;
  const gunIds = [5, 6, 4, 3, 7, 2, 1];
  for (let i = 0; i < target; i++) {
    if (engine.groundItems.length >= 20) break;
    const sp = pool[(Math.floor(Math.random() * pool.length) + i * 3) % pool.length];
    if (engine.groundItems.some(g => Math.hypot(g.x - sp.x, g.y - sp.y) < 30)) continue;
    const roll = Math.random();
    if (roll < 0.62) {
      const wIdx = gunIds[Math.floor(Math.random() * gunIds.length)];
      spawnGroundItem(engine, { kindCode: 0, itemIdx: wIdx, ammo: FPS_WEAPONS[wIdx].mag, skinIdx: Math.floor(Math.random() * 8), x: sp.x, y: sp.y, z: 6 });
    } else if (roll < 0.77) {
      spawnGroundItem(engine, { kindCode: 1, itemIdx: 0, ammo: 50, x: sp.x, y: sp.y, z: 6 });
    } else if (roll < 0.9) {
      spawnGroundItem(engine, { kindCode: 2, itemIdx: 0, ammo: 40, x: sp.x, y: sp.y, z: 6 });
    } else {
      spawnGroundItem(engine, { kindCode: 3, itemIdx: Math.floor(Math.random() * 3), ammo: 1, x: sp.x, y: sp.y, z: 6 });
    }
  }
}

function itemFloorZ(map, x, y, z) {
  const T = map.tile;
  const ft = tileAt(map, Math.floor(x / T), Math.floor(y / T));
  const th = tileHeight(ft);
  const minZ = ft === 'H' ? (FPS_CONST.RAMP_H || 14) - 2 : Math.max(0, th - 6);
  return (th > 0 && th < FPS_CONST.WALL_H && z >= minZ) ? th + 4 : 4;
}

function stepGroundItems(engine, dt) {
  const T = engine.map.tile;
  let dirty = false;
  for (let i = 0; i < engine.groundItems.length; i++) {
    const g = engine.groundItems[i];
    const fl0 = itemFloorZ(engine.map, g.x, g.y, g.z);
    if (Math.abs(g.vx) > 2 || Math.abs(g.vy) > 2 || Math.abs(g.vz) > 2 || Math.abs(g.z - fl0) > 0.5) {
      dirty = true;
      const nx = g.x + g.vx * dt;
      if (isTileBlocking(tileAt(engine.map, Math.floor(nx / T), Math.floor(g.y / T)), g.z)) g.vx = -g.vx * 0.45;
      else g.x = nx;
      const ny = g.y + g.vy * dt;
      if (isTileBlocking(tileAt(engine.map, Math.floor(g.x / T), Math.floor(ny / T)), g.z)) g.vy = -g.vy * 0.45;
      else g.y = ny;
      const fl = itemFloorZ(engine.map, g.x, g.y, g.z);
      g.vz -= 540 * dt; g.z += g.vz * dt;
      if (g.z <= fl) { g.z = fl; g.vz = 0; g.vx *= 0.65; g.vy *= 0.65; }
    }
  }

  for (const p of engine.players) {
    if (!p.alive || engine.isGg || (engine.isInfect && p.team === 'T')) continue;
    for (let i = engine.groundItems.length - 1; i >= 0; i--) {
      const it = engine.groundItems[i];
      if (it.ownerId === p.id && engine.elapsedMs < (it.lockUntil || 0)) continue;
      if (Math.hypot(p.x - it.x, p.y - it.y) <= FPS_CONST.DROP_PICKUP_R && Math.abs((p.z || 0) - Math.max(0, (it.z || 0) - 4)) <= 24) {
        if (tryPickupItem(engine, p, it, false)) {
          engine.groundItems.splice(i, 1);
          dirty = true;
        }
      }
    }
  }

  if (engine.isLoot) {
    engine.lootRestockLeft = (engine.lootRestockLeft || FPS_CONST.LOOT_RESTOCK_SEC) - dt;
    if (engine.lootRestockLeft <= 0) {
      engine.lootRestockLeft = FPS_CONST.LOOT_RESTOCK_SEC;
      spawnLootSet(engine, false);
      engine.tickEvents.push([8, -1]);
      dirty = true;
    }
  }
  if (dirty) engine.groundVer++;
}

module.exports = { pickBestHeldSlot, spawnGroundItem, throwWeapon, dropOnDeath, tryPickupItem, spawnLootSet, stepGroundItems };
