(() => {
  'use strict';

  const App = window.PencilApp;
  const { $ } = App;

  let ctx = null;
  let muted = localStorage.getItem('pencil_muted') === '1';

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, freqEnd, dur, type = 'sine', vol = 0.08) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  const SHOOT_TONES = {
    rifle: [480, 220, 0.06, 'triangle', 0.045],
    shotgun: [190, 65, 0.12, 'sawtooth', 0.075],
    sniper: [880, 260, 0.14, 'square', 0.055],
    boomerang: [320, 560, 0.11, 'sine', 0.05],
    bomber: [240, 95, 0.13, 'triangle', 0.07],
    tesla: [740, 420, 0.08, 'sawtooth', 0.045],
    vampire: [300, 140, 0.10, 'triangle', 0.06],
    freezer: [620, 820, 0.07, 'sine', 0.045],
    builder: [210, 110, 0.08, 'square', 0.05],
    cactus: [560, 310, 0.06, 'triangle', 0.045],
    log: [180, 90, 0.09, 'triangle', 0.06],
    gravity: [260, 140, 0.11, 'sine', 0.055],
    orb: [640, 920, 0.08, 'sine', 0.05],
    hive: [520, 440, 0.07, 'sawtooth', 0.045],
    flame: [340, 180, 0.07, 'sawtooth', 0.045],
    mirror: [700, 380, 0.06, 'triangle', 0.045],
    boulder: [220, 110, 0.11, 'square', 0.055],
    wind: [780, 360, 0.08, 'triangle', 0.045],
    magnet: [410, 620, 0.09, 'sine', 0.05],
    ink: [280, 160, 0.09, 'triangle', 0.055],
    blades: [820, 460, 0.06, 'sawtooth', 0.04],
    chrono: [960, 520, 0.08, 'sine', 0.045],
    brawler: [155, 65, 0.11, 'square', 0.075],
    bard: [523, 659, 0.11, 'triangle', 0.05]
  };

  let noiseBuf = null;
  function ensureNoise(c) {
    if (noiseBuf) return noiseBuf;
    const len = Math.floor(c.sampleRate * 0.25);
    noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function noiseBurst(dur, cutoff, vol, pan = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
    src.buffer = ensureNoise(c);
    flt.type = 'bandpass'; flt.frequency.setValueAtTime(cutoff, now); flt.Q.setValueAtTime(0.9, now);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt);
    if (c.createStereoPanner && Math.abs(pan) > 0.03) {
      const p = c.createStereoPanner(); p.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      flt.connect(g); g.connect(p); p.connect(c.destination);
    } else { flt.connect(g); g.connect(c.destination); }
    src.start(now); src.stop(now + dur);
  }

  function updateSoundButton() {
    const btn = $('btnSound');
    if (btn) btn.textContent = muted ? 'Звук: ВЫКЛ' : 'Звук: ВКЛ';
  }

  App.SoundFX = {
    isMuted: () => muted,
    getCtx: ensureCtx,
    tone,
    toggleMute() {
      muted = !muted;
      localStorage.setItem('pencil_muted', muted ? '1' : '0');
      updateSoundButton();
      if (muted && App.stopRaceAudio) App.stopRaceAudio();
      if (!muted) tone(520, 740, 0.08, 'triangle', 0.06);
    },
    unlock: () => { if (App.fpsAudio && App.fpsAudio.init) App.fpsAudio.init(); return ensureCtx(); },
    shoot(weaponId) {
      if (App.fpsAudio && App.fpsAudio.playWeapon) {
        const map = { rifle: 5, mirror: 6, clone: 6, shotgun: 4, boulder: 4, sniper: 7, brawler: 1, builder: 1 };
        const wIdx = weaponId ? map[weaponId] : 2;
        if (wIdx !== undefined && App.fpsAudio.playWeapon(wIdx, 0.58, 0)) return;
      }
      const args = SHOOT_TONES[weaponId];
      if (args) tone(...args);
    },
    hit() { tone(280, 120, 0.07, 'square', 0.04); },
    boom() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('nade_he_exp', 0.48, 0, false)) return;
      tone(130, 38, 0.24, 'sawtooth', 0.10);
    },
    dash() { tone(360, 680, 0.09, 'sine', 0.045); },
    dodge() { tone(620, 960, 0.10, 'triangle', 0.055); },
    special() { tone(420, 840, 0.14, 'triangle', 0.06); },
    hook() { tone(560, 290, 0.12, 'sawtooth', 0.055); },
    blink() { tone(740, 1180, 0.11, 'sine', 0.06); },
    tesla() { tone(900, 360, 0.15, 'sawtooth', 0.065); },
    bite() { tone(240, 540, 0.12, 'sawtooth', 0.065); },
    ice() { tone(840, 480, 0.16, 'sine', 0.065); },
    turret() { tone(320, 640, 0.12, 'square', 0.055); },
    log() { tone(150, 75, 0.22, 'sawtooth', 0.08); },
    blackhole() { tone(140, 60, 0.30, 'sine', 0.085); },
    hive() { tone(440, 680, 0.14, 'sawtooth', 0.055); },
    flame() { tone(280, 520, 0.14, 'sawtooth', 0.06); },
    clone() { tone(580, 860, 0.14, 'triangle', 0.06); },
    eraser() { tone(420, 190, 0.14, 'triangle', 0.07); },
    magnet() { tone(300, 740, 0.18, 'sine', 0.07); },
    ink() { tone(190, 420, 0.15, 'triangle', 0.065); },
    blades() { tone(620, 920, 0.14, 'sawtooth', 0.055); },
    chrono() { tone(980, 440, 0.22, 'sine', 0.075); },
    bard() {
      tone(523, 659, 0.12, 'triangle', 0.06);
      setTimeout(() => tone(659, 784, 0.14, 'sine', 0.06), 60);
    },
    reflect() {
      tone(440, 880, 0.12, 'triangle', 0.075);
      setTimeout(() => tone(880, 1240, 0.10, 'sine', 0.05), 55);
    },
    spring() { tone(260, 720, 0.18, 'sine', 0.07); },
    bumper() {
      tone(210, 620, 0.11, 'sine', 0.075);
      setTimeout(() => tone(620, 320, 0.09, 'triangle', 0.045), 55);
    },
    coin() {
      tone(988, 1318, 0.07, 'sine', 0.055);
      setTimeout(() => tone(1318, 1318, 0.13, 'triangle', 0.05), 55);
    },
    sparkTier(tier) {
      const f = tier >= 3 ? 1046 : (tier === 2 ? 880 : 740);
      tone(f, f * 1.45, 0.085, 'triangle', 0.06);
      setTimeout(() => tone(f * 1.45, f * 1.65, 0.09, 'sine', 0.045), 45);
    },
    nitroWhoosh() {
      tone(175, 540, 0.18, 'sawtooth', 0.055);
      setTimeout(() => tone(340, 780, 0.14, 'triangle', 0.045), 40);
    },
    thunder() {
      tone(980, 120, 0.22, 'sawtooth', 0.07);
      setTimeout(() => tone(110, 42, 0.34, 'triangle', 0.08), 45);
    },
    gust() { tone(260, 490, 0.22, 'sine', 0.035); },
    ufo() {
      tone(420, 880, 0.15, 'sine', 0.055);
      setTimeout(() => tone(880, 520, 0.15, 'triangle', 0.045), 75);
    },
    shove() { tone(240, 95, 0.12, 'triangle', 0.075); },
    whiff() { tone(420, 180, 0.08, 'triangle', 0.045); },
    wheelTick() { tone(760, 540, 0.045, 'triangle', 0.04); },
    diceRoll() {
      tone(340, 560, 0.08, 'square', 0.045);
      setTimeout(() => tone(480, 720, 0.09, 'triangle', 0.05), 55);
    },
    chamberClick() { tone(920, 1180, 0.055, 'sine', 0.06); },
    chestOpen() {
      tone(523, 784, 0.09, 'triangle', 0.06);
      setTimeout(() => tone(784, 1046, 0.14, 'sine', 0.055), 65);
    },
    ladder() {
      tone(392, 587, 0.09, 'triangle', 0.065);
      setTimeout(() => tone(587, 880, 0.14, 'sine', 0.06), 70);
    },
    snake() { tone(540, 140, 0.24, 'sawtooth', 0.065); },
    slotSpin() { tone(420, 620, 0.055, 'square', 0.038); },
    slotJackpot() {
      tone(523, 659, 0.10, 'triangle', 0.07);
      setTimeout(() => tone(659, 784, 0.10, 'triangle', 0.07), 85);
      setTimeout(() => tone(784, 1046, 0.22, 'sine', 0.08), 170);
    },
    betLock() { tone(460, 680, 0.09, 'sine', 0.055); },
    derbyWhistle() {
      tone(1120, 1280, 0.11, 'sine', 0.06);
      setTimeout(() => tone(1280, 960, 0.14, 'sine', 0.055), 90);
    },
    bananaSlip() { tone(720, 210, 0.16, 'triangle', 0.065); },
    doorBreak() {
      tone(340, 120, 0.11, 'square', 0.065);
      setTimeout(() => tone(520, 240, 0.09, 'triangle', 0.05), 35);
    },
    mine() { tone(310, 480, 0.10, 'square', 0.05); },
    pickup() { tone(660, 980, 0.09, 'sine', 0.055); },
    levelup() {
      tone(520, 660, 0.08, 'triangle', 0.07);
      setTimeout(() => tone(780, 1040, 0.12, 'triangle', 0.07), 70);
    },
    ko() { tone(260, 70, 0.28, 'sawtooth', 0.085); },
    finish() {
      tone(440, 554, 0.14, 'triangle', 0.08);
      setTimeout(() => tone(554, 659, 0.22, 'triangle', 0.08), 130);
    },
    fpsShoot(wIdx, vol = 0.8, pan = 0) {
      if (App.fpsAudio && App.fpsAudio.playWeapon && App.fpsAudio.playWeapon(wIdx, vol, pan)) return;
      const g = 0.068 * vol;
      if (wIdx === 0) { noiseBurst(0.05, 1900, g * 0.55, pan); tone(620, 260, 0.06, 'triangle', g * 0.55); return; }
      const cutoff = wIdx === 7 ? 1100 : (wIdx === 4 ? 1400 : (wIdx >= 5 ? 2100 : 2600));
      const dur = wIdx === 7 ? 0.22 : (wIdx === 4 ? 0.16 : 0.09);
      noiseBurst(dur, cutoff, g * (wIdx === 7 || wIdx === 4 ? 1.35 : 0.95), pan);
      if (wIdx === 1 || wIdx === 2) tone(wIdx === 2 ? 220 : 290, 72, wIdx === 2 ? 0.13 : 0.08, 'square', g * (wIdx === 2 ? 1.05 : 0.78));
      else if (wIdx === 3) tone(440, 140, 0.055, 'sawtooth', g * 0.68);
      else if (wIdx === 4) { tone(165, 45, 0.16, 'sawtooth', g * 1.15); setTimeout(() => tone(520, 680, 0.045, 'triangle', g * 0.32), 210); }
      else if (wIdx === 6) tone(310, 125, 0.07, 'triangle', g * 0.72);
      else if (wIdx === 7) { tone(185, 46, 0.22, 'sawtooth', g * 1.25); setTimeout(() => tone(740, 520, 0.055, 'square', g * 0.35), 240); }
      else tone(340, 105, 0.09, 'sawtooth', g * 0.92);
    },
    fpsReload(phase, wIdx) {
      if (App.fpsAudio && App.fpsAudio.playReload && App.fpsAudio.playReload(phase, wIdx)) return;
      if (phase === 1) { tone(520, 320, 0.05, 'square', 0.04); noiseBurst(0.04, 2400, 0.035); }
      else { tone(420, 760, 0.06, 'square', 0.045); noiseBurst(0.045, 3100, 0.04); }
    },
    fpsDry() { tone(980, 620, 0.025, 'square', 0.04); },
    fpsStep(crouch) { noiseBurst(0.038, crouch ? 520 : 880, crouch ? 0.015 : 0.028); },
    fpsHit(hs) {
      tone(hs ? 1180 : 720, hs ? 1560 : 880, 0.06, 'triangle', hs ? 0.09 : 0.06);
    },
    fpsPlant() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('bomb_planted', 0.65, 0, true)) return;
      tone(780, 980, 0.07, 'square', 0.065);
      setTimeout(() => tone(980, 1180, 0.11, 'sine', 0.07), 85);
    },
    fpsDefuse() {
      tone(523, 784, 0.1, 'triangle', 0.07);
      setTimeout(() => tone(784, 1046, 0.16, 'sine', 0.075), 90);
    },
    fpsNadeThrow() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('nade_throw', 0.58, 0, false)) return;
      tone(320, 620, 0.08, 'sine', 0.05);
    },
    fpsExplosion() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('nade_he_exp', 0.78, 0, false)) return;
      tone(140, 38, 0.36, 'sawtooth', 0.12);
      setTimeout(() => tone(95, 32, 0.28, 'triangle', 0.09), 40);
    },
    fpsSmoke() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('nade_smoke_exp', 0.62, 0, false)) return;
      tone(620, 220, 0.25, 'sine', 0.04);
    },
    fpsFlash() {
      if (App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot('nade_flash_exp', 0.68, 0, false)) return;
      tone(2400, 1800, 0.32, 'sine', 0.07);
    },
    fpsKill(hs) {
      tone(hs ? 880 : 620, hs ? 1320 : 880, 0.09, 'triangle', 0.08);
      if (hs) setTimeout(() => tone(1320, 1760, 0.11, 'sine', 0.08), 55);
    }
  };
  App.updateSoundButton = updateSoundButton;
})();
