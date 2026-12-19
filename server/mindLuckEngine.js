'use strict';

const Shared = require('../shared/constants');
const { MIND_CFG, MIND_ROUND_TYPES, clamp, shuffleArray, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders } = Shared;

const ROUND_ORDER = ['beauty', 'heist', 'deck', 'beauty', 'heist', 'deck'];
const FULL_DECK = [2, 3, 4, 5, 6, 7, 8, 9, 10];

class MindLuckEngine {
  constructor(opts = {}) {
    this.totalRounds = clamp(Number(opts.roundsTotal) || MIND_CFG.TOTAL_ROUNDS, 3, 9);
    this.round = 1;
    this.phase = 'PICK';
    this.phaseTimer = MIND_CFG.PICK_SEC;
    this.players = [];
    this.events = [];
    this.roundType = ROUND_ORDER[0];
    this.openCards = [];
    this.secretTarget = null;
    this.secretLucky = 0;
    this.revealSummary = '';
    this.tieLoserId = null;
    this.tieRolls = null;
  }

  initMatch(participants) {
    this.players = participants.map((p, i) => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
      isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
      idx: i, stars: MIND_CFG.START_STARS,
      choice: null, locked: false, lastDelta: 0, lastLabel: '', diceVal: 0
    }));
    this.round = 1;
    this.setupRound();
  }

  setupRound() {
    this.roundType = ROUND_ORDER[(this.round - 1) % ROUND_ORDER.length];
    this.phase = 'PICK';
    this.phaseTimer = MIND_CFG.PICK_SEC;
    this.revealSummary = '';
    this.secretTarget = null;
    this.players.forEach(p => { p.choice = null; p.locked = false; p.lastDelta = 0; p.lastLabel = ''; });

    if (this.roundType === 'beauty') {
      this.secretLucky = Math.floor(Math.random() * 101);
      this.openCards = [];
    } else if (this.roundType === 'deck') {
      const sh = shuffleArray(FULL_DECK);
      this.openCards = sh.slice(0, 5).sort((a, b) => a - b);
      this.hiddenPool = sh.slice(5);
      this.secretDraw = this.hiddenPool[0];
    } else {
      this.openCards = [];
    }
    this.events.push({ type: 'turn_start' });
  }

  setInput(id, inp) {
    if (this.phase !== 'PICK' || !inp || typeof inp !== 'object') return;
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    if (this.roundType === 'beauty') {
      const raw = inp.val;
      const val = (raw !== null && raw !== '' && typeof raw !== 'boolean' && Number.isFinite(Number(raw)))
        ? clamp(Math.round(Number(raw)), 0, 100) : 35;
      p.choice = { val, mode: inp.mode === 'lucky' ? 'lucky' : 'calc' };
    } else if (this.roundType === 'heist') {
      if (!['split', 'steal', 'lucky'].includes(inp.act)) return;
      p.choice = { act: inp.act };
    } else {
      if (inp.bet === 'exact') {
        const ex = Number(inp.exact);
        const rem = FULL_DECK.filter(c => !this.openCards.includes(c));
        if (!Number.isInteger(ex) || !rem.includes(ex)) return;
        p.choice = { bet: 'exact', exact: ex };
      } else if (inp.bet === 'low' || inp.bet === 'high') {
        p.choice = { bet: inp.bet };
      } else return;
    }
    p.locked = Boolean(inp.lock !== false);
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  _pickBotChoices() {
    this.players.forEach(p => {
      if (p.choice !== null && p.locked) return;
      if (this.roundType === 'beauty') {
        p.choice = Math.random() < 0.3 ? { val: Math.floor(Math.random() * 101), mode: 'lucky' } : { val: clamp(Math.round(24 + Math.random() * 18), 0, 100), mode: 'calc' };
      } else if (this.roundType === 'heist') {
        const opts = ['split', 'steal', 'lucky'];
        p.choice = { act: opts[Math.floor(Math.random() * opts.length)] };
      } else {
        const rem = FULL_DECK.filter(c => !this.openCards.includes(c));
        const lows = rem.filter(c => c <= 5).length, highs = rem.filter(c => c >= 7).length;
        if (Math.random() < 0.25) p.choice = { bet: 'exact', exact: rem[Math.floor(Math.random() * rem.length)] };
        else p.choice = { bet: lows >= highs ? 'low' : 'high' };
      }
      p.locked = true;
    });
  }

  _resolveRound() {
    this._pickBotChoices();
    this.phase = 'REVEAL';
    this.phaseTimer = MIND_CFG.REVEAL_SEC;
    const mult = this.round === this.totalRounds ? 2 : 1;

    if (this.roundType === 'beauty') {
      const vals = this.players.map(p => clamp(Math.round(p.choice && p.choice.val !== null && p.choice.val !== '' && typeof p.choice.val !== 'boolean' && Number.isFinite(Number(p.choice.val)) ? Number(p.choice.val) : 35), 0, 100));
      const avg = vals.reduce((s, v) => s + v, 0) / Math.max(1, vals.length);
      const target = Number((avg * 0.8).toFixed(1));
      this.secretTarget = target;
      const counts = new Map();
      vals.forEach(v => counts.set(v, (counts.get(v) || 0) + 1));
      let bestDist = Infinity;
      this.players.forEach((p, idx) => {
        const v = vals[idx];
        p.lastLabel = `${v}`;
        if (counts.get(v) === 1 && Math.abs(v - target) < bestDist) bestDist = Math.abs(v - target);
      });
      this.players.forEach((p, idx) => {
        const v = vals[idx];
        let d = 0;
        if (counts.get(v) > 1 && this.players.length > 2) { d -= 2; p.lastLabel += ' (дубль!)'; }
        else if (Math.abs(Math.abs(v - target) - bestDist) < 0.05) { d += 6; p.lastLabel += ' (+УМ!)'; }
        if (Math.abs(v - this.secretLucky) <= 4) { d += 8; p.lastLabel += ' (+ДЖЕКПОТ!)'; }
        p.lastDelta = d * mult; p.stars = Math.max(0, p.stars + p.lastDelta);
      });
      this.revealSummary = `Цель 0.8x = ${target} · Тайное лаки-число: ${this.secretLucky}`;
    } else if (this.roundType === 'heist') {
      const splitters = this.players.filter(p => (p.choice && p.choice.act) === 'split');
      const thieves = this.players.filter(p => (p.choice && p.choice.act) === 'steal');
      const luckies = this.players.filter(p => (p.choice && p.choice.act) === 'lucky');
      splitters.forEach(p => {
        const gain = thieves.length === 1 ? -1 : (splitters.length > 0 ? Math.max(2, Math.round(10 / splitters.length)) : 3);
        p.lastDelta = gain * mult; p.lastLabel = `Союз (${p.lastDelta >= 0 ? '+' : ''}${p.lastDelta})`;
        p.stars = Math.max(0, p.stars + p.lastDelta);
      });
      thieves.forEach(p => {
        const gain = thieves.length === 1 ? 9 : -3;
        p.lastDelta = gain * mult; p.lastLabel = thieves.length === 1 ? `Один вор! (+${p.lastDelta})` : `Жадность (${p.lastDelta})`;
        p.stars = Math.max(0, p.stars + p.lastDelta);
      });
      luckies.forEach(p => {
        const roll = Math.random();
        const gain = roll < 0.25 ? 13 : (roll < 0.7 ? 4 : -2);
        p.lastDelta = gain * mult; p.lastLabel = gain >= 10 ? `СЕЙФ КУШ! (+${p.lastDelta})` : `Сейф (${p.lastDelta >= 0 ? '+' : ''}${p.lastDelta})`;
        p.stars = Math.max(0, p.stars + p.lastDelta);
      });
      this.secretTarget = thieves.length;
      this.revealSummary = `В мире: ${splitters.length} · Воров: ${thieves.length} · В сейфе: ${luckies.length}`;
    } else {
      const card = this.secretDraw;
      this.secretTarget = card;
      this.players.forEach(p => {
        const ch = p.choice || {};
        let gain = 0;
        if (ch.bet === 'exact' && FULL_DECK.includes(Number(ch.exact)) && !this.openCards.includes(Number(ch.exact))) {
          gain = Number(ch.exact) === card ? 13 : (Math.abs(Number(ch.exact) - card) === 1 ? 2 : -2);
          p.lastLabel = `Точно ${ch.exact}: ${gain >= 0 ? '+' : ''}${gain * mult}`;
        } else {
          const ok = (ch.bet === 'low' && card <= 5) || (ch.bet === 'high' && card >= 7);
          gain = ok ? 5 : -2;
          p.lastLabel = `${ch.bet === 'low' ? '<=5' : '>=7'}: ${gain >= 0 ? '+' : ''}${gain * mult}`;
        }
        p.lastDelta = gain * mult; p.stars = Math.max(0, p.stars + p.lastDelta);
      });
      this.revealSummary = `Скрытая карта из колоды была: [${card}]!`;
    }
    this.events.push({ type: 'chest_open' });
  }

  step(dt) {
    this.events = [];
    if (this.phase === 'FINISHED') return;
    this.phaseTimer -= dt;
    if (this.phase === 'PICK') {
      if (this.players.filter(p => !p.isBot && !p.disconnected).every(p => p.locked) && this.phaseTimer > 0.6) {
        this.phaseTimer = Math.min(this.phaseTimer, 0.5);
      }
      if (this.phaseTimer <= 0) this._resolveRound();
    } else if (this.phase === 'REVEAL' && this.phaseTimer <= 0) {
      if (this.round < this.totalRounds) { this.round++; this.setupRound(); }
      else this._startTieOrFinish();
    } else if (this.phase === 'TIEBREAKER' && this.phaseTimer <= 0) {
      this.phase = 'FINISHED';
    }
  }

  _startTieOrFinish() {
    const contenders = resolveLoserContenders(this.players, true);
    const minS = Math.min(...contenders.map(p => p.stars));
    const tied = contenders.filter(p => p.stars === minS);
    if (tied.length <= 1) { this.phase = 'FINISHED'; return; }
    this.phase = 'TIEBREAKER';
    this.phaseTimer = MIND_CFG.TIE_SEC;
    const pool = pickUniqueDrawPool(tied.length);
    this.tieRolls = {};
    let low = Infinity;
    tied.forEach((p, idx) => { p.diceVal = pool[idx]; this.tieRolls[p.id] = pool[idx]; if (pool[idx] < low) { low = pool[idx]; this.tieLoserId = p.id; } });
    this.revealSummary = 'Ничья на дне — рассудил случайный жребий!';
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars * 100 + (p.diceVal || 0), this.tieLoserId);
  }

  getSnapshot(viewerId = null) {
    const contenders = new Set(resolveLoserContenders(this.players, true).map(p => p.id));
    const meta = MIND_ROUND_TYPES[this.roundType] || MIND_ROUND_TYPES.beauty;
    return {
      mode: 'mind_luck', round: this.round, roundsTotal: this.totalRounds,
      phase: this.phase, phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      roundType: this.roundType, roundName: meta.name, roundRule: meta.rule,
      openCards: this.openCards,
      secretTarget: this.phase === 'REVEAL' ? this.secretTarget : null,
      revealSummary: this.revealSummary, tieLoserId: this.tieLoserId,
      players: this.players.map(p => {
        const show = this.phase !== 'PICK' || (viewerId !== null && p.id === viewerId);
        return {
          id: p.id, name: p.name, color: p.color, isBot: p.isBot, inContention: contenders.has(p.id),
          stars: p.stars, locked: p.locked, choice: show ? p.choice : null,
          lastDelta: p.lastDelta, lastLabel: p.lastLabel, diceVal: p.diceVal
        };
      }),
      events: this.events
    };
  }
}

module.exports = { MindLuckEngine };
