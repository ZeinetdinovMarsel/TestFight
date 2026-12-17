(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, mouse, touchState, canvas, SoundFX, Shared } = App;

  function updateMouseCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const { w, h } = App.getMapDims();
    mouse.x = ((clientX - rect.left) / rect.width) * w;
    mouse.y = ((clientY - rect.top) / rect.height) * h;
    mouse.inside = true;
  }

  function bindVirtualStick(zone, knobEl, stateObj, isAim) {
    zone.addEventListener('touchstart', e => {
      e.preventDefault(); SoundFX.unlock();
      const t = e.changedTouches[0];
      stateObj.tid = t.identifier; stateObj.active = true; updateStick(t);
    }, { passive: false });
    zone.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) if (t.identifier === stateObj.tid) updateStick(t);
    }, { passive: false });
    const endTouch = e => {
      for (const t of e.changedTouches) {
        if (t.identifier === stateObj.tid) {
          stateObj.active = false; stateObj.tid = null; stateObj.x = 0; stateObj.y = 0;
          knobEl.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    zone.addEventListener('touchend', endTouch);
    zone.addEventListener('touchcancel', endTouch);
    function updateStick(t) {
      const rect = zone.getBoundingClientRect(), cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const dx = t.clientX - cx, dy = t.clientY - cy, maxR = 42, d = Math.hypot(dx, dy), clamped = Math.min(maxR, d), ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped, ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      stateObj.x = kx / maxR; stateObj.y = ky / maxR;
      if (isAim && d > 8) { stateObj.angle = ang; stateObj.dist = 140 + (clamped / maxR) * 240; }
    }
  }

  function bindInputs() {
    $('inputName').value = state.myName;
    let nameDebounce = null;
    $('inputName').addEventListener('input', () => {
      if (nameDebounce) clearTimeout(nameDebounce);
      nameDebounce = setTimeout(App.sendProfile, 180);
    });
    if ($('inputCustomColor')) {
      $('inputCustomColor').addEventListener('input', e => App.applySelectedColor(e.target.value, { sendNow: false, syncInput: false }));
      $('inputCustomColor').addEventListener('change', e => App.applySelectedColor(e.target.value, { sendNow: true, syncInput: true }));
    }
    if ($('btnRandomColor')) $('btnRandomColor').onclick = () => App.applySelectedColor(App.randomInkHex(), { sendNow: true, syncInput: true });
    if ($('btnRandomWeapon')) $('btnRandomWeapon').onclick = () => App.selectRandomWeapon();
    if ($('btnRandomTrack')) $('btnRandomTrack').onclick = () => App.selectRandomRaceTrack && App.selectRandomRaceTrack();
    $('btnSound').onclick = () => SoundFX.toggleMute();
    if ($('soundVolSlider') && SoundFX.setVolume) {
      $('soundVolSlider').oninput = e => SoundFX.setVolume(Number(e.target.value) / 100);
    }
    App.updateSoundButton();

    if (App.renderModeCards) App.renderModeCards();
    if ($('modeCards')) {
      $('modeCards').addEventListener('click', e => {
        const btn = e.target.closest && e.target.closest('.mode-card');
        if (btn && state.isAdmin) App.send({ type: 'set_game_mode', mode: btn.dataset.mode });
      });
    }
    document.querySelectorAll('.round-pill').forEach(btn => {
      btn.onclick = () => { if (state.isAdmin) App.send({ type: 'set_rounds', rounds: Number(btn.dataset.rounds) || 1 }); };
    });
    [['btnStrMinus', 'str', -1], ['btnStrPlus', 'str', 1], ['btnAgiMinus', 'agi', -1], ['btnAgiPlus', 'agi', 1], ['btnIntMinus', 'int', -1], ['btnIntPlus', 'int', 1]]
      .forEach(([id, key, d]) => { if ($(id)) $(id).onclick = () => App.changeAutoStat(key, d); });
    document.querySelectorAll('.btn-preset').forEach(btn => {
      btn.onclick = () => { const [s, a, i] = (btn.dataset.preset || '4,4,4').split(',').map(Number); App.applyAutoPreset(s, a, i); };
    });

    if ($('btnStartGame')) $('btnStartGame').onclick = () => { if (state.isAdmin) { SoundFX.unlock(); App.send({ type: 'admin_start' }); } };
    $('btnReady').onclick = () => {
      SoundFX.unlock(); state.myName = $('inputName').value.trim();
      if (!state.myName) { alert('Сначала введите ваше имя!'); $('inputName').focus(); return; }
      App.sendProfile(); App.send({ type: 'toggle_ready' });
    };
    $('btnSoloPractice').onclick = () => {
      if (!state.isAdmin) return;
      SoundFX.unlock(); state.myName = $('inputName').value.trim() || 'Админ'; $('inputName').value = state.myName;
      App.sendProfile(); App.send({ type: 'start_solo_practice' });
    };
    $('btnToggleSpectator').onclick = () => {
      state.isSpectator = !state.isSpectator;
      App.send({ type: 'toggle_spectator', isSpectator: state.isSpectator });
      App.updateSpectatorButton(); App.updateReadyAndSoloButtons();
    };
    $('btnArenaExitSpec').onclick = () => { if (state.isAdmin) App.send({ type: 'admin_reset' }); else App.enterLobbyMode(); };
    $('btnServerConfig').onclick = () => {
      if (App.openServerConfig) { App.openServerConfig(); return; }
      const cur = localStorage.getItem('pencil_server_url') || `${window.location.protocol}//${window.location.host}`;
      const next = prompt('Адрес сервера (пусто = текущий хост):', cur);
      if (next !== null) { if (next.trim()) localStorage.setItem('pencil_server_url', next.trim()); else localStorage.removeItem('pencil_server_url'); window.location.reload(); }
    };

    $('btnOpenAdmin').onclick = () => $('adminModal').classList.remove('hidden');
    $('btnCloseAdmin').onclick = () => $('adminModal').classList.add('hidden');
    $('adminLoginForm').onsubmit = () => { App.send({ type: 'admin_login', user: $('adminUser').value.trim(), pass: $('adminPass').value.trim() }); return false; };
    $('btnAdminStart').onclick = () => { if (App.sendProfile) App.sendProfile(); App.send({ type: 'admin_start' }); $('adminModal').classList.add('hidden'); };
    $('btnAdminReset').onclick = () => { App.send({ type: 'admin_reset' }); $('adminModal').classList.add('hidden'); };
    $('adminDuration').onchange = () => App.send({ type: 'admin_settings', duration: Number($('adminDuration').value) });
    if ($('adminRounds')) $('adminRounds').onchange = () => App.send({ type: 'admin_settings', roundsTotal: Number($('adminRounds').value) });
    $('adminBots').onchange = () => App.send({ type: 'admin_settings', botCount: Number($('adminBots').value) });

    $('hudDashChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingDash = true; };
    $('hudSpecialChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingSpecial = true; };
    $('hudReflectChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingReflect = true; };
    if ($('raceItemChip')) $('raceItemChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingItem = true; };
    if ($('raceSkillChip')) $('raceSkillChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingKartSkill = true; };

    window.addEventListener('keydown', e => {
      SoundFX.unlock();
      if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      if (e.code === 'Space' && (String(state.gameMode).startsWith('fps') || state.gameMode === 'mk_fight' || state.gameMode === 'fallguys' || state.gameMode === 'marble_race') && state.roomStatus === 'PLAYING') e.preventDefault();
      keys.add(e.code);
      if (state.roomStatus === 'PLAYING') {
        const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
        if (!state.isSpectator && driver && driver.onKeyDown) driver.onKeyDown(e, state);
        else if (state.isSpectator && driver && driver.onSpectatorKey) driver.onSpectatorKey(e, state);
      }
    });
    window.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

    let lastTouchTapAt = 0;
    canvas.addEventListener('mousemove', e => {
      updateMouseCoords(e.clientX, e.clientY);
      const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
      if (state.isSpectator) {
        if (state.roomStatus === 'PLAYING' && driver && driver.onSpectatorMove) driver.onSpectatorMove(mouse.x, mouse.y, state);
        return;
      }
      if (driver && driver.onLookDelta && document.pointerLockElement === canvas && state.roomStatus === 'PLAYING') {
        driver.onLookDelta(e.movementX, e.movementY, state);
      }
      if (driver && driver.onCanvasMove) driver.onCanvasMove(mouse.x, mouse.y, state);
    });
    canvas.addEventListener('mouseenter', e => updateMouseCoords(e.clientX, e.clientY));
    canvas.addEventListener('mouseleave', () => { mouse.inside = false; mouse.down = false; state.rouletteHoverTile = -1; state.modeState.hoverTarget = -1; });
    canvas.addEventListener('mousedown', e => {
      SoundFX.unlock();
      if (Date.now() - lastTouchTapAt < 450) return;
      updateMouseCoords(e.clientX, e.clientY);
      const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
      if (e.button === 0) {
        mouse.down = true;
        if (state.roomStatus === 'PLAYING') {
          if (state.isSpectator) { if (driver && driver.onSpectatorClick) driver.onSpectatorClick(mouse.x, mouse.y, state); return; }
          if (driver && driver.onMouseBtn) driver.onMouseBtn(0, true, state);
          if (driver && driver.onCanvasClick) driver.onCanvasClick(mouse.x, mouse.y, e, state);
        }
      } else if (e.button === 2 && state.roomStatus === 'PLAYING' && !state.isSpectator) {
        if (driver && driver.onMouseBtn) driver.onMouseBtn(2, true, state);
        else state.pendingDash = true;
      }
    });
    window.addEventListener('mouseup', e => {
      if (e.button === 0) mouse.down = false;
      const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
      if (driver && driver.onMouseBtn) driver.onMouseBtn(e.button, false, state);
    });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('touchstart', () => {
      if (!touchState.enabled) {
        touchState.enabled = true;
        const meta = Shared.GAME_MODES_BY_ID && Shared.GAME_MODES_BY_ID[state.gameMode];
        if (state.roomStatus === 'PLAYING' && !state.isSpectator && meta && meta.hud && meta.hud.allowTouchLayer) $('touchLayer').classList.remove('hidden');
      }
    }, { once: true, passive: true });
    canvas.addEventListener('touchstart', e => {
      if (state.roomStatus !== 'PLAYING' || state.isSpectator || !e.changedTouches[0]) return;
      lastTouchTapAt = Date.now();
      const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
      if (driver && driver.onCanvasClick) {
        const t = e.changedTouches[0];
        updateMouseCoords(t.clientX, t.clientY);
        driver.onCanvasClick(mouse.x, mouse.y, e, state);
      }
    }, { passive: true });

    bindVirtualStick($('touchMoveZone'), $('moveKnob'), touchState.moveVec, false);
    bindVirtualStick($('touchAimZone'), $('aimKnob'), touchState.aimVec, true);
    $('btnTouchDash').addEventListener('touchstart', e => { e.preventDefault(); state.pendingDash = true; touchState.dashHeld = true; }, { passive: false });
    $('btnTouchDash').addEventListener('touchend', () => { touchState.dashHeld = false; });
    $('btnTouchDash').addEventListener('touchcancel', () => { touchState.dashHeld = false; });
    $('btnTouchSpecial').addEventListener('touchstart', e => { e.preventDefault(); state.pendingSpecial = true; touchState.specialHeld = true; }, { passive: false });
    $('btnTouchSpecial').addEventListener('touchend', () => { touchState.specialHeld = false; });
    $('btnTouchSpecial').addEventListener('touchcancel', () => { touchState.specialHeld = false; });
    $('btnTouchReflect').addEventListener('touchstart', e => { e.preventDefault(); state.pendingReflect = true; touchState.reflectHeld = true; }, { passive: false });
    $('btnTouchReflect').addEventListener('touchend', () => { touchState.reflectHeld = false; });
    $('btnTouchReflect').addEventListener('touchcancel', () => { touchState.reflectHeld = false; });
  }

  App.bindInputs = bindInputs;
})();
