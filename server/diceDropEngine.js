'use strict';

const Shared = require('../shared/constants');
const { DICE_DROP_CFG, clamp, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders } = Shared;
const { triggerDieSlamEvent, stepWorldEntities } = require('./diceDropEvents');

const randInt = n => Math.floor(Math.random() * n);
const randRange = (a, b) => a + Math.random() * (b - a);

class DiceDropEngine {
  constructor(opts = {}) {
    this.timeLeft = clamp(Number(opts.durationSec) || DICE_DROP_CFG.MATCH_SEC, 25, 120);
    this.phase = 'LIVE';
    this.players = [];
    this.monsters = [];
    this.hazards = [];
    this.pickups = [];
    this.holes = [];
    this.inkTiles = [];
    this.events = [];
    this.banner = 'Уворачивайся от кубика и собирай звёзды!';
    this.dropCount = 0;
    this.tieLoserId = null;
    this.tieRolls = null;
    this.tieTimer = 0;
    this.die = this.makeNextDie();
    this.pickupTimer = 1.2;
    this.targetFace = this.die.targetFace;
  }

  makeNextDie() {
    const tf = 1 + randInt(6);
    const speedF = this.timeLeft < 20 ? 0.78 : 1.0;
    const gx = this.players.length && Math.random() < 0.55
      ? clamp(Math.floor(this.players[randInt(this.players.length)].gx) - 1, 0, DICE_DROP_CFG.COLS - 2)
      : randInt(DICE_DROP_CFG.COLS - 1);
    const gy = this.players.length && Math.random() < 0.55
      ? clamp(Math.floor(this.players[randInt(this.players.length)].gy) - 1, 0, DICE_DROP_CFG.ROWS - 2)
      : randInt(DICE_DROP_CFG.ROWS - 1);
    this.targetFace = tf;
    return {
      gx, gy, w: 2, h: 2, state: 'TELEGRAPH',
      timer: DICE_DROP_CFG.TELEGRAPH_SEC * speedF,
      z: 6.2, face: null, targetFace: tf,
      rollA: randRange(0, Math.PI * 2), rollB: randRange(0, Math.PI * 2), rollC: randRange(0, Math.PI * 2)
    };
  }

  initMatch(participants) {
    const n = participants.length;
    this.players = participants.map((p, i) => {
      const ang = (i / Math.max(1, n)) * Math.PI * 2;
      return {
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
        isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
        gx: clamp(DICE_DROP_CFG.COLS * 0.5 + Math.cos(ang) * 1.9, 0.7, DICE_DROP_CFG.COLS - 0.7),
        gy: clamp(DICE_DROP_CFG.ROWS * 0.5 + Math.sin(ang) * 1.4, 0.7, DICE_DROP_CFG.ROWS - 0.7),
        vx: 0, vy: 0, stars: DICE_DROP_CFG.START_STARS,
        crushedT: 0, invulnT: 0.8, dashT: 0, dashCd: 0, boostT: 0,
        input: { moveX: 0, moveY: 0, dash: false },
        botTargetT: 0, botTx: 3.5, botTy: 2.5
      };
    });
    this.spawnPickup(3);
  }

  spawnPickup(count = 1) {
    for (let i = 0; i < count && this.pickups.length < 7; i++) {
      this.pickups.push({
        id: `st_${Math.random().toString(36).slice(2, 7)}`,
        gx: randRange(0.55, DICE_DROP_CFG.COLS - 0.55),
        gy: randRange(0.55, DICE_DROP_CFG.ROWS - 0.55),
        val: Math.random() < 0.25 ? 2 : 1, t: 0
      });
    }
  }

  setInput(playerId, input) {
    const p = this.players.find(x => x.id === playerId);
    if (!p || !input) return;
    const prev = p.input || {};
    p.input = {
      moveX: clamp(Number(input.moveX) || 0, -1, 1),
      moveY: clamp(Number(input.moveY) || 0, -1, 1),
      dash: Boolean(prev.dash || input.dash)
    };
  }

