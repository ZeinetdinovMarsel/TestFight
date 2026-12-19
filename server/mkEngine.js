'use strict';

const Shared = require('../shared/constants');
const { MK_CONST, MK_FIGHTERS, MK_FIGHTERS_BY_ID, clamp } = Shared;
const { handleFighterAttacks, stepFighterAtkHitbox } = require('./mkMoves');

class MkEngine {
  constructor(matchInfo, opts = {}) {
    this.tag = matchInfo.tag || 'Турнирный бой';
    this.roundsToWin = clamp(Number(opts.roundsToWin) || MK_CONST.ROUNDS_TO_WIN, 1, 3);
    this.round = 1;
    this.phase = 'ROUND_INTRO';
    this.phaseTimer = 1.25;
    this.hitstopT = 0;
    this.projectiles = [];
    this.fx = [];
    this.events = [];
    this.banner = `${matchInfo.pA.name} VS ${matchInfo.pB.name} — Раунд 1!`;
    this.winnerId = null;
    this.loserId = null;
    this.fighters = [this._makeFighter(matchInfo.pA, 0), this._makeFighter(matchInfo.pB, 1)];
  }

  _makeFighter(p, side) {
    const spec = MK_FIGHTERS_BY_ID[p.mkFighterId] || MK_FIGHTERS[p.seed % MK_FIGHTERS.length] || MK_FIGHTERS[0];
    return {
      id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
      side, specId: spec.id, hat: spec.hat, spec, roundWins: 0,
      x: side === 0 ? 330 : 790, y: MK_CONST.FLOOR_Y, vx: 0, vy: 0,
      dir: side === 0 ? 1 : -1, hp: spec.hp, maxHp: spec.hp,
      sp1Cd: 0, sp2Cd: 0, grabCd: 0, atkT: 0, atkKind: null, hitDone: false,
      hitConfirmed: false, chained: false, comboStep: 0, comboHits: 0, comboShowT: 0,
      hitstunT: 0, frozenT: 0, grabbedT: 0, knockdownT: 0, blockT: 0, parryT: 0,
      input: { mx: 0, jump: false, crouch: false, block: false, light: false, heavy: false, sp1: false, sp2: false, grab: false },
      botT: 0
    };
  }

  resetRound() {
    this.projectiles = [];
    this.fighters.forEach((f, idx) => {
      f.x = idx === 0 ? 330 : 790; f.y = MK_CONST.FLOOR_Y; f.vx = 0; f.vy = 0;
      f.dir = idx === 0 ? 1 : -1; f.hp = f.maxHp;
      f.sp1Cd = 0; f.sp2Cd = 0; f.grabCd = 0; f.atkT = 0; f.atkKind = null;
      f.hitstunT = 0; f.frozenT = 0; f.grabbedT = 0; f.knockdownT = 0; f.parryT = 0;
      f.comboHits = 0; f.comboShowT = 0; f.hitConfirmed = false; f.chained = false;
    });
    this.phase = 'ROUND_INTRO';
    this.phaseTimer = 1.1;
    this.banner = `Раунд ${this.round} — БОЙ!`;
  }

  setInput(id, inp) {
    const f = this.fighters.find(x => x.id === id);
    if (!f || !inp) return;
    const prev = f.input || {};
    f.input = {
      mx: clamp(Number(inp.mx) || 0, -1, 1),
      jump: Boolean(prev.jump || inp.jump),
      crouch: Boolean(inp.crouch),
      block: Boolean(inp.block),
      light: Boolean(prev.light || inp.light),
      heavy: Boolean(prev.heavy || inp.heavy),
      sp1: Boolean(prev.sp1 || inp.sp1),
      sp2: Boolean(prev.sp2 || inp.sp2),
      grab: Boolean(prev.grab || inp.grab)
    };
  }

  markDisconnected(id) {
    const f = this.fighters.find(x => x.id === id);
    if (f) f.disconnected = true;
  }

