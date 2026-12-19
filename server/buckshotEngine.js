'use strict';

const Shared = require('../shared/constants');
const {
  BUCKSHOT_CFG, BUCKSHOT_ITEMS, BUCKSHOT_ITEM_IDS,
  clamp, shuffleArray, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders
} = Shared;
const { refillChamber, applyItemAction, resolveShotAction, runBotTurn } = require('./buckshotLogic');

const randInt = n => Math.floor(Math.random() * n);
const seatPos = (i, n) => {
  const a = -Math.PI * 0.5 + (i / Math.max(1, n)) * Math.PI * 2;
  return { x: Math.round(560 + Math.cos(a) * 335), y: Math.round(355 + Math.sin(a) * 188), angle: a };
};

class BuckshotEngine {
  constructor(opts = {}) {
    this.chambersTotal = clamp(Number(opts.roundsTotal) || BUCKSHOT_CFG.TOTAL_CHAMBERS, 2, 5);
    this.chamberRound = 1;
    this.phase = 'CHAMBER_INTRO';
    this.phaseTimer = BUCKSHOT_CFG.CHAMBER_INTRO_SEC;
    this.players = [];
    this.events = [];
    this.chamber = [];
    this.chamberInitialLive = 0;
    this.chamberInitialBlank = 0;
    this.discarded = [];
    this.turnIdx = 0;
    this.turnSeq = 0;
    this.actionSeq = 0;
    this.sawed = false;
    this.peekedById = null;
    this.peekedShell = null;
    this.pendingKeepTurn = false;
    this.lastAction = { kind: 'reload', actorId: null, targetId: null, result: 'load', dmg: 0, text: 'Заряжаем барабан!' };
    this.banner = 'Камера 1: заряжаем боевые и холостые!';
    this.tieLoserId = null;
    this.tieRolls = null;
    this.tiePool = null;
    this.finishDelay = 0;
  }

  initMatch(participants) {
    const n = participants.length;
    this.players = participants.map((p, i) => {
      const sp = seatPos(i, n);
      return {
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
        isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
        seatIdx: i, x: sp.x, y: sp.y, angle: sp.angle,
        hp: BUCKSHOT_CFG.MAX_HP, maxHp: BUCKSHOT_CFG.MAX_HP,
        stars: 5, ko: false, cuffed: false, items: [],
        bluffClaim: null, botThinkAt: 0, pendingAction: null
      };
    });
    this.chamberRound = 1;
    this.loadChamber(true);
  }

  loadChamber(grantItems = true) {
    const minShells = Math.max(4, Math.min(8, this.players.length + 2));
    const total = minShells + randInt(Math.max(1, BUCKSHOT_CFG.MAX_SHELLS - minShells + 1));
    const liveCount = clamp(Math.floor(total * (0.35 + Math.random() * 0.3)), 1, total - 1);
    const blankCount = total - liveCount;
    const raw = [];
    for (let i = 0; i < liveCount; i++) raw.push('live');
    for (let i = 0; i < blankCount; i++) raw.push('blank');
    this.chamber = shuffleArray(raw);
    this.chamberInitialLive = liveCount;
    this.chamberInitialBlank = blankCount;
    this.discarded = [];
    this.sawed = false;
    this.peekedById = null;
    this.peekedShell = null;
    this.players.forEach(p => {
      if (p.ko) { p.hp = BUCKSHOT_CFG.MAX_HP; p.ko = false; p.cuffed = false; }
      p.bluffClaim = null;
      if (grantItems) {
        const give = p.items.length === 0 ? 2 : 1;
        for (let k = 0; k < give && p.items.length < BUCKSHOT_CFG.MAX_ITEMS; k++) {
          p.items.push(BUCKSHOT_ITEM_IDS[randInt(BUCKSHOT_ITEM_IDS.length)]);
        }
      }
    });
    this.phase = 'CHAMBER_INTRO';
    this.phaseTimer = BUCKSHOT_CFG.CHAMBER_INTRO_SEC;
    this.banner = `Камера ${this.chamberRound}/${this.chambersTotal}: ${liveCount} боевых, ${blankCount} холостых`;
    this.events.push({ type: 'chamber_click' });
  }

  getActiveActor() { return this.players[this.turnIdx] || this.players[0]; }
  alivePlayers() { return this.players.filter(p => !p.ko && p.hp > 0); }
  applyItem(actor, slotIdx, targetId) { return applyItemAction(this, actor, slotIdx, targetId); }
  resolveShot(actor, targetId) { return resolveShotAction(this, actor, targetId); }

  setInput(playerId, input) {
    if (!input || this.phase === 'FINISHED') return;
    const p = this.players.find(x => x.id === playerId);
    if (!p) return;
    if (input.action === 'bluff' && (input.claim === 'live' || input.claim === 'blank' || input.claim === null)) {
      if (p.ko || p.disconnected) return;
      const now = Date.now();
      if (now - (p._lastBluffAt || 0) < 400) return;
      p._lastBluffAt = now;
      p.bluffClaim = input.claim;
      return;
    }
    if (this.phase !== 'TURN_DECIDE') return;
    const cur = this.getActiveActor();
    if (!cur || cur.id !== playerId) return;
    p.pendingAction = input;
  }

  markDisconnected(playerId) {
    const p = this.players.find(x => x.id === playerId);
    if (p) p.disconnected = true;
  }

