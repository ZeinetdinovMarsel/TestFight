'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, castGridRay } = Shared;
const { throwGrenade, isLineBlockedBySmoke } = require('./fpsNades');

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function initBotState(p, idx, map) {
  const routes = (map && map.routes) ? map.routes : null;
  const keys = engineKeysForBot(p, routes);
  const pickKey = keys[idx % keys.length];
  p.botRoute = routes ? routes[pickKey] : [map.sites.A, map.sites.B];
  p.botWpIdx = 0;
  p.botStrafeDir = idx % 2 === 0 ? 1 : -1;
  p.botThinkT = 0;
  p.botReaction = 0;
  p.botNadeCd = 4 + (idx % 3) * 3;
  p.wIdx = idx % 3 === 1 ? 1 : (idx % 3 === 2 ? 2 : 0);
}

function engineKeysForBot(p, routes) {
  if (!routes) return ['A'];
  if (p.team === 'T') return ['T_A', 'T_B', 'T_MID'];
  if (p.team === 'CT') return ['CT_A', 'CT_B', 'CT_MID'];
  return Object.keys(routes);
}

function canSeeTarget(engine, src, dst) {
  if ((src.flashLeft || 0) > 0.4) return false;
  if (isLineBlockedBySmoke(engine.smokes, src.x, src.y, dst.x, dst.y)) return false;
  const oz = (src.z || 0) + FPS_CONST.EYE_H;
  const tz = (dst.z || 0) + (dst.crouch ? 20 : 34);
  const dx = dst.x - src.x, dy = dst.y - src.y, dz = tz - oz;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return true;
  const hit = castGridRay(engine.map, src.x, src.y, oz, dx / len, dy / len, dz / len, len);
  return hit.dist >= len - 18;
}

function buildBotInput(bot, engine, dt) {
  const map = engine.map;
  const c4 = engine.c4;
  bot.botThinkT -= dt;
  bot.botNadeCd = Math.max(0, (bot.botNadeCd || 0) - dt);
  if (bot.botThinkT <= 0) {
    bot.botThinkT = 0.4 + Math.random() * 0.4;
    if (Math.random() < 0.35) bot.botStrafeDir *= -1;
  }

  let bestEnemy = null;
  let bestDist = 1e9;
  const eyeZ = (bot.z || 0) + FPS_CONST.EYE_H;
  for (const e of engine.players) {
    if (!e.alive || e.id === bot.id) continue;
    if (!engine.isDm && e.team === bot.team) continue;
    const d = Math.hypot(e.x - bot.x, e.y - bot.y);
    if (d < bestDist && canSeeTarget(engine, bot, e)) { bestDist = d; bestEnemy = e; }
  }

  const route = bot.botRoute && bot.botRoute.length ? bot.botRoute : [map.sites.A, map.sites.B];
  let goal = route[Math.min(bot.botWpIdx, route.length - 1)];
  if (!engine.isDm) {
    if (bot.team === 'T') {
      if (c4.state === 'dropped') goal = { x: c4.x, y: c4.y };
      else if (c4.state === 'planted') goal = map.sites[c4.site || 'A'];
    } else if (c4.state === 'planted') goal = { x: c4.x, y: c4.y };
  }

  if (Math.hypot(goal.x - bot.x, goal.y - bot.y) < 42) {
    if (bot.botWpIdx < route.length - 1) bot.botWpIdx++;
    else if (engine.isDm) bot.botWpIdx = 0;
    goal = route[bot.botWpIdx];
  }

  let interact = false;
  if (!engine.isDm) {
    const nearSite = engine.getPlayerSite(bot);
    if (bot.team === 'T' && bot.hasC4 && c4.state === 'carried' && nearSite && !bestEnemy) interact = true;
    else if (bot.team === 'CT' && c4.state === 'planted' && Math.hypot(bot.x - c4.x, bot.y - c4.y) < FPS_CONST.C4_DEFUSE_RADIUS - 8) interact = true;
  }

  let targetYaw = Math.atan2(goal.y - bot.y, goal.x - bot.x);
  let targetPitch = 0, fire = false, crouch = false;
  let fwd = interact ? 0 : 1, left = 0, right = 0;

  if (bestEnemy) {
    bot.botReaction += dt;
    const tx = bestEnemy.x - bot.x, ty = bestEnemy.y - bot.y;
    const aimH = (bestEnemy.z || 0) + (bestEnemy.crouch ? 21 : 35) - eyeZ;
    const jitter = Math.sin(engine.elapsedMs * 0.007 + bot.idx * 2.1) * 0.055;
    targetYaw = Math.atan2(ty, tx) + jitter;
    targetPitch = Math.max(-0.45, Math.min(0.45, Math.atan2(aimH, Math.max(1, Math.hypot(tx, ty)))));
    if (bot.botNadeCd <= 0 && bestDist > 180 && bestDist < 420 && bot.nades && bot.nades[0] > 0 && Math.random() < 0.08) {
      bot.yaw = targetYaw; bot.pitch = 0.14;
      bot.spawnShield = 0;
      throwGrenade(engine, bot, 0);
      bot.botNadeCd = 7;
      fire = false;
    } else {
      fire = bot.botReaction > 0.16 && Math.abs(normAngle(targetYaw - bot.yaw)) < 0.24;
    }
    if (bestDist < 220) { fwd = 0; if (bot.botStrafeDir > 0) right = 1; else left = 1; }
    crouch = bestDist > 360 && bot.wIdx === 1;
  } else {
    bot.botReaction = 0;
    const probe = castGridRay(map, bot.x, bot.y, 16, Math.cos(targetYaw), Math.sin(targetYaw), 0, 44);
    if (probe.hitType) { if (bot.botStrafeDir > 0) right = 1; else left = 1; }
  }

  const diff = normAngle(targetYaw - bot.yaw);
  const nextYaw = bot.yaw + Math.sign(diff) * Math.min(Math.abs(diff), 5.2 * dt);
  return {
    fwd, back: 0, left, right,
    jump: Math.random() < 0.015 && bot.onGround && !interact,
    crouch, scoped: bot.wIdx === 1 && bestEnemy !== null,
    yaw: nextYaw, pitch: targetPitch, wIdx: bot.wIdx, fire,
    reload: bot.mags[bot.wIdx] <= 0 && bot.reloadLeft <= 0, interact
  };
}

module.exports = { initBotState, buildBotInput };
