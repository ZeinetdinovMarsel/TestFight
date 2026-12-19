'use strict';

const Shared = require('../shared/constants');
const { AUTOBATTLE_ARENA, RACE_ADVANTAGE, clamp } = Shared;
const { W, H } = AUTOBATTLE_ARENA;

const rand = (a, b) => a + Math.random() * (b - a);

function projectile(eng, a, b, kind, offset = 0, isUlt = false) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x) + rand(-0.06, 0.06) + offset;
  const speed = kind === 'gun' ? 300 : kind === 'bow' ? 210 : kind === 'magic' ? 165 : kind === 'boomerang' ? 230 : 175;
  const life = kind === 'bomb' || kind === 'dynamite'
    ? Math.min(1.3, Math.hypot(b.x - a.x, b.y - a.y) / speed)
    : kind === 'boomerang' ? 1.8 : 2;
  const shot = {
    owner: a, target: b,
    x: a.x + Math.cos(angle) * 25, y: a.y + Math.sin(angle) * 25,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    t: life, kind, damage: a.weapon.damage, angle,
    hit: new Set(), returning: false, isUlt
  };
  eng.shots.push(shot);
  return shot;
}

function zone(eng, a, kind, x, y, r, life, damage, isUlt = false) {
  const z = {
    owner: a, kind,
    x: clamp(x, 28, W - 28), y: clamp(y, 42, H - 28),
    r, t: life, max: life, damage, hit: new Set(), isUlt
  };
  eng.zones.push(z);
  return z;
}

