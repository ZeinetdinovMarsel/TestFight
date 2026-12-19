'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_GRENADES, tileAt, tileHeight, isTileBlocking, castGridRay } = Shared;
const { dropOnDeath } = require('./fpsDrops');

function throwGrenade(engine, p, typeIdx) {
  if (!p.alive || !p.nades || p.nades[typeIdx] <= 0) return false;
  const spec = FPS_GRENADES[typeIdx];
  if (!spec) return false;
  p.nades[typeIdx]--;
  const oz = (p.z || 0) + (p.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H) - 4;
  const cx = Math.cos(p.yaw), cy = Math.sin(p.yaw), cp = Math.cos(p.pitch || 0);
  const wallCheck = castGridRay(engine.map, p.x, p.y, oz, cx, cy, 0, 16);
  const spawnDist = Math.max(0, Math.min(12, wallCheck.dist - 3));
  const spd = FPS_CONST.NADE_THROW_SPEED;

  engine.grenades.push({
    id: ++engine.nextNadeId,
    typeIdx,
    ownerId: p.id,
    ownerIdx: p.idx,
    team: p.team,
    x: p.x + cx * spawnDist,
    y: p.y + cy * spawnDist,
    z: oz,
    vx: cx * cp * spd,
    vy: cy * cp * spd,
    vz: Math.sin(p.pitch || 0) * spd + 105,
    fuseLeft: spec.fuse
  });
  engine.tickEvents.push([7, p.idx, typeIdx]);
  return true;
}

function isLineBlockedBySmoke(smokes, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-4) return false;
  for (let i = 0; i < smokes.length; i++) {
    const s = smokes[i];
    const u = Math.max(0, Math.min(1, ((s.x - ax) * dx + (s.y - ay) * dy) / len2));
    const px = ax + dx * u - s.x, py = ay + dy * u - s.y;
    if (px * px + py * py <= (s.r * 0.85) * (s.r * 0.85)) return true;
  }
  return false;
}

