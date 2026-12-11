'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, castGridRay, intersectRayHitbox, getSprayOffset } = Shared;
const { throwGrenade } = require('./fpsNades');
const { pickBestHeldSlot, dropOnDeath, throwWeapon, tryPickupItem } = require('./fpsDrops');

function canEquipWeapon(p, wIdx) {
  if (wIdx === 0) return true;
  if (wIdx >= 1 && wIdx < FPS_WEAPONS.length) return p.slots.primary === wIdx || p.slots.secondary === wIdx;
  if (wIdx >= 8 && wIdx <= 10) return Boolean(p.nades && p.nades[wIdx - 8] > 0);
  return false;
}

function stepBombInteract(engine, p, interactHeld, dt) {
  p.isPlanting = false;
  p.isDefusing = false;
  if (interactHeld && p.onGround) {
    if (p.team === 'T' && p.hasC4 && engine.c4.state === 'carried' && engine.getPlayerSite(p)) {
      p.isPlanting = true;
      p.interactProg = Math.min(1, p.interactProg + dt / FPS_CONST.PLANT_SEC);
      if (p.interactProg >= 1) {
        engine.c4 = { state: 'planted', carrierIdx: -1, x: p.x, y: p.y, bombLeft: FPS_CONST.C4_TIMER_SEC, site: engine.getPlayerSite(p) };
        p.hasC4 = false; p.plants++; p.roundPlanted = true; p.score += 120; p.interactProg = 0;
        p.money = Math.min(FPS_CONST.MAX_MONEY, (p.money || 0) + 300);
        engine.tickEvents.push([1, p.idx]);
      }
      return true;
    }
    if (p.team === 'CT' && engine.c4.state === 'planted' && Math.hypot(p.x - engine.c4.x, p.y - engine.c4.y) <= FPS_CONST.C4_DEFUSE_RADIUS) {
      p.isDefusing = true;
      p.interactProg = Math.min(1, p.interactProg + dt / FPS_CONST.DEFUSE_SEC);
      if (p.interactProg >= 1) {
        engine.c4.state = 'defused';
        p.defuses++; p.roundDefused = true; p.score += 150; p.interactProg = 0;
        p.money = Math.min(FPS_CONST.MAX_MONEY, (p.money || 0) + 300);
        engine.tickEvents.push([2, p.idx]);
        engine.endRound('CT');
      }
      return true;
    }
  }
  p.interactProg = 0;
  return false;
}

function isBombInteractEligible(engine, p) {
  if (engine.modeId !== 'fps' || !p.onGround) return false;
  if (p.team === 'T' && p.hasC4 && engine.c4.state === 'carried' && engine.getPlayerSite(p)) return true;
  return Boolean(p.team === 'CT' && engine.c4.state === 'planted' && Math.hypot(p.x - engine.c4.x, p.y - engine.c4.y) <= FPS_CONST.C4_DEFUSE_RADIUS);
}

function tryManualSwap(engine, p) {
  if (engine.isGg || p.isPlanting || p.isDefusing || isBombInteractEligible(engine, p)) return false;
  const maxD = FPS_CONST.DROP_PICKUP_R + 8;
  const cands = [];
  for (let i = 0; i < engine.groundItems.length; i++) {
    const it = engine.groundItems[i];
    if (it.ownerId === p.id && engine.elapsedMs < (it.lockUntil || 0)) continue;
    const d = Math.hypot(p.x - it.x, p.y - it.y);
    if (d < maxD) cands.push({ it, d });
  }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (tryPickupItem(engine, p, c.it, true)) {
      const idx = engine.groundItems.indexOf(c.it);
      if (idx !== -1) engine.groundItems.splice(idx, 1);
      engine.groundVer++;
      return true;
    }
  }
  return false;
}

