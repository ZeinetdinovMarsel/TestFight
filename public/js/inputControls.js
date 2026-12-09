(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, keys, mouse, touchState, canvas, SoundFX, Shared } = App;
  const { ARENA } = Shared;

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
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      const dx = t.clientX - cx, dy = t.clientY - cy;
      const maxR = 42, d = Math.hypot(dx, dy), clamped = Math.min(maxR, d), ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped, ky = Math.sin(ang) * clamped;
      knobEl.style.transform = `translate(${kx}px, ${ky}px)`;
      stateObj.x = kx / maxR; stateObj.y = ky / maxR;
      if (isAim && d > 8) { stateObj.angle = ang; stateObj.dist = 140 + (clamped / maxR) * 240; }
    }
  }

  function bindInputs() {
    $('inputName').value = state.myName;
    $('inputName').addEventListener('input', App.sendProfile);
    const customColor = $('inputCustomColor');
    if (customColor) {
      customColor.addEventListener('input', e => App.applySelectedColor(e.target.value, { sendNow: false, syncInput: false }));
      customColor.addEventListener('change', e => App.applySelectedColor(e.target.value, { sendNow: true, syncInput: true }));
    }
    const btnRandColor = $('btnRandomColor');
    if (btnRandColor) {
      btnRandColor.onclick = () => App.applySelectedColor(App.randomInkHex(), { sendNow: true, syncInput: true });
    }
    const btnRandWeapon = $('btnRandomWeapon');
    if (btnRandWeapon) {
      btnRandWeapon.onclick = () => App.selectRandomWeapon();
    }
    const btnRandTrack = $('btnRandomTrack');
    if (btnRandTrack) {
      btnRandTrack.onclick = () => App.selectRandomRaceTrack && App.selectRandomRaceTrack();
    }
    $('btnSound').onclick = () => SoundFX.toggleMute();
    App.updateSoundButton();

    document.querySelectorAll('.mode-card').forEach(btn => {
      btn.onclick = () => {
        if (!state.isAdmin) return;
        App.send({ type: 'set_game_mode', mode: btn.dataset.mode });
      };
    });
    document.querySelectorAll('.round-pill').forEach(btn => {
      btn.onclick = () => {
        if (!state.isAdmin) return;
        App.send({ type: 'set_rounds', rounds: Number(btn.dataset.rounds) || 1 });
      };
    });

    const statMap = [['btnStrMinus', 'str', -1], ['btnStrPlus', 'str', 1], ['btnAgiMinus', 'agi', -1], ['btnAgiPlus', 'agi', 1], ['btnIntMinus', 'int', -1], ['btnIntPlus', 'int', 1]];
    statMap.forEach(([id, key, d]) => {
      if ($(id)) $(id).onclick = () => App.changeAutoStat(key, d);
    });
    document.querySelectorAll('.btn-preset').forEach(btn => {
      btn.onclick = () => {
        const [s, a, i] = (btn.dataset.preset || '4,4,4').split(',').map(Number);
        App.applyAutoPreset(s, a, i);
      };
    });

    if ($('btnStartGame')) {
      $('btnStartGame').onclick = () => {
        if (!state.isAdmin) return;
        SoundFX.unlock();
        App.send({ type: 'admin_start' });
      };
    }

    $('btnReady').onclick = () => {
      SoundFX.unlock();
      state.myName = $('inputName').value.trim();
      if (!state.myName) { alert('Сначала введите ваше имя!'); $('inputName').focus(); return; }
      App.sendProfile();
      App.send({ type: 'toggle_ready' });
    };

    $('btnSoloPractice').onclick = () => {
      if (!state.isAdmin) return;
      SoundFX.unlock();
      state.myName = $('inputName').value.trim() || 'Админ';
      $('inputName').value = state.myName;
      App.sendProfile();
      App.send({ type: 'start_solo_practice' });
    };

    $('btnToggleSpectator').onclick = () => {
      state.isSpectator = !state.isSpectator;
      App.send({ type: 'toggle_spectator', isSpectator: state.isSpectator });
      App.updateSpectatorButton();
      App.updateReadyAndSoloButtons();
    };

    $('btnArenaExitSpec').onclick = () => {
      if (state.isAdmin) App.send({ type: 'admin_reset' });
      else App.enterLobbyMode();
    };

    $('btnServerConfig').onclick = () => {
      const cur = localStorage.getItem('pencil_server_url') || `${window.location.protocol}//${window.location.host}`;
      const next = prompt('Адрес сервера (пусто = текущий хост):', cur);
      if (next !== null) {
        if (next.trim()) localStorage.setItem('pencil_server_url', next.trim());
        else localStorage.removeItem('pencil_server_url');
        window.location.reload();
      }
    };

    $('btnOpenAdmin').onclick = () => $('adminModal').classList.remove('hidden');
    $('btnCloseAdmin').onclick = () => $('adminModal').classList.add('hidden');
    $('adminLoginForm').onsubmit = () => {
      App.send({ type: 'admin_login', user: $('adminUser').value.trim(), pass: $('adminPass').value.trim() });
      return false;
    };
    $('btnAdminStart').onclick = () => { App.send({ type: 'admin_start' }); $('adminModal').classList.add('hidden'); };
    $('btnAdminReset').onclick = () => { App.send({ type: 'admin_reset' }); $('adminModal').classList.add('hidden'); };
    $('adminDuration').onchange = () => App.send({ type: 'admin_settings', duration: Number($('adminDuration').value) });
    if ($('adminRounds')) {
      $('adminRounds').onchange = () => App.send({ type: 'admin_settings', roundsTotal: Number($('adminRounds').value) });
    }
    $('adminBots').onchange = () => App.send({ type: 'admin_settings', botCount: Number($('adminBots').value) });

    $('hudDashChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingDash = true; };
    $('hudSpecialChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingSpecial = true; };
    $('hudReflectChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingReflect = true; };
    if ($('raceItemChip')) $('raceItemChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingItem = true; };
    if ($('raceSkillChip')) $('raceSkillChip').onclick = () => { if (state.roomStatus === 'PLAYING') state.pendingKartSkill = true; };

    window.addEventListener('keydown', e => {
      SoundFX.unlock();
      if (document.activeElement && ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;

      keys.add(e.code);
      if (state.roomStatus === 'PLAYING') {
        if (state.gameMode === 'roulette') {
          if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); state.rouletteUseCard = true; }
          return;
        }
        if (state.gameMode === 'race') {
          if (e.code === 'Space') e.preventDefault();
          else if (e.code === 'KeyE') { e.preventDefault(); state.pendingItem = true; }
          else if (e.code === 'KeyQ') { e.preventDefault(); state.pendingKartSkill = true; }
          return;
        }
        if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); state.pendingDash = true; }
        else if (e.code === 'KeyE') { e.preventDefault(); state.pendingSpecial = true; }
        else if (e.code === 'KeyQ') { e.preventDefault(); state.pendingReflect = true; }
        else if (e.code === 'Digit1' || e.code === 'Numpad1') App.sendUpgrade('dmg');
        else if (e.code === 'Digit2' || e.code === 'Numpad2') App.sendUpgrade('rate');
        else if (e.code === 'Digit3' || e.code === 'Numpad3') App.sendUpgrade('spd');
        else if (e.code === 'Digit4' || e.code === 'Numpad4') App.sendUpgrade('hp');
      }
    });

    window.addEventListener('keyup', e => keys.delete(e.code));
    window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

    canvas.addEventListener('mousemove', e => {
      updateMouseCoords(e.clientX, e.clientY);
      if (state.gameMode === 'roulette' && App.rouletteHitTestTile) {
        state.rouletteHoverTile = App.rouletteHitTestTile(mouse.x, mouse.y);
      }
    });
    canvas.addEventListener('mouseenter', e => updateMouseCoords(e.clientX, e.clientY));
    canvas.addEventListener('mouseleave', () => { mouse.inside = false; mouse.down = false; state.rouletteHoverTile = -1; });
    canvas.addEventListener('mousedown', e => {
      SoundFX.unlock();
      updateMouseCoords(e.clientX, e.clientY);
      if (e.button === 0) {
        mouse.down = true;
        if (state.roomStatus === 'PLAYING' && state.gameMode === 'roulette' && App.rouletteHitTestTile) {
          const hit = App.rouletteHitTestTile(mouse.x, mouse.y);
          if (hit >= 0) state.rouletteClickTile = hit;
        } else if (state.roomStatus === 'PLAYING' && state.gameMode === 'race') state.pendingItem = true;
        else if (state.roomStatus === 'PLAYING' && state.gameMode === 'fallguys') state.pendingSpecial = true;
      } else if (e.button === 2 && state.roomStatus === 'PLAYING') state.pendingDash = true;
    });
    window.addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('touchstart', () => {
      if (!touchState.enabled) {
        touchState.enabled = true;
        if (state.roomStatus === 'PLAYING' && !state.isSpectator && state.gameMode === 'arena') $('touchLayer').classList.remove('hidden');
      }
    }, { once: true, passive: true });
    canvas.addEventListener('touchstart', e => {
      if (state.roomStatus === 'PLAYING' && state.gameMode === 'roulette' && App.rouletteHitTestTile && e.changedTouches[0]) {
        const t = e.changedTouches[0];
        updateMouseCoords(t.clientX, t.clientY);
        const hit = App.rouletteHitTestTile(mouse.x, mouse.y);
        if (hit >= 0) { state.rouletteClickTile = hit; e.preventDefault(); }
      }
    }, { passive: false });

    bindVirtualStick($('touchMoveZone'), $('moveKnob'), touchState.moveVec, false);
    bindVirtualStick($('touchAimZone'), $('aimKnob'), touchState.aimVec, true);
    $('btnTouchDash').addEventListener('touchstart', e => { e.preventDefault(); state.pendingDash = true; }, { passive: false });
    $('btnTouchSpecial').addEventListener('touchstart', e => { e.preventDefault(); state.pendingSpecial = true; }, { passive: false });
    $('btnTouchReflect').addEventListener('touchstart', e => { e.preventDefault(); state.pendingReflect = true; }, { passive: false });
  }

  App.bindInputs = bindInputs;
})();
