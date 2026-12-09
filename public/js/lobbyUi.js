(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, Shared } = App;
  const { WEAPONS, AUTOBATTLE_ROLES, RACE_KARTS } = Shared;

  function updateRoundHudBadge() {
    const badge = $('hudRoundBadge');
    if (!badge) return;
    if (state.gameMode === 'roulette' && state.latestSnap) {
      badge.textContent = `🎲 Раунд ${state.latestSnap.round}/${state.latestSnap.roundsTotal}`;
      badge.classList.remove('hidden');
      return;
    }
    if (state.gameMode === 'fallguys' && state.latestSnap) {
      const n = (state.latestSnap.runners || []).length;
      const ql = state.latestSnap.qualifyLimit || 1;
      badge.textContent = n <= 2 ? '👑 ФИНАЛ · 1 место!' : `Раунд ${state.currentRound}/${state.currentRoundsTotal} · Пройдут ${ql}/${n}`;
      badge.classList.remove('hidden');
      return;
    }
    if (state.gameMode === 'autobattle' && state.latestSnap) {
      const n = (state.latestSnap.fighters || []).length;
      badge.textContent = n === 2 ? 'Финал' : n === 3 ? 'Полуфинал' : `Раунд ${state.currentRound}`;
      badge.classList.remove('hidden');
      return;
    }
    if (state.gameMode === 'race') {
      badge.textContent = `Кругов: ${state.currentRoundsTotal || 2}`;
      badge.classList.remove('hidden');
      return;
    }
    if (state.currentRoundsTotal > 1) {
      badge.textContent = `Раунд ${state.currentRound}/${state.currentRoundsTotal}`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function updateGameModeUI() {
    const mode = state.gameMode;
    const isAuto = mode === 'autobattle';
    const isRace = mode === 'race';
    const isFall = mode === 'fallguys';
    const isRoulette = mode === 'roulette';
    const isArena = mode === 'arena';
    document.querySelectorAll('.mode-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
      btn.disabled = !state.isAdmin;
      btn.title = state.isAdmin ? 'Переключить режим игры' : 'Режим игры выбирает только админ';
    });

    const hint = $('modeAdminHint');
    if (hint) {
      hint.classList.toggle('is-admin', state.isAdmin);
      hint.textContent = state.isAdmin
        ? '🔑 Вы организатор — выбирайте режим и стартуйте!'
        : '🔒 Режим и старт выбирает админ';
    }

    if ($('subTitle')) {
      $('subTitle').innerHTML = isAuto
        ? 'Оригинальный автобой · Проигравший в Финале — <b>тот заказывает!</b>'
        : isRace
          ? '2D Гонка с дрифтом, нитро и коробками · Кто приехал последним — <b>тот заказывает!</b>'
          : isFall
            ? '2.5D Fall Guys · Быстрая половина спасается сразу, медленные бегут до Финала — <b>последний заказывает!</b>'
            : isRoulette
              ? '🎲 2.5D Рулетка Хаоса · Чистый рандом без скилла: плитки, колесо, d6, мимики — <b>последний заказывает!</b>'
              : 'Быстрая катка ~90 сек · Кто последний по очкам — <b>тот заказывает!</b>';
    }
    if ($('arenaControlsHint')) $('arenaControlsHint').classList.toggle('hidden', !isArena);
    if ($('raceControlsHint')) $('raceControlsHint').classList.toggle('hidden', !isRace);
    if ($('fallControlsHint')) $('fallControlsHint').classList.toggle('hidden', !isFall);
    if ($('rouletteControlsHint')) $('rouletteControlsHint').classList.toggle('hidden', !isRoulette);
    if ($('autoStatsBox')) $('autoStatsBox').classList.toggle('hidden', !isAuto);
    if ($('weaponsContainer')) $('weaponsContainer').classList.toggle('hidden', !isArena && !isFall && !isRoulette);
    if ($('autoRolesContainer')) $('autoRolesContainer').classList.toggle('hidden', !isAuto);
    if ($('raceKartsContainer')) $('raceKartsContainer').classList.toggle('hidden', !isRace);
    if ($('raceTrackPickerWrap')) $('raceTrackPickerWrap').classList.toggle('hidden', !isRace);
    if ($('btnRandomTrack')) $('btnRandomTrack').classList.toggle('hidden', !isRace || !state.isAdmin);
    if ($('raceTrackAdminNote')) $('raceTrackAdminNote').textContent = state.isAdmin ? '— нажмите на карту' : '— выбирает админ';
    if ($('lobbyRoundsGroup')) $('lobbyRoundsGroup').classList.toggle('hidden', isAuto || isFall || isRoulette);
    if ($('roundsPillsLabel')) $('roundsPillsLabel').textContent = isRace ? 'Круги:' : 'Раунды:';
    if ($('autoRaceLegend')) $('autoRaceLegend').classList.toggle('hidden', !isAuto);
    if ($('selectorTitle')) $('selectorTitle').textContent = isAuto ? 'Выберите роль (Автобой · 15)' : isRace ? `Выберите болид (${(RACE_KARTS || []).length}) и трассу (10)` : isFall ? 'Выберите облик бегуна (24)' : isRoulette ? 'Выберите облик игрока (24)' : 'Выберите персонажа (24)';
    if ($('btnRandomWeapon')) $('btnRandomWeapon').textContent = isAuto ? '🎲 Случайная роль' : isRace ? '🎲 Случайный болид' : '🎲 Случайный герой';
    if (isRace && App.renderRaceTracks) App.renderRaceTracks();
    if (App.updateAutoStatDisplays) App.updateAutoStatDisplays();
  }

  function updateRoundPills() {
    document.querySelectorAll('.round-pill').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.rounds) === state.currentRoundsTotal);
      btn.disabled = !state.isAdmin;
      btn.title = state.isAdmin ? 'Выбрать число раундов' : 'Менять число раундов может только админ';
    });
  }

  function updateReadyAndSoloButtons() {
    const btnReady = $('btnReady');
    const btnStart = $('btnStartGame');
    const btnSolo = $('btnSoloPractice');
    const waitNote = $('nonAdminWaitNote');
    const activeHumans = state.lobbyPlayers.filter(p => !p.isSpectator);
    const readyCount = activeHumans.filter(p => p.ready).length;

    if (state.isSpectator) {
      btnReady.disabled = true;
      btnReady.textContent = '👁 Вы в режиме зрителя';
      btnReady.classList.remove('ready-active');
    } else {
      btnReady.disabled = false;
      btnReady.textContent = state.isReady ? '✓ ГОТОВ (ОТМЕНА)' : '⚔ ГОТОВ';
      btnReady.classList.toggle('ready-active', state.isReady);
    }

    const canStartDirect = state.isAdmin && state.roomStatus === 'LOBBY' && (activeHumans.length + state.currentBotCount >= 2);
    const canStartBots = state.isAdmin && state.roomStatus === 'LOBBY' && activeHumans.length <= 1 && state.currentBotCount === 0;
    if (btnStart) {
      btnStart.classList.toggle('hidden', !canStartDirect);
      btnStart.textContent = `▶ НАЧАТЬ ИГРУ (${readyCount}/${activeHumans.length} готовы)`;
    }
    if (btnSolo) btnSolo.classList.toggle('hidden', !canStartBots);
    if (waitNote) waitNote.classList.toggle('hidden', state.isAdmin);
  }

  function updateSpectatorButton() {
    const btn = $('btnToggleSpectator');
    const rndBtn = $('btnRandomWeapon');
    if (rndBtn) rndBtn.disabled = state.isSpectator;
    if (state.isSpectator) {
      btn.textContent = '⚔ Хочу участвовать в битве!';
      btn.classList.add('ready-active');
    } else {
      btn.textContent = '👁️ Смотреть без участия';
      btn.classList.remove('ready-active');
    }
  }

  function sendProfile() {
    state.myName = $('inputName').value.trim();
    if (state.myName) localStorage.setItem('pencil_name', state.myName);
    App.send({
      type: 'set_profile',
      name: state.myName,
      weaponId: state.myWeaponId,
      kartId: state.myKartId,
      color: state.myColor,
      autoRoleId: state.myAutoRoleId,
      stats: state.myAutoStats
    });
  }

  function selectWeapon(weaponId, opts = {}) {
    if (state.isSpectator) return false;
    const w = WEAPONS.find(x => x.id === weaponId);
    if (!w) return false;
    state.myWeaponId = w.id;
    localStorage.setItem('pencil_weapon', w.id);
    renderWeaponCards();
    sendProfile();
    if (opts.scrollSelected) {
      const box = $('weaponsContainer');
      const activeCard = box && box.querySelector ? box.querySelector('.weapon-card.selected') : null;
      if (activeCard && typeof activeCard.scrollIntoView === 'function') {
        activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
    return true;
  }

  function selectRandomWeapon() {
    if (state.gameMode === 'autobattle') {
      return App.selectRandomAutoRole ? App.selectRandomAutoRole() : null;
    }
    if (state.gameMode === 'race') {
      return App.selectRandomRaceKart ? App.selectRandomRaceKart() : null;
    }
    if (state.isSpectator || WEAPONS.length === 0) return null;
    const pool = WEAPONS.length > 1 ? WEAPONS.filter(w => w.id !== state.myWeaponId) : WEAPONS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return selectWeapon(pick.id, { scrollSelected: true }) ? pick : null;
  }

  function renderWeaponCards() {
    const container = $('weaponsContainer');
    container.replaceChildren();
    WEAPONS.forEach(w => {
      const card = document.createElement('div');
      card.className = 'weapon-card' + (w.id === state.myWeaponId ? ' selected' : '');
      card.title = w.specialDesc || '';
      card.innerHTML = `
        <canvas width="60" height="60" class="weapon-preview"></canvas>
        <div class="weapon-info">
          <span class="weapon-badge">${w.icon} ${w.badge}</span>
          <h4 class="weapon-name">${w.name}</h4>
          <div class="weapon-desc">${w.desc}</div>
          <div class="weapon-special">⚡ [E] ${w.specialName}: <span style="font-weight:normal; color:#555;">${w.specialDesc}</span></div>
        </div>
      `;
      card.onclick = () => selectWeapon(w.id);
      container.appendChild(card);
      App.drawWeaponPreview(card.querySelector('canvas'), w.id, state.myColor);
    });
  }

  function renderRoster() {
    const list = $('rosterList');
    list.replaceChildren();
    const active = state.lobbyPlayers.filter(p => !p.isSpectator);
    const specs = state.lobbyPlayers.filter(p => p.isSpectator);
    $('lobbyCount').textContent = specs.length > 0 ? `${active.length} игр. · 👁 ${specs.length}` : `${active.length} игр.`;

    state.lobbyPlayers.forEach(p => {
      const w = WEAPONS.find(x => x.id === p.weaponId) || WEAPONS[0];
      const ar = (AUTOBATTLE_ROLES || []).find(x => x.id === p.autoRoleId);
      const rk = (RACE_KARTS || []).find(x => x.id === p.kartId) || (RACE_KARTS && RACE_KARTS[0]);
      const roleIcon = state.gameMode === 'autobattle' ? (ar ? ar.raceIcon : '❔') : state.gameMode === 'race' ? (rk ? rk.icon : '🏎️') : w.icon;
      const chip = document.createElement('div');
      chip.className = 'roster-chip' + (p.ready ? ' is-ready' : '');
      const statusStr = p.isSpectator ? '👁 Смотрит' : p.ready ? '✓ Готов' : '⏳';
      const adminStar = p.isAdmin ? '🔑 ' : '';
      chip.innerHTML = `
        <span class="roster-dot" style="background:${p.color};"></span>
        <span>${adminStar}<b>${escapeHtml(p.name || 'Без имени')}</b> ${p.id === state.myId ? '(Вы)' : ''}</span>
        <span style="color:#666;">${p.isSpectator ? '' : roleIcon} ${statusStr}</span>
      `;
      list.appendChild(chip);
    });
  }

  function syncAdminControls() {
    if (!state.isAdmin) return;
    $('adminDuration').value = String(state.currentDuration);
    if ($('adminRounds')) $('adminRounds').value = String(state.currentRoundsTotal);
    $('adminBots').value = String(state.currentBotCount);

    const list = $('adminPlayerList');
    if (!list) return;
    list.replaceChildren();
    state.lobbyPlayers.forEach(p => {
      const row = document.createElement('div');
      row.className = 'admin-player-row';
      row.innerHTML = `
        <span><b>${escapeHtml(p.name || 'Аноним')}</b> ${p.id === state.myId ? '(Вы)' : ''}</span>
        ${p.id !== state.myId ? `<button type="button" class="button danger btn-xs">Кик</button>` : ''}
      `;
      const kickBtn = row.querySelector('button');
      if (kickBtn) kickBtn.onclick = () => App.send({ type: 'admin_kick', targetId: p.id });
      list.appendChild(row);
    });
  }

  function enterLobbyMode() {
    document.body.classList.remove('in-arena');
    $('lobbyView').classList.remove('hidden');
    $('arenaView').classList.add('hidden');
    updateGameModeUI();
    updateRoundPills();
    updateReadyAndSoloButtons();
    updateSpectatorButton();
  }

  function enterArenaMode() {
    const isArena = state.gameMode === 'arena';
    const isRace = state.gameMode === 'race';
    document.body.classList.add('in-arena');
    $('lobbyView').classList.add('hidden');
    $('arenaView').classList.remove('hidden');
    $('hudSpectatorBadge').classList.toggle('hidden', !state.isSpectator);
    $('btnArenaExitSpec').classList.toggle('hidden', !state.isSpectator && !state.isAdmin);
    $('hudBottom').classList.toggle('hidden', state.isSpectator || !isArena);
    if ($('raceHudBar')) $('raceHudBar').classList.toggle('hidden', state.isSpectator || !isRace);
    if ($('miniBoard')) $('miniBoard').classList.toggle('hidden', !isArena);
    if ($('hudLastWarning')) $('hudLastWarning').classList.toggle('hidden', !isArena);
    updateRoundHudBadge();
    if (App.touchState.enabled && !state.isSpectator && isArena) $('touchLayer').classList.remove('hidden');
    else $('touchLayer').classList.add('hidden');
    if (isArena) App.buildUpgradeBar();
  }

  Object.assign(App, {
    updateRoundHudBadge, updateGameModeUI, updateRoundPills, updateReadyAndSoloButtons, updateSpectatorButton,
    sendProfile, selectWeapon, selectRandomWeapon,
    renderWeaponCards, renderRoster, syncAdminControls,
    enterLobbyMode, enterArenaMode
  });
})();
