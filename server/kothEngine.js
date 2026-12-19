'use strict';

const Shared = require('../shared/constants');
const { KOTH_CONST, KOTH_ORBS, getKothFloorZ, pickFinalChampionAndLoser } = Shared;
const { tryFireKothWeapon, stepKothShotsAndDrops } = require('./kothWeapons');

class KothEngine {
  constructor(opts = {}) {
    this.duration = Math.max(30, Number(opts.duration) || KOTH_CONST.DURATION_SEC);
    this.timeLeft = this.duration;
    this.players = [];
    this.playersById = new Map();
    this.orbs = [];
    this.weaponDrops = [];
    this.shots = [];
    this.waves = [];
    this.popups = [];
    this.events = [];
    this.nextOrbAt = 3.5;
    this.nextDropAt = 3.0;
    this.orbSeq = 1;
    this.dropSeq = 1;
    this.shotSeq = 1;
    this.outerGone = false;
    this.elapsed = 0;
    this.phase = 'LIVE';
  }

  initMatch(participants) {
    const n = Math.max(1, participants.length);
    this.players = participants.map((p, i) => {
      const a = (Math.PI * 2 * i) / n;
      const rad = KOTH_CONST.MID_R - 35;
      const obj = {
        id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), idx: i,
        x: Math.cos(a) * rad, y: Math.sin(a) * rad, z: KOTH_CONST.MID_Z,
        vx: 0, vy: 0, vz: 0, yaw: a + Math.PI,
        alive: true, respawnLeft: 0, parachuteT: 0,
        dashCd: 0, dashT: 0, waveCd: 0, fireCd: 0, swingT: 0,
        weaponId: 'bat', ammo: 99, shield: false, speedT: 0, heavyT: 0,
        score: 0, kos: 0, falls: 0, lastHitBy: null, lastHitAt: -10,
        input: { mx: 0, my: 0, yaw: a + Math.PI, jump: false, dash: false, wave: false, fire: false }
      };
      this.playersById.set(obj.id, obj);
      return obj;
    });
  }

  setInput(id, msg) {
    const p = this.playersById.get(id);
    if (!p || p.isBot || !msg || typeof msg !== 'object') return;
    const prev = p.input;
    p.input = {
      mx: Math.max(-1, Math.min(1, Number(msg.mx) || 0)),
      my: Math.max(-1, Math.min(1, Number(msg.my) || 0)),
      yaw: Number.isFinite(msg.yaw) ? msg.yaw : p.yaw,
      jump: Boolean(prev.jump || msg.jump),
      dash: Boolean(prev.dash || msg.dash),
      wave: Boolean(prev.wave || msg.wave),
      fire: Boolean(prev.fire || msg.fire)
    };
  }

  getLeaderId() {
    let best = null;
    for (const p of this.players) {
      if (!best || p.score > best.score) best = p;
    }
    return best && best.score > 0 ? best.id : null;
  }

  stepBot(b, dt, leaderId) {
    b._thinkT = (b._thinkT || 0) - dt;
    if (b._thinkT <= 0) {
      b._thinkT = 0.25 + Math.random() * 0.3;
      b._jit = (Math.random() - 0.5) * 0.9;
    }
    const dist = Math.hypot(b.x, b.y);
    let gx = 0, gy = 0;
    const nearOrb = this.orbs.find(o => Math.hypot(o.x - b.x, o.y - b.y) < 160);
    if (dist > KOTH_CONST.CROWN_R * 0.85) { gx = 0; gy = 0; }
    else if (nearOrb) { gx = nearOrb.x; gy = nearOrb.y; }
    else {
      const tgt = this.players.find(o => o.alive && o.id !== b.id && (o.id === leaderId || Math.hypot(o.x - b.x, o.y - b.y) < 120));
      if (tgt) { gx = tgt.x; gy = tgt.y; }
    }
    const ang = Math.atan2(gy - b.y, gx - b.x) + (b._jit || 0);
    const edgeUrgency = dist > (this.outerGone ? KOTH_CONST.MID_R - 45 : KOTH_CONST.OUTER_R - 55);
    const dirA = edgeUrgency ? Math.atan2(-b.y, -b.x) : ang;
    b.input = {
      mx: Math.cos(dirA), my: Math.sin(dirA), yaw: dirA,
      jump: edgeUrgency && Math.random() < 0.15,
      dash: b.dashCd <= 0 && !edgeUrgency && Math.random() < 0.08,
      wave: b.waveCd <= 0 && dist < 130 && Math.random() < 0.12 && this.players.some(o => o.alive && o.id !== b.id && Math.hypot(o.x - b.x, o.y - b.y) < 85),
      fire: b.fireCd <= 0 && Math.random() < 0.14 && this.players.some(o => o.alive && o.id !== b.id && Math.hypot(o.x - b.x, o.y - b.y) < (b.weaponId === 'bat' ? 54 : 260))
    };
  }

  applyKnock(tgt, vxAdd, vyAdd, vzAdd, src) {
    if (tgt.shield) {
      tgt.shield = false;
      this.popups.push({ x: tgt.x, y: tgt.y, z: tgt.z + 32, text: 'БЛОК!', color: '#a855f7', ttl: 1.0 });
      return;
    }
    const leaderMult = tgt.id === this.getLeaderId() ? 1.2 : 1.0;
    const heavyMult = src && src.heavyT > 0 ? 1.45 : 1.0;
    const m = leaderMult * heavyMult;
    tgt.vx = Math.max(-850, Math.min(850, tgt.vx + vxAdd * m));
    tgt.vy = Math.max(-850, Math.min(850, tgt.vy + vyAdd * m));
    tgt.vz = Math.min(620, Math.max(tgt.vz, vzAdd * m));
    if (src) { tgt.lastHitBy = src.id; tgt.lastHitAt = this.elapsed; }
  }

  respawn(p) {
    const a = Math.random() * Math.PI * 2;
    const r = KOTH_CONST.CROWN_R * 0.9 + Math.random() * 90;
    p.x = Math.cos(a) * r; p.y = Math.sin(a) * r; p.z = 165;
    p.vx = 0; p.vy = 0; p.vz = -40; p.alive = true; p.parachuteT = 1.1;
    p.lastHitBy = null; p.dashT = 0;
  }

  step(dt) {
    if (this.phase !== 'LIVE') return;
    this.events = [];
    this.elapsed += dt;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    const wasOuterGone = this.outerGone;
    this.outerGone = this.timeLeft <= KOTH_CONST.COLLAPSE_AT_SEC;
    if (this.outerGone && !wasOuterGone) {
      const keepR = KOTH_CONST.MID_R - 18;
      this.orbs = this.orbs.filter(o => Math.hypot(o.x, o.y) <= keepR);
      this.weaponDrops = this.weaponDrops.filter(d => Math.hypot(d.x, d.y) <= keepR);
    }
    const isHeat = this.timeLeft <= KOTH_CONST.HEAT_SEC;
    const mult = isHeat ? 2 : 1;
    const leaderId = this.getLeaderId();

    this.nextOrbAt -= dt;
    if (this.nextOrbAt <= 0 && this.orbs.length < KOTH_CONST.ORBS_MAX) {
      this.nextOrbAt = 5.5;
      const keys = Object.keys(KOTH_ORBS);
      const kind = keys[Math.floor(Math.random() * keys.length)];
      const a = Math.random() * Math.PI * 2, rad = 40 + Math.random() * (KOTH_CONST.MID_R - 70);
      this.orbs.push({ id: this.orbSeq++, kind, x: Math.cos(a) * rad, y: Math.sin(a) * rad, z: getKothFloorZ(Math.cos(a) * rad, Math.sin(a) * rad, this.outerGone) + 18 });
    }

    for (const p of this.players) {
      if (!p.alive) {
        if (p.input) { p.input.jump = false; p.input.dash = false; p.input.wave = false; p.input.fire = false; }
        if (!p.disconnected) { p.respawnLeft = Math.max(0, p.respawnLeft - dt); if (p.respawnLeft === 0) this.respawn(p); }
        continue;
      }
      if (p.isBot) this.stepBot(p, dt, leaderId);
      p.dashCd = Math.max(0, p.dashCd - dt); p.dashT = Math.max(0, p.dashT - dt);
      p.waveCd = Math.max(0, p.waveCd - dt); p.fireCd = Math.max(0, p.fireCd - dt);
      p.swingT = Math.max(0, p.swingT - dt); p.speedT = Math.max(0, p.speedT - dt);
      p.heavyT = Math.max(0, p.heavyT - dt); p.parachuteT = Math.max(0, p.parachuteT - dt);

      const inp = p.input;
      let mx = inp.mx, my = inp.my;
      const ml = Math.hypot(mx, my);
      if (ml > 1e-4) { mx /= ml; my /= ml; p.yaw = Math.atan2(my, mx); }
      else if (Number.isFinite(inp.yaw)) p.yaw = inp.yaw;

      if (inp.dash && p.dashCd <= 0) {
        p.dashCd = KOTH_CONST.DASH_CD; p.dashT = KOTH_CONST.DASH_DUR;
        const da = ml > 0.1 ? Math.atan2(my, mx) : p.yaw;
        p.vx = Math.cos(da) * KOTH_CONST.DASH_SPEED; p.vy = Math.sin(da) * KOTH_CONST.DASH_SPEED;
        this.events.push({ type: 'koth_dash', id: p.id });
      }
      if (inp.fire && p.fireCd <= 0) tryFireKothWeapon(this, p);
      if (inp.wave && p.waveCd <= 0) {
        p.waveCd = KOTH_CONST.WAVE_CD;
        this.waves.push({ x: p.x, y: p.y, z: p.z + 6, color: p.color, r: KOTH_CONST.WAVE_R, ttl: 0.4 });
        this.events.push({ type: 'koth_wave', id: p.id });
        for (const o of this.players) {
          if (!o.alive || o.id === p.id) continue;
          const d = Math.hypot(o.x - p.x, o.y - p.y);
          if (d <= KOTH_CONST.WAVE_R && Math.abs(o.z - p.z) < 48) {
            const ang = Math.atan2(o.y - p.y, o.x - p.x);
            this.applyKnock(o, Math.cos(ang) * 440, Math.sin(ang) * 440, 210, p);
          }
        }
      }

      const flr = getKothFloorZ(p.x, p.y, this.outerGone);
      const onGnd = p.z <= flr + 1 && p.vz <= 0 && flr >= -100;
      if (inp.jump && onGnd) p.vz = KOTH_CONST.JUMP_VEL;
      if (p.dashT <= 0) {
        const spd = KOTH_CONST.MOVE_SPEED * (p.speedT > 0 ? 1.45 : 1);
        const acc = onGnd ? 11 : 4.5;
        p.vx += (mx * spd - p.vx) * Math.min(1, acc * dt);
        p.vy += (my * spd - p.vy) * Math.min(1, acc * dt);
      }
      const prevZ = p.z;
      p.vz -= (p.parachuteT > 0 ? KOTH_CONST.GRAVITY * 0.25 : KOTH_CONST.GRAVITY) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const nextF = getKothFloorZ(p.x, p.y, this.outerGone);
      if (nextF > -100 && prevZ >= nextF - 4 && p.z <= nextF && p.vz <= 0) {
        p.z = nextF; p.vz = 0; p.parachuteT = 0;
      }
      inp.jump = false; inp.dash = false; inp.wave = false; inp.fire = false;

      if (p.z < -95) {
        p.alive = false; p.falls++; p.respawnLeft = KOTH_CONST.RESPAWN_SEC;
        p.score = Math.max(0, p.score - 4);
        const killer = (this.elapsed - p.lastHitAt < 4.5) && this.playersById.get(p.lastHitBy);
        if (killer) {
          killer.kos++; killer.score += 18 * mult;
          this.popups.push({ x: p.x, y: p.y, z: 24, text: `+${18 * mult} КО!`, color: killer.color, ttl: 1.3 });
        }
        continue;
      }
      const dist = Math.hypot(p.x, p.y);
      if (p.z >= 0) {
        if (dist <= KOTH_CONST.CROWN_R) p.score += 12 * mult * dt;
        else if (dist <= KOTH_CONST.MID_R) p.score += 4 * mult * dt;
      }
      for (let oi = this.orbs.length - 1; oi >= 0; oi--) {
        const o = this.orbs[oi];
        if (Math.hypot(o.x - p.x, o.y - p.y) < 28 && Math.abs(o.z - (p.z + 16)) < 36) {
          if (o.kind === 'feather') { p.speedT = KOTH_ORBS.feather.dur; p.dashCd = 0; }
          else if (o.kind === 'anchor') p.heavyT = KOTH_ORBS.anchor.dur;
          else p.shield = true;
          this.popups.push({ x: p.x, y: p.y, z: p.z + 36, text: KOTH_ORBS[o.kind].name, color: KOTH_ORBS[o.kind].color, ttl: 1.3 });
          this.orbs.splice(oi, 1);
        }
      }
    }

    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i]; if (!a.alive) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j]; if (!b.alive || Math.abs(a.z - b.z) > 28) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (d > 0.1 && d < KOTH_CONST.PLAYER_R * 2) {
          const nx = dx / d, ny = dy / d, ov = KOTH_CONST.PLAYER_R * 2 - d;
          a.x -= nx * ov * 0.5; a.y -= ny * ov * 0.5;
          b.x += nx * ov * 0.5; b.y += ny * ov * 0.5;
          if (a.dashT > 0) this.applyKnock(b, nx * 490, ny * 490, 220, a);
          if (b.dashT > 0) this.applyKnock(a, -nx * 490, -ny * 490, 220, b);
        }
      }
    }
    stepKothShotsAndDrops(this, dt);
    for (let i = this.waves.length - 1; i >= 0; i--) if ((this.waves[i].ttl -= dt) <= 0) this.waves.splice(i, 1);
    for (let i = this.popups.length - 1; i >= 0; i--) if ((this.popups[i].ttl -= dt) <= 0) this.popups.splice(i, 1);
    if (this.timeLeft <= 0) this.phase = 'FINISHED';
  }

  markDisconnected(id) {
    const p = this.playersById.get(id);
    if (p) { p.disconnected = true; p.alive = false; }
  }

  getRankedStandings() {
    return this.players.slice().sort((a, b) => (Math.round(b.score) - Math.round(a.score)) || (b.kos - a.kos) || (a.falls - b.falls));
  }

  getFinalOutcome() {
    const ranked = this.getRankedStandings();
    return pickFinalChampionAndLoser(this.players, ranked, null, p => Math.round(p.score));
  }

  getSnapshot() {
    const leaderId = this.getLeaderId();
    const out = {
      mode: 'koth',
      phase: this.phase,
      timeLeft: Math.round(this.timeLeft * 10) / 10,
      outerGone: this.outerGone,
      heat: this.timeLeft <= KOTH_CONST.HEAT_SEC,
      leaderId,
      orbs: this.orbs.map(o => ({ id: o.id, kind: o.kind, x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z) })),
      drops: this.weaponDrops.map(d => ({ id: d.id, kind: d.kind, x: Math.round(d.x), y: Math.round(d.y), z: Math.round(d.z) })),
      shots: this.shots.map(s => ({ id: s.id, kind: s.kind, color: s.color, x: Math.round(s.x), y: Math.round(s.y), z: Math.round(s.z) })),
      waves: this.waves.map(w => ({ x: Math.round(w.x), y: Math.round(w.y), z: Math.round(w.z), r: w.r, ttl: Math.round(w.ttl * 100) / 100, color: w.color })),
      popups: this.popups.map(pp => ({ x: Math.round(pp.x), y: Math.round(pp.y), z: Math.round(pp.z), text: pp.text, color: pp.color, ttl: Math.round(pp.ttl * 100) / 100 })),
      players: this.players.map(p => ({
        id: p.id, name: p.name, color: p.color, isBot: p.isBot,
        x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, z: Math.round(p.z * 10) / 10,
        yaw: Math.round(p.yaw * 100) / 100, alive: p.alive,
        dashCd: Math.round(p.dashCd * 10) / 10, waveCd: Math.round(p.waveCd * 10) / 10, fireCd: Math.round(p.fireCd * 10) / 10,
        weaponId: p.weaponId, ammo: p.ammo, swingOn: p.swingT > 0, speedOn: p.speedT > 0, heavyOn: p.heavyT > 0,
        dashOn: p.dashT > 0, shield: p.shield, chute: p.parachuteT > 0,
        score: Math.round(p.score), kos: p.kos, falls: p.falls, respawnLeft: Math.round(p.respawnLeft * 10) / 10
      })),
      events: this.events
    };
    return out;
  }
}

module.exports = { KothEngine };