function applyWeaponAction(engine, p, cmd) {
  if (cmd.wIdx !== undefined) {
    const clientSwitched = cmd.wIdx !== p.lastClientWIdx;
    p.lastClientWIdx = cmd.wIdx;
    if (clientSwitched && cmd.wIdx !== p.wIdx && canEquipWeapon(p, cmd.wIdx)) {
      if (p.wIdx < 8) p.prevGunIdx = p.wIdx;
      p.wIdx = cmd.wIdx;
      p.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC;
      p.reloadLeft = 0; p.scoped = false; p.sprayStep = 0; p.lastShotMs = 0;
    }
  }
  if (cmd.drop) throwWeapon(engine, p, true);
  if (cmd.prepOnly) return;
  if (cmd.interactEdge) tryManualSwap(engine, p);
  if (cmd.nade >= 1 && cmd.nade <= 3 && !p.isPlanting && !p.isDefusing && (p.nadeCd || 0) <= 0) {
    if (throwGrenade(engine, p, cmd.nade - 1)) {
      p.nadeCd = 0.45; p.spawnShield = 0;
      if (p.wIdx >= 8 && (!p.nades || p.nades[p.wIdx - 8] <= 0)) {
        p.wIdx = canEquipWeapon(p, p.prevGunIdx) ? p.prevGunIdx : pickBestHeldSlot(p);
        p.drawCd = 0.25;
      }
      return;
    }
  }
  if (p.wIdx >= 8) {
    p.scoped = false;
    if (cmd.fire && !p.isPlanting && !p.isDefusing && (p.nadeCd || 0) <= 0 && p.drawCd <= 0) {
      if (throwGrenade(engine, p, p.wIdx - 8)) {
        p.nadeCd = 0.45; p.spawnShield = 0;
        p.wIdx = canEquipWeapon(p, p.prevGunIdx) ? p.prevGunIdx : pickBestHeldSlot(p);
        p.drawCd = 0.25;
      }
    }
    return;
  }
  const w = FPS_WEAPONS[p.wIdx] || FPS_WEAPONS[0];
  p.scoped = Boolean(cmd.scoped && (w.zoom || 1) > 1 && p.reloadLeft <= 0 && p.drawCd <= 0);
  if (cmd.reload && !w.melee && p.reloadLeft <= 0 && p.mags[p.wIdx] < w.mag) p.reloadLeft = w.reloadSec;
  if (cmd.fire && !p.isPlanting && !p.isDefusing && p.fireCd <= 0 && p.drawCd <= 0 && p.reloadLeft <= 0) {
    if (!w.melee && p.mags[p.wIdx] <= 0) { p.reloadLeft = w.reloadSec; return; }
    processFire(engine, p, cmd, w);
  }
}

