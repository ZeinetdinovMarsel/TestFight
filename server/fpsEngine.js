'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, splitFpsTeams, parseFpsMap, stepFpsPlayer, quantizeAngle } = Shared;
const { FpsLagComp } = require('./fpsLagComp');
const { initBotState, buildBotInput } = require('./fpsBotAi');
const { FpsSnapshotPacker } = require('./fpsSnapshot');
const { stepBombInteract, applyWeaponAction, checkC4Pickup } = require('./fpsCombat');

class FpsEngine {
  constructor(opts = {}) {
    this.roundsToWin = Math.max(1, Math.min(3, Number(opts.roundsToWin) || 2));
    this.map = parseFpsMap();
    this.lagComp = new FpsLagComp(16);
    this.packer = new FpsSnapshotPacker();
    this.players = [];
    this.playersById = new Map();
    this.teamInfo = null;
    this.ctWins = 0; this.tWins = 0; this.roundNum = 0;
    this.phase = 'PREP'; this.phaseLeft = FPS_CONST.ROUND_PREP_SEC;
    this.roundWinner = null; this.forfeitWinner = null; this.elapsedMs = 0;
    this.tickTracers = []; this.tickKills = []; this.tickEvents = [];
    this.c4 = { state: 'carried', carrierIdx: -1, x: 0, y: 0, bombLeft: FPS_CONST.C4_TIMER_SEC, site: null };
  }

  initMatch(participants) {
    this.teamInfo = splitFpsTeams(participants);
    this.players = (participants || []).map((p, idx) => {
      const team = this.teamInfo.teamsById[p.id];
      const armorBonus = (team === this.teamInfo.underdogTeam) ? FPS_CONST.UNDERDOG_ARMOR : 0;
      const obj = {
        id: p.id, idx, name: p.name, color: p.color, isBot: Boolean(p.isBot),
        team, armorBonus, x: 0, y: 0, z: 0, vz: 0, yaw: 0, pitch: 0, crouch: false, onGround: true,
        alive: true, hp: FPS_CONST.BASE_HP, armor: armorBonus, wIdx: 0,
        mags: FPS_WEAPONS.map(w => w.mag), fireCd: 0, reloadLeft: 0, drawCd: 0, scoped: false,
        hasC4: false, isPlanting: false, isDefusing: false, interactProg: 0,
        kills: 0, deaths: 0, dmgDealt: 0, distMoved: 0, roundDist: 0, roundDmg: 0,
        roundPlanted: false, roundDefused: false, totalActive: false,
        plants: 0, defuses: 0, roundWins: 0, score: 0, lastAckSeq: 0, lastQueuedSeq: 0,
        rttMs: 40, cmdQueue: [], stepCredit: 2, lastInteract: false, lastInputAt: 0,
        pingToken: 0, pingSentMs: 0, dealtSeq: 0, lastDealtHs: false, hurtSeq: 0, lastHitYaw: 0, disconnected: false
      };
      if (obj.isBot) initBotState(obj, idx);
      this.playersById.set(obj.id, obj);
      return obj;
    });
    this.startRound();
  }

  getInitPayload() { return this.packer.buildInitPayload(this); }

  getPlayerSite(p) {
    for (const key of ['A', 'B']) {
      const s = this.map.sites[key];
      if (Math.hypot(p.x - s.x, p.y - s.y) <= s.r) return key;
    }
    return null;
  }

