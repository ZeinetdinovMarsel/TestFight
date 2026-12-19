'use strict';

const Shared = require('../shared/constants');
const { DERBY_CFG, DERBY_RACERS, DERBY_TOKENS, DERBY_ROUND_MODS, DERBY_PLACE_POINTS, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders, clamp } = Shared;
const { stepDerbyRacers } = require('./derbyPhysics');

const TOKEN_IDS = Object.keys(DERBY_TOKENS);

function randInt(n) { return Math.floor(Math.random() * n); }

class DerbyEngine {
  constructor(opts = {}) {
    this.totalRounds = clamp(Number(opts.roundsTotal) || DERBY_CFG.TOTAL_ROUNDS, 3, 8);
    this.round = 1;
    this.phase = 'BET_PICK';
    this.phaseTimer = DERBY_CFG.BET_SEC;
    this.elapsed = 0;
    this.raceClock = 0;
    this.racers = [];
    this.boxes = [];
    this.players = [];
    this.popups = [];
    this.events = [];
    this.tieLoserId = null;
    this.bannerText = 'Выбери зверя и кинь секретный ?-токен!';
  }

  initMatch(participants) {
    this.round = 1;
    this.elapsed = 0;
    this.tieLoserId = null;
    this.players = participants.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || 'rifle', isBot: Boolean(p.isBot),
      stars: 0, betLane: idx % 5, tokenId: TOKEN_IDS[randInt(TOKEN_IDS.length)],
      tokenLane: -1, betPicked: false, tokenPicked: false, locked: false,
      lastDelta: 0, tokenBonus: 0, diceVal: 0, disconnected: false, aiCd: 0.4 + Math.random() * 1.6
    }));
    this._startBetRound();
  }

  _maxBoxesPerLane() {
    return Math.max(2, Math.ceil(this.players.length / 4));
  }

  _startBetRound() {
    this.phase = 'BET_PICK';
    this.phaseTimer = DERBY_CFG.BET_SEC;
    this.raceClock = 0;
    this.boxes = [];
    this.racers = DERBY_RACERS.map((def, idx) => ({
      idx, id: def.id, icon: def.icon, name: def.name, color: def.color,
      x: 10, speedMult: 1, sleepT: 0, boostT: 0, boostAmt: 0, immuneSleep: false,
      bubble: '', bubbleT: 0, rngCd: 0.5 + idx * 0.14, finished: false, finishTime: 999
    }));
    this.players.forEach((p, idx) => {
      p.betLane = (idx + this.round) % 5;
      p.tokenId = TOKEN_IDS[randInt(TOKEN_IDS.length)];
      p.tokenLane = -1;
      p.betPicked = false;
      p.tokenPicked = false;
      p.locked = false;
      p.lastDelta = 0;
      p.tokenBonus = 0;
      p.diceVal = 0;
      p.aiCd = 0.5 + Math.random() * 1.6;
    });
    const mod = DERBY_ROUND_MODS[(this.round - 1) % DERBY_ROUND_MODS.length];
    this.bannerText = `Забег ${this.round}/${this.totalRounds}: ${mod.name} — поставь ставку и ?-токен!`;
  }

  _placeBoxOnLane(player, laneIdx) {
    const lane = clamp(Math.floor(laneIdx), 0, 4);
    const maxPer = this._maxBoxesPerLane();
    const inLane = this.boxes.filter(b => b.lane === lane && b.ownerId !== player.id);
    if (inLane.length >= maxPer) return false;

    this.boxes = this.boxes.filter(b => b.ownerId !== player.id);
    const slots = [350, 700, 220, 520];
    const atX = slots.find(sx => !inLane.some(b => b.atX === sx)) || (300 + inLane.length * 140);
    this.boxes.push({ lane, atX, ownerId: player.id, tokenId: player.tokenId, opened: false });
    player.tokenLane = lane;
    return true;
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'BET_PICK') return;
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    if (typeof msg.betLane === 'number') {
      p.betLane = clamp(Math.floor(msg.betLane), 0, 4);
      p.betPicked = true;
    }
    if (typeof msg.tokenLane === 'number') {
      if (this._placeBoxOnLane(p, msg.tokenLane)) p.tokenPicked = true;
    }
    if (msg.lock || (p.betPicked && p.tokenPicked)) p.locked = true;
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  _beginRace() {
    this.phase = 'RACE';
    this.phaseTimer = DERBY_CFG.RACE_SEC;
    this.raceClock = 0;

    const maxPer = this._maxBoxesPerLane();
    this.players.forEach(p => {
      if (p.tokenLane < 0) {
        const avail = [0, 1, 2, 3, 4].filter(l => this.boxes.filter(b => b.lane === l).length < maxPer);
        if (avail.length) this._placeBoxOnLane(p, avail[randInt(avail.length)]);
      }
    });
    const counts = [0, 0, 0, 0, 0];
    this.players.forEach(p => counts[p.betLane]++);
    let heavyNote = '';
    counts.forEach((c, idx) => {
      if (c > this.players.length * 0.5 && c >= 2) {
        this.racers[idx].speedMult = 0.90;
        heavyNote = `На ${this.racers[idx].icon} толпа (-10% ск.)!`;
      }
    });
    this.events.push({ type: 'derby_whistle' });
    this.bannerText = ` ПОНЕСЛИСЬ!${heavyNote}`;
  }

  _beginPayout() {
    this.phase = 'PAYOUT';
    this.phaseTimer = DERBY_CFG.PAYOUT_SEC;
    const mod = DERBY_ROUND_MODS[(this.round - 1) % DERBY_ROUND_MODS.length];
    const mult = mod.id === 'golden' ? 2 : 1;

    const finishOrder = [...this.racers].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.x - a.x;
    });
    const placeByLane = new Map(finishOrder.map((r, i) => [r.idx, i]));
    const betCounts = [0, 0, 0, 0, 0];
    this.players.forEach(p => betCounts[p.betLane]++);

    this.players.forEach(p => {
      const pl = placeByLane.get(p.betLane) ?? 4;
      let pts = DERBY_PLACE_POINTS[pl] * mult;
      if (betCounts[p.betLane] === 1 && pl <= 1) pts += 2 * mult;

      let tokPts = p.tokenBonus * mult;
      const box = this.boxes.find(b => b.ownerId === p.id && b.opened);
      if (box) {
        const bPlace = placeByLane.get(box.lane) ?? 4;
        const kind = (DERBY_TOKENS[box.tokenId] || {}).kind;
        if (kind === 'buff' && bPlace <= 1) tokPts += 1 * mult;
        else if (kind === 'sabotage' && bPlace >= 2 && this.players.some(o => o.id !== p.id && o.betLane === box.lane)) tokPts += 1 * mult;
      }

      const gained = pts + tokPts;
      p.stars += gained;
      p.lastDelta = gained;
    });

    this.bannerText = ` Победил забег ${finishOrder[0].icon} ${finishOrder[0].name}!${mult > 1 ? ' (x2 ЗОЛОТО!)' : ''}`;
  }

  _finishOrTiebreak() {
    const contenders = resolveLoserContenders(this.players, true);
    const minStars = Math.min(...contenders.map(p => p.stars));
    const tied = contenders.filter(p => p.stars === minStars);
    if (tied.length <= 1 || contenders.length <= 1) {
      this.tieLoserId = tied[0] ? tied[0].id : null;
      this.phase = 'FINISHED';
      return;
    }
    this.phase = 'TIEBREAKER';
    this.phaseTimer = DERBY_CFG.TIE_SEC;
    const pool = pickUniqueDrawPool(tied.length);
    let minRoll = 999, loser = tied[0];
    tied.forEach((p, i) => {
      p.diceVal = pool[i];
      if (p.diceVal < minRoll) { minRoll = p.diceVal; loser = p; }
    });
    this.tieLoserId = loser.id;
    this.bannerText = ` ФОТОФИНИШ-НИЧЬЯ! Не повезло ${loser.name} (билет #${minRoll})!`;
    this.events.push({ type: 'dice_roll' });
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.elapsed += dt;
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; return pp.ttl > 0; });

    if (this.phase === 'BET_PICK') {
      this.players.forEach(p => {
        if ((p.isBot || p.disconnected) && !p.locked) {
          p.aiCd -= dt;
          if (p.aiCd <= 0) {
            p.locked = true;
            p.betLane = randInt(5);
            const tKind = (DERBY_TOKENS[p.tokenId] || {}).kind;
            const target = tKind === 'buff' ? p.betLane : ((p.betLane + 1 + randInt(4)) % 5);
            this._placeBoxOnLane(p, target);
          }
        }
      });
      const activeH = this.players.filter(p => !p.isBot && !p.disconnected);
      if (activeH.length > 0 && activeH.every(p => p.locked) && this.phaseTimer > 0.5) this.phaseTimer = 0.5;
    } else if (this.phase === 'RACE') {
      this.raceClock += dt;
      const mod = DERBY_ROUND_MODS[(this.round - 1) % DERBY_ROUND_MODS.length];
      stepDerbyRacers(this, dt, mod.id === 'ink_ice', mod.id === 'ufo_party');
      if (this.racers.every(r => r.finished) && this.phaseTimer > 0.45) this.phaseTimer = 0.45;
    }

    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      if (this.phase === 'BET_PICK') this._beginRace();
      else if (this.phase === 'RACE') this._beginPayout();
      else if (this.phase === 'PAYOUT') {
        if (this.round < this.totalRounds) { this.round++; this._startBetRound(); }
        else this._finishOrTiebreak();
      } else if (this.phase === 'TIEBREAKER') this.phase = 'FINISHED';
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars * 100 + (p.diceVal || 0), this.tieLoserId);
  }

  getSnapshot(viewerId = null) {
    const hideBets = this.phase === 'BET_PICK';
    const contenders = new Set(resolveLoserContenders(this.players, true).map(p => p.id));
    const maxPerLane = this._maxBoxesPerLane();
    const laneBoxCounts = [0, 1, 2, 3, 4].map(l => this.boxes.filter(b => b.lane === l && (!hideBets || b.ownerId === viewerId)).length);
    return {
      mode: 'derby',
      round: this.round,
      roundsTotal: this.totalRounds,
      phase: this.phase,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      bannerText: this.bannerText,
      maxPerLane,
      laneBoxCounts,
      racers: this.racers.map(r => ({
        idx: r.idx, id: r.id, icon: r.icon, name: r.name, color: r.color,
        x: Math.round(r.x), speedMult: r.speedMult, sleepT: r.sleepT > 0, boostT: r.boostT > 0,
        bubble: r.bubbleT > 0 ? r.bubble : '', finished: r.finished
      })),
      boxes: (hideBets ? this.boxes.filter(b => b.ownerId === viewerId) : this.boxes).map(b => ({
        lane: b.lane, atX: b.atX, opened: b.opened, ownerId: b.opened || b.ownerId === viewerId ? b.ownerId : null, tokenId: b.opened ? b.tokenId : null
      })),
      players: this.players.map(p => {
        const isSelf = p.id === viewerId;
        const tokInfo = DERBY_TOKENS[p.tokenId] || null;
        return {
          id: p.id, name: p.name, color: p.color, isBot: p.isBot, inContention: contenders.has(p.id),
          stars: p.stars, betLane: hideBets ? -1 : p.betLane,
          realBetLane: isSelf ? p.betLane : (hideBets ? -1 : p.betLane),
          tokenId: isSelf ? p.tokenId : null,
          tokenLane: isSelf ? p.tokenLane : -1,
          locked: p.locked, lastDelta: p.lastDelta, diceVal: p.diceVal,
          tokenInfo: isSelf ? tokInfo : null
        };
      }),
      popups: this.popups,
      events: this.events
    };
  }
}

module.exports = { DerbyEngine };