function hit(eng, a, b, rawDamage, knock = 100, isUlt = false, triggerUltFn) {
  if (!a.alive || !b.alive || a === b) return;
  if (!isUlt && b.dodgeChance && Math.random() < b.dodgeChance) {
    eng.effects.push({ x: b.x, y: b.y - 18, t: 0.35, max: 0.35, text: ' УВОРОТ!', color: '#4ba0d8' });
    return;
  }

  b.received = (b.received || 0) + 1;
  const shield = b.weapon.kind === 'shield' && b.received % 3 === 0 ? 0.25 : 1;
  let dmg = rawDamage * a.damageMult * shield * (b.guard > 0 ? 0.7 : 1) * rand(0.9, 1.1);

  if (a.weapon.kind === 'hammer' && a.hp < a.maxHp * 0.5) {
    dmg *= 1 + (1 - a.hp / a.maxHp) * 0.55;
    eng.effects.push({ x: a.x, y: a.y - 20, t: 0.35, max: 0.35, text: '[x2] ЯРОСТЬ!', color: '#e64234' });
  }

  const aRace = a.race || (a.weapon && a.weapon.race);
  const bRace = b.race || (b.weapon && b.weapon.race);
  let isCrit = false;
  if (aRace && bRace) {
    if (RACE_ADVANTAGE[aRace] === bRace) { dmg *= 1.25; isCrit = true; }
    else if (RACE_ADVANTAGE[bRace] === aRace) { dmg *= 0.85; }
  }

  if (b.hitGrace > 0) dmg *= 0.65;
  b.hitGrace = 0.16;
  b.hp = Math.max(0, b.hp - dmg);
  b.flash = 0.14;

  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  let kb = (knock + 40) * (1 + a.str * 0.08) / (1 + b.str * 0.06);
  if (isCrit) kb *= 1.2;
  b.vx += (dx / l) * kb;
  b.vy += (dy / l) * kb;

  if (a.weapon.kind === 'sword' && !isUlt) {
    const heal = dmg * (0.09 + (a.int || 0) * 0.01);
    a.hp = Math.min(a.maxHp, a.hp + heal);
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.35, max: 0.35, text: '+' + Math.round(heal) + ' HP', color: '#2ea854' });
  }
  if (isCrit && !isUlt && aRace === 'mystic') {
    b.slow = Math.max(b.slow || 0, 0.45 * (1 + (a.int || 0) * 0.05));
  }

  if (!isUlt && triggerUltFn) {
    if (a.ultCooldown <= 0) {
      a.ultCharge = Math.min(100, a.ultCharge + dmg * 0.65 * (1 + (a.int || 0) * 0.10) * (1 + (a.agi || 0) * 0.06));
      if (a.ultCharge >= 100) triggerUltFn(eng, a);
    }
    if (b.ultCooldown <= 0) {
      b.ultCharge = Math.min(100, b.ultCharge + dmg * 0.55 * (1 + (b.int || 0) * 0.08) * (1 + (b.str || 0) * 0.07));
      if (b.ultCharge >= 100) triggerUltFn(eng, b);
    }
  }

  if (b.weapon.kind === 'saw' && !isUlt && a.alive) {
    const refl = dmg * 0.22;
    a.hp = Math.max(0, a.hp - refl);
    eng.effects.push({ x: a.x, y: a.y, t: 0.35, max: 0.35, text: '−' + Math.round(refl), color: '#4b8b42' });
    if (a.hp <= 0) {
      a.alive = false;
      b.kills = (b.kills || 0) + 1;
      if (eng.fallenPlayerIds && a.socketId && !eng.fallenPlayerIds.includes(a.socketId)) eng.fallenPlayerIds.push(a.socketId);
    }
  }
  if (b.weapon.kind === 'sword' && !b.shieldUsed && b.hp > 0 && b.hp < b.maxHp * 0.35) {
    b.shieldUsed = true;
    b.guard = 0.8;
    b.hp = Math.min(b.maxHp, b.hp + 9);
    eng.effects.push({ x: b.x, y: b.y, t: 0.8, max: 0.8, text: '+9 ЩИТ!', color: '#6a9cb3' });
  }

  const textColor = isUlt ? '#e6b943' : isCrit ? '#d33d46' : '#c76e60';
  const icon = aRace === 'titan' ? '[Щит]' : aRace === 'shadow' ? '[!]' : '';
  const floatText = isCrit ? `${icon} −${Math.round(dmg)}` : '−' + Math.round(dmg);
  eng.effects.push({ x: b.x, y: b.y, t: 0.38, max: 0.38, text: floatText, color: textColor });

  if (b.hp <= 0) {
    b.alive = false;
    a.kills = (a.kills || 0) + 1;
    if (!eng.fallenPlayerIds.includes(b.socketId)) eng.fallenPlayerIds.push(b.socketId);
    eng.effects.push({ x: b.x, y: b.y, t: 0.8, max: 0.8, burst: true, color: b.color });
  }
}

