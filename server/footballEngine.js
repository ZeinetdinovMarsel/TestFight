'use strict';

const Shared = require('../shared/constants');
const { FB_CONST, FB_EGO_IDS, clamp, pickFinalChampionAndLoser, sortRankedContenders } = Shared;

class FootballEngine {
  constructor(opts = {}) {
    this.timeLeft = clamp(Number(opts.duration) || FB_CONST.DURATION_SEC, 30, 120);
    this.phase = 'LIVE';
    this.goalPauseT = 0;
    this.lastGoal = null;
    this.scoreBlue = 0;
    this.scoreRed = 0;
    this.players = [];
    this.keepers = [];
    this.bullets = [];
    this.slashes = [];
    this.popups = [];
    this.events = [];
    this.banner = 'Аниме-Футбол: атакуй вражеские ворота, отбирай ножом [E] и стань [Q]!';
    this.ball = { x: 560, y: 345, vx: 0, vy: 0, spin: 0, ownerId: null, pickupLockT: 0, fireT: 0, lastTouchTeam: null };
  }

  initMatch(participants) {
    const mid = Math.ceil(participants.length / 2);
    this.players = participants.map((p, i) => {
      const team = i % 2 === 0 ? 'BLUE' : 'RED';
      const row = Math.floor(i / 2);
      const x = team === 'BLUE' ? 350 - (row % 2) * 75 : 770 + (row % 2) * 75;
      const y = 240 + (row % Math.max(1, mid)) * 105;
      return {
        id: p.id, name: p.name, color: team === 'BLUE' ? '#2563eb' : '#dc2626',
        origColor: p.color, weaponId: p.weaponId, isBot: Boolean(p.isBot), disconnected: Boolean(p.disconnected),
        team, egoId: FB_EGO_IDS[i % FB_EGO_IDS.length],
        x, y, vx: 0, vy: 0, aimAngle: team === 'BLUE' ? 0 : Math.PI,
        score: 0, goals: 0, steals: 0, stunT: 0, knifeCd: 0, gunCd: 0, egoCd: 0, swingT: 0, shootT: 0,
        ghostT: 0, meteorArmed: false,
        input: { mx: 0, my: 0, aimAngle: 0, kick: false, power: 1, knife: false, gun: false, ego: false },
        botT: 0
      };
    });
    this.keepers = [
      { id: 'gk_blue', team: 'BLUE', x: FB_CONST.X0 + 24, y: 345, color: '#1e40af', saveT: 0 },
      { id: 'gk_red',  team: 'RED',  x: FB_CONST.X1 - 24, y: 345, color: '#991b1b', saveT: 0 }
    ];
    this.resetKickoff();
  }

  resetKickoff() {
    this.ball = { x: 560, y: 345, vx: 0, vy: 0, spin: 0, ownerId: null, pickupLockT: 0.25, fireT: 0, lastTouchTeam: null };
    this.lastGoal = null;
    this.bullets = [];
    let bIdx = 0, rIdx = 0;
    this.players.forEach(p => {
      const slot = p.team === 'BLUE' ? bIdx++ : rIdx++;
      p.x = p.team === 'BLUE' ? 380 - (slot % 2) * 85 : 740 + (slot % 2) * 85;
      p.y = clamp(235 + (slot * 85) % 240, FB_CONST.Y0 + 35, FB_CONST.Y1 - 35);
      p.vx = 0; p.vy = 0; p.stunT = 0;
    });
  }

  setInput(id, inp) {
    const p = this.players.find(x => x.id === id);
    if (!p || !inp) return;
    p.input = {
      mx: clamp(Number(inp.mx) || 0, -1, 1),
      my: clamp(Number(inp.my) || 0, -1, 1),
      aimAngle: Number.isFinite(inp.aimAngle) ? inp.aimAngle : p.aimAngle,
      kick: Boolean(p.input.kick || inp.kick),
      power: clamp(Number(inp.power) || 0.9, 0.45, 1.35),
      knife: Boolean(p.input.knife || inp.knife),
      gun: Boolean(p.input.gun || inp.gun),
      ego: Boolean(p.input.ego || inp.ego)
    };
  }

  markDisconnected(id) {
    const p = this.players.find(x => x.id === id);
    if (p) p.disconnected = true;
  }

