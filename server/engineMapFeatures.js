'use strict';

const Shared = require('../shared/constants');
const { ARENA, resolveObstacleCircle, clampToArena } = Shared;

function damageEraser(eng, obs, rawDmg, attackerId) {
  if (!obs || obs.kind !== 'eraser' || !obs.alive) return;
  obs.hp = Math.max(0, obs.hp - Math.max(1, rawDmg));
  obs.flashTimer = 0.14;
  const cx = obs.x + obs.w / 2;
  const cy = obs.y + obs.h / 2;
  eng.effects.push({ id: eng.nextEntityId++, kind: 'spark', x: cx, y: cy, color: '#f4b6c2', t: 0.22, maxT: 0.22 });

  if (obs.hp <= 0) {
    obs.alive = false;
    obs.respawnTimer = 11.5;

    let erasedZones = 0;
    for (let i = eng.zones.length - 1; i >= 0; i--) {
      const z = eng.zones[i];
      if (z.kind !== 'blackhole' && Math.hypot(z.x - cx, z.y - cy) <= 135) {
        eng.zones.splice(i, 1);
        erasedZones++;
      }
    }

    eng.spawnPickup('drop', false, { x: cx - 18, y: cy });
    eng.spawnPickup('drop', false, { x: cx + 18, y: cy });
    const killer = attackerId ? eng.fighterById.get(attackerId) : null;
    if (killer) eng.addXp(killer, 10);

    const label = erasedZones > 0 ? `🧼 СТЁРТО (-${erasedZones} ловушек)!` : '🧼 СТЁРТО!';
    eng.effects.push({ id: eng.nextEntityId++, kind: 'boom', x: cx, y: cy, radius: 95, color: '#f4b6c2', t: 0.38, maxT: 0.38 });
    eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: cx, y: cy - 16, color: '#be185d', text: label, t: 1.0, maxT: 1.0 });
    eng.events.push({ kind: 'eraser_pop', x: cx, y: cy });
  }
}

function overlapsAnyFighter(eng, cx, cy, r) {
  for (const f of eng.fighters) {
    if (f.alive && Math.hypot(f.x - cx, f.y - cy) < r + ARENA.PLAYER_RADIUS + 6) return true;
  }
  return false;
}

function stepMapFeatures(eng, dt) {
  for (const obs of eng.obstacles) {
    if (obs.kind !== 'eraser') continue;
    obs.flashTimer = Math.max(0, (obs.flashTimer || 0) - dt);
    if (!obs.alive && eng.phase === 'PLAYING') {
      obs.respawnTimer -= dt;
      const cx = obs.x + obs.w / 2, cy = obs.y + obs.h / 2;
      if (obs.respawnTimer <= 0 && !overlapsAnyFighter(eng, cx, cy, Math.max(obs.w, obs.h) * 0.55)) {
        obs.alive = true;
        obs.hp = obs.maxHp;
        eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: cx, y: cy, radius: 52, color: '#f4b6c2', t: 0.35, maxT: 0.35 });
      }
    }
  }

  const jumpPads = eng.map.jumpPads || [];
  const boostPads = eng.map.boostPads || [];
  const portals = eng.map.portals || [];

  for (const f of eng.fighters) {
    if (!f.alive || f.jumpFlyTimer > 0 || f.stunTimer > 0) continue;

    if (f.padCooldown <= 0) {
      for (const pad of jumpPads) {
        if (Math.hypot(f.x - pad.x, f.y - pad.y) <= pad.r + ARENA.PLAYER_RADIUS * 0.6) {
          const dx = pad.targetX - f.x, dy = pad.targetY - f.y, flyDur = 0.44;
          f.jumpFlyTimer = flyDur; f.jumpVx = dx / flyDur; f.jumpVy = dy / flyDur;
          f.dashIFrameTimer = Math.max(f.dashIFrameTimer, flyDur); f.padCooldown = 2.4;
          eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pad.x, y: pad.y, radius: 42, color: '#0284c7', t: 0.4, maxT: 0.4 });
          eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 22, color: '#0284c7', text: '🌀 ПРЫЖОК!', t: 0.65, maxT: 0.65 });
          eng.events.push({ kind: 'spring', playerId: f.id, x: pad.x, y: pad.y });
          break;
        }
      }
    }

    if (f.boostPadCd <= 0) {
      for (const bp of boostPads) {
        if (Math.hypot(f.x - bp.x, f.y - bp.y) <= bp.r + ARENA.PLAYER_RADIUS * 0.5) {
          f.boostPadCd = 2.2;
          f.rushBoostTimer = Math.max(f.rushBoostTimer, 1.35);
          f.kbVx = (f.kbVx || 0) + Math.cos(bp.angle) * 180;
          f.kbVy = (f.kbVy || 0) + Math.sin(bp.angle) * 180;
          eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 22, color: '#16a34a', text: '>>> УСКОР!', t: 0.65, maxT: 0.65 });
          eng.events.push({ kind: 'dash', playerId: f.id, x: f.x, y: f.y });
          break;
        }
      }
    }

    if (f.portalCd <= 0 && portals.length >= 2) {
      for (const pt of portals) {
        if (Math.hypot(f.x - pt.x, f.y - pt.y) <= pt.r + 6) {
          const dest = portals.find(other => other.id === pt.pairId);
          if (dest) {
            eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: pt.x, y: pt.y, radius: 34, color: pt.color, t: 0.35, maxT: 0.35 });
            f.x = dest.x; f.y = dest.y;
            resolveObstacleCircle(f, ARENA.PLAYER_RADIUS, eng.obstacles);
            clampToArena(f, ARENA.PLAYER_RADIUS, eng.map);
            f.portalCd = 4.2;
            f.dashIFrameTimer = Math.max(f.dashIFrameTimer, 0.25);
            eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: dest.x, y: dest.y, radius: 42, color: dest.color, t: 0.4, maxT: 0.4 });
            eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 24, color: '#7c3aed', text: '🌀 ПОРТАЛ!', t: 0.75, maxT: 0.75 });
            eng.events.push({ kind: 'blink', playerId: f.id, x: f.x, y: f.y });
          }
          break;
        }
      }
    }

    if (f.sharpenCd <= 0) {
      for (const obs of eng.obstacles) {
        if (obs.kind !== 'sharpener') continue;
        if (Math.hypot(f.x - obs.cx, f.y - obs.cy) <= obs.radius + ARENA.PLAYER_RADIUS + 14) {
          f.sharpenCd = 8.0;
          f.sharpenTimer = 3.5;
          eng.effects.push({ id: eng.nextEntityId++, kind: 'ring', x: obs.cx, y: obs.cy, radius: obs.radius + 12, color: '#0284c7', t: 0.35, maxT: 0.35 });
          eng.effects.push({ id: eng.nextEntityId++, kind: 'text', x: f.x, y: f.y - 24, color: '#0369a1', text: '✏️ ЗАТОЧЕН! +УРОН', t: 0.9, maxT: 0.9 });
          eng.events.push({ kind: 'dodge', playerId: f.id });
          break;
        }
      }
    }
  }
}

module.exports = { damageEraser, stepMapFeatures };
