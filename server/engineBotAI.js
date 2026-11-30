'use strict';

const Shared = require('../shared/constants');
const { ARENA, OBSTACLES, getWeaponById, clamp } = Shared;
const rand = (a, b) => a + Math.random() * (b - a);

function computeBotAI(eng, f, dt) {
  if (f.upgradePoints > 0) {
    const orders = {
      balanced: ['dmg', 'rate', 'spd', 'hp'], dmg: ['dmg', 'rate', 'hp', 'spd'],
      rate: ['rate', 'dmg', 'spd', 'hp'], spd: ['spd', 'rate', 'dmg', 'hp'], hp: ['hp', 'dmg', 'spd', 'rate']
    };
    const pref = orders[f.botBuild] || orders.balanced;
    if (f.hp < f.maxHp * 0.45 && (f.upgrades.hp || 0) < 5) eng.applyUpgrade(f.id, 'hp');
    else {
      const cap = f.botBuild === 'balanced' ? 2 : 5;
      const bestUp = pref.find(id => (f.upgrades[id] || 0) < cap) || pref.find(id => (f.upgrades[id] || 0) < 5);
      if (bestUp) eng.applyUpgrade(f.id, bestUp);
    }
  }

  f.botAi.strafeTimer -= dt;
  if (f.botAi.strafeTimer <= 0) {
    f.botAi.strafeDir = Math.random() < 0.5 ? 1 : -1;
    f.botAi.strafeTimer = rand(0.7, 1.8);
  }

  const enemies = eng.fighters.filter(o => o.alive && o.id !== f.id);
  const w = getWeaponById(f.weaponId);

  let enemy = null, enemyDist = Infinity;
  for (const e of enemies) {
    const d = Math.hypot(e.x - f.x, e.y - f.y);
    if (d < enemyDist) { enemyDist = d; enemy = e; }
  }

  let bestPk = null, bestPkScore = -Infinity;
  for (const pk of eng.pickups) {
    const d = Math.hypot(pk.x - f.x, pk.y - f.y);
    const sc = (pk.kind === 'pizza' ? 320 : (pk.kind === 'coffee' || pk.kind === 'shield') ? 210 : 140) - d;
    if (sc > bestPkScore) { bestPkScore = sc; bestPk = pk; }
  }

  let moveX = 0, moveY = 0;
  const idealDist = w.id === 'shotgun' || w.id === 'brawler' ? 85 : (w.id === 'vampire' || w.id === 'flame') ? 135 : w.id === 'sniper' ? 350 : 225;

  if (bestPk && (bestPk.kind === 'pizza' || bestPkScore > -90) && (!enemy || enemyDist > 150 || f.hp > 50)) {
    const dx = bestPk.x - f.x, dy = bestPk.y - f.y, d = Math.hypot(dx, dy) || 1;
    moveX += dx / d; moveY += dy / d;
  } else if (enemy) {
    const dx = enemy.x - f.x, dy = enemy.y - f.y, d = Math.hypot(dx, dy) || 1;
    const nx = dx / d, ny = dy / d;
    if (d > idealDist + 35) { moveX += nx; moveY += ny; }
    else if (d < idealDist - 40) { moveX -= nx * 0.85; moveY -= ny * 0.85; }
    moveX += -ny * f.botAi.strafeDir * 0.8; moveY += nx * f.botAi.strafeDir * 0.8;
  }

  const mapW = (eng.map && eng.map.w) || ARENA.W;
  const mapH = (eng.map && eng.map.h) || ARENA.H;
  if (f.x < 100) moveX += 0.9; if (f.x > mapW - 100) moveX -= 0.9;
  if (f.y < 100) moveY += 0.9; if (f.y > mapH - 100) moveY -= 0.9;

  for (const obs of (eng.obstacles || OBSTACLES)) {
    if (obs.alive === false) continue;
    const ox = obs.shape === 'circle' ? obs.cx : obs.x + obs.w / 2;
    const oy = obs.shape === 'circle' ? obs.cy : obs.y + obs.h / 2;
    const or = obs.shape === 'circle' ? obs.radius : Math.max(obs.w, obs.h) * 0.55;
    const dx = f.x - ox, dy = f.y - oy, d = Math.hypot(dx, dy) || 1;
    if (d < or + 44) {
      moveX += (dx / d) * 1.4 - (dy / d) * 0.6 * f.botAi.strafeDir;
      moveY += (dy / d) * 1.4 + (dx / d) * 0.6 * f.botAi.strafeDir;
    }
  }

  let shouldDash = false, shouldReflect = false, incomingCount = 0;
  for (const proj of eng.projectiles) {
    if (proj.ownerId === f.id) continue;
    if (Math.hypot(proj.x - f.x, proj.y - f.y) < 105) incomingCount++;
  }
  if (incomingCount >= 1 && f.reflectCd <= 0 && Math.random() < 0.35) shouldReflect = true;
  else if (incomingCount >= 1 && f.dashCharges > 0) shouldDash = true;
  else if ((w.id === 'shotgun' || w.id === 'vampire') && enemy && enemyDist > 130 && enemyDist < 240 && f.dashCharges > 0 && Math.random() < 0.04) shouldDash = true;

  let shouldSpecial = false, aimAngle = f.aimAngle, aimDist = 220, shoot = false;

  if (f.activeOrbId && f.orbRecastDelay <= 0 && enemy) {
    const orb = eng.projectiles.find(p => p.id === f.activeOrbId);
    if (orb && Math.hypot(orb.x - enemy.x, orb.y - enemy.y) < 95 && Math.hypot(f.x - orb.x, f.y - orb.y) > 120) {
      shouldSpecial = true;
    }
  }

  if (enemy) {
    const leadT = clamp(enemyDist / (w.projSpeed || 600), 0, 0.45);
    const tx = enemy.x + enemy.vx * leadT * 0.75, ty = enemy.y + enemy.vy * leadT * 0.75;
    aimAngle = Math.atan2(ty - f.y, tx - f.x) + rand(-0.04, 0.04);
    aimDist = Math.hypot(tx - f.x, ty - f.y);
    shoot = enemyDist <= (w.range + 45);

    if (!shouldSpecial && !f.activeOrbId && f.specialCd <= 0) {
      if (w.id === 'sniper' && enemyDist < 170) {
        shouldSpecial = true; aimAngle = Math.atan2(f.y - enemy.y, f.x - enemy.x);
      } else {
        const triggerRanges = {
          shotgun: [140, 380], rifle: [0, 420], boomerang: [0, 310], bomber: [0, 180],
          tesla: [0, 210], vampire: [90, 240], freezer: [0, 280], builder: [0, 340],
          log: [0, 400], gravity: [0, 260], orb: [0, 420], hive: [0, 340],
          flame: [0, 280], mirror: [0, 380], boulder: [100, 280], wind: [0, 520],
          magnet: [0, 320], ink: [0, 220], blades: [0, 175], brawler: [70, 270], bard: [0, 260]
        };
        if (w.id === 'cactus') {
          if (enemyDist < 190 || f.hp < f.maxHp * 0.5) shouldSpecial = true;
        } else if (w.id === 'chrono') {
          if (f.hp < f.maxHp * 0.55) shouldSpecial = true;
        } else if (triggerRanges[w.id]) {
          const [minD, maxD] = triggerRanges[w.id];
          if (enemyDist > minD && enemyDist < maxD) shouldSpecial = true;
        }
      }
    }
  }

  f.input.moveX = moveX; f.input.moveY = moveY;
  f.input.aimAngle = aimAngle; f.input.aimDist = aimDist; f.input.shoot = shoot;
  if (shouldDash) f.input.dash = true;
  if (shouldSpecial) f.input.special = true;
  if (shouldReflect) f.input.reflect = true;
}

module.exports = { computeBotAI };