  startRound() {
    const ctConn = this.players.some(p => p.team === 'CT' && !p.disconnected);
    const tConn = this.players.some(p => p.team === 'T' && !p.disconnected);
    if (!ctConn || !tConn) {
      if (ctConn || tConn) this.forfeitWinner = ctConn ? 'CT' : 'T';
      this.phase = 'FINISHED'; return;
    }
    this.roundNum++; this.phase = 'PREP'; this.phaseLeft = FPS_CONST.ROUND_PREP_SEC;
    this.roundWinner = null; this.lagComp.clear(); this.packer.reset();
    let ctIdx = 0, tIdx = 0;
    const tList = this.players.filter(p => p.team === 'T' && !p.disconnected);
    const carrier = tList.find(p => !p.isBot) || tList[0] || null;

    for (const p of this.players) {
      const spawns = p.team === 'CT' ? this.map.ctSpawns : this.map.tSpawns;
      const slot = p.team === 'CT' ? ctIdx++ : tIdx++;
      const sp = spawns[slot % spawns.length];
      p.x = sp.x + ((slot >= spawns.length) ? ((slot % 3) - 1) * 18 : 0);
      p.y = sp.y + ((slot >= spawns.length) ? 14 : 0);
      p.z = 0; p.vz = 0; p.yaw = sp.yaw; p.pitch = 0; p.crouch = false; p.onGround = true;
      p.alive = !p.disconnected; p.hp = FPS_CONST.BASE_HP; p.armor = p.armorBonus;
      p.wIdx = p.isBot ? (p.idx % 3) : 0; p.mags = FPS_WEAPONS.map(w => w.mag);
      p.fireCd = 0; p.reloadLeft = 0; p.drawCd = 0; p.scoped = false;
      p.hasC4 = Boolean(carrier && carrier.id === p.id);
      p.isPlanting = false; p.isDefusing = false; p.interactProg = 0;
      p.roundDist = 0; p.roundDmg = 0; p.roundPlanted = false; p.roundDefused = false;
      p.cmdQueue = []; p.stepCredit = 2; p.lastInteract = false; p.lastInputAt = 0;
      p.lastAckSeq = 0; p.lastQueuedSeq = 0; p.pingToken = 0;
      if (p.isBot) initBotState(p, p.idx);
    }
    this.c4 = {
      state: 'carried', carrierIdx: carrier ? carrier.idx : -1,
      x: carrier ? carrier.x : 0, y: carrier ? carrier.y : 0, bombLeft: FPS_CONST.C4_TIMER_SEC, site: null
    };
  }

  setInput(id, msg) {
    const p = this.playersById.get(id);
    if (!p || p.isBot || !msg || typeof msg !== 'object') return;
    const raw = Array.isArray(msg.cmds) ? msg.cmds : [msg];
    const cap = Math.min(raw.length, FPS_CONST.MAX_CMD_QUEUE);
    let minSeq = Math.max(p.lastAckSeq, p.lastQueuedSeq || 0);
    for (let i = 0; i < cap; i++) {
      const c = raw[i];
      if (!c || typeof c !== 'object') continue;
      const seq = c.seq;
      if (!Number.isInteger(seq) || seq <= minSeq || !Number.isFinite(seq)) continue;
      minSeq = seq; p.lastQueuedSeq = seq;
      if (p.cmdQueue.length >= FPS_CONST.MAX_CMD_QUEUE) p.cmdQueue.shift();
      p.cmdQueue.push({
        seq, fwd: c.fwd ? 1 : 0, back: c.back ? 1 : 0, left: c.left ? 1 : 0, right: c.right ? 1 : 0,
        jump: Boolean(c.jump), crouch: Boolean(c.crouch), scoped: Boolean(c.scoped),
        yaw: Number.isFinite(c.yaw) ? quantizeAngle(Math.max(-6.3, Math.min(6.3, c.yaw))) : p.yaw,
        pitch: Number.isFinite(c.pitch) ? quantizeAngle(c.pitch) : p.pitch,
        wIdx: Number.isInteger(c.wIdx) ? Math.max(0, Math.min(2, c.wIdx)) : p.wIdx,
        fire: Boolean(c.fire), reload: Boolean(c.reload), interact: Boolean(c.interact)
      });
    }
  }

  onPong(id, msg) {
    const p = this.playersById.get(id);
    if (!p || !msg || typeof msg !== 'object' || !p.pingToken || msg.token !== p.pingToken) return;
    const rtt = this.elapsedMs - p.pingSentMs;
    p.pingToken = 0;
    if (!Number.isFinite(rtt) || rtt < 0 || rtt > 1500) return;
    p.rttMs = p.rttMs * 0.7 + Math.min(400, rtt) * 0.3;
  }

