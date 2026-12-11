'use strict';

const Shared = require('../shared/constants');
const { KOTH_CONST, KOTH_WEAPONS, getKothFloorZ } = Shared;

const PICKUP_WEAPON_IDS = ['blaster', 'harpoon', 'bomb_gl'];

function spawnWeaponDrop(eng) {
  const kind = PICKUP_WEAPON_IDS[Math.floor(Math.random() * PICKUP_WEAPON_IDS.length)];
  const a = Math.random() * Math.PI * 2;
  const maxR = eng.outerGone ? KOTH_CONST.MID_R - 40 : KOTH_CONST.OUTER_R - 55;
  const rad = 55 + Math.random() * (maxR - 55);
  const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
  const z = getKothFloorZ(x, y, eng.outerGone) + 18;
  eng.weaponDrops.push({ id: eng.dropSeq++, kind, x, y, z });
}

function tryFireKothWeapon(eng, p) {
  const wid = p.weaponId || 'bat';
  const spec = KOTH_WEAPONS[wid] || KOTH_WEAPONS.bat;
  p.fireCd = spec.cd;
  p.swingT = 0.25;
  eng.events.push({ type: 'koth_fire', id: p.id, weaponId: wid, x: p.x, y: p.y });

  if (wid === 'bat') {
    eng.waves.push({ x: p.x + Math.cos(p.yaw) * 24, y: p.y + Math.sin(p.yaw) * 24, z: p.z + 16, r: 52, ttl: 0.24, color: spec.color });
    for (const o of eng.players) {
      if (!o.alive || o.id === p.id) continue;
      const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy);
      if (d <= spec.range + KOTH_CONST.PLAYER_R && Math.abs(o.z - p.z) < 42) {
        const dot = (dx * Math.cos(p.yaw) + dy * Math.sin(p.yaw)) / Math.max(1, d);
        if (dot > -0.25) {
          const ang = Math.atan2(dy, dx);
          eng.applyKnock(o, Math.cos(ang) * spec.knock, Math.sin(ang) * spec.knock, spec.vz, p);
          eng.events.push({ type: 'koth_hit', id: p.id });
          eng.popups.push({ x: o.x, y: o.y, z: o.z + 36, text: 'ХРЯСЬ!', color: spec.color, ttl: 0.75 });
        }
      }
    }
    return;
  }

  p.ammo = Math.max(0, (p.ammo || 1) - 1);
  const vz = wid === 'bomb_gl' ? 190 : 0;
  eng.shots.push({
    id: eng.shotSeq++, ownerId: p.id, kind: wid, color: spec.color,
    x: p.x + Math.cos(p.yaw) * 20, y: p.y + Math.sin(p.yaw) * 20, z: p.z + 20,
    vx: Math.cos(p.yaw) * spec.spd, vy: Math.sin(p.yaw) * spec.spd, vz,
    ttl: wid === 'bomb_gl' ? 1.45 : 1.1
  });
  if (p.ammo <= 0) p.weaponId = 'bat';
}

function stepKothShotsAndDrops(eng, dt) {
  eng.nextDropAt -= dt;
  if (eng.nextDropAt <= 0 && eng.weaponDrops.length < KOTH_CONST.WEAPONS_MAX) {
    eng.nextDropAt = 6.2;
    spawnWeaponDrop(eng);
  }

  for (const p of eng.players) {
    if (!p.alive) continue;
    for (let i = eng.weaponDrops.length - 1; i >= 0; i--) {
      const wd = eng.weaponDrops[i];
      if (Math.hypot(wd.x - p.x, wd.y - p.y) < 30 && Math.abs(wd.z - (p.z + 16)) < 38) {
        const spec = KOTH_WEAPONS[wd.kind];
        p.weaponId = wd.kind;
        p.ammo = spec ? spec.ammo : 3;
        eng.events.push({ type: 'pickup', playerId: p.id });
        eng.popups.push({ x: p.x, y: p.y, z: p.z + 38, text: spec ? spec.name : wd.kind, color: (spec && spec.color) || '#f97316', ttl: 1.25 });
        eng.weaponDrops.splice(i, 1);
      }
    }
  }

  for (let i = eng.shots.length - 1; i >= 0; i--) {
    const s = eng.shots[i];
    const spec = KOTH_WEAPONS[s.kind] || KOTH_WEAPONS.blaster;
    s.ttl -= dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.kind === 'bomb_gl') s.vz -= 520 * dt;
    s.z += s.vz * dt;
    const flr = getKothFloorZ(s.x, s.y, eng.outerGone);
    const owner = eng.playersById.get(s.ownerId);

    let hitPlayer = null;
    for (const o of eng.players) {
      if (!o.alive || o.id === s.ownerId) continue;
      if (Math.hypot(o.x - s.x, o.y - s.y) <= KOTH_CONST.PLAYER_R + 12 && Math.abs(o.z + 18 - s.z) < 34) {
        hitPlayer = o; break;
      }
    }
    const explodeGround = s.kind === 'bomb_gl' && flr > -100 && s.z <= flr + 4;
    if (hitPlayer || explodeGround || s.ttl <= 0) {
      if (s.kind === 'bomb_gl') {
        eng.waves.push({ x: s.x, y: s.y, z: Math.max(flr + 4, s.z), r: spec.rad, ttl: 0.36, color: spec.color });
        eng.events.push({ type: 'koth_wave', id: s.ownerId });
        for (const o of eng.players) {
          if (!o.alive || o.id === s.ownerId) continue;
          const d = Math.hypot(o.x - s.x, o.y - s.y);
          if (d <= spec.rad && Math.abs(o.z - s.z) < 62) {
            const ang = Math.atan2(o.y - s.y, o.x - s.x);
            eng.applyKnock(o, Math.cos(ang) * spec.knock, Math.sin(ang) * spec.knock, spec.vz, owner);
            eng.events.push({ type: 'koth_hit', id: s.ownerId });
          }
        }
      } else if (hitPlayer) {
        const ang = Math.atan2(s.vy, s.vx);
        const pullSign = spec.knock < 0 ? -1 : 1;
        const mag = Math.abs(spec.knock);
        eng.applyKnock(hitPlayer, Math.cos(ang) * mag * pullSign, Math.sin(ang) * mag * pullSign, spec.vz, owner);
        eng.events.push({ type: 'koth_hit', id: s.ownerId });
        eng.waves.push({ x: hitPlayer.x, y: hitPlayer.y, z: hitPlayer.z + 16, r: 42, ttl: 0.25, color: spec.color });
        eng.popups.push({ x: hitPlayer.x, y: hitPlayer.y, z: hitPlayer.z + 36, text: s.kind === 'harpoon' ? 'КРЮК!' : 'БАХ!', color: spec.color, ttl: 0.85 });
      }
      eng.shots.splice(i, 1);
    }
  }
}

module.exports = { spawnWeaponDrop, tryFireKothWeapon, stepKothShotsAndDrops };
