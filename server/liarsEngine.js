'use strict';

const Shared = require('../shared/constants');
const {
  LIARS_CFG, LIARS_CARDS, LIARS_TABLE_TYPES, buildLiarsDeck, evaluateLiarsPlay,
  sortRankedContenders
} = Shared;
const { pickLiarsBotMove } = require('./liarsBot');

const randInt = n => Math.floor(Math.random() * n);
const seatPos = (i, n) => {
  const a = -Math.PI * 0.5 + (i / Math.max(1, n)) * Math.PI * 2;
  return { x: Math.round(560 + Math.cos(a) * 345), y: Math.round(312 + Math.sin(a) * 165), angle: a };
};

class LiarsBarEngine {
  constructor(opts = {}) {
    this.variant = opts.variant === 'classic' ? 'classic' : 'first_death';
    this.round = 1;
    this.phase = 'ROUND_INTRO';
    this.phaseTimer = LIARS_CFG.INTRO_SEC;
    this.tableCard = 'ace';
    this.pileCount = 0;
    this.lastPlay = null;
    this.playFly = null;
    this.flySeq = 0;
    this.revealInfo = null;
    this.rouletteTargets = [];
    this.rouletteReason = 'lie';
    this.rouletteFired = false;
    this.rouletteLog = [];
    this.players = [];
    this.events = [];
    this.turnIdx = 0;
    this.lastStarterIdx = -1;
    this.deathSeq = 0;
    this.banner = 'Раздача колоды!';
  }

  initMatch(participants) {
    const seated = [...participants];
    for (let i = seated.length - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [seated[i], seated[j]] = [seated[j], seated[i]];
    }
    const n = seated.length;
    this.players = seated.map((p, i) => {
      const sp = seatPos(i, n);
      return {
        id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
        seatIdx: i, x: sp.x, y: sp.y, hp: LIARS_CFG.MAX_HP, maxHp: LIARS_CFG.MAX_HP,
        chamberSlot: 0, bulletPos: randInt(LIARS_CFG.CHAMBERS), hand: [], ko: false, deathOrder: 0,
        caughtCount: 0, goodCalls: 0, lastSpeech: '', botThinkAt: 0
      };
    });
    this.round = 1;
    this.lastStarterIdx = -1;
    this.startRound();
  }

  startRound() {
    const deck = buildLiarsDeck(this.players.length);
    this.tableCard = LIARS_TABLE_TYPES[randInt(LIARS_TABLE_TYPES.length)];
    this.pileCount = 0;
    this.lastPlay = null;
    this.playFly = null;
    this.revealInfo = null;
    this.rouletteTargets = [];
    this.rouletteFired = false;
    this.rouletteLog = [];
    let ptr = 0;
    this.players.forEach(p => {
      p.lastSpeech = '';
      p.hand = p.ko ? [] : deck.slice(ptr, ptr + LIARS_CFG.HAND_SIZE);
      if (!p.ko) ptr += LIARS_CFG.HAND_SIZE;
    });
    const starter = this.lastStarterIdx < 0
      ? this.players.findIndex(p => !p.ko && p.hand.length > 0)
      : this._nextTurnHolder(this.lastStarterIdx);
    this.turnIdx = starter >= 0 ? starter : 0;
    this.lastStarterIdx = this.turnIdx;
    this.phase = 'ROUND_INTRO';
    this.phaseTimer = LIARS_CFG.INTRO_SEC;
    const starterName = this.players[this.turnIdx] ? this.players[this.turnIdx].name : '';
    this.banner = `Раунд ${this.round}: карта стола — ${LIARS_CARDS[this.tableCard].name}! Начинает ${starterName}`;
    this.events.push({ type: 'card_shuffle' });
  }

  _nextTurnHolder(fromIdx) {
    const n = this.players.length;
    for (let s = 1; s <= n; s++) {
      const idx = (fromIdx + s) % n;
      if (!this.players[idx].ko && this.players[idx].hand.length > 0) return idx;
    }
    return fromIdx;
  }

