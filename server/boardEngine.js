'use strict';

const Shared = require('../shared/constants');
const { BOARD_CFG, BOARD_ITEMS, getBoardCellCoords, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders, shuffleArray, clamp } = Shared;
const { buildBoardTiles, grantItem, pushPopup, rollDieForPlayer, resolveTileLanding, syncBoardPositions } = require('./boardEvents');

class BoardEngine {
  constructor(opts = {}) {
    this.totalRounds = clamp(Number(opts.roundsTotal) || BOARD_CFG.TOTAL_ROUNDS, 3, 10);
    this.round = 1;
    this.phase = 'PICK';
    this.phaseTimer = BOARD_CFG.PICK_SEC;
    this.elapsed = 0;
    this.tiles = buildBoardTiles();
    this.bananas = [];
    this.players = [];
    this.popups = [];
    this.events = [];
    this.tieLoserId = null;
    this.bannerText = 'Выбери кубик: Тихий или Хаос!';
  }

  initMatch(participants) {
    this.round = 1;
    this.elapsed = 0;
    this.tieLoserId = null;
    this.bananas = [];
    this.tiles = buildBoardTiles();
    this.players = participants.map(p => {
      const c = getBoardCellCoords(BOARD_CFG.START_CELL);
      return {
        id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || 'rifle', isBot: Boolean(p.isBot),
        pos: BOARD_CFG.START_CELL, animPos: BOARD_CFG.START_CELL, startPos: BOARD_CFG.START_CELL,
        x: c.x, y: c.y, dieChoice: 'chaos', locked: false,
        item: null, useItemQueued: false,
        shielded: false, stickyCap: false, stickyNext: false,
        lastRollLabel: '', bonusScore: 0, diceVal: 0, disconnected: false,
        aiCd: 0.5 + Math.random() * 1.4
      };
    });
    this._startPickRound();
  }

  _startPickRound() {
    this.phase = 'PICK';
    this.phaseTimer = BOARD_CFG.PICK_SEC;
    if (this.round === 4) {
      const empties = this.tiles.filter(t => t.idx > 4 && t.idx < 25 && t.type === 'empty');
      if (empties[0]) empties[0].type = 'ladder';
      if (empties[1]) empties[1].type = 'mystery';
    }
    const ordered = shuffleArray(this.players).sort((a, b) => a.pos - b.pos);
    this.players.forEach(p => {
      p.dieChoice = p.pos <= ordered[0].pos + 1 ? 'chaos' : (Math.random() < 0.55 ? 'chaos' : 'safe');
      p.locked = false;
      p.useItemQueued = false;
      p.stickyCap = p.stickyNext;
      p.stickyNext = false;
      p.lastRollLabel = '';
      p.aiCd = 0.5 + Math.random() * 1.5;
    });
    if (this.round >= this.totalRounds) {
      const bottomHalf = ordered.slice(0, Math.ceil(ordered.length / 2));
      bottomHalf.forEach(p => grantItem(this, p));
    }
    this.bannerText = this.round >= this.totalRounds
      ? '[x2] ПОСЛЕДНИЙ ЗВОНОК x2! Ходы удвоены — дно получило предметы!'
      : (this.round === 4 ? ' Каракули: на поле появились новые  и ?!' : `Раунд ${this.round}/${this.totalRounds}: выбери Тихий или Псих-кубик!`);
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'PICK') return;
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    if (msg.dieChoice === 'safe' || msg.dieChoice === 'chaos') {
      p.dieChoice = msg.dieChoice;
      p.locked = true;
    }
    if (typeof msg.useItem === 'boolean') {
      p.useItemQueued = msg.useItem && Boolean(p.item);
    }
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  _allHumansReady() {
    const active = this.players.filter(p => !p.isBot && !p.disconnected);
    return active.length > 0 && active.every(p => p.locked);
  }

  _beginHopPhase() {
    this.phase = 'HOP';
    this.phaseTimer = BOARD_CFG.HOP_SEC;
    const mult = this.round >= this.totalRounds ? 2 : 1;
    const sorted = shuffleArray(this.players).sort((a, b) => b.pos - a.pos);
    const topHalfIds = new Set(sorted.slice(0, Math.floor(sorted.length / 2)).map(p => p.id));

    let stormShift = false;

    shuffleArray(this.players).forEach(p => {
      p.startPos = p.pos;
      let itemSteps = 0;
      let useDouble = false;
      if (p.useItemQueued && p.item) {
        const it = p.item; p.item = null;
        if (it === 'rocket') { itemSteps = 3; pushPopup(this, p, ' Ранец +3!', '#0284c7'); }
        else if (it === 'shield') { p.shielded = true; pushPopup(this, p, '[Щит] Зонтик!', '#0284c7'); }
        else if (it === 'banana') {
          const top = sorted[0];
          if (top) this.bananas.push(clamp(top.pos + 1, 1, 27));
          pushPopup(this, p, ' Банан под #1!', '#ca8a04');
        } else if (it === 'double') useDouble = true;
      }

      if (useDouble) {
        const r1 = rollDieForPlayer(this, p, topHalfIds.has(p.id), mult);
        const r2 = rollDieForPlayer(this, p, topHalfIds.has(p.id), mult);
        const best = r1.steps >= r2.steps ? r1 : r2;
        if (best.extra === 'storm_all') stormShift = true;
        p.pos = clamp(p.pos + best.steps, 0, BOARD_CFG.CELLS - 1);
        p.lastRollLabel = `[2x d6] ${best.label}`;
      } else {
        const roll = rollDieForPlayer(this, p, topHalfIds.has(p.id), mult);
        if (roll.extra === 'storm_all') stormShift = true;
        p.pos = clamp(p.pos + roll.steps + itemSteps, 0, BOARD_CFG.CELLS - 1);
        p.lastRollLabel = roll.label;
      }
      p.useItemQueued = false;
    });

    if (stormShift) {
      const half = Math.floor(sorted.length / 2);
      sorted.forEach((p, idx) => { p.pos = clamp(p.pos + (idx < half ? -2 : 2), 0, BOARD_CFG.CELLS - 1); });
    }
    this.events.push({ type: 'dice_roll' });
    this.bannerText = ' Кубики брошены — фишки прыгают!';
  }

