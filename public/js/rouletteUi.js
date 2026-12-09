(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state } = App;

  App.useRouletteCard = function useRouletteCard() {
    if (state.gameMode !== 'roulette' || state.roomStatus !== 'PLAYING') return;
    state.rouletteUseCard = true;
  };

  App.updateRouletteHudStats = function updateRouletteHudStats(snap) {
    if (!snap || snap.mode !== 'roulette') return;
    const players = snap.players || [];
    const me = players.find(p => p.id === state.myId);
    const sorted = [...players].sort((a, b) => b.stars - a.stars);
    const rank = me ? (sorted.findIndex(p => p.id === me.id) + 1) : 0;

    if ($('hudMyStats')) {
      if (!me) {
        $('hudMyStats').textContent = `👁 Зритель · Раунд ${snap.round}/${snap.roundsTotal}`;
      } else {
        const cardBtn = me.card
          ? `<button type="button" id="btnUseRouletteCard" class="button secondary btn-xs" style="margin-left:6px;padding:2px 8px;">${me.card.icon} ${me.card.name} [Пробел]</button>`
          : '<span style="opacity:.7;margin-left:6px;">Карта: —</span>';
        const sh = me.shielded ? ' · 🛡️ Щит' : '';
        $('hudMyStats').innerHTML = `⭐ <b>${me.stars}★</b> · #${rank}/${sorted.length}${sh}${cardBtn}`;
        const btn = $('btnUseRouletteCard');
        if (btn) btn.onclick = () => App.useRouletteCard();
      }
    }

    const badge = $('hudPhaseBadge');
    if (badge) {
      const ev = snap.activeEvent;
      badge.textContent = snap.phase === 'PICK'
        ? `👆 Жми на плитку! (${snap.phaseLeft}с)`
        : snap.phase === 'SPIN'
          ? '🎡 Барабан крутится...'
          : ev ? `${ev.icon} ${ev.name}` : '🎲 Рулетка Хаоса';
      badge.classList.remove('hidden');
    }
  };

  App.renderRouletteGameOverHtml = function renderRouletteGameOverHtml(res, escapeHtml) {
    const champ = res.champion || {};
    const loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '👑' : s.isLoser ? '🍕' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block; width:9px; height:9px; background:${escapeHtml(s.color)}; margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.stars}★</b>${s.diceVal ? ` (🎲 ${s.diceVal})` : ''}</td>
        <td>${s.isLoser ? '🍔 ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король хаоса!' : 'Спасён')}</td>
      </tr>`).join('');

    return `
      <div class="loser-stamp">🎲 РУЛЕТКА ХАОСА · ЛИДЕР: 👑 ${escapeHtml(champ.name || '—')} (${champ.stars ?? 0}★)</div>
      <div style="font-size:13px; color:#777; margin-top:4px;">На дне табло по итогам удачи — заказывает еду:</div>
      <div class="loser-name" style="color:${escapeHtml(loser.color || '#dc2626')};">🍕 ${escapeHtml(loser.name || '—')}</div>
      <div class="order-suggestion">💡 Вариант заказа: <b>${escapeHtml(res.orderSuggestion || '🍕 Пицца на всех')}</b></div>
      <table class="standings-table">
        <thead><tr><th>#</th><th>Игрок</th><th>Звёзды</th><th>Вердикт</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <button type="button" id="btnPlayAgain" class="button btn-primary-lg">🔄 В единое лобби</button>
    `;
  };
})();