function special(eng, a, b, triggerUltFn) {
  const k = a.weapon.kind;
  const comboFreq = (a.int || 0) >= 5 ? 3 : 4;
  if (a.combo % comboFreq !== 0) return false;
  a.specialGlow = 0.8;
  const aoeR = base => base * (1 + (a.int || 0) * 0.05);

  if (k === 'dagger') {
    eng.effects.push({ x: a.x, y: a.y, t: 0.3, max: 0.3, burst: true, color: '#7350b8' });
    const ang = b.angle || 0;
    a.x = clamp(b.x - Math.cos(ang) * 44, 35, W - 35);
    a.y = clamp(b.y - Math.sin(ang) * 44, 45, H - 35);
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    eng.effects.push({ x: a.x, y: a.y, t: 0.3, max: 0.3, burst: true, color: '#7350b8' });
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.5, max: 0.5, text: '[!] ТЕЛЕПОРТ!', color: '#a07bf0' });
    hit(eng, a, b, a.weapon.damage * 1.85, 120, false, triggerUltFn);
  } else if (k === 'axe') {
    const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 1;
    if (dist > 70) {
      b.x = a.x + (dx / dist) * 50;
      b.y = a.y + (dy / dist) * 50;
      b.vx = -(dx / dist) * 160;
      b.vy = -(dy / dist) * 160;
      b.slow = 0.5;
      eng.effects.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0.35, max: 0.35, lightning: true, color: '#d45132' });
      eng.effects.push({ x: b.x, y: b.y - 18, t: 0.6, max: 0.6, text: ' ХУК!', color: '#d45132' });
      hit(eng, a, b, a.weapon.damage * 1.55, 40, false, triggerUltFn);
    } else {
      eng.effects.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0.25, max: 0.25, swipe: 'axe', color: '#d45132' });
      eng.effects.push({ x: b.x, y: b.y - 18, t: 0.5, max: 0.5, text: ' РУБКА!', color: '#d45132' });
      hit(eng, a, b, a.weapon.damage * 1.45, 130, false, triggerUltFn);
    }
  } else if (k === 'shield') {
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const wx = a.x + Math.cos(ang) * 48, wy = a.y + Math.sin(ang) * 48;
    zone(eng, a, 'barricade', wx, wy, aoeR(65), 3.2, a.weapon.damage * 0.6);
    eng.effects.push({ x: wx, y: wy - 18, t: 0.6, max: 0.6, text: '[Щит] СТЕНА!', color: '#277c60' });
  } else if (k === 'bow') {
    zone(eng, a, 'summon_bee', a.x + rand(-30, 30), a.y + rand(-30, 30), aoeR(115), 3.0, a.weapon.damage * 0.38);
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.6, max: 0.6, text: ' ПРИЗЫВ!', color: '#9e6909' });
  } else if (k === 'sword') {
    a.hp = Math.min(a.maxHp, a.hp + 5);
    eng.shots.forEach(s => {
      if (s.owner !== a && Math.hypot(s.x - a.x, s.y - a.y) < 110) {
        s.erased = true; s.t = 0;
        eng.effects.push({ x: s.x, y: s.y, t: 0.3, max: 0.3, burst: true, color: '#c33c70' });
      }
    });
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.5, max: 0.5, text: ' СТИРАНИЕ!', color: '#c33c70' });
    hit(eng, a, b, a.weapon.damage * 1.1, 100, false, triggerUltFn);
  } else if (k === 'fist') {
    b.slow = 0.5; b.vx = 0; b.vy = 0;
    eng.effects.push({ x: b.x, y: b.y - 20, t: 0.5, max: 0.5, text: ' НОКАУТ!', color: '#d33d46' });
    hit(eng, a, b, a.weapon.damage * 1.35, 240, false, triggerUltFn);
  } else if (k === 'bomb') {
    zone(eng, a, 'popcorn', b.x + b.vx * 0.25, b.y + b.vy * 0.25, aoeR(68), 2.2, a.weapon.damage * 0.95);
    eng.effects.push({ x: b.x, y: b.y - 15, t: 0.4, max: 0.4, text: ' МИНА!', color: '#ba850d' });
  } else if (k === 'hammer') {
    const z = zone(eng, a, 'landing', b.x + b.vx * 0.18, b.y + b.vy * 0.18, aoeR(78), 0.42, a.weapon.damage * 1.15);
    a.leap = { x: a.x, y: a.y, endX: z.x, endY: z.y, t: 0.42, max: 0.42 };
  } else if (k === 'magic') {
    zone(eng, a, 'bubble', b.x + b.vx * 0.15, b.y + b.vy * 0.15, aoeR(58), 1.6, a.weapon.damage * 0.85);
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.4, max: 0.4, text: ' ПУЗЫРЬ!', color: '#008f9b' });
  } else if (k === 'saw') {
    zone(eng, a, 'spin', a.x, a.y, aoeR(95), 0.7, a.weapon.damage * 0.85);
  } else if (k === 'dynamite') {
    zone(eng, a, 'gravity', b.x, b.y, aoeR(105), 1.0, a.weapon.damage * 0.9);
  } else if (k === 'lightning') {
    zone(eng, a, 'storm', b.x + b.vx * 0.15, b.y + b.vy * 0.15, aoeR(66), 0.5, a.weapon.damage * 1.05);
    eng.effects.push({ x: a.x, y: a.y - 18, t: 0.4, max: 0.4, text: '[!] ТЕСЛА!', color: '#e2bd48' });
  }
  return true;
}

