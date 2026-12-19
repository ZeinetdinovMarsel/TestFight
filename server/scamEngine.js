'use strict';

const Shared = require('../shared/constants');
const {
  SCAM_CFG, SCAM_MODIFIERS, SCAM_BOT_LINES, resolveScamPair,
  clamp, sortRankedContenders
} = Shared;

class ScamLineEngine {
  constructor(opts = {}) {
    this.roundsTotal = clamp(Number(opts.roundsTotal) || SCAM_CFG.ROUNDS_TOTAL, 2, 6);
    this.round = 1;
    this.phase = 'PICK_PARTNER'; // PICK_PARTNER -> CHAT_PICK -> REVEAL -> FINISHED
    this.phaseTimer = SCAM_CFG.PICK_SEC;
    this.mod = SCAM_MODIFIERS[0];
    this.players = [];
    this.pairs = [];
    this.events = [];
    this.nextMsgId = 1;
    this.banner = 'Выберите напарника для звонка!';
  }

  initMatch(participants) {
    this.players = participants.map((p, i) => ({
      id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
      idx: i, score: SCAM_CFG.START_SCORE, isSpareBot: false,
      partnerId: null, pairId: null, inviteTo: null,
      scamsDone: 0, trustsKept: 0, botInviteT: 1.5 + Math.random() * 2.5
    }));
    if (this.players.length % 2 === 1) {
      this.players.push({
        id: 'scam_operator_bot', name: 'Оператор #9', color: '#475569', isBot: true, disconnected: false,
        idx: this.players.length, score: SCAM_CFG.START_SCORE, isSpareBot: true,
        partnerId: null, pairId: null, inviteTo: null, scamsDone: 0, trustsKept: 0, botInviteT: 1.4
      });
    }
    this.round = 1;
    this.startRound();
  }

  startRound() {
    const modIdx = this.round >= this.roundsTotal ? 3 : ((this.round - 1) % 3);
    this.mod = SCAM_MODIFIERS[modIdx] || SCAM_MODIFIERS[0];
    this.pairs = [];
    this.players.forEach(p => {
      p.partnerId = null; p.pairId = null; p.inviteTo = null;
      p.botInviteT = 1.0 + Math.random() * 2.6;
    });
    this.phase = 'PICK_PARTNER';
    this.phaseTimer = SCAM_CFG.PICK_SEC;
    this.banner = `Раунд ${this.round}/${this.roundsTotal}: ${this.mod.name} — выбери с кем пойти на звонок!`;
    this.events.push({ type: 'phone_ring' });
  }

  _pairPlayers(pA, pB) {
    if (!pA || !pB || pA.id === pB.id || pA.pairId || pB.pairId) return null;
    const pid = `pair_${this.round}_${this.pairs.length + 1}`;
    pA.pairId = pid; pB.pairId = pid;
    pA.partnerId = pB.id; pB.partnerId = pA.id;
    pA.inviteTo = null; pB.inviteTo = null;
    const pair = {
      id: pid, aId: pA.id, bId: pB.id, chat: [],
      aPick: 'green', bPick: 'green', aLocked: false, bLocked: false,
      res: null, botChatCooldown: 1.2 + Math.random() * 1.4, botMsgCount: 0,
      lastChatAt: new Map()
    };
    this.pairs.push(pair);
    this.events.push({ type: 'phone_ring', playerId: pA.id });
    this.events.push({ type: 'phone_ring', playerId: pB.id });
    return pair;
  }

  _finalizeAllPairsAndStartChat() {
    const free = this.players.filter(p => !p.pairId);
    for (let i = free.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [free[i], free[j]] = [free[j], free[i]];
    }
    while (free.length >= 2) this._pairPlayers(free.pop(), free.pop());

    this.pairs.forEach(pr => {
      const pA = this.players.find(x => x.id === pr.aId);
      const pB = this.players.find(x => x.id === pr.bId);
      pr.chat.push({
        id: this.nextMsgId++, senderId: 'sys', senderName: 'СИСТЕМА', col: '#0284c7',
        text: this.mod.anon ? 'АНОНИМНАЯ ЛИНИЯ: личность на том конце скрыта!' : `Линия открыта: ${pA.name} <-> ${pB.name}. Договаривайтесь!`
      });
      if (pA.isBot || pA.disconnected) { pr.aPick = Math.random() < 0.42 ? 'red' : 'green'; pr.aLocked = true; }
      if (pB.isBot || pB.disconnected) { pr.bPick = Math.random() < 0.42 ? 'red' : 'green'; pr.bLocked = true; }
    });
    this.phase = 'CHAT_PICK';
    this.phaseTimer = SCAM_CFG.CHAT_PICK_SEC;
    this.banner = `${this.mod.name}: пишите в чат и выбирайте Зелёную или Красную!`;
  }

