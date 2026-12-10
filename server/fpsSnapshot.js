'use strict';

const { canPlayerBuy } = require('./fpsShop');

class FpsSnapshotPacker {
  constructor() {
    this.snapSeq = 0;
    this.lastSentByIdx = new Map();
    this.lastGroundVer = -1;
    this.cachedFrameSeq = -1;
    this.cachedShared = null;
  }

  reset() {
    this.snapSeq = 0;
    this.lastSentByIdx.clear();
    this.lastGroundVer = -1;
    this.cachedFrameSeq = -1;
    this.cachedShared = null;
  }

  invalidate() {
    this.cachedShared = null;
  }

  buildInitPayload(engine) {
    return {
      fpsMode: engine.modeId,
      fpsMap: {
        id: engine.mapDef.id, name: engine.mapDef.name, icon: engine.mapDef.icon,
        palette: engine.mapDef.palette, cols: engine.map.cols, rows: engine.map.rows,
        tile: engine.map.tile, layout: engine.mapDef.layout, sites: engine.map.sites
      },
      fpsRoster: engine.players.map(p => ({
        id: p.id, idx: p.idx, name: p.name, color: p.color, isBot: Boolean(p.isBot),
        team: p.team, armorBonus: p.armorBonus || 0, underdog: Boolean(p.armorBonus > 0), fpsSkinId: p.fpsSkinId || 'asiimov'
      }))
    };
  }

  encodeFlags(p) {
    let f = 0;
    if (p.alive) f |= 1;
    if (p.crouch) f |= 2;
    if (p.scoped) f |= 4;
    if (p.reloadLeft > 0) f |= 8;
    if (p.isPlanting) f |= 16;
    if (p.isDefusing) f |= 32;
    if (p.hasC4) f |= 64;
    f |= ((p.wIdx & 15) << 7);
    if (p.onGround) f |= 2048;
    if ((p.spawnShield || 0) > 0) f |= 4096;
    return f;
  }

  encodeTuple(p) {
    return [
      p.idx,
      Math.round(p.x * 10), Math.round(p.y * 10), Math.round((p.z || 0) * 10),
      Math.round(p.yaw * 1000), Math.round(p.pitch * 1000),
      this.encodeFlags(p), Math.max(0, Math.round(p.hp)), Math.max(0, Math.round(p.armor)),
      Math.round(p.score || 0), Math.round(p.vz || 0)
    ];
  }

  packHeader(engine, kf, pTuples, tr, kfEv, ev, includeGround) {
    const phaseCode = engine.phase === 'PREP' ? 0 : (engine.phase === 'LIVE' ? 1 : (engine.phase === 'ROUND_END' ? 2 : 3));
    const winCode = engine.roundWinner === 'CT' ? 1 : (engine.roundWinner === 'T' ? 2 : 0);
    const c4 = engine.c4;
    const c4Code = c4.state === 'carried' ? 0 : (c4.state === 'dropped' ? 1 : (c4.state === 'planted' ? 2 : 3));
    const siteCode = c4.site === 'A' ? 1 : (c4.site === 'B' ? 2 : 0);
    const out = {
      mode: engine.modeId, seq: this.snapSeq, srvTs: Math.round(engine.elapsedMs), kf,
      r: [engine.roundNum, phaseCode, Math.round(engine.phaseLeft * 10), engine.ctWins, engine.tWins, winCode],
      c: [c4Code, c4.carrierIdx >= 0 ? c4.carrierIdx : -1, Math.round(c4.x * 10), Math.round(c4.y * 10), Math.round(c4.bombLeft * 10), siteCode],
      n: (engine.grenades || []).map(g => [g.typeIdx, Math.round(g.x * 10), Math.round(g.y * 10), Math.round(g.z * 10)]),
      sm: (engine.smokes || []).map(s => [Math.round(s.x * 10), Math.round(s.y * 10), Math.round(s.life * 10)]),
      p: pTuples, tr, kfEv, ev
    };
    if (includeGround) {
      out.g = (engine.groundItems || []).map(it => [it.id, it.kindCode, it.itemIdx, it.ammo, Math.round(it.x * 10), Math.round(it.y * 10), Math.round(it.z * 10), it.skinIdx || 0]);
    }
    if (engine.isGg) out.gl = engine.players.map(p => [p.idx, p.ggLevel || 0]);
    return out;
  }

