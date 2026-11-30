(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, remoteInterp, particles, escapeHtml, formatTime, SoundFX, Shared } = App;
  const { ARENA } = Shared;

  function getWsUrl() {
    const custom = localStorage.getItem('pencil_server_url');
    if (custom) return custom.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }

  function send(msg) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify(msg));
    }
  }

  function handleMessage(msg) {
    switch (msg.type) {
      case 'handshake':
        state.myId = msg.playerId;
        state.roomStatus = msg.status;
        state.gameMode = msg.gameMode || 'arena';
        state.raceTrackId = msg.raceTrackId || 'random';
        state.currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        state.currentRoundsTotal = msg.roundsTotal || 1;
        state.currentRound = msg.currentRound || 1;
        state.currentBotCount = msg.botCount || 0;
        state.isSpectator = Boolean(msg.isSpectator);
        if (msg.autoRoleId !== undefined) state.myAutoRoleId = msg.autoRoleId;
        if (!localStorage.getItem('pencil_kart') && msg.defaultKartId) state.myKartId = msg.defaultKartId;
        if (!Shared.normalizeHexColor(localStorage.getItem('pencil_color')) && msg.defaultColor) state.myColor = msg.defaultColor;
        if (msg.track) state.raceTrack = msg.track;
        if (msg.course) state.fallCourse = msg.course;
        if (msg.course) state.fallCourse = msg.course;
        App.renderColorSwatches();
        App.renderWeaponCards();
        if (App.renderAutoRoleCards) App.renderAutoRoleCards();
        if (App.renderRaceKarts) App.renderRaceKarts();
        if (App.renderRaceTracks) App.renderRaceTracks();
        App.updateGameModeUI();
        App.updateRoundPills();
        App.updateSpectatorButton();
        App.syncAdminControls();

        if (msg.map) App.applyArenaMap(msg.map);
        if (state.roomStatus === 'PLAYING') { state.latestSnap = msg.snapshot; App.enterArenaMode(); }
        else if (state.roomStatus === 'INTERMISSION' && msg.intermission) { App.enterArenaMode(); App.showIntermission(msg.intermission); }
        else if (state.roomStatus === 'GAME_OVER' && msg.result) { App.enterArenaMode(); App.showGameOver(msg.result); }
        else App.enterLobbyMode();
        break;

      case 'lobby_state': {
        state.roomStatus = msg.status;
        if (msg.gameMode && msg.gameMode !== state.gameMode) {
          state.gameMode = msg.gameMode;
          if (App.resetPaperCache) App.resetPaperCache();
        }
        if (msg.raceTrackId) state.raceTrackId = msg.raceTrackId;
        state.currentDuration = msg.duration || ARENA.DEFAULT_DURATION;
        state.currentRoundsTotal = msg.roundsTotal || 1;
        state.currentBotCount = msg.botCount || 0;
        state.lobbyPlayers = msg.players || [];

        const me = state.lobbyPlayers.find(p => p.id === state.myId);
        if (me) {
          state.isReady = me.ready;
          state.isSpectator = me.isSpectator;
          if (me.autoRoleId !== undefined) state.myAutoRoleId = me.autoRoleId;
          if (me.stats) state.myAutoStats = { ...me.stats };
        }
        App.updateGameModeUI();
        if (App.renderAutoRoleCards) App.renderAutoRoleCards();
        if (App.renderRaceTracks) App.renderRaceTracks();
        App.updateRoundPills(); App.updateReadyAndSoloButtons(); App.updateSpectatorButton();
        App.renderRoster(); App.syncAdminControls();

        if ($('durationPill')) {
          const lapOrRoundLabel = state.gameMode === 'race'
            ? ` · ${state.currentRoundsTotal} круга`
            : state.gameMode === 'arena' && state.currentRoundsTotal > 1 ? ` · ${state.currentRoundsTotal} раунда` : '';
          const botLabel = state.currentBotCount > 0 ? ` · +${state.currentBotCount} бот` : '';
          $('durationPill').textContent = `⏱ ${formatTime(state.currentDuration)}${lapOrRoundLabel}${botLabel}`;
        }
        if (state.roomStatus === 'LOBBY' && !$('toastBanner').dataset.sticky) $('toastBanner').classList.add('hidden');
        break;
      }

      case 'match_countdown':
        state.roomStatus = 'COUNTDOWN';
        if (msg.mode) state.gameMode = msg.mode;
        if (msg.track) { state.raceTrack = msg.track; if (App.resetRaceTrackCache) App.resetRaceTrackCache(); }
        if (msg.course) { state.fallCourse = msg.course; state.fallCamera.x = 0; }
        state.currentRound = msg.round || 1;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        state.lastResult = null; state.lastIntermissionData = null; state.localPred = null;
        remoteInterp.clear(); particles.length = 0;
        if (msg.map) App.applyArenaMap(msg.map);
        if (state.gameMode === 'race' && state.raceTrack) {
          const meP = (msg.participants || []).find(p => p.id === state.myId) || {};
          const sf = state.raceTrack.samples && state.raceTrack.samples[0];
          const tilt = App.RACE_TILT || 0.58;
          if (sf) { state.raceCamera.x = Math.max(-50, sf.x - 560); state.raceCamera.y = Math.max(-50, sf.y - Math.round(360 / tilt)); }
          void meP;
        }
        if (state.gameMode === 'fallguys' && msg.spectatorIds) {
          state.isSpectator = msg.spectatorIds.includes(state.myId);
        } else {
          state.isSpectator = (msg.spectatorIds || []).includes(state.myId) || state.isSpectator;
        }
        App.enterArenaMode(); App.showCountdown(msg.left);
        break;

      case 'countdown_tick':
        state.currentRound = msg.round || state.currentRound;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        App.showCountdown(msg.left);
        break;

      case 'match_started':
        state.roomStatus = 'PLAYING';
        if (msg.mode) state.gameMode = msg.mode;
        if (msg.track) state.raceTrack = msg.track;
        if (msg.course) state.fallCourse = msg.course;
        if (msg.course) state.fallCourse = msg.course;
        state.currentRound = msg.round || state.currentRound;
        state.currentRoundsTotal = msg.roundsTotal || state.currentRoundsTotal;
        if (msg.map) App.applyArenaMap(msg.map);
        state.latestSnap = msg.snapshot;
        App.hideOverlay();
        if (state.gameMode === 'arena') App.buildUpgradeBar();
        App.updateHudFromSnapshot(state.latestSnap);
        break;

      case 'tick':
        state.roomStatus = 'PLAYING';
        state.latestSnap = msg.snapshot;
        if (state.latestSnap.round) state.currentRound = state.latestSnap.round;
        if (state.latestSnap.roundsTotal) state.currentRoundsTotal = state.latestSnap.roundsTotal;
        App.processServerEvents(state.latestSnap);
        App.updateHudFromSnapshot(state.latestSnap);
        break;

      case 'round_intermission':
        state.roomStatus = 'INTERMISSION';
        state.lastIntermissionData = msg; state.localPred = null;
        App.showIntermission(msg);
        break;

      case 'intermission_tick':
        if (state.lastIntermissionData) {
          state.lastIntermissionData.left = msg.left;
          const el = $('intermissionTimer');
          if (el) el.textContent = msg.left;
        }
        break;

      case 'game_over':
        state.roomStatus = 'GAME_OVER';
        state.lastResult = msg.result;
        SoundFX.finish();
        App.showGameOver(msg.result);
        break;

      case 'reset_lobby':
        state.roomStatus = 'LOBBY';
        state.isReady = false; state.isSpectator = false;
        state.latestSnap = null; state.localPred = null; state.lastResult = null; state.lastIntermissionData = null; state.fallCourse = null;
        App.hideOverlay(); App.enterLobbyMode();
        if (msg.notice) {
          $('toastBanner').classList.remove('hidden');
          $('toastBanner').textContent = msg.notice;
          setTimeout(() => $('toastBanner').classList.add('hidden'), 3200);
        }
        break;

      case 'kicked':
        state.isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;">🚫</div><h2 style="color:#dc2626; margin:8px 0;">Отключено</h2><p>${escapeHtml(msg.reason || 'Вы были удалены из комнаты.')}</p>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'room_full':
        state.isKicked = true;
        $('overlayBox').innerHTML = `<div style="font-size:36px;">🔒</div><h2>Комната заполнена</h2><p>Достигнут лимит игроков.</p>`;
        $('overlay').classList.remove('hidden');
        break;

      case 'admin_ok':
        state.isAdmin = true;
        $('adminLoginForm').classList.add('hidden');
        $('adminControls').classList.remove('hidden');
        $('btnOpenAdmin').textContent = '★ Админ';
        $('btnOpenAdmin').classList.add('ready-active');
        App.updateGameModeUI();
        App.updateRoundPills();
        App.updateReadyAndSoloButtons();
        App.renderRoster();
        App.syncAdminControls();
        break;

      case 'admin_fail':
        alert('Неверный логин или пароль');
        break;
    }
  }

  function connect() {
    state.ws = new WebSocket(getWsUrl());
    state.ws.onopen = () => {
      if (state.myName) {
        send({
          type: 'set_profile', name: state.myName, weaponId: state.myWeaponId,
          kartId: state.myKartId, color: state.myColor, autoRoleId: state.myAutoRoleId, stats: state.myAutoStats
        });
      }
    };
    state.ws.onmessage = evt => {
      let msg;
      try { msg = JSON.parse(evt.data); } catch { return; }
      handleMessage(msg);
    };
    state.ws.onclose = () => { if (!state.isKicked) setTimeout(connect, 1800); };
  }

  App.send = send;
  App.connect = connect;
})();