  _revealAllPairs() {
    this.phase = 'REVEAL';
    this.phaseTimer = SCAM_CFG.REVEAL_SEC;
    let anyRed = false;
    this.pairs.forEach(pr => {
      const pA = this.players.find(x => x.id === pr.aId);
      const pB = this.players.find(x => x.id === pr.bId);
      const res = resolveScamPair(pr.aPick, pr.bPick, this.mod.mult);
      pr.res = res;
      if (pA) {
        pA.score += res.da;
        if (pr.aPick === 'red') { anyRed = true; if (pr.bPick === 'green') pA.scamsDone++; } else if (pr.bPick === 'green') pA.trustsKept++;
      }
      if (pB) {
        pB.score += res.db;
        if (pr.bPick === 'red') { anyRed = true; if (pr.aPick === 'green') pB.scamsDone++; } else if (pr.aPick === 'green') pB.trustsKept++;
      }
    });
    this.events.push({ type: anyRed ? 'sync_alarm' : 'chest_open' });
    this.banner = `Раунд ${this.round} — ВСКРЫТИЕ КНОПОК!`;
  }

  _appendChat(pr, sender, text) {
    const clean = String(text || '').replace(/[<>]/g, '').trim().slice(0, 110);
    if (!clean) return;
    const isAnon = Boolean(this.mod.anon && this.phase !== 'REVEAL');
    const label = this.mod.anon ? `Абонент ${sender.id === pr.aId ? 'A' : 'B'}` : sender.name;
    pr.chat.push({ id: this.nextMsgId++, senderId: sender.id, senderName: label, col: isAnon ? '#475569' : sender.color, text: clean });
    if (pr.chat.length > 28) pr.chat.shift();
    this.events.push({ type: 'chat_pop', playerId: pr.aId });
    this.events.push({ type: 'chat_pop', playerId: pr.bId });
  }

