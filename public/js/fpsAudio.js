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
    nade_he_exp: ['hegrenade'],
    nade_flash_exp: ['flashbang'],
    nade_smoke_exp: ['sg_explode'],
    infect: ['infect', 'zombie_start', 'virus'],
    gun_levelup: ['gun_levelup', 'levelup', 'gg_up'],
    w_0: ['knife_slash', 'knife_hit', 'knifehit'],
    w_1: ['usp', 'usp_unsil', 'glock', 'glock18', 'pistol', 'p228', 'fiveseven', 'elite_fire'],
    w_2: ['deagle', 'desert_eagle'],
    w_3: ['mp5', 'mp5navy', 'p90', 'ump45', 'mac10', 'tmp', 'smg'],
    w_4: ['shotgun', 'm3', 'xm1014', 'nova'],
    w_5: ['ak47', 'ak'],
    w_6: ['m4a1', 'm4a1_unsil', 'aug', 'famas', 'galil', 'sg552'],
    w_7: ['awp', 'scout_fire', 'g3sg1', 'sg550', 'magnum', 'sniper']
  };

  const DIR_WIDX = {
    cs2_glock18: 1, cs2_usps: 1, cs2_p2000: 1, cs2_p250: 1, cs2_fiveseven: 1, cs2_elites: 1,
    cs2_deagle: 2, cs2_revolver: 2,
    cs2_mp5sd: 3, cs2_mp7: 3, cs2_mp9: 3, cs2_p90: 3, cs2_ump45: 3, cs2_mac10: 3,
    cs2_nova: 4, cs2_xm1014: 4, cs2_sawedoff: 4,
    cs2_ak47: 5,
    cs2_m4a1s: 6, cs2_aug: 6, cs2_famas: 6, cs2_galilar: 6, cs2_sg553: 6,
    cs2_awp: 7, cs2_ssg08: 7, cs2_g3sg1: 7, cs2_scar20: 7,
    cs2_hegren: 8, cs2_smokegren: 9, cs2_flashbang: 10
  };

  const REV = new Map();
  Object.entries(ALIASES).forEach(([slot, list]) => list.forEach(a => REV.set(a, slot)));

  const bank = new Map(), decoded = new Map(), inflight = new Set(), lastSlotAt = new Map();
  let manifestLoaded = false, loadingManifest = false;
  let lastVoiceAt = 0, lastC4KeyAt = 0, roundKills = 0, myStreak = 0, wasMeAlive = false, fallbackEls = 0;
  let lastKillerIdx = -1, lastManDone = false;

  const normBase = s => String(s || '').replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase().replace(/[_-]?\d+$/, '');
  const addSlot = (slot, rel) => {
    if (!slot) return;
    if (!bank.has(slot)) bank.set(slot, []);
    bank.get(slot).push('/audio/cs/' + rel.split('/').map(encodeURIComponent).join('/'));
  };

  function resolveSlot(rel) {
    const clean = rel.replace(/\\/g, '/'), parts = clean.split('/');
    if (parts.length === 1) {
      const exact = clean.replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase();
      return REV.get(exact) || REV.get(normBase(clean)) || null;
    }
    const dir = parts[0].toLowerCase(), fn = parts[parts.length - 1].toLowerCase();
    if (dir === 'cs2_c4' && fn === 'c4_initiate.wav') return 'bomb_planted';
    if (dir === 'cs2_c4' && fn.startsWith('key_press')) return 'c4_key';
    if (dir === 'cs2_c4' && fn === 'c4_draw.wav') return 'c4_draw';
    if ((dir === 'cs2_hegren' && fn === 'grenade_throw.wav') || (dir === 'cs2_flashbang' && fn === 'throw.wav')) return 'nade_throw';
    if (dir === 'cs2_flashbang' && fn === 'exp_ring.wav') return 'nade_flash_exp';
    if (fn === 'he_bounce-1.wav') return 'nade_bounce';
    const wIdx = DIR_WIDX[dir];
    if (wIdx === undefined) return null;
    if (/^(draw|he_draw|s_draw)\.wav$/.test(fn)) return `draw_${wIdx}`;
    if (fn === 'pinpull.wav') return `pin_${wIdx}`;
    if (fn === 'zoom_in.wav' || fn === 'zoom.wav') return `zoom_in_${wIdx}`;
    if (fn === 'zoom_out.wav') return `zoom_out_${wIdx}`;
    if (/^(lookat_f\d+|taunt_tap|hammer|prepare)\.wav$/.test(fn)) return `inspect_${wIdx}`;
    if (/^(clipout|boxout|slideback|cliprelease|reloadstart|sil_boltback)\.wav$/.test(fn)) return `rel1_${wIdx}`;
    if (/^(clipin|cliphit|cliptouch|boltpull|boltforward|sliderelease|boxin|leftclipin|rightclipin|sil_boltforward|pump|insertshell_\d+)\.wav$/.test(fn)) return `rel2_${wIdx}`;
    return null;
  }

  function warmUpCore() {
    ['w_1', 'w_2', 'w_3', 'w_4', 'w_5', 'w_6', 'w_7', 'nade_he_exp', 'nade_flash_exp', 'nade_smoke_exp', 'headshot', 'firstblood'].forEach(s => {
      const urls = bank.get(s);
      if (urls && urls[0]) loadBuffer(urls[0]);
    });
  }

  function registerFiles(files) {
    bank.clear(); decoded.clear();
    for (const fn of (files || [])) {
      const clean = String(fn || '').trim().replace(/\\/g, '/');
      if (!/\.(mp3|wav|ogg)$/i.test(clean)) continue;
      addSlot(resolveSlot(clean), clean);
    }
    warmUpCore();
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

  function playSlot(slot, vol = 0.65, pan = 0, isVoice = false) {
    init();
    if (SoundFX && SoundFX.isMuted && SoundFX.isMuted()) return false;
    const urls = bank.get(slot);
    if (!urls || !urls.length) return false;
    const now = performance.now();
    if (isVoice && now - lastVoiceAt < 1100) return true;
    const minCd = isVoice ? 250 : 48;
    if (now - (lastSlotAt.get(slot) || 0) < minCd) return true;
    lastSlotAt.set(slot, now);
    if (isVoice) lastVoiceAt = now;
    const url = urls[Math.floor(Math.random() * urls.length)];
    const buf = decoded.get(url);
    const scaled = Math.max(0.04, Math.min(0.45, (Number(vol) || 0.65) * 0.44));
    if (buf && SoundFX && SoundFX.playBuffer && SoundFX.playBuffer(buf, scaled, pan, isVoice ? 2.6 : 0)) return true;
    loadBuffer(url);
    if (typeof Audio !== 'undefined' && SoundFX && SoundFX.getVolume && fallbackEls < 6) {
      try {
        const el = new Audio(url);
        fallbackEls++;
        const done = () => { if (!el._freed) { el._freed = true; fallbackEls = Math.max(0, fallbackEls - 1); } };
        el.onended = done; el.onerror = done;
        setTimeout(done, 2500);
        el.volume = Math.max(0.03, Math.min(0.32, scaled * SoundFX.getVolume()));
        const pr = el.play();
        if (pr && pr.catch) pr.catch(done);
        return true;
      } catch { fallbackEls = Math.max(0, fallbackEls - 1); }
    }
    return false;
  }

  function onTick(net, snap, prevPhase) {
    init();
    const me = net.lastAuthByIdx && net.lastAuthByIdx.get(net.myIdx), myMeta = net.rosterByIdx && net.rosterByIdx.get(net.myIdx);
    const nowP = typeof performance !== 'undefined' ? performance.now() : 0;
    if (prevPhase !== 'PREP' && net.roundInfo.phase === 'PREP') { roundKills = 0; lastManDone = false; playSlot('prepare', 0.72, 0, true); }
    if (prevPhase === 'PREP' && net.roundInfo.phase === 'LIVE') { roundKills = 0; lastManDone = false; playSlot('round_start', 0.75, 0, true); }
    if (prevPhase === 'LIVE' && net.roundInfo.phase === 'ROUND_END' && net.roundInfo.winner) {
      const myWon = myMeta && myMeta.team === net.roundInfo.winner, winKey = net.roundInfo.winner === 'CT' ? 'ct_win' : 't_win';
      if (!playSlot(winKey, 0.75, 0, true)) playSlot(myWon ? 'flawless' : 'round_lose', 0.75, 0, true);
    }
    if (me && me.isPlanting && nowP - lastC4KeyAt > 280) { lastC4KeyAt = nowP; playSlot('c4_key', 0.48, 0, false); }
    if (me && wasMeAlive && !me.alive) myStreak = 0;
    if (me) wasMeAlive = me.alive;

    if (!lastManDone && net.modeId === 'fps' && me && me.alive && myMeta && net.lastAuthByIdx) {
      let allyAlive = 0, enemyAlive = 0;
      net.lastAuthByIdx.forEach((p, idx) => { if (!p.alive) return; const m = net.rosterByIdx.get(idx); if (m && m.team === myMeta.team) allyAlive++; else enemyAlive++; });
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
    playWeapon: (wIdx, vol = 0.8, pan = 0) => playSlot(`w_${wIdx}`, vol * 0.72, pan, false),
    playReload: (phase, wIdx) => playSlot(`rel${phase}_${wIdx}`, 0.52, 0, false),
    playDraw: wIdx => playSlot(`draw_${wIdx}`, 0.48, 0, false),
    playInspect: wIdx => playSlot(`inspect_${wIdx}`, 0.5, 0, false) || playSlot('inspect_2', 0.42, 0, false),
    playZoom: (on, wIdx) => playSlot(`${on ? 'zoom_in' : 'zoom_out'}_${wIdx}`, 0.55, 0, false),
    onTick, resetState, getBankSize: () => bank.size
  };
})();
