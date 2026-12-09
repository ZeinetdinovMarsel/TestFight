'use strict';

const Shared = require('../shared/constants');
const { SLOTS_CFG, SLOT_SYMBOLS, SLOTS_ROUND_MODS, rollWeightedSymbol, pickUniqueDrawPool, resolveLoserContenders, sortRankedContenders, shuffleArray, clamp } = Shared;

class SlotsEngine {
  constructor(opts = {}) {
    this.totalRounds = clamp(Number(opts.roundsTotal) || SLOTS_CFG.TOTAL_ROUNDS, 3, 8);
    this.round = 1;
    this.phase = 'SPIN1';
    this.phaseTimer = SLOTS_CFG.SPIN1_SEC;
    this.elapsed = 0;
    this.communityReel = 'coin';
    this.players = [];
    this.popups = [];
    this.events = [];
    this.tieLoserId = null;
    this._bottomHalfIds = new Set();
    this.bannerText = 'Крутим первые барабаны!';
  }

  initMatch(participants) {
    this.round = 1;
    this.elapsed = 0;
    this.tieLoserId = null;
    this.players = participants.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || 'rifle', isBot: Boolean(p.isBot),
      stars: SLOTS_CFG.START_STARS, reels: ['coin', 'coin'],
      choice: null, respinTarget: -1, shielded: false, lastDelta: 0,
      roundDmgTaken: 0, diceVal: 0, disconnected: false, aiCd: 0.4 + (idx % 3) * 0.4
    }));
    this._startSpin1();
  }

  _startSpin1() {
    this.phase = 'SPIN1';
    this.phaseTimer = SLOTS_CFG.SPIN1_SEC;
    const mod = SLOTS_ROUND_MODS[(this.round - 1) % SLOTS_ROUND_MODS.length];
    const extraSeven = mod.id === 'lucky_seven';
    const bottomOrder = shuffleArray(this.players).sort((a, b) => a.stars - b.stars);
    this._bottomHalfIds = new Set(bottomOrder.slice(0, Math.max(1, Math.ceil(bottomOrder.length / 2))).map(x => x.id));
    this.communityReel = rollWeightedSymbol(false, extraSeven);
    this.players.forEach(p => {
      p.reels = [rollWeightedSymbol(false, extraSeven), rollWeightedSymbol(false, extraSeven)];
      p.choice = null;
      p.respinTarget = -1;
      p.shielded = false;
      p.lastDelta = 0;
      p.roundDmgTaken = 0;
      p.diceVal = 0;
      p.aiCd = 0.5 + Math.random() * 1.4;
    });
    this.events.push({ type: 'slot_spin' });
    this.bannerText = `Раунд ${this.round}/${this.totalRounds}: ${mod.name} (${mod.desc})`;
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'REROLL_PICK') return;
    const p = this.players.find(x => x.id === id);
    if (!p) return;
    if (msg.action === 'lock') {
      p.choice = 'lock'; p.respinTarget = -1;
    } else if (msg.action === 'respin') {
      p.choice = 'respin';
      p.respinTarget = (msg.reelIdx === 0 || msg.reelIdx === 1) ? msg.reelIdx : (p.reels[0] === 'bomb' ? 0 : 1);
    } else if (msg.action === 'respinAll' && this.round >= this.totalRounds && this._isBottomHalf(p)) {
      p.choice = 'respin'; p.respinTarget = 2;
    }
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  _isBottomHalf(p) {
    if (this._bottomHalfIds && this._bottomHalfIds.size > 0) return this._bottomHalfIds.has(p.id);
    const sorted = [...this.players].sort((a, b) => a.stars - b.stars);
    return sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2))).some(x => x.id === p.id);
  }

  _enterRerollPick() {
    this.phase = 'REROLL_PICK';
    this.phaseTimer = SLOTS_CFG.PICK_SEC;
    this.bannerText = 'Выбери: Забрать в Сейф 🔒 или Перекрутить барабан 🎲 (Трусов грабят!)';
  }

  _enterSpin2() {
    const anyRespin = this.players.some(p => p.choice === 'respin');
    const mod = SLOTS_ROUND_MODS[(this.round - 1) % SLOTS_ROUND_MODS.length];
    const extraSeven = mod.id === 'lucky_seven';
    if (anyRespin) {
      this.players.forEach(p => {
        if (p.choice !== 'respin') return;
        if (p.respinTarget === 2) {
          p.reels = [rollWeightedSymbol(true, extraSeven), rollWeightedSymbol(true, extraSeven)];
        } else {
          const ri = p.respinTarget === 0 ? 0 : 1;
          p.reels[ri] = rollWeightedSymbol(true, extraSeven);
        }
      });
      this.phase = 'SPIN2';
      this.phaseTimer = SLOTS_CFG.SPIN2_SEC;
      this.events.push({ type: 'slot_spin' });
      this.bannerText = '🎲 Хардкор-реролл смельчаков!';
    } else {
      this._enterResolve();
    }
  }

  _addStars(p, amt, label) {
    p.stars += amt;
    p.lastDelta += amt;
    if (label) this.popups.push({ id: p.id, text: label, color: amt >= 0 ? '#16a34a' : '#dc2626', ttl: 1.8 });
  }

  _damageRival(target, dmg, capMax = 4, bypassShield = false) {
    if (!bypassShield && target.shielded) return 0;
    const roomLeft = Math.max(0, capMax - target.roundDmgTaken);
    const deal = Math.min(dmg, roomLeft);
    if (deal <= 0) return 0;
    target.roundDmgTaken += deal;
    this._addStars(target, -deal, `-${deal}★`);
    return deal;
  }

  _enterResolve() {
    this.phase = 'RESOLVE';
    this.phaseTimer = SLOTS_CFG.RESOLVE_SEC;
    const mod = SLOTS_ROUND_MODS[(this.round - 1) % SLOTS_ROUND_MODS.length];
    const mult = this.round >= this.totalRounds ? 2 : 1;
    const dmgCap = 4 * mult;
    const aoeBase = this.players.length <= 4 ? 2 : 1;

    // Anti-turtle Vault Heist (round-robin distribution so 0 stars vanish!)
    const lockers = this.players.filter(p => p.choice !== 'respin');
    const riskers = shuffleArray(this.players.filter(p => p.choice === 'respin'));
    let heistMsg = '';
    if (lockers.length > this.players.length * 0.5 && riskers.length > 0) {
      let pool = 0;
      lockers.forEach(l => { this._addStars(l, -1, '🥷 ОГРАБЛЕН -1'); pool += 1; });
      const base = Math.floor(pool / riskers.length);
      const rem = pool % riskers.length;
      riskers.forEach((r, idx) => {
        const gain = base + (idx < rem ? 1 : 0);
        if (gain > 0) this._addStars(r, gain, `💰 +${gain}`);
      });
      heistMsg = `💰 Ограбление сейфа! Большинство в Сейфе отдало ${pool}★ смельчакам!`;
    }

    this.players.forEach(p => {
      const triple = [p.reels[0], p.reels[1], this.communityReel];
      const cntShield = triple.filter(s => s === 'shield' || s === 'seven').length;
      if (triple.includes('shield') || cntShield >= 2 || (triple[0] === triple[1] && triple[1] === triple[2] && triple[0] === 'diamond')) {
        p.shielded = true;
      }
    });

    // Shuffle resolution order each round so seat #0 has no damage-cap bias!
    shuffleArray(this.players).forEach(p => {
      const triple = [p.reels[0], p.reels[1], this.communityReel];
      const counts = {};
      triple.forEach(s => { counts[s] = (counts[s] || 0) + 1; });

      for (const sym of Object.keys(counts)) {
        const c = counts[sym];
        const bonusGen = (mod.id === 'generous' && (sym === 'diamond' || sym === 'coin')) ? 1 : 0;
        if (sym === 'diamond') this._addStars(p, ((c === 3 ? 14 : c === 2 ? 8 : 3) + bonusGen) * mult, '💎');
        else if (sym === 'coin') this._addStars(p, ((c === 3 ? 8 : c === 2 ? 4 : 1) + bonusGen) * mult, '🪙');
        else if (sym === 'shield') this._addStars(p, (c === 3 ? 8 : c === 2 ? 4 : 1) * mult, '🛡️');
        else if (sym === 'seven') {
          const gain = Math.min(20, (c === 3 ? 15 : c === 2 ? 8 : 3) * mult);
          this._addStars(p, gain, c === 3 ? '7️⃣7️⃣7️⃣ МЕГА!' : '7️⃣');
          if (c === 3) {
            this.players.filter(o => o.id !== p.id).forEach(o => this._damageRival(o, 2 * mult, dmgCap));
            this.events.push({ type: 'slot_jackpot' });
          }
        } else if (sym === 'grenade') {
          const dmg = (c === 3 ? 4 : c === 2 ? aoeBase + 1 : aoeBase) * mult;
          if (c >= 2) this._addStars(p, (c === 3 ? 5 : 1) * mult, '💥');
          this.players.filter(o => o.id !== p.id).forEach(o => this._damageRival(o, dmg, dmgCap));
        } else if (sym === 'vampire') {
          const sorted = shuffleArray(this.players).sort((a, b) => b.stars - a.stars);
          const victim = sorted[0] && sorted[0].id !== p.id ? sorted[0] : sorted[1];
          const steal = ((c === 3 ? 6 : c === 2 ? 4 : 2) + (mod.id === 'blood_moon' ? 1 : 0)) * mult;
          if (victim) {
            const actual = this._damageRival(victim, steal, dmgCap);
            if (actual > 0) this._addStars(p, actual, `🧛 +${actual}`);
          }
        } else if (sym === 'bomb') {
          const selfHit = (c === 3 ? 6 : c === 2 ? 5 : 2) * mult;
          this._addStars(p, -selfHit, c === 3 ? '💣 КАМИКАДЗЕ!' : `💣 -${selfHit}`);
          if (c === 3) {
            this.players.filter(o => o.id !== p.id).forEach(o => this._damageRival(o, 4 * mult, dmgCap, true));
            this.events.push({ type: 'explosion_wave' });
          }
        }
      }
    });

    this.bannerText = heistMsg || `Общий барабан: ${SLOT_SYMBOLS[this.communityReel].icon} ${SLOT_SYMBOLS[this.communityReel].name}!`;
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
    this.phaseTimer = SLOTS_CFG.TIE_SEC;
    const pool = pickUniqueDrawPool(tied.length);
    let minRoll = 999, loser = tied[0];
    tied.forEach((p, i) => {
      p.diceVal = pool[i];
      if (p.diceVal < minRoll) { minRoll = p.diceVal; loser = p; }
    });
    this.tieLoserId = loser.id;
    this.bannerText = `⚖️ НИЧЬЯ БАНКРОТОВ! Проиграл ${loser.name} (число #${minRoll})!`;
    this.events.push({ type: 'dice_roll' });
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.elapsed += dt;
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; return pp.ttl > 0; });

    if (this.phase === 'REROLL_PICK') {
      this.players.forEach(p => {
        if ((p.isBot || p.disconnected) && !p.choice) {
          p.aiCd -= dt;
          if (p.aiCd <= 0) {
            const hasBomb = p.reels.indexOf('bomb');
            if (hasBomb >= 0) { p.choice = 'respin'; p.respinTarget = hasBomb; }
            else if (Math.random() < 0.48) { p.choice = 'respin'; p.respinTarget = Math.random() < 0.5 ? 0 : 1; }
            else p.choice = 'lock';
          }
        }
      });
      const activeH = this.players.filter(p => !p.isBot && !p.disconnected);
      if (activeH.length > 0 && activeH.every(p => p.choice) && this.phaseTimer > 0.45) this.phaseTimer = 0.45;
    }

    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      if (this.phase === 'SPIN1') this._enterRerollPick();
      else if (this.phase === 'REROLL_PICK') this._enterSpin2();
      else if (this.phase === 'SPIN2') this._enterResolve();
      else if (this.phase === 'RESOLVE') {
        if (this.round < this.totalRounds) { this.round++; this._startSpin1(); }
        else this._finishOrTiebreak();
      } else if (this.phase === 'TIEBREAKER') this.phase = 'FINISHED';
    }
  }

  getRankedStandings() {
    return sortRankedContenders(this.players, p => p.stars * 100 + (p.diceVal || 0), this.tieLoserId);
  }

  getSnapshot(viewerId = null) {
    const hideOthers = this.phase === 'SPIN1' || this.phase === 'REROLL_PICK';
    const contenders = new Set(resolveLoserContenders(this.players, true).map(p => p.id));
    return {
      mode: 'slots',
      round: this.round,
      roundsTotal: this.totalRounds,
      phase: this.phase,
      phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      hideOthers,
      communityReel: this.phase === 'SPIN1' ? 'spin' : this.communityReel,
      bannerText: this.bannerText,
      players: this.players.map(p => {
        const isSelf = p.id === viewerId;
        const mask = hideOthers && !isSelf;
        return {
          id: p.id, name: p.name, color: p.color, isBot: p.isBot, inContention: contenders.has(p.id),
          stars: p.stars,
          reels: mask ? ['hidden', 'hidden'] : p.reels,
          choice: mask ? (p.choice ? 'ready' : 'wait') : p.choice,
          respinTarget: mask ? -1 : p.respinTarget,
          canRespinAll: isSelf && this.round >= this.totalRounds && this._isBottomHalf(p),
          shielded: p.shielded, lastDelta: p.lastDelta, diceVal: p.diceVal
        };
      }),
      popups: this.popups,
      events: this.events
    };
  }
}

module.exports = { SlotsEngine };