  _stepBot(b, dt) {
    b.botT -= dt;
    if (b.botT > 0) return;
    b.botT = 0.14 + Math.random() * 0.12;
    const gX = b.team === 'BLUE' ? FB_CONST.X1 : FB_CONST.X0;
    const owner = this.players.find(x => x.id === this.ball.ownerId);
    b.input = { mx: 0, my: 0, aimAngle: b.aimAngle, kick: false, power: 1.05, knife: false, gun: false, ego: false };

    if (this.ball.ownerId === b.id) {
      const angGoal = Math.atan2(345 - b.y, gX - b.x);
      b.input.mx = Math.cos(angGoal); b.input.my = Math.sin(angGoal); b.input.aimAngle = angGoal;
      if (b.egoCd <= 0 && Math.random() < 0.35) b.input.ego = true;
      if (Math.hypot(gX - b.x, 345 - b.y) < 340) { b.input.kick = true; b.input.power = 1.25; }
    } else {
      const angBall = Math.atan2(this.ball.y - b.y, this.ball.x - b.x);
      b.input.mx = Math.cos(angBall); b.input.my = Math.sin(angBall); b.input.aimAngle = angBall;
      if (owner && owner.team !== b.team) {
        const d = Math.hypot(owner.x - b.x, owner.y - b.y);
        if (d < 68 && b.knifeCd <= 0) b.input.knife = true;
        else if (d < 360 && b.gunCd <= 0 && Math.random() < 0.35) {
          b.input.aimAngle = Math.atan2(owner.y - b.y, owner.x - b.x);
          b.input.gun = true;
        }
      }
      if (!owner && b.egoId === 'magnet' && b.egoCd <= 0 && Math.hypot(this.ball.x - b.x, this.ball.y - b.y) < 190) b.input.ego = true;
    }
  }

  _useKnife(p) {
    p.knifeCd = FB_CONST.KNIFE_CD; p.swingT = 0.28;
    const ang = p.aimAngle;
    p.vx += Math.cos(ang) * 320; p.vy += Math.sin(ang) * 320;
    this.slashes.push({ x: p.x + Math.cos(ang) * 28, y: p.y + Math.sin(ang) * 28, a: ang, col: p.color, ttl: 0.25 });
    this.events.push({ type: 'whiff', playerId: p.id });
    for (const fo of this.players) {
      if (fo.team === p.team || fo.ghostT > 0) continue;
      if (Math.hypot(fo.x - p.x, fo.y - p.y) < 68) {
        fo.stunT = 0.9; p.score += 15; p.steals++;
        if (this.ball.ownerId === fo.id) { this.ball.ownerId = p.id; this.ball.pickupLockT = 0.2; }
        this.events.push({ type: 'hit', targetId: fo.id, attackerId: p.id, x: fo.x, y: fo.y });
        this.popups.push({ x: fo.x, y: fo.y - 28, text: 'НОЖ-ПЕРЕХВАТ!', col: p.color, ttl: 0.9 });
      }
    }
  }

  _useGun(p) {
    p.gunCd = FB_CONST.GUN_CD; p.shootT = 0.26;
    const ang = p.aimAngle;
    this.bullets.push({ ownerId: p.id, team: p.team, x: p.x + Math.cos(ang) * 22, y: p.y + Math.sin(ang) * 22, vx: Math.cos(ang) * 690, vy: Math.sin(ang) * 690, ttl: 0.85, col: p.color });
    this.events.push({ type: 'shoot', playerId: p.id, x: p.x, y: p.y });
  }

  _useEgo(p) {
    if (p.egoId === 'meteor') {
      p.egoCd = FB_CONST.EGO_CD; p.meteorArmed = true;
      this.popups.push({ x: p.x, y: p.y - 28, text: 'МЕТЕОР ГОТОВ!', col: '#f97316', ttl: 0.9 });
    } else if (p.egoId === 'phantom') {
      p.egoCd = FB_CONST.EGO_CD; p.ghostT = 1.25;
      this.popups.push({ x: p.x, y: p.y - 28, text: 'ПРИЗРАК!', col: '#8b5cf6', ttl: 0.9 });
    } else {
      if (Math.hypot(this.ball.x - p.x, this.ball.y - p.y) >= 220 || this.ball.ownerId) return;
      p.egoCd = FB_CONST.EGO_CD; this.ball.ownerId = p.id;
      this.popups.push({ x: p.x, y: p.y - 28, text: 'МАГНИТ!', col: '#0284c7', ttl: 0.9 });
    }
    this.events.push({ type: 'special', playerId: p.id });
  }

