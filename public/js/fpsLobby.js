(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { FPS_MAPS } = Shared;

  function selectFpsMap(mapId) {
    if (!state.isAdmin || state.roomStatus !== 'LOBBY') return false;
    state.fpsMapId = mapId || 'random';
    renderFpsMaps();
    App.send({ type: 'set_fps_map', mapId: state.fpsMapId });
    return true;
  }

  function renderFpsMaps() {
    const box = $('fpsMapsContainer');
    if (!box) return;
    box.replaceChildren();
    const cur = state.fpsMapId || 'random';
    const isAdmin = Boolean(state.isAdmin);

    const makeCard = (id, icon, name, desc) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-mini-card' + (cur === id ? ' selected' : '') + (!isAdmin ? ' locked' : '');
      btn.disabled = !isAdmin;
      btn.innerHTML = `<div class="track-mini-icon">${icon}</div><div class="track-mini-meta"><b>${name}</b><span>${desc}</span></div>`;
      btn.onclick = () => selectFpsMap(id);
      return btn;
    };

    box.appendChild(makeCard('random', '🎲', 'Случайная', 'Автовыбор из 4 карт'));
    (FPS_MAPS || []).forEach(m => box.appendChild(makeCard(m.id, m.icon, m.name, m.desc)));

    const sl = $('fpsSensLobby');
    const lb = $('fpsSensLobbyVal');
    if (sl && App.fpsNet) {
      const sVal = App.fpsNet.getSens();
      sl.value = String(sVal);
      if (lb) lb.textContent = `${sVal.toFixed(1)}x`;
      if (!sl.dataset.bound) {
        sl.dataset.bound = '1';
        sl.oninput = () => {
          const nv = App.fpsNet.setSens(sl.value);
          if ($('fpsSensLobbyVal')) $('fpsSensLobbyVal').textContent = `${nv.toFixed(1)}x`;
          if ($('fpsSensHudVal')) $('fpsSensHudVal').textContent = `🎯 ${nv.toFixed(1)}x`;
        };
      }
    }
  }

  App.renderFpsMaps = renderFpsMaps;
  App.selectFpsMap = selectFpsMap;
})();
