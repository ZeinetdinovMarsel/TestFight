'use strict';

const Shared = require('../shared/constants');
const { GLASS_CFG, clamp, sortRankedContenders } = Shared;

const C = GLASS_CFG;

class GlassBridgeEngine {
  constructor(opts = {}) {
    this.duration = clamp(Number(opts.duration) || C.DURATION, 40, 180);
    this.timeLeft = this.duration;
    this.elapsed = 0;
    this.phase = 'IDLE';
    this.rows = [];
    this.players = [];
    this.shards = [];
    this.popups = [];
    this.events = [];
    this.queue = new Map();
    this.finishSeq = 0;
    this.banner = 'Выбери плиту [W/Вверх] или [S/Вниз], [Q] камешек, [E] толчок!';
  }

  initMatch(participants) {
    this.timeLeft = this.duration; this.elapsed = 0; this.phase = 'ACTIVE';
    this.shards = []; this.popups = []; this.events = []; this.queue.clear(); this.finishSeq = 0;

    this.rows = Array.from({ length: C.ROWS }, (_, idx) => ({
      idx,
      safeSide: Math.random() < 0.5 ? 0 : 1, // 0=top, 1=bot (secret until tested!)
      status: ['unknown', 'unknown'] // 'unknown' | 'safe' | 'broken' | 'cracked'
    }));

    this.players = participants.map((p, idx) => ({
      id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot),
      row: -1, side: idx % 2, x: C.START_X, y: (idx % 2 === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5,
      hp: C.MAX_HP, pebbles: 1, alive: true, finished: false, finishTime: 999, finishRank: 0,
      bestRow: -1, falls: 0, shoves: 0, stunT: 0, jumpCd: 0, shoveCd: 0,
      disconnected: false, botCd: 0.6 + Math.random() * 1.1
    }));
    this.banner = 'Проберись через 10 пар стёкол! 3 жизни, 1 камешек [Q] и толчок [E].';
  }

