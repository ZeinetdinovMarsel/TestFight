(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, Shared } = App;
  const { RACE_KARTS } = Shared;

  App.renderFallCountdownHtml = function renderFallCountdownHtml(left) {
    const crs = state.fallCourse || {};
    const roundTitle = `<div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">${crs.icon || '🏃'} ${escapeHtml(crs.name || 'Полоса препятствий')} · Раунд ${state.currentRound}/${state.currentRoundsTotal}</div>`;
    return `
      ${roundTitle}
      <div style="font-size:34px; margin-bottom:6px;">🏃💨 🧱 👑</div>
      <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : 'БЕГИ!'}</div>
      <p style="margin:8px 0 0; color:#555;">${escapeHtml(crs.desc || '')}<br><b>Первая половина добежавших спасается от заказа!</b><br><b>WASD</b> — бег · <b>Пробел</b> — прыжок-нырок · <b>[E / ЛКМ]</b> — толкнуть!</p>
    `;
  };

  App.renderFallIntermissionHtml = function renderFallIntermissionHtml(data) {
    const savedList = data.saved || data.qualified || [];
    const dangerList = data.danger || data.eliminated || [];
    return `
      <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ЗАВЕРШЁН</div>
      <div style="background:#eaf6ec; border:1.5px solid #8ab893; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
        <b style="color:#2b6938;">🛡️ Спаслись (выбыли в безопасность, не заказывают):</b>
        <div>${savedList.map(q => `<b>${escapeHtml(q.name)}</b>${q.time ? ` (${q.time}с)` : ''}`).join(', ') || '—'}</div>
      </div>
      <div style="background:#fdeeee; border:1.5px solid #d88a82; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
        <b style="color:#a83226;">🔥 Идут в Раунд ${data.nextRound} (борются против заказа):</b>
        <div>${dangerList.map(d => escapeHtml(d.name)).join(', ') || '—'}</div>
      </div>
      <p style="margin:0; font-weight:bold; color:#b45309;">Следующий этап через <span id="intermissionTimer">${data.left}</span> сек...</p>
    `;
  };

  App.renderModeGameOverHtml = function renderModeGameOverHtml(result) {
    if (result.mode === 'roulette' && App.renderRouletteGameOverHtml) {
      return App.renderRouletteGameOverHtml(result, escapeHtml);
    }
    const loser = result.loser || {};
    if (result.mode === 'race') {
      const kDef = (RACE_KARTS || []).find(x => x.id === loser.kartId) || { icon: '🏎️' };
      const rows = (result.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '🏆' : s.isLoser ? '🍕' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td>${s.kartIcon || '🏎️'}</td><td>${s.lap}/${result.lapsTotal || 2}</td>
          <td><b>${s.finished ? `${s.finishTime}с` : 'Не доехал'}</b></td>
        </tr>`).join('');
      return `
        <div class="loser-stamp">🏁 ФИНИШ ЗАЕЗДА · ${escapeHtml(result.trackName || 'Трасса')}</div>
        <div style="font-size:13px; color:#777; margin-top:4px;">Приехал последним и заказывает:</div>
        <div class="loser-name" style="color:${loser.color || '#dc2626'};">${kDef.icon} ${escapeHtml(loser.name)}</div>
        <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
        <table class="standings-table"><thead><tr><th>#</th><th>Гонщик</th><th>Болид</th><th>Круг</th><th>Время</th></tr></thead><tbody>${rows}</tbody></table>
        <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
      `;
    }
    if (result.mode === 'autobattle') {
      const brk = (result.bracketHistory || []).length ? `<div class="bracket-log"><b>Ход турнира:</b>${result.bracketHistory.map(b => `<div class="bracket-row"><b>${escapeHtml(b.title)}:</b> Спаслись: <i>${b.saved.map(escapeHtml).join(', ')}</i> | В опасности: <i>${b.danger.map(escapeHtml).join(', ')}</i></div>`).join('')}</div>` : '';
      return `
        <div class="loser-stamp">ОХОТА НА ПРОИГРАВШЕГО · ИТОГ</div>
        <div style="font-size:13px; color:#777; margin-top:4px;">Главный проигравший (заказывает!):</div>
        <div class="loser-name" style="color:${loser.color || '#dc2626'};">${loser.raceIcon || '💀'} ${escapeHtml(loser.name)}</div>
        <div style="font-size:13px; color:#555;">${escapeHtml(loser.roleName || '—')} · ${escapeHtml(loser.weaponName || '—')}</div>
        <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>${brk}
        <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
      `;
    }
    // fallguys
    const champ = result.champion || {};
    const rows = (result.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '👑' : s.isLoser ? '🍕' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.finished ? `${s.finishTime}с` : `${s.pct || 0}%`}</b></td>
      </tr>`).join('');
    const brk = (result.bracketHistory || []).length ? `<div class="bracket-log"><b>Ход спасения:</b>${result.bracketHistory.map(b => `<div class="bracket-row"><b>${escapeHtml(b.title)} (${escapeHtml(b.courseName)}):</b> Спаслись: <i>${(b.saved || b.qualified || []).map(escapeHtml).join(', ')}</i> | В опасности: <i>${(b.danger || b.eliminated || []).map(escapeHtml).join(', ')}</i></div>`).join('')}</div>` : '';
    return `
      <div class="loser-stamp">🏃 ФИНИШ ТУРНИРА · ПОСЛЕДНИЙ СПАССЯ: 🛡️ ${escapeHtml(champ.name || '—')}</div>
      <div style="font-size:13px; color:#777; margin-top:4px;">Не успел в финале и заказывает:</div>
      <div class="loser-name" style="color:${loser.color || '#dc2626'};">🍕 ${escapeHtml(loser.name || '—')}</div>
      <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(result.orderSuggestion || '🍕 Пицца на всех')}</b></div>
      <table class="standings-table"><thead><tr><th>#</th><th>Финалист</th><th>Результат</th></tr></thead><tbody>${rows}</tbody></table>${brk}
      <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
    `;
  };

  App.updateFallHudStats = function updateFallHudStats(snap) {
    const runners = snap.runners || [];
    const me = runners.find(r => r.id === state.myId);
    const fin = snap.finishedCount || 0, lim = snap.qualifyLimit || 1;
    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me
        ? (me.finished ? `🛡️ Спасся #${me.finishOrder}! (${fin}/${lim})` : `📍 ${me.pct}% · Спаслись ${fin}/${lim}`)
        : `👁 Наблюдение · Спаслись ${fin}/${lim}`;
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      badge.textContent = runners.length <= 2 ? '🍕 ФИНАЛ: 1-й спасся, второй заказывает!' : `🛡️ Спасутся ${lim} из ${runners.length}`;
      badge.classList.remove('hidden');
    }
  };
})();
