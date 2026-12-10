(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { AUTOBATTLE_ROLES } = Shared;

  const PRESETS = { '4,4,4': [4, 4, 4], '8,2,2': [8, 2, 2], '2,8,2': [2, 8, 2], '2,2,8': [2, 2, 8] };

  function updateAutoStatDisplays() {
    const st = state.myAutoStats;
    const left = Math.max(0, 12 - (st.str + st.agi + st.int));
    if ($('autoPointsLeft')) $('autoPointsLeft').textContent = String(left);
    if ($('statStr')) $('statStr').textContent = String(st.str);
    if ($('statAgi')) $('statAgi').textContent = String(st.agi);
    if ($('statInt')) $('statInt').textContent = String(st.int);

    if ($('autoDescStr')) $('autoDescStr').textContent = `${130 + st.str * 20} HP · +${st.str * 4}% удар`;
    if ($('autoDescAgi')) $('autoDescAgi').textContent = `+${st.agi * 6}% бег · ${Math.round(st.agi * 3.5)}% увор.`;
    if ($('autoDescInt')) $('autoDescInt').textContent = `+${Math.round(st.int * 4.5)}% скилы · +${st.int * 12}% ульта`;
  }

  function changeAutoStat(key, delta) {
    if (state.isSpectator) return;
    const st = state.myAutoStats;
    const total = st.str + st.agi + st.int;
    const next = st[key] + delta;
    if (next < 0 || next > 10 || total + delta > 12) return;
    st[key] = next;
    updateAutoStatDisplays();
    App.sendProfile();
  }

  function applyAutoPreset(str, agi, int) {
    if (state.isSpectator) return;
    state.myAutoStats = { str, agi, int };
    updateAutoStatDisplays();
    App.sendProfile();
  }

  function getTakenRolesMap() {
    const taken = new Map();
    (state.lobbyPlayers || []).forEach(p => {
      if (!p.isSpectator && p.autoRoleId !== null && p.autoRoleId !== undefined) {
        taken.set(p.autoRoleId, p);
      }
    });
    return taken;
  }

  function selectAutoRole(roleId, opts = {}) {
    if (state.isSpectator) return false;
    const r = (AUTOBATTLE_ROLES || []).find(x => x.id === roleId);
    if (!r) return false;
    const holder = getTakenRolesMap().get(r.id);
    if (holder && holder.id !== state.myId) return false;
    state.myAutoRoleId = r.id;
    renderAutoRoleCards();
    App.sendProfile();
    if (opts.scrollSelected) {
      const box = $('autoRolesContainer');
      const card = box && box.querySelector ? box.querySelector('.weapon-card.selected') : null;
      if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return true;
  }

  function selectRandomAutoRole() {
    if (state.isSpectator || !AUTOBATTLE_ROLES || !AUTOBATTLE_ROLES.length) return null;
    const taken = getTakenRolesMap();
    const free = AUTOBATTLE_ROLES.filter(r => {
      const h = taken.get(r.id);
      return !h || h.id === state.myId;
    });
    const pool = free.length > 1 ? free.filter(r => r.id !== state.myAutoRoleId) : free;
    if (!pool.length) return null;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return selectAutoRole(pick.id, { scrollSelected: true }) ? pick : null;
  }

  function renderAutoRoleCards() {
    const container = $('autoRolesContainer');
    if (!container) return;
    container.replaceChildren();
    const taken = getTakenRolesMap();

    (AUTOBATTLE_ROLES || []).forEach(r => {
      const holder = taken.get(r.id);
      const isMine = r.id === state.myAutoRoleId;
      const isTakenByOther = Boolean(holder && holder.id !== state.myId);
      const card = document.createElement('div');
      card.className = 'weapon-card' + (isMine ? ' selected' : '') + (isTakenByOther ? ' is-taken' : '');
      card.title = `${r.skill1.desc} / ${r.ult.desc}`;
      card.innerHTML = `
        <canvas width="60" height="60" class="weapon-preview"></canvas>
        <div class="weapon-info">
          <span class="weapon-badge">${r.raceIcon} ${r.raceName} · ${r.weaponName}</span>
          <h4 class="weapon-name">${r.roleName}</h4>
          <div class="weapon-desc">${r.skill1.name}: ${r.skill1.desc}</div>
          <div class="weapon-special"> зв. Ульта: <span style="font-weight:normal; color:#555;">${r.ult.name} — ${r.ult.desc}</span></div>
          ${isTakenByOther ? `<div class="taken-badge"> Занято (${App.escapeHtml(holder.name || 'игрок')})</div>` : ''}
        </div>
      `;
      if (!isTakenByOther) card.onclick = () => selectAutoRole(r.id);
      container.appendChild(card);
      if (App.drawAutoRolePreview) App.drawAutoRolePreview(card.querySelector('canvas'), r, r.color);
    });
  }

  Object.assign(App, {
    AUTO_PRESETS: PRESETS,
    updateAutoStatDisplays, changeAutoStat, applyAutoPreset,
    selectAutoRole, selectRandomAutoRole, renderAutoRoleCards
  });
})();
