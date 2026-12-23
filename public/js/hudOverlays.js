(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, formatTime, Shared } = App;
  const { GAME_MODES_BY_ID } = Shared;

  function updateHudFromSnapshot(snap) {
    if (!snap) return;
    App.updateRoundHudBadge();
    const modeId = snap.mode || state.gameMode;
    const isAuto = modeId === 'autobattle';
    const timedVal = (typeof snap.phaseLeft === 'number' && Number.isFinite(snap.phaseLeft))
      ? snap.phaseLeft
      : ((typeof snap.phaseTimer === 'number' && Number.isFinite(snap.phaseTimer)) ? snap.phaseTimer : null);
    const isTimedPhase = timedVal !== null && !(typeof snap.timeLeft === 'number' && Number.isFinite(snap.timeLeft) && snap.timeLeft > 0);
    const driver = App.getModeDriver && App.getModeDriver(modeId);
    const timerEl = $('hudTimer');
    if (timerEl) {
      if (driver && driver.formatHudTimer) {
        timerEl.textContent = driver.formatHudTimer(snap);
        const hVal = driver.isHudTimerHot ? driver.isHudTimerHot(snap) : (timedVal !== null ? timedVal <= 3 : (snap.timeLeft || 0) <= 5);
        timerEl.classList.toggle('hot', Boolean(hVal));
      } else {
        const rawVal = isAuto ? (snap.roundTimeLeft || 0) : (snap.timeLeft || 0);
        const safeRaw = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
        timerEl.textContent = isTimedPhase ? `${Math.max(0, Math.ceil(timedVal))}с` : formatTime(safeRaw);
        timerEl.classList.toggle('hot', Boolean((isTimedPhase && timedVal <= 3) || (!isAuto && !isTimedPhase && (snap.hotTime || snap.phase === 'OVERTIME' || safeRaw <= 5))));
      }
    }
    if (driver && driver.updateHud) driver.updateHud(snap, $('modeHudBar'));
  }

  function showCountdown(left) {
    const driver = App.getModeDriver && App.getModeDriver(state.gameMode);
    if (driver && driver.renderCountdownHtml) {
      $('overlayBox').innerHTML = driver.renderCountdownHtml(left);
      $('overlay').classList.remove('hidden');
      return;
    }
    const meta = (GAME_MODES_BY_ID && GAME_MODES_BY_ID[state.gameMode]) || {};
    const cd = meta.countdown || { emoji: '  ', goText: 'БОЙ!', tipHtml: '' };
    const roundTitle = state.currentRoundsTotal > 1
      ? `<div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">${meta.icon || ''} ${meta.name || ''} · ${meta.id === 'fps' ? `До ${state.currentRoundsTotal} побед` : `Раунд ${state.currentRound}/${state.currentRoundsTotal}`}</div>`
      : '';
    $('overlayBox').innerHTML = `
      ${roundTitle}
      <div style="font-size:34px; margin-bottom:6px;">${cd.emoji}</div>
      <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : cd.goText}</div>
      <p style="margin:8px 0 0; color:#666;">${cd.tipHtml}</p>
    `;
    $('overlay').classList.remove('hidden');
  }

  function showIntermission(data) {
    const modeId = (data && data.mode) || state.gameMode;
    const driver = App.getModeDriver && App.getModeDriver(modeId);
    if (driver && driver.renderIntermissionHtml) {
      $('overlayBox').innerHTML = driver.renderIntermissionHtml(data);
      $('overlay').classList.remove('hidden');
    }
  }

  function showGameOver(result) {
    if (!result || !result.loser) return;
    const modeId = result.mode || state.gameMode;
    const driver = App.getModeDriver && App.getModeDriver(modeId);
    if (driver && driver.renderGameOverHtml) {
      $('overlayBox').innerHTML = driver.renderGameOverHtml(result);
      $('overlay').classList.remove('hidden');
      const btn = $('btnPlayAgain');
      if (btn) {
        const baseLbl = btn.dataset.baseLabel || btn.textContent || 'В единое лобби';
        btn.dataset.baseLabel = baseLbl;
        const left = Number(result.autoResetLeft || 0);
        if (left > 0) btn.textContent = `${baseLbl} (${left}с)`;
        btn.onclick = () => {
          if (state.ws && state.ws.readyState === 1) App.send({ type: 'return_to_lobby' });
          else { hideOverlay(); App.enterLobbyMode(); if (App.connect) App.connect(); }
        };
      }
      const cp = $('btnCopyVerdict');
      if (cp) cp.onclick = () => {
        const txt = cp.dataset.copy || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => { cp.textContent = 'Скопировано!'; }).catch(() => {});
        }
      };
    }
  }

  function updateGameOverTimer(left) {
    const btn = $('btnPlayAgain');
    if (!btn) return;
    const baseLbl = btn.dataset.baseLabel || btn.textContent || 'В единое лобби';
    btn.dataset.baseLabel = baseLbl;
    const s = Math.max(0, Math.ceil(Number(left) || 0));
    btn.textContent = s > 0 ? `${baseLbl} (${s}с)` : baseLbl;
  }

  function hideOverlay() {
    $('overlay').classList.add('hidden');
  }

  Object.assign(App, { updateHudFromSnapshot, showCountdown, showIntermission, showGameOver, updateGameOverTimer, hideOverlay });
})();
