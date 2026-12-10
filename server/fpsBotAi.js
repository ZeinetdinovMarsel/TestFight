'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, castGridRay } = Shared;
const { throwGrenade, isLineBlockedBySmoke } = require('./fpsNades');
const { buyItem } = require('./fpsShop');

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function engineKeysForBot(p, routes) {
  if (!routes) return ['A'];
  if (p.team === 'T') return ['T_A', 'T_B', 'T_MID'];
  if (p.team === 'CT') return ['CT_A', 'CT_B', 'CT_MID'];
  return Object.keys(routes);
}

function initBotState(p, idx, map) {
  const routes = (map && map.routes) ? map.routes : null;
  const keys = engineKeysForBot(p, routes);
  p.botRoute = routes ? routes[keys[idx % keys.length]] : [map.sites.A, map.sites.B];
  let wpIdx = 0, bestScore = 1e9;
  if (p.x || p.y) {
    p.botRoute.forEach((pt, i) => {
      const dx = pt.x - p.x, dy = pt.y - p.y, d = Math.hypot(dx, dy);
      const los = d < 8 || castGridRay(map, p.x, p.y, 24, dx / d, dy / d, 0, d).dist >= d - 16;
      const sc = d + (los ? 0 : 900);
      if (sc < bestScore) { bestScore = sc; wpIdx = i; }
    });
  }
  p.botWpIdx = wpIdx; p.botStrafeDir = idx % 2 === 0 ? 1 : -1;
  p.botThinkT = 0; p.botReaction = 0; p.botNadeCd = 4 + (idx % 3) * 3;
}

function botAutoBuy(engine, bot) {
  if (engine.modeId !== 'fps' || !bot.alive || bot.botBoughtRound === engine.roundNum) return;
  bot.botBoughtRound = engine.roundNum;
  if (bot.slots.primary === null) {
    if (bot.money >= 1350 && bot.idx % 3 === 1) buyItem(engine, bot, 'm4');
    else if (bot.money >= 1200) buyItem(engine, bot, 'ak');
    else if (bot.money >= 900 && bot.idx % 2 === 0) buyItem(engine, bot, 'shotgun');
    else if (bot.money >= 750) buyItem(engine, bot, 'smg');
    else if (bot.money >= 550) buyItem(engine, bot, 'deagle');
  }
  if (bot.armor < 50 && bot.money >= 450) buyItem(engine, bot, 'armor');
}

function canSeeTarget(engine, src, dst) {
  if ((src.flashLeft || 0) > 0.4) return false;
  if (isLineBlockedBySmoke(engine.smokes, src.x, src.y, dst.x, dst.y)) return false;
  const oz = (src.z || 0) + FPS_CONST.EYE_H;
  const tz = (dst.z || 0) + (dst.crouch ? 20 : 34);
  const dx = dst.x - src.x, dy = dst.y - src.y, dz = tz - oz, len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return true;
  return castGridRay(engine.map, src.x, src.y, oz, dx / len, dy / len, dz / len, len).dist >= len - 18;
}

function pickBotWeapon(bot) {
  if (bot.slots.primary !== null) return bot.slots.primary;
  if (bot.slots.secondary !== null) return bot.slots.secondary;
  return 0;
}

function findNearestLoot(engine, bot) {
  let best = null, bestD = 520;
  for (const it of engine.groundItems) {
    if (it.kindCode === 0) {
      const sp = FPS_WEAPONS[it.itemIdx];
      if (!sp || bot.slots[sp.slot] !== null) continue;
    } else if (it.kindCode === 1 && bot.armor >= 90) continue;
    else if (it.kindCode === 2 && bot.hp >= 90) continue;
    const dx = it.x - bot.x, dy = it.y - bot.y, d = Math.hypot(dx, dy);
    if (d >= bestD) continue;
    const dz = (it.z || 0) - (bot.z || 0) - 14, d3 = Math.hypot(d, dz) || 1;
    if (d > 18 && castGridRay(engine.map, bot.x, bot.y, (bot.z || 0) + 18, dx / d3, dy / d3, dz / d3, d3).dist < d3 - 16) continue;
    bestD = d; best = it;
  }
  return best;
}