  step(dt) {
    this.packer.invalidate();
    this.elapsedMs += dt * 1000;
    this.phaseLeft = Math.max(0, this.phaseLeft - dt);

    if (this.phase === 'PREP') {
      for (const p of this.players) {
        if (!p.alive) continue;
        p.drawCd = Math.max(0, p.drawCd - dt);
        if (p.isBot) continue;
        while (p.cmdQueue.length) {
          const c = p.cmdQueue.shift();
          p.yaw = c.yaw; p.pitch = c.pitch;
          if (c.wIdx !== p.wIdx) { p.wIdx = c.wIdx; p.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC; }
          p.lastAckSeq = Math.max(p.lastAckSeq, c.seq);
        }
      }
      if (this.phaseLeft <= 0) { this.phase = 'LIVE'; this.phaseLeft = FPS_CONST.ROUND_SEC; }
      this.lagComp.record(this.elapsedMs, this.players);
      return;
    }

    if (this.phase === 'ROUND_END') {
      if (this.phaseLeft <= 0) {
        if (this.ctWins >= this.roundsToWin || this.tWins >= this.roundsToWin || this.forfeitWinner) this.phase = 'FINISHED';
        else this.startRound();
      }
      return;
    }
    if (this.phase === 'FINISHED') return;

    for (const p of this.players) {
      if (!p.alive) continue;
      p.fireCd = Math.max(0, p.fireCd - dt);
      p.drawCd = Math.max(0, p.drawCd - dt);
      if (p.reloadLeft > 0) {
        p.reloadLeft = Math.max(0, p.reloadLeft - dt);
        if (p.reloadLeft === 0) p.mags[p.wIdx] = FPS_WEAPONS[p.wIdx].mag;
      }

      if (p.isBot) {
        const botCmd = buildBotInput(p, this, dt);
        const busy = stepBombInteract(this, p, botCmd.interact, dt);
        if (busy) { botCmd.fwd = 0; botCmd.back = 0; botCmd.left = 0; botCmd.right = 0; botCmd.jump = false; }
        const px = p.x, py = p.y;
        stepFpsPlayer(p, botCmd, this.map, dt);
        const d = Math.hypot(p.x - px, p.y - py);
        p.distMoved += d; p.roundDist += d;
        applyWeaponAction(this, p, botCmd);
      } else {
        p.stepCredit = Math.min(4.5, p.stepCredit + dt / FPS_CONST.STEP_DT);
        let ran = false;
        while (p.cmdQueue.length > 0 && p.stepCredit >= 1) {
          const c = p.cmdQueue.shift();
          p.stepCredit -= 1;
          p.lastAckSeq = Math.max(p.lastAckSeq, c.seq);
          p.lastInteract = Boolean(c.interact);
          p.lastInputAt = this.elapsedMs;
          const mv = (p.isPlanting || p.isDefusing) ? { ...c, fwd: 0, back: 0, left: 0, right: 0, jump: false } : c;
          const px = p.x, py = p.y;
          stepFpsPlayer(p, mv, this.map, FPS_CONST.STEP_DT);
          const d = Math.hypot(p.x - px, p.y - py);
          p.distMoved += d; p.roundDist += d;
          applyWeaponAction(this, p, c);
          ran = true;
        }
        const held = p.lastInteract && (this.elapsedMs - (p.lastInputAt || 0) < 150);
        stepBombInteract(this, p, held, dt);
        if (!ran && p.cmdQueue.length === 0 && (this.elapsedMs - (p.lastInputAt || 0) >= 120) && p.stepCredit >= 1) {
          p.stepCredit -= 1;
          stepFpsPlayer(p, { yaw: p.yaw, pitch: p.pitch, crouch: p.crouch }, this.map, FPS_CONST.STEP_DT);
        }
      }
      checkC4Pickup(this, p);
    }

    if (this.c4.state === 'carried') {
      const carrier = this.players.find(pl => pl.idx === this.c4.carrierIdx);
      if (carrier) { this.c4.x = carrier.x; this.c4.y = carrier.y; }
    } else if (this.c4.state === 'planted') {
      this.c4.bombLeft = Math.max(0, this.c4.bombLeft - dt);
      if (this.c4.bombLeft <= 0) { this.tickEvents.push([3, -1]); this.endRound('T'); return; }
    }
    this.evaluateRoundState();
    this.lagComp.record(this.elapsedMs, this.players);
  }

