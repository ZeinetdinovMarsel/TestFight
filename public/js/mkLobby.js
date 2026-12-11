(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { MK_FIGHTERS } = Shared;

  function renderMkFighters() {
    const box = $('mkFightersContainer');
    if (!box) return;
    box.replaceChildren();
    const cur = state.myMkFighterId || (MK_FIGHTERS[0] && MK_FIGHTERS[0].id);
    (MK_FIGHTERS || []).forEach(f => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'weapon-card' + (cur === f.id ? ' selected' : '');
      btn.disabled = Boolean(state.isSpectator);
      btn.innerHTML = `
        <div class="w-top" style="display:flex;align-items:center;gap:6px;">
          <span style="display:inline-block;width:12px;height:12px;border-radius:3px;border:1.5px solid #261e30;background:${f.color};"></span>
          <b>${f.name}</b>
        </div>
        <div style="font-size:11px;color:#475569;margin-top:3px;">${f.hp} HP · ${f.tag}</div>
        <div style="font-size:10px;color:#0f172a;margin-top:2px;">${f.sp1.name}<br>${f.sp2.name}</div>
      `;
      btn.onclick = () => selectMkFighter(f.id);
      box.appendChild(btn);
    });
  }

  function selectMkFighter(id) {
    if (!MK_FIGHTERS || !MK_FIGHTERS.some(f => f.id === id)) return false;
    state.myMkFighterId = id;
    if (typeof localStorage !== 'undefined') localStorage.setItem('pencil_mk_fighter', id);
    renderMkFighters();
    if (App.sendProfile) App.sendProfile();
    return true;
  }

  function selectRandomMkFighter() {
    if (!MK_FIGHTERS || !MK_FIGHTERS.length) return null;
    const pool = MK_FIGHTERS.filter(f => f.id !== state.myMkFighterId);
    const pick = (pool.length ? pool : MK_FIGHTERS)[Math.floor(Math.random() * (pool.length || MK_FIGHTERS.length))];
    return selectMkFighter(pick.id) ? pick : null;
  }

  App.renderMkFighters = renderMkFighters;
  App.selectMkFighter = selectMkFighter;
  App.selectRandomMkFighter = selectRandomMkFighter;
})();
