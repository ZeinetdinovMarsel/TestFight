(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, RACE_TILT, isoPoly, drawExtrudedBox } = App;

  function drawTornado25D(tor, camX, camY, now) {
    const sx = tor.x - camX, sy = (tor.y - camY) * RACE_TILT;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, tor.r * 0.9, tor.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 7; k++) {
      const z = k * 10;
      const rad = 11 + k * 6.5;
      const wobX = Math.sin(now * 9 + k * 0.9) * (4 + k * 1.4);
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(217, 119, 6, 0.72)' : 'rgba(148, 163, 184, 0.78)';
      ctx.lineWidth = 3.6 - k * 0.25;
      ctx.beginPath();
      ctx.ellipse(sx + wobX, sy - z, rad, rad * 0.56, now * 3 + k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#78350f';
    for (let d = 0; d < 5; d++) {
      const a = now * 7 + d * 1.25;
      const rad = 20 + (d % 3) * 14;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * rad, sy - 14 - d * 9 + Math.sin(a) * rad * 0.4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStrike25D(st, camX, camY, now) {
    const sx = st.x - camX, sy = (st.y - camY) * RACE_TILT;
    ctx.save();
    if (st.warnT > 0) {
      const frac = 1 - st.warnT / Math.max(0.1, st.maxWarn || 1.6);
      const col = st.kind === 'lightning' ? '#eab308' : st.kind === 'meteor' ? '#ef4444' : '#f97316';
      ctx.fillStyle = col; ctx.globalAlpha = 0.16 + frac * 0.22;
      ctx.beginPath(); ctx.ellipse(sx, sy, st.r, st.r * RACE_TILT, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85; ctx.strokeStyle = col; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(sx, sy, st.r, st.r * RACE_TILT, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(sx, sy, st.r * frac, st.r * frac * RACE_TILT, 0, 0, Math.PI * 2); ctx.stroke();
      if (st.kind === 'meteor' && frac > 0.25) {
        const dropZ = (1 - frac) * 190;
        ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sx + dropZ * 0.22, sy - dropZ, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const alpha = Math.max(0, st.doneT / 0.65);
    ctx.globalAlpha = alpha;
    if (st.kind === 'lightning') {
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 18, sy - 220); ctx.lineTo(sx - 12, sy - 135); ctx.lineTo(sx + 14, sy - 72); ctx.lineTo(sx, sy); ctx.stroke();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sx, sy, st.r * (1.2 - alpha * 0.4), st.r * RACE_TILT * (1.2 - alpha * 0.4), 0, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = st.kind === 'meteor' ? '#f97316' : '#334155';
      ctx.beginPath(); ctx.ellipse(sx, sy, st.r * 0.9, st.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(sx, sy - 8, st.r * (1.3 - alpha * 0.5), st.r * 0.65 * (1.3 - alpha * 0.5), 0, 0, Math.PI * 2); ctx.stroke();
    }
    void now;
    ctx.restore();
  }

  function drawEventNode25D(nd, camX, camY, now) {
    const sx = nd.x - camX, sy = (nd.y - camY) * RACE_TILT;
    ctx.save();
    if (nd.kind === 'candy' || nd.kind === 'loot_coin') {
      const bob = 12 + Math.sin(now * 5 + nd.x) * 4;
      ctx.fillStyle = nd.kind === 'candy' ? 'rgba(236, 72, 153, 0.25)' : 'rgba(250, 204, 21, 0.26)';
      ctx.beginPath(); ctx.ellipse(sx, sy, 15, 9, 0, 0, Math.PI * 2); ctx.fill();
      if (nd.kind === 'candy') {
        drawExtrudedBox(ctx, sx, sy, now * 2.2, 10, 10, 12, '#be185d', '#f472b6', '#831843', bob);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(sx, sy - bob - 6, 3.5, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sx, sy - bob, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else if (nd.kind === 'overdrive' || nd.kind === 'emp_hazard') {
      const col = nd.kind === 'overdrive' ? '#22d3ee' : '#f43f5e';
      ctx.strokeStyle = col; ctx.lineWidth = 3.2;
      ctx.fillStyle = nd.kind === 'overdrive' ? 'rgba(34, 211, 238, 0.16)' : 'rgba(244, 63, 94, 0.18)';
      ctx.beginPath(); ctx.ellipse(sx, sy, nd.r, nd.r * RACE_TILT, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(sx, sy - 22 - Math.sin(now * 6) * 4, nd.r * 0.72, nd.r * RACE_TILT * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (nd.kind === 'ufo_boost' || nd.kind === 'ufo_shock') {
      const good = nd.kind === 'ufo_boost';
      const col = good ? 'rgba(34, 197, 94, 0.24)' : 'rgba(236, 72, 153, 0.26)';
      const edge = good ? '#22c55e' : '#ec4899';
      isoPoly(ctx, [[sx - 10, sy - 68], [sx + 10, sy - 68], [sx + nd.r * 0.85, sy], [sx - nd.r * 0.85, sy]], col, edge, 1.4);
      ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy - 74, 22, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = good ? '#86efac' : '#f9a8d4';
      ctx.beginPath(); ctx.ellipse(sx, sy - 80, 11, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  App.pushRaceEventQueue = function pushRaceEventQueue(queue, tr, snap, camX, camY, now) {
    const ev = snap && snap.trackEvent;
    if (!ev) return;
    (ev.tornadoes || []).forEach(tor => queue.push({ y: tor.y, draw: () => drawTornado25D(tor, camX, camY, now) }));
    (ev.strikes || []).forEach(st => queue.push({ y: st.y, draw: () => drawStrike25D(st, camX, camY, now) }));
    (ev.nodes || []).forEach(nd => queue.push({ y: nd.y, draw: () => drawEventNode25D(nd, camX, camY, now) }));
    void tr;
  };

  App.drawRaceWeatherOverlay = function drawRaceWeatherOverlay(tr, snap, viewW, viewH, now) {
    const ev = snap && snap.trackEvent;
    const type = (ev && ev.type) || (tr && tr.eventType);
    if (!type) return;
    ctx.save();
    if (type === 'thunderstorm' || type === 'storm_rain') {
      ctx.strokeStyle = type === 'thunderstorm' ? 'rgba(186, 230, 253, 0.42)' : 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 97 + now * 380) % (viewW + 120)) - 60;
        const ry = ((i * 73 + now * 680) % (viewH + 80)) - 40;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 14, ry + 26);
      }
      ctx.stroke();
      if (type === 'thunderstorm' && ev && (ev.strikes || []).some(s => s.doneT > 0.42)) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'; ctx.fillRect(0, 0, viewW, viewH);
      }
    } else if (type === 'blizzard_ice') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 109 + now * 75 + Math.sin(now * 1.6 + i) * 22) % viewW + viewW) % viewW;
        const sy = ((i * 79 + now * 68) % viewH);
        ctx.beginPath(); ctx.arc(sx, sy, 1.8 + (i % 2), 0, Math.PI * 2); ctx.fill();
      }
    } else if ((type === 'crosswind' || type === 'tornado') && (!ev || ev.windPower > 0.1 || type === 'tornado')) {
      const a = ev ? ev.windAngle : 0.4;
      const ca = Math.cos(a), sa = Math.sin(a);
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.2)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const x0 = ((i * 190 + now * 260) % viewW), y0 = ((i * 115) % viewH);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + ca * 38, y0 + sa * 38); ctx.stroke();
      }
    } else if (type === 'meteor_eruption') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
      for (let i = 0; i < 24; i++) {
        const ex = ((i * 113 + Math.sin(now * 2 + i) * 28) % viewW);
        const ey = viewH - ((i * 71 + now * 95) % viewH);
        ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (type === 'sugar_rush') {
      const cols = ['#f472b6', '#38bdf8', '#facc15', '#4ade80'];
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = cols[i % cols.length];
        const sx = ((i * 121 + Math.sin(now * 2 + i) * 20) % viewW);
        const sy = ((i * 63 + now * 85) % viewH);
        ctx.fillRect(sx, sy, 5, 5);
      }
    }
    ctx.restore();
  };
})();