  step(dt) {
    this.events = [];
    this.slashes = this.slashes.filter(s => { s.ttl -= dt; return s.ttl > 0; });
    this.popups = this.popups.filter(pp => { pp.ttl -= dt; return pp.ttl > 0; });
    if (this.phase === 'FINISHED') return;
    if (this.goalPauseT > 0) {
      this.goalPauseT -= dt;
      for (const p of this.players) { p.input.kick = false; p.input.knife = false; p.input.gun = false; p.input.ego = false; }
      if (this.goalPauseT <= 0) {
        if (this.scoreBlue >= FB_CONST.MAX_GOALS || this.scoreRed >= FB_CONST.MAX_GOALS) { this.phase = 'FINISHED'; return; }
        this.resetKickoff();
      }
      return;
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.ball.pickupLockT = Math.max(0, this.ball.pickupLockT - dt);
    this.ball.fireT = Math.max(0, this.ball.fireT - dt);

    for (const p of this.players) {
      if (p.isBot || p.disconnected) this._stepBot(p, dt);
      p.stunT = Math.max(0, p.stunT - dt); p.knifeCd = Math.max(0, p.knifeCd - dt);
      p.gunCd = Math.max(0, p.gunCd - dt); p.egoCd = Math.max(0, p.egoCd - dt);
      p.swingT = Math.max(0, p.swingT - dt); p.shootT = Math.max(0, p.shootT - dt);
      p.ghostT = Math.max(0, p.ghostT - dt);
      p.aimAngle = p.input.aimAngle;

      if (p.stunT <= 0) {
        const spd = FB_CONST.RUN_SPD * (p.ghostT > 0 ? 1.55 : (this.ball.ownerId === p.id ? 0.92 : 1));
        const l = Math.hypot(p.input.mx, p.input.my);
        p.vx += ((l > 0.05 ? (p.input.mx / l) * spd : 0) - p.vx) * Math.min(1, 14 * dt);
        p.vy += ((l > 0.05 ? (p.input.my / l) * spd : 0) - p.vy) * Math.min(1, 14 * dt);
        if (p.input.knife && p.knifeCd <= 0) this._useKnife(p);
        if (p.input.gun && p.gunCd <= 0) this._useGun(p);
        if (p.input.ego && p.egoCd <= 0) this._useEgo(p);
        if (p.input.kick && this.ball.ownerId === p.id) {
          const pw = 560 * p.input.power * (p.meteorArmed ? 1.65 : 1);
          this.ball.ownerId = null; this.ball.pickupLockT = 0.22;
          this.ball.vx = Math.cos(p.aimAngle) * pw; this.ball.vy = Math.sin(p.aimAngle) * pw;
          if (p.meteorArmed) { this.ball.fireT = 1.1; p.meteorArmed = false; }
          this.ball.lastTouchTeam = p.team; this.ball.lastShooterId = p.id;
          this.events.push({ type: 'shove', playerId: p.id, x: p.x, y: p.y });
        }
      } else { p.vx *= 0.85; p.vy *= 0.85; }
      p.x = clamp(p.x + p.vx * dt, FB_CONST.X0 + 18, FB_CONST.X1 - 18);
      p.y = clamp(p.y + p.vy * dt, FB_CONST.Y0 + 8, FB_CONST.Y1 - 8);
      p.input.kick = false; p.input.knife = false; p.input.gun = false; p.input.ego = false;
    }

    this.bullets = this.bullets.filter(bl => {
      bl.ttl -= dt; bl.x += bl.vx * dt; bl.y += bl.vy * dt;
      for (const fo of this.players) {
        if (fo.team === bl.team || fo.ghostT > 0) continue;
        if (Math.hypot(fo.x - bl.x, fo.y - bl.y) < 22) {
          fo.stunT = 0.85;
          if (this.ball.ownerId === fo.id) { this.ball.ownerId = null; this.ball.pickupLockT = 0.22; this.ball.lastShooterId = null; this.ball.vx = bl.vx * 0.45; this.ball.vy = bl.vy * 0.45; }
          const ow = this.players.find(u => u.id === bl.ownerId);
          if (ow) ow.score += 12;
          this.events.push({ type: 'hit', targetId: fo.id, attackerId: bl.ownerId, x: fo.x, y: fo.y });
          this.popups.push({ x: fo.x, y: fo.y - 28, text: 'СТАН!', col: '#ef4444', ttl: 0.85 });
          return false;
        }
      }
      return bl.ttl > 0 && bl.x >= FB_CONST.X0 - 30 && bl.x <= FB_CONST.X1 + 30;
    });

    if (this.ball.ownerId) {
      const own = this.players.find(u => u.id === this.ball.ownerId);
      if (!own || own.stunT > 0) this.ball.ownerId = null;
      else {
        this.ball.x = clamp(own.x + Math.cos(own.aimAngle) * 24, FB_CONST.X0 + FB_CONST.BALL_R + 2, FB_CONST.X1 - FB_CONST.BALL_R - 2);
        this.ball.y = clamp(own.y + Math.sin(own.aimAngle) * 24, FB_CONST.Y0 + FB_CONST.BALL_R, FB_CONST.Y1 - FB_CONST.BALL_R);
        this.ball.vx = 0; this.ball.vy = 0;
      }
    } else {
      this.ball.x += this.ball.vx * dt; this.ball.y += this.ball.vy * dt;
      this.ball.spin = ((this.ball.spin || 0) + Math.hypot(this.ball.vx, this.ball.vy) * dt * 0.045) % 6.283;
      this.ball.vx *= Math.pow(0.32, dt); this.ball.vy *= Math.pow(0.32, dt);
      if (this.ball.y < FB_CONST.Y0 + FB_CONST.BALL_R || this.ball.y > FB_CONST.Y1 - FB_CONST.BALL_R) {
        this.ball.vy *= -0.82;
        this.ball.y = clamp(this.ball.y, FB_CONST.Y0 + FB_CONST.BALL_R, FB_CONST.Y1 - FB_CONST.BALL_R);
      }
      for (const gk of this.keepers) {
        gk.saveT = Math.max(0, (gk.saveT || 0) - dt);
        const ty = clamp(this.ball.y, FB_CONST.GY0 + 18, FB_CONST.GY1 - 18);
        gk.y += (ty - gk.y) * Math.min(1, 3.6 * dt);
        if (Math.hypot(this.ball.x - gk.x, this.ball.y - gk.y) < 25 && this.ball.fireT <= 0) {
          this.ball.vx = gk.team === 'BLUE' ? 380 : -380;
          this.ball.vy = (Math.random() - 0.5) * 240; gk.saveT = 0.45;
          this.popups.push({ x: gk.x, y: gk.y - 26, text: 'СЕЙВ!', col: gk.color, ttl: 0.8 });
        }
      }
      const inGoalBand = this.ball.y >= FB_CONST.GY0 && this.ball.y <= FB_CONST.GY1;
      if (inGoalBand && (this.ball.x <= FB_CONST.X0 || this.ball.x >= FB_CONST.X1)) {
        const redScored = this.ball.x <= FB_CONST.X0;
        if (redScored) this.scoreRed++; else this.scoreBlue++;
        const scP = this.players.find(u => u.id === this.ball.lastShooterId && ((redScored && u.team === 'RED') || (!redScored && u.team === 'BLUE')));
        if (scP) { scP.goals++; scP.score += 50; }
        this.lastGoal = { team: redScored ? 'RED' : 'BLUE', scorerName: scP ? scP.name : 'Автогол' };
        this.banner = `ГОООЛ! ${redScored ? 'КРАСНЫЕ' : 'СИНИЕ'} ЗАБИЛИ! (${this.scoreBlue} : ${this.scoreRed})`;
        this.events.push({ type: 'goal', x: this.ball.x, y: this.ball.y });
        this.goalPauseT = 1.6;
        return;
      }
      if (!inGoalBand && (this.ball.x < FB_CONST.X0 + FB_CONST.BALL_R || this.ball.x > FB_CONST.X1 - FB_CONST.BALL_R)) {
        this.ball.vx *= -0.8;
        this.ball.x = clamp(this.ball.x, FB_CONST.X0 + FB_CONST.BALL_R, FB_CONST.X1 - FB_CONST.BALL_R);
      }
      if (this.ball.pickupLockT <= 0) {
        for (const p of this.players) {
          if (p.stunT <= 0 && Math.hypot(this.ball.x - p.x, this.ball.y - p.y) < 28) {
            this.ball.ownerId = p.id; this.ball.lastTouchTeam = p.team; this.ball.fireT = 0; break;
          }
        }
      }
    }
    if (this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  getRankedStandings() {
    const winTeam = this.scoreBlue > this.scoreRed ? 'BLUE' : (this.scoreRed > this.scoreBlue ? 'RED' : null);
    return sortRankedContenders(this.players, p => (winTeam && p.team === winTeam ? 10000 : 0) + p.score, null);
  }

  getSnapshot() {
    return {
      mode: 'football', phase: this.phase, timeLeft: Math.max(0, Number(this.timeLeft.toFixed(1))),
      goalPauseT: Number(Math.max(0, this.goalPauseT).toFixed(2)), lastGoal: this.lastGoal,
      scoreBlue: this.scoreBlue, scoreRed: this.scoreRed, banner: this.banner,
      ball: this.ball, keepers: this.keepers, bullets: this.bullets, slashes: this.slashes, popups: this.popups,
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, team: p.team, egoId: p.egoId,
        x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy),
        aimAngle: Number(p.aimAngle.toFixed(2)),
        score: p.score, goals: p.goals, steals: p.steals,
        stunOn: p.stunT > 0, ghostOn: p.ghostT > 0, meteorArmed: p.meteorArmed,
        swingOn: p.swingT > 0, shootOn: p.shootT > 0,
        knifeCd: Number(p.knifeCd.toFixed(1)), gunCd: Number(p.gunCd.toFixed(1)), egoCd: Number(p.egoCd.toFixed(1))
      })),
      events: this.events
    };
  }
}

module.exports = { FootballEngine };
