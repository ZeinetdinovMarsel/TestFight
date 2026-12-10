(() => {
  'use strict';

  const App = window.PencilApp;
  const { state, SoundFX, Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_MAPS_BY_ID, parseFpsMap, stepFpsPlayer, quantizeAngle } = Shared;

  function loadSens() {
    if (typeof localStorage === 'undefined') return 1;
    const v = Number(localStorage.getItem('pencil_fps_sens'));
    return Number.isFinite(v) && v >= 0.3 && v <= 3.0 ? Math.round(v * 10) / 10 : 1;
  }

  const net = {
    isDm: false, map: null, mapId: 'dust2', roster: [], rosterByIdx: new Map(), rosterById: new Map(), myIdx: -1,
    roundInfo: { num: 1, phase: 'PREP', left: 1.5, ctWins: 0, tWins: 0, winner: null },
    c4: { state: 'carried', carrierIdx: -1, x: 0, y: 0, bombLeft: 18, site: null },
    grenades: [], smokes: [], nades: [1, 1, 1], inSmokeAlpha: 0,
    meHud: { mag: 30, fireCd: 0, reloadLeft: 0, drawCd: 0, interactProg: 0, hitMarker: 0, hitHs: false, hitDmg: 0, dealtSeq: 0, hurtSeq: 0, dmgDir: null, dmgUntil: 0, flashLeft: 0, respawnLeft: 0, spawnShield: false, kills: 0, deaths: 0, rttMs: 40 },
    snapBuffer: [], lastAuthByIdx: new Map(), pendingCmds: [], unsentCmds: [],
    localSeq: 0, accumDt: 0, lastFlushPerf: 0, lastPingPerf: 0, pingSamples: [],
    srvClockOffsetMs: 0, hasClockSync: false, rttMs: 40, localPred: null,
    corrErr: { x: 0, y: 0, z: 0 }, tracers: [], killfeed: [],
    banner: { text: '', until: 0 }, killedBy: '', deathDropT: 0, wasAlive: false,
    wIdx: 0, prevGunIdx: 0, yaw: 0, pitch: 0, scoped: false, specIdx: -1, recoil: 0, bobPhase: 0,
    sens: loadSens(), latched: { fire: false, reload: false, nade: 0, interact: false }
  };

  function getSens() { return net.sens; }
  function setSens(v) {
    net.sens = Math.max(0.3, Math.min(3.0, Math.round((Number(v) || 1) * 10) / 10));
    if (typeof localStorage !== 'undefined') localStorage.setItem('pencil_fps_sens', String(net.sens));
    return net.sens;
  }

  function resetNet() {
    net.isDm = false; net.map = null; net.roster = []; net.rosterByIdx.clear(); net.rosterById.clear(); net.myIdx = -1;
    net.snapBuffer = []; net.lastAuthByIdx.clear(); net.pendingCmds = []; net.unsentCmds = [];
    net.grenades = []; net.smokes = []; net.nades = [1, 1, 1]; net.inSmokeAlpha = 0;
    net.latched = { fire: false, reload: false, nade: 0, interact: false };
    net.localSeq = 0; net.accumDt = 0; net.lastFlushPerf = 0; net.lastPingPerf = 0;
    net.pingSamples = []; net.srvClockOffsetMs = 0; net.hasClockSync = false; net.rttMs = 40;
    net.localPred = null; net.corrErr = { x: 0, y: 0, z: 0 };
    net.tracers = []; net.killfeed = []; net.banner = { text: '', until: 0 };
    net.killedBy = ''; net.deathDropT = 0; net.wasAlive = false;
    net.wIdx = 0; net.prevGunIdx = 0; net.yaw = 0; net.pitch = 0; net.scoped = false; net.specIdx = -1; net.recoil = 0; net.bobPhase = 0;
    net.roundInfo = { num: 1, phase: 'PREP', left: 1.5, ctWins: 0, tWins: 0, winner: null };
    net.meHud = { mag: 30, fireCd: 0, reloadLeft: 0, drawCd: 0, interactProg: 0, hitMarker: 0, hitHs: false, hitDmg: 0, dealtSeq: 0, hurtSeq: 0, dmgDir: null, dmgUntil: 0, flashLeft: 0, respawnLeft: 0, spawnShield: false, kills: 0, deaths: 0, rttMs: 40 };
    if (App.fpsFx) App.fpsFx.resetFx();
  }

  function decodeFlags(f) {
    return {
      alive: Boolean(f & 1), crouch: Boolean(f & 2), scoped: Boolean(f & 4),
      reloading: Boolean(f & 8), isPlanting: Boolean(f & 16), isDefusing: Boolean(f & 32),
      hasC4: Boolean(f & 64), wIdx: (f >> 7) & 7, onGround: Boolean(f & 1024), spawnShield: Boolean(f & 2048)
    };
  }

  function onInitMessage(msg) {
    if (msg.fpsMode) net.isDm = msg.fpsMode === 'fps_dm';
    if (msg.fpsMap && msg.fpsMap.layout) {
      const def = (msg.fpsMap.id && FPS_MAPS_BY_ID && FPS_MAPS_BY_ID[msg.fpsMap.id]) || msg.fpsMap;
      net.map = parseFpsMap(def); net.mapId = def.id || 'dust2';
    }
    if (Array.isArray(msg.fpsRoster)) {
      net.roster = msg.fpsRoster; net.rosterByIdx.clear(); net.rosterById.clear();
      msg.fpsRoster.forEach(r => {
        net.rosterByIdx.set(r.idx, r); net.rosterById.set(r.id, r);
        if (r.id === state.myId) net.myIdx = r.idx;
      });
    }
  }

  function onPong(msg, nowPerf = performance.now()) {
    const rtt = Math.max(2, Math.min(500, nowPerf - (Number(msg.cTs) || nowPerf)));
    const offset = (Number(msg.sTs) || 0) + rtt * 0.5 - nowPerf;
    net.pingSamples.push({ rtt, offset });
    if (net.pingSamples.length > 6) net.pingSamples.shift();
    let best = net.pingSamples[0];
    for (const s of net.pingSamples) if (s.rtt < best.rtt) best = s;
    net.rttMs = best.rtt;
    net.srvClockOffsetMs = net.hasClockSync ? (net.srvClockOffsetMs * 0.6 + best.offset * 0.4) : best.offset;
    net.hasClockSync = true;
  }

  function setWeapon(idx) {
    const nxt = Math.max(0, Math.min(5, Number(idx) || 0));
    if (nxt >= 3 && net.nades[nxt - 3] <= 0) return;
    if (nxt === net.wIdx) return;
    if (net.wIdx < 3) net.prevGunIdx = net.wIdx;
    net.wIdx = nxt; net.scoped = false;
    net.meHud.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC; net.meHud.reloadLeft = 0;
  }

  function onSnapshot(snap, nowPerf = performance.now()) {
    if (!snap || !snap.r || !net.map) return;
    const prevRound = net.roundInfo.num, prevPhase = net.roundInfo.phase, r = snap.r;
    const phases = ['PREP', 'LIVE', 'ROUND_END', 'FINISHED'];
    net.roundInfo = { num: r[0], phase: phases[r[1]] || 'LIVE', left: r[2] / 10, ctWins: r[3], tWins: r[4], winner: r[5] === 1 ? 'CT' : (r[5] === 2 ? 'T' : null) };
    const c = snap.c || [0, -1, 0, 0, 180, 0];
    net.c4 = { state: c[0] === 0 ? 'carried' : (c[0] === 1 ? 'dropped' : (c[0] === 2 ? 'planted' : 'none')), carrierIdx: c[1], x: c[2] / 10, y: c[3] / 10, bombLeft: c[4] / 10, site: c[5] === 1 ? 'A' : (c[5] === 2 ? 'B' : null) };
    net.grenades = (snap.n || []).map(g => ({ typeIdx: g[0], x: g[1] / 10, y: g[2] / 10, z: g[3] / 10 }));
    net.smokes = (snap.sm || []).map(s => ({ x: s[0] / 10, y: s[1] / 10, r: FPS_CONST.NADE_SMOKE_R, life: s[2] / 10 }));

    for (const t of (snap.p || [])) {
      const f = decodeFlags(t[6]);
      net.lastAuthByIdx.set(t[0], { idx: t[0], x: t[1] / 10, y: t[2] / 10, z: t[3] / 10, yaw: t[4] / 1000, pitch: t[5] / 1000, ...f, hp: t[7], armor: t[8], score: t[9], vz: t[10] || 0 });
    }
    const roundReset = r[0] !== prevRound || (prevPhase === 'ROUND_END' && net.roundInfo.phase === 'PREP');
    if (roundReset) { net.snapBuffer = []; if (App.fpsFx) App.fpsFx.corpses = []; }
    const cloned = new Map();
    net.lastAuthByIdx.forEach((v, k) => cloned.set(k, { ...v }));
    net.snapBuffer.push({ srvTs: snap.srvTs, recvPerf: nowPerf, players: cloned });
    if (net.snapBuffer.length > 16) net.snapBuffer.shift();
    if (!net.hasClockSync) net.srvClockOffsetMs = snap.srvTs - nowPerf;

    if (snap.me) {
      const m = snap.me, prevNades = net.nades.slice();
      net.myIdx = m[0];
      net.meHud.mag = m[2]; net.meHud.fireCd = m[3] / 100; net.meHud.reloadLeft = m[4] / 100;
      net.meHud.drawCd = m[5] / 100; net.meHud.interactProg = m[6] / 100;
      if (net.meHud.reloadLeft > 0 || net.meHud.drawCd > 0) net.scoped = false;
      if ((m[7] || 0) > net.meHud.dealtSeq) {
        net.meHud.dealtSeq = m[7]; net.meHud.hitMarker = 0.25; net.meHud.hitHs = Boolean(m[8]); net.meHud.hitDmg = m[19] || 0;
        if (SoundFX.fpsHit) SoundFX.fpsHit(Boolean(m[8]));
      }
      net.meHud.rttMs = m[9]; net.meHud.kills = m[10]; net.meHud.deaths = m[11];
      if ((m[12] || 0) > 0) App.send({ type: 'fps_pong', token: m[12] });
      if ((m[13] || 0) > net.meHud.hurtSeq) {
        net.meHud.hurtSeq = m[13]; net.meHud.dmgDir = (m[14] || 0) / 1000; net.meHud.dmgUntil = nowPerf + 650; state.shakeAmt = Math.max(state.shakeAmt, 3.2);
      }
      net.meHud.flashLeft = (m[15] || 0) / 100; net.meHud.respawnLeft = (m[16] || 0) / 10;
      const np = m[17] || 0;
      net.nades = [np & 3, (np >> 2) & 3, (np >> 4) & 3];
      net.meHud.spawnShield = Boolean(m[18]);
      const meAuth = net.lastAuthByIdx.get(net.myIdx);
      const justDied = Boolean(meAuth && net.wasAlive && !meAuth.alive);
      const justRespawned = Boolean(meAuth && !net.wasAlive && meAuth.alive);
      if (justDied) { net.deathDropT = 0.9; if (!net.isDm && typeof document !== 'undefined' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); }
      if (justRespawned) { net.deathDropT = 0; net.killedBy = ''; net.latched = { fire: false, reload: false, nade: 0, interact: false }; }
      if (meAuth) net.wasAlive = meAuth.alive;
      if (meAuth && meAuth.alive && net.wIdx >= 3) {
        const gIdx = net.wIdx - 3;
        if (net.nades[gIdx] < prevNades[gIdx] || net.nades[gIdx] <= 0) { net.wIdx = meAuth.wIdx < 3 ? meAuth.wIdx : net.prevGunIdx; net.meHud.drawCd = 0.25; }
      }
      reconcileLocal(m[1], roundReset || justRespawned || (meAuth && meAuth.alive && !net.localPred));
    }

    const firedThisTick = new Set();
    for (const tr of (snap.tr || [])) {
      const s = net.lastAuthByIdx.get(tr[0]);
      if (s && tr[0] !== net.myIdx && !firedThisTick.has(tr[0])) { firedThisTick.add(tr[0]); if (SoundFX.fpsShoot) SoundFX.fpsShoot(s.wIdx, 0.35); }
      const ex = tr[1] / 10, ey = tr[2] / 10, ez = tr[3] / 10;
      net.tracers.push({ sx: s ? s.x : ex, sy: s ? s.y : ey, sz: s ? (s.z + 36) : 36, ex, ey, ez, code: tr[4], life: 0.16 });
      if (App.fpsFx) App.fpsFx.addImpact(ex, ey, ez, tr[4], tr[0] === net.myIdx ? (tr[5] || 0) : 0);
    }
    for (const k of (snap.kfEv || [])) {
      const kl = net.rosterByIdx.get(k[0]), vc = net.rosterByIdx.get(k[1]);
      if (kl && vc) {
        net.killfeed.unshift({ kName: kl.name, kTeam: kl.team, vName: vc.name, vTeam: vc.team, wIdx: k[2], hs: Boolean(k[3]), ttl: 5.5 });
        if (App.fpsFx) App.fpsFx.addKillDeathFx(net.lastAuthByIdx.get(k[1]), vc, Boolean(k[3]));
        if (k[1] === net.myIdx) net.killedBy = kl.name;
        if (k[0] === net.myIdx && SoundFX.fpsKill) SoundFX.fpsKill(Boolean(k[3]));
      }
      if (net.killfeed.length > 4) net.killfeed.pop();
    }
    for (const ev of (snap.ev || [])) {
      if (ev[0] === 1) { if (SoundFX.fpsPlant) SoundFX.fpsPlant(); net.banner = { text: `💣 Бомба поставлена на ${net.c4.site || 'A'}!`, until: nowPerf + 2600 }; }
      if (ev[0] === 2) { if (SoundFX.fpsDefuse) SoundFX.fpsDefuse(); net.banner = { text: '🛡️ Бомба обезврежена! CT победили!', until: nowPerf + 2600 }; }
      if (ev[0] === 3) { state.shakeAmt = 7; net.banner = { text: '💥 ВЗРЫВ C4! T победили!', until: nowPerf + 2600 }; }
      if (ev[0] >= 4 && ev[0] <= 6 && App.fpsFx) App.fpsFx.addNadeDetonation(ev[0], ev[2] / 10, ev[3] / 10, ev[4] / 10);
      if (ev[0] === 7 && SoundFX.fpsNadeThrow) SoundFX.fpsNadeThrow();
    }
  }

  function reconcileLocal(ackSeq, forceSnap) {
    const auth = net.lastAuthByIdx.get(net.myIdx);
    if (!auth) return;
    if (!net.localPred || forceSnap || !auth.alive || net.roundInfo.phase === 'PREP') {
      net.localPred = { x: auth.x, y: auth.y, z: auth.z, vz: auth.vz || 0, yaw: auth.yaw, pitch: auth.pitch, crouch: auth.crouch, onGround: Boolean(auth.onGround) };
      if (forceSnap) { net.yaw = auth.yaw; net.pitch = auth.pitch; net.wIdx = auth.wIdx; }
      net.pendingCmds = []; net.corrErr = { x: 0, y: 0, z: 0 };
      return;
    }
    while (net.pendingCmds.length && net.pendingCmds[0].seq <= ackSeq) net.pendingCmds.shift();
    const prevX = net.localPred.x, prevY = net.localPred.y, prevZ = net.localPred.z;
    const rep = { x: auth.x, y: auth.y, z: auth.z, vz: auth.vz || 0, yaw: auth.yaw, pitch: auth.pitch, crouch: auth.crouch, onGround: Boolean(auth.onGround) };
    for (let i = 0; i < net.pendingCmds.length; i++) stepFpsPlayer(rep, net.pendingCmds[i], net.map, FPS_CONST.STEP_DT);
    const dist = Math.hypot(rep.x - prevX, rep.y - prevY, rep.z - prevZ);
    if (dist > 48) { net.localPred = rep; net.corrErr = { x: 0, y: 0, z: 0 }; }
    else { if (dist > 0.5) { net.corrErr.x += prevX - rep.x; net.corrErr.y += prevY - rep.y; net.corrErr.z += prevZ - rep.z; } net.localPred = rep; }
  }

  function stepVisuals(dt, nowPerf) {
    if (state.roomStatus === 'PLAYING' && nowPerf - net.lastPingPerf >= FPS_CONST.PING_INTERVAL_MS) {
      net.lastPingPerf = nowPerf; App.send({ type: 'fps_ping', cTs: Math.round(nowPerf) });
    }
    net.recoil = Math.max(0, net.recoil - dt * 6);
    net.meHud.hitMarker = Math.max(0, net.meHud.hitMarker - dt);
    net.meHud.fireCd = Math.max(0, net.meHud.fireCd - dt);
    net.meHud.drawCd = Math.max(0, net.meHud.drawCd - dt);
    net.deathDropT = Math.max(0, net.deathDropT - dt);
    net.corrErr.x *= Math.pow(0.05, dt * 8); net.corrErr.y *= Math.pow(0.05, dt * 8); net.corrErr.z *= Math.pow(0.05, dt * 8);
    for (let i = net.tracers.length - 1; i >= 0; i--) if ((net.tracers[i].life -= dt) <= 0) net.tracers.splice(i, 1);
    for (let i = net.killfeed.length - 1; i >= 0; i--) if ((net.killfeed[i].ttl -= dt) <= 0) net.killfeed.splice(i, 1);
    if (App.fpsFx) App.fpsFx.stepFx(dt);
  }

  function stepLocal(dt, cmdInput, nowPerf) {
    const auth = net.lastAuthByIdx.get(net.myIdx);
    if (!auth || !auth.alive || !net.map) { net.latched = { fire: false, reload: false, nade: 0, interact: false }; return; }
    if (!net.localPred) net.localPred = { x: auth.x, y: auth.y, z: auth.z, vz: auth.vz || 0, yaw: net.yaw, pitch: net.pitch, crouch: false, onGround: Boolean(auth.onGround) };

    const qYaw = quantizeAngle(net.yaw), qPitch = quantizeAngle(net.pitch);
    net.accumDt = Math.min(0.08, net.accumDt + dt);
    let firedEdge = false, usedFire = false;
    while (net.accumDt >= FPS_CONST.STEP_DT) {
      net.accumDt -= FPS_CONST.STEP_DT; net.localSeq++;
      const useFire = Boolean(cmdInput.fire || net.latched.fire);
      const useReload = Boolean(cmdInput.reload || net.latched.reload);
      const useNade = net.latched.nade || 0;
      const useInt = Boolean(cmdInput.interact || net.latched.interact);
      if (useFire) usedFire = true;
      net.latched.fire = false; net.latched.reload = false; net.latched.nade = 0; net.latched.interact = false;
      const cmd = { seq: net.localSeq, ...cmdInput, fire: useFire, reload: useReload, nade: useNade, interact: useInt, yaw: qYaw, pitch: qPitch };
      if (net.roundInfo.phase === 'LIVE') {
        const mv = cmd.interact ? { ...cmd, fwd: 0, back: 0, left: 0, right: 0, jump: false } : cmd;
        stepFpsPlayer(net.localPred, mv, net.map, FPS_CONST.STEP_DT);
        if (mv.fwd || mv.back || mv.left || mv.right) net.bobPhase += FPS_CONST.STEP_DT * 11;
      } else { net.localPred.yaw = qYaw; net.localPred.pitch = qPitch; }
      net.pendingCmds.push(cmd);
      if (net.pendingCmds.length > 128) net.pendingCmds.shift();
      net.unsentCmds.push(cmd);
      if (cmd.fire || cmd.reload || cmd.interact || cmd.nade) firedEdge = true;
    }

    if (firedEdge && usedFire && !cmdInput.interact && net.wIdx < 3 && net.roundInfo.phase === 'LIVE' && net.meHud.fireCd <= 0 && net.meHud.drawCd <= 0 && net.meHud.reloadLeft <= 0 && net.meHud.mag > 0) {
      net.recoil = Math.min(1, net.recoil + (net.wIdx === 1 ? 0.95 : 0.35));
      net.meHud.fireCd = (FPS_WEAPONS[net.wIdx] || FPS_WEAPONS[0]).fireInterval;
      if (SoundFX.fpsShoot) SoundFX.fpsShoot(net.wIdx, 0.85);
    }
    if (net.unsentCmds.length > 0 && (firedEdge || nowPerf - net.lastFlushPerf >= 32)) {
      net.lastFlushPerf = nowPerf; App.send({ type: 'input', cmds: net.unsentCmds.splice(0, 8) });
    }
  }

  function lerpAngle(a, b, t) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

  function sampleRemotePlayers(nowPerf) {
    const out = [];
    if (net.snapBuffer.length === 0 || !net.map) return out;
    const renderTs = nowPerf + net.srvClockOffsetMs - FPS_CONST.INTERP_DELAY_MS;
    let a = net.snapBuffer[0], b = net.snapBuffer[net.snapBuffer.length - 1];
    for (let i = 0; i < net.snapBuffer.length - 1; i++) {
      if (net.snapBuffer[i].srvTs <= renderTs && net.snapBuffer[i + 1].srvTs >= renderTs) { a = net.snapBuffer[i]; b = net.snapBuffer[i + 1]; break; }
    }
    let t = 0;
    if (renderTs <= a.srvTs) { b = a; t = 0; }
    else if (renderTs >= b.srvTs && net.snapBuffer.length >= 2) {
      a = net.snapBuffer[net.snapBuffer.length - 2];
      t = 1 + Math.min(FPS_CONST.MAX_EXTRAP_MS, renderTs - b.srvTs) / Math.max(1, b.srvTs - a.srvTs);
    } else if (a !== b) t = Math.max(0, Math.min(1, (renderTs - a.srvTs) / Math.max(1, b.srvTs - a.srvTs)));

    b.players.forEach((pb, idx) => {
      const pa = a.players.get(idx) || pb;
      const meta = net.rosterByIdx.get(idx) || { name: '?', team: 'CT', color: '#334155' };
      const tele = Math.hypot(pb.x - pa.x, pb.y - pa.y) > 128;
      const lt = tele ? 1 : t;
      out.push({
        idx, id: meta.id, name: meta.name, team: meta.team, color: meta.color,
        x: Math.max(14, Math.min(net.map.width - 14, pa.x + (pb.x - pa.x) * lt)),
        y: Math.max(14, Math.min(net.map.height - 14, pa.y + (pb.y - pa.y) * lt)),
        z: Math.max(0, pa.z + (pb.z - pa.z) * lt),
        yaw: lerpAngle(pa.yaw, pb.yaw, tele ? 1 : Math.min(1, lt)),
        pitch: pa.pitch + (pb.pitch - pa.pitch) * Math.min(1, lt),
        alive: pb.alive, crouch: pb.crouch, wIdx: pb.wIdx, hp: pb.hp, armor: pb.armor, hasC4: pb.hasC4, score: pb.score, spawnShield: pb.spawnShield
      });
    });
    return out;
  }

  App.fpsNet = Object.assign(net, { resetNet, setWeapon, getSens, setSens, onInitMessage, onPong, onSnapshot, stepVisuals, stepLocal, sampleRemotePlayers, decodeFlags });
})();
