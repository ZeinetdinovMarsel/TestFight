(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, ctx, state, escapeHtml, Shared, registerMode, renderVerdictShell, buildStandingsTable } = App;
  const { RACE_ITEMS, RACE_KARTS, clamp } = Shared;

  registerMode('race', {
    onMessage(msg) {
      if (msg.track) {
        state.raceTrack = msg.track;
        if (App.resetRaceTrackCache) App.resetRaceTrackCache();
        if (msg.type === 'match_countdown' && msg.track.samples && msg.track.samples[0]) {
          const sf = msg.track.samples[0], tilt = App.RACE_TILT || 0.58;
          state.raceCamera.x = Math.max(-50, sf.x - 560);
          state.raceCamera.y = Math.max(-50, sf.y - Math.round(360 / tilt));
        }
      }
    },
    sendInput(now, mx, my, { keys, touchState: ts }) {
      const gasTouch = ts && ts.gasHeld ? 1 : (ts && ts.brakeHeld ? -1 : 0);
      const stickGas = my < -0.25 ? 1 : (my > 0.35 ? -1 : 0);
      const throttle = (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : ((keys.has('KeyS') || keys.has('ArrowDown')) ? -1 : (gasTouch || stickGas));
      const steer = (keys.has('KeyD') || keys.has('ArrowRight')) ? 1 : ((keys.has('KeyA') || keys.has('ArrowLeft')) ? -1 : clamp(mx, -1, 1));
      const drift = keys.has('Space') || Boolean(state.pendingDash) || Boolean(ts && ts.dashHeld);
      const nitro = keys.has('ShiftLeft') || keys.has('ShiftRight') || Boolean(ts && ts.reflectHeld);
      const useItem = Boolean(state.pendingItem || state.pendingSpecial);
      const useSkill = Boolean(state.pendingKartSkill || state.pendingReflect);
      state.raceBraking = throttle < 0;
      const sig = `r:${throttle}:${steer.toFixed(2)}:${drift ? 1 : 0}:${nitro ? 1 : 0}`;
      if (useItem || useSkill || state.pendingDash || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({ type: 'input', throttle, steer, drift, nitro, useItem, useSkill });
        state.pendingItem = false; state.pendingKartSkill = false;
        state.pendingDash = false; state.pendingSpecial = false; state.pendingReflect = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    },
    drawScene(dt, nowSec, snap) {
      const meRace = snap && snap.racers && snap.racers.find(r => r.id === state.myId);
      if (state.roomStatus === 'PLAYING' && !state.isSpectator && meRace) {
        if (App.updateRaceAudio) App.updateRaceAudio(meRace, !!state.raceBraking);
      } else if (App.stopRaceAudio) App.stopRaceAudio();
      const mapW = state.currentMap.w || 1120, mapH = state.currentMap.h || 680;
      ctx.fillStyle = (state.raceTrack && state.raceTrack.palette && state.raceTrack.palette.desk) || '#fffdf4';
      ctx.fillRect(0, 0, mapW, mapH);
      if (App.drawRaceScene) App.drawRaceScene(dt, nowSec);
    },
    onKeyDown(e) {
      if (e.code === 'Space') { e.preventDefault(); return true; }
      if (e.code === 'KeyE') { e.preventDefault(); state.pendingItem = true; return true; }
      if (e.code === 'KeyQ') { e.preventDefault(); state.pendingKartSkill = true; return true; }
      return false;
    },
    onCanvasClick() { state.pendingItem = true; },
    getRoundBadge() { return `Кругов: ${state.currentRoundsTotal || 2}`; },
    updateHud(snap) {
      const racers = snap.racers || [];
      const me = racers.find(r => r.id === state.myId) || racers[0];
      if ($('hudPhaseBadge')) {
        if (snap.finishCountdown !== null && snap.finishCountdown !== undefined) {
          $('hudPhaseBadge').textContent = ` ФИНИШ ЧЕРЕЗ ${snap.finishCountdown}с!`;
          $('hudPhaseBadge').classList.remove('hidden');
        } else $('hudPhaseBadge').classList.add('hidden');
      }
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? ` #${me.place}/${racers.length} ·  ${me.coins || 0}/10` : ' Гонка';
      if (me && !state.isSpectator) {
        if ($('racePlacePill')) $('racePlacePill').textContent = ` #${me.place} / ${racers.length}`;
        if ($('raceLapPill')) $('raceLapPill').textContent = ` Круг ${me.lap}/${snap.lapsTotal}`;
        if ($('raceSpeedPill')) $('raceSpeedPill').textContent = `${Math.round(Math.abs(me.speed) * 0.55)} км/ч ·  ${me.coins || 0}`;
        const evEl = $('raceEventPill');
        if (evEl) {
          const te = snap.trackEvent, lbl = (te && (te.banner || te.badge)) || '';
          evEl.textContent = lbl; evEl.classList.toggle('hidden', !lbl);
          evEl.style.background = te && te.banner ? '#fef08a' : '';
        }
        if ($('raceNitroFill')) $('raceNitroFill').style.width = `${clamp(me.nitro, 0, 100)}%`;
        if ($('raceDriftTag')) $('raceDriftTag').textContent = me.driftLevel === 3 ? ' УЛЬТРА' : me.driftLevel === 2 ? ' СУПЕР' : me.driftLevel === 1 ? ' ТУРБО' : me.slipstream ? ' СЛИПСТРИМ' : '';
        const itDef = me.item && RACE_ITEMS ? RACE_ITEMS[me.item] : null;
        if ($('raceItemLabel')) $('raceItemLabel').textContent = itDef ? itDef.name : '—';
        if ($('raceItemChip')) $('raceItemChip').classList.toggle('ready', Boolean(itDef));
        const skReady = (me.skillCd || 0) <= 0.05;
        if ($('raceSkillFill')) $('raceSkillFill').style.width = `${skReady ? 100 : clamp(1 - me.skillCd / Math.max(1, me.skillMaxCd), 0, 1) * 100}%`;
        if ($('raceSkillLabel')) $('raceSkillLabel').textContent = skReady ? '[!] [OK]' : `${me.skillCd.toFixed(1)}с`;
        if ($('raceSkillChip')) $('raceSkillChip').classList.toggle('ready', skReady);
      }
    },
    renderCountdownHtml(left) {
      return `
        <div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;"> Гонка · ${state.currentRoundsTotal} круга</div>
        <div style="font-size:34px; margin-bottom:6px;">  </div>
        <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : 'СТАРТ!'}</div>
        <p style="margin:8px 0 0; color:#666;"><b>WASD</b> руль/газ · <b>Пробел</b> дрифт · <b>Shift</b> нитро · <b>[E]</b> коробка · <b>[Q]</b> скилл!</p>
      `;
    },
    renderGameOverHtml(res) {
      const loser = res.loser || {};
      const kDef = (RACE_KARTS || []).find(x => x.id === loser.kartId) || { icon: '' };
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '#1' : (s.isLoser ? '[Заказ]' : s.rank)}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td>${escapeHtml(s.kartName || s.kartId || '-')}</td><td>${s.lap}/${res.lapsTotal || 2}</td>
          <td><b>${s.finished ? `${s.finishTime}с` : 'Не доехал'}</b></td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: ` ФИНИШ ЗАЕЗДА · ${escapeHtml(res.trackName || 'Трасса')}`,
        subtitle: 'Приехал последним и заказывает:',
        loserIcon: kDef.icon, loserName: loser.name, loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Гонщик', 'Болид', 'Круг', 'Время'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
