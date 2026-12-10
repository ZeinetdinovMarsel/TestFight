'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, castGridRay, intersectRayHitbox } = Shared;
const { throwGrenade } = require('./fpsNades');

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
        engine.tickEvents.push([2, p.idx]);
        engine.endRound('CT');
      }
      return true;
    }
  }
  p.interactProg = 0;
  return false;
}

function applyWeaponAction(engine, p, cmd) {
  if (cmd.wIdx !== undefined && cmd.wIdx !== p.wIdx) {
    if (p.wIdx < 3) p.prevGunIdx = p.wIdx;
    p.wIdx = cmd.wIdx;
    p.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC;
    p.reloadLeft = 0;
    p.scoped = false;
  }
  if (cmd.nade >= 1 && cmd.nade <= 3 && !p.isPlanting && !p.isDefusing && (p.nadeCd || 0) <= 0) {
    if (throwGrenade(engine, p, cmd.nade - 1)) {
      p.nadeCd = 0.45; p.spawnShield = 0;
      return;
    }
  }
  if (p.wIdx >= 3) {
    p.scoped = false;
    if (cmd.fire && !p.isPlanting && !p.isDefusing && (p.nadeCd || 0) <= 0 && p.drawCd <= 0) {
      if (throwGrenade(engine, p, p.wIdx - 3)) {
        p.nadeCd = 0.45; p.spawnShield = 0;
        p.wIdx = p.prevGunIdx !== undefined ? p.prevGunIdx : 0;
        p.drawCd = 0.25;
      }
    }
    return;
  }
  p.scoped = Boolean(cmd.scoped && p.wIdx === 1 && p.reloadLeft <= 0 && p.drawCd <= 0);
  const w = FPS_WEAPONS[p.wIdx];
  if (cmd.reload && p.reloadLeft <= 0 && p.mags[p.wIdx] < w.mag) p.reloadLeft = w.reloadSec;
  if (cmd.fire && !p.isPlanting && !p.isDefusing && p.fireCd <= 0 && p.drawCd <= 0 && p.reloadLeft <= 0) {
    if (p.mags[p.wIdx] <= 0) { p.reloadLeft = w.reloadSec; return; }
    processFire(engine, p, cmd, w);
  }
}

function processFire(engine, shooter, cmd, w) {
  shooter.spawnShield = 0;
  shooter.mags[shooter.wIdx]--;
  shooter.fireCd = w.fireInterval;
  if (shooter.mags[shooter.wIdx] === 0) shooter.reloadLeft = w.reloadSec;

  const moving = Boolean(cmd.fwd || cmd.back || cmd.left || cmd.right);
  let sp = (w.idx === 1 && !shooter.scoped) ? w.unscopedSpread : w.spread;
  if (moving) sp += w.moveSpread;
  if (!shooter.onGround) sp += 0.085;
  if (cmd.crouch) sp *= 0.65;

  const oz = (shooter.z || 0) + (shooter.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
  const targets = engine.lagComp.sampleRewoundTargets(shooter, engine.elapsedMs, engine.players);
  let shotDmg = 0;

  for (let i = 0; i < w.pellets; i++) {
    const jy = ((Math.random() + Math.random()) - 1) * sp;
    const jp = ((Math.random() + Math.random()) - 1) * sp * 0.75;
    const ry = shooter.yaw + jy;
    const rp = Math.max(-0.7, Math.min(0.7, shooter.pitch + jp));
    const cp = Math.cos(rp);
    const ux = Math.cos(ry) * cp, uy = Math.sin(ry) * cp, uz = Math.sin(rp);

    const wall = castGridRay(engine.map, shooter.x, shooter.y, oz, ux, uy, uz, w.range);
    let bestHit = null;
    for (const t of targets) {
      if (!t.p.alive || (t.p.spawnShield || 0) > 0) continue;
      const h = intersectRayHitbox(shooter.x, shooter.y, oz, ux, uy, uz, t, wall.dist);
      if (h && (!bestHit || h.dist < bestHit.dist)) bestHit = { ...h, target: t.p };
    }

    if (bestHit) {
      let dmg = w.dmg * (bestHit.headshot ? w.headMult : 1);
      if (w.idx === 2 && bestHit.dist > 260) dmg *= Math.max(0.35, 1 - (bestHit.dist - 260) / 360);
      const tgt = bestHit.target;
      const absorbed = tgt.armor > 0 ? Math.min(tgt.armor, dmg * 0.35) : 0;
      tgt.armor = Math.max(0, tgt.armor - absorbed);
      const dealt = Math.round(dmg - absorbed);
      tgt.hp = Math.max(0, tgt.hp - dealt);
      shotDmg += dealt;
      shooter.dmgDealt += dealt; shooter.roundDmg = (shooter.roundDmg || 0) + dealt;
      shooter.score += Math.round(dealt * 0.25);
      shooter.dealtSeq = (shooter.dealtSeq || 0) + 1;
      shooter.lastDealtHs = bestHit.headshot; shooter.lastDealtDmg = shotDmg;
      tgt.hurtSeq = (tgt.hurtSeq || 0) + 1;
      tgt.lastHitYaw = Math.atan2(shooter.y - tgt.y, shooter.x - tgt.x);

      const hx = shooter.x + ux * bestHit.dist, hy = shooter.y + uy * bestHit.dist, hz = oz + uz * bestHit.dist;
      engine.tickTracers.push([shooter.idx, Math.round(hx * 10), Math.round(hy * 10), Math.round(hz * 10), bestHit.headshot ? 3 : 2, dealt]);

      if (tgt.hp <= 0 && tgt.alive) {
        tgt.alive = false; tgt.deaths++;
        tgt.respawnLeft = FPS_CONST.DM_RESPAWN_SEC;
        shooter.kills++; shooter.score += 100 + (bestHit.headshot ? 25 : 0);
        if (tgt.hasC4) {
          tgt.hasC4 = false;
          engine.c4.state = 'dropped'; engine.c4.carrierIdx = -1; engine.c4.x = tgt.x; engine.c4.y = tgt.y;
        }
        if (engine.onPlayerKill) engine.onPlayerKill(shooter);
        engine.tickKills.push([shooter.idx, tgt.idx, shooter.wIdx, bestHit.headshot ? 1 : 0]);
      }
    } else {
      engine.tickTracers.push([shooter.idx, Math.round(wall.hitX * 10), Math.round(wall.hitY * 10), Math.round(wall.hitZ * 10), 1, 0]);
    }
  }
}

function checkC4Pickup(engine, p) {
  if (engine.c4.state !== 'dropped' || p.team !== 'T' || !p.alive) return;
  if (Math.hypot(p.x - engine.c4.x, p.y - engine.c4.y) <= FPS_CONST.C4_PICKUP_RADIUS) {
    engine.c4.state = 'carried';
    engine.c4.carrierIdx = p.idx;
    p.hasC4 = true;
  }
}

module.exports = { stepBombInteract, applyWeaponAction, processFire, checkC4Pickup };
