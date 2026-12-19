(() => {
  'use strict';

  const App = window.PencilApp;
  const { escapeHtml } = App;
  const drivers = new Map();

  function registerMode(id, driver) {
    drivers.set(id, driver);
  }

  function getModeDriver(id) {
    return drivers.get(id) || drivers.get('arena') || null;
  }

  function buildStandingsTable(headers, rowsHtml) {
    const ths = headers.map(h => `<th>${escapeHtml(h)}</th>`).join('');
    return `<table class="standings-table"><thead><tr>${ths}</tr></thead><tbody>${rowsHtml}</tbody></table>`;
  }

  function renderVerdictShell({
    stamp, subtitle, loserIcon, loserName, loserColor,
    metaHtml = '', tableHtml = '', extraHtml = '',
    orderSuggestion = 'Пицца на всех', btnLabel = 'В единое лобби'
  }) {
    const safeCol = App.safeColor ? App.safeColor(loserColor) : escapeHtml(loserColor || '#dc2626');
    const copyTxt = `${String(stamp || '').replace(/<[^>]+>/g, '')} | Заказывает: ${loserName || '—'} | Вариант: ${orderSuggestion}`;
    return `
      <div class="loser-stamp">${stamp}</div>
      <div style="font-size:13px; color:#777; margin-top:4px;">${subtitle}</div>
      <div class="loser-name" style="color:${safeCol};">${loserIcon ? `${loserIcon} ` : ''}${escapeHtml(loserName || '—')}</div>
      ${metaHtml}
      <div class="order-suggestion">Вариант заказа: <b>${escapeHtml(orderSuggestion)}</b></div>
      ${tableHtml}${extraHtml}
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="btnCopyVerdict" class="button secondary" data-copy="${escapeHtml(copyTxt)}" style="flex:1;min-width:150px;">Скопировать вердикт</button>
        <button type="button" id="btnPlayAgain" class="button btn-primary-lg" style="flex:2;min-width:170px;">${btnLabel}</button>
      </div>
    `;
  }

  App.registerMode = registerMode;
  App.getModeDriver = getModeDriver;
  App.buildStandingsTable = buildStandingsTable;
  App.renderVerdictShell = renderVerdictShell;
})();