  _scheduleBot() {
    const cur = this.players[this.turnIdx];
    if (cur && !cur.ko && (cur.isBot || cur.disconnected)) cur.botThinkAt = 0.85 + Math.random() * 1.05;
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'TURN') return;
    const cur = this.players[this.turnIdx];
    if (!cur || cur.id !== id || cur.ko) return;
    if (msg.action === 'play') this._handlePlayCards(cur, msg.indices);
    else if (msg.action === 'call_liar') this._handleCallLiar(cur);
  }

  _handlePlayCards(actor, rawIndices) {
    const uniq = Array.isArray(rawIndices) ? [...new Set(rawIndices.map(Number).filter(i => Number.isInteger(i) && i >= 0 && i < actor.hand.length))] : [];
    let picked = uniq.slice(0, 3);
    if (!picked.length && actor.hand.length) picked = [0];
    if (!picked.length) return;
    let cards = picked.map(i => actor.hand[i]);
    if (cards.includes('devil') && cards.length > 1) {
      const nonDev = picked.filter((_, idx) => cards[idx] !== 'devil');
      picked = nonDev.length ? nonDev : [picked[cards.indexOf('devil')]];
      cards = picked.map(i => actor.hand[i]);
    }
    const dropSet = new Set(picked);
    actor.hand = actor.hand.filter((_, i) => !dropSet.has(i));
    this.pileCount += cards.length;
    const lbl = LIARS_CARDS[this.tableCard].name;
    actor.lastSpeech = cards.length === 1 ? `Кладу 1 (${lbl})` : `Кладу ${cards.length} (${lbl})`;
    this.lastPlay = { actorId: actor.id, actorName: actor.name, cards, count: cards.length };
    this.playFly = { seq: ++this.flySeq, actorId: actor.id, count: cards.length };
    this.events.push({ type: 'card_flip' });

    const othersWithCards = this.players.filter(p => !p.ko && p.id !== actor.id && p.hand.length > 0);
    if (!othersWithCards.length) {
      let next = null;
      for (let off = 1; off < this.players.length; off++) {
        const c = this.players[(this.turnIdx + off) % this.players.length];
        if (c && !c.ko && c.id !== actor.id) { next = c; break; }
      }
      this._handleCallLiar(next || actor, true);
      return;
    }
    this.turnIdx = this._nextTurnHolder(this.turnIdx);
    this.phaseTimer = LIARS_CFG.TURN_SEC;
    this.banner = `${actor.name} бросил ${cards.length} карт(ы) — ход ${this.players[this.turnIdx].name}`;
    this._scheduleBot();
  }

  _handleCallLiar(accuser, autoShowdown = false) {
    if (!this.lastPlay) return;
    const actor = this.players.find(p => p.id === this.lastPlay.actorId) || accuser;
    const outcome = evaluateLiarsPlay(this.lastPlay.cards, this.tableCard);
    accuser.lastSpeech = autoShowdown ? 'Последнее вскрытие!' : 'ВРЁШЬ!!';
    let targets = [];
    if (outcome === 'devil') {
      targets = this.players.filter(p => !p.ko && p.id !== actor.id);
      if (!targets.length) targets = [accuser];
      actor.lastSpeech = 'ДЬЯВОЛ НА СТОЛЕ!';
      this.events.push({ type: 'devil_laugh' });
    } else if (outcome === 'truth') {
      targets = [accuser];
      this.events.push({ type: 'liar_call' });
    } else {
      targets = [actor];
      actor.caughtCount++;
      if (accuser.id !== actor.id) accuser.goodCalls++;
      this.events.push({ type: 'liar_call' });
    }
    this.revealInfo = {
      actorId: actor.id, actorName: actor.name, accuserId: accuser.id, accuserName: accuser.name,
      cards: this.lastPlay.cards, outcome, targetIds: targets.map(t => t.id)
    };
    this.phase = 'REVEAL';
    this.phaseTimer = LIARS_CFG.REVEAL_SEC;
    this.banner = outcome === 'devil'
      ? `ДЬЯВОЛ от ${actor.name}! Остальные под дулом!`
      : (outcome === 'truth'
        ? `ПРАВДА! ${accuser.name} ошибся и берёт револьвер!`
        : `ПОЙМАН! ${actor.name} соврал и берёт револьвер!`);
  }

  _beginRouletteAim() {
    const rev = this.revealInfo || { targetIds: [], outcome: 'lie' };
    this.rouletteTargets = rev.targetIds || [];
    this.rouletteReason = rev.outcome || 'lie';
    this.rouletteFired = false;
    this.rouletteLog = [];
    this.phase = 'ROULETTE';
    this.phaseTimer = LIARS_CFG.ROULETTE_SEC;
    const tNames = this.rouletteTargets.map(tid => (this.players.find(p => p.id === tid) || {}).name || '?').join(', ');
    this.banner = `Крутим барабан... В прицеле: ${tNames}!`;
    this.events.push({ type: 'revolver_spin' });
  }

  _fireRoulette() {
    this.rouletteFired = true;
    let anyLive = false;
    const batchSeq = this.deathSeq + 1;
    let anyKo = false;
    for (const tid of this.rouletteTargets) {
      const p = this.players.find(x => x.id === tid);
      if (!p || p.ko) continue;
      const live = p.chamberSlot === p.bulletPos;
      p.chamberSlot = (p.chamberSlot + 1) % LIARS_CFG.CHAMBERS;
      if (live) { p.bulletPos = randInt(LIARS_CFG.CHAMBERS); p.chamberSlot = 0; anyLive = true; }
      const dmg = this.rouletteReason === 'devil' ? 1 : (live ? 2 : 1);
      p.hp = Math.max(0, p.hp - dmg);
      if (p.hp <= 0) { p.ko = true; p.deathOrder = batchSeq; anyKo = true; }
      this.rouletteLog.push({ id: p.id, name: p.name, live, dmg, slotAfter: p.chamberSlot, hp: p.hp, ko: p.ko });
    }
    if (anyKo) this.deathSeq = batchSeq;
    this.events.push({ type: anyLive ? 'shot_live' : 'shot_blank' });
    if (this.players.some(p => p.ko)) this.events.push({ type: 'ko' });
    this.banner = this.rouletteLog.map(r => `${r.name}: ${r.live ? 'БАХ!' : 'ЩЁЛК!'} -${r.dmg}HP`).join(' | ') || 'Выстрел!';
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.events = [];
    this.phaseTimer -= dt;
    if (this.phase === 'ROUND_INTRO') {
      if (this.phaseTimer <= 0) {
        this.phase = 'TURN';
        this.phaseTimer = LIARS_CFG.TURN_SEC;
        this.banner = `Ходит ${this.players[this.turnIdx].name} — выберите 1–3 карты`;
        this._scheduleBot();
      }
      return;
    }
    if (this.phase === 'TURN') {
      const cur = this.players[this.turnIdx];
      if (cur && (cur.isBot || cur.disconnected)) {
        cur.botThinkAt -= dt;
        if (cur.botThinkAt <= 0) {
          const mv = pickLiarsBotMove(this, cur);
          if (mv.action === 'call_liar') this._handleCallLiar(cur);
          else this._handlePlayCards(cur, mv.indices);
          return;
        }
      }
      if (this.phase === 'TURN' && this.phaseTimer <= 0 && cur) {
        if (this.lastPlay && (cur.hand.length === 0 || Math.random() < 0.4)) this._handleCallLiar(cur);
        else if (cur.hand.length > 0) this._handlePlayCards(cur, [0]);
        else { this.turnIdx = this._nextTurnHolder(this.turnIdx); this.phaseTimer = LIARS_CFG.TURN_SEC; this._scheduleBot(); }
      }
      return;
    }
    if (this.phase === 'REVEAL') {
      if (this.phaseTimer <= 0) this._beginRouletteAim();
      return;
    }
    if (this.phase === 'ROULETTE') {
      if (!this.rouletteFired && this.phaseTimer <= 1.85) this._fireRoulette();
      if (this.phaseTimer <= 0) {
        const aliveCount = this.players.filter(p => !p.ko && p.hp > 0).length;
        const done = this.variant === 'classic'
          ? aliveCount <= 1
          : this.players.some(p => p.ko || p.hp <= 0);
        if (done) this.phase = 'FINISHED';
        else { this.round++; this.startRound(); }
      }
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => (p.ko ? -100 - (100 - p.deathOrder) : p.hp * 20 + (6 - p.chamberSlot) + p.goodCalls * 3), null);
  }

  getSnapshot(viewerId = null) {
    const cur = this.players[this.turnIdx];
    return {
      mode: 'liars_bar', variant: this.variant, round: this.round, phase: this.phase,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(2))),
      tableCard: this.tableCard, pileCount: this.pileCount, playFly: this.playFly,
      activeId: cur ? cur.id : null, banner: this.banner,
      lastPlay: this.lastPlay ? { actorId: this.lastPlay.actorId, actorName: this.lastPlay.actorName, count: this.lastPlay.count } : null,
      revealInfo: this.revealInfo, rouletteTargets: this.rouletteTargets, rouletteFired: this.rouletteFired, rouletteLog: this.rouletteLog,
      myHand: viewerId ? ((this.players.find(p => p.id === viewerId) || {}).hand || []) : [],
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, x: p.x, y: p.y,
        hp: p.hp, maxHp: p.maxHp, ko: p.ko, cardsCount: p.hand.length,
        chamberSlot: p.chamberSlot, lastSpeech: p.lastSpeech, caughtCount: p.caughtCount, goodCalls: p.goodCalls
      })),
      events: this.events
    };
  }
}

module.exports = { LiarsBarEngine };
