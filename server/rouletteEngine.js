'use strict';

const Shared = require('../shared/constants');
const { ROULETTE_CFG, ROULETTE_EVENTS, ROULETTE_CARDS, clamp, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders } = Shared;
const { resolveRouletteEvent, grantRandomCard, addDelta, randInt } = require('./rouletteEvents');

class RouletteEngine {
  constructor(opts = {}) {
    this.totalRounds = clamp(Number(opts.roundsTotal) || ROULETTE_CFG.TOTAL_ROUNDS, 3, 12);
    this.round = 1;
    this.phase = 'PICK'; // 'PICK' | 'SPIN' | 'RESOLVE' | 'TIEBREAKER' | 'FINISHED'
    this.phaseTimer = ROULETTE_CFG.PICK_SEC;
    this.elapsed = 0;
    this.wheelAngle = 0;
    this.spinStartAngle = 0;
    this.spinEndAngle = 0;
    this.lastTickStep = 0;
    this.activeEvent = null;
    this.eventSummary = 'Выбери любую плитку на поле — рулетка скоро запустится!';
    this.bonusTileIdx = -1;
    this.hotPizzaId = null;
    this.tieLoserId = null;
    this.players = [];
    this.tiles = [];
    this.popups = [];
    this.events = [];
    this.inputs = new Map();
    this._buildTiles();
  }

  _buildTiles() {
    const { GRID, BOARD_X, BOARD_Y, TILE_W, TILE_H, TILE_GAP } = ROULETTE_CFG;
    this.tiles = [];
    for (let i = 0; i < GRID * GRID; i++) {
      const row = Math.floor(i / GRID), col = i % GRID;
      this.tiles.push({
        idx: i, row, col,
        x: BOARD_X + col * (TILE_W + TILE_GAP),
        y: BOARD_Y + row * (TILE_H + TILE_GAP),
        w: TILE_W, h: TILE_H, state: 'idle'
      });
    }
  }

  getTileCenter(idx) {
    const t = this.tiles[clamp(idx, 0, 15)] || this.tiles[0];
    return { x: t.x + t.w * 0.5, y: t.y + t.h * 0.5 };
  }

  initMatch(participants) {
    this.round = 1;
    this.elapsed = 0;
    this.tieLoserId = null;
    this.players = participants.map((p, idx) => {
      const tileIdx = randInt(16);
      const pos = this.getTileCenter(tileIdx);
      return {
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || 'rifle', isBot: Boolean(p.isBot),
        stars: ROULETTE_CFG.START_STARS, tileIdx, x: pos.x, y: pos.y,
        card: null, shielded: false, diceVal: 0, lastDelta: 0,
        stepCd: 0, aiPickCd: 0.5 + (idx % 4) * 0.4, disconnected: false
      };
    });
    this._startPickRound();
  }

  _startPickRound() {
    this.phase = 'PICK';
    this.phaseTimer = ROULETTE_CFG.PICK_SEC;
    this.activeEvent = null;
    this.hotPizzaId = null;
    this.bonusTileIdx = randInt(16);
    this.inputs.clear();
    this.tiles.forEach(t => { t.state = 'idle'; });
    this.players.forEach((p, idx) => {
      p.diceVal = 0; p.lastDelta = 0;
      p.aiPickCd = 0.4 + Math.random() * 1.9 + (idx % 3) * 0.25;
      p.aiTargetTile = randInt(16);
    });
    this.eventSummary = this.round === this.totalRounds
      ? '[x2] ФИНАЛЬНЫЙ РАУНД! Все события x2! Жми на плитку или [WASD]!'
      : `Раунд ${this.round}/${this.totalRounds}: встань на плитку и жди барабан Судьбы!`;
  }

  setInput(id, msg) {
    if (!msg) return;
    const prev = this.inputs.get(id) || {};
    const tileIdx = (typeof msg.tileIdx === 'number' && msg.tileIdx >= 0 && msg.tileIdx <= 15) ? msg.tileIdx : prev.tileIdx;
    const useCard = Boolean(msg.useCard || prev.useCard);
    this.inputs.set(id, { ...msg, tileIdx, useCard, at: Date.now() });
  }

  markDisconnected(id) {
    const p = this.players.find(pl => pl.id === id);
    if (p) p.disconnected = true;
  }

  _moveToTile(p, tileIdx) {
    const nextIdx = clamp(Math.floor(tileIdx), 0, 15);
    if (p.tileIdx === nextIdx) return;
    p.tileIdx = nextIdx;
  }

