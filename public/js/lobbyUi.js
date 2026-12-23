(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, Shared } = App;
  const { WEAPONS, AUTOBATTLE_ROLES, RACE_KARTS, MK_FIGHTERS, GAME_MODES, GAME_MODES_BY_ID } = Shared;

  function renderModeCards() {
    const wrap = $('modeCards');
    if (!wrap || wrap.dataset.rendered) return;
    wrap.dataset.rendered = '1';
    wrap.innerHTML = (GAME_MODES || []).map(m => `
      <button type="button" class="mode-card" data-mode="${m.id}">
        <span class="mode-icon">${App.sketchIconSvg ? App.sketchIconSvg(m.id, 20) : escapeHtml(m.icon || '')}</span>
        <span class="mode-body">
          <span class="mode-name">${escapeHtml(m.name)} <small class="mode-tag">${escapeHtml(m.tag)}</small></span>
          <span class="mode-desc">${escapeHtml(m.desc)}</span>
        </span>
      </button>`).join('');
  }

  function updateRoundHudBadge() {
    const badge = $('hudRoundBadge');
    if (!badge) return;
    const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
    const txt = (driver && driver.getRoundBadge) ? driver.getRoundBadge(state.latestSnap, state) : '';
    badge.textContent = txt || '';
    badge.classList.toggle('hidden', !txt);
  }

  function getEffectiveModeMeta(mode) {
    const isFps = typeof mode === 'string' && mode.startsWith('fps');
    const subId = isFps ? (mode !== 'fps' ? mode : (state.fpsSubMode || 'fps')) : mode;
    return (GAME_MODES_BY_ID && GAME_MODES_BY_ID[subId]) || (GAME_MODES_BY_ID && GAME_MODES_BY_ID[mode]) || GAME_MODES[0];
  }

  function updateGameModeUI() {
    renderModeCards();
    const mode = state.gameMode;
    const isFps = typeof mode === 'string' && mode.startsWith('fps');
    const meta = getEffectiveModeMeta(mode);

    document.querySelectorAll('.mode-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === (isFps ? 'fps' : mode));
      btn.disabled = !state.isAdmin;
      btn.title = state.isAdmin ? 'Переключить режим игры' : 'Режим игры выбирает только админ';
    });

    const hint = $('modeAdminHint');
    if (hint) {
      hint.classList.toggle('is-admin', state.isAdmin);
      hint.textContent = state.isAdmin ? 'Вы организатор — выбирайте режим и стартуйте!' : 'Режим и старт выбирает админ';
    }
    if ($('subTitle')) $('subTitle').innerHTML = meta.subTitleHtml || '';

    const ch = $('modeControlsHint');
    if (ch) {
      ch.classList.toggle('hidden', !meta.controlsHint || meta.controlsHint.length === 0);
      ch.innerHTML = (meta.controlsHint || []).map(line => `<div>${line}</div>`).join('');
    }
    if ($('autoStatsBox')) $('autoStatsBox').classList.toggle('hidden', mode !== 'autobattle');
    if ($('weaponsContainer')) $('weaponsContainer').classList.toggle('hidden', meta.lobbySelector !== 'weapons');
    if ($('autoRolesContainer')) $('autoRolesContainer').classList.toggle('hidden', meta.lobbySelector !== 'autoRoles');
    if ($('raceKartsContainer')) $('raceKartsContainer').classList.toggle('hidden', meta.lobbySelector !== 'raceKarts');
    if ($('mkFightersContainer')) $('mkFightersContainer').classList.toggle('hidden', meta.lobbySelector !== 'mkFighters');
    if ($('raceTrackPickerWrap')) $('raceTrackPickerWrap').classList.toggle('hidden', mode !== 'race');
    const isFpsLine = typeof mode === 'string' && mode.startsWith('fps');
    if ($('fpsMapPickerWrap')) $('fpsMapPickerWrap').classList.toggle('hidden', !isFpsLine);
    if ($('marbleOptsWrap')) $('marbleOptsWrap').classList.toggle('hidden', mode !== 'marble_race');
    if ($('liarsOptsWrap')) $('liarsOptsWrap').classList.toggle('hidden', mode !== 'liars_bar');
    if ($('btnLiarsFirstDeath') && $('btnLiarsClassic')) {
      const cl = Boolean(state.liarsClassic);
      $('btnLiarsFirstDeath').classList.toggle('active', !cl);
      $('btnLiarsClassic').classList.toggle('active', cl);
      $('btnLiarsFirstDeath').disabled = !state.isAdmin;
      $('btnLiarsClassic').disabled = !state.isAdmin;
      if ($('liarsAdminNote')) $('liarsAdminNote').textContent = state.isAdmin ? '— выберите режим' : '— выбирает админ';
      $('btnLiarsFirstDeath').onclick = () => { if (state.isAdmin) App.send({ type: 'set_liars_classic', enabled: false }); };
      $('btnLiarsClassic').onclick = () => { if (state.isAdmin) App.send({ type: 'set_liars_classic', enabled: true }); };
    }
    if ($('btnMarbleSkillsOn') && $('btnMarbleSkillsOff')) {
      const on = state.marbleSkills !== false;
      $('btnMarbleSkillsOn').classList.toggle('active', on);
      $('btnMarbleSkillsOff').classList.toggle('active', !on);
      $('btnMarbleSkillsOn').disabled = !state.isAdmin;
      $('btnMarbleSkillsOff').disabled = !state.isAdmin;
      if ($('marbleAdminNote')) $('marbleAdminNote').textContent = state.isAdmin ? '— выберите режим' : '— выбирает админ';
      $('btnMarbleSkillsOn').onclick = () => { if (state.isAdmin) App.send({ type: 'set_marble_skills', enabled: true }); };
      $('btnMarbleSkillsOff').onclick = () => { if (state.isAdmin) App.send({ type: 'set_marble_skills', enabled: false }); };
    }
    if ($('btnRandomTrack')) $('btnRandomTrack').classList.toggle('hidden', mode !== 'race' || !state.isAdmin);
    if ($('raceTrackAdminNote')) $('raceTrackAdminNote').textContent = state.isAdmin ? '— нажмите на карту' : '— выбирает админ';
    if ($('fpsMapAdminNote')) $('fpsMapAdminNote').textContent = state.isAdmin ? '— нажмите на карту' : '— выбирает админ';
    if ($('lobbyRoundsGroup')) $('lobbyRoundsGroup').classList.toggle('hidden', !meta.roundsRange);
    if ($('roundsPillsLabel')) $('roundsPillsLabel').textContent = meta.roundsLabel || 'Раунды:';
    if ($('autoRaceLegend')) $('autoRaceLegend').classList.toggle('hidden', mode !== 'autobattle');
    if ($('selectorTitle')) $('selectorTitle').textContent = meta.selectorTitle || '';
    if ($('btnRandomWeapon')) $('btnRandomWeapon').textContent = meta.randomBtnText || ' Случайный выбор';
    if (mode === 'race' && App.renderRaceTracks) App.renderRaceTracks();
    if (mode === 'mk_fight' && App.renderMkFighters) App.renderMkFighters();
    if (isFps && App.renderFpsMaps) App.renderFpsMaps();
    if (App.updateAutoStatDisplays) App.updateAutoStatDisplays();
  }

  function updateRoundPills() {
    const meta = getEffectiveModeMeta(state.gameMode);
    const rng = meta.roundsRange || [1, 3];
    document.querySelectorAll('.round-pill').forEach(btn => {
      const r = Number(btn.dataset.rounds);
      btn.classList.toggle('hidden', r < rng[0] || r > rng[1]);
      btn.classList.toggle('active', r === state.currentRoundsTotal);
      btn.disabled = !state.isAdmin;
      btn.title = state.isAdmin ? 'Выбрать число раундов' : 'Менять число раундов может только админ';
    });
  }

  function updateReadyAndSoloButtons() {
    const btnReady = $('btnReady'), btnStart = $('btnStartGame'), btnSolo = $('btnSoloPractice'), waitNote = $('nonAdminWaitNote');
    const activeHumans = state.lobbyPlayers.filter(p => !p.isSpectator);
    const readyCount = activeHumans.filter(p => p.ready).length;
    if (state.isSpectator) {
      btnReady.disabled = true; btnReady.textContent = ' Вы в режиме зрителя'; btnReady.classList.remove('ready-active');
    } else {
      btnReady.disabled = false; btnReady.textContent = state.isReady ? '[OK] ГОТОВ (ОТМЕНА)' : ' ГОТОВ'; btnReady.classList.toggle('ready-active', state.isReady);
    }
    const canStartDirect = state.isAdmin && state.roomStatus === 'LOBBY' && (activeHumans.length + state.currentBotCount >= 2);
    const canStartBots = state.isAdmin && state.roomStatus === 'LOBBY' && activeHumans.length <= 1 && state.currentBotCount === 0;
    if (btnStart) { btnStart.classList.toggle('hidden', !canStartDirect); btnStart.textContent = `> НАЧАТЬ ИГРУ (${readyCount}/${activeHumans.length} готовы)`; }
    if (btnSolo) btnSolo.classList.toggle('hidden', !canStartBots);
    if (waitNote) waitNote.classList.toggle('hidden', state.isAdmin);
  }

  function updateSpectatorButton() {
    const btn = $('btnToggleSpectator'), rndBtn = $('btnRandomWeapon');
    if (rndBtn) rndBtn.disabled = state.isSpectator;
    btn.textContent = state.isSpectator ? ' Хочу участвовать в битве!' : ' Смотреть без участия';
    btn.classList.toggle('ready-active', state.isSpectator);
  }

  function sendProfile() {
    state.myName = $('inputName').value.trim();
    if (state.myName) localStorage.setItem('pencil_name', state.myName);
    App.send({
      type: 'set_profile', name: state.myName, weaponId: state.myWeaponId,
      kartId: state.myKartId, mkFighterId: state.myMkFighterId, fpsSkinId: state.myFpsSkinId, color: state.myColor, autoRoleId: state.myAutoRoleId, stats: state.myAutoStats
    });
  }

  function selectRandomWeapon() {
    if (state.gameMode === 'autobattle') return App.selectRandomAutoRole ? App.selectRandomAutoRole() : null;
    if (state.gameMode === 'race') return App.selectRandomRaceKart ? App.selectRandomRaceKart() : null;
    if (state.gameMode === 'mk_fight') return App.selectRandomMkFighter ? App.selectRandomMkFighter() : null;
    const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode];
    if (meta && meta.lobbySelector === 'none') {
      if (App.applySelectedColor && App.randomInkHex) App.applySelectedColor(App.randomInkHex(), { sendNow: true, syncInput: true });
      return null;
    }
    if (state.isSpectator || WEAPONS.length === 0) return null;
    const pool = WEAPONS.length > 1 ? WEAPONS.filter(w => w.id !== state.myWeaponId) : WEAPONS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return App.selectWeapon(pick.id, { scrollSelected: true }) ? pick : null;
  }

  function renderRoster() {
    const list = $('rosterList');
    list.replaceChildren();
    const active = state.lobbyPlayers.filter(p => !p.isSpectator), specs = state.lobbyPlayers.filter(p => p.isSpectator);
    $('lobbyCount').textContent = specs.length > 0 ? `${active.length} игр. ·  ${specs.length}` : `${active.length} игр.`;
    state.lobbyPlayers.forEach(p => {
      const w = WEAPONS.find(x => x.id === p.weaponId) || WEAPONS[0];
      const ar = (AUTOBATTLE_ROLES || []).find(x => x.id === p.autoRoleId);
      const rk = (RACE_KARTS || []).find(x => x.id === p.kartId) || (RACE_KARTS && RACE_KARTS[0]);
      const mkf = (MK_FIGHTERS || []).find(x => x.id === p.mkFighterId) || (MK_FIGHTERS && MK_FIGHTERS[0]);
      const roleIcon = state.gameMode === 'autobattle' ? (ar ? ar.raceIcon : '?')
        : state.gameMode === 'race' ? (rk ? rk.icon : '')
        : state.gameMode === 'mk_fight' ? (mkf ? `[${mkf.name}]` : '')
        : w.icon;
      const chip = document.createElement('div');
      chip.className = 'roster-chip' + (p.ready ? ' is-ready' : '');
      const safeCol = App.safeColor ? App.safeColor(p.color) : escapeHtml(p.color);
      chip.innerHTML = `<span class="roster-dot" style="background:${safeCol};"></span><span>${p.isAdmin ? '[А] ' : ''}<b>${escapeHtml(p.name || 'Без имени')}</b> ${p.id === state.myId ? '(Вы)' : ''}</span><span style="color:#666;">${p.isSpectator ? '' : roleIcon} ${p.isSpectator ? ' Смотрит' : p.ready ? '[OK] Готов' : ''}</span>`;
      list.appendChild(chip);
    });
  }

  function syncAdminControls() {
    if (!state.isAdmin) return;
    const meta = GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode];
    $('adminDuration').value = String(state.currentDuration);
    $('adminDuration').disabled = Boolean(meta && meta.defaultRounds && !meta.roundsRange);
    if ($('adminRounds')) {
      $('adminRounds').disabled = !(meta && meta.roundsRange);
      if (meta && meta.roundsRange) $('adminRounds').value = String(state.currentRoundsTotal);
    }
    $('adminBots').value = String(state.currentBotCount);
    const list = $('adminPlayerList');
    if (!list) return;
    list.replaceChildren();
    state.lobbyPlayers.forEach(p => {
      const row = document.createElement('div');
      row.className = 'admin-player-row';
      row.innerHTML = `<span><b>${escapeHtml(p.name || 'Аноним')}</b> ${p.id === state.myId ? '(Вы)' : ''}</span>${p.id !== state.myId ? '<button type="button" class="button danger btn-xs">Кик</button>' : ''}`;
      const kickBtn = row.querySelector('button');
      if (kickBtn) kickBtn.onclick = () => App.send({ type: 'admin_kick', targetId: p.id });
      list.appendChild(row);
    });
  }

  function enterLobbyMode() {
    document.body.classList.remove('in-arena');
    $('lobbyView').classList.remove('hidden');
    $('arenaView').classList.add('hidden');
    if (App.syncTouchLayer) App.syncTouchLayer();
    updateGameModeUI(); updateRoundPills(); updateReadyAndSoloButtons(); updateSpectatorButton();
  }

  function enterArenaMode() {
    const meta = (GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode]) || GAME_MODES[0];
    const hudCfg = meta.hud || {};
    const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
    document.body.classList.add('in-arena');
    $('lobbyView').classList.add('hidden');
    $('arenaView').classList.remove('hidden');
    $('hudSpectatorBadge').classList.toggle('hidden', !state.isSpectator);
    $('btnArenaExitSpec').classList.toggle('hidden', !state.isSpectator && !state.isAdmin);
    $('hudBottom').classList.toggle('hidden', state.isSpectator || hudCfg.bottomBar !== 'hudBottom');
    if ($('raceHudBar')) $('raceHudBar').classList.toggle('hidden', state.isSpectator || hudCfg.bottomBar !== 'raceHudBar');
    if ($('modeHudBar')) {
      const useDyn = hudCfg.bottomBar === 'modeHudBar' && (!state.isSpectator || state.gameMode === 'mk_fight');
      $('modeHudBar').classList.toggle('hidden', !useDyn);
      if (useDyn && driver && driver.mountHud) driver.mountHud($('modeHudBar'));
      else $('modeHudBar').replaceChildren();
    }
    if ($('miniBoard')) $('miniBoard').classList.toggle('hidden', !hudCfg.showMiniBoard);
    if ($('hudLastWarning')) $('hudLastWarning').classList.toggle('hidden', !hudCfg.showLeaderBar);
    updateRoundHudBadge();
    if (App.syncTouchLayer) App.syncTouchLayer();
    else {
      if (App.touchState.enabled && !state.isSpectator && hudCfg.allowTouchLayer) $('touchLayer').classList.remove('hidden');
      else $('touchLayer').classList.add('hidden');
    }
    if (state.gameMode === 'arena' && App.buildUpgradeBar) App.buildUpgradeBar();
  }

  Object.assign(App, {
    renderModeCards, updateRoundHudBadge, updateGameModeUI, updateRoundPills,
    updateReadyAndSoloButtons, updateSpectatorButton, sendProfile, selectRandomWeapon,
    renderRoster, syncAdminControls, enterLobbyMode, enterArenaMode
  });
})();
