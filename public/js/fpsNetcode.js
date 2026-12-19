(() => {
  'use strict';

  const App = window.PencilApp;
  const { state, SoundFX, Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_MAPS_BY_ID, parseFpsMap, stepFpsPlayer, quantizeAngle, getSprayOffset } = Shared;

  function loadSens() {
    if (typeof localStorage === 'undefined') return 1;
    const v = Number(localStorage.getItem('pencil_fps_sens'));
    return Number.isFinite(v) && v >= 0.3 && v <= 3.0 ? Math.round(v * 10) / 10 : 1;
  }

  function initialNetFields() {
    return {
      modeId: 'fps', isFfa: false, isDm: false, isGg: false, isLoot: false, isInfect: false,
      map: null, mapId: 'dust2', roster: [], myIdx: -1,
      roundInfo: { num: 1, phase: 'PREP', left: 4, ctWins: 0, tWins: 0, winner: null },
      c4: { state: 'carried', carrierIdx: -1, x: 0, y: 0, bombLeft: 18, site: null },
      grenades: [], smokes: [], groundItems: [], nades: [0, 0, 0], inSmokeAlpha: 0,
      slots: { primary: null, secondary: 1, melee: 0 }, money: 800, canBuy: false, buyOpen: false, ggLevel: 0,
      weaponSwitchSeq: 0, prevAuthWIdx: -1,
      meHud: { mag: 12, fireCd: 0, reloadLeft: 0, drawCd: 0, interactProg: 0, hitMarker: 0, hitHs: false, hitDmg: 0, dealtSeq: 0, hurtSeq: 0, dmgDir: null, dmgUntil: 0, flashLeft: 0, respawnLeft: 0, spawnShield: false, kills: 0, deaths: 0, rttMs: 40 },
      snapBuffer: [], pendingCmds: [], unsentCmds: [], localSeq: 0, accumDt: 0, lastFlushPerf: 0, lastPingPerf: 0,
      pingSamples: [], srvClockOffsetMs: 0, hasClockSync: false, rttMs: 40, localPred: null,
      corrErr: { x: 0, y: 0, z: 0 }, tracers: [], killfeed: [],
      banner: { text: '', until: 0 }, killBanner: { text: '', hs: false, until: 0 }, killedBy: '', deathDropT: 0, wasAlive: false,
      wIdx: 1, prevGunIdx: 1, yaw: 0, pitch: 0, scoped: false, specIdx: -1, recoil: 0, camKickPitch: 0, camKickYaw: 0, bobPhase: 0, inspectT: 0, throwAnimT: 0, stepCd: 0, reloadSnd: 0,
      muzzleFlashT: 0, boltKick: 0, localFireCd: 0, sprayStep: 0, lastShotPerf: 0, sprayVisPitch: 0, sprayVisYaw: 0, buyRenderSig: '',
      latched: { fire: false, reload: false, nade: 0, interact: false, drop: false }
    };
  }

  const net = { ...initialNetFields(), sens: loadSens(), rosterByIdx: new Map(), rosterById: new Map(), ggLevels: new Map(), lastAuthByIdx: new Map() };
  const getSens = () => net.sens;
  function setSens(v) {
    net.sens = Math.max(0.3, Math.min(3.0, Math.round((Number(v) || 1) * 10) / 10));
    if (typeof localStorage !== 'undefined') localStorage.setItem('pencil_fps_sens', String(net.sens));
    return net.sens;
  }
  const clearLatched = () => { net.latched = { fire: false, reload: false, nade: 0, interact: false, drop: false }; };
  const wrapYaw = a => Math.atan2(Math.sin(a), Math.cos(a));
  const setMode = m => { if (!m) return; net.modeId = m; net.isFfa = m !== 'fps' && m !== 'fps_infect'; net.isDm = m === 'fps_dm'; net.isGg = m === 'fps_gg'; net.isLoot = m === 'fps_loot'; net.isInfect = m === 'fps_infect'; };

  function resetNet() {
    Object.assign(net, initialNetFields());
    net.rosterByIdx.clear(); net.rosterById.clear(); net.ggLevels.clear(); net.lastAuthByIdx.clear();
    if (App.fpsFx) App.fpsFx.resetFx();
    if (App.toggleFpsBuyMenu) App.toggleFpsBuyMenu(false);
  }

  function decodeFlags(f) {
    return { alive: !!(f & 1), crouch: !!(f & 2), scoped: !!(f & 4), reloading: !!(f & 8), isPlanting: !!(f & 16), isDefusing: !!(f & 32), hasC4: !!(f & 64), wIdx: (f >> 7) & 15, onGround: !!(f & 2048), spawnShield: !!(f & 4096) };
  }

  function canClientHold(idx) {
    if (idx === 0) return true;
    if (idx >= 1 && idx < FPS_WEAPONS.length) return net.slots.primary === idx || net.slots.secondary === idx;
    if (idx >= 8 && idx <= 10) return (net.nades[idx - 8] || 0) > 0;
    return false;
  }

  function setWeapon(idx) {
    const nxt = Math.max(0, Math.min(10, Number(idx) || 0));
    if (!canClientHold(nxt) || nxt === net.wIdx) return;
    if (net.wIdx < 8) net.prevGunIdx = net.wIdx;
    net.wIdx = nxt; net.scoped = false; net.inspectT = 0; net.weaponSwitchSeq = net.localSeq + 1;
    net.sprayStep = 0; net.sprayVisPitch = 0; net.sprayVisYaw = 0; net.camKickPitch = 0; net.camKickYaw = 0;
    net.meHud.drawCd = FPS_CONST.DRAW_COOLDOWN_SEC; net.meHud.reloadLeft = 0;
    App.fpsAudio && App.fpsAudio.playDraw && App.fpsAudio.playDraw(nxt);
  }

  function selectSlot(slot) {
    if (slot === 'primary' && net.slots.primary !== null) setWeapon(net.slots.primary);
    else if (slot === 'secondary' && net.slots.secondary !== null) setWeapon(net.slots.secondary);
    else if (slot === 'melee') setWeapon(0);
  }

  function onInitMessage(msg) {
    setMode(msg.fpsMode); App.fpsAudio && App.fpsAudio.resetState(); App.fpsAudio && App.fpsAudio.init();
    if (msg.fpsMap && msg.fpsMap.layout) {
      const def = (msg.fpsMap.id && FPS_MAPS_BY_ID && FPS_MAPS_BY_ID[msg.fpsMap.id]) || msg.fpsMap;
      net.map = parseFpsMap(def); net.mapId = def.id || 'dust2';
    }
    if (Array.isArray(msg.fpsRoster)) {
      net.roster = msg.fpsRoster; net.rosterByIdx.clear(); net.rosterById.clear();
      msg.fpsRoster.forEach(r => { net.rosterByIdx.set(r.idx, r); net.rosterById.set(r.id, r); if (r.id === state.myId) net.myIdx = r.idx; });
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

  function onSnapshot(snap, nowPerf = performance.now()) {
    if (!snap || !snap.r || !net.map) return;
    setMode(snap.mode);
    const prevRound = net.roundInfo.num, prevPhase = net.roundInfo.phase, r = snap.r;
    const phases = ['PREP', 'LIVE', 'ROUND_END', 'FINISHED'];
    net.roundInfo = { num: r[0], phase: phases[r[1]] || 'LIVE', left: r[2] / 10, ctWins: r[3], tWins: r[4], winner: r[5] === 1 ? 'CT' : (r[5] === 2 ? 'T' : null) };
    const c = snap.c || [0, -1, 0, 0, 180, 0];
    net.c4 = { state: c[0] === 0 ? 'carried' : (c[0] === 1 ? 'dropped' : (c[0] === 2 ? 'planted' : 'none')), carrierIdx: c[1], x: c[2] / 10, y: c[3] / 10, bombLeft: c[4] / 10, site: c[5] === 1 ? 'A' : (c[5] === 2 ? 'B' : null) };
    net.grenades = (snap.n || []).map(g => ({ typeIdx: g[0], x: g[1] / 10, y: g[2] / 10, z: g[3] / 10 }));
    net.smokes = (snap.sm || []).map(s => ({ x: s[0] / 10, y: s[1] / 10, r: FPS_CONST.NADE_SMOKE_R, life: s[2] / 10 }));
    if (Array.isArray(snap.g)) net.groundItems = snap.g.map(g => ({ id: g[0], kindCode: g[1], itemIdx: g[2], ammo: g[3], x: g[4] / 10, y: g[5] / 10, z: g[6] / 10, skinIdx: g[7] || 0 }));
    if (Array.isArray(snap.gl)) snap.gl.forEach(([idx, lv]) => net.ggLevels.set(idx, lv));
    for (const t of (snap.p || [])) net.lastAuthByIdx.set(t[0], { idx: t[0], x: t[1] / 10, y: t[2] / 10, z: t[3] / 10, yaw: t[4] / 1000, pitch: t[5] / 1000, ...decodeFlags(t[6]), hp: t[7], armor: t[8], score: t[9], vz: t[10] || 0 });
    const roundReset = r[0] !== prevRound || (prevPhase === 'ROUND_END' && net.roundInfo.phase === 'PREP');
    if (roundReset) { net.snapBuffer = []; if (App.fpsFx) App.fpsFx.corpses = []; }
    const cloned = new Map(); net.lastAuthByIdx.forEach((v, k) => cloned.set(k, { ...v }));
    net.snapBuffer.push({ srvTs: snap.srvTs, recvPerf: nowPerf, players: cloned });
    if (net.snapBuffer.length > 16) net.snapBuffer.shift();
    if (!net.hasClockSync) net.srvClockOffsetMs = snap.srvTs - nowPerf;
    if (snap.me) {
      const m = snap.me, prevNades = net.nades.slice(), prevSlots = { ...net.slots };
      net.myIdx = m[0]; net.meHud.mag = m[2]; net.meHud.reloadLeft = m[4] / 100;
      if (m[4] > 0 || m[5] > 0) net.localFireCd = Math.max(net.localFireCd, m[3] / 100);
      net.meHud.fireCd = net.localFireCd;
      net.meHud.drawCd = m[5] / 100; net.meHud.interactProg = m[6] / 100;
      if (net.meHud.reloadLeft > 0) {
        if (net.reloadSnd === 0 && SoundFX.fpsReload) { SoundFX.fpsReload(1, net.wIdx); net.reloadSnd = 1; }
        else if (net.reloadSnd === 1 && net.meHud.reloadLeft < 0.35 && SoundFX.fpsReload) { SoundFX.fpsReload(2, net.wIdx); net.reloadSnd = 2; }
      } else net.reloadSnd = 0;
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
      const np = m[17] || 0; net.nades = [np & 3, (np >> 2) & 3, (np >> 4) & 3]; net.meHud.spawnShield = Boolean(m[18]);
      if (m.length > 20) {
        net.money = m[20]; net.slots.primary = m[21] >= 0 ? m[21] : null; net.slots.secondary = m[22] >= 0 ? m[22] : null;
        net.canBuy = Boolean(m[23]); net.ggLevel = m[24] || 0;
      }
    const meAuth = net.lastAuthByIdx.get(net.myIdx), justResp = Boolean(meAuth && !net.wasAlive && meAuth.alive);
    if (meAuth && net.wasAlive && !meAuth.alive) { net.deathDropT = 0.9; net.scoped = false; net.sprayStep = 0; net.sprayVisPitch = 0; net.sprayVisYaw = 0; clearLatched(); if (!net.isFfa && !net.isInfect && typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock(); }
    if (justResp || roundReset) { net.deathDropT = justResp ? 0 : net.deathDropT; if (justResp) net.killedBy = ''; net.scoped = false; net.sprayStep = 0; net.sprayVisPitch = 0; net.sprayVisYaw = 0; net.camKickPitch = 0; net.camKickYaw = 0; clearLatched(); }
    if (meAuth) net.wasAlive = meAuth.alive;
    const bSig = `${net.buyOpen}:${net.canBuy}:${net.money}:${net.slots.primary}:${net.slots.secondary}:${net.nades.join(',')}:${meAuth ? meAuth.armor : 0}:${meAuth ? meAuth.alive : 1}`;
    if (!net.canBuy && net.buyOpen && App.toggleFpsBuyMenu) App.toggleFpsBuyMenu(false);
    else if (net.buyOpen && bSig !== net.buyRenderSig && App.renderFpsBuyMenu) { net.buyRenderSig = bSig; App.renderFpsBuyMenu(); }
    else if (!net.buyOpen) net.buyRenderSig = '';
    if (meAuth && meAuth.alive) {
      const authSwitched = net.prevAuthWIdx >= 0 && meAuth.wIdx !== net.prevAuthWIdx;
      net.prevAuthWIdx = meAuth.wIdx;
      if (net.wIdx >= 8 && (net.nades[net.wIdx - 8] < prevNades[net.wIdx - 8] || net.nades[net.wIdx - 8] <= 0)) { net.wIdx = meAuth.wIdx; net.meHud.drawCd = 0.25; }
      else if (!canClientHold(net.wIdx) || (authSwitched && m[1] >= net.weaponSwitchSeq)) net.wIdx = meAuth.wIdx;
    } else net.prevAuthWIdx = -1;
    reconcileLocal(m[1], roundReset || justResp || (meAuth && meAuth.alive && !net.localPred));
    }

    const firedThisTick = new Set(), camP = net.localPred || net.lastAuthByIdx.get(net.myIdx);
    for (const tr of (snap.tr || [])) {
      const s = net.lastAuthByIdx.get(tr[0]);
      if (s && tr[0] !== net.myIdx && !firedThisTick.has(tr[0])) {
        firedThisTick.add(tr[0]);
        if (App.threeFpsPlayers && App.threeFpsPlayers.triggerFire) App.threeFpsPlayers.triggerFire(tr[0]);
        const d = camP ? Math.hypot(s.x - camP.x, s.y - camP.y) : 300, ang = camP ? Math.atan2(s.y - camP.y, s.x - camP.x) - net.yaw : 0;
        if (SoundFX.fpsShoot) SoundFX.fpsShoot(s.wIdx, Math.max(0.08, Math.min(0.75, 1 - d / 1150)), Math.sin(ang));
      }
      const ex = tr[1] / 10, ey = tr[2] / 10, ez = tr[3] / 10;
      net.tracers.push({ sIdx: tr[0], sx: s ? s.x : ex, sy: s ? s.y : ey, sz: s ? (s.z + 36) : 36, ex, ey, ez, code: tr[4], life: (s && s.wIdx === 7) ? 0.32 : 0.14, maxLife: (s && s.wIdx === 7) ? 0.32 : 0.14 });
      if (App.fpsFx) App.fpsFx.addImpact(ex, ey, ez, tr[4], tr[0] === net.myIdx ? (tr[5] || 0) : 0);
    }
    for (const k of (snap.kfEv || [])) {
      const kl = net.rosterByIdx.get(k[0]), vc = net.rosterByIdx.get(k[1]);
      if (kl && vc) {
        net.killfeed.unshift({ kName: kl.name, kTeam: kl.team, vName: vc.name, vTeam: vc.team, wIdx: k[2], hs: Boolean(k[3]), ttl: 5.5 });
        if (App.fpsFx) App.fpsFx.addKillDeathFx(net.lastAuthByIdx.get(k[1]), vc, Boolean(k[3]));
        if (k[1] === net.myIdx) net.killedBy = kl.name;
        if (k[0] === net.myIdx && k[1] !== net.myIdx) {
          if (SoundFX.fpsKill) SoundFX.fpsKill(Boolean(k[3]));
          net.killBanner = { text: k[3] ? `В ГОЛОВУ: ${vc.name.slice(0, 14)}` : `УБИТ: ${vc.name.slice(0, 14)}`, hs: Boolean(k[3]), until: nowPerf + 1150 };
        }
      }
      if (net.killfeed.length > 4) net.killfeed.pop();
    }
    for (const ev of (snap.ev || [])) {
      const f = ev[0];
      if (f === 1) { SoundFX.fpsPlant && SoundFX.fpsPlant(); net.banner = { text: `[C4] Бомба поставлена на ${net.c4.site || 'A'}!`, until: nowPerf + 2600 }; }
      else if (f === 2) { SoundFX.fpsDefuse && SoundFX.fpsDefuse(); net.banner = { text: '[CT] Бомба обезврежена!', until: nowPerf + 2600 }; }
      else if (f === 3) { state.shakeAmt = 7; net.banner = { text: '[ВЗРЫВ C4] Террористы победили!', until: nowPerf + 2600 }; }
      else if (f >= 4 && f <= 6 && App.fpsFx) App.fpsFx.addNadeDetonation(f, ev[2] / 10, ev[3] / 10, ev[4] / 10);
      else if (f === 7) { if (ev[1] === net.myIdx) net.throwAnimT = 0.28; App.threeFpsPlayers && App.threeFpsPlayers.triggerThrow && App.threeFpsPlayers.triggerThrow(ev[1]); SoundFX.fpsNadeThrow && SoundFX.fpsNadeThrow(); }
      else if (f === 8) net.banner = { text: '[ЛУТ] Сброшены новые стволы и броня!', until: nowPerf + 2500 };
      else if (f === 9 && ev[1] === net.myIdx) { SoundFX.levelup && SoundFX.levelup(); net.banner = { text: `[УР. ${(ev[2] || 0) + 1}/8] Новый ствол!`, until: nowPerf + 2100 }; }
      else if (f === 10 && ev[1] === net.myIdx) net.banner = { text: '[НОЖ] Вас зарезали — уровень снижен!', until: nowPerf + 2300 };
      else if (f === 11) { const vt = net.rosterByIdx.get(ev[1]); if (vt) vt.team = 'T'; if (ev[1] === net.myIdx) net.banner = { text: '[ВИРУС] Вы заражены! Заразите выживших!', until: nowPerf + 2600 }; }
    }
    if (App.fpsAudio) App.fpsAudio.onTick(net, snap, prevPhase); }

  function reconcileLocal(ackSeq, forceSnap) {
    const auth = net.lastAuthByIdx.get(net.myIdx);
    if (!auth) return;
    const myMeta = net.rosterByIdx.get(net.myIdx), spMul = (net.isInfect && myMeta && myMeta.team === 'T') ? 1.15 : 1;
    if (!net.localPred || forceSnap || !auth.alive || net.roundInfo.phase === 'PREP') {
      net.localPred = { x: auth.x, y: auth.y, z: auth.z, vx: 0, vy: 0, vz: auth.vz || 0, yaw: auth.yaw, pitch: auth.pitch, crouch: auth.crouch, onGround: Boolean(auth.onGround), speedMult: spMul };
      if (forceSnap) { net.yaw = wrapYaw(auth.yaw); net.pitch = auth.pitch; net.wIdx = auth.wIdx; net.prevAuthWIdx = auth.wIdx; net.scoped = false; }
      net.pendingCmds = []; net.corrErr = { x: 0, y: 0, z: 0 }; return;
    }
    while (net.pendingCmds.length && net.pendingCmds[0].seq <= ackSeq) net.pendingCmds.shift();
    const prevX = net.localPred.x, prevY = net.localPred.y, prevZ = net.localPred.z;
    const rep = { x: auth.x, y: auth.y, z: auth.z, vx: net.localPred.vx || 0, vy: net.localPred.vy || 0, vz: auth.vz || 0, yaw: auth.yaw, pitch: auth.pitch, crouch: auth.crouch, onGround: Boolean(auth.onGround), speedMult: spMul };
    for (let i = 0; i < net.pendingCmds.length; i++) stepFpsPlayer(rep, net.pendingCmds[i], net.map, FPS_CONST.STEP_DT);
    const dist = Math.hypot(rep.x - prevX, rep.y - prevY, rep.z - prevZ);
    if (dist > 48) { net.localPred = rep; net.corrErr = { x: 0, y: 0, z: 0 }; }
    else { if (dist > 0.5) { net.corrErr.x += prevX - rep.x; net.corrErr.y += prevY - rep.y; net.corrErr.z += prevZ - rep.z; } net.localPred = rep; }
  }
  function stepVisuals(dt, nowPerf) {
    if (state.roomStatus === 'PLAYING' && nowPerf - net.lastPingPerf >= FPS_CONST.PING_INTERVAL_MS) { net.lastPingPerf = nowPerf; App.send({ type: 'fps_ping', cTs: Math.round(nowPerf) }); }
    net.recoil = Math.max(0, net.recoil - dt * 5); net.inspectT = Math.max(0, net.inspectT - dt); net.throwAnimT = Math.max(0, net.throwAnimT - dt);
    net.muzzleFlashT = Math.max(0, net.muzzleFlashT - dt); net.boltKick = Math.max(0, net.boltKick - dt * 11);
    net.localFireCd = Math.max(0, net.localFireCd - dt); net.meHud.fireCd = net.localFireCd;
    net.meHud.hitMarker = Math.max(0, net.meHud.hitMarker - dt); net.meHud.drawCd = Math.max(0, net.meHud.drawCd - dt); net.deathDropT = Math.max(0, net.deathDropT - dt);
    const cwNow = FPS_WEAPONS[net.wIdx] || {};
    if (nowPerf - net.lastShotPerf > Math.min(460, Math.max(220, (cwNow.fireInterval || 0.1) * 2100))) { net.sprayStep = Math.max(0, net.sprayStep - dt * 20); const sd = Math.exp(-9 * dt); net.sprayVisPitch *= sd; net.sprayVisYaw *= sd; }
    const kDec = Math.exp(-10 * dt), cDec = Math.pow(0.05, dt * 8);
    net.camKickPitch *= kDec; net.camKickYaw *= kDec; net.stepCd = Math.max(0, net.stepCd - dt);
    net.corrErr.x *= cDec; net.corrErr.y *= cDec; net.corrErr.z *= cDec;
    for (let i = net.tracers.length - 1; i >= 0; i--) if ((net.tracers[i].life -= dt) <= 0) net.tracers.splice(i, 1);
    for (let i = net.killfeed.length - 1; i >= 0; i--) if ((net.killfeed[i].ttl -= dt) <= 0) net.killfeed.splice(i, 1);
    if (App.fpsFx) App.fpsFx.stepFx(dt);
  }
  function stepLocal(dt, cmdInput, nowPerf) {
    const auth = net.lastAuthByIdx.get(net.myIdx);
    if (!auth || !auth.alive || !net.map) { clearLatched(); net.unsentCmds = []; net.pendingCmds = []; return; }
    const myMeta = net.rosterByIdx.get(net.myIdx), spMul = (net.isInfect && myMeta && myMeta.team === 'T') ? 1.15 : 1;
    if (!net.localPred) net.localPred = { x: auth.x, y: auth.y, z: auth.z, vx: 0, vy: 0, vz: auth.vz || 0, yaw: net.yaw, pitch: net.pitch, crouch: false, onGround: Boolean(auth.onGround), speedMult: spMul };
    else net.localPred.speedMult = spMul;
    const qYaw = quantizeAngle(net.yaw), qPitch = quantizeAngle(net.pitch);
    net.accumDt = Math.min(0.08, net.accumDt + dt);
    let firedEdge = false, usedFire = false;
    while (net.accumDt >= FPS_CONST.STEP_DT) {
      net.accumDt -= FPS_CONST.STEP_DT; net.localSeq++;
      const useFire = Boolean(cmdInput.fire || net.latched.fire), useReload = Boolean(cmdInput.reload || net.latched.reload), useNade = net.latched.nade || 0;
      const useInt = Boolean(cmdInput.interact || net.latched.interact), useDrop = Boolean(net.latched.drop);
      if (useFire) usedFire = true;
      clearLatched();
      const cmd = { seq: net.localSeq, ...cmdInput, fire: useFire, reload: useReload, nade: useNade, interact: useInt, drop: useDrop, yaw: qYaw, pitch: qPitch };
      if (net.roundInfo.phase === 'LIVE') {
        const mv = (net.modeId === 'fps' && (auth.isPlanting || auth.isDefusing)) ? { ...cmd, fwd: 0, back: 0, left: 0, right: 0, jump: false } : cmd;
        stepFpsPlayer(net.localPred, mv, net.map, FPS_CONST.STEP_DT);
        if (mv.fwd || mv.back || mv.left || mv.right) { net.bobPhase += FPS_CONST.STEP_DT * 11; if (net.localPred.onGround && net.stepCd <= 0) { net.stepCd = mv.crouch ? 0.48 : 0.34; SoundFX.fpsStep && SoundFX.fpsStep(mv.crouch); } }
      } else { net.localPred.yaw = qYaw; net.localPred.pitch = qPitch; }
      net.pendingCmds.push(cmd); if (net.pendingCmds.length > 128) net.pendingCmds.shift();
      net.unsentCmds.push(cmd);
      if (cmd.fire || cmd.reload || cmd.interact || cmd.nade || cmd.drop) firedEdge = true;
    }
    const cw = FPS_WEAPONS[net.wIdx], busyBomb = Boolean(auth.isPlanting || auth.isDefusing);
    if (firedEdge && usedFire && !busyBomb && cw && net.roundInfo.phase === 'LIVE' && net.localFireCd <= 0 && net.meHud.drawCd <= 0 && net.meHud.reloadLeft <= 0) {
      if (cw.melee || net.meHud.mag > 0) {
        const [patP, patY] = cw.melee || !getSprayOffset ? [0, 0] : getSprayOffset(cw.idx, net.sprayStep);
        net.inspectT = 0; net.recoil = Math.min(1, net.recoil + ((cw.zoom || 1) > 1 ? 0.95 : 0.65)); net.muzzleFlashT = cw.melee ? 0 : 0.055; net.boltKick = 1.0;
        net.sprayStep = Math.min(cw.mag || 30, net.sprayStep + 1); net.lastShotPerf = nowPerf; net.sprayVisPitch = patP * 0.85; net.sprayVisYaw = patY * 0.85;
        net.camKickPitch = Math.min(0.025, cw.melee ? 0 : (cw.kick || 0.01) * 0.35); net.camKickYaw = (Math.random() - 0.5) * 0.008;
        net.localFireCd = cw.fireInterval; net.meHud.fireCd = cw.fireInterval; SoundFX.fpsShoot && SoundFX.fpsShoot(cw.idx, 0.85, 0);
      } else if (SoundFX.fpsDry) SoundFX.fpsDry();
    }
    if (net.unsentCmds.length > 0 && (firedEdge || nowPerf - net.lastFlushPerf >= 32)) { net.lastFlushPerf = nowPerf; App.send({ type: 'input', cmds: net.unsentCmds.splice(0, 8) }); }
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
    if (a !== b && renderTs > a.srvTs && renderTs < b.srvTs) t = Math.max(0, Math.min(1, (renderTs - a.srvTs) / Math.max(1, b.srvTs - a.srvTs)));
    else if (renderTs <= a.srvTs) { b = a; t = 0; }
    else if (renderTs >= b.srvTs && net.snapBuffer.length >= 2) { a = net.snapBuffer[net.snapBuffer.length - 2]; t = 1 + Math.min(FPS_CONST.MAX_EXTRAP_MS, renderTs - b.srvTs) / Math.max(1, b.srvTs - a.srvTs); }

    b.players.forEach((pb, idx) => {
      const pa = a.players.get(idx) || pb, meta = net.rosterByIdx.get(idx) || { name: '?', team: 'CT', color: '#334155' };
      const tele = Math.hypot(pb.x - pa.x, pb.y - pa.y) > 128, lt = tele ? 1 : t, clt = Math.min(1, lt);
      out.push({ idx, id: meta.id, name: meta.name, team: meta.team, color: meta.color, fpsSkinId: meta.fpsSkinId || 'asiimov', x: Math.max(14, Math.min(net.map.width - 14, pa.x + (pb.x - pa.x) * lt)), y: Math.max(14, Math.min(net.map.height - 14, pa.y + (pb.y - pa.y) * lt)), z: Math.max(0, pa.z + (pb.z - pa.z) * lt), yaw: lerpAngle(pa.yaw, pb.yaw, tele ? 1 : clt), pitch: pa.pitch + (pb.pitch - pa.pitch) * clt, alive: pb.alive, crouch: pb.crouch, wIdx: pb.wIdx, reloading: pb.reloading, hp: pb.hp, armor: pb.armor, hasC4: pb.hasC4, score: pb.score, spawnShield: pb.spawnShield });
    });
    return out;
  }

  App.fpsNet = Object.assign(net, { resetNet, setWeapon, selectSlot, canClientHold, getSens, setSens, wrapYaw, onInitMessage, onPong, onSnapshot, stepVisuals, stepLocal, sampleRemotePlayers, decodeFlags });
})();
