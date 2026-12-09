(() => {
  'use strict';

  const App = window.PencilApp;
  const { state, SoundFX, emitParticles } = App;

  const SELF_SOUND_EVENTS = {
    dodge: 'dodge', special: 'special', hook: 'hook', tesla: 'tesla',
    bite: 'bite', ice: 'ice', turret: 'turret', mine: 'mine', pickup: 'pickup'
  };

  function handleServerEvent(ev) {
    const myId = state.myId;
    if (ev.kind === 'shoot') {
      if (ev.playerId === myId || Math.random() < 0.45) SoundFX.shoot(ev.weaponId);
      emitParticles(ev.x, ev.y, '#64748b', 3, 70);
    } else if (ev.kind === 'boom') {
      SoundFX.boom(); state.shakeAmt = Math.max(state.shakeAmt, 4.2);
      emitParticles(ev.x, ev.y, '#f59e0b', 16, 170);
    } else if (ev.kind === 'hit') {
      if (ev.targetId === myId || ev.attackerId === myId) {
        SoundFX.hit(); state.shakeAmt = Math.max(state.shakeAmt, 2.0);
      }
      emitParticles(ev.x, ev.y, '#ef4444', 5, 110);
    } else if (ev.kind === 'ko') {
      SoundFX.ko(); state.shakeAmt = Math.max(state.shakeAmt, 3.8);
      emitParticles(ev.x, ev.y, '#facc15', 18, 190);
    } else if (ev.kind === 'dash' && ev.playerId === myId) {
      SoundFX.dash(); emitParticles(ev.x, ev.y, '#38bdf8', 7, 100);
    } else if (ev.kind === 'blink' && ev.playerId === myId) {
      SoundFX.blink(); emitParticles(ev.x, ev.y, '#38bdf8', 10, 120);
    } else if (ev.kind === 'log') {
      if (ev.playerId === myId) SoundFX.log();
      emitParticles(ev.x, ev.y, '#92400e', 10, 140);
    } else if (ev.kind === 'blackhole') {
      SoundFX.blackhole(); emitParticles(ev.x, ev.y, '#9333ea', 14, 150);
    } else if (ev.kind === 'hive') {
      if (ev.playerId === myId) SoundFX.hive();
      emitParticles(ev.x, ev.y, '#f59e0b', 10, 110);
    } else if (ev.kind === 'flame') {
      if (ev.playerId === myId) SoundFX.flame();
      emitParticles(ev.x, ev.y, '#f97316', 10, 130);
    } else if (ev.kind === 'clone') {
      if (ev.playerId === myId) SoundFX.clone();
      emitParticles(ev.x, ev.y, '#38bdf8', 10, 120);
    } else if (ev.kind === 'eraser_pop') {
      SoundFX.eraser();
      emitParticles(ev.x, ev.y, '#f4b6c2', 16, 150);
    } else if (ev.kind === 'magnet') {
      if (ev.playerId === myId) SoundFX.magnet();
      emitParticles(ev.x, ev.y, '#ef4444', 12, 140);
    } else if (ev.kind === 'ink') {
      if (ev.playerId === myId) SoundFX.ink();
      emitParticles(ev.x, ev.y, '#312e81', 12, 130);
    } else if (ev.kind === 'blades') {
      if (ev.playerId === myId) SoundFX.blades();
      emitParticles(ev.x, ev.y, '#38bdf8', 10, 120);
    } else if (ev.kind === 'chrono') {
      if (ev.playerId === myId) SoundFX.chrono();
      emitParticles(ev.x, ev.y, '#22d3ee', 14, 150);
    } else if (ev.kind === 'bard') {
      if (ev.playerId === myId) SoundFX.bard();
      emitParticles(ev.x, ev.y, '#10b981', 12, 120);
    } else if (ev.kind === 'reflect') {
      if (ev.playerId === myId || ev.count > 0) SoundFX.reflect();
      if (ev.count > 0) state.shakeAmt = Math.max(state.shakeAmt, 2.5);
    } else if (ev.kind === 'spring') {
      if (state.gameMode === 'race' && SoundFX.bumper) SoundFX.bumper();
      else SoundFX.spring();
      emitParticles(ev.x, ev.y, '#38bdf8', 9, 130);
    } else if ((ev.kind === 'levelup' || ev.kind === 'upgrade') && ev.playerId === myId) {
      SoundFX.levelup();
    } else if (ev.kind === 'pickup' && state.gameMode === 'race' && ev.playerId === myId && SoundFX.coin) {
      SoundFX.coin();
    } else if (ev.kind === 'thunder') {
      if (SoundFX.thunder) SoundFX.thunder();
      state.shakeAmt = Math.max(state.shakeAmt, 3.8);
      emitParticles(ev.x, ev.y, '#facc15', 14, 160);
    } else if (ev.kind === 'gust') {
      if (SoundFX.gust && (!ev.playerId || ev.playerId === myId)) SoundFX.gust();
    } else if (ev.kind === 'ufo' && ev.playerId === myId) {
      if (SoundFX.ufo) SoundFX.ufo();
    } else if (ev.kind === 'shove') {
      if ((ev.playerId === myId || ev.targetId === myId) && SoundFX.shove) SoundFX.shove();
      emitParticles(ev.x, ev.y, '#f59e0b', 8, 120);
    } else if (ev.kind === 'door_break') {
      if (SoundFX.doorBreak) SoundFX.doorBreak();
      emitParticles(ev.x, ev.y, '#e2e8f0', 14, 160);
    } else if (ev.type === 'wheel_tick') {
      if (SoundFX.wheelTick) SoundFX.wheelTick();
    } else if (ev.type === 'dice_roll') {
      if (SoundFX.diceRoll) SoundFX.diceRoll();
    } else if (ev.type === 'roulette_click') {
      if (SoundFX.rouletteClick) SoundFX.rouletteClick();
    } else if (ev.type === 'chest_open') {
      if (SoundFX.chestOpen) SoundFX.chestOpen();
      if (ev.x) emitParticles(ev.x, ev.y, '#fde047', 12, 140);
    } else if (ev.type === 'explosion_wave') {
      if (SoundFX.boom) SoundFX.boom();
      state.shakeAmt = Math.max(state.shakeAmt, 4.8);
    } else if (ev.type === 'lightning') {
      if (SoundFX.thunder) SoundFX.thunder();
      state.shakeAmt = Math.max(state.shakeAmt, 3.8);
    } else if (ev.type === 'hit_block') {
      if (SoundFX.reflect) SoundFX.reflect();
      if (ev.x) emitParticles(ev.x, ev.y, '#38bdf8', 10, 120);
    } else if (SELF_SOUND_EVENTS[ev.kind] && ev.playerId === myId) {
      SoundFX[SELF_SOUND_EVENTS[ev.kind]]();
    }
  }

  const lastAutoHp = new Map();

  function processAutobattleEvents(snap) {
    (snap.fighters || []).forEach(f => {
      const prev = lastAutoHp.get(f.id);
      if (prev !== undefined && f.hp < prev) {
        const dmg = prev - f.hp;
        state.shakeAmt = Math.max(state.shakeAmt, Math.min(3.5, 0.8 + dmg * 0.12));
        emitParticles(f.x, f.y, f.color || '#ef4444', dmg > 14 ? 8 : 4, 110);
        if (Math.random() < 0.4) SoundFX.hit();
      }
      lastAutoHp.set(f.id, f.hp);
    });
    (snap.effects || []).forEach(e => {
      if (e.isUlt && e.t > e.max - 0.06) {
        state.shakeAmt = Math.max(state.shakeAmt, 5.2);
        SoundFX.boom();
        emitParticles(e.x, e.y, e.color || '#f59e0b', 16, 170);
      } else if ((e.explosion || e.burst) && e.t > e.max - 0.06) {
        state.shakeAmt = Math.max(state.shakeAmt, 2.2);
      }
    });
  }

  function processServerEvents(snap) {
    if (!snap) return;
    if (snap.mode === 'autobattle') {
      state.localPred = null;
      processAutobattleEvents(snap);
      return;
    }
    if (snap.mode === 'race' || snap.mode === 'fallguys' || snap.mode === 'roulette') {
      state.localPred = null;
      if (Array.isArray(snap.events)) snap.events.forEach(handleServerEvent);
      return;
    }
    lastAutoHp.clear();
    if (Array.isArray(snap.events)) snap.events.forEach(handleServerEvent);

    if (!state.isSpectator && snap.fighters) {
      const serverMe = snap.fighters.find(f => f.id === state.myId);
      if (serverMe && serverMe.alive) {
        if (!state.localPred) {
          state.localPred = {
            ...serverMe, dashTimer: 0, dashVx: 0, dashVy: 0, kbVx: 0, kbVy: 0, jumpFlyTimer: 0, jumpVx: 0, jumpVy: 0,
            stunTimer: serverMe.stunned ? 0.2 : 0, slowTimer: serverMe.slowed ? 0.2 : 0,
            overdriveTimer: serverMe.overdrive ? 0.2 : 0, iceBoostTimer: serverMe.iceBoost ? 0.2 : 0,
            rushBoostTimer: serverMe.rushBoost ? 0.2 : 0
          };
        } else {
          const pred = state.localPred;
          const err = Math.hypot(serverMe.x - pred.x, serverMe.y - pred.y);
          if (err > 85 || serverMe.airborne) {
            pred.x = serverMe.x; pred.y = serverMe.y;
          } else {
            pred.x += (serverMe.x - pred.x) * 0.26;
            pred.y += (serverMe.y - pred.y) * 0.26;
          }
          pred.vx = serverMe.vx; pred.vy = serverMe.vy;
          pred.weaponId = serverMe.weaponId; pred.upgrades = serverMe.upgrades;
          pred.coffeeTimer = serverMe.coffee ? 1 : 0;
          pred.overdriveTimer = serverMe.overdrive ? 1 : 0;
          pred.iceBoostTimer = serverMe.iceBoost ? 1 : 0;
          pred.rushBoostTimer = serverMe.rushBoost ? 1 : 0;
          pred.stunTimer = serverMe.stunned ? 0.15 : 0;
          pred.slowTimer = serverMe.slowed ? 0.15 : 0;
          pred.isLastPlace = serverMe.isLastPlace;
          pred.dashCd = serverMe.dashCd; pred.dashCharges = serverMe.dashCharges;
          pred.alive = true;
        }
      } else {
        state.localPred = null;
      }
    }
  }

  App.processServerEvents = processServerEvents;
})();
