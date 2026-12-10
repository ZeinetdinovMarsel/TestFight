(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, Shared } = App;
  const { RACE_KARTS, RACE_TRACKS } = Shared;

  function drawKartPreview(cnv, k, color) {
    if (!cnv) return;
    const c = cnv.getContext('2d');
    c.clearRect(0, 0, cnv.width, cnv.height);
    if (App.drawKart25DModel) {
      App.drawKart25DModel(c, {
        x: cnv.width * 0.5, y: cnv.height * 0.58,
        angle: -0.38, steer: -0.22,
        kartId: k.id, color: color || '#2563eb',
        tilt: 0.62, scale: 0.9, inLobby: true, now: 0
      });
    }
  }

  function drawTrackMiniPreview(cnv, tr) {
    if (!cnv) return;
    const c = cnv.getContext('2d');
    const pal = tr.palette || {};
    c.clearRect(0, 0, cnv.width, cnv.height);
    c.fillStyle = pal.page || '#f8f3e3';
    c.fillRect(0, 0, cnv.width, cnv.height);
    const pts = tr.controlPoints || [];
    if (!pts.length) return;
    const sx = (cnv.width - 10) / (tr.w || 2400);
    const sy = (cnv.height - 10) / (tr.h || 1500);
    c.save();
    c.translate(5, 5);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = pal.curbA || '#ef4444'; c.lineWidth = 6.5;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * sx, y * sy) : c.moveTo(x * sx, y * sy))); c.closePath(); c.stroke();
    c.strokeStyle = pal.asphalt || '#3f4959'; c.lineWidth = 4;
    c.stroke();
    c.restore();
  }

  function selectRaceKart(kartId, opts = {}) {
    if (state.isSpectator) return false;
    const k = (RACE_KARTS || []).find(x => x.id === kartId);
    if (!k) return false;
    state.myKartId = k.id;
    localStorage.setItem('pencil_kart', k.id);
    renderRaceKarts();
    App.sendProfile();
    if (opts.scrollSelected) {
      const box = $('raceKartsContainer');
      const card = box && box.querySelector ? box.querySelector('.weapon-card.selected') : null;
      if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    return true;
  }

  function selectRandomRaceKart() {
    if (state.isSpectator || !RACE_KARTS || !RACE_KARTS.length) return null;
    const pool = RACE_KARTS.length > 1 ? RACE_KARTS.filter(k => k.id !== state.myKartId) : RACE_KARTS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return selectRaceKart(pick.id, { scrollSelected: true }) ? pick : null;
  }

  function selectRaceTrack(trackId) {
    if (!state.isAdmin || state.roomStatus !== 'LOBBY') return false;
    state.raceTrackId = trackId;
    renderRaceTracks();
    App.send({ type: 'set_race_track', trackId });
    return true;
  }

  function selectRandomRaceTrack() {
    if (!state.isAdmin || state.roomStatus !== 'LOBBY' || !RACE_TRACKS || !RACE_TRACKS.length) return null;
    const pool = RACE_TRACKS.length > 1 ? RACE_TRACKS.filter(t => t.id !== state.raceTrackId) : RACE_TRACKS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    selectRaceTrack(pick.id);
    return pick;
  }

  function renderRaceTracks() {
    const box = $('raceTracksContainer');
    if (!box) return;
    box.replaceChildren();
    const cur = state.raceTrackId || 'random';
    const isAdmin = !!state.isAdmin;

    const rndCard = document.createElement('button');
    rndCard.type = 'button';
    rndCard.className = 'track-mini-card' + (cur === 'random' ? ' selected' : '') + (!isAdmin ? ' locked' : '');
    rndCard.disabled = !isAdmin;
    rndCard.innerHTML = `<div class="track-mini-icon">${App.sketchIconSvg ? App.sketchIconSvg('dice', 16) : '?'}</div><div class="track-mini-meta"><b>Случайная карта</b><span>Автовыбор из 10</span></div>`;
    rndCard.onclick = () => selectRaceTrack('random');
    box.appendChild(rndCard);

    (RACE_TRACKS || []).forEach(tr => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'track-mini-card' + (cur === tr.id ? ' selected' : '') + (!isAdmin ? ' locked' : '');
      card.disabled = !isAdmin;
      card.title = `${tr.name}: ${tr.eventDesc || ''}`;
      card.innerHTML = `
        <canvas width="56" height="36" class="track-mini-cnv"></canvas>
        <div class="track-mini-meta">
          <b>${tr.icon || ''} ${tr.name}</b>
          <span>${tr.eventBadge || ''}</span>
        </div>
      `;
      card.onclick = () => selectRaceTrack(tr.id);
      box.appendChild(card);
      drawTrackMiniPreview(card.querySelector('canvas'), tr);
    });
  }

  function renderRaceKarts() {
    const container = $('raceKartsContainer');
    if (!container) return;
    container.replaceChildren();
    (RACE_KARTS || []).forEach(k => {
      const card = document.createElement('div');
      card.className = 'weapon-card' + (k.id === state.myKartId ? ' selected' : '');
      card.title = k.skillDesc || '';
      card.innerHTML = `
        <canvas width="60" height="60" class="weapon-preview"></canvas>
        <div class="weapon-info">
          <span class="weapon-badge">${k.icon} ${k.badge}</span>
          <h4 class="weapon-name">${k.name}</h4>
          <div class="weapon-desc">Скорость: ${Math.round(k.maxSpeed / 2.8)} · Дрифт: x${k.driftBoost.toFixed(2)}</div>
          <div class="weapon-special">[!] [Q] ${k.skillName}: <span style="font-weight:normal; color:#555;">${k.skillDesc}</span></div>
        </div>
      `;
      card.onclick = () => selectRaceKart(k.id);
      container.appendChild(card);
      drawKartPreview(card.querySelector('canvas'), k, state.myColor);
    });
  }

  Object.assign(App, {
    drawKartPreview, selectRaceKart, selectRandomRaceKart, renderRaceKarts,
    selectRaceTrack, selectRandomRaceTrack, renderRaceTracks
  });
})();
