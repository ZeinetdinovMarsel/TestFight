(() => {
  'use strict';

  const App = window.PencilApp;
  const { $ } = App;

  let ctx = null, masterOut = null, noiseBuf = null, activeVoices = 0;
  let muted = localStorage.getItem('pencil_muted') === '1';
  let masterVol = (() => {
    const v = Number(localStorage.getItem('pencil_vol'));
    return Number.isFinite(v) && v >= 0.05 && v <= 1 ? v : 0.48;
  })();

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        const gain = ctx.createGain();
        gain.gain.value = masterVol;
        if (ctx.createDynamicsCompressor) {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 8;
          comp.attack.value = 0.002; comp.release.value = 0.14;
          gain.connect(comp); comp.connect(ctx.destination);
        } else {
          gain.connect(ctx.destination);
        }
        masterOut = gain;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function outNode(c) { return masterOut || c.destination; }

  function playBuffer(buf, vol = 0.3, pan = 0, maxDur = 0) {
    const c = ensureCtx();
    if (!c || !buf || activeVoices >= 8) return false;
    const now = c.currentTime;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf;
    const dur = maxDur > 0 ? Math.min(buf.duration || maxDur, maxDur) : (buf.duration || 0.6);
    const v = Math.max(0.01, Math.min(0.85, Number(vol) || 0.25));
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(v, now + 0.008);
    if (dur > 0.06) {
      const fadeAt = Math.max(now + 0.02, now + dur - 0.045);
      g.gain.setValueAtTime(v, fadeAt);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    }
    if (c.createStereoPanner && Math.abs(pan) > 0.03) {
      const p = c.createStereoPanner();
      p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      src.connect(g); g.connect(p); p.connect(outNode(c));
    } else {
      src.connect(g); g.connect(outNode(c));
    }
    activeVoices++;
    src.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
    src.start(now);
    if (maxDur > 0 && (buf.duration || 0) > maxDur + 0.02) src.stop(now + maxDur);
    return true;
  }

  function tone(freq, freqEnd, dur, type = 'sine', vol = 0.08) {
    if (activeVoices >= 18) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime, osc = c.createOscillator(), g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(outNode(c));
    activeVoices++;
    osc.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
    osc.start(now); osc.stop(now + dur);
  }

  function ensureNoise(c) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * 0.8);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function noiseBurst(dur, cutoff, vol, pan = 0, q = 0.9) {
    if (activeVoices >= 18) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
    src.buffer = ensureNoise(c);
    flt.type = 'bandpass'; flt.frequency.setValueAtTime(cutoff, now); flt.Q.setValueAtTime(q, now);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt);
    if (c.createStereoPanner && Math.abs(pan) > 0.03) {
      const p = c.createStereoPanner(); p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      flt.connect(g); g.connect(p); p.connect(outNode(c));
    } else { flt.connect(g); g.connect(outNode(c)); }
    activeVoices++;
    src.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
    src.start(now); src.stop(now + dur);
  }

  function noiseSweep(dur, f0, f1, vol, q = 1.1) {
    if (activeVoices >= 18) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
    src.buffer = ensureNoise(c);
    flt.type = 'bandpass'; flt.frequency.setValueAtTime(f0, now); flt.frequency.exponentialRampToValueAtTime(Math.max(60, f1), now + dur);
    flt.Q.setValueAtTime(q, now);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(outNode(c));
    activeVoices++;
    src.onended = () => { activeVoices = Math.max(0, activeVoices - 1); };
    src.start(now); src.stop(now + dur);
  }

  function subThump(f0, f1, dur, vol = 0.14) {
    tone(f0, f1, dur, 'sine', vol);
    tone(f0 * 0.85, f1 * 0.8, dur * 0.7, 'triangle', vol * 0.5);
  }

  function chord(freqs, dur, type = 'triangle', vol = 0.075, stepMs = 0) {
    freqs.forEach((f, idx) => {
      if (stepMs > 0 && idx > 0) setTimeout(() => { if (!muted) tone(f, f * 1.01, dur, type, vol); }, idx * stepMs);
      else tone(f, f * 1.01, dur, type, vol);
    });
  }

  const SHOOT_TONES = {
    rifle: [480, 220, 0.06, 'triangle', 0.05], shotgun: [190, 65, 0.12, 'sawtooth', 0.08],
    sniper: [880, 260, 0.14, 'square', 0.06], boomerang: [320, 560, 0.11, 'sine', 0.06],
    bomber: [240, 95, 0.13, 'triangle', 0.075], tesla: [740, 420, 0.08, 'sawtooth', 0.05],
    vampire: [300, 140, 0.10, 'triangle', 0.065], freezer: [620, 820, 0.07, 'sine', 0.05],
    builder: [210, 110, 0.08, 'square', 0.055], cactus: [560, 310, 0.06, 'triangle', 0.05],
    log: [180, 90, 0.09, 'triangle', 0.065], gravity: [260, 140, 0.11, 'sine', 0.06],
    orb: [640, 920, 0.08, 'sine', 0.055], hive: [520, 440, 0.07, 'sawtooth', 0.05],
    flame: [340, 180, 0.07, 'sawtooth', 0.05], mirror: [700, 380, 0.06, 'triangle', 0.05],
    boulder: [220, 110, 0.11, 'square', 0.06], wind: [780, 360, 0.08, 'triangle', 0.05],
    magnet: [410, 620, 0.09, 'sine', 0.055], ink: [280, 160, 0.09, 'triangle', 0.06],
    blades: [820, 460, 0.06, 'sawtooth', 0.045], chrono: [960, 520, 0.08, 'sine', 0.05],
    brawler: [155, 65, 0.11, 'square', 0.08], bard: [523, 659, 0.11, 'triangle', 0.055]
  };

  function updateSoundButton() {
    const btn = $('btnSound');
    if (btn) btn.textContent = muted ? 'Звук: ВЫКЛ' : 'Звук: ВКЛ';
    const sl = $('soundVolSlider');
    if (sl) sl.value = String(Math.round(masterVol * 100));
  }

  App.SoundFX = {
    isMuted: () => muted, getCtx: ensureCtx, getOutNode: outNode, playBuffer,
    getVolume: () => masterVol,
    setVolume(v) {
      const nv = Number(v);
      masterVol = Number.isFinite(nv) ? Math.max(0, Math.min(1, nv)) : 0.48;
      if (masterVol <= 0.001) { muted = true; if (App.stopRaceAudio) App.stopRaceAudio(); }
      else if (muted) muted = false;
      localStorage.setItem('pencil_vol', String(masterVol));
      localStorage.setItem('pencil_muted', muted ? '1' : '0');
      if (masterOut && ctx) masterOut.gain.setTargetAtTime(masterVol, ctx.currentTime, 0.02);
      updateSoundButton();
      return masterVol;
    },
    tone, noiseBurst, noiseSweep, subThump, chord,
    toggleMute() {
      muted = !muted;
      localStorage.setItem('pencil_muted', muted ? '1' : '0');
      updateSoundButton();
      if (muted && App.stopRaceAudio) App.stopRaceAudio();
      if (!muted) { App.fpsAudio && App.fpsAudio.init && App.fpsAudio.init(); App.modeAudio && App.modeAudio.init && App.modeAudio.init(); chord([523, 659, 784], 0.09, 'triangle', 0.065, 45); }
    },
    unlock: () => { App.fpsAudio && App.fpsAudio.init && App.fpsAudio.init(); App.modeAudio && App.modeAudio.init && App.modeAudio.init(); return ensureCtx(); },
    shoot(weaponId) {
      if (App.fpsAudio && App.fpsAudio.playWeapon) {
        const map = { rifle: 5, mirror: 6, clone: 6, shotgun: 4, boulder: 4, sniper: 7, brawler: 1, builder: 1 };
        const wIdx = weaponId ? map[weaponId] : 2;
        if (wIdx !== undefined && App.fpsAudio.playWeapon(wIdx, 0.58, 0)) return;
      }
      const args = SHOOT_TONES[weaponId];
      if (args) tone(...args);
    },
    fpsShoot(wIdx, vol = 0.8, pan = 0) {
      if (App.fpsAudio && App.fpsAudio.playWeapon && App.fpsAudio.playWeapon(wIdx, vol, pan)) return;
      const g = 0.068 * vol;
      if (wIdx === 0) { noiseBurst(0.05, 1900, g * 0.55, pan); tone(620, 260, 0.06, 'triangle', g * 0.55); return; }
      const cutoff = wIdx === 7 ? 1100 : (wIdx === 4 ? 1400 : (wIdx >= 5 ? 2100 : 2600));
      const dur = wIdx === 7 ? 0.22 : (wIdx === 4 ? 0.16 : 0.09);
      noiseBurst(dur, cutoff, g * (wIdx === 7 || wIdx === 4 ? 1.35 : 0.95), pan);
      tone(wIdx === 7 ? 185 : (wIdx === 2 ? 220 : 320), wIdx === 7 ? 46 : 95, dur, 'sawtooth', g * 0.95);
    },
    fpsReload(phase, wIdx) {
      if (App.fpsAudio && App.fpsAudio.playReload && App.fpsAudio.playReload(phase, wIdx)) return;
      if (phase === 1) { tone(520, 320, 0.05, 'square', 0.04); noiseBurst(0.04, 2400, 0.035); }
      else { tone(420, 760, 0.06, 'square', 0.045); noiseBurst(0.045, 3100, 0.04); }
    },
    fpsDry() { tone(980, 620, 0.025, 'square', 0.045); },
    fpsStep(crouch) { noiseBurst(0.038, crouch ? 520 : 880, crouch ? 0.015 : 0.028); },
    fpsHit(hs) { tone(hs ? 1180 : 720, hs ? 1560 : 880, 0.06, 'triangle', hs ? 0.095 : 0.065); },
    fpsPlant() { if (!App.fpsAudio || !App.fpsAudio.playSlot || !App.fpsAudio.playSlot('bomb_planted', 0.65, 0, true)) chord([780, 1046], 0.09, 'square', 0.065, 80); },
    fpsDefuse() { chord([523, 784, 1046], 0.11, 'triangle', 0.07, 80); },
    fpsNadeThrow() { if (!App.fpsAudio || !App.fpsAudio.playSlot || !App.fpsAudio.playSlot('nade_throw', 0.58, 0, false)) noiseSweep(0.11, 500, 1600, 0.06); },
    fpsExplosion() { if (!App.fpsAudio || !App.fpsAudio.playSlot || !App.fpsAudio.playSlot('nade_he_exp', 0.78, 0, false)) { subThump(130, 32, 0.34, 0.16); noiseBurst(0.24, 540, 0.14); } },
    fpsSmoke() { if (!App.fpsAudio || !App.fpsAudio.playSlot || !App.fpsAudio.playSlot('nade_smoke_exp', 0.62, 0, false)) noiseSweep(0.32, 1600, 380, 0.09); },
    fpsFlash() { if (!App.fpsAudio || !App.fpsAudio.playSlot || !App.fpsAudio.playSlot('nade_flash_exp', 0.68, 0, false)) { noiseBurst(0.16, 2600, 0.11); tone(2400, 1800, 0.32, 'sine', 0.075); } },
    fpsKill(hs) { chord(hs ? [880, 1320, 1760] : [620, 880], 0.09, 'triangle', 0.08, 50); }
  };
  App.updateSoundButton = updateSoundButton;
})();