  buildSharedFrame(engine) {
    this.snapSeq++;
    const fullKf = (this.snapSeq % 45 === 1) || this.lastSentByIdx.size === 0;
    const pTuples = [];
    for (let i = 0; i < engine.players.length; i++) {
      const p = engine.players[i];
      const tuple = this.encodeTuple(p);
      const prev = this.lastSentByIdx.get(p.idx);
      if (fullKf || !prev || prev.some((v, k) => v !== tuple[k])) {
        pTuples.push(tuple);
        this.lastSentByIdx.set(p.idx, tuple);
      }
    }
    const incGround = fullKf || engine.groundVer !== this.lastGroundVer;
    if (incGround) this.lastGroundVer = engine.groundVer;
    const shared = this.packHeader(
      engine, fullKf ? 1 : 0, pTuples,
      engine.tickTracers.splice(0), engine.tickKills.splice(0), engine.tickEvents.splice(0), incGround
    );
    this.cachedShared = shared;
    this.cachedFrameSeq = this.snapSeq;
    return shared;
  }

  attachMe(base, engine, viewerId) {
    const v = viewerId ? engine.playersById.get(viewerId) : null;
    if (!v) return base;
    let pingTok = 0;
    if (v.pingToken && (engine.elapsedMs - (v.pingSentMs || 0)) > 1800) v.pingToken = 0;
    if ((this.snapSeq % 15 === 1 || !v.pingSentMs) && !v.pingToken) {
      v.pingToken = ((this.snapSeq << 6) ^ (v.idx * 31 + 19)) & 0x7fffff;
      if (v.pingToken === 0) v.pingToken = 1;
      v.pingSentMs = engine.elapsedMs;
      pingTok = v.pingToken;
    }
    const nPack = (v.nades[0] & 3) | ((v.nades[1] & 3) << 2) | ((v.nades[2] & 3) << 4);
    const magVal = v.wIdx < 8 ? (v.mags[v.wIdx] || 0) : (v.nades[v.wIdx - 8] || 0);
    const me = [
      v.idx, v.lastAckSeq || 0, magVal,
      Math.round((v.fireCd || 0) * 100), Math.round((v.reloadLeft || 0) * 100),
      Math.round((v.drawCd || 0) * 100), Math.round((v.interactProg || 0) * 100),
      v.dealtSeq || 0, v.lastDealtHs ? 1 : 0, Math.round(v.rttMs || 0),
      v.kills || 0, v.deaths || 0, pingTok,
      v.hurtSeq || 0, Math.round((v.lastHitYaw || 0) * 1000),
      Math.round((v.flashLeft || 0) * 100), Math.round((v.respawnLeft || 0) * 10),
      nPack, (v.spawnShield || 0) > 0 ? 1 : 0, v.lastDealtDmg || 0,
      v.money || 0, v.slots.primary === null ? -1 : v.slots.primary,
      v.slots.secondary === null ? -1 : v.slots.secondary,
      canPlayerBuy(engine, v) ? 1 : 0, v.ggLevel || 0
    ];
    return { ...base, me };
  }

  getSnapshotFor(engine, viewerId) {
    if (!this.cachedShared) this.buildSharedFrame(engine);
    return this.attachMe(this.cachedShared, engine, viewerId);
  }

  buildFullKeyframeFor(engine, viewerId) {
    const allTuples = engine.players.map(p => this.encodeTuple(p));
    const full = this.packHeader(engine, 1, allTuples, [], [], [], true);
    return this.attachMe(full, engine, viewerId);
  }
}

module.exports = { FpsSnapshotPacker };
