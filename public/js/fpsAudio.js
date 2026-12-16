(() => {
  'use strict';

  const App = window.PencilApp;
  const { SoundFX } = App;

  const ALIASES = {
    firstblood: ['firstblood', 'pervaya_krov', 'pervayakrov', 'kabanchik', 'kaban'],
    headshot: ['headshot', 'hs', 'v_golovu', 'golova', 'bullseye', 'eagleeye', 'headhunter', 'impressive', 'excellent'],
    doublekill: ['doublekill', 'double_kill', 'multikill', 'multi_kill', 'dvoynoe', 'hattrick', 'assassin'],
    triplekill: ['triplekill', 'triple_kill', 'troynoye', 'comboking', 'dominating'],
    ultrakill: ['ultrakill', 'ultra_kill', 'quadrakill', 'megakill', 'killingspree', 'maniac'],
    monsterkill: ['monsterkill', 'monster_kill', 'pentakill', 'rampage', 'unstoppable', 'massacre', 'killingmachine'],
    godlike: ['godlike', 'hexakill', 'holyshit', 'ludicrouskill', 'unreal', 'whickedsick', 'wickedsick', 'ownage', 'iamtheoneandonly'],
    knife: ['knife', 'humiliation', 'humiliating', 'knifekill', 'na_nozh', 'reznya', 'pancake', 'laughs', 'yourefunny'],
    prepare: ['prepare', 'preparetofight', 'prepareforbattle', 'pickupyourweaponsandfight', 'roundstart'],
    round_start: ['round_start', 'play', 'letsgo', 'go', 'com_go', 'pognali'],
    last_man: ['last_man', 'youarethelastmanstanding', 'lastmanstanding'],
    payback: ['payback', 'retribution', 'vengeance', 'shutdown'],
    flawless: ['flawlessvictory', 'outstanding'],
    round_lose: ['humiliatingdefeat', 'misha', 'po_novoy', 'davai_po_novoy'],
    bomb_planted: ['bomb_planted', 'bombpl', 'c4_planted', 'bomba_ustanovlena'],
    bomb_defused: ['bomb_defused', 'bombdef', 'c4_defused', 'bomba_razminirovana'],
    bomb_explode: ['bomb_explode', 'bombexp', 'c4_explode'],
    ct_win: ['ct_win', 'ctwin'],
    t_win: ['t_win', 'terwin', 'twin'],
    nade_throw: ['nade_throw', 'fireinhole', 'ct_fireinhole', 'grenade', 'granata'],
    infect: ['infect', 'zombie_start', 'virus'],
    gun_levelup: ['gun_levelup', 'levelup', 'gg_up'],
    w_0: ['knife_slash', 'knife_hit', 'knifehit'],
    w_1: ['usp', 'glock', 'glock18', 'pistol'],
    w_2: ['shotgun', 'm3', 'nova', 'xm1014'],
    w_3: ['mp5', 'mp5navy', 'p90', 'smg'],
    w_4: ['scout', 'galil', 'famas'],
    w_5: ['ak47', 'ak', 'm4a1', 'rifle'],
    w_6: ['deagle', 'desert_eagle'],
    w_7: ['awp', 'magnum', 'sniper']
  };

  const REV = new Map();
  Object.entries(ALIASES).forEach(([slot, list]) => list.forEach(a => REV.set(a, slot)));

  const bank = new Map(), decoded = new Map(), inflight = new Set();
  let manifestLoaded = false, loadingManifest = false;
  let lastVoiceAt = 0, roundKills = 0, myStreak = 0, wasMeAlive = false;
  let lastKillerIdx = -1, lastManDone = false;

  function normBase(fileName) {
    return String(fileName || '').split('/').pop().replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase().replace(/[_-]?\d+$/, '');
  }

  function registerFiles(files) {
    bank.clear(); decoded.clear();
    for (const fn of (files || [])) {
      const clean = String(fn || '').trim();
      if (!/\.(mp3|wav|ogg)$/i.test(clean)) continue;
      const base = normBase(clean);
      const exactNoExt = clean.replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase();
      const slot = REV.get(exactNoExt) || REV.get(base);
      if (!slot) continue;
      if (!bank.has(slot)) bank.set(slot, []);
      bank.get(slot).push(`/audio/cs/${encodeURIComponent(clean)}`);
    }
  }

  function init() {
    if (manifestLoaded || loadingManifest || typeof fetch !== 'function') return;
    loadingManifest = true;
    fetch('/audio/cs/manifest.json')
      .then(r => (r && r.ok ? r.json() : null))
      .then(data => { if (data && Array.isArray(data.files)) registerFiles(data.files); manifestLoaded = true; })
      .catch(() => { manifestLoaded = true; })
      .finally(() => { loadingManifest = false; });
  }

  function loadBuffer(url) {
    const ctx = SoundFX && SoundFX.getCtx && SoundFX.getCtx();
    if (!ctx || decoded.has(url) || inflight.has(url) || typeof fetch !== 'function') return;
    inflight.add(url);
    fetch(url).then(r => (r && r.ok ? r.arrayBuffer() : null))
      .then(ab => (ab ? ctx.decodeAudioData(ab) : null))
      .then(buf => { if (buf) decoded.set(url, buf); })
      .catch(() => {}).finally(() => inflight.delete(url));
  }

  function playSlot(slot, vol = 0.75, pan = 0, isVoice = false) {
    init();
    if (SoundFX && SoundFX.isMuted && SoundFX.isMuted()) return false;
    const urls = bank.get(slot);
    if (!urls || !urls.length) return false;
    const now = performance.now();
    if (isVoice && now - lastVoiceAt < 850) return true;
    if (isVoice) lastVoiceAt = now;
    const url = urls[Math.floor(Math.random() * urls.length)];
    const ctx = SoundFX && SoundFX.getCtx && SoundFX.getCtx();
    const buf = decoded.get(url);
    if (ctx && buf) {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf;
      g.gain.setValueAtTime(Math.max(0.05, Math.min(1, vol)), ctx.currentTime);
      if (ctx.createStereoPanner && Math.abs(pan) > 0.03) {
        const p = ctx.createStereoPanner(); p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime);
        src.connect(g); g.connect(p); p.connect(ctx.destination);
      } else { src.connect(g); g.connect(ctx.destination); }
      src.start(0);
      return true;
    }
    loadBuffer(url);
    if (typeof Audio !== 'undefined') {
      try { const el = new Audio(url); el.volume = Math.max(0.05, Math.min(1, vol)); const pr = el.play(); if (pr && pr.catch) pr.catch(() => {}); return true; } catch {}
    }
    return false;
  }

  function onTick(net, snap, prevPhase) {
    init();
    const me = net.lastAuthByIdx && net.lastAuthByIdx.get(net.myIdx);
    const myMeta = net.rosterByIdx && net.rosterByIdx.get(net.myIdx);
    if (prevPhase !== 'PREP' && net.roundInfo.phase === 'PREP') {
      roundKills = 0; lastManDone = false;
      playSlot('prepare', 0.72, 0, true);
    }
    if (prevPhase === 'PREP' && net.roundInfo.phase === 'LIVE') {
      roundKills = 0; lastManDone = false;
      playSlot('round_start', 0.75, 0, true);
    }
    if (prevPhase === 'LIVE' && net.roundInfo.phase === 'ROUND_END' && net.roundInfo.winner) {
      const myWon = myMeta && myMeta.team === net.roundInfo.winner;
      const winKey = net.roundInfo.winner === 'CT' ? 'ct_win' : 't_win';
      if (!playSlot(winKey, 0.75, 0, true)) playSlot(myWon ? 'flawless' : 'round_lose', 0.75, 0, true);
    }
    if (me && wasMeAlive && !me.alive) myStreak = 0;
    if (me) wasMeAlive = me.alive;

    if (!lastManDone && net.modeId === 'fps' && me && me.alive && myMeta && net.lastAuthByIdx) {
      let allyAlive = 0, enemyAlive = 0;
      net.lastAuthByIdx.forEach((p, idx) => {
        if (!p.alive) return;
        const m = net.rosterByIdx.get(idx);
        if (m && m.team === myMeta.team) allyAlive++; else enemyAlive++;
      });
      if (allyAlive === 1 && enemyAlive >= 1 && (snap.kfEv || []).length) { lastManDone = true; playSlot('last_man', 0.8, 0, true); }
    }

    for (const k of (snap.kfEv || [])) {
      roundKills++;
      const isKnife = k[2] === 0, isHs = Boolean(k[3]), isMyKill = k[0] === net.myIdx && k[1] !== net.myIdx;
      if (k[1] === net.myIdx && k[0] !== net.myIdx) lastKillerIdx = k[0];
      if (isMyKill) myStreak++;
      if (roundKills === 1 && playSlot('firstblood', 0.8, 0, true)) continue;
      if (isKnife && (isMyKill || k[1] === net.myIdx) && playSlot('knife', 0.82, 0, true)) continue;
      if (isMyKill) {
        if (k[1] === lastKillerIdx) { lastKillerIdx = -1; if (playSlot('payback', 0.82, 0, true)) continue; }
        const stSlot = myStreak === 2 ? 'doublekill' : myStreak === 3 ? 'triplekill' : myStreak === 4 ? 'ultrakill' : myStreak === 5 ? 'monsterkill' : myStreak >= 6 ? 'godlike' : null;
        if (stSlot && playSlot(stSlot, 0.84, 0, true)) continue;
        if (isHs) playSlot('headshot', 0.84, 0, true);
      }
    }
    for (const ev of (snap.ev || [])) {
      const f = ev[0];
      if (f === 1) playSlot('bomb_planted', 0.8, 0, true);
      else if (f === 2) playSlot('bomb_defused', 0.8, 0, true);
      else if (f === 3) playSlot('bomb_explode', 0.85, 0, true);
      else if (f === 7) playSlot('nade_throw', 0.65, 0, true);
      else if (f === 9 && ev[1] === net.myIdx) playSlot('gun_levelup', 0.75, 0, true);
      else if (f === 11) playSlot('infect', 0.8, 0, true);
    }
  }

  function resetState() { roundKills = 0; myStreak = 0; wasMeAlive = false; lastKillerIdx = -1; lastManDone = false; }

  App.fpsAudio = {
    init, registerFiles, playSlot,
    playWeapon: (wIdx, vol = 0.8, pan = 0) => playSlot(`w_${wIdx}`, vol * 0.78, pan, false),
    onTick, resetState, getBankSize: () => bank.size
  };
})();
