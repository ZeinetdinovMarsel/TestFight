'use strict';

const Shared = require('../shared/constants');
const { AUTOBATTLE_ARENA, clamp } = Shared;
const { W, H } = AUTOBATTLE_ARENA;
const { hit, projectile, zone } = require('./autoCombat');

const rand = (a, b) => a + Math.random() * (b - a);

function triggerUltimate(eng, f) {
  f.ultCharge = 0;
  f.ultCooldown = 18;
  eng.effects.push({
    x: f.x, y: f.y - 35, t: 1.5, max: 1.5,
    text: ' зв. УЛЬТА: ' + f.weapon.ult.name + '!', color: f.color, isUlt: true
  });

  const k = f.weapon.kind;
  const enemies = eng.fighters.filter(e => e.alive && e !== f);

  switch (k) {
    case 'sword':
      f.hp = Math.min(f.maxHp, f.hp + 30);
      eng.shots.forEach(s => { if (s.owner !== f && Math.hypot(s.x - f.x, s.y - f.y) < 160) s.erased = true; });
      enemies.forEach(e => { if (Math.hypot(e.x - f.x, e.y - f.y) < 150) hit(eng, f, e, 17, 240, true); });
      eng.effects.push({ x: f.x, y: f.y, t: 0.7, max: 0.7, burst: true, color: f.color });
      break;
    case 'axe':
      enemies.forEach(e => {
        const dx = f.x - e.x, dy = f.y - e.y, d = Math.hypot(dx, dy) || 1;
        e.vx += (dx / d) * 260; e.vy += (dy / d) * 260;
        hit(eng, f, e, 16, -90, true);
      });
      eng.effects.push({ x: f.x, y: f.y, t: 0.8, max: 0.8, explosion: true, color: f.color, style: 'gravity' });
      break;
    case 'gun':
      for (let i = 0; i < 8; i++) {
        eng.schedule(() => {
          if (!f.alive) return;
          const t = enemies.filter(e => e.alive)[Math.floor(Math.random() * Math.max(1, enemies.filter(e => e.alive).length))];
          if (t) { const s = projectile(eng, f, t, 'gun', rand(-0.35, 0.35), true); s.damage = 5.5; }
        }, i * 75);
      }
      break;
    case 'bomb':
      for (let i = 0; i < 3; i++) {
        const t = enemies[i % enemies.length] || f;
        zone(eng, f, 'popcorn', t.x + rand(-40, 40), t.y + rand(-40, 40), 75, 1.2, 14, true);
      }
      break;
    case 'bow':
      for (let i = 0; i < 2; i++) zone(eng, f, 'summon_bee', f.x + rand(-35, 35), f.y + rand(-35, 35), 140, 7.0, 7.5, true);
      eng.effects.push({ x: f.x, y: f.y - 25, t: 1.0, max: 1.0, burst: true, color: '#e5b634' });
      break;
    case 'hammer': {
      const cluster = enemies[0] || f;
      zone(eng, f, 'landing', cluster.x, cluster.y, 140, 0.5, 20, true);
      f.leap = { x: f.x, y: f.y, endX: cluster.x, endY: cluster.y, t: 0.5, max: 0.5 };
      break;
    }
    case 'dagger':
      enemies.slice(0, 4).forEach((e, i) => {
        eng.schedule(() => {
          if (!f.alive || !e.alive) return;
          f.x = clamp(e.x - 25, 35, W - 35); f.y = clamp(e.y - 25, 45, H - 35);
          hit(eng, f, e, 14, 130, true);
          eng.effects.push({ x: e.x, y: e.y, t: 0.3, max: 0.3, burst: true, color: f.color });
        }, i * 120);
      });
      break;
    case 'trident':
      zone(eng, f, 'spin', f.x, f.y, 130, 2.0, 9, true);
      break;
    case 'boomerang':
      enemies.forEach(e => { const s = projectile(eng, f, e, 'boomerang', 0, true); s.damage = 13; });
      break;
    case 'magic':
      zone(eng, f, 'spin', f.x, f.y, 120, 2.0, 9, true);
      for (let i = 0; i < 4; i++) {
        const t = enemies[i % enemies.length] || f;
        const s = projectile(eng, f, t, 'magic', rand(-0.4, 0.4), true);
        s.damage = 8;
      }
      break;
    case 'shield':
      f.guard = 2.5;
      zone(eng, f, 'barricade', f.x, f.y, 110, 4.0, 14, true);
      enemies.forEach(e => { if (Math.hypot(e.x - f.x, e.y - f.y) < 120) hit(eng, f, e, 15, 200, true); });
      break;
    case 'fist':
      f.cd = 0.15;
      enemies.slice(0, 3).forEach(e => hit(eng, f, e, 16, 260, true));
      break;
    case 'saw':
      zone(eng, f, 'spin', f.x, f.y, 130, 1.0, 14, true);
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI * 2) / 10;
        eng.shots.push({
          owner: f, x: f.x, y: f.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250,
          t: 0.8, kind: 'gun', damage: 5.5, hit: new Set(), isUlt: true
        });
      }
      break;
    case 'dynamite':
      zone(eng, f, 'gravity', W / 2, H / 2, 200, 1.4, 20, true);
      break;
    case 'lightning':
      for (let i = 0; i < 4; i++) {
        eng.schedule(() => {
          if (!f.alive) return;
          const liveEn = enemies.filter(e => e.alive);
          const t = liveEn[Math.floor(Math.random() * Math.max(1, liveEn.length))];
          if (t) {
            eng.effects.push({ x: t.x - 10, y: 0, x2: t.x, y2: t.y, t: 0.4, max: 0.4, lightning: true, color: '#e2bd48' });
            hit(eng, f, t, 14, 70, true);
          }
        }, i * 220);
      }
      break;
  }
}

