(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, keys, mouse, touchState, Shared } = App;
  const { GAME_MODES_BY_ID } = Shared;

  let lastFrame = performance.now();
  let was3dView = true;

  function frameLoop(now) {
    if (document.hidden) {
      lastFrame = now;
      requestAnimationFrame(frameLoop);
      return;
    }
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

    const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
    if (state.roomStatus === 'PLAYING' && !state.isSpectator && driver && driver.sendInput) {
      driver.sendInput(now, mx, my, { keys, mouse, touchState, mapW, mapH, dt });
    }

    const snap = state.latestSnap;
    const is3d = Boolean(state.gameMode && (state.gameMode.startsWith('fps') || state.gameMode === 'koth'));
    const show3d = is3d && state.roomStatus !== 'LOBBY';
    if (!show3d && was3dView && App.threeFps) App.threeFps.hide();
    was3dView = show3d;
    ctx.clearRect(0, 0, mapW, mapH);
    ctx.save();
    if (state.shakeAmt > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shakeAmt, (Math.random() - 0.5) * state.shakeAmt);
      state.shakeAmt *= 0.80;
    } else state.shakeAmt = 0;

    if (state.gameMode !== 'race') {
      if (App.stopRaceAudio) App.stopRaceAudio();
      state.raceBraking = false;
    }

    const nowSec = now / 1000;
    const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode];
    if (!meta || meta.paperStyle !== 'custom') App.drawPaperBackground();
    if (driver && driver.drawScene) driver.drawScene(dt, nowSec, snap);

    ctx.restore();
    requestAnimationFrame(frameLoop);
  }

  App.bindInputs();
  App.renderColorSwatches();
  App.renderWeaponCards();
  App.connect();
  requestAnimationFrame(frameLoop);
})();