  setInput(id, msg) {
    const p = this.players.find(x => x.id === id);
    if (!p || !msg) return;

    if (this.phase === 'PICK_PARTNER' && msg.action === 'invite') {
      if (p.pairId) return;
      const tgt = this.players.find(x => x.id === msg.targetId && !x.pairId && x.id !== id);
      if (!tgt) return;
      p.inviteTo = tgt.id;
      this.events.push({ type: 'phone_ring', playerId: tgt.id });
      if (tgt.inviteTo === p.id || tgt.isBot || tgt.disconnected) {
        this._pairPlayers(p, tgt);
        if (this.players.filter(x => !x.pairId).length < 2) this._finalizeAllPairsAndStartChat();
      }
      return;
    }

    if (this.phase === 'CHAT_PICK') {
      const pr = this.pairs.find(x => x.id === p.pairId);
      if (!pr) return;
      if (msg.action === 'chat') {
        const now = Date.now();
        if (now - (pr.lastChatAt.get(id) || 0) < 350) return;
        pr.lastChatAt.set(id, now);
        this._appendChat(pr, p, msg.text);
        if (pr.botMsgCount < 3) pr.botChatCooldown = Math.min(pr.botChatCooldown, 0.9 + Math.random() * 0.8);
      } else if (msg.action === 'pick') {
        const btn = msg.btn === 'red' ? 'red' : 'green';
        if (pr.aId === id) { if (!pr.aLocked) pr.aPick = btn; if (msg.lock) pr.aLocked = true; }
        else if (pr.bId === id) { if (!pr.bLocked) pr.bPick = btn; if (msg.lock) pr.bLocked = true; }
        this.events.push({ type: 'bet_lock', playerId: id });
        if (this.pairs.every(x => x.aLocked && x.bLocked)) this._revealAllPairs();
      }
    }
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  step(dt) {
    if (this.phase === 'FINISHED') return;
    this.events = [];
    this.phaseTimer -= dt;

    if (this.phase === 'PICK_PARTNER') {
      this.players.filter(p => !p.pairId && (p.isBot || p.disconnected)).forEach(bot => {
        bot.botInviteT -= dt;
        if (bot.botInviteT <= 0) {
          bot.botInviteT = 2.0 + Math.random() * 2.0;
          const inc = this.players.find(x => !x.pairId && x.inviteTo === bot.id);
          if (inc) this._pairPlayers(inc, bot);
          else {
            const cands = this.players.filter(x => !x.pairId && x.id !== bot.id && (x.isBot || x.disconnected));
            if (cands.length && Math.random() < 0.45) this._pairPlayers(bot, cands[Math.floor(Math.random() * cands.length)]);
          }
        }
      });
      if (this.players.filter(x => !x.pairId).length < 2 || this.phaseTimer <= 0) {
        this._finalizeAllPairsAndStartChat();
      }
      return;
    }

    if (this.phase === 'CHAT_PICK') {
      this.pairs.forEach(pr => {
        const pA = this.players.find(x => x.id === pr.aId);
        const pB = this.players.find(x => x.id === pr.bId);
        const bot = (pA && (pA.isBot || pA.disconnected)) ? pA : ((pB && (pB.isBot || pB.disconnected)) ? pB : null);
        if (bot && pr.botMsgCount < 3) {
          pr.botChatCooldown -= dt;
          if (pr.botChatCooldown <= 0) {
            pr.botChatCooldown = 3.8 + Math.random() * 3.5;
            pr.botMsgCount++;
            const myPick = bot.id === pr.aId ? pr.aPick : pr.bPick;
            const pool = pr.botMsgCount === 1 ? SCAM_BOT_LINES.opener : (myPick === 'red' ? SCAM_BOT_LINES.replyTrap : SCAM_BOT_LINES.replyGreen);
            this._appendChat(pr, bot, pool[Math.floor(Math.random() * pool.length)]);
          }
        }
      });
      if (this.phaseTimer <= 0 || this.pairs.every(x => x.aLocked && x.bLocked)) {
        this._revealAllPairs();
      }
      return;
    }

    if (this.phase === 'REVEAL' && this.phaseTimer <= 0) {
      if (this.round >= this.roundsTotal) this.phase = 'FINISHED';
      else { this.round++; this.startRound(); }
    }
  }

  getRankedStandings() {
    const core = this.players.filter(p => !p.isSpareBot);
    const pool = core.length ? core : this.players;
    return sortRankedContenders(pool, p => p.score * 100 - p.scamsDone * 2 + p.trustsKept, null);
  }

  getSnapshot(viewerId = null) {
    const myPair = viewerId ? this.pairs.find(pr => pr.aId === viewerId || pr.bId === viewerId) : null;
    let scopedPair = null;
    if (myPair) {
      const amA = myPair.aId === viewerId;
      const pid = amA ? myPair.bId : myPair.aId;
      const partner = this.players.find(x => x.id === pid) || {};
      const hideAnon = Boolean(this.mod.anon && this.phase !== 'REVEAL');
      scopedPair = {
        id: myPair.id, partnerId: hideAnon ? null : pid,
        partnerName: hideAnon ? 'Абонент [?]' : (partner.name || '?'),
        partnerColor: hideAnon ? '#64748b' : (partner.color || '#333'),
        partnerScore: hideAnon ? '?' : (partner.score ?? 0),
        myPick: amA ? myPair.aPick : myPair.bPick,
        myLocked: amA ? myPair.aLocked : myPair.bLocked,
        partnerLocked: amA ? myPair.bLocked : myPair.aLocked,
        partnerPick: this.phase === 'REVEAL' ? (amA ? myPair.bPick : myPair.aPick) : null,
        res: myPair.res,
        chat: hideAnon ? myPair.chat.map(m => ({ ...m, senderId: m.senderId === viewerId ? viewerId : 'anon_partner' })) : myPair.chat
      };
    }
    return {
      mode: 'scam_line', round: this.round, roundsTotal: this.roundsTotal,
      phase: this.phase, phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      mod: this.mod, banner: this.banner, myPair: scopedPair,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, score: p.score, isBot: p.isBot,
        inPair: Boolean(p.pairId), invitingMe: Boolean(viewerId && p.inviteTo === viewerId),
        invitedByMe: Boolean(viewerId && (this.players.find(x => x.id === viewerId) || {}).inviteTo === p.id)
      })),
      revealPairs: this.phase === 'REVEAL' ? this.pairs.map(pr => {
        const pA = this.players.find(x => x.id === pr.aId) || {};
        const pB = this.players.find(x => x.id === pr.bId) || {};
        return {
          aName: pA.name || '?', aCol: pA.color || '#333', aPick: pr.aPick,
          bName: pB.name || '?', bCol: pB.color || '#333', bPick: pr.bPick, res: pr.res
        };
      }) : [],
      events: this.events
    };
  }
}

module.exports = { ScamLineEngine };
