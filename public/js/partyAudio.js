(() => {
  'use strict';

  const App = window.PencilApp;
  const SFX = App.SoundFX;
  if (!SFX) return;

  const { tone, noiseBurst, noiseSweep, subThump, chord } = SFX;
  const playCs = (slot, vol = 0.65) => Boolean(App.fpsAudio && App.fpsAudio.playSlot && App.fpsAudio.playSlot(slot, vol, 0, false));

  Object.assign(SFX, {
    hit() {
      subThump(125, 36, 0.10, 0.14);
      noiseBurst(0.055, 1350, 0.10);
    },
    boom() {
      if (playCs('nade_he_exp', 0.52)) return;
      subThump(115, 28, 0.30, 0.16);
      noiseBurst(0.22, 480, 0.13);
    },
    dash() { noiseSweep(0.11, 520, 1900, 0.075, 1.3); },
    dodge() { noiseSweep(0.10, 900, 2600, 0.07); tone(660, 1020, 0.09, 'triangle', 0.055); },
    special() { noiseSweep(0.16, 380, 2200, 0.08, 2.0); tone(380, 860, 0.15, 'triangle', 0.075); },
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
    eraser() { noiseBurst(0.10, 950, 0.095); tone(460, 180, 0.14, 'triangle', 0.08); },
    magnet() { chord([320, 480, 740], 0.12, 'sine', 0.065, 40); },
    ink() { noiseSweep(0.13, 620, 280, 0.085); tone(190, 420, 0.13, 'triangle', 0.07); },
    blades() { noiseSweep(0.12, 1100, 3800, 0.085, 1.6); },
    chrono() { chord([980, 740, 520, 880], 0.10, 'sine', 0.07, 45); },
    bard() { chord([523, 659, 784, 988], 0.13, 'triangle', 0.07, 55); },
    reflect() {
      chord([920, 1380], 0.15, 'triangle', 0.08, 0);
      noiseBurst(0.045, 3400, 0.085);
    },
    spring() {
      tone(210, 820, 0.20, 'sine', 0.10);
      setTimeout(() => tone(520, 960, 0.12, 'triangle', 0.06), 60);
    },
    bumper() { subThump(190, 85, 0.10, 0.13); tone(580, 320, 0.09, 'triangle', 0.065); },
    coin() { chord([988, 1318, 1568], 0.09, 'sine', 0.06, 48); },
    sparkTier(tier) {
      const f = tier >= 3 ? 1046 : (tier === 2 ? 880 : 740);
      chord([f, f * 1.33, f * 1.6], 0.09, 'triangle', 0.065, 40);
    },
    nitroWhoosh() { noiseSweep(0.24, 340, 2100, 0.095, 1.0); tone(180, 560, 0.18, 'sawtooth', 0.06); },
    thunder() {
      noiseBurst(0.10, 3600, 0.13);
      setTimeout(() => { noiseSweep(0.45, 420, 90, 0.12, 0.7); subThump(90, 28, 0.38, 0.15); }, 40);
    },
    gust() { noiseSweep(0.42, 340, 1280, 0.085, 1.4); },
    ufo() { chord([440, 880, 620], 0.12, 'sine', 0.06, 65); },
    shove() {
      subThump(145, 42, 0.11, 0.15);
      noiseBurst(0.045, 520, 0.095);
    },
    whiff() { noiseSweep(0.11, 950, 3600, 0.085, 1.3); },
    wheelTick() { noiseBurst(0.018, 2300, 0.065); tone(880, 520, 0.03, 'triangle', 0.05); },
    diceRoll() {
      chord([480, 620, 410], 0.055, 'square', 0.05, 65);
      noiseBurst(0.04, 1800, 0.055);
    },
    diceSlam() {
      subThump(92, 26, 0.25, 0.17);
      noiseBurst(0.11, 680, 0.12);
    },
    diceCrush() {
      subThump(125, 32, 0.22, 0.16);
      tone(320, 75, 0.20, 'sawtooth', 0.10);
      noiseBurst(0.12, 1100, 0.10);
    },
    chamberClick() {
      if (playCs('inspect_2', 0.62)) return;
      tone(980, 1280, 0.035, 'square', 0.065);
      setTimeout(() => tone(740, 540, 0.03, 'triangle', 0.045), 40);
    },
    shotLive() {
      if (playCs('w_4', 0.78)) { subThump(90, 28, 0.28, 0.15); return; }
      SFX.boom();
    },
    chestOpen() { chord([523, 659, 784, 1046], 0.13, 'triangle', 0.075, 65); },
    ladder() { chord([440, 554, 659, 880], 0.10, 'sine', 0.075, 58); },
    snake() { tone(840, 140, 0.26, 'sine', 0.085); noiseBurst(0.16, 3600, 0.04); },
    slotSpin() { noiseBurst(0.025, 1900, 0.045); tone(460, 640, 0.05, 'square', 0.04); },
    slotJackpot() { chord([523, 659, 784, 1046, 1318], 0.16, 'triangle', 0.085, 70); },
    goal() {
      chord([2450, 2760], 0.11, 'sine', 0.065, 0);
      setTimeout(() => chord([2450, 2760], 0.18, 'sine', 0.07, 0), 150);
      noiseSweep(0.75, 650, 1300, 0.12, 0.7);
      chord([523, 659, 784, 1046], 0.24, 'triangle', 0.085, 95);
    },
    betLock() { subThump(165, 60, 0.08, 0.11); tone(620, 880, 0.07, 'sine', 0.06); },
    derbyWhistle() {
      chord([2350, 2680], 0.13, 'sine', 0.065, 0);
      setTimeout(() => chord([2450, 2820], 0.18, 'sine', 0.07, 0), 140);
    },
    bananaSlip() { tone(980, 190, 0.20, 'triangle', 0.09); setTimeout(() => subThump(150, 55, 0.08, 0.09), 150); },
    doorBreak() { noiseBurst(0.12, 1750, 0.13); subThump(180, 62, 0.10, 0.12); },
    mine() { subThump(260, 90, 0.10, 0.11); tone(480, 680, 0.08, 'square', 0.05); },
    pickup() {
      if (playCs('rel1_4', 0.45)) return;
      chord([660, 980], 0.08, 'sine', 0.065, 45);
    },
    levelup() { chord([523, 659, 784, 1046], 0.12, 'triangle', 0.08, 65); },
    ko() {
      chord([110, 165, 220, 330], 0.60, 'triangle', 0.11, 0);
      subThump(92, 26, 0.42, 0.16);
      noiseBurst(0.14, 900, 0.11);
    },
    finish() { chord([523, 659, 784, 1046], 0.26, 'triangle', 0.09, 110); },
    kothDash() { noiseSweep(0.14, 420, 1900, 0.095, 1.2); subThump(160, 60, 0.09, 0.11); },
    kothWave() { subThump(140, 34, 0.26, 0.16); noiseSweep(0.24, 1800, 320, 0.10, 1.0); },
    kothHit() { subThump(110, 34, 0.15, 0.16); noiseBurst(0.08, 1100, 0.12); },
    kothFire(ev) {
      const w = ev && ev.weaponId;
      if (w === 'blaster' && App.fpsAudio && App.fpsAudio.playWeapon && App.fpsAudio.playWeapon(3, 0.55, 0)) return;
      if (w === 'bomb_gl') { subThump(175, 58, 0.14, 0.15); noiseBurst(0.08, 460, 0.10); return; }
      if (w === 'harpoon') { SFX.hook(); return; }
      SFX.whiff();
    }
  });
})();