function buildBotInput(bot, engine, dt) {
  const map = engine.map, c4 = engine.c4;
  bot.botThinkT -= dt; bot.botNadeCd = Math.max(0, (bot.botNadeCd || 0) - dt);
  if (bot.botThinkT <= 0) { bot.botThinkT = 0.4 + Math.random() * 0.4; if (Math.random() < 0.35) bot.botStrafeDir *= -1; }

  const activeWIdx = pickBotWeapon(bot);
  const wSpec = FPS_WEAPONS[activeWIdx] || FPS_WEAPONS[0];
  let bestEnemy = null, bestDist = 1e9;
  const eyeZ = (bot.z || 0) + FPS_CONST.EYE_H;
  for (const e of engine.players) {
    if (!e.alive || e.id === bot.id || ((!engine.isFfa || engine.isInfect) && e.team === bot.team)) continue;
    const d = Math.hypot(e.x - bot.x, e.y - bot.y);
    if (d < bestDist && canSeeTarget(engine, bot, e)) { bestDist = d; bestEnemy = e; }
  }

  const route = bot.botRoute && bot.botRoute.length ? bot.botRoute : [map.sites.A, map.sites.B];
  let goal = route[Math.min(bot.botWpIdx, route.length - 1)];
  if (!engine.isFfa) {
    if (bot.team === 'T') {
      if (c4.state === 'dropped') goal = { x: c4.x, y: c4.y };
      else if (c4.state === 'planted') goal = map.sites[c4.site || 'A'];
    } else if (c4.state === 'planted') goal = { x: c4.x, y: c4.y };
  } else if (engine.isLoot && bot.slots.primary === null) {
    const lootGoal = findNearestLoot(engine, bot);
    if (lootGoal) goal = { x: lootGoal.x, y: lootGoal.y };
  }

  if (Math.hypot(goal.x - bot.x, goal.y - bot.y) < 42) {
    if (bot.botWpIdx < route.length - 1) bot.botWpIdx++;
    else if (engine.isFfa) bot.botWpIdx = 0;
    goal = route[bot.botWpIdx];
  }

  let interact = false;
  if (engine.modeId === 'fps') {
    const nearSite = engine.getPlayerSite(bot);
    if (bot.team === 'T' && bot.hasC4 && c4.state === 'carried' && nearSite && !bestEnemy) interact = true;
    else if (bot.team === 'CT' && c4.state === 'planted' && Math.hypot(bot.x - c4.x, bot.y - c4.y) < FPS_CONST.C4_DEFUSE_RADIUS - 8) interact = true;
  }

  let targetYaw = Math.atan2(goal.y - bot.y, goal.x - bot.x);
  let targetPitch = 0, fire = false, crouch = false, fwd = interact ? 0 : 1, left = 0, right = 0;

  if (bestEnemy) {
    bot.botReaction += dt;
    const tx = bestEnemy.x - bot.x, ty = bestEnemy.y - bot.y;
    const aimH = (bestEnemy.z || 0) + (bestEnemy.crouch ? 21 : 35) - eyeZ;
    const jitter = Math.sin(engine.elapsedMs * 0.007 + bot.idx * 2.1) * 0.055;
    targetYaw = Math.atan2(ty, tx) + jitter;
    targetPitch = Math.max(-0.45, Math.min(0.45, Math.atan2(aimH, Math.max(1, Math.hypot(tx, ty)))));
    if (!wSpec.melee && bot.botNadeCd <= 0 && bestDist > 180 && bestDist < 420 && bot.nades && bot.nades[0] > 0 && Math.random() < 0.08) {
      bot.yaw = targetYaw; bot.pitch = 0.14; bot.spawnShield = 0;
      throwGrenade(engine, bot, 0);
      bot.botNadeCd = 7; fire = false;
    } else if (wSpec.melee) {
      fwd = 1; fire = bestDist < 68;
    } else {
      fire = bot.botReaction > 0.16 && Math.abs(normAngle(targetYaw - bot.yaw)) < 0.24;
      if (bestDist < 220) { fwd = 0; if (bot.botStrafeDir > 0) right = 1; else left = 1; }
      crouch = bestDist > 360 && (wSpec.zoom || 1) > 1;
    }
  } else {
    bot.botReaction = 0;
    const probe = castGridRay(map, bot.x, bot.y, (bot.z || 0) + 16, Math.cos(targetYaw), Math.sin(targetYaw), 0, 44);
    if (probe.hitType) { if (bot.botStrafeDir > 0) right = 1; else left = 1; }
  }

  const diff = normAngle(targetYaw - bot.yaw);
  return {
    fwd, back: 0, left, right, jump: Math.random() < 0.015 && bot.onGround && !interact,
    crouch, scoped: (wSpec.zoom || 1) > 1 && bestEnemy !== null,
    yaw: bot.yaw + Math.sign(diff) * Math.min(Math.abs(diff), 5.2 * dt), pitch: targetPitch,
    wIdx: activeWIdx, fire, reload: !wSpec.melee && bot.mags[activeWIdx] <= 0 && bot.reloadLeft <= 0, interact
  };
}

module.exports = { initBotState, botAutoBuy, buildBotInput };
