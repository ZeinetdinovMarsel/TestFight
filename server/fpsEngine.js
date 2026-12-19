'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPONS, FPS_GG_LADDER, pickFpsMap, parseFpsMap, stepFpsPlayer, quantizeAngle } = Shared;
const { FpsLagComp } = require('./fpsLagComp');
const { botAutoBuy, buildBotInput } = require('./fpsBotAi');
const { FpsSnapshotPacker } = require('./fpsSnapshot');
const { stepBombInteract, applyWeaponAction, checkC4Pickup } = require('./fpsCombat');
const { stepGrenades } = require('./fpsNades');
const { spawnLootSet, stepGroundItems } = require('./fpsDrops');
const { buyItem, awardRoundMoney } = require('./fpsShop');
const { applyModeLoadout, initMatchPlayers, respawnPlayer, setupRoundSpawns, getRankedStandings, getFinalOutcome } = require('./fpsRoster');
const { setupInfectMatch, handleInfectKill, stepInfect } = require('./fpsInfect');

class FpsEngine {
  constructor(opts = {}) {
    const mId = opts.modeId || (opts.isDm ? 'fps_dm' : 'fps');
    this.modeId = mId;
    this.isFfa = mId !== 'fps';
    this.isDm = mId === 'fps_dm';
    this.isGg = mId === 'fps_gg';
    this.isLoot = mId === 'fps_loot';
    this.isInfect = mId === 'fps_infect';
    this.roundsToWin = Math.max(1, Math.min(3, Number(opts.roundsToWin) || 2));
    const defDur = this.isGg ? FPS_CONST.GG_DURATION_SEC : (this.isInfect ? 80 : FPS_CONST.DM_DURATION_SEC);
    this.matchDuration = Math.max(30, Number(opts.duration) || defDur);
    this.mapDef = opts.mapDef || pickFpsMap(opts.mapId, opts.prevMapId);
    this.map = parseFpsMap(this.mapDef);
    this.lagComp = new FpsLagComp(16);
    this.packer = new FpsSnapshotPacker();
    this.players = []; this.playersById = new Map(); this.teamInfo = null;
    this.ctWins = 0; this.tWins = 0; this.roundNum = 0; this.liveSec = 0;
    this.phase = this.isFfa ? 'LIVE' : 'PREP';
    this.phaseLeft = this.isFfa ? this.matchDuration : FPS_CONST.ROUND_PREP_SEC;
    this.roundWinner = null; this.forfeitWinner = null; this.ggWinner = null; this.elapsedMs = 0;
    this.tickTracers = []; this.tickKills = []; this.tickEvents = [];
    this.grenades = []; this.smokes = []; this.nextNadeId = 0;
    this.groundItems = []; this.nextDropId = 0; this.groundVer = 0; this.lootRestockLeft = FPS_CONST.LOOT_RESTOCK_SEC;
    this.c4 = { state: this.isFfa ? 'none' : 'carried', carrierIdx: -1, x: 0, y: 0, bombLeft: FPS_CONST.C4_TIMER_SEC, site: null };
  }

  initMatch(participants) { initMatchPlayers(this, participants); this.startRound(); }
  getInitPayload() { return this.packer.buildInitPayload(this); }

  getPlayerSite(p) {
    for (const key of ['A', 'B']) if (Math.hypot(p.x - this.map.sites[key].x, p.y - this.map.sites[key].y) <= this.map.sites[key].r) return key;
    return null;
  }

  startRound() {
    if (!this.isFfa) {
      const ctConn = this.players.some(p => p.team === 'CT' && !p.disconnected);
      const tConn = this.players.some(p => p.team === 'T' && !p.disconnected);
      if (!ctConn || !tConn) { if (ctConn || tConn) this.forfeitWinner = ctConn ? 'CT' : 'T'; this.phase = 'FINISHED'; return; }
    }
    this.roundNum++; this.liveSec = 0;
    this.phase = this.isFfa ? 'LIVE' : 'PREP';
    this.phaseLeft = this.isFfa ? this.matchDuration : FPS_CONST.ROUND_PREP_SEC;
    this.roundWinner = null; this.lagComp.clear(); this.packer.reset();
    this.grenades = []; this.smokes = []; this.groundItems = []; this.groundVer++;
    this.lootRestockLeft = FPS_CONST.LOOT_RESTOCK_SEC;
    const carrier = setupRoundSpawns(this);
    if (this.isInfect) { setupInfectMatch(this); for (const p of this.players) applyModeLoadout(this, p, false); }
    if (this.isLoot) spawnLootSet(this, true);
    this.c4 = this.isFfa
      ? { state: 'none', carrierIdx: -1, x: 0, y: 0, bombLeft: 0, site: null }
      : { state: 'carried', carrierIdx: carrier ? carrier.idx : -1, x: carrier ? carrier.x : 0, y: carrier ? carrier.y : 0, bombLeft: FPS_CONST.C4_TIMER_SEC, site: null };
  }

  handleAction(id, msg) {
    const p = this.playersById.get(id);
    if (!p || !msg) return false;
    if (msg.action === 'buy') return buyItem(this, p, msg.itemId);
    return false;
  }

