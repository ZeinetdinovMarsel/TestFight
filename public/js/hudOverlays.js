(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, formatTime, Shared } = App;
  const { ARENA, WEAPONS, UPGRADES, RACE_ITEMS, RACE_KARTS, clamp } = Shared;

  function buildUpgradeBar() {
    const bar = $('upgradeBar');
    bar.replaceChildren();
    UPGRADES.forEach(u => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'up-btn';
      btn.id = `up-btn-${u.id}`;
      btn.title = `${u.short} · ${u.mastery}`;
      btn.innerHTML = `
        <span><b>[${u.key}]</b> ${u.icon} ${u.name}</span>
        <span class="up-dots" id="up-dots-${u.id}">○○○○○</span>
      `;
      btn.onclick = () => sendUpgrade(u.id);
      bar.appendChild(btn);
    });
  }

  function sendUpgrade(upgradeId) {
    if (state.isSpectator || state.roomStatus !== 'PLAYING') return;
    App.send({ type: 'upgrade', upgradeId });
  }

  function updateHudFromSnapshot(snap) {
    if (!snap) return;
    App.updateRoundHudBadge();

    const isAuto = snap.mode === 'autobattle' || state.gameMode === 'autobattle';
    const timerEl = $('hudTimer');
    timerEl.textContent = `⏱ ${formatTime(isAuto ? snap.roundTimeLeft : snap.timeLeft)}`;
    timerEl.classList.toggle('hot', Boolean(!isAuto && (snap.hotTime || snap.phase === 'OVERTIME')));

    if (isAuto) {
      if ($('hudPhaseBadge')) $('hudPhaseBadge').classList.add('hidden');
      const liveCnt = (snap.fighters || []).filter(f => f.alive).length;
      const totalCnt = (snap.fighters || []).length;
      if ($('hudMyStats')) $('hudMyStats').textContent = state.isSpectator ? `👁 Зритель · ☺ ${liveCnt}/${totalCnt}` : `☺ В строю: ${liveCnt} / ${totalCnt}`;
      return;
    }

    if (snap.mode === 'race' || state.gameMode === 'race') {
      const racers = snap.racers || [];
      const me = racers.find(r => r.id === state.myId) || racers[0];
      if ($('hudPhaseBadge')) {
        if (snap.finishCountdown !== null && snap.finishCountdown !== undefined) {
          $('hudPhaseBadge').textContent = `🏁 ФИНИШ ЧЕРЕЗ ${snap.finishCountdown}с!`;
          $('hudPhaseBadge').classList.remove('hidden');
        } else $('hudPhaseBadge').classList.add('hidden');
      }
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? `🏆 #${me.place}/${racers.length} · 🪙 ${me.coins || 0}/10` : '🏎️ Гонка';
      if (me && !state.isSpectator) {
        if ($('racePlacePill')) $('racePlacePill').textContent = `🏆 #${me.place} / ${racers.length}`;
        if ($('raceLapPill')) $('raceLapPill').textContent = `🏁 Круг ${me.lap}/${snap.lapsTotal}`;
        if ($('raceSpeedPill')) $('raceSpeedPill').textContent = `${Math.round(Math.abs(me.speed) * 0.55)} км/ч · 🪙 ${me.coins || 0}`;
        const evEl = $('raceEventPill');
        if (evEl) {
          const te = snap.trackEvent;
          const lbl = (te && (te.banner || te.badge)) || '';
          evEl.textContent = lbl;
          evEl.classList.toggle('hidden', !lbl);
          evEl.style.background = te && te.banner ? '#fef08a' : '';
        }
        if ($('raceNitroFill')) $('raceNitroFill').style.width = `${clamp(me.nitro, 0, 100)}%`;
        if ($('raceDriftTag')) $('raceDriftTag').textContent = me.driftLevel === 3 ? '🟣 УЛЬТРА' : me.driftLevel === 2 ? '🟠 СУПЕР' : me.driftLevel === 1 ? '🔵 ТУРБО' : me.slipstream ? '💨 СЛИПСТРИМ' : '';
        const itDef = me.item && RACE_ITEMS ? RACE_ITEMS[me.item] : null;
        if ($('raceItemLabel')) $('raceItemLabel').textContent = itDef ? `${itDef.icon} ${itDef.name}` : '❓ —';
        if ($('raceItemChip')) $('raceItemChip').classList.toggle('ready', Boolean(itDef));
        const skReady = (me.skillCd || 0) <= 0.05;
        if ($('raceSkillFill')) $('raceSkillFill').style.width = `${skReady ? 100 : clamp(1 - me.skillCd / Math.max(1, me.skillMaxCd), 0, 1) * 100}%`;
        if ($('raceSkillLabel')) $('raceSkillLabel').textContent = skReady ? '⚡ ✓' : `${me.skillCd.toFixed(1)}с`;
        if ($('raceSkillChip')) $('raceSkillChip').classList.toggle('ready', skReady);
      }
      return;
    }

    const phaseBadge = $('hudPhaseBadge');
    if (snap.phase === 'OVERTIME') {
      phaseBadge.textContent = '🔥 ОВЕРТАЙМ — ДУЭЛЬ ЗА ЗАКАЗ!';
      phaseBadge.classList.remove('hidden');
    } else if (snap.hotTime) {
      phaseBadge.textContent = '⚡ ЖАРА x2 ОЧКИ!';
      phaseBadge.classList.remove('hidden');
    } else {
      phaseBadge.classList.add('hidden');
    }

    const sorted = [...snap.fighters].sort((a, b) => b.score - a.score || b.kills - a.kills);
    const king = sorted[0] && sorted[0].score > 0 ? sorted[0] : null;
    const leaderEl = $('hudLeaderName');
    if (leaderEl) leaderEl.textContent = king ? `${king.name} (${king.score}★)` : '—';

    const mb = $('miniBoard');
    mb.replaceChildren();
    const displayRows = sorted.slice(0, 4);
    const meIdx = sorted.findIndex(f => f.id === state.myId);
    if (meIdx >= 4) displayRows.push(sorted[meIdx]);

    displayRows.forEach(f => {
      const rank = sorted.indexOf(f) + 1;
      const row = document.createElement('div');
      row.className = 'mini-row' + (f.id === state.myId ? ' is-me' : '');
      const icon = (rank === 1 && f.score > 0) ? '👑' : `${rank}.`;
      row.innerHTML = `<span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:95px;">${icon} ${escapeHtml(f.name)}</span><span>${f.score}★</span>`;
      mb.appendChild(row);
    });

    const me = snap.fighters.find(f => f.id === state.myId);
    if (me && !state.isSpectator) {
      const myRank = sorted.indexOf(me) + 1;
      $('hudMyStats').textContent = `🏆 #${myRank} · ${me.score} ★`;
      $('hudLevel').textContent = `УР. ${me.level}`;
      $('hudXpFill').style.width = `${Math.min(100, (me.xp / Math.max(1, me.xpNeeded)) * 100)}%`;

      const ptsBadge = $('hudPointsBadge');
      if (me.upgradePoints > 0) { ptsBadge.textContent = `+${me.upgradePoints}`; ptsBadge.classList.remove('hidden'); }
      else ptsBadge.classList.add('hidden');

      UPGRADES.forEach(u => {
        const rank = (me.upgrades && me.upgrades[u.id]) || 0;
        const btn = $(`up-btn-${u.id}`), dots = $(`up-dots-${u.id}`);
        if (!btn || !dots) return;
        dots.textContent = rank >= u.max ? '★★★★★' : '●'.repeat(rank) + '○'.repeat(u.max - rank);
        btn.classList.toggle('can-buy', me.upgradePoints > 0 && rank < u.max);
        btn.classList.toggle('maxed', rank >= u.max);
      });

      const dashMax = me.dashMaxCd || 2.4, dashReady = (me.dashCharges || 0) > 0;
      $('hudDashFill').style.width = `${dashReady ? 100 : clamp(1 - me.dashCd / dashMax, 0, 1) * 100}%`;
      $('hudDashLabel').textContent = me.maxDashCharges > 1 ? `💨 ${me.dashCharges}/2` : (dashReady ? '💨 ✓' : `💨 ${me.dashCd.toFixed(1)}`);
      $('hudDashChip').classList.toggle('ready', dashReady);

      const wDef = WEAPONS.find(w => w.id === me.weaponId) || WEAPONS[0];
      const spMax = me.specialMaxCd || wDef.specialCd || 6.0;
      const spReady = me.orbActive || me.specialCd <= 0.05;
      $('hudSpecialFill').style.width = `${spReady ? 100 : clamp(1 - me.specialCd / spMax, 0, 1) * 100}%`;
      $('hudSpecialLabel').textContent = me.orbActive ? '⚡ ТП!' : (spReady ? '⚡ ✓' : `${me.specialCd.toFixed(1)}с`);
      $('hudSpecialChip').title = `[E] ${wDef.specialName}: ${wDef.specialDesc}`;
      $('hudSpecialChip').classList.toggle('ready', spReady);

      const rfMax = me.reflectMaxCd || ARENA.REFLECT_CD, rfReady = me.reflectCd <= 0.05;
      $('hudReflectFill').style.width = `${rfReady ? 100 : clamp(1 - me.reflectCd / rfMax, 0, 1) * 100}%`;
      $('hudReflectLabel').textContent = rfReady ? '🛡️ ✓' : `${me.reflectCd.toFixed(1)}с`;
      $('hudReflectChip').classList.toggle('ready', rfReady);
    } else if (state.isSpectator) {
      $('hudMyStats').textContent = '👁 Наблюдение';
    }
  }

  function buildStandingsRowsHtml(standings) {
    return (standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '👑' : s.isLoser ? '🍕' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td>${s.weaponIcon}</td>
        <td><b>${s.score}★</b></td>
        <td>${s.kills} / ${s.deaths}</td>
      </tr>
    `).join('');
  }

  function showCountdown(left) {
    const isAuto = state.gameMode === 'autobattle';
    const isRace = state.gameMode === 'race';
    const roundTitle = (state.currentRoundsTotal > 1 || isAuto || isRace)
      ? `<div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">${isAuto ? 'Автобой · Раунд ' + state.currentRound : isRace ? `🏎️ Гонка · ${state.currentRoundsTotal} круга` : `Раунд ${state.currentRound} из ${state.currentRoundsTotal}`}</div>`
      : '';
    const tip = isAuto
      ? 'Шарики дерутся сами — болейте за своего бойца!'
      : isRace
        ? '<b>WASD</b> руль/газ · <b>Пробел</b> дрифт · <b>Shift</b> нитро · <b>[E]</b> коробка · <b>[Q]</b> скилл!'
        : 'Используйте <b>[E]</b> спецприём, <b>[Q]</b> отражение пуль и <b>[Пробел]</b> рывок!';
    $('overlayBox').innerHTML = `
      ${roundTitle}
      <div style="font-size:34px; margin-bottom:6px;">${isRace ? '🏁 🏎️ 🏁' : '✏️ ⚔️ ✏️'}</div>
      <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : isRace ? 'СТАРТ!' : 'БОЙ!'}</div>
      <p style="margin:8px 0 0; color:#666;">${tip}</p>
    `;
    $('overlay').classList.remove('hidden');
  }

  function showIntermission(data) {
    if (data.mode === 'autobattle') {
      $('overlayBox').innerHTML = `
        <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ОКОНЧЕН</div>
        <div style="background:#eaf6ec; border:1.5px solid #8ab893; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#2b6938;">✓ Спаслись от проигрыша:</b>
          <div>${(data.saved || []).map(s => `<b>${escapeHtml(s.name)}</b> (${escapeHtml(s.role)})`).join(', ') || '—'}</div>
        </div>
        <div style="background:#fdeeee; border:1.5px solid #d88a82; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#a83226;">⚠ В опасности (Раунд ${data.nextRound}):</b>
          <div>${(data.danger || []).map(d => `<b>${escapeHtml(d.name)}</b> (${escapeHtml(d.role)})`).join(', ')}</div>
        </div>
        <p style="margin:0; font-weight:bold; color:#b45309;">Следующий раунд через <span id="intermissionTimer">${data.left}</span> сек...</p>
      `;
      $('overlay').classList.remove('hidden');
      return;
    }
    $('overlayBox').innerHTML = `
      <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ИЗ ${data.roundsTotal} ЗАВЕРШЁН</div>
      <h3 style="margin:6px 0 10px;">Общий счёт серии</h3>
      <table class="standings-table">
        <thead><tr><th>#</th><th>Игрок</th><th>Оруж.</th><th>Всего ★</th><th>К/С</th></tr></thead>
        <tbody>${buildStandingsRowsHtml(data.seriesStandings)}</tbody>
      </table>
      <p style="margin:0; font-weight:bold; color:#b45309;">Раунд ${data.round + 1} через <span id="intermissionTimer">${data.left}</span> сек... (прокачка обнулится)</p>
    `;
    $('overlay').classList.remove('hidden');
  }

  function showGameOver(result) {
    if (!result || !result.loser) return;
    const loser = result.loser;
    if (result.mode === 'race') {
      const kDef = (RACE_KARTS || []).find(x => x.id === loser.kartId) || { icon: '🏎️' };
      const rows = (result.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '🏆' : s.isLoser ? '🍕' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td>${s.kartIcon || '🏎️'}</td>
          <td>${s.lap}/${result.lapsTotal || 2}</td>
          <td><b>${s.finished ? `${s.finishTime}с` : 'Не доехал'}</b></td>
        </tr>`).join('');
      $('overlayBox').innerHTML = `
        <div class="loser-stamp">🏁 ФИНИШ ЗАЕЗДА · ${escapeHtml(result.trackName || 'Трасса')}</div>
        <div style="font-size:13px; color:#777; margin-top:4px;">Приехал последним и заказывает:</div>
        <div class="loser-name" style="color:${loser.color || '#dc2626'};">${kDef.icon} ${escapeHtml(loser.name)}</div>
        <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
        <table class="standings-table">
          <thead><tr><th>#</th><th>Гонщик</th><th>Болид</th><th>Круг</th><th>Время</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
      `;
      $('overlay').classList.remove('hidden');
      $('btnPlayAgain').onclick = () => App.send({ type: 'return_to_lobby' });
      return;
    }
    if (result.mode === 'autobattle') {
      const bracketHtml = (result.bracketHistory || []).length ? `
        <div class="bracket-log">
          <b>Ход турнира:</b>
          ${result.bracketHistory.map(b => `
            <div class="bracket-row"><b>${escapeHtml(b.title)}:</b> Спаслись: <i>${b.saved.map(escapeHtml).join(', ')}</i> | В опасности: <i>${b.danger.map(escapeHtml).join(', ')}</i></div>
          `).join('')}
        </div>` : '';
      $('overlayBox').innerHTML = `
        <div class="loser-stamp">ОХОТА НА ПРОИГРАВШЕГО · ИТОГ</div>
        <div style="font-size:13px; color:#777; margin-top:4px;">Главный проигравший (заказывает!):</div>
        <div class="loser-name" style="color:${loser.color || '#dc2626'};">${loser.raceIcon || '💀'} ${escapeHtml(loser.name)}</div>
        <div style="font-size:13px; color:#555;">${escapeHtml(loser.roleName || '—')} · ${escapeHtml(loser.weaponName || '—')}</div>
        <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
        ${bracketHtml}
        <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
      `;
      $('overlay').classList.remove('hidden');
      $('btnPlayAgain').onclick = () => App.send({ type: 'return_to_lobby' });
      return;
    }
    const w = WEAPONS.find(x => x.id === loser.weaponId) || WEAPONS[0];
    const seriesLabel = (result.roundsTotal && result.roundsTotal > 1) ? `ПО ИТОГАМ ${result.roundsTotal} РАУНДОВ · ` : '';
    $('overlayBox').innerHTML = `
      <div class="loser-stamp">${seriesLabel}ЗАКАЗ ОПЛАЧЕН</div>
      <div style="font-size:13px; color:#777; margin-top:4px;">Проиграл и заказывает:</div>
      <div class="loser-name" style="color:${loser.color};">${w.icon} ${escapeHtml(loser.name)}</div>
      <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
      <table class="standings-table">
        <thead><tr><th>#</th><th>Игрок</th><th>Оруж.</th><th>Очки</th><th>К/С</th></tr></thead>
        <tbody>${buildStandingsRowsHtml(result.standings)}</tbody>
      </table>
      <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 Сыграть ещё раз</button>
    `;
    $('overlay').classList.remove('hidden');
    $('btnPlayAgain').onclick = () => App.send({ type: 'return_to_lobby' });
  }

  function hideOverlay() {
    $('overlay').classList.add('hidden');
  }

  Object.assign(App, {
    buildUpgradeBar, sendUpgrade, updateHudFromSnapshot,
    showCountdown, showIntermission, showGameOver, hideOverlay
  });
})();
