(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  function isSpecEligible() {
    if (state.isSpectator) return true;
    const rs = (state.latestSnap && state.latestSnap.runners) || [];
    const me = rs.find(r => r.id === state.myId);
    return Boolean(me && me.finished);
  }

  function cycleRunner(dir) {
    const rs = (state.latestSnap && state.latestSnap.runners) || [];
    if (!rs.length) return null;
    const ms = state.modeState;
    const curIdx = rs.findIndex(r => r.id === ms.fallSpecId);
    const nextIdx = curIdx < 0 ? 0 : (curIdx + dir + rs.length) % rs.length;
    ms.fallSpecId = rs[nextIdx].id;
    ms.fallCamMode = 'follow';
    return rs[nextIdx];
  }

  function handleSpecClick(x, y) {
    const course = state.fallCourse;
    const { w: viewW, h: viewH } = App.getMapDims();
    const ms = state.modeState;
    if (ms.fallDragged) { ms.fallDragged = false; ms.fallDragPrev = null; return true; }
    ms.fallDragPrev = null;
    // Progress bar scrub
    const bw = Math.min(540, viewW - 60), bx = (viewW - bw) / 2, by = viewH - 24;
    if (course && y >= by - 14 && y <= by + 14 && x >= bx && x <= bx + bw) {
      const pct = Math.max(0, Math.min(1, (x - bx) / bw));
      ms.fallCamMode = 'free';
      state.fallCamera.x = Math.max(0, Math.min(course.w - viewW, pct * course.finishX - viewW * 0.4));
      return true;
    }
    // Top-bar buttons inside spectator bar (centered above progress bar)
    const sy = viewH - 54, cx = viewW * 0.5;
    if (y >= sy - 14 && y <= sy + 14 && x >= cx - 220 && x <= cx + 220) {
      if (x < cx - 125) { cycleRunner(-1); return true; }
      if (x > cx + 125) { cycleRunner(1); return true; }
      if (x >= cx + 25 && x <= cx + 125) { ms.fallCamMode = ms.fallCamMode === 'free' ? 'follow' : 'free'; return true; }
    }
    cycleRunner(1);
    return true;
  }

  registerMode('fallguys', {
    onMessage(msg) {
      if (msg.course) {
        state.fallCourse = msg.course;
        if (msg.type === 'match_countdown') {
          state.fallCamera.x = 0; state.fallCamera.y = 0;
          state.modeState.fallCamMode = 'follow'; state.modeState.fallSpecId = null;
        }
      }
      if (msg.type === 'match_countdown' && msg.spectatorIds) {
        state.isSpectator = msg.spectatorIds.includes(state.myId);
      }
    },
    onReset() { state.fallCourse = null; state.fallCamera.x = 0; state.fallCamera.y = 0; state.modeState.fallSpecId = null; state.modeState.fallCamMode = 'follow'; state.modeState.fallDragPrev = null; state.modeState.fallDragged = false; },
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
      if (isSpecEligible()) {
        if (e.code === 'KeyF') { state.modeState.fallCamMode = state.modeState.fallCamMode === 'free' ? 'follow' : 'free'; return true; }
        if (e.code === 'KeyQ') { cycleRunner(-1); return true; }
        if (e.code === 'KeyE') { cycleRunner(1); return true; }
      }
      if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); state.pendingDash = true; return true; }
      if (e.code === 'KeyE') { e.preventDefault(); state.pendingSpecial = true; return true; }
      return false;
    },
    onSpectatorKey(e) {
      if (e.code === 'KeyF') { state.modeState.fallCamMode = state.modeState.fallCamMode === 'free' ? 'follow' : 'free'; return true; }
      if (e.code === 'KeyQ' || e.code === 'BracketLeft') { cycleRunner(-1); return true; }
      if (e.code === 'KeyE' || e.code === 'Tab' || e.code === 'BracketRight') { e.preventDefault(); cycleRunner(1); return true; }
      return false;
    },
    onSpectatorClick(x, y) {
      state.modeState.fallDragPrev = { x, y };
      state.modeState.fallDragged = false;
      return true;
    },
    onMouseBtn(btn, isDown) {
      if (btn !== 0 || !isSpecEligible()) return;
      const ms = state.modeState;
      if (isDown) { ms.fallDragPrev = { x: App.mouse.x, y: App.mouse.y }; ms.fallDragged = false; return; }
      const wasDrag = Boolean(ms.fallDragged);
      ms.fallDragPrev = null; ms.fallDragged = false;
      if (!wasDrag) handleSpecClick(App.mouse.x, App.mouse.y);
    },
    onSpectatorMove(x, y) {
      if (!App.mouse.down || !state.fallCourse) { state.modeState.fallDragPrev = null; return; }
      const ms = state.modeState, { w: viewW } = App.getMapDims();
      if (ms.fallDragPrev) {
        const dx = ms.fallDragPrev.x - x, dy = ms.fallDragPrev.y - y;
        if (Math.hypot(dx, dy) > 3) ms.fallDragged = true;
        ms.fallCamMode = 'free';
        state.fallCamera.x = Math.max(0, Math.min(Math.max(0, state.fallCourse.w - viewW), (state.fallCamera.x || 0) + dx * 1.4));
        state.fallCamera.y = Math.max(-95, Math.min(95, (state.fallCamera.y || 0) + dy * 0.9));
      }
      ms.fallDragPrev = { x, y };
    },
    onCanvasClick(x, y) {
      if (isSpecEligible()) { state.modeState.fallDragPrev = { x, y }; state.modeState.fallDragged = false; return; }
      state.pendingSpecial = true;
    },
    onCanvasMove(x, y) {
      if (!isSpecEligible() || !App.mouse.down || !state.fallCourse) { state.modeState.fallDragPrev = null; return; }
      this.onSpectatorMove(x, y);
    },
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
          ? (me.finished ? `[Щит] #${me.finishOrder}! Полёт [WASD] · Игрок [Q/E]` : ` ${me.pct}% · Спаслись ${fin}/${lim}`)
          : ` Наблюдение · Полёт [WASD] · Игрок [Q/E] (${fin}/${lim})`;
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
