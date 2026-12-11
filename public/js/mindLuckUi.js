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
        <button type="button" class="button secondary ml-b" data-v="18" style="padding:6px 10px;font-size:12px;">18</button>
        <button type="button" class="button secondary ml-b" data-v="29" style="padding:6px 10px;font-size:12px;">29</button>
        <button type="button" class="button secondary ml-b" data-v="41" style="padding:6px 10px;font-size:12px;">41</button>
        <button type="button" class="button secondary ml-b" data-v="63" style="padding:6px 10px;font-size:12px;">63</button>
        <button type="button" id="mlLuckyBtn" class="button" style="background:#f59e0b;color:#fff;padding:6px 11px;font-size:12px;">Слепой Рандом</button>
      `;
      bar.querySelectorAll('.ml-b').forEach(b => { b.onclick = () => sendChoice({ val: Number(b.dataset.v) }); });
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
      bar.innerHTML = `
        <button type="button" id="mlLow" class="button" style="background:#0284c7;color:#fff;padding:7px 12px;font-size:13px;">[1] Малая (2–5)</button>
        <button type="button" id="mlHigh" class="button" style="background:#dc2626;color:#fff;padding:7px 12px;font-size:13px;">[2] Большая (7–10)</button>
        <button type="button" id="mlExact" class="button" style="background:#f59e0b;color:#fff;padding:7px 12px;font-size:12px;">[3] Точная карта (${rem.join('/')}) за +13!</button>
      `;
      $('mlLow').onclick = () => sendChoice({ bet: 'low' });
      $('mlHigh').onclick = () => sendChoice({ bet: 'high' });
      $('mlExact').onclick = () => sendChoice({ bet: 'exact', exact: rem[Math.floor(Math.random() * rem.length)] || 6 });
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
      if (badge) { badge.textContent = snap.phase === 'REVEAL' ? 'Вскрытие карт!' : `Выбор (${Math.ceil(snap.phaseLeft || 0)}с)`; badge.classList.remove('hidden'); }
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
