(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  registerMode('fallguys', {
    onMessage(msg) {
      if (msg.course) {
        state.fallCourse = msg.course;
        if (msg.type === 'match_countdown') state.fallCamera.x = 0;
      }
      if (msg.type === 'match_countdown' && msg.spectatorIds) {
        state.isSpectator = msg.spectatorIds.includes(state.myId);
      }
    },
    onReset() { state.fallCourse = null; },
    sendInput(now, mx, my) {
      const sig = `f:${mx.toFixed(2)}:${my.toFixed(2)}`;
      if (state.pendingDash || state.pendingSpecial || now - state.lastInputSentAt > 30 || sig !== state.prevInputSig) {
        App.send({ type: 'input', moveX: mx, moveY: my, jump: state.pendingDash, shove: state.pendingSpecial });
        state.pendingDash = false; state.pendingSpecial = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    },
    drawScene(dt, nowSec) {
      if (App.drawFallScene) App.drawFallScene(dt, nowSec);
    },
    onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); state.pendingDash = true; return true; }
      if (e.code === 'KeyE') { e.preventDefault(); state.pendingSpecial = true; return true; }
      return false;
    },
    onCanvasClick() { state.pendingSpecial = true; },
    getRoundBadge(snap) {
      if (!snap) return `Раунд ${state.currentRound}/${state.currentRoundsTotal}`;
      const n = (snap.runners || []).length, ql = snap.qualifyLimit || 1;
      return n <= 2 ? '[1] ФИНАЛ · 1 место!' : `Раунд ${state.currentRound}/${state.currentRoundsTotal} · Пройдут ${ql}/${n}`;
    },
    updateHud(snap) {
      const runners = snap.runners || [];
      const me = runners.find(r => r.id === state.myId);
      const fin = snap.finishedCount || 0, lim = snap.qualifyLimit || 1;
      if ($('hudMyStats')) {
        $('hudMyStats').textContent = me
          ? (me.finished ? `[Щит] Спасся #${me.finishOrder}! (${fin}/${lim})` : ` ${me.pct}% · Спаслись ${fin}/${lim}`)
          : ` Наблюдение · Спаслись ${fin}/${lim}`;
      }
      const badge = $('hudPhaseBadge');
      if (badge) {
        badge.textContent = runners.length <= 2 ? '[Заказ] ФИНАЛ: 1-й спасся, второй заказывает!' : `[Щит] Спасутся ${lim} из ${runners.length}`;
        badge.classList.remove('hidden');
      }
    },
    renderCountdownHtml(left) {
      const crs = state.fallCourse || {};
      return `
        <div style="font-size:16px; font-weight:bold; color:#0284c7; margin-bottom:4px;">${crs.icon || ''} ${escapeHtml(crs.name || 'Полоса препятствий')} · Раунд ${state.currentRound}/${state.currentRoundsTotal}</div>
        <div style="font-size:34px; margin-bottom:6px;">ПОЛОСА ПРЕПЯТСТВИЙ</div>
        <div style="font-size:56px; font-weight:bold; color:#d95d4c; line-height:1;">${left > 0 ? left : 'БЕГИ!'}</div>
        <p style="margin:8px 0 0; color:#555;">${escapeHtml(crs.desc || '')}<br><b>Первая половина добежавших спасается от заказа!</b><br><b>WASD</b> — бег · <b>Пробел</b> — прыжок-нырок · <b>[E / ЛКМ]</b> — толкнуть!</p>
      `;
    },
    renderIntermissionHtml(data) {
      const savedList = data.saved || data.qualified || [], dangerList = data.danger || data.eliminated || [];
      return `
        <div class="loser-stamp" style="border-color:#0284c7; color:#0284c7;">РАУНД ${data.round} ЗАВЕРШЁН</div>
        <div style="background:#eaf6ec; border:1.5px solid #8ab893; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#2b6938;">[Щит] Спаслись (выбыли в безопасность, не заказывают):</b>
          <div>${savedList.map(q => `<b>${escapeHtml(q.name)}</b>${q.time ? ` (${q.time}с)` : ''}`).join(', ') || '—'}</div>
        </div>
        <div style="background:#fdeeee; border:1.5px solid #d88a82; border-radius:8px; padding:10px; margin:10px 0; text-align:left;">
          <b style="color:#a83226;">[x2] Идут в Раунд ${data.nextRound} (борются против заказа):</b>
          <div>${dangerList.map(d => escapeHtml(d.name)).join(', ') || '—'}</div>
        </div>
        <p style="margin:0; font-weight:bold; color:#b45309;">Следующий этап через <span id="intermissionTimer">${data.left}</span> сек...</p>
      `;
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${s.color}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.finished ? `${s.finishTime}с` : `${s.pct || 0}%`}</b></td>
        </tr>`).join('');
      const brk = (res.bracketHistory || []).length
        ? `<div class="bracket-log"><b>Ход спасения:</b>${res.bracketHistory.map(b => `<div class="bracket-row"><b>${escapeHtml(b.title)} (${escapeHtml(b.courseName)}):</b> Спаслись: <i>${(b.saved || []).map(escapeHtml).join(', ')}</i> | В опасности: <i>${(b.danger || []).map(escapeHtml).join(', ')}</i></div>`).join('')}</div>`
        : '';
      return renderVerdictShell({
        stamp: ` ФИНИШ ТУРНИРА · ПОСЛЕДНИЙ СПАССЯ: [Щит] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Не успел в финале и заказывает:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Финалист', 'Результат'], rows),
        extraHtml: brk, orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