  onPlayerKill(killer, victim, usedWIdx) {
    if (this.isInfect) return handleInfectKill(this, killer, victim);
    if (this.isDm && killer && killer.nades && killer.kills % 2 === 0) killer.nades[0] = Math.min(2, killer.nades[0] + 1);
    if (this.isGg && killer) {
      if (usedWIdx === 0 && victim && (victim.ggLevel || 0) > 0) {
        victim.ggLevel--;
        this.tickEvents.push([10, victim.idx, victim.ggLevel]);
      }
      killer.ggLevel = (killer.ggLevel || 0) + 1;
      killer.score += 120;
      if (killer.ggLevel >= FPS_GG_LADDER.length) {
        this.ggWinner = killer;
        this.phase = 'FINISHED';
        return;
      }
      applyModeLoadout(this, killer, false);
      killer.lastClientWIdx = killer.wIdx; killer.sprayStep = 0; killer.lastShotMs = 0;
      killer.drawCd = 0.25; killer.reloadLeft = 0; killer.fireCd = 0; killer.scoped = false;
      this.tickEvents.push([9, killer.idx, killer.ggLevel]);
    }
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
        const wy = Number.isFinite(c.yaw) && Math.abs(c.yaw) < 1e4 ? Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)) : null;
        p.cmdQueue.push({
          seq, fwd: c.fwd ? 1 : 0, back: c.back ? 1 : 0, left: c.left ? 1 : 0, right: c.right ? 1 : 0,
          jump: Boolean(c.jump), crouch: Boolean(c.crouch), scoped: Boolean(c.scoped),
          yaw: wy !== null ? quantizeAngle(wy) : p.yaw,
          pitch: Number.isFinite(c.pitch) ? Math.max(-FPS_CONST.PITCH_LIMIT, Math.min(FPS_CONST.PITCH_LIMIT, quantizeAngle(c.pitch))) : p.pitch,
          wIdx: Number.isInteger(c.wIdx) ? Math.max(0, Math.min(10, c.wIdx)) : p.wIdx,
          nade: Number.isInteger(c.nade) ? Math.max(0, Math.min(3, c.nade)) : 0,
          fire: Boolean(c.fire), reload: Boolean(c.reload), interact: Boolean(c.interact), drop: Boolean(c.drop)
        });
    }
  }

  onPong(id, msg) {
    const p = this.playersById.get(id);
    if (!p || !msg || typeof msg !== 'object' || !p.pingToken || msg.token !== p.pingToken) return;
    const rtt = this.elapsedMs - p.pingSentMs; p.pingToken = 0;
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
        if (p.isBot) { botAutoBuy(this, p); continue; }
        while (p.cmdQueue.length) {
          const c = p.cmdQueue.shift();
          p.yaw = c.yaw; p.pitch = Math.max(-FPS_CONST.PITCH_LIMIT, Math.min(FPS_CONST.PITCH_LIMIT, c.pitch));
          if (c.drop || c.wIdx !== undefined) applyWeaponAction(this, p, { drop: c.drop, wIdx: c.wIdx, prepOnly: true });
          p.lastAckSeq = Math.max(p.lastAckSeq, c.seq);
        }
      }
      stepGroundItems(this, dt);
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

    this.liveSec += dt;
    stepGrenades(this, dt);
    if (this.phase !== 'LIVE') { this.lagComp.record(this.elapsedMs, this.players); return; }
    stepGroundItems(this, dt);
    for (const p of this.players) {
      if (this.phase !== 'LIVE') break;
      if (!p.alive) {
        p.flashLeft = 0; p.reloadLeft = 0; p.interactProg = 0; p.isPlanting = false; p.isDefusing = false; p.scoped = false; p.spawnShield = 0;
        if (this.isFfa && !p.disconnected && (p.respawnLeft = Math.max(0, p.respawnLeft - dt)) === 0) respawnPlayer(this, p);
        continue;
      }
      p.fireCd = Math.max(0, p.fireCd - dt); p.nadeCd = Math.max(0, (p.nadeCd || 0) - dt);
      p.drawCd = Math.max(0, p.drawCd - dt); p.flashLeft = Math.max(0, (p.flashLeft || 0) - dt);
      p.spawnShield = Math.max(0, (p.spawnShield || 0) - dt);
      if (p.reloadLeft > 0) {
        p.reloadLeft = Math.max(0, p.reloadLeft - dt);
        if (p.reloadLeft === 0 && p.wIdx < FPS_WEAPONS.length) p.mags[p.wIdx] = FPS_WEAPONS[p.wIdx].mag;
      }
      if (p.isBot) {
        const botCmd = buildBotInput(p, this, dt);
        if (this.modeId === 'fps' && stepBombInteract(this, p, botCmd.interact, dt)) { botCmd.fwd = 0; botCmd.back = 0; botCmd.left = 0; botCmd.right = 0; botCmd.jump = false; }
        if (this.phase !== 'LIVE') break;
        const px = p.x, py = p.y;
        stepFpsPlayer(p, botCmd, this.map, dt);
        const d = Math.hypot(p.x - px, p.y - py);
        p.distMoved += d; p.roundDist += d;
        applyWeaponAction(this, p, botCmd);
      } else {
        if (this.modeId === 'fps') {
          const wantInteract = Boolean(p.cmdQueue.length ? p.cmdQueue[0].interact : (p.lastInteract && (this.elapsedMs - (p.lastInputAt || 0) < 150)));
          stepBombInteract(this, p, wantInteract, dt);
          if (this.phase !== 'LIVE') break;
        }
        p.stepCredit = Math.min(4.5, p.stepCredit + dt / FPS_CONST.STEP_DT);
        let ran = false;
        while (p.cmdQueue.length > 0 && p.stepCredit >= 1) {
          if (!p.alive || this.phase !== 'LIVE') break;
          const c = p.cmdQueue.shift();
          p.stepCredit -= 1; p.lastAckSeq = Math.max(p.lastAckSeq, c.seq);
          c.interactEdge = Boolean(c.interact && !p.prevInteractCmd);
          p.prevInteractCmd = Boolean(c.interact);
          p.lastInteract = Boolean(c.interact); p.lastInputAt = this.elapsedMs;
          const mv = (p.isPlanting || p.isDefusing) ? { ...c, fwd: 0, back: 0, left: 0, right: 0, jump: false } : c;
          const px = p.x, py = p.y;
          stepFpsPlayer(p, mv, this.map, FPS_CONST.STEP_DT);
          const d = Math.hypot(p.x - px, p.y - py);
          p.distMoved += d; p.roundDist += d;
          applyWeaponAction(this, p, c);
          ran = true;
        }
        if (this.phase !== 'LIVE') break;
        if (!ran && p.cmdQueue.length === 0 && (this.elapsedMs - (p.lastInputAt || 0) >= 120) && p.stepCredit >= 1) {
          p.stepCredit -= 1;
          stepFpsPlayer(p, { yaw: p.yaw, pitch: p.pitch, crouch: p.crouch, wIdx: p.wIdx }, this.map, FPS_CONST.STEP_DT);
        }
      }
      if (this.phase === 'LIVE' && this.modeId === 'fps') checkC4Pickup(this, p);
    }

    if (this.modeId === 'fps') {
      if (this.c4.state === 'carried') {
        const cr = this.players.find(pl => pl.idx === this.c4.carrierIdx);
        if (cr) { this.c4.x = cr.x; this.c4.y = cr.y; }
      } else if (this.c4.state === 'planted') {
        this.c4.bombLeft = Math.max(0, this.c4.bombLeft - dt);
        if (this.c4.bombLeft <= 0) { this.tickEvents.push([3, -1]); this.endRound('T'); return; }
      }
    }
    if (this.isInfect) stepInfect(this, dt);
    this.evaluateRoundState();
    this.lagComp.record(this.elapsedMs, this.players);
  }

  evaluateRoundState() {
    if (this.phase !== 'LIVE') return;
    if (this.isInfect) return;
    if (this.isFfa) { if (this.phaseLeft <= 0) this.phase = 'FINISHED'; return; }
    const aliveCT = this.players.some(p => p.alive && p.team === 'CT');
    const aliveT = this.players.some(p => p.alive && p.team === 'T');
    if (!aliveCT) { this.endRound('T'); return; }
    if (!aliveT && this.c4.state !== 'planted') { this.endRound('CT'); return; }
    if (this.phaseLeft <= 0 && this.c4.state !== 'planted') this.endRound('CT');
  }

  endRound(winTeam) {
    if (this.isFfa || this.phase === 'ROUND_END' || this.phase === 'FINISHED') return;
    this.roundWinner = winTeam;
    if (winTeam === 'CT') this.ctWins++; else this.tWins++;
    awardRoundMoney(this, winTeam);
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
    if (this.isInfect) {
      const ct = this.players.some(pl => pl.team === 'CT' && !pl.disconnected);
      const tr = this.players.some(pl => pl.team === 'T' && !pl.disconnected);
      if (!ct || !tr) { this.infectWinner = ct ? 'CT' : 'T'; this.phase = 'FINISHED'; }
      return;
    }
    if (this.isFfa) { if (this.players.filter(pl => !pl.disconnected).length < 2) this.phase = 'FINISHED'; return; }
    if (p.hasC4) { p.hasC4 = false; this.c4.state = 'dropped'; this.c4.carrierIdx = -1; this.c4.x = p.x; this.c4.y = p.y; }
    const ctConn = this.players.some(pl => pl.team === 'CT' && !pl.disconnected);
    const tConn = this.players.some(pl => pl.team === 'T' && !pl.disconnected);
    if (!ctConn || !tConn) this.forfeitWinner = ctConn ? 'CT' : 'T';
    if (this.phase === 'LIVE') this.evaluateRoundState();
  }

  getSnapshotFor(viewerId) { return this.packer.getSnapshotFor(this, viewerId); }
  getHandshakeSnapshotFor(viewerId) { return this.packer.buildFullKeyframeFor(this, viewerId); }
  getRankedStandings() { return getRankedStandings(this); }
  getFinalOutcome() { return getFinalOutcome(this); }
}

module.exports = { FpsEngine };