  _useCard(p) {
    if (!p.card || this.phase === 'RESOLVE' || this.phase === 'TIEBREAKER' || this.phase === 'FINISHED') return;
    const cid = p.card;
    p.card = null;
    if (cid === 'shield' || cid === 'lucky_die') {
      p.shielded = true;
      if (cid === 'lucky_die') addDelta(this, p, 1, ' КАРТА');
      else this.popups.push({ x: p.x, y: p.y - 42, text: '[Щит] Зонтик активен!', color: '#0284c7', ttl: 1.5 });
      return;
    }
    const others = this.players.filter(o => o.id !== p.id);
    if (!others.length) return;
    const diffTile = others.filter(o => o.tileIdx !== p.tileIdx);
    const pool = diffTile.length ? diffTile : others;
    const target = pool[randInt(pool.length)];
    if (cid === 'swap') {
      const t = p.tileIdx; p.tileIdx = target.tileIdx; target.tileIdx = t;
      this.popups.push({ x: p.x, y: p.y - 42, text: ` Свап с ${target.name}!`, color: '#a855f7', ttl: 1.6 });
    } else if (cid === 'magnet') {
      target.tileIdx = p.tileIdx;
      this.popups.push({ x: p.x, y: p.y - 42, text: ` Притянул ${target.name}!`, color: '#ec4899', ttl: 1.6 });
    }
    this.events.push({ type: 'chest_open', id: p.id, x: p.x, y: p.y });
  }

