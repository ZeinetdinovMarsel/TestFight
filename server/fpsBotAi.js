'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, castGridRay } = Shared;

const T = FPS_CONST.TILE;
const wp = (gx, gy) => ({ x: (gx + 0.5) * T, y: (gy + 0.5) * T });

const BOT_ROUTES = {
  T_A: [wp(5, 2), wp(10, 3), wp(15, 2)],
  T_B: [wp(5, 15), wp(10, 14), wp(15, 15)],
  T_MID: [wp(6, 7), wp(10, 7), wp(10, 4), wp(14, 3), wp(15, 2)],
  CT_A: [wp(18, 2), wp(15, 2), wp(10, 3)],
  CT_B: [wp(18, 15), wp(15, 15), wp(10, 14)],
  CT_MID: [wp(20, 4), wp(14, 4), wp(10, 4), wp(10, 7)]
};

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function initBotState(p, idx) {
  const routes = p.team === 'T' ? ['T_A', 'T_B', 'T_MID'] : ['CT_A', 'CT_B', 'CT_MID'];
  p.botRoute = BOT_ROUTES[routes[idx % routes.length]];
  p.botWpIdx = 0;
  p.botStrafeDir = idx % 2 === 0 ? 1 : -1;
  p.botThinkT = 0;
  p.botBurstT = 0;
  p.botReaction = 0;
  p.wIdx = idx % 3 === 1 ? 1 : (idx % 3 === 2 ? 2 : 0);
}

function canSeeTarget(map, src, dst) {
  const oz = (src.z || 0) + FPS_CONST.EYE_H;
  const tz = (dst.z || 0) + (dst.crouch ? 20 : 34);
  const dx = dst.x - src.x;
  const dy = dst.y - src.y;
  const dz = tz - oz;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return true;
  const hit = castGridRay(map, src.x, src.y, oz, dx / len, dy / len, dz / len, len);
  return hit.dist >= len - 18;
}

function buildBotInput(bot, engine, dt) {
  const map = engine.map;
  const c4 = engine.c4;
  bot.botThinkT -= dt;
  if (bot.botThinkT <= 0) {
    bot.botThinkT = 0.4 + Math.random() * 0.4;
    if (Math.random() < 0.35) bot.botStrafeDir *= -1;
  }

  let bestEnemy = null;
  let bestDist = 1e9;
  const eyeZ = (bot.z || 0) + FPS_CONST.EYE_H;
  for (const e of engine.players) {
    if (!e.alive || e.team === bot.team) continue;
    const d = Math.hypot(e.x - bot.x, e.y - bot.y);
    if (d < bestDist && canSeeTarget(map, bot, e)) {
      bestDist = d;
      bestEnemy = e;
    }
  }

  let goal = bot.botRoute[Math.min(bot.botWpIdx, bot.botRoute.length - 1)];
  if (bot.team === 'T') {
    if (c4.state === 'dropped') goal = { x: c4.x, y: c4.y };
    else if (c4.state === 'planted') goal = map.sites[c4.site || 'A'];
  } else if (c4.state === 'planted') {
    goal = { x: c4.x, y: c4.y };
  }

  if (Math.hypot(goal.x - bot.x, goal.y - bot.y) < 42 && bot.botWpIdx < bot.botRoute.length - 1) {
    bot.botWpIdx++;
    goal = bot.botRoute[bot.botWpIdx];
  }

  let interact = false;
  const nearSite = engine.getPlayerSite(bot);
  if (bot.team === 'T' && bot.hasC4 && c4.state === 'carried' && nearSite && !bestEnemy) {
    interact = true;
  } else if (bot.team === 'CT' && c4.state === 'planted' && Math.hypot(bot.x - c4.x, bot.y - c4.y) < FPS_CONST.C4_DEFUSE_RADIUS - 8) {
    interact = true;
  }

  let targetYaw = Math.atan2(goal.y - bot.y, goal.x - bot.x);
  let targetPitch = 0;
  let fire = false;
  let crouch = false;
  let fwd = interact ? 0 : 1;
  let left = 0;
  let right = 0;

  if (bestEnemy) {
    bot.botReaction += dt;
    const tx = bestEnemy.x - bot.x;
    const ty = bestEnemy.y - bot.y;
    const aimH = (bestEnemy.z || 0) + (bestEnemy.crouch ? 21 : 35) - eyeZ;
    const dist2d = Math.max(1, Math.hypot(tx, ty));
    const jitter = (Math.sin(engine.elapsedMs * 0.007 + bot.idx * 2.1)) * 0.055;
    targetYaw = Math.atan2(ty, tx) + jitter;
    targetPitch = Math.max(-0.45, Math.min(0.45, Math.atan2(aimH, dist2d)));
    fire = bot.botReaction > 0.16 && Math.abs(normAngle(targetYaw - bot.yaw)) < 0.24;
    if (bestDist < 220) { fwd = 0; if (bot.botStrafeDir > 0) right = 1; else left = 1; }
    crouch = bestDist > 360 && bot.wIdx === 1;
  } else {
    bot.botReaction = 0;
    const probe = castGridRay(map, bot.x, bot.y, 16, Math.cos(targetYaw), Math.sin(targetYaw), 0, 44);
    if (probe.hitType) {
      if (bot.botStrafeDir > 0) right = 1; else left = 1;
    }
  }

  const diff = normAngle(targetYaw - bot.yaw);
  const turnStep = Math.sign(diff) * Math.min(Math.abs(diff), 5.2 * dt);
  const nextYaw = bot.yaw + turnStep;
  const reload = bot.mags[bot.wIdx] <= 0 && bot.reloadLeft <= 0;

  return {
    fwd, back: 0, left, right,
    jump: Math.random() < 0.015 && bot.onGround && !interact,
    crouch, scoped: bot.wIdx === 1 && bestEnemy !== null,
    yaw: nextYaw, pitch: targetPitch,
    wIdx: bot.wIdx, fire, reload, interact
  };
}

module.exports = { BOT_ROUTES, initBotState, buildBotInput };
