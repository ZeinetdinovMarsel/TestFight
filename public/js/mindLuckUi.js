(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable } = App;

  let curRoundType = '';

  function sendChoice(payload) {
    if (state.gameMode !== 'mind_luck' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    App.send({ type: 'input', ...payload, lock: true });
  }

  function renderControlsForRound(bar, rt, snap) {
    if (!bar) return;
    if (rt === 'beauty') {
      bar.innerHTML = `
        <div class="hud-pill">Ум: <b>0..100</b></div>
        <button type="button" class="button secondary ml-b" data-v="18" style="padding:6px 9px;font-size:12px;">18</button>
        <button type="button" class="button secondary ml-b" data-v="29" style="padding:6px 9px;font-size:12px;">29</button>
        <button type="button" class="button secondary ml-b" data-v="41" style="padding:6px 9px;font-size:12px;">41</button>
        <button type="button" class="button secondary ml-b" data-v="63" style="padding:6px 9px;font-size:12px;">63</button>
        <input id="mlCustomVal" type="number" min="0" max="100" value="32" style="width:58px;padding:4px 6px;border:2px solid #261e30;border-radius:7px;font-weight:700;text-align:center;" />
        <button type="button" id="mlCustomSend" class="button" style="background:#0284c7;color:#fff;padding:6px 10px;font-size:12px;">ОК</button>
        <button type="button" id="mlLuckyBtn" class="button" style="background:#f59e0b;color:#fff;padding:6px 10px;font-size:12px;">Рандом</button>
      `;
      bar.querySelectorAll('.ml-b').forEach(b => { b.onclick = () => sendChoice({ val: Number(b.dataset.v) }); });
      $('mlCustomSend').onclick = () => sendChoice({ val: Math.max(0, Math.min(100, Number($('mlCustomVal').value) || 0)) });
      $('mlLuckyBtn').onclick = () => sendChoice({ val: Math.floor(Math.random() * 101) });
    } else if (rt === 'heist') {
      bar.innerHTML = `
        <button type="button" id="mlSplit" class="button" style="background:#16a34a;color:#fff;padding:7px 12px;font-size:13px;">[1] Союз (Делим +10)</button>
        <button type="button" id="mlSteal" class="button" style="background:#dc2626;color:#fff;padding:7px 12px;font-size:13px;">[2] Грабеж (+9 / -3)</button>
        <button type="button" id="mlSafe" class="button" style="background:#f59e0b;color:#fff;padding:7px 12px;font-size:13px;">[3] Слепой Сейф (Рандом)</button>
      `;
      $('mlSplit').onclick = () => sendChoice({ act: 'split' });
      $('mlSteal').onclick = () => sendChoice({ act: 'steal' });
      $('mlSafe').onclick = () => sendChoice({ act: 'lucky' });
    } else {
      const rem = [2, 3, 4, 5, 6, 7, 8, 9, 10].filter(c => !(snap && snap.openCards || []).includes(c));
      const opts = rem.map(c => `<option value="${c}">${c}</option>`).join('');
      bar.innerHTML = `
        <button type="button" id="mlLow" class="button" style="background:#0284c7;color:#fff;padding:7px 11px;font-size:12.5px;">[1] Малая (2–5)</button>
        <button type="button" id="mlHigh" class="button" style="background:#dc2626;color:#fff;padding:7px 11px;font-size:12.5px;">[2] Большая (7–10)</button>
        <select id="mlExactPick" style="padding:5px 7px;border:2px solid #261e30;border-radius:7px;font-weight:700;">${opts}</select>
        <button type="button" id="mlExact" class="button" style="background:#f59e0b;color:#fff;padding:7px 11px;font-size:12px;">[3] Точная (+13)</button>
      `;
      $('mlLow').onclick = () => sendChoice({ bet: 'low' });
      $('mlHigh').onclick = () => sendChoice({ bet: 'high' });
      $('mlExact').onclick = () => sendChoice({ bet: 'exact', exact: Number($('mlExactPick').value) || rem[0] || 6 });
    }
  }

  registerMode('mind_luck', {
    onReset() { curRoundType = ''; },
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawMindLuckScene) App.drawMindLuckScene(snap, nowSec, dt); },
    onKeyDown(e) {
      if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') {
        const idx = Number(e.code.slice(-1)) - 1;
        const bar = $('modeHudBar');
        const btns = bar ? bar.querySelectorAll('button') : [];
        if (btns[idx]) btns[idx].click();
        return true;
      }
      return false;
    },
    getRoundBadge(snap) { return snap ? `Раунд ${snap.round}/${snap.roundsTotal}` : 'Разум и Удача'; },
    mountHud(bar) { curRoundType = ''; renderControlsForRound(bar, 'beauty', state.latestSnap); },
    updateHud(snap, bar) {
      if (!snap || snap.mode !== 'mind_luck') return;
      if (snap.roundType !== curRoundType && bar) { curRoundType = snap.roundType; renderControlsForRound(bar, curRoundType, snap); }
      const me = (snap.players || []).find(p => p.id === state.myId);
      if ($('hudMyStats')) $('hudMyStats').textContent = me ? `Звёзды: ${me.stars} ${me.locked ? '· Готов' : '· Ждём'}` : 'Зритель';
      const badge = $('hudPhaseBadge');
      const isFin = snap.round >= snap.roundsTotal;
      if (badge) { badge.textContent = (snap.phase === 'REVEAL' ? 'Вскрытие карт!' : `Выбор (${Math.max(0, Math.ceil(snap.phaseLeft || 0))}с)`) + (isFin ? ' · x2!' : ''); badge.classList.remove('hidden'); }
    },
    renderGameOverHtml(res) {
      const champ = res.champion || {}, loser = res.loser || {};
      const rows = (res.standings || []).map(s => `
        <tr class="${s.isLoser ? 'row-loser' : ''}">
          <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
          <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
          <td><b>${s.stars}</b> зв.</td>
          <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Гений или Везунчик!' : 'Спасён')}</td>
        </tr>`).join('');
      return renderVerdictShell({
        stamp: `РАЗУМ И УДАЧА · ПОБЕДИТЕЛЬ: [1] ${escapeHtml(champ.name || '—')}`,
        subtitle: 'Просчитался (или не повезло) — оплачивает заказ:',
        loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
        tableHtml: buildStandingsTable(['#', 'Игрок', 'Звёзды', 'Вердикт'], rows),
        orderSuggestion: res.orderSuggestion
      });
    }
  });
})();