function updateZones(eng, dt) {
  for (const f of eng.fighters) {
    f.specialGlow = Math.max(0, (f.specialGlow || 0) - dt);
    if (f.leap) {
      f.leap.t -= dt;
      const p = clamp(1 - f.leap.t / f.leap.max, 0, 1);
      f.x = f.leap.x + (f.leap.endX - f.leap.x) * p;
      f.y = f.leap.y + (f.leap.endY - f.leap.y) * p;
      if (f.leap.t <= 0) f.leap = null;
    }
  }

  for (const z of eng.zones) {
    if (!z.owner.alive) { z.t = 0; continue; }
    z.t -= dt;
    const age = z.max - z.t;
    if (z.kind === 'spin' || z.kind === 'parry') { z.x = z.owner.x; z.y = z.owner.y; }

    if (z.kind === 'barricade') {
      eng.shots.forEach(s => {
        if (s.owner !== z.owner && Math.hypot(s.x - z.x, s.y - z.y) < z.r) {
          s.erased = true; s.t = 0;
          eng.effects.push({ x: s.x, y: s.y, t: 0.3, max: 0.3, burst: true, color: '#7a6546' });
        }
      });
      for (const b of eng.fighters) {
        if (b.alive && b !== z.owner) {
          const dx = b.x - z.x, dy = b.y - z.y, d = Math.hypot(dx, dy) || 1;
          if (d < z.r + 15) { b.vx += (dx / d) * 140 * dt; b.vy += (dy / d) * 140 * dt; }
        }
      }
    } else if (z.kind === 'summon_bee') {
      z.x += (z.owner.x - z.x) * dt * 2.2;
      z.y += (z.owner.y - z.y) * dt * 2.2;
      z.stingCooldown = (z.stingCooldown || 0) - dt;
      if (z.stingCooldown <= 0) {
        z.stingCooldown = 0.95;
        const enemy = eng.fighters.find(f => f.alive && f !== z.owner && Math.hypot(f.x - z.x, f.y - z.y) < z.r);
        if (enemy) {
          hit(eng, z.owner, enemy, z.damage, 35, false, triggerUltimate);
          eng.effects.push({ x: enemy.x, y: enemy.y - 12, t: 0.35, max: 0.35, text: ' УЖАЛЕН!', color: '#9e6909' });
        }
      }
    } else if (z.kind === 'gravity') {
      for (const b of eng.fighters) {
        if (b.alive && b !== z.owner) {
          const dx = z.x - b.x, dy = z.y - b.y, d = Math.hypot(dx, dy) || 1;
          if (d < z.r + 40) { b.vx += (dx / d) * 165 * dt; b.vy += (dy / d) * 165 * dt; }
        }
      }
    }

    const targets = eng.fighters.filter(b => b.alive && b !== z.owner && Math.hypot(b.x - z.x, b.y - z.y) < z.r);
    const trap = z.kind === 'popcorn' || z.kind === 'bubble';
    const triggered = trap && age > 0.3 && targets.length > 0;
    const active = z.kind === 'spin' || triggered || (!trap && z.t <= 0 && z.kind !== 'barricade' && z.kind !== 'summon_bee');
    if (active) {
      for (const b of targets) {
        if (z.hit.has(b.id)) continue;
        z.hit.add(b.id);
        hit(eng, z.owner, b, z.damage, z.kind === 'gravity' ? -70 : z.kind === 'landing' ? 230 : 90, z.isUlt || false, triggerUltimate);
        if (z.kind === 'bubble') b.slow = 0.45;
      }
      if (z.kind !== 'spin' && z.kind !== 'barricade' && z.kind !== 'summon_bee') {
        eng.effects.push({ x: z.x, y: z.y, t: 0.55, max: 0.55, explosion: true, color: z.owner.color, style: z.kind });
        if (z.kind === 'storm') {
          eng.effects.push({ x: z.x - 8, y: Math.max(0, z.y - 130), x2: z.x, y2: z.y, t: 0.3, max: 0.3, lightning: true, color: '#d4ab32' });
        }
        z.t = 0;
      }
    }
  }
  eng.zones = eng.zones.filter(z => z.t > 0 && z.owner.alive);
}

module.exports = { triggerUltimate, updateZones };
