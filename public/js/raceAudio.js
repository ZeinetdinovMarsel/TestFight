(() => {
  'use strict';

  const App = window.PencilApp;

  const ENGINE_PROFILES = {
    pencil_f1:      { base: 62, mult: 0.34, wave: 'sawtooth', harm: 'triangle', ratio: 2.0, lp: 460 },
    eraser_drift:   { base: 54, mult: 0.28, wave: 'triangle', harm: 'sawtooth', ratio: 1.5, lp: 380 },
    pen_rocket:     { base: 68, mult: 0.38, wave: 'sawtooth', harm: 'sine',     ratio: 2.5, lp: 520 },
    magnet_kart:    { base: 58, mult: 0.30, wave: 'square',   harm: 'sine',     ratio: 2.0, lp: 360 },
    sharpener_4x4:  { base: 44, mult: 0.23, wave: 'sawtooth', harm: 'square',   ratio: 1.5, lp: 310 },
    tesla_scooter:  { base: 76, mult: 0.42, wave: 'sine',     harm: 'triangle', ratio: 3.0, lp: 640 },
    tesla_roadster: { base: 82, mult: 0.45, wave: 'sine',     harm: 'triangle', ratio: 3.2, lp: 720 },
    changan_uni:    { base: 58, mult: 0.32, wave: 'sawtooth', harm: 'sine',     ratio: 2.0, lp: 450 },
    skoda_octavia:  { base: 55, mult: 0.30, wave: 'sawtooth', harm: 'triangle', ratio: 2.0, lp: 420 },
    oka_mini:       { base: 72, mult: 0.36, wave: 'square',   harm: 'triangle', ratio: 2.0, lp: 500 },
    rally_hatch:    { base: 64, mult: 0.34, wave: 'sawtooth', harm: 'square',   ratio: 2.0, lp: 480 },
    muscle_v8:      { base: 42, mult: 0.25, wave: 'sawtooth', harm: 'sawtooth', ratio: 1.5, lp: 330 },
    drift_silvia:   { base: 66, mult: 0.35, wave: 'sawtooth', harm: 'triangle', ratio: 2.2, lp: 510 },
    cyber_pickup:   { base: 60, mult: 0.29, wave: 'triangle', harm: 'sine',     ratio: 2.4, lp: 410 },
    city_bus:       { base: 38, mult: 0.19, wave: 'sawtooth', harm: 'square',   ratio: 1.5, lp: 260 },
    kamaz_rally:    { base: 35, mult: 0.20, wave: 'sawtooth', harm: 'square',   ratio: 1.5, lp: 245 },
    mega_dump:      { base: 32, mult: 0.18, wave: 'square',   harm: 'sawtooth', ratio: 1.5, lp: 220 }
  };

  let graph = null;
  let lastDriftLevel = 0;
  let wasAirborne = false;
  let lastBoost = false;
  let lastSpinning = false;
  let lastBrakeTime = 0;

  function buildNoiseBuffer(c) {
    const len = c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function ensureGraph() {
    if (graph) return graph;
    const sfx = App.SoundFX;
    if (!sfx || sfx.isMuted() || !sfx.getCtx) return null;
    const c = sfx.getCtx();
    if (!c || typeof c.createOscillator !== 'function' || typeof c.createBiquadFilter !== 'function') return null;

    const out = sfx.getOutNode ? sfx.getOutNode(c) : c.destination;
    const engOsc = c.createOscillator();
    const harmOsc = c.createOscillator();
    const engFilter = c.createBiquadFilter();
    const engGain = c.createGain();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 420;
    engGain.gain.value = 0;
    engOsc.connect(engFilter);
    harmOsc.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(out);
    engOsc.start();
    harmOsc.start();

    const noiseSrc = c.createBufferSource();
    noiseSrc.buffer = buildNoiseBuffer(c);
    noiseSrc.loop = true;

    const tireBp = c.createBiquadFilter();
    tireBp.type = 'bandpass';
    tireBp.frequency.value = 1350;
    tireBp.Q.value = 3.2;
    const tireGain = c.createGain();
    tireGain.gain.value = 0;
    noiseSrc.connect(tireBp);
    tireBp.connect(tireGain);
    tireGain.connect(out);

    const windLp = c.createBiquadFilter();
    windLp.type = 'bandpass';
    windLp.frequency.value = 540;
    windLp.Q.value = 1.1;
    const windGain = c.createGain();
    windGain.gain.value = 0;
    noiseSrc.connect(windLp);
    windLp.connect(windGain);
    windGain.connect(out);

    noiseSrc.start();
    graph = { c, engOsc, harmOsc, engFilter, engGain, noiseSrc, tireBp, tireGain, windLp, windGain };
    return graph;
  }

  App.updateRaceAudio = function updateRaceAudio(me, braking) {
    const sfx = App.SoundFX;
    if (!sfx || sfx.isMuted() || !me || me.finished) {
      App.stopRaceAudio();
      return;
    }
    const g = ensureGraph();
    if (!g) return;
    if (g.c.state === 'suspended' && g.c.resume) g.c.resume().catch(() => {});

    const t = g.c.currentTime;
    const prof = ENGINE_PROFILES[me.kartId] || ENGINE_PROFILES.pencil_f1;
    const spd = Math.hypot(me.vx || 0, me.vy || 0) || Math.abs(me.speed || 0);
    const boostOn = !!(me.nitroActive || (me.boost || 0) > 0.05);
    const drifting = (me.driftDir || 0) !== 0 && !me.airborne && spd > 65;

    if (g.engOsc.type !== prof.wave) g.engOsc.type = prof.wave;
    if (g.harmOsc.type !== prof.harm) g.harmOsc.type = prof.harm;

    const rpmFreq = Math.min(290, prof.base + spd * prof.mult + (boostOn ? 38 : 0) + (drifting ? 14 : 0));
    g.engOsc.frequency.setTargetAtTime(rpmFreq, t, 0.06);
    g.harmOsc.frequency.setTargetAtTime(rpmFreq * prof.ratio, t, 0.06);
    g.engFilter.frequency.setTargetAtTime(prof.lp + spd * 1.4 + (boostOn ? 500 : 0), t, 0.08);
    g.engGain.gain.setTargetAtTime(0.012 + Math.min(0.024, spd / 15000), t, 0.08);

    const screech = drifting ? Math.min(0.032, 0.012 + spd * 0.00006) : (braking && spd > 140 ? 0.012 : 0);
    g.tireBp.frequency.setTargetAtTime(1150 + spd * 1.1 + (me.driftLevel || 0) * 160, t, 0.07);
    g.tireGain.gain.setTargetAtTime(screech, t, 0.05);

    const windVol = boostOn ? 0.026 : (spd > 240 ? (spd - 240) * 0.00008 : 0);
    g.windLp.frequency.setTargetAtTime(boostOn ? 780 : 420 + spd * 0.8, t, 0.08);
    g.windGain.gain.setTargetAtTime(Math.min(0.030, windVol), t, 0.06);

    const dl = me.driftLevel || 0;
    if (dl > lastDriftLevel && sfx.sparkTier) sfx.sparkTier(dl);
    lastDriftLevel = dl;

    if (boostOn && !lastBoost && sfx.nitroWhoosh) sfx.nitroWhoosh();
    lastBoost = boostOn;

    if ((me.spinning || 0) > 0 && !lastSpinning && sfx.hit) sfx.hit();
    lastSpinning = (me.spinning || 0) > 0;

    if (wasAirborne && !me.airborne && sfx.tone) sfx.tone(150, 72, 0.11, 'triangle', 0.06);
    wasAirborne = !!me.airborne;

    if (braking && spd > 170 && t - lastBrakeTime > 0.45 && !drifting && sfx.tone) {
      lastBrakeTime = t;
      sfx.tone(680, 420, 0.06, 'sine', 0.02);
    }
  };

  App.stopRaceAudio = function stopRaceAudio() {
    lastDriftLevel = 0;
    wasAirborne = false;
    lastBoost = false;
    lastSpinning = false;
    if (!graph) return;
    try {
      const t = graph.c.currentTime;
      graph.engGain.gain.setTargetAtTime(0, t, 0.03);
      graph.tireGain.gain.setTargetAtTime(0, t, 0.03);
      graph.windGain.gain.setTargetAtTime(0, t, 0.03);
      setTimeout(() => {
        if (!graph) return;
        try {
          graph.engOsc.stop();
          graph.harmOsc.stop();
          graph.noiseSrc.stop();
        } catch {}
        graph = null;
      }, 60);
    } catch {
      graph = null;
    }
  };

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('blur', () => App.stopRaceAudio());
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) App.stopRaceAudio();
      });
    }
  }
})();
