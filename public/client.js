(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, keys, mouse, touchState, remoteInterp, Shared } = App;
  const { stepPlayerMovement } = Shared;

  let lastFrame = performance.now();

  function frameLoop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    state.sketchFrame = Math.floor((now / 1000) * 8);

    const { w: mapW, h: mapH } = App.getMapDims();
    let mx = 0, my = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (touchState.moveVec.active) { mx = touchState.moveVec.x; my = touchState.moveVec.y; }

    if (state.roomStatus === 'PLAYING' && !state.isSpectator && state.gameMode === 'race') {
      const drift = keys.has('Space');
      const nitro = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const throttle = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
      const steer = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      state.raceBraking = throttle < 0;
      const sig = `r:${throttle}:${steer}:${drift ? 1 : 0}:${nitro ? 1 : 0}`;
      if (state.pendingItem || state.pendingKartSkill || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({
          type: 'input', throttle, steer, drift, nitro,
          useItem: state.pendingItem, useSkill: state.pendingKartSkill
        });
        state.pendingItem = false; state.pendingKartSkill = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    } else if (state.roomStatus === 'PLAYING' && !state.isSpectator && state.gameMode === 'roulette') {
      const clickTile = typeof state.rouletteClickTile === 'number' ? state.rouletteClickTile : null;
      const useCard = Boolean(state.rouletteUseCard);
      const sig = `q:${mx.toFixed(2)}:${my.toFixed(2)}`;
      if (clickTile !== null || useCard || now - state.lastInputSentAt > 45 || sig !== state.prevInputSig) {
        App.send({ type: 'input', moveX: mx, moveY: my, tileIdx: clickTile, useCard });
        state.rouletteClickTile = null; state.rouletteUseCard = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    } else if (state.roomStatus === 'PLAYING' && !state.isSpectator && state.gameMode === 'fallguys') {
      const sig = `f:${mx.toFixed(2)}:${my.toFixed(2)}`;
      if (state.pendingDash || state.pendingSpecial || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({ type: 'input', moveX: mx, moveY: my, jump: state.pendingDash, shove: state.pendingSpecial });
        state.pendingDash = false; state.pendingSpecial = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    } else if (state.roomStatus === 'PLAYING' && !state.isSpectator && state.gameMode === 'arena') {
      const pred = state.localPred;
      const refX = pred ? pred.x : mapW / 2;
      const refY = pred ? pred.y : mapH / 2;
      const aimAngle = touchState.aimVec.active ? touchState.aimVec.angle : Math.atan2(mouse.y - refY, mouse.x - refX);
      const aimDist = touchState.aimVec.active ? touchState.aimVec.dist : Math.hypot(mouse.x - refX, mouse.y - refY);
      const shoot = mouse.down || touchState.aimVec.active;

      if (state.pendingDash && pred && (pred.dashCharges || 0) > 0 && (pred.dashTimer || 0) <= 0 && !pred.stunTimer) {
        let dx = mx, dy = my;
        const mlen = Math.hypot(dx, dy);
        if (mlen > 0.05) { dx /= mlen; dy /= mlen; }
        else { dx = Math.cos(aimAngle); dy = Math.sin(aimAngle); }
        pred.dashTimer = 0.16; pred.dashVx = dx * 600; pred.dashVy = dy * 600;
      }

      if (pred) stepPlayerMovement(pred, mx, my, dt, state.currentMap);

      const sig = `${mx.toFixed(2)}:${my.toFixed(2)}:${aimAngle.toFixed(2)}:${shoot ? 1 : 0}`;
      if (state.pendingDash || state.pendingSpecial || state.pendingReflect || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({
          type: 'input',
          moveX: mx, moveY: my, aimAngle, aimDist, shoot,
          dash: state.pendingDash, special: state.pendingSpecial, reflect: state.pendingReflect
        });
        state.pendingDash = false; state.pendingSpecial = false; state.pendingReflect = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    }

    const snap = state.latestSnap;
    if (snap && snap.fighters && state.gameMode === 'arena') {
      snap.fighters.forEach(f => {
        if (f.id === state.myId && state.localPred) return;
        const cur = remoteInterp.get(f.id);
        if (!cur || Math.hypot(f.x - cur.x, f.y - cur.y) > 90) remoteInterp.set(f.id, { x: f.x, y: f.y });
        else { cur.x += (f.x - cur.x) * Math.min(1, dt * 16); cur.y += (f.y - cur.y) * Math.min(1, dt * 16); }
      });
    }

    ctx.clearRect(0, 0, mapW, mapH);
    ctx.save();
    if (state.shakeAmt > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shakeAmt, (Math.random() - 0.5) * state.shakeAmt);
      state.shakeAmt *= 0.80;
    } else state.shakeAmt = 0;

    const nowSec = now / 1000;
    if (state.gameMode === 'race') {
      const meRace = snap && snap.racers && snap.racers.find(r => r.id === state.myId);
      if (state.roomStatus === 'PLAYING' && !state.isSpectator && meRace) {
        if (App.updateRaceAudio) App.updateRaceAudio(meRace, !!state.raceBraking);
      } else if (App.stopRaceAudio) App.stopRaceAudio();
      ctx.fillStyle = (state.raceTrack && state.raceTrack.palette && state.raceTrack.palette.desk) || '#fffdf4';
      ctx.fillRect(0, 0, mapW, mapH);
      if (App.drawRaceScene) App.drawRaceScene(dt, nowSec);
    } else if (state.gameMode === 'fallguys') {
      if (App.stopRaceAudio) App.stopRaceAudio();
      state.raceBraking = false;
      App.drawPaperBackground();
      if (App.drawFallScene) App.drawFallScene(dt, nowSec);
    } else if (state.gameMode === 'roulette') {
      if (App.stopRaceAudio) App.stopRaceAudio();
      state.raceBraking = false;
      App.drawPaperBackground();
      if (App.drawRouletteScene) App.drawRouletteScene(snap);
    } else if (state.gameMode === 'autobattle') {
      if (App.stopRaceAudio) App.stopRaceAudio();
      state.raceBraking = false;
      App.drawPaperBackground();
      if (App.drawAutobattleScene) App.drawAutobattleScene(dt, nowSec);
    } else {
      if (App.stopRaceAudio) App.stopRaceAudio();
      state.raceBraking = false;
      App.drawPaperBackground();
      App.drawZones(nowSec);
      App.drawBoostPads(nowSec);
      App.drawJumpPads(nowSec);
      App.drawPortals(nowSec);
      App.drawBarrels();
      App.drawTurrets();
      App.drawUnits(nowSec);
      App.drawObstacles();
      App.drawPickups(nowSec);
      App.drawHooks();
      App.drawProjectiles();
      App.drawFighters(nowSec);
      App.drawEffectsAndParticles(dt);
      App.drawReticle();

      if (state.roomStatus === 'PLAYING' && !state.isSpectator && snap) {
        const me = snap.fighters.find(f => f.id === state.myId);
        if (me && !me.alive && snap.phase === 'PLAYING') {
          ctx.save();
          ctx.fillStyle = 'rgba(255,253,244,0.6)'; ctx.fillRect(mapW / 2 - 140, 18, 280, 38);
          ctx.strokeStyle = '#d95d4c'; ctx.lineWidth = 2; ctx.strokeRect(mapW / 2 - 140, 18, 280, 38);
          ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#991b1b';
          ctx.fillText(`⏳ Возрождение через ${Math.max(0.1, me.respawnTimer).toFixed(1)}с`, mapW / 2, 42);
          ctx.restore();
        }
      }
    }

    ctx.restore();
    requestAnimationFrame(frameLoop);
  }

  App.bindInputs();
  App.renderColorSwatches();
  App.renderWeaponCards();
  App.connect();
  requestAnimationFrame(frameLoop);
})();