  pickNextTurn(keepCurrent = false) {
    const alive = this.alivePlayers();
    if (alive.length <= 1) return false;
    if (keepCurrent && !this.getActiveActor().ko) return true;
    const n = this.players.length;
    for (let step = 1; step <= n * 2; step++) {
      const idx = (this.turnIdx + step) % n;
      const cand = this.players[idx];
      if (cand.ko || cand.hp <= 0) continue;
      if (cand.cuffed) { cand.cuffed = false; continue; }
      this.turnIdx = idx;
      return true;
    }
    return true;
  }

  startTurn() {
    this.phase = 'TURN_DECIDE';
    this.phaseTimer = BUCKSHOT_CFG.TURN_SEC;
    this.turnSeq++;
    const actor = this.getActiveActor();
    actor.pendingAction = null;
    actor.botThinkAt = 0.8 + Math.random() * 0.7;
    this.banner = `Ход: ${actor.name} — выстрел или предмет!`;
  }

  step(dt) {
    this.events = [];
    if (this.phase === 'FINISHED') return;
    if (this.finishDelay > 0) { this.finishDelay -= dt; if (this.finishDelay <= 0) this.phase = 'FINISHED'; return; }
    this.phaseTimer -= dt;

    if (this.phase === 'CHAMBER_INTRO') { if (this.phaseTimer <= 0) this.startTurn(); return; }
    if (this.phase === 'TURN_DECIDE') {
      const actor = this.getActiveActor();
      if (actor.pendingAction) {
        const act = actor.pendingAction; actor.pendingAction = null;
        if (act.action === 'use_item') applyItemAction(this, actor, act.slot, act.targetId);
        else resolveShotAction(this, actor, act.targetId);
        return;
      }
      if ((actor.isBot || actor.disconnected) && actor.botThinkAt > 0) {
        actor.botThinkAt -= dt;
        if (actor.botThinkAt <= 0) {
          if (!runBotTurn(this, actor)) actor.botThinkAt = 0.65;
          return;
        }
      }
      if (this.phaseTimer <= 0) {
        const opps = this.alivePlayers().filter(o => o.id !== actor.id);
        const pick = Math.random() < 0.4 ? actor : (opps[randInt(opps.length)] || actor);
        resolveShotAction(this, actor, pick.id);
      }
      return;
    }
    if (this.phase === 'RESOLVE' && this.phaseTimer <= 0) {
      const alive = this.alivePlayers();
      if (alive.length <= 1) {
        if (alive[0]) alive[0].stars += 3;
        if (this.chamberRound >= this.chambersTotal) { this.startTieOrFinish(); return; }
        this.chamberRound++;
        this.turnIdx = (this.turnIdx + 1) % this.players.length;
        this.loadChamber(true);
        return;
      }
      if (this.chamber.length === 0) refillChamber(this);
      this.pickNextTurn(Boolean(this.pendingKeepTurn));
      this.startTurn();
      return;
    }
    if (this.phase === 'TIEBREAKER' && this.phaseTimer <= 0) this.finishDelay = 0.35;
  }

  startTieOrFinish() {
    const contenders = resolveLoserContenders(this.players, true);
    const minS = Math.min(...contenders.map(p => p.stars));
    const tied = contenders.filter(p => p.stars === minS);
    if (tied.length <= 1) { this.finishDelay = 0.4; return; }
    this.phase = 'TIEBREAKER';
    this.phaseTimer = BUCKSHOT_CFG.TIE_SEC;
    this.tiePool = pickUniqueDrawPool(tied.length);
    this.tieRolls = {};
    let lowScore = Infinity;
    tied.forEach((p, idx) => {
      const r = this.tiePool[idx];
      this.tieRolls[p.id] = r;
      if (r < lowScore) { lowScore = r; this.tieLoserId = p.id; }
    });
    const loser = this.players.find(p => p.id === this.tieLoserId);
    this.banner = `Перестрелка судьбы: ${loser ? loser.name : ''} (${lowScore})!`;
    this.events.push({ type: 'dice_roll' });
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars, this.tieLoserId);
  }

  getSnapshot(viewerId = null) {
    const contenders = resolveLoserContenders(this.players, true);
    const contenderIds = new Set(contenders.map(p => p.id));
    const actor = this.getActiveActor();
    const liveLeft = this.chamber.filter(s => s === 'live').length;
    return {
      mode: 'buckshot',
      round: this.chamberRound, roundsTotal: this.chambersTotal,
      phase: this.phase, phaseTimer: Math.max(0, Number(this.phaseTimer.toFixed(2))),
      activeId: actor ? actor.id : null, turnSeq: this.turnSeq, actionSeq: this.actionSeq,
      sawed: this.sawed, liveLeft, blankLeft: this.chamber.length - liveLeft,
      chamberTotal: this.chamber.length,
      initialLive: this.chamberInitialLive, initialBlank: this.chamberInitialBlank,
      discarded: this.discarded,
      peekShell: (viewerId && viewerId === this.peekedById) ? this.peekedShell : null,
      peekActiveBy: this.peekedById, lastAction: this.lastAction, banner: this.banner,
      tieRolls: this.tieRolls, tieLoserId: this.tieLoserId,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
        isBot: p.isBot, inContention: contenderIds.has(p.id),
        x: p.x, y: p.y, angle: p.angle, hp: p.hp, maxHp: p.maxHp,
        stars: p.stars, ko: p.ko, cuffed: p.cuffed,
        bluffClaim: p.bluffClaim, items: [...p.items]
      })),
      events: this.events
    };
  }
}

module.exports = { BuckshotEngine, BUCKSHOT_ITEMS };
