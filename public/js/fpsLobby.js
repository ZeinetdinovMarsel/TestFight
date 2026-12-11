(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { FPS_MAPS, FPS_WEAPON_SKINS, FPS_SUBMODES } = Shared;

  function selectFpsSubMode(subId) {
    if (!state.isAdmin || state.roomStatus !== 'LOBBY') return false;
    state.fpsSubMode = subId || 'fps';
    renderFpsSubmodes();
    App.send({ type: 'set_fps_submode', subMode: state.fpsSubMode });
    return true;
  }

  function renderFpsSubmodes() {
    const box = $('fpsSubmodesContainer');
    if (!box) return;
    box.replaceChildren();
    const cur = state.gameMode && state.gameMode !== 'fps' && state.gameMode.startsWith('fps') ? state.gameMode : (state.fpsSubMode || 'fps');
    const isAdmin = Boolean(state.isAdmin);
    (FPS_SUBMODES || []).forEach(sm => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-mini-card' + (cur === sm.id ? ' selected' : '') + (!isAdmin ? ' locked' : '');
      btn.disabled = !isAdmin;
      const ico = App.sketchIconSvg ? App.sketchIconSvg(sm.id === 'fps_infect' ? 'skull' : 'crosshair', 16) : '';
      btn.innerHTML = `<div class="track-mini-icon">${ico}</div><div class="track-mini-meta"><b>${sm.shortName}</b><span>${sm.tag}</span></div>`;
      btn.onclick = () => selectFpsSubMode(sm.id);
      box.appendChild(btn);
    });
  }

  function selectFpsMap(mapId) {
    if (!state.isAdmin || state.roomStatus !== 'LOBBY') return false;
    state.fpsMapId = mapId || 'random';
    renderFpsMaps();
    App.send({ type: 'set_fps_map', mapId: state.fpsMapId });
    return true;
  }

  function selectFpsSkin(skinId) {
    if (!FPS_WEAPON_SKINS || !FPS_WEAPON_SKINS.some(s => s.id === skinId)) return false;
    state.myFpsSkinId = skinId;
    if (typeof localStorage !== 'undefined') localStorage.setItem('pencil_fps_skin', skinId);
    renderFpsSubmodes();
    renderFpsSkins();
    if (App.sendProfile) App.sendProfile();
    return true;
  }

  function renderFpsSkins() {
    const box = $('fpsSkinsContainer');
    if (!box) return;
    box.replaceChildren();
    const cur = state.myFpsSkinId || 'asiimov';
    const skins = FPS_WEAPON_SKINS || [];
    const sel = skins.find(s => s.id === cur) || skins[0];
    if ($('fpsSkinSelectedName') && sel) $('fpsSkinSelectedName').textContent = sel.name;

    skins.forEach(sk => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-mini-card' + (cur === sk.id ? ' selected' : '');
      const prevHtml = `<canvas class="track-mini-cnv" width="66" height="36" data-skin-id="${sk.id}" style="background:#fffdf6;"></canvas>`;
      btn.innerHTML = `${prevHtml}<div class="track-mini-meta"><b>${sk.name}</b><span>${sk.tag}</span></div>`;
      btn.onclick = () => selectFpsSkin(sk.id);
      box.appendChild(btn);

      const c = btn.querySelector('canvas');
      const pctx = c && c.getContext ? c.getContext('2d') : null;
      if (pctx && App.drawFpsGun2D) {
        pctx.clearRect(0, 0, 66, 36);
        pctx.strokeStyle = 'rgba(130,165,195,0.22)'; pctx.lineWidth = 1;
        pctx.beginPath(); pctx.moveTo(0, 12); pctx.lineTo(66, 12); pctx.moveTo(0, 24); pctx.lineTo(66, 24); pctx.stroke();
        pctx.save(); pctx.translate(32, 16); pctx.scale(0.38, 0.38);
        App.drawFpsGun2D(pctx, 5, sk.id, true);
        pctx.restore();
      }
    });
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
      const ico = App.sketchIconSvg ? App.sketchIconSvg(id === 'random' ? 'dice' : 'crosshair', 16) : (icon || '');
      btn.innerHTML = `<div class="track-mini-icon">${ico}</div><div class="track-mini-meta"><b>${name}</b><span>${desc}</span></div>`;
      btn.onclick = () => selectFpsMap(id);
      return btn;
    };

    box.appendChild(makeCard('random', '', 'Случайная', 'Автовыбор из 4 карт'));
    (FPS_MAPS || []).forEach(m => box.appendChild(makeCard(m.id, m.icon, m.name, m.desc)));
    renderFpsSubmodes();
    renderFpsSkins();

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
          if ($('fpsSensHudVal')) $('fpsSensHudVal').textContent = ` ${nv.toFixed(1)}x`;
        };
      }
    }
  }

  App.renderFpsMaps = renderFpsMaps;
  App.selectFpsMap = selectFpsMap;
  App.renderFpsSubmodes = renderFpsSubmodes;
  App.selectFpsSubMode = selectFpsSubMode;
  App.renderFpsSkins = renderFpsSkins;
  App.selectFpsSkin = selectFpsSkin;
})();
