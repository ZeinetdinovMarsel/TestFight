(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  function useRouletteCard() {
    if (state.gameMode !== 'roulette' || state.roomStatus !== 'PLAYING') return;
    state.rouletteUseCard = true;
  }

  function renderRouletteGameOverHtml(res, esc = escapeHtml) {
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${esc(s.color)}; margin-right:5px;"></span>${esc(s.name)}</td>
        <td><b>${s.stars} зв.</b>${s.diceVal ? ` (d6:${s.diceVal})` : ''}</td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король колеса!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `КОЛЕСО ХАОСА · ЛИДЕР: [1] ${esc(champ.name || '—')} (${champ.stars ?? 0} зв.)`,
      subtitle: 'На дне табло по итогам колеса — заказывает еду:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Звёзды', 'Вердикт'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  function mountRouletteHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <div class="hud-pill" id="rHudStars">10 зв. · Место #1</div>
      <div class="hud-pill" id="rHudDanger" style="background:#fee2e2;color:#b91c1c;border-color:#fca5a5;">Пока заказывает: —</div>
      <button type="button" id="rHudCardBtn" class="button" style="background:#0284c7;color:#fff;padding:7px 14px;font-size:13px;">Карты пока нет</button>
    `;
    const btn = $('rHudCardBtn');
    if (btn) btn.onclick = useRouletteCard;
  }

  function updateRouletteHudStats(snap) {
    if (!snap || snap.mode !== 'roulette') return;
    const players = snap.players || [];
    const me = players.find(p => p.id === state.myId);
    const sorted = [...players].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.stars - a.stars;
    });
    const cont = sorted.filter(p => p.inContention !== false);
    const rank = me ? (sorted.findIndex(p => p.id === me.id) + 1) : 0;
    const bottom = cont[cont.length - 1] || sorted[sorted.length - 1];
    const tiedAtBottom = bottom ? cont.filter(p => p.stars === bottom.stars).length : 0;

    if ($('hudMyStats')) {
      $('hudMyStats').textContent = me ? `${me.stars} зв. · #${rank}/${sorted.length}${me.shielded ? ' · [Щит]' : ''}` : `Зритель · Раунд ${snap.round}/${snap.roundsTotal}`;
    }
    const badge = $('hudPhaseBadge');
    if (badge) {
      const ev = snap.activeEvent;
      const pLeft = Number.isFinite(snap.phaseLeft) ? Math.max(0, Math.ceil(snap.phaseLeft)) : 0;
      badge.textContent = snap.phase === 'PICK' ? `Жми на плитку! (${pLeft}с)` : snap.phase === 'SPIN' ? 'Колесо крутится...' : ev ? ev.name : 'Колесо';
      badge.classList.remove('hidden');
    }
    if ($('rHudStars')) $('rHudStars').textContent = me ? `${me.stars} зв. · Место #${rank}/${sorted.length}${me.shielded ? ' · [Щит]' : ''}` : 'Зритель';
    if ($('rHudDanger') && bottom) {
      $('rHudDanger').textContent = tiedAtBottom > 1
        ? `Ничья на дне (${bottom.stars} зв.): ${tiedAtBottom} чел.`
        : `Сейчас заказывает: ${bottom.name} (${bottom.stars} зв.)`;
    }
    const btn = $('rHudCardBtn');
    if (btn) {
      btn.disabled = !me || !me.card || snap.phase !== 'PICK';
      btn.title = me && me.card ? (me.card.desc || '') : '';
      btn.textContent = me && me.card ? `[Пробел] ${me.card.name} — ${me.card.desc}` : 'Карты пока нет';
    }
  }

  registerMode('roulette', {
    onReset() { state.rouletteHoverTile = -1; state.rouletteClickTile = null; state.rouletteUseCard = false; },
    sendInput(now, mx, my) {
      if (state.isSpectator || !state.latestSnap || state.latestSnap.phase !== 'PICK') return;
      const clickTile = typeof state.rouletteClickTile === 'number' ? state.rouletteClickTile : null;
      const useCard = Boolean(state.rouletteUseCard);
      const sig = `q:${mx.toFixed(2)}:${my.toFixed(2)}`;
      if (clickTile !== null || useCard || now - state.lastInputSentAt > 45 || sig !== state.prevInputSig) {
        App.send({ type: 'input', moveX: mx, moveY: my, tileIdx: clickTile, useCard });
        state.rouletteClickTile = null; state.rouletteUseCard = false;
        state.lastInputSentAt = now; state.prevInputSig = sig;
      }
    },
    drawScene(dt, nowSec, snap) { if (App.drawRouletteScene) App.drawRouletteScene(snap, dt); },
    onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); state.rouletteUseCard = true; return true; }
      return false;
    },
    onCanvasClick(x, y) {
      const hit = App.rouletteHitTestTile ? App.rouletteHitTestTile(x, y) : -1;
      if (hit >= 0) state.rouletteClickTile = hit;
    },
    onCanvasMove(x, y) {
      state.rouletteHoverTile = App.rouletteHitTestTile ? App.rouletteHitTestTile(x, y) : -1;
    },
    getRoundBadge(snap) { return snap ? `Раунд ${snap.round}/${snap.roundsTotal}` : ''; },
    mountHud: mountRouletteHud,
    updateHud: updateRouletteHudStats,
    renderGameOverHtml: renderRouletteGameOverHtml
  });

  App.useRouletteCard = useRouletteCard;
  App.updateRouletteHudStats = updateRouletteHudStats;
  App.renderRouletteGameOverHtml = renderRouletteGameOverHtml;
})();
