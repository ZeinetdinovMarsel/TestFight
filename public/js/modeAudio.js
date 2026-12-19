(() => {
  'use strict';

  const App = window.PencilApp;
  const { SoundFX, state } = App;

  const ALIAS_KEYS = {
    nitro: 'nitro', speed: 'nitro',
    spring: 'spring', bumper: 'bumper', bounce: 'bumper',
    pickup: 'pickup', coin: 'pickup',
    spark: 'spark_tier', drift: 'spark_tier',
    door_break: 'door_break', shove: 'shove', ko: 'ko', finish: 'finish',
    shot_live: 'shot_live', shot_blank: 'shot_blank', item_use: 'item_use',
    hit: 'hit', hit_block: 'hit_block', reflect: 'reflect', special: 'special',
    goal: 'goal', whiff: 'whiff', shoot: 'shoot',
    dice_roll: 'dice_roll', dice_slam: 'dice_slam', dice_crush: 'dice_crush',
    thunder: 'thunder', lightning: 'thunder', gust: 'gust', ufo: 'ufo',
    koth_dash: 'koth_dash', koth_wave: 'koth_wave', koth_hit: 'koth_hit', koth_fire: 'koth_fire',
    wheel_tick: 'wheel_tick', chest_open: 'chest_open', slot_spin: 'wheel_tick', slot_jackpot: 'chest_open',
    ladder: 'ladder', snake: 'snake',
    bet_lock: 'bet_lock', derby_whistle: 'derby_whistle', banana_slip: 'banana_slip',
    boom: 'boom', dash: 'dash', dodge: 'dash', eraser_pop: 'eraser_pop', levelup: 'levelup',
    card_flip: 'card_flip', card_shuffle: 'card_shuffle', revolver_spin: 'revolver_spin',
    liar_call: 'liar_call', devil_laugh: 'devil_laugh', phone_ring: 'phone_ring',
    chat_pop: 'chat_pop', sync_alarm: 'sync_alarm'
  };

  const bank = new Map(), decoded = new Map(), inflight = new Set(), lastPlayedAt = new Map();
  let loaded = false, loading = false, lastModeWarm = '', lastAnyAt = 0, fallbackEls = 0;

  const SLOW_KEYS = new Set(['hit', 'shove', 'bumper', 'pickup', 'wheel_tick', 'hit_block', 'koth_hit', 'whiff']);

  const normKey = fn => String(fn || '').replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase().replace(/[_-]?\d+$/, '');

  function registerFiles(files) {
    bank.clear(); decoded.clear();
    for (const raw of (files || [])) {
      const clean = String(raw || '').trim().replace(/\\/g, '/');
      if (!/\.(mp3|wav|ogg)$/i.test(clean)) continue;
      const parts = clean.split('/');
      if (parts.length < 2) continue;
      const modeDir = parts[0].toLowerCase();
      const base = normKey(parts[parts.length - 1]);
      const fullKey = `${modeDir}/${base}`;
      if (!bank.has(fullKey)) bank.set(fullKey, []);
      bank.get(fullKey).push('/audio/modes/' + clean.split('/').map(encodeURIComponent).join('/'));
    }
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

  function warmMode(modeId) {
    if (!modeId || modeId === lastModeWarm) return;
    lastModeWarm = modeId;
    const prefix = `${String(modeId).toLowerCase()}/`;
    bank.forEach((urls, key) => {
      if (key.startsWith(prefix) && urls[0]) loadBuffer(urls[0]);
    });
  }

  function init() {
    if (loaded || loading || typeof fetch !== 'function') return;
    loading = true;
    fetch('/audio/modes/manifest.json')
      .then(r => (r && r.ok ? r.json() : null))
      .then(data => { if (data && Array.isArray(data.files)) registerFiles(data.files); loaded = true; warmMode(state && state.gameMode); })
      .catch(() => { loaded = true; })
      .finally(() => { loading = false; });
  }

  function play(modeId, rawKey, vol = 0.55) {
    init();
    if (SoundFX && SoundFX.isMuted && SoundFX.isMuted()) return false;
    const m = String(modeId || (state && state.gameMode) || '').toLowerCase();
    const mapped = ALIAS_KEYS[rawKey] || normKey(rawKey);
    const urls = bank.get(`${m}/${mapped}`) || bank.get(`common/${mapped}`) || (mapped === 'bumper' ? bank.get(`${m}/shove`) : null);
    if (!urls || !urls.length) return false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cd = SLOW_KEYS.has(mapped) ? 185 : 110;
    const prevT = lastPlayedAt.get(mapped) || 0;
    if (now - prevT < cd) return true;
    if (now - lastAnyAt < 42) return true;
    lastPlayedAt.set(mapped, now);
    lastAnyAt = now;

    const url = urls[Math.floor(Math.random() * urls.length)];
    const buf = decoded.get(url);
    const scaled = Math.max(0.04, Math.min(0.32, (Number(vol) || 0.55) * 0.36));
    const maxDur = (mapped === 'liar_call' || mapped === 'devil_laugh' || mapped === 'revolver_spin' || mapped === 'phone_ring') ? 1.15 : 0.62;
    if (buf && SoundFX && SoundFX.playBuffer && SoundFX.playBuffer(buf, scaled, 0, maxDur)) return true;
    loadBuffer(url);
    if (typeof Audio !== 'undefined' && SoundFX && SoundFX.getVolume && fallbackEls < 6) {
      try {
        const el = new Audio(url);
        fallbackEls++;
        const done = () => { if (!el._freed) { el._freed = true; fallbackEls = Math.max(0, fallbackEls - 1); } };
        el.onended = done; el.onerror = done;
        setTimeout(done, 1500);
        el.volume = Math.max(0.02, Math.min(0.24, scaled * SoundFX.getVolume()));
        const pr = el.play();
        if (pr && pr.catch) pr.catch(done);
        return true;
      } catch { fallbackEls = Math.max(0, fallbackEls - 1); }
    }
    return false;
  }

  App.modeAudio = { init, warmMode, registerFiles, play, getBankSize: () => bank.size };
})();