  _panelCenter(rowIdx, side) {
    if (rowIdx < 0) return { x: C.START_X, y: (side === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5 };
    if (rowIdx >= C.ROWS) return { x: C.FINISH_X, y: (side === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5 };
    return { x: C.OX + rowIdx * C.ROW_W + C.ROW_W * 0.5, y: (side === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5 };
  }

  setInput(id, msg) {
    if (!msg || this.phase !== 'ACTIVE') return;
    this.queue.set(id, {
      step: msg.step === 0 || msg.step === 1 ? msg.step : null,
      back: Boolean(msg.back),
      shove: Boolean(msg.shove),
      pebble: msg.pebble === 0 || msg.pebble === 1 ? msg.pebble : null
    });
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) { p.disconnected = true; if (!p.finished) { p.alive = false; p.hp = 0; } }
  }

  _breakPanel(rowIdx, side, victim, pusher = null) {
    const r = this.rows[rowIdx];
    r.status[side] = 'broken';
    const pos = this._panelCenter(rowIdx, side);
    for (let i = 0; i < 8; i++) {
      this.shards.push({
        x: pos.x + (Math.random() - 0.5) * 32, y: pos.y + (Math.random() - 0.5) * 50,
        vx: (Math.random() - 0.5) * 140, vy: -40 - Math.random() * 90, ttl: 0.85
      });
    }
    this.events.push({ type: 'door_break', x: pos.x, y: pos.y });
    victim.falls++; victim.hp = Math.max(0, victim.hp - 1);
    victim.row = -1; victim.stunT = C.FALL_STUN_SEC;
    if (victim.hp <= 0) {
      victim.alive = false;
      this.popups.push({ x: pos.x, y: pos.y - 28, text: 'ВЫБЫЛ!', color: '#dc2626', ttl: 1.1 });
      this.banner = pusher ? `${pusher.name} столкнул ${victim.name} в пропасть!` : `${victim.name} разбил последнее стекло!`;
    } else {
      this.popups.push({ x: pos.x, y: pos.y - 28, text: 'ХРУСТ! -1 HP', color: '#ea580c', ttl: 0.9 });
      this.banner = pusher ? `${pusher.name} толкнул ${victim.name}!` : `${victim.name} провалился (-1 HP)!`;
    }
  }

  _jumpPlayer(p, side, pusher = null) {
    if (!p.alive || p.finished || p.stunT > 0) return false;
    const nextIdx = p.row + 1;
    if (nextIdx >= C.ROWS) {
      p.row = C.ROWS; p.side = side; p.finished = true; p.bestRow = C.ROWS;
      p.finishTime = this.elapsed; p.finishRank = ++this.finishSeq;
      const pos = this._panelCenter(C.ROWS, side);
      this.popups.push({ x: pos.x, y: pos.y - 24, text: `ФИНИШ #${p.finishRank}!`, color: '#15803d', ttl: 1.2 });
      this.events.push({ type: 'goal', x: pos.x, y: pos.y, playerId: p.id });
      this.banner = `${p.name} дошёл до финиша #${p.finishRank}!`;
      return true;
    }
    const r = this.rows[nextIdx];
    p.jumpCd = C.JUMP_CD;
    p.side = side;
    if (r.safeSide === side) {
      r.status[side] = 'safe';
      p.row = nextIdx;
      p.bestRow = Math.max(p.bestRow, nextIdx);
      this.events.push({ type: 'pickup', x: this._panelCenter(nextIdx, side).x, y: this._panelCenter(nextIdx, side).y, playerId: p.id });
      return true;
    }
    this._breakPanel(nextIdx, side, p, pusher);
    return false;
  }

  _usePebble(p, side) {
    if (!p.alive || p.finished || p.pebbles <= 0) return false;
    const nextIdx = p.row + 1;
    if (nextIdx < 0 || nextIdx >= C.ROWS) return false;
    p.pebbles--;
    const r = this.rows[nextIdx];
    const pos = this._panelCenter(nextIdx, side);
    if (r.safeSide === side) {
      r.status[side] = 'safe';
      this.popups.push({ x: pos.x, y: pos.y - 22, text: 'КРЕПКОЕ!', color: '#16a34a', ttl: 1.0 });
    } else {
      if (r.status[side] === 'unknown') r.status[side] = 'cracked';
      this.popups.push({ x: pos.x, y: pos.y - 22, text: 'ТРЕЩИНА!', color: '#dc2626', ttl: 1.0 });
    }
    this.events.push({ type: 'hit_block', x: pos.x, y: pos.y, playerId: p.id });
    return true;
  }

  _useShove(p) {
    if (!p.alive || p.finished || p.shoveCd > 0) return false;
    const target = this.players.find(o => o.id !== p.id && o.alive && !o.finished && o.stunT <= 0 && o.row === p.row);
    if (!target) return false;
    p.shoveCd = C.SHOVE_CD; p.shoves++;
    const nxt = target.row + 1;
    let pickSide = Math.random() < 0.5 ? 0 : 1;
    if (nxt < C.ROWS) {
      const r = this.rows[nxt];
      if (r.status[0] === 'broken') pickSide = 1;
      else if (r.status[1] === 'broken') pickSide = 0;
      else if (r.status[0] === 'unknown') pickSide = 0;
      else if (r.status[1] === 'unknown') pickSide = 1;
    }
    this._jumpPlayer(target, pickSide, p);
    return true;
  }

  step(dt) {
    if (this.phase !== 'ACTIVE') return;
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.events = [];
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; pp.y -= 20 * dt; return pp.ttl > 0; });
    this.shards = this.shards.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 280 * dt; s.ttl -= dt; return s.ttl > 0; });

    for (const p of this.players) {
      if (p.stunT > 0) p.stunT = Math.max(0, p.stunT - dt);
      if (p.jumpCd > 0) p.jumpCd = Math.max(0, p.jumpCd - dt);
      if (p.shoveCd > 0) p.shoveCd = Math.max(0, p.shoveCd - dt);
      if (!p.alive || p.finished || p.stunT > 0) continue;

      if (p.isBot) {
        p.botCd -= dt;
        if (p.botCd <= 0 && p.jumpCd <= 0) {
          p.botCd = 0.55 + Math.random() * 0.9;
          const nxt = p.row + 1;
          if (nxt < C.ROWS) {
            const r = this.rows[nxt];
            const ahead = this.players.some(o => o.id !== p.id && o.alive && !o.finished && o.row === p.row);
            if (ahead && p.shoveCd <= 0 && r.status[0] === 'unknown' && r.status[1] === 'unknown' && Math.random() < 0.35) {
              this._useShove(p);
            } else if (p.pebbles > 0 && r.status[0] === 'unknown' && r.status[1] === 'unknown' && Math.random() < 0.25) {
              this._usePebble(p, Math.random() < 0.5 ? 0 : 1);
            } else if (r.status[0] === 'safe') this._jumpPlayer(p, 0);
            else if (r.status[1] === 'safe') this._jumpPlayer(p, 1);
            else if (r.status[0] === 'broken' || r.status[0] === 'cracked') this._jumpPlayer(p, 1);
            else if (r.status[1] === 'broken' || r.status[1] === 'cracked') this._jumpPlayer(p, 0);
            else this._jumpPlayer(p, Math.random() < 0.5 ? 0 : 1);
          } else this._jumpPlayer(p, p.side);
        }
      } else {
        const inp = this.queue.get(p.id);
        if (inp) {
          this.queue.delete(p.id);
          if (inp.shove) this._useShove(p);
          else if (inp.pebble !== null) this._usePebble(p, inp.pebble);
          else if (inp.back && p.row >= 0 && p.jumpCd <= 0) { p.row = Math.max(-1, p.row - 1); p.jumpCd = C.JUMP_CD * 0.7; }
          else if (inp.step !== null && p.jumpCd <= 0) this._jumpPlayer(p, inp.step);
        }
      }

      const tgt = this._panelCenter(p.row, p.side);
      const laneOff = (this.players.indexOf(p) % 3 - 1) * 12;
      p.x += (tgt.x - p.x) * Math.min(1, dt * 11);
      p.y += (tgt.y + laneOff - p.y) * Math.min(1, dt * 11);
    }

    const activeLeft = this.players.filter(p => p.alive && !p.finished).length;
    if (activeLeft === 0 || this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  getRankedStandings() {
    return sortRankedContenders(
      this.players,
      p => (p.finished ? 100000 - p.finishRank * 500 : 0) + (p.alive ? 10000 : 0) + p.bestRow * 500 + p.hp * 120 - p.falls * 60 + p.shoves * 20,
      null
    );
  }

  // Never leak safeSide OR safe/cracked hints — only shattered ('broken') panels are revealed!
  getSnapshot() {
    return {
      mode: 'glass_bridge', phase: this.phase, timeLeft: Number(this.timeLeft.toFixed(1)), banner: this.banner,
      rows: this.rows.map(r => ({ idx: r.idx, status: r.status.map(st => (st === 'broken' ? 'broken' : 'unknown')) })),
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, isBot: p.isBot, alive: p.alive, finished: p.finished,
        row: p.row, side: p.side, x: Math.round(p.x), y: Math.round(p.y),
        hp: p.hp, pebbles: p.pebbles, bestRow: p.bestRow, falls: p.falls,
        shoveCd: Number(p.shoveCd.toFixed(1)), stun: p.stunT > 0, finishRank: p.finishRank
      })),
      shards: this.shards.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), t: Number(s.ttl.toFixed(2)) })),
      popups: this.popups.map(pp => ({ x: Math.round(pp.x), y: Math.round(pp.y), text: pp.text, color: pp.color, ttl: Number(pp.ttl.toFixed(2)) })),
      events: this.events
    };
  }
}

module.exports = { GlassBridgeEngine };