  markDisconnected(playerId) {
    const p = this.players.find(x => x.id === playerId);
    if (p) p.disconnected = true;
  }

  hurtPlayer(p, loss, pushX, pushY, crushSec = 0) {
    if (p.invulnT > 0 || p.dashT > 0) return false;
    p.stars = Math.max(0, p.stars - loss);
    p.invulnT = 1.05;
    if (crushSec > 0) p.crushedT = Math.max(p.crushedT, crushSec);
    p.vx += pushX; p.vy += pushY;
    return true;
  }

  triggerDieSlam() { triggerDieSlamEvent(this); }

  updateBotInput(p, dt) {
    p.botTargetT -= dt;
    if (p.botTargetT <= 0) {
      p.botTargetT = 0.25 + Math.random() * 0.25;
      const d = this.die;
      const inZone = p.gx >= d.gx - 0.3 && p.gx <= d.gx + 2.3 && p.gy >= d.gy - 0.3 && p.gy <= d.gy + 2.3;
      if (inZone) {
        p.botTx = d.gx < 2.5 ? 5.6 : 1.3;
        p.botTy = d.gy < 2 ? 4.1 : 0.9;
        if (p.dashCd <= 0 && d.timer < 0.75) p.input.dash = true;
      } else if (this.pickups.length) {
        p.botTx = this.pickups[0].gx; p.botTy = this.pickups[0].gy;
      } else {
        p.botTx = randRange(1, DICE_DROP_CFG.COLS - 1); p.botTy = randRange(1, DICE_DROP_CFG.ROWS - 1);
      }
    }
    const dx = p.botTx - p.gx, dy = p.botTy - p.gy;
    const dist = Math.hypot(dx, dy);
    p.input.moveX = dist > 0.15 ? dx / dist : 0;
    p.input.moveY = dist > 0.15 ? dy / dist : 0;
  }

  stepPlayers(dt) {
    this.players.forEach(p => {
      if (p.invulnT > 0) p.invulnT = Math.max(0, p.invulnT - dt);
      if (p.crushedT > 0) p.crushedT = Math.max(0, p.crushedT - dt);
      if (p.dashT > 0) p.dashT = Math.max(0, p.dashT - dt);
      if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
      if (p.boostT > 0) p.boostT = Math.max(0, p.boostT - dt);
      if (p.isBot || p.disconnected) this.updateBotInput(p, dt);

      if (p.input.dash && p.dashCd <= 0 && p.crushedT <= 0) {
        p.dashT = DICE_DROP_CFG.DASH_DUR; p.dashCd = DICE_DROP_CFG.DASH_CD;
      }
      p.input.dash = false;

      const onInk = this.inkTiles.some(t => Math.floor(p.gx) === t.gx && Math.floor(p.gy) === t.gy);
      const speedMult = (p.crushedT > 0 ? 0.35 : 1) * (p.boostT > 0 ? 1.38 : 1);
      const spd = (p.dashT > 0 ? DICE_DROP_CFG.DASH_SPEED : DICE_DROP_CFG.PLAYER_SPEED) * speedMult;
      const len = Math.hypot(p.input.moveX, p.input.moveY);
      const mx = len > 0.05 ? (p.input.moveX / len) * spd : 0;
      const my = len > 0.05 ? (p.input.moveY / len) * spd : 0;
      const blend = onInk ? 2.5 : 14;
      p.vx += (mx - p.vx) * Math.min(1, blend * dt);
      p.vy += (my - p.vy) * Math.min(1, blend * dt);
      p.gx = clamp(p.gx + p.vx * dt, 0.25, DICE_DROP_CFG.COLS - 0.25);
      p.gy = clamp(p.gy + p.vy * dt, 0.25, DICE_DROP_CFG.ROWS - 0.25);

      for (let i = this.pickups.length - 1; i >= 0; i--) {
        if (Math.hypot(p.gx - this.pickups[i].gx, p.gy - this.pickups[i].gy) <= 0.5) {
          p.stars += this.pickups[i].val;
          this.pickups.splice(i, 1);
          this.events.push({ type: 'pickup', playerId: p.id, x: 560, y: 360 });
        }
      }
      const inHole = this.holes.some(h => h.warnT <= 0 && Math.floor(p.gx) === h.gx && Math.floor(p.gy) === h.gy);
      if (inHole && this.hurtPlayer(p, 2, 0, 0, 0.5)) {
        p.gx = DICE_DROP_CFG.COLS * 0.5; p.gy = DICE_DROP_CFG.ROWS * 0.5;
        p.vx = 0; p.vy = 0;
        this.events.push({ type: 'snake', playerId: p.id, x: 560, y: 360 });
      }
    });
  }