function attack(eng, a, b, triggerUltFn) {
  const k = a.weapon.kind;
  a.attack = 0.3;
  a.cd = (a.weapon.cd * rand(0.9, 1.1)) * a.cdMult;
  a.combo = (a.combo || 0) + 1;
  if (special(eng, a, b, triggerUltFn)) return;

  if (['gun', 'bow', 'bomb', 'dynamite', 'magic', 'boomerang'].includes(k)) {
    projectile(eng, a, b, k);
    if (k === 'gun') {
      const spread = a.combo % 2 ? 0.25 : 0.09;
      projectile(eng, a, b, k, -spread);
      projectile(eng, a, b, k, spread);
    }
    return;
  }

  if (k === 'lightning') {
    eng.effects.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0.23, max: 0.23, lightning: true, color: '#e2bd48' });
    hit(eng, a, b, a.weapon.damage, 60, false, triggerUltFn);
    const c = eng.fighters
      .filter(o => o.alive && o !== a && o !== b && Math.hypot(o.x - b.x, o.y - b.y) < 110)
      .sort((u, v) => Math.hypot(u.x - b.x, u.y - b.y) - Math.hypot(v.x - b.x, v.y - b.y))[0];
    if (c) {
      eng.effects.push({ x: b.x, y: b.y, x2: c.x, y2: c.y, t: 0.23, max: 0.23, lightning: true, color: '#e2bd48' });
      hit(eng, a, c, a.weapon.damage * 0.45, 40, false, triggerUltFn);
    }
    return;
  }

  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, third = a.combo % 3 === 0;
  const power = k === 'fist' ? (third ? 1.5 : 0.75) : k === 'sword' && third ? 0.9 : 1;
  const knock = k === 'hammer' ? 240 : k === 'fist' ? (third ? 240 : 90) : k === 'axe' ? (third ? 190 : -115) : k === 'trident' ? (a.combo % 2 ? -65 : -165) : 65;
  hit(eng, a, b, a.weapon.damage * power, knock, false, triggerUltFn);

  if (k === 'sword') {
    a.guard = 0.55;
    if (third) {
      const s = eng.shots.find(x => x.owner !== a && x.t > 0 && Math.hypot(x.x - a.x, x.y - a.y) < 105);
      if (s) { s.erased = true; s.t = 0; eng.effects.push({ x: s.x, y: s.y, t: 0.4, max: 0.4, burst: true, color: '#c38d9e' }); }
    }
  } else if (k === 'hammer') {
    a.vx += (dx / d) * 210; a.vy += (dy / d) * 210;
  } else if (k === 'dagger' && third) {
    a.cd = 1.15 * a.cdMult;
    const side = a.id % 2 ? 1 : -1;
    a.vx -= (dy / d) * side * 150; a.vy += (dx / d) * side * 150;
  } else if (k === 'fist') {
    a.vx -= (dx / d) * (third ? 120 : 60); a.vy -= (dy / d) * (third ? 120 : 60);
  } else if (k === 'saw') {
    eng.fighters.forEach(o => {
      if (o !== a && o !== b && o.alive && Math.hypot(o.x - a.x, o.y - a.y) < 95) hit(eng, a, o, a.weapon.damage * 0.5, 65, false, triggerUltFn);
    });
  }
  eng.effects.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0.22, max: 0.22, swipe: k, color: a.color });
}

function explode(eng, s, triggerUltFn) {
  eng.effects.push({ x: s.x, y: s.y, t: 0.5, max: 0.5, explosion: true, color: s.kind === 'bomb' ? '#d99677' : '#e8be62' });
  eng.fighters.forEach(b => {
    if (b.alive && b !== s.owner) {
      const d = Math.hypot(b.x - s.x, b.y - s.y);
      if (d < 95) hit(eng, s.owner, b, s.damage * (1 - d / 190), 190, s.isUlt || false, triggerUltFn);
    }
  });
}

module.exports = { hit, projectile, zone, attack, explode };