function detonateGrenade(engine, g) {
  const spec = FPS_GRENADES[g.typeIdx];
  const owner = engine.playersById.get(g.ownerId);
  const gx = Math.round(g.x * 10), gy = Math.round(g.y * 10), gz = Math.round(g.z * 10);

  if (g.typeIdx === 0) {
    engine.tickEvents.push([4, g.ownerIdx, gx, gy, gz]);
    let maxDmgHit = 0;
    for (const tgt of engine.players) {
      if (!tgt.alive || (tgt.spawnShield || 0) > 0) continue;
      if (!engine.isDm && tgt.team === g.team && tgt.id !== g.ownerId) continue;
      const tz = (tgt.z || 0) + 24;
      const d = Math.hypot(tgt.x - g.x, tgt.y - g.y, tz - g.z);
      if (d > spec.radius) continue;
      const dx = tgt.x - g.x, dy = tgt.y - g.y, dz = tz - g.z, dl = Math.max(1, d);
      const wall = castGridRay(engine.map, g.x, g.y, g.z + 6, dx / dl, dy / dl, dz / dl, d);
      if (wall.dist < d - 16) continue;
      let raw = spec.maxDmg * Math.max(0.15, 1 - d / (spec.radius * 1.1));
      if (tgt.id === g.ownerId) raw *= 0.5;
      const abs = tgt.armor > 0 ? Math.min(tgt.armor, raw * 0.3) : 0;
      tgt.armor = Math.max(0, tgt.armor - abs);
      const dealt = Math.round(raw - abs);
      tgt.hp = Math.max(0, tgt.hp - dealt);
      tgt.hurtSeq = (tgt.hurtSeq || 0) + 1;
      tgt.lastHitYaw = Math.atan2(g.y - tgt.y, g.x - tgt.x);
      if (owner && tgt.id !== owner.id) {
        maxDmgHit = Math.max(maxDmgHit, dealt);
        owner.dmgDealt += dealt; owner.roundDmg = (owner.roundDmg || 0) + dealt;
        owner.score += Math.round(dealt * 0.25); owner.dealtSeq = (owner.dealtSeq || 0) + 1;
        owner.lastDealtHs = false; owner.lastDealtDmg = maxDmgHit;
      }
      if (tgt.hp <= 0 && tgt.alive) {
        tgt.alive = false; tgt.deaths++;
        tgt.respawnLeft = engine.isFfa ? FPS_CONST.DM_RESPAWN_SEC : 0;
        dropOnDeath(engine, tgt);
        if (tgt.hasC4) { tgt.hasC4 = false; engine.c4.state = 'dropped'; engine.c4.carrierIdx = -1; engine.c4.x = tgt.x; engine.c4.y = tgt.y; }
        if (owner && tgt.id !== owner.id) { owner.kills++; owner.score += 110; owner.money = Math.min(FPS_CONST.MAX_MONEY, (owner.money || 0) + 300); engine.onPlayerKill(owner, tgt, 8); }
        else if (engine.isInfect) engine.onPlayerKill(null, tgt, 8);
        engine.tickKills.push([owner ? owner.idx : g.ownerIdx, tgt.idx, 8, 0]);
      }
    }
  } else if (g.typeIdx === 1) {
    engine.smokes.push({ x: g.x, y: g.y, r: spec.radius, life: spec.life });
    engine.tickEvents.push([5, g.ownerIdx, gx, gy, gz]);
  } else if (g.typeIdx === 2) {
    engine.tickEvents.push([6, g.ownerIdx, gx, gy, gz]);
    for (const tgt of engine.players) {
      if (!tgt.alive) continue;
      if (!engine.isDm && tgt.team === g.team && tgt.id !== g.ownerId) continue;
      const tz = (tgt.z || 0) + (tgt.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
      const dx = g.x - tgt.x, dy = g.y - tgt.y, dz = (g.z + 8) - tz;
      const d = Math.hypot(dx, dy, dz);
      if (d > spec.radius) continue;
      const wall = castGridRay(engine.map, tgt.x, tgt.y, tz, dx / Math.max(1, d), dy / Math.max(1, d), dz / Math.max(1, d), d);
      if (wall.dist < d - 16) continue;
      const dot = (Math.cos(tgt.yaw) * dx + Math.sin(tgt.yaw) * dy) / Math.max(1, Math.hypot(dx, dy));
      let dur = dot > 0.25 ? spec.dur : (dot > -0.2 ? spec.dur * 0.55 : spec.dur * 0.25);
      if (tgt.id === g.ownerId) dur *= 0.5;
      tgt.flashLeft = Math.max(tgt.flashLeft || 0, dur);
    }
  }
}

function stepGrenades(engine, dt) {
  const T = engine.map.tile;
  for (let i = engine.grenades.length - 1; i >= 0; i--) {
    const g = engine.grenades[i];
    g.fuseLeft -= dt;
    const nx = g.x + g.vx * dt;
    if (isTileBlocking(tileAt(engine.map, Math.floor(nx / T), Math.floor(g.y / T)), g.z)) g.vx = -g.vx * 0.55;
    else g.x = nx;

    const ny = g.y + g.vy * dt;
    if (isTileBlocking(tileAt(engine.map, Math.floor(g.x / T), Math.floor(ny / T)), g.z)) g.vy = -g.vy * 0.55;
    else g.y = ny;

    const floorTile = tileAt(engine.map, Math.floor(g.x / T), Math.floor(g.y / T));
    const th = tileHeight(floorTile);
    const minZ = floorTile === 'H' ? (FPS_CONST.RAMP_H || 14) - 2 : Math.max(0, th - 6);
    const floorZ = (th > 0 && th < FPS_CONST.WALL_H && g.z >= minZ) ? th + 3 : 4;
    g.vz -= FPS_CONST.NADE_GRAVITY * dt;
    g.z += g.vz * dt;
    if (g.z <= floorZ) {
      g.z = floorZ;
      g.vz = Math.abs(g.vz) > 45 ? -g.vz * 0.42 : 0;
      g.vx *= 0.72; g.vy *= 0.72;
    }
    if (g.fuseLeft <= 0) {
      detonateGrenade(engine, g);
      engine.grenades.splice(i, 1);
    }
  }
  for (let i = engine.smokes.length - 1; i >= 0; i--) {
    engine.smokes[i].life -= dt;
    if (engine.smokes[i].life <= 0) engine.smokes.splice(i, 1);
  }
}

module.exports = { throwGrenade, stepGrenades, isLineBlockedBySmoke };
