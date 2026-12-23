(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  function getSel() {
    if (!Array.isArray(state.modeState.liarsSel)) state.modeState.liarsSel = [];
    return state.modeState.liarsSel;
  }

  function toggleCard(idx, hand) {
    if (!hand || idx < 0 || idx >= hand.length) return;
    const sel = getSel();
    const pos = sel.indexOf(idx);
    if (pos >= 0) { sel.splice(pos, 1); return; }
    if (hand[idx] === 'devil') { state.modeState.liarsSel = [idx]; return; }
    state.modeState.liarsSel = sel.filter(i => hand[i] !== 'devil');
    if (state.modeState.liarsSel.length < 3) state.modeState.liarsSel.push(idx);
  }

  function sendPlay() {
    if (state.gameMode !== 'liars_bar' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    const snap = state.latestSnap;
    const hand = (snap && snap.myHand) || [];
    const picked = getSel().filter(i => i >= 0 && i < hand.length);
    if (!picked.length) return;
    state.modeState.liarsSel = [];
    App.send({ type: 'input', action: 'play', indices: picked });
  }

  function sendCallLiar() {
    if (state.gameMode !== 'liars_bar' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    state.modeState.liarsSel = [];
    App.send({ type: 'input', action: 'call_liar' });
  }

  function mountLiarsHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <button type="button" id="lbBtnPlay" class="button" style="background:#16a34a;color:#fff;padding:8px 14px;font-size:13px;">[Пробел] Кинуть карты (0)</button>
      <button type="button" id="lbBtnLiar" class="button" style="background:#dc2626;color:#fff;padding:8px 14px;font-size:13px;">[E] ВРЁШЬ!!</button>
      <div class="hud-pill" id="lbHintPill">Выбирай карты 1–5 кликом или клавишами 1–5 (Дьявол — только 1!)</div>
    `;
    $('lbBtnPlay').onclick = e => { sendPlay(); e.currentTarget.blur(); };
    $('lbBtnLiar').onclick = e => { sendCallLiar(); e.currentTarget.blur(); };
  }

  function updateLiarsHud(snap) {
    if (!snap || snap.mode !== 'liars_bar') return;
    const hand = snap.myHand || [];
    state.modeState.liarsSel = getSel().filter(i => i < hand.length);
    const me = (snap.players || []).find(p => p.id === state.myId);
    const isMyTurn = snap.phase === 'TURN' && snap.activeId === state.myId && me && !me.ko;

    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me ? `HP: ${me.hp}/${me.maxHp} · Барабан: ${me.chamberSlot}/6 · Карт: ${hand.length}` : 'Зритель';
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const left = Number.isFinite(snap.phaseLeft) ? Math.max(0, Math.ceil(snap.phaseLeft)) : 0;
      badge.textContent = isMyTurn ? `ТВОЙ ХОД! (${left}с)` : (snap.phase === 'REVEAL' ? 'ВСКРЫТИЕ!' : (snap.phase === 'ROULETTE' ? 'РЕВОЛЬВЕР!' : `Раунд ${snap.round}`));
      badge.classList.remove('hidden');
    }
    if ($('lbBtnPlay')) {
      $('lbBtnPlay').textContent = `[Пробел] Кинуть карты (${state.modeState.liarsSel.length})`;
      $('lbBtnPlay').disabled = !isMyTurn || !state.modeState.liarsSel.length || !hand.length;
    }
    if ($('lbBtnLiar')) {
      $('lbBtnLiar').disabled = !isMyTurn || !snap.lastPlay || snap.lastPlay.actorId === state.myId;
    }
  }

  function renderLiarsGameOverHtml(res) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.hp}/${s.maxHp} HP</b></td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : 'Выжил'}</td>
      </tr>`).join('');
    const isClassic = res.variant === 'classic';
    return renderVerdictShell({
      stamp: `LIAR'S BAR${isClassic ? ' (КЛАССИКА)' : ''} · ${isClassic ? 'ПОБЕДИТЕЛЬ' : 'ВЫЖИЛ ЛУЧШЕ ВСЕХ'}: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Первым потерял все 3 HP и оплачивает заказ:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Здоровье', 'Итог'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('liars_bar', {
    onReset() { state.modeState.liarsSel = []; },
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawLiarsScene) App.drawLiarsScene(snap, nowSec, dt); },
    onCanvasClick(mx, my) {
      const snap = state.latestSnap;
      if (!snap || snap.phase !== 'TURN' || snap.activeId !== state.myId) return;
      const hand = snap.myHand || [];
      const rects = App.getLiarsCardRects ? App.getLiarsCardRects(hand.length) : [];
      const hit = rects.find(r => mx >= r.x - r.w * 0.5 && mx <= r.x + r.w * 0.5 && my >= r.y - r.h * 0.55 && my <= r.y + r.h * 0.5);
      if (hit) toggleCard(hit.idx, hand);
    },
    onKeyDown(e) {
      const snap = state.latestSnap;
      if (!snap || snap.phase !== 'TURN' || snap.activeId !== state.myId) return false;
      if (/^Digit[1-5]$/.test(e.code)) { toggleCard(Number(e.code.slice(-1)) - 1, snap.myHand || []); return true; }
      if (e.code === 'Space') { e.preventDefault(); sendPlay(); return true; }
      if (e.code === 'KeyE') { sendCallLiar(); return true; }
      return false;
    },
    getRoundBadge(snap) { return snap ? `Раунд ${snap.round}${snap.variant === 'classic' ? ' · Классика' : ''}` : 'Liar\'s Bar'; },
    mountHud: mountLiarsHud,
    updateHud: updateLiarsHud,
    renderGameOverHtml: renderLiarsGameOverHtml
  });
})();