  _dealDamage(atk, def, dmg, kx, ky, stunSec, freezeSec = 0, label = '', canParryStun = true) {
    const blocking = def.input.block && def.hitstunT <= 0 && def.frozenT <= 0 && def.atkT <= 0 && def.grabbedT <= 0;
    if (blocking && def.parryT > 0) {
      if (canParryStun) { atk.hitstunT = 0.55; atk.vx = -atk.dir * 260; }
      this.events.push({ type: 'hit_block', x: def.x, y: def.y - 60 });
      this.fx.push({ kind: 'text', x: def.x, y: def.y - 125, text: 'ПАРИРОВАНИЕ!', col: '#38bdf8', ttl: 0.9 });
      return false;
    }
    const mult = blocking ? 0.2 : (atk.spec.dmgMult || 1);
    const deal = Math.max(1, Math.round(dmg * mult));
    def.hp = Math.max(0, def.hp - deal);
    def.vx = (kx || atk.dir * 220) * (blocking ? 0.45 : 1);
    if (!blocking) {
      def.vy = ky || 0;
      def.hitstunT = Math.max(def.hitstunT, stunSec);
      if (freezeSec > 0) def.frozenT = Math.max(def.frozenT, freezeSec);
    }
    this.hitstopT = blocking ? 0.03 : 0.055;
    this.events.push({ type: blocking ? 'hit_block' : 'hit', targetId: def.id, attackerId: atk.id, x: def.x, y: def.y - 60 });
    this.fx.push({ kind: blocking ? 'shield' : 'spark', x: def.x, y: def.y - 62, col: blocking ? '#38bdf8' : '#f97316', dir: atk.dir, ttl: 0.28 });
    this.fx.push({ kind: 'text', x: def.x, y: def.y - 115, text: blocking ? `БЛОК -${deal}` : (label || `-${deal}!`), col: blocking ? '#38bdf8' : '#ef4444', ttl: 0.75 });
    return !blocking;
  }