  step(dt) {
    this.events = [];
    if (this.phase === 'FINISHED') return;
    if (this.phase === 'TIEBREAKER') {
      this.tieTimer -= dt;
      if (this.tieTimer <= 0) this.phase = 'FINISHED';
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.pickupTimer -= dt;
    if (this.pickupTimer <= 0) { this.pickupTimer = 2.4; this.spawnPickup(1); }

    const d = this.die;
    d.timer -= dt;
    if (d.state === 'TELEGRAPH') {
      const prog = clamp(1 - d.timer / DICE_DROP_CFG.TELEGRAPH_SEC, 0, 1);
      d.z = (1 - prog * prog) * 6.2;
      d.rollA += dt * 7.8; d.rollB += dt * 5.9; d.rollC = (d.rollC || 0) + dt * 4.4;
      d.face = null;
      if (d.timer <= 0) { d.face = d.targetFace; triggerDieSlamEvent(this); }
    } else {
      d.z = 0;
      if (d.timer <= 0) this.die = this.makeNextDie();
    }

    this.stepPlayers(dt);
    stepWorldEntities(this, dt);
    if (this.timeLeft <= 0) this.startTieOrFinish();
  }

  startTieOrFinish() {
    const contenders = resolveLoserContenders(this.players, true);
    const minS = Math.min(...contenders.map(p => p.stars));
    const tied = contenders.filter(p => p.stars === minS);
    if (tied.length <= 1) { this.phase = 'FINISHED'; return; }
    this.phase = 'TIEBREAKER';
    this.tieTimer = DICE_DROP_CFG.TIE_SEC;
    const pool = pickUniqueDrawPool(tied.length);
    this.tieRolls = {};
    let lowScore = Infinity;
    tied.forEach((p, idx) => {
      this.tieRolls[p.id] = pool[idx];
      if (pool[idx] < lowScore) { lowScore = pool[idx]; this.tieLoserId = p.id; }
    });
    const lp = this.players.find(p => p.id === this.tieLoserId);
    this.banner = `Кубик судьбы рассудил ничью: ${lp ? lp.name : ''} (${lowScore})!`;
    this.events.push({ type: 'dice_roll' });
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars, this.tieLoserId);
  }

  getSnapshot() {
    const contenders = resolveLoserContenders(this.players, true);
    const cIds = new Set(contenders.map(p => p.id));
    return {
      mode: 'dice_drop', phase: this.phase,
      timeLeft: Math.max(0, Number(this.timeLeft.toFixed(1))),
      dropCount: this.dropCount, banner: this.banner,
      die: { gx: this.die.gx, gy: this.die.gy, w: this.die.w, h: this.die.h, state: this.die.state, timer: this.die.timer, z: this.die.z, face: this.die.state === 'LANDED' ? this.die.face : null, rollA: this.die.rollA, rollB: this.die.rollB, rollC: this.die.rollC || 0 },
      holes: this.holes, inkTiles: this.inkTiles,
      monsters: this.monsters, hazards: this.hazards, pickups: this.pickups,
      tieRolls: this.tieRolls, tieLoserId: this.tieLoserId,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
        isBot: p.isBot, inContention: cIds.has(p.id),
        gx: Number(p.gx.toFixed(2)), gy: Number(p.gy.toFixed(2)),
        stars: p.stars, crushedT: p.crushedT, dashT: p.dashT, dashCd: p.dashCd, boostT: p.boostT
      })),
      events: this.events
    };
  }
}

module.exports = { DiceDropEngine };