function processFire(engine, shooter, cmd, w) {
  shooter.spawnShield = 0;
  if (!w.melee) {
    shooter.mags[shooter.wIdx]--;
    if (shooter.mags[shooter.wIdx] === 0) shooter.reloadLeft = w.reloadSec;
  }
  shooter.fireCd = w.fireInterval;

  if (engine.elapsedMs - (shooter.lastShotMs || 0) > Math.min(460, Math.max(240, w.fireInterval * 2200))) {
    const idleSec = (engine.elapsedMs - (shooter.lastShotMs || 0) - 180) * 0.001;
    shooter.sprayStep = Math.max(0, Math.floor((shooter.sprayStep || 0) - idleSec * 18));
  }
  shooter.lastShotMs = engine.elapsedMs;
  const sprayStep = shooter.sprayStep || 0;
  const [patPitch, patYaw] = w.melee ? [0, 0] : getSprayOffset(w.idx, sprayStep);
  shooter.sprayStep = Math.min(w.mag || 30, sprayStep + 1);

  const moving = Boolean(cmd.fwd || cmd.back || cmd.left || cmd.right);
  let sp = (((w.zoom || 1) > 1 && !shooter.scoped) ? (w.unscopedSpread || w.spread) : w.spread) * (1 + sprayStep * 0.085);
  if (moving) sp += w.moveSpread;
  if (!shooter.onGround) sp += 0.085;
  if (cmd.crouch) sp *= 0.65;

  const oz = (shooter.z || 0) + (shooter.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
  const targets = engine.lagComp.sampleRewoundTargets(shooter, engine.elapsedMs, engine.players);
  const shotWIdx = w.idx;
  let shotDmg = 0;

  for (let i = 0; i < (w.pellets || 1); i++) {
    if (engine.isGg && shooter.wIdx !== shotWIdx) break;
    const jy = w.melee ? 0 : (((Math.random() + Math.random()) - 1) * sp);
    const jp = w.melee ? 0 : (((Math.random() + Math.random()) - 1) * sp * 0.72);
    const ry = shooter.yaw + patYaw + jy, rp = Math.max(-1.05, Math.min(1.05, shooter.pitch + patPitch + jp)), cp = Math.cos(rp);
    const ux = Math.cos(ry) * cp, uy = Math.sin(ry) * cp, uz = Math.sin(rp);

    const wall = castGridRay(engine.map, shooter.x, shooter.y, oz, ux, uy, uz, w.range);
    let bestHit = null;
    for (const t of targets) {
      if (!t.p.alive || (t.p.spawnShield || 0) > 0) continue;
      const h = intersectRayHitbox(shooter.x, shooter.y, oz, ux, uy, uz, t, wall.dist);
      if (h && (!bestHit || h.dist < bestHit.dist)) bestHit = { ...h, target: t.p };
    }

    if (bestHit) {
      const tgt = bestHit.target;
      let dmg = w.dmg * (bestHit.headshot ? w.headMult : 1);
      if (w.melee) {
        const backDot = Math.cos(shooter.yaw) * Math.cos(tgt.yaw) + Math.sin(shooter.yaw) * Math.sin(tgt.yaw);
        if (backDot > 0.4) dmg = w.backDmg || 105;
      } else if (w.id === 'shotgun' && bestHit.dist > 260) {
        dmg *= Math.max(0.35, 1 - (bestHit.dist - 260) / 360);
      }
      const abs = tgt.armor > 0 ? Math.min(tgt.armor, dmg * (w.melee ? 0.15 : 0.35)) : 0;
      tgt.armor = Math.max(0, tgt.armor - abs);
      const dealt = Math.round(dmg - abs);
      tgt.hp = Math.max(0, tgt.hp - dealt);
      shotDmg += dealt;
      shooter.dmgDealt += dealt; shooter.roundDmg = (shooter.roundDmg || 0) + dealt;
      shooter.score += Math.round(dealt * (engine.isInfect ? 0.08 : 0.25));
      shooter.dealtSeq = (shooter.dealtSeq || 0) + 1;
      shooter.lastDealtHs = bestHit.headshot; shooter.lastDealtDmg = shotDmg;
      tgt.hurtSeq = (tgt.hurtSeq || 0) + 1;
      tgt.lastHitYaw = Math.atan2(shooter.y - tgt.y, shooter.x - tgt.x);

      const hx = shooter.x + ux * bestHit.dist, hy = shooter.y + uy * bestHit.dist, hz = oz + uz * bestHit.dist;
      engine.tickTracers.push([shooter.idx, Math.round(hx * 10), Math.round(hy * 10), Math.round(hz * 10), bestHit.headshot ? 3 : 2, dealt]);

      if (tgt.hp <= 0 && tgt.alive) {
        tgt.alive = false; tgt.deaths++;
        tgt.respawnLeft = engine.isFfa ? FPS_CONST.DM_RESPAWN_SEC : 0;
        shooter.kills++; shooter.score += 100 + (bestHit.headshot ? 25 : 0);
        shooter.money = Math.min(FPS_CONST.MAX_MONEY, (shooter.money || 0) + 300);
        dropOnDeath(engine, tgt);
        if (tgt.hasC4) {
          tgt.hasC4 = false;
          engine.c4.state = 'dropped'; engine.c4.carrierIdx = -1; engine.c4.x = tgt.x; engine.c4.y = tgt.y;
        }
        if (engine.onPlayerKill) engine.onPlayerKill(shooter, tgt, shotWIdx);
        engine.tickKills.push([shooter.idx, tgt.idx, shotWIdx, bestHit.headshot ? 1 : 0]);
      }
    } else if (!w.melee) {
      engine.tickTracers.push([shooter.idx, Math.round(wall.hitX * 10), Math.round(wall.hitY * 10), Math.round(wall.hitZ * 10), 1, 0]);
    }
  }
}

function checkC4Pickup(engine, p) {
  if (engine.c4.state !== 'dropped' || p.team !== 'T' || !p.alive) return;
  if (Math.hypot(p.x - engine.c4.x, p.y - engine.c4.y) <= FPS_CONST.C4_PICKUP_RADIUS) {
    engine.c4.state = 'carried'; engine.c4.carrierIdx = p.idx; p.hasC4 = true;
  }
}

module.exports = { canEquipWeapon, stepBombInteract, applyWeaponAction, processFire, checkC4Pickup };
