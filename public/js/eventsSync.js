(() => {
  'use strict';

  const App = window.PencilApp;
  const { state, SoundFX, emitParticles } = App;

  const FX_MAP = {
    boom: { sound: 'boom', shake: 4.2, p: ['#f59e0b', 16, 170] },
    ko: { sound: 'ko', shake: 3.8, p: ['#facc15', 18, 190] },
    dash: { sound: 'dash', self: true, p: ['#38bdf8', 7, 100] },
    blink: { sound: 'blink', self: true, p: ['#38bdf8', 10, 120] },
    log: { sound: 'log', self: true, p: ['#92400e', 10, 140] },
    blackhole: { sound: 'blackhole', p: ['#9333ea', 14, 150] },
    hive: { sound: 'hive', self: true, p: ['#f59e0b', 10, 110] },
    flame: { sound: 'flame', self: true, p: ['#f97316', 10, 130] },
    clone: { sound: 'clone', self: true, p: ['#38bdf8', 10, 120] },
    eraser_pop: { sound: 'eraser', p: ['#f4b6c2', 16, 150] },
    magnet: { sound: 'magnet', self: true, p: ['#ef4444', 12, 140] },
    ink: { sound: 'ink', self: true, p: ['#312e81', 12, 130] },
    blades: { sound: 'blades', self: true, p: ['#38bdf8', 10, 120] },
    chrono: { sound: 'chrono', self: true, p: ['#22d3ee', 14, 150] },
    bard: { sound: 'bard', self: true, p: ['#10b981', 12, 120] },
    dodge: { sound: 'dodge', self: true },
    special: { sound: 'special', self: true },
    hook: { sound: 'hook', self: true },
    tesla: { sound: 'tesla', self: true },
    bite: { sound: 'bite', self: true },
    ice: { sound: 'ice', self: true },
    turret: { sound: 'turret', self: true },
    mine: { sound: 'mine', self: true },
    pickup: { sound: 'pickup', self: true },
    levelup: { sound: 'levelup', self: true },
    upgrade: { sound: 'levelup', self: true },
    thunder: { sound: 'thunder', shake: 3.8, p: ['#facc15', 14, 160] },
    lightning: { sound: 'thunder', shake: 3.8 },
    gust: { sound: 'gust', selfOrGlobal: true },
    ufo: { sound: 'ufo', selfOrGlobal: true },
    door_break: { sound: 'doorBreak', p: ['#e2e8f0', 14, 160] },
    wheel_tick: { sound: 'wheelTick' },
    dice_roll: { sound: 'diceRoll' },
    shot_blank: { sound: 'chamberClick' },
    shot_live: { sound: 'shotLive', shake: 5.5, p: ['#ef4444', 18, 180] },
    item_use: { sound: 'pickup', p: ['#38bdf8', 10, 110] },
    dice_slam: { sound: 'diceSlam', shake: 4.5, p: ['#f59e0b', 16, 170] },
    dice_crush: { sound: 'diceCrush', shake: 5.0, p: ['#ef4444', 18, 160] },
    dice_monster: { sound: 'mine', p: ['#7c3aed', 12, 130] },
    chest_open: { sound: 'chestOpen', p: ['#fde047', 12, 140] },
    explosion_wave: { sound: 'boom', shake: 4.8 },
    hit_block: { sound: 'reflect', p: ['#38bdf8', 10, 120] },
    ladder: { sound: 'ladder', p: ['#22c55e', 12, 130] },
    snake: { sound: 'snake', p: ['#ef4444', 12, 130] },
    slot_spin: { sound: 'slotSpin' },
    slot_jackpot: { sound: 'slotJackpot', shake: 4.0, p: ['#facc15', 18, 170] },
    bet_lock: { sound: 'betLock' },
    derby_whistle: { sound: 'derbyWhistle' },
    banana_slip: { sound: 'bananaSlip', p: ['#facc15', 10, 120] },
    koth_dash: { sound: 'kothDash', self: true },
    koth_wave: { sound: 'kothWave', shake: 3.2 },
    koth_fire: { sound: 'kothFire', self: true },
    koth_hit: { sound: 'kothHit', shake: 2.6 },
    goal: { sound: 'goal', shake: 4.5, p: ['#facc15', 22, 190] },
    card_flip: { clip: 'card_flip', v: 0.65 },
    card_shuffle: { clip: 'card_shuffle', v: 0.68 },
    revolver_spin: { clip: 'revolver_spin', v: 0.72 },
    liar_call: { clip: 'liar_call', v: 0.78, shake: 3.0 },
    devil_laugh: { clip: 'devil_laugh', v: 0.74, shake: 3.4 },
    phone_ring: { clip: 'phone_ring', v: 0.58 },
    chat_pop: { clip: 'chat_pop', v: 0.52 },
    sync_alarm: { clip: 'sync_alarm', v: 0.58, shake: 2.8 }
  };

  const lastEvSnd = new Map();
  function canSound(key, cd = 85) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = lastEvSnd.get(key) || 0;
    if (now - prev < cd) return false;
    lastEvSnd.set(key, now);
    return true;
  }

  function handleServerEvent(ev) {
    const myId = state.myId;
    const key = ev.kind || ev.type;
    if (key === 'shoot') {
      if ((ev.playerId === myId || Math.random() < 0.35) && canSound('shoot', 70)) SoundFX.shoot(ev.weaponId);
      emitParticles(ev.x, ev.y, '#64748b', 3, 70);
      return;
    }
    if (key === 'hit') {
      if ((ev.targetId === myId || ev.attackerId === myId) && canSound('hit', 110)) { SoundFX.hit(); state.shakeAmt = Math.max(state.shakeAmt, 2.0); }
      emitParticles(ev.x, ev.y, '#ef4444', 5, 110);
      return;
    }
    if (key === 'reflect') {
      if ((ev.playerId === myId || ev.count > 0) && canSound('reflect', 120)) SoundFX.reflect();
      if (ev.count > 0) state.shakeAmt = Math.max(state.shakeAmt, 2.5);
      return;
    }
    if (key === 'spring') {
      if (canSound('spring', 120)) {
        if (state.gameMode === 'race' && SoundFX.bumper) SoundFX.bumper();
        else SoundFX.spring();
      }
      emitParticles(ev.x, ev.y, '#38bdf8', 9, 130);
      return;
    }
    if (key === 'shove') {
      if ((ev.playerId === myId || ev.targetId === myId) && SoundFX.shove && canSound('shove', 130)) SoundFX.shove();
      emitParticles(ev.x, ev.y, '#f59e0b', 8, 120);
      return;
    }
    if (key === 'pickup' && state.gameMode === 'race' && ev.playerId === myId && SoundFX.coin && canSound('coin', 110)) {
      SoundFX.coin();
      return;
    }
    const spec = FX_MAP[key];
    if (!spec) return;
    if (spec.clip && SoundFX.modeClip && canSound(spec.clip, 80)) SoundFX.modeClip(spec.clip, spec.v || 0.68);
    if (spec.sound && SoundFX[spec.sound] && canSound(spec.sound, 90)) {
      const pid = ev.playerId || ev.id;
      const ok = spec.self ? pid === myId : (spec.selfOrGlobal ? (!pid || pid === myId) : true);
      if (ok) SoundFX[spec.sound](ev);
    }
    if (spec.shake) state.shakeAmt = Math.max(state.shakeAmt, spec.shake);
    if (spec.p && ev.x !== undefined) emitParticles(ev.x, ev.y, spec.p[0], spec.p[1], spec.p[2]);
  }

  function processServerEvents(snap) {
    if (!snap) return;
    const modeId = snap.mode || state.gameMode;
    if (App.modeAudio && App.modeAudio.warmMode) App.modeAudio.warmMode(modeId);
    const driver = App.getModeDriver && App.getModeDriver(modeId);
    if (modeId !== 'arena' && !modeId.startsWith('fps')) state.localPred = null;
    if (Array.isArray(snap.events)) snap.events.forEach(handleServerEvent);
    if (driver && driver.onTickSnap) driver.onTickSnap(snap);
  }

  App.processServerEvents = processServerEvents;
})();
