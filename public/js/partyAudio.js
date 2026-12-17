(() => {
  'use strict';

  const App = window.PencilApp;
  const SFX = App.SoundFX;
  if (!SFX) return;

  const { tone, noiseBurst, noiseSweep, subThump, chord } = SFX;
  const playCs = (slot, vol = 0.42) => Boolean(App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot(slot, vol, 0, false));
  const playMode = (key, vol = 0.5) => Boolean(App.modeAudio && App.modeAudio.play && App.modeAudio.play(null, key, vol));

  Object.assign(SFX, {
    hit() {
      if (playMode('hit', 0.74)) return;
      subThump(125, 36, 0.10, 0.14);
      noiseBurst(0.055, 1350, 0.10);
    },
    boom() {
      if (playMode('boom', 0.72) || playCs('nade_he_exp', 0.52)) return;
      subThump(115, 28, 0.30, 0.16);
      noiseBurst(0.22, 480, 0.13);
    },
    dash() { if (!playMode('dash', 0.65)) noiseSweep(0.11, 520, 1900, 0.075, 1.3); },
    dodge() { if (!playMode('dash', 0.65)) { noiseSweep(0.10, 900, 2600, 0.07); tone(660, 1020, 0.09, 'triangle', 0.055); } },
    special() { if (!playMode('special', 0.72)) { noiseSweep(0.16, 380, 2200, 0.08, 2.0); tone(380, 860, 0.15, 'triangle', 0.075); } },
    hook() { tone(620, 280, 0.12, 'sawtooth', 0.065); noiseBurst(0.05, 2100, 0.06); },
    blink() { chord([740, 1180, 1480], 0.08, 'sine', 0.065, 35); },
    tesla() { noiseBurst(0.11, 3100, 0.09, 0, 2.4); tone(920, 340, 0.14, 'sawtooth', 0.07); },
    bite() { subThump(210, 70, 0.11, 0.12); noiseBurst(0.045, 1500, 0.08); },
    ice() { chord([1240, 1660, 2120], 0.10, 'sine', 0.06, 25); noiseBurst(0.06, 4200, 0.05); },
    turret() { chord([320, 640], 0.08, 'square', 0.055, 45); },
    log() { subThump(145, 48, 0.22, 0.15); noiseBurst(0.14, 420, 0.09); },
    blackhole() { subThump(95, 28, 0.34, 0.16); noiseSweep(0.30, 800, 160, 0.075, 1.8); },
    hive() { tone(440, 680, 0.14, 'sawtooth', 0.055); noiseBurst(0.08, 1200, 0.045); },
    flame() { noiseSweep(0.20, 420, 1500, 0.10, 0.8); tone(240, 440, 0.14, 'sawtooth', 0.055); },
    clone() { chord([580, 860], 0.09, 'triangle', 0.06, 45); },
    eraser() { if (!playMode('eraser_pop', 0.72)) { noiseBurst(0.10, 950, 0.095); tone(460, 180, 0.14, 'triangle', 0.08); } },
    magnet() { chord([320, 480, 740], 0.12, 'sine', 0.065, 40); },
    ink() { noiseSweep(0.13, 620, 280, 0.085); tone(190, 420, 0.13, 'triangle', 0.07); },
    blades() { noiseSweep(0.12, 1100, 3800, 0.085, 1.6); },
    chrono() { chord([980, 740, 520, 880], 0.10, 'sine', 0.07, 45); },
    bard() { chord([523, 659, 784, 988], 0.13, 'triangle', 0.07, 55); },
    reflect() {
      if (playMode('hit_block', 0.74) || playMode('reflect', 0.74)) return;
      chord([920, 1380], 0.15, 'triangle', 0.08, 0);
      noiseBurst(0.045, 3400, 0.085);
    },
    spring() {
      if (playMode('spring', 0.72)) return;
      tone(210, 820, 0.20, 'sine', 0.10);
      setTimeout(() => tone(520, 960, 0.12, 'triangle', 0.06), 60);
    },
    bumper() { if (!playMode('bumper', 0.7)) { subThump(190, 85, 0.10, 0.13); tone(580, 320, 0.09, 'triangle', 0.065); } },
    coin() { if (!playMode('pickup', 0.68)) chord([988, 1318, 1568], 0.09, 'sine', 0.06, 48); },
    sparkTier(tier) {
      if (playMode('spark_tier', 0.68)) return;
      const f = tier >= 3 ? 1046 : (tier === 2 ? 880 : 740);
      chord([f, f * 1.33, f * 1.6], 0.09, 'triangle', 0.065, 40);
    },
    nitroWhoosh() { if (!playMode('nitro', 0.74)) { noiseSweep(0.24, 340, 2100, 0.095, 1.0); tone(180, 560, 0.18, 'sawtooth', 0.06); } },
    thunder() {
      if (playMode('thunder', 0.78)) return;
      noiseBurst(0.10, 3600, 0.13);
      setTimeout(() => { noiseSweep(0.45, 420, 90, 0.12, 0.7); subThump(90, 28, 0.38, 0.15); }, 40);
    },
    gust() { if (!playMode('gust', 0.72)) noiseSweep(0.42, 340, 1280, 0.085, 1.4); },
    ufo() { if (!playMode('ufo', 0.72)) chord([440, 880, 620], 0.12, 'sine', 0.06, 65); },
    shove() {
      if (playMode('shove', 0.74)) return;
      subThump(145, 42, 0.11, 0.15);
      noiseBurst(0.045, 520, 0.095);
    },
    whiff() { if (!playMode('whiff', 0.72)) noiseSweep(0.11, 950, 3600, 0.085, 1.3); },
    wheelTick() { if (!playMode('wheel_tick', 0.42)) { noiseBurst(0.016, 1750, 0.04); tone(760, 480, 0.028, 'triangle', 0.032); } },
    diceRoll() {
      if (playMode('dice_roll', 0.52)) return;
      chord([440, 560, 390], 0.05, 'triangle', 0.04, 65);
      noiseBurst(0.035, 1400, 0.038);
    },
    diceSlam() {
      if (playMode('dice_slam', 0.58)) return;
      subThump(92, 26, 0.22, 0.11);
      noiseBurst(0.09, 540, 0.075);
    },
    diceCrush() {
      if (playMode('dice_crush', 0.58)) return;
      subThump(120, 32, 0.18, 0.10);
      tone(240, 75, 0.16, 'triangle', 0.07);
    },
    chamberClick() {
      if (playMode('shot_blank', 0.72) || playCs('inspect_2', 0.62)) return;
      tone(980, 1280, 0.035, 'square', 0.065);
    },
    shotLive() {
      if (playMode('shot_live', 0.8) || playCs('w_4', 0.78)) return;
      SFX.boom();
    },
    chestOpen() { if (!playMode('chest_open', 0.74)) chord([523, 659, 784, 1046], 0.13, 'triangle', 0.075, 65); },
    ladder() { if (!playMode('ladder', 0.72)) chord([440, 554, 659, 880], 0.10, 'sine', 0.075, 58); },
    snake() { if (!playMode('snake', 0.72)) { tone(840, 140, 0.26, 'sine', 0.085); noiseBurst(0.16, 3600, 0.04); } },
    slotSpin() { if (!playMode('wheel_tick', 0.6)) { noiseBurst(0.025, 1900, 0.045); tone(460, 640, 0.05, 'square', 0.04); } },
    slotJackpot() { if (!playMode('chest_open', 0.75)) chord([523, 659, 784, 1046, 1318], 0.16, 'triangle', 0.085, 70); },
    goal() {
      if (playMode('goal', 0.6)) return;
      chord([988, 1318], 0.11, 'triangle', 0.055, 0);
      setTimeout(() => chord([1318, 1568], 0.16, 'triangle', 0.06, 0), 140);
    },
    betLock() { if (!playMode('bet_lock', 0.48)) { subThump(165, 60, 0.08, 0.08); tone(540, 760, 0.06, 'sine', 0.045); } },
    derbyWhistle() {
      if (playMode('derby_whistle', 0.52)) return;
      chord([1046, 1318], 0.12, 'triangle', 0.05, 0);
    },
    bananaSlip() { if (!playMode('banana_slip', 0.48)) tone(620, 190, 0.16, 'triangle', 0.055); },
    doorBreak() { if (!playMode('door_break', 0.78)) { noiseBurst(0.12, 1750, 0.13); subThump(180, 62, 0.10, 0.12); } },
    mine() { subThump(260, 90, 0.10, 0.11); tone(480, 680, 0.08, 'square', 0.05); },
    pickup() {
      if (playMode('item_use', 0.7) || playCs('rel1_4', 0.45)) return;
      chord([660, 980], 0.08, 'sine', 0.065, 45);
    },
    levelup() { if (!playMode('levelup', 0.72)) chord([523, 659, 784, 1046], 0.12, 'triangle', 0.08, 65); },
    ko() {
      if (playMode('ko', 0.8)) return;
      chord([110, 165, 220, 330], 0.60, 'triangle', 0.11, 0);
      subThump(92, 26, 0.42, 0.16);
    },
    finish() { if (!playMode('finish', 0.78)) chord([523, 659, 784, 1046], 0.26, 'triangle', 0.09, 110); },
    kothDash() { if (!playMode('koth_dash', 0.72)) noiseSweep(0.14, 420, 1900, 0.095, 1.2); },
    kothWave() { if (!playMode('koth_wave', 0.78)) { subThump(140, 34, 0.26, 0.16); noiseSweep(0.24, 1800, 320, 0.10, 1.0); } },
    kothHit() { if (!playMode('koth_hit', 0.78)) { subThump(110, 34, 0.15, 0.16); noiseBurst(0.08, 1100, 0.12); } },
    kothFire(ev) {
      const w = ev && ev.weaponId;
      if (w === 'blaster' && App.fpsAudio && App.fpsAudio.playWeapon && App.fpsAudio.playWeapon(3, 0.55, 0)) return;
      if (playMode('koth_fire', 0.72)) return;
      if (w === 'bomb_gl') { subThump(175, 58, 0.14, 0.15); noiseBurst(0.08, 460, 0.10); return; }
      SFX.whiff();
    },
    modeClip(key, vol = 0.68) { return playMode(key, vol); }
  });
})();