  evaluateRoundState() {
    if (this.phase !== 'LIVE') return;
    const aliveCT = this.players.some(p => p.alive && p.team === 'CT');
    const aliveT = this.players.some(p => p.alive && p.team === 'T');
    if (!aliveCT) { this.endRound('T'); return; }
    if (!aliveT && this.c4.state !== 'planted') { this.endRound('CT'); return; }
    if (this.phaseLeft <= 0 && this.c4.state !== 'planted') this.endRound('CT');
  }

  endRound(winTeam) {
    if (this.phase === 'ROUND_END' || this.phase === 'FINISHED') return;
    this.roundWinner = winTeam;
    if (winTeam === 'CT') this.ctWins++; else this.tWins++;
    for (const p of this.players) {
      const act = p.roundDist >= 192 || p.roundDmg > 0 || p.roundPlanted || p.roundDefused;
      if (act) p.totalActive = true;
      if (p.team === winTeam && act) { p.roundWins++; p.score += 80; }
    }
    if (this.ctWins >= this.roundsToWin || this.tWins >= this.roundsToWin || this.forfeitWinner) {
      for (const p of this.players) if (p.team === winTeam && p.totalActive) p.score += 120;
      this.phaseLeft = 1.4;
    } else { this.phaseLeft = FPS_CONST.ROUND_END_SEC; }
    this.phase = 'ROUND_END';
  }

  markDisconnected(id) {
    const p = this.playersById.get(id);
    if (!p) return;
    p.disconnected = true; p.alive = false;
    if (p.hasC4) {
      p.hasC4 = false;
      this.c4.state = 'dropped'; this.c4.carrierIdx = -1; this.c4.x = p.x; this.c4.y = p.y;
    }
    const ctConn = this.players.some(pl => pl.team === 'CT' && !pl.disconnected);
    const tConn = this.players.some(pl => pl.team === 'T' && !pl.disconnected);
    if (!ctConn || !tConn) this.forfeitWinner = ctConn ? 'CT' : 'T';
    if (this.phase === 'LIVE') this.evaluateRoundState();
  }

  getSnapshotFor(viewerId) { return this.packer.getSnapshotFor(this, viewerId); }
  getHandshakeSnapshotFor(viewerId) { return this.packer.buildFullKeyframeFor(this, viewerId); }

  getRankedStandings() {
    return this.players.slice().sort((a, b) =>
      (b.score - a.score) || (b.roundWins - a.roundWins) ||
      ((b.kills + b.plants + b.defuses) - (a.kills + a.plants + a.defuses)) || (b.dmgDealt - a.dmgDealt));
  }

  getFinalOutcome() {
    const ranked = this.getRankedStandings();
    const winnerTeam = this.forfeitWinner || (this.ctWins >= this.tWins ? 'CT' : 'T');
    const loserTeam = winnerTeam === 'CT' ? 'T' : 'CT';
    const humans = ranked.filter(p => !p.isBot && !p.disconnected);
    const pool = humans.length >= 2
      ? (humans.filter(p => p.team === loserTeam).length ? humans.filter(p => p.team === loserTeam) : humans) : ranked;
    const loser = pool[pool.length - 1] || ranked[ranked.length - 1];
    const champion = ranked.find(p => p.team === winnerTeam && !p.disconnected) || ranked[0];
    return { winnerTeam, loserTeam, champion, loser, ranked };
  }
}

module.exports = { FpsEngine };
