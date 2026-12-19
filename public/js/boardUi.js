(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  function sendBoardDie(dieChoice) {
    if (state.gameMode !== 'board' || state.roomStatus !== 'PLAYING') return;
    state.modeState.boardDie = dieChoice;
    state.modeState.boardPreview = dieChoice;
    App.send({ type: 'input', dieChoice });
  }

  function mountBoardHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <button type="button" id="bBtnSafe" class="button" style="background:#0284c7;color:#fff;padding:8px 14px;font-size:13px;">Тихий (1–4)</button>
      <button type="button" id="bBtnChaos" class="button" style="background:#ea580c;color:#fff;padding:8px 14px;font-size:13px;">Хаос (-2..6 / ?)</button>
      <button type="button" id="bBtnItem" class="button secondary" style="padding:8px 12px;font-size:13px;">Предмет: —</button>
      <div class="hud-pill" id="bDangerPill" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">[Заказ] Заказывает: —</div>
    `;
    const bSafe = $('bBtnSafe'), bChaos = $('bBtnChaos'), bItem = $('bBtnItem');
    if (bSafe) {
      bSafe.onmouseenter = () => { state.modeState.boardPreview = 'safe'; };
      bSafe.onmouseleave = () => { state.modeState.boardPreview = null; };
      bSafe.onclick = () => sendBoardDie('safe');
    }
    if (bChaos) {
      bChaos.onmouseenter = () => { state.modeState.boardPreview = 'chaos'; };
      bChaos.onmouseleave = () => { state.modeState.boardPreview = null; };
      bChaos.onclick = () => sendBoardDie('chaos');
    }
    if (bItem) {
      bItem.onclick = () => {
        state.modeState.boardUseItem = !state.modeState.boardUseItem;
        App.send({ type: 'input', useItem: Boolean(state.modeState.boardUseItem) });
      };
    }
  }

  function updateBoardHud(snap) {
    if (!snap || snap.mode !== 'board') return;
    const players = snap.players || [];
    const sorted = [...players].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      if (b.pos !== a.pos) return b.pos - a.pos;
      return (b.diceVal || 0) - (a.diceVal || 0);
    });
    const cont = sorted.filter(p => p.inContention !== false);
    const me = players.find(p => p.id === state.myId);
    const rank = me ? (sorted.findIndex(p => p.id === me.id) + 1) : 0;
    const bottom = cont[cont.length - 1] || sorted[sorted.length - 1];

    if ($('hudMyStats')) $('hudMyStats').textContent = me ? ` Клетка ${me.pos} · #${rank}/${sorted.length}` : ' Зритель';
    const badge = $('hudPhaseBadge');
    if (badge) {
      const pLeft = Number.isFinite(snap.phaseLeft) ? Math.max(0, Math.ceil(snap.phaseLeft)) : 0;
      const phLbl = { PICK: `Выбор (${pLeft}с)`, HOP: 'Прыгаем!', RESOLVE: 'Сюрприз!', TIEBREAKER: 'Ничья!', FINISHED: 'Финиш!' };
      badge.textContent = phLbl[snap.phase] || 'Тропа';
      badge.classList.remove('hidden');
    }
    if ($('bDangerPill') && bottom) $('bDangerPill').textContent = `[Заказ] Сейчас на дне: ${bottom.name} (${bottom.pos})`;
    if ($('bBtnItem')) {
      const queued = Boolean(me && me.myUseItem);
      state.modeState.boardUseItem = queued;
      $('bBtnItem').disabled = !me || !me.item || snap.phase !== 'PICK';
      $('bBtnItem').title = me && me.item ? (me.item.desc || '') : '';
      $('bBtnItem').textContent = me && me.item ? `${me.item.icon} ${me.item.name}${queued ? ' [OK]' : ''}` : 'Предмет: —';
      $('bBtnItem').classList.toggle('ready-active', queued);
    }
    if ($('bBtnSafe') && $('bBtnChaos')) {
      const can = snap.phase === 'PICK';
      $('bBtnSafe').disabled = !can; $('bBtnChaos').disabled = !can;
      $('bBtnSafe').textContent = (me && me.stickyCap) ? ' Тихий (max 2!)' : ' Тихий (1–4)';
      $('bBtnSafe').style.outline = me && me.myDieChoice === 'safe' ? '3px solid #fde047' : 'none';
      $('bBtnChaos').style.outline = me && me.myDieChoice === 'chaos' ? '3px solid #fde047' : 'none';
    }
  }

  registerMode('board', {
    onReset() { state.modeState.boardPreview = null; state.modeState.boardUseItem = false; },
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawBoardScene) App.drawBoardScene(snap); },
    onKeyDown(e) {
      if (e.code === 'Digit1') { sendBoardDie('safe'); return true; }
      if (e.code === 'Digit2') { sendBoardDie('chaos'); return true; }
      if (e.code === 'Space' || e.code === 'KeyE') {
        const snap = state.latestSnap, me = snap && (snap.players || []).find(p => p.id === state.myId);
        if (!me || !me.item || snap.phase !== 'PICK') return false;
        e.preventDefault();
        state.modeState.boardUseItem = !state.modeState.boardUseItem;
        App.send({ type: 'input', useItem: Boolean(state.modeState.boardUseItem) });
        return true;
      }
      return false;
    },
    getRoundBadge(snap) { return snap ? ` Раунд ${snap.round}/${snap.roundsTotal}` : ''; },
    mountHud: mountBoardHud,
    updateHud: updateBoardHud,
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.pos}</b>${s.diceVal ? ` ( ${s.diceVal})` : ''}</td>
          <td>${s.isLoser ? ' ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Победитель тропы!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: ` ТРОПА СЮРПРИЗОВ · ЛИДЕР: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Отстал на тропе и оплачивает заказ:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Клетка', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
