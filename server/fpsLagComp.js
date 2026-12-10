'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST } = Shared;

class FpsLagComp {
  constructor(maxSlots = 16) {
    this.maxSlots = maxSlots;
    this.frames = [];
  }

  clear() {
    this.frames.length = 0;
  }

  record(serverMs, players) {
    const poses = new Map();
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (!p.alive) continue;
      poses.set(p.id, {
        x: p.x,
        y: p.y,
        z: p.z || 0,
        crouch: Boolean(p.crouch)
      });
    }
    this.frames.push({ ts: serverMs, poses });
    if (this.frames.length > this.maxSlots) this.frames.shift();
  }

  computeRewindMs(rttMs) {
    const raw = Math.round((Number(rttMs) || 0) * 0.5 + FPS_CONST.INTERP_DELAY_MS);
    return Math.max(0, Math.min(FPS_CONST.MAX_LAG_COMP_MS, raw));
  }

  sampleRewoundTargets(shooter, currentServerMs, currentPlayers) {
    const rewindMs = shooter.isBot ? 0 : this.computeRewindMs(shooter.rttMs);
    const enemies = [];
    const targetTs = currentServerMs - rewindMs;

    if (rewindMs <= 8 || this.frames.length === 0) {
      for (const p of currentPlayers) {
        if (p.alive && p.team !== shooter.team) {
          enemies.push({ p, x: p.x, y: p.y, z: p.z || 0, crouch: Boolean(p.crouch) });
        }
      }
      return enemies;
    }

    let a = this.frames[0];
    let b = this.frames[this.frames.length - 1];
    for (let i = 0; i < this.frames.length - 1; i++) {
      if (this.frames[i].ts <= targetTs && this.frames[i + 1].ts >= targetTs) {
        a = this.frames[i];
        b = this.frames[i + 1];
        break;
      }
    }
    if (targetTs <= this.frames[0].ts) { a = this.frames[0]; b = a; }
    else if (targetTs >= b.ts) { a = b; }

    const span = Math.max(1, b.ts - a.ts);
    const alpha = a === b ? 0 : Math.max(0, Math.min(1, (targetTs - a.ts) / span));

    for (const p of currentPlayers) {
      if (!p.alive || p.team === shooter.team) continue;
      const pa = a.poses.get(p.id);
      const pb = b.poses.get(p.id);
      if (!pa || !pb || Math.hypot(pb.x - pa.x, pb.y - pa.y) > 128) {
        enemies.push({ p, x: p.x, y: p.y, z: p.z || 0, crouch: Boolean(p.crouch) });
      } else {
        enemies.push({
          p,
          x: pa.x + (pb.x - pa.x) * alpha,
          y: pa.y + (pb.y - pa.y) * alpha,
          z: pa.z + (pb.z - pa.z) * alpha,
          crouch: alpha >= 0.5 ? pb.crouch : pa.crouch
        });
      }
    }
    return enemies;
  }
}

module.exports = { FpsLagComp };