  _beginSpin() {
    this.phase = 'SPIN';
    this.phaseTimer = ROULETTE_CFG.SPIN_SEC;
    if (this.bonusTileIdx >= 0) {
      const onBonus = this.players.filter(p => p.tileIdx === this.bonusTileIdx);
      if (onBonus.length > 0) {
        const chosen = onBonus[randInt(onBonus.length)];
        if (Math.random() < 0.65) {
          addDelta(this, chosen, 1, ' КОТ В МЕШКЕ');
          if (!chosen.card && Math.random() < 0.7) grantRandomCard(this, chosen);
        } else {
          addDelta(this, chosen, -1, '>:3 ЦАРАПНУЛ');
        }
      }
    }
    this.bonusTileIdx = -1;
    const evIdx = randInt(ROULETTE_EVENTS.length);
    this.activeEvent = ROULETTE_EVENTS[evIdx];
    const segAngle = (Math.PI * 2) / ROULETTE_EVENTS.length;
    const targetMod = (-Math.PI * 0.5) - (evIdx + 0.5) * segAngle;
    const curMod = ((this.wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const desired = ((targetMod % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let diff = desired - curMod;
    if (diff < 0) diff += Math.PI * 2;
    this.spinStartAngle = this.wheelAngle;
    this.spinEndAngle = this.wheelAngle + Math.PI * 6 + diff;
    this.lastTickStep = Math.floor(this.wheelAngle / segAngle);
    this.eventSummary = ' Колесо Судьбы крутится...';
  }

  _beginResolve() {
    this.phase = 'RESOLVE';
    this.phaseTimer = ROULETTE_CFG.RESOLVE_SEC;
    this.wheelAngle = this.spinEndAngle;
    const mult = this.round >= this.totalRounds ? 2 : 1;
    const ev = this.activeEvent || ROULETTE_EVENTS[0];
    this.eventSummary = (mult > 1 ? '[x2 СТАВКИ!] ' : '') + resolveRouletteEvent(this, ev, mult);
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
    this.phaseTimer = ROULETTE_CFG.TIE_SEC;
    const dicePool = pickUniqueDrawPool(tied.length);
    let minRoll = 999, loser = tied[0];
    tied.forEach((p, idx) => {
      const roll = dicePool[idx];
      p.diceVal = roll;
      this.popups.push({ x: p.x, y: p.y - 45, text: ` #${roll}`, color: '#f59e0b', ttl: 2.2 });
      if (roll < minRoll) { minRoll = roll; loser = p; }
    });
    this.tieLoserId = loser.id;
    this.eventSummary = ` НИЧЬЯ НА ДНЕ! Короткая спичка: не повезло ${loser.name} (число ${minRoll})!`;
    this.events.push({ type: 'dice_roll' });
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.elapsed += dt;
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; pp.y -= 18 * dt; return pp.ttl > 0; });

    this.players.forEach((p, idx) => {
      if (p.stepCd > 0) p.stepCd -= dt;
      if (this.phase === 'PICK') {
        if (p.isBot || p.disconnected) {
          p.aiPickCd -= dt;
          if (p.aiPickCd <= 0) {
            p.aiPickCd = 1.1 + Math.random() * 1.4;
            const dst = (this.bonusTileIdx >= 0 && Math.random() < 0.45) ? this.bonusTileIdx : randInt(16);
            this._moveToTile(p, dst);
            if (p.card && Math.random() < 0.5) this._useCard(p);
          }
        } else {
          const inp = this.inputs.get(p.id);
          if (inp) {
            if (typeof inp.tileIdx === 'number' && inp.tileIdx >= 0 && inp.tileIdx <= 15) {
              this._moveToTile(p, inp.tileIdx);
              inp.tileIdx = null;
            }
            if (inp.useCard) { this._useCard(p); inp.useCard = false; }
            if (p.stepCd <= 0 && (Math.abs(inp.moveX || 0) > 0.35 || Math.abs(inp.moveY || 0) > 0.35)) {
              const row = Math.floor(p.tileIdx / 4), col = p.tileIdx % 4;
              const nr = clamp(row + (inp.moveY > 0.35 ? 1 : (inp.moveY < -0.35 ? -1 : 0)), 0, 3);
              const nc = clamp(col + (inp.moveX > 0.35 ? 1 : (inp.moveX < -0.35 ? -1 : 0)), 0, 3);
              this._moveToTile(p, nr * 4 + nc);
              p.stepCd = 0.21;
            }
          }
        }
      }
      const sameTile = this.players.filter(o => o.tileIdx === p.tileIdx);
      const seat = sameTile.indexOf(p);
      const c = this.getTileCenter(p.tileIdx);
      const ox = sameTile.length > 1 ? Math.cos(seat * 2.1) * 26 : 0;
      const oy = sameTile.length > 1 ? Math.sin(seat * 2.1) * 14 : 0;
      p.x += ((c.x + ox) - p.x) * Math.min(1, dt * 13);
      p.y += ((c.y + oy) - p.y) * Math.min(1, dt * 13);
      void idx;
    });

    this.phaseTimer -= dt;
    if (this.phase === 'PICK') {
      if (this.phaseTimer <= 0) this._beginSpin();
    } else if (this.phase === 'SPIN') {
      const t = clamp(1 - this.phaseTimer / ROULETTE_CFG.SPIN_SEC, 0, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      this.wheelAngle = this.spinStartAngle + (this.spinEndAngle - this.spinStartAngle) * ease;
      const segAngle = (Math.PI * 2) / ROULETTE_EVENTS.length;
      const stepIdx = Math.floor(this.wheelAngle / segAngle);
      if (stepIdx !== this.lastTickStep) { this.lastTickStep = stepIdx; this.events.push({ type: 'wheel_tick' }); }
      if (this.phaseTimer <= 0) this._beginResolve();
    } else if (this.phase === 'RESOLVE') {
      if (this.phaseTimer <= 0) {
        if (this.round < this.totalRounds) { this.round++; this._startPickRound(); }
        else this._finishOrTiebreak();
      }
    } else if (this.phase === 'TIEBREAKER') {
      if (this.phaseTimer <= 0) this.phase = 'FINISHED';
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars * 100 + (p.diceVal || 0), this.tieLoserId);
  }

  getSnapshot() {
    const contenders = new Set(resolveLoserContenders(this.players, true).map(p => p.id));
    return {
      mode: 'roulette',
      round: this.round,
      roundsTotal: this.totalRounds,
      phase: this.phase,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      wheelAngle: Number(this.wheelAngle.toFixed(3)),
      activeEvent: this.activeEvent ? { id: this.activeEvent.id, name: this.activeEvent.name, icon: this.activeEvent.icon, color: this.activeEvent.color } : null,
      eventSummary: this.eventSummary,
      bonusTileIdx: this.bonusTileIdx,
      hotPizzaId: this.hotPizzaId,
      tiles: this.tiles.map(t => ({ idx: t.idx, state: t.state })),
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, isBot: p.isBot, inContention: contenders.has(p.id),
        stars: p.stars, tileIdx: p.tileIdx, x: Math.round(p.x), y: Math.round(p.y),
        card: p.card ? { id: p.card, ...ROULETTE_CARDS[p.card] } : null,
        shielded: p.shielded, diceVal: p.diceVal, lastDelta: p.lastDelta
      })),
      popups: this.popups.map(pp => ({ x: Math.round(pp.x), y: Math.round(pp.y), text: pp.text, color: pp.color, ttl: Number(pp.ttl.toFixed(2)) })),
      events: this.events
    };
  }
}

module.exports = { RouletteEngine };