  _beginResolvePhase() {
    this.phase = 'RESOLVE';
    this.phaseTimer = BOARD_CFG.RESOLVE_SEC;
    const snapPos = new Map(this.players.map(p => [p.id, p.pos]));
    shuffleArray(this.players).forEach(p => {
      p.animPos = p.pos;
      if (p.pos === snapPos.get(p.id)) resolveTileLanding(this, p);
    });
    const ranked = this.getRankedStandings();
    const contenders = ranked.filter((_, i) => resolveLoserContenders(this.players, true).some(c => c.id === ranked[i].id));
    const bot = contenders[contenders.length - 1] || ranked[ranked.length - 1];
    this.bannerText = bot ? ` Лидер: ${ranked[0].name} (${ranked[0].pos}) · [Заказ] Внизу: ${bot.name} (${bot.pos})` : 'Клетки сработали!';
  }

  _finishOrTiebreak() {
    const contenders = resolveLoserContenders(this.players, true);
    const minPos = Math.min(...contenders.map(p => p.pos));
    const tied = contenders.filter(p => p.pos === minPos);
    if (tied.length <= 1 || contenders.length <= 1) {
      this.tieLoserId = tied[0] ? tied[0].id : null;
      this.phase = 'FINISHED';
      return;
    }
    this.phase = 'TIEBREAKER';
    this.phaseTimer = BOARD_CFG.TIE_SEC;
    const pool = pickUniqueDrawPool(tied.length);
    let minRoll = 999, loser = tied[0];
    tied.forEach((p, i) => {
      p.diceVal = pool[i];
      pushPopup(this, p, ` #${p.diceVal}`, '#f59e0b');
      if (p.diceVal < minRoll) { minRoll = p.diceVal; loser = p; }
    });
    this.tieLoserId = loser.id;
    this.bannerText = ` НИЧЬЯ НА ДНЕ! Выбывает ${loser.name} (спичка #${minRoll})!`;
    this.events.push({ type: 'dice_roll' });
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.elapsed += dt;
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; pp.y -= 18 * dt; return pp.ttl > 0; });

    if (this.phase === 'PICK') {
      this.players.forEach(p => {
        if (p.isBot || p.disconnected) {
          p.aiCd -= dt;
          if (p.aiCd <= 0 && !p.locked) {
            p.locked = true;
            p.dieChoice = Math.random() < 0.52 ? 'chaos' : 'safe';
            if (p.item && Math.random() < 0.65) p.useItemQueued = true;
          }
        }
      });
      if (this._allHumansReady() && this.phaseTimer > 0.65) this.phaseTimer = 0.65;
    } else if (this.phase === 'HOP') {
      const prog = clamp(1 - this.phaseTimer / BOARD_CFG.HOP_SEC, 0, 1);
      this.players.forEach(p => { p.animPos = p.startPos + (p.pos - p.startPos) * prog; });
    } else {
      this.players.forEach(p => { p.animPos += (p.pos - p.animPos) * Math.min(1, dt * 10); });
    }

    syncBoardPositions(this, dt);
    this.phaseTimer -= dt;

    if (this.phaseTimer <= 0) {
      if (this.phase === 'PICK') this._beginHopPhase();
      else if (this.phase === 'HOP') this._beginResolvePhase();
      else if (this.phase === 'RESOLVE') {
        if (this.round < this.totalRounds) { this.round++; this._startPickRound(); }
        else this._finishOrTiebreak();
      } else if (this.phase === 'TIEBREAKER') {
        this.phase = 'FINISHED';
      }
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.pos * 100 + (p.diceVal || 0), this.tieLoserId);
  }

  getSnapshot(viewerId = null) {
    const contenders = new Set(resolveLoserContenders(this.players, true).map(p => p.id));
    return {
      mode: 'board',
      round: this.round,
      roundsTotal: this.totalRounds,
      phase: this.phase,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      bannerText: this.bannerText,
      bananas: [...this.bananas],
      tiles: this.tiles,
      players: this.players.map(p => {
        const isViewer = viewerId !== null && p.id === viewerId;
        return {
          id: p.id, name: p.name, color: p.color, isBot: p.isBot, inContention: contenders.has(p.id),
          pos: p.pos, animPos: Number(p.animPos.toFixed(2)), x: Math.round(p.x), y: Math.round(p.y),
          dieChoice: this.phase === 'PICK' ? null : p.dieChoice,
          myDieChoice: isViewer && p.locked ? p.dieChoice : null,
          myLocked: isViewer ? p.locked : false,
          myUseItem: isViewer ? p.useItemQueued : false,
          item: p.item ? { id: p.item, ...BOARD_ITEMS[p.item] } : null,
          shielded: p.shielded, stickyCap: p.stickyCap,
          lastRollLabel: p.lastRollLabel, diceVal: p.diceVal
        };
      }),
      popups: this.popups.map(pp => ({ x: Math.round(pp.x), y: Math.round(pp.y), text: pp.text, color: pp.color, ttl: Number(pp.ttl.toFixed(2)) })),
      events: this.events
    };
  }
}

module.exports = { BoardEngine };