  _triggerSkill(f, fo, slot) {
    const sp = slot === 1 ? f.spec.sp1 : f.spec.sp2;
    if (slot === 1) f.sp1Cd = sp.cd; else f.sp2Cd = sp.cd;
    f.atkKind = sp.kind; f.atkT = 0.36; f.hitDone = false;
    this.events.push({ type: 'special', playerId: f.id });
    if (sp.kind === 'pull' || sp.kind === 'freeze' || sp.kind === 'fan' || sp.kind === 'lifesteal') {
      this.projectiles.push({ ownerId: f.id, kind: sp.kind, col: f.spec.color, x0: f.x + f.dir * 20, x: f.x + f.dir * 38, y: MK_CONST.FLOOR_Y - 68, vx: f.dir * 660, ttl: 1.5 });
    } else if (sp.kind === 'sky_bolt') {
      const targetX = clamp(f.x + f.dir * Math.min(240, Math.abs(fo.x - f.x)), MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      this.fx.push({ kind: 'bolt', x: targetX, y: MK_CONST.FLOOR_Y, col: '#fde047', ttl: 0.48 });
      if (Math.abs(fo.x - targetX) <= 85) this._dealDamage(f, fo, 14, f.dir * 170, -280, 0.35, 0, 'МОЛНИЯ!', false);
    } else if (sp.kind === 'quake') {
      this.fx.push({ kind: 'wave', x: f.x, y: MK_CONST.FLOOR_Y - 12, r: 320, col: '#dc2626', ttl: 0.45 });
      if (fo.y >= MK_CONST.FLOOR_Y - 22 && Math.abs(fo.x - f.x) <= 320) this._dealDamage(f, fo, 16, Math.sign(fo.x - f.x || f.dir) * 300, -320, 0.42, 0, 'СОТРЯС!', false);
    } else if (sp.kind === 'teleport') {
      this.fx.push({ kind: 'wave', x: f.x, y: f.y - 50, r: 75, col: f.spec.color, ttl: 0.28 });
      f.x = clamp(fo.x - fo.dir * 64, MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      f.dir = fo.x > f.x ? 1 : -1;
      this.fx.push({ kind: 'spark', x: f.x, y: f.y - 52, col: '#fde047', dir: f.dir, ttl: 0.32 });
    } else if (sp.kind === 'slide' || sp.kind === 'rush' || sp.kind === 'air_kick') {
      f.vx = f.dir * 690;
      if (sp.kind === 'air_kick') f.vy = -260;
      this.fx.push({ kind: 'slash', x: f.x + f.dir * 26, y: f.y - 50, dir: f.dir, col: f.spec.color, ttl: 0.28 });
    } else if (sp.kind === 'flame' || sp.kind === 'burst') {
      this.fx.push({ kind: 'flame', x: f.x + f.dir * 65, y: f.y - 62, dir: f.dir, col: sp.kind === 'burst' ? f.spec.color : '#f97316', ttl: 0.38 });
      if ((fo.x - f.x) * f.dir >= -24 && Math.abs(fo.x - f.x) < 155) this._dealDamage(f, fo, 16, f.dir * 340, -240, 0.38, 0, sp.kind === 'burst' ? 'ВЗРЫВ!' : 'ОГОНЬ!');
    }
  }

  _stepBot(b, fo, dt) {
    b.botT -= dt;
    if (b.botT > 0) return;
    b.botT = 0.12 + Math.random() * 0.13;
    const dist = Math.abs(fo.x - b.x);
    b.input = { mx: 0, jump: false, crouch: false, block: false, light: false, heavy: false, sp1: false, sp2: false, grab: false };
    if (b.atkT > 0 && b.hitConfirmed && dist < 125) {
      if (b.atkKind === 'l1') b.input.light = true;
      else if (Math.random() < 0.55) b.input.heavy = true; else b.input.light = true;
      return;
    }
    if (fo.input && fo.input.block && dist < 85 && b.grabCd <= 0 && Math.random() < 0.6) { b.input.grab = true; return; }
    if (fo.atkT > 0 && dist < 115 && Math.random() < 0.42) { b.input.block = true; return; }
    if (dist > 106) b.input.mx = fo.x > b.x ? 1 : -1;
    if (dist > 200 && b.sp1Cd <= 0 && Math.random() < 0.38) { b.input.sp1 = true; return; }
    if (dist > 145 && b.sp2Cd <= 0 && Math.random() < 0.3) { b.input.sp2 = true; return; }
    if (dist < 105) {
      const r = Math.random();
      if (r < 0.55) b.input.light = true;
      else if (r < 0.80) b.input.heavy = true;
      else if (r < 0.92 && b.grabCd <= 0) b.input.grab = true;
      else { b.input.crouch = true; b.input.heavy = true; }
    } else if (Math.random() < 0.16) { b.input.jump = true; }
  }

  step(dt) {
    this.events = [];
    this.fx = this.fx.filter(e => { e.ttl -= dt; return e.ttl > 0; });
    if (this.phase === 'FINISHED') return;
    if (this.hitstopT > 0) { this.hitstopT -= dt; return; }

    this.phaseTimer -= dt;
    if (this.phase === 'ROUND_INTRO') {
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHT'; this.phaseTimer = MK_CONST.ROUND_SEC;
        this.fighters.forEach(f => { f.input.light = false; f.input.heavy = false; f.input.sp1 = false; f.input.sp2 = false; f.input.jump = false; });
      }
      return;
    }
    if (this.phase === 'ROUND_END') {
      if (this.phaseTimer <= 0) {
        if (this.winnerId) { this.phase = 'FINISHED'; return; }
        this.round++; this.resetRound();
      }
      return;
    }

    const [a, b] = this.fighters;
    const pairs = [[a, b], [b, a]];
    pairs.forEach(([f, fo]) => {
      f.sp1Cd = Math.max(0, f.sp1Cd - dt); f.sp2Cd = Math.max(0, f.sp2Cd - dt); f.grabCd = Math.max(0, f.grabCd - dt);
      f.hitstunT = Math.max(0, f.hitstunT - dt); f.frozenT = Math.max(0, f.frozenT - dt);
      f.grabbedT = Math.max(0, f.grabbedT - dt); f.knockdownT = Math.max(0, f.knockdownT - dt);
      f.parryT = Math.max(0, f.parryT - dt); f.parryCd = Math.max(0, (f.parryCd || 0) - dt); f.comboShowT = Math.max(0, f.comboShowT - dt);
      if (f.atkT > 0) f.atkT = Math.max(0, f.atkT - dt);
      if (f.comboShowT <= 0 && fo.hitstunT <= 0 && fo.y >= MK_CONST.FLOOR_Y - 2) f.comboHits = 0;
      if (f.isBot || f.disconnected) this._stepBot(f, fo, dt);

      const busy = f.hitstunT > 0 || f.frozenT > 0 || f.grabbedT > 0 || f.knockdownT > 0;
      if (!busy) {
        if (f.atkT <= 0) f.dir = fo.x >= f.x ? 1 : -1;
        if (f.atkT <= 0 && f.input.block) {
          if (f.blockT <= 0 && f.parryCd <= 0) { f.parryT = 0.18; f.parryCd = 0.45; }
          f.blockT += dt; f.vx *= 0.8;
        } else {
          if (f.atkT <= 0) {
            f.blockT = 0;
            f.vx = f.input.mx * f.spec.speed;
            if (f.input.jump && f.y >= MK_CONST.FLOOR_Y - 1) f.vy = MK_CONST.JUMP_VEL;
          } else {
            f.vx *= Math.pow(0.22, dt);
          }
          handleFighterAttacks(this, f, fo, (a, b, slot) => this._triggerSkill(a, b, slot));
        }
        stepFighterAtkHitbox(this, f, fo, (a, b, d, kx, ky, st, fr, lb) => this._dealDamage(a, b, d, kx, ky, st, fr, lb));
      } else {
        f.atkT = 0; f.atkKind = '';
        f.vx *= Math.pow(0.08, dt);
      }
      if (f.grabbedT <= 0) f.vy += MK_CONST.GRAVITY * dt;
      f.x = clamp(f.x + f.vx * dt, MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      f.y += f.vy * dt;
      if (f.y >= MK_CONST.FLOOR_Y) { f.y = MK_CONST.FLOOR_Y; f.vy = 0; }
      f.input.light = false; f.input.heavy = false; f.input.sp1 = false; f.input.sp2 = false; f.input.jump = false; f.input.grab = false;
    });

    this.projectiles = this.projectiles.filter(pr => {
      pr.ttl -= dt; pr.x += pr.vx * dt;
      const fo = this.fighters.find(f => f.id !== pr.ownerId);
      const ow = this.fighters.find(f => f.id === pr.ownerId);
      if (fo && ow && Math.abs(fo.x - pr.x) < 42 && Math.abs(fo.y - 55 - pr.y) < 62) {
        if (pr.kind === 'pull') { fo.x = clamp(ow.x + ow.dir * 86, MK_CONST.LEFT_X, MK_CONST.RIGHT_X); this._dealDamage(ow, fo, 10, 0, 0, 0.55, 0, 'СЮДА!', false); }
        else if (pr.kind === 'freeze') this._dealDamage(ow, fo, 8, ow.dir * 90, 0, 0.85, 0.9, 'ЛЁД!', false);
        else if (pr.kind === 'lifesteal') { if (this._dealDamage(ow, fo, 11, ow.dir * 160, -140, 0.3, 0, '+6 HP!', false)) ow.hp = Math.min(ow.maxHp, ow.hp + 6); }
        else this._dealDamage(ow, fo, 12, ow.dir * 220, -150, 0.28, 0, 'ВЕЕР!', false);
        return false;
      }
      return pr.ttl > 0 && pr.x > MK_CONST.LEFT_X - 40 && pr.x < MK_CONST.RIGHT_X + 40;
    });

    if (Math.abs(a.x - b.x) < 52 && Math.abs(a.y - b.y) < 50) {
      const push = a.x <= b.x ? -1 : 1;
      a.x = clamp(a.x + push * 3, MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
      b.x = clamp(b.x - push * 3, MK_CONST.LEFT_X, MK_CONST.RIGHT_X);
    }

    if (a.hp <= 0 || b.hp <= 0 || this.phaseTimer <= 0) {
      const win = (a.hp === b.hp) ? (Math.random() < 0.5 ? a : b) : (a.hp > b.hp ? a : b);
      const los = win === a ? b : a;
      win.roundWins++;
      this.banner = win.roundWins >= this.roundsToWin ? `ФИНИШ! ПОБЕДИЛ ${win.name.toUpperCase()}!` : `КО! Раунд за ${win.name}!`;
      this.events.push({ type: 'ko' });
      this.phase = 'ROUND_END';
      this.phaseTimer = 1.6;
      if (win.roundWins >= this.roundsToWin) { this.winnerId = win.id; this.loserId = los.id; }
    }
  }

  getSnapshot() {
    return {
      mode: 'mk_fight', tag: this.tag, round: this.round, roundsToWin: this.roundsToWin,
      phase: this.phase, phaseLeft: Math.max(0, Number(this.phaseTimer.toFixed(1))),
      banner: this.banner, winnerId: this.winnerId, loserId: this.loserId,
      projectiles: this.projectiles, fx: this.fx,
      fighters: this.fighters.map(f => ({
        id: f.id, name: f.name, color: f.color, specId: f.specId, hat: f.hat,
        x: Math.round(f.x), y: Math.round(f.y), vx: Math.round(f.vx), vy: Math.round(f.vy), dir: f.dir, hp: f.hp, maxHp: f.maxHp,
        roundWins: f.roundWins, sp1Cd: Number(f.sp1Cd.toFixed(1)), sp2Cd: Number(f.sp2Cd.toFixed(1)), grabCd: Number(f.grabCd.toFixed(1)),
        atkKind: f.atkT > 0 ? f.atkKind : null, atkT: Number(f.atkT.toFixed(2)), comboStep: f.comboStep,
        comboHits: f.comboHits, comboShow: f.comboShowT > 0,
        hitstunOn: f.hitstunT > 0, grabbed: f.grabbedT > 0, knockdown: f.knockdownT > 0, parryOn: f.parryT > 0,
        blocking: Boolean(f.input.block && f.hitstunT <= 0 && f.frozenT <= 0 && f.grabbedT <= 0),
        frozen: f.frozenT > 0, stunned: f.hitstunT > 0, crouch: Boolean(f.input.crouch && f.y >= MK_CONST.FLOOR_Y - 1),
        sp1Name: f.spec.sp1.name, sp2Name: f.spec.sp2.name
      })),
      events: this.events
    };
  }
}

module.exports = { MkEngine };
