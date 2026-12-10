(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { nearestTrackInfo } = Shared;

  const RACE_TILT = 0.58; // crisp 45-deg orthographic depth ratio

  function shadeHex(hex, amt) {
    if (!hex) return '#94a3b8';
    const d = Math.round(255 * amt), clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    if (hex.startsWith('rgb')) {
      const m = hex.match(/\d+/g);
      return m && m.length >= 3 ? `rgb(${clamp(+m[0] + d)},${clamp(+m[1] + d)},${clamp(+m[2] + d)})` : hex;
    }
    if (hex[0] !== '#' || (hex.length !== 7 && hex.length !== 4)) return hex;
    const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
    const n = parseInt(full.slice(1), 16);
    return `rgb(${clamp((n >> 16) + d)},${clamp(((n >> 8) & 255) + d)},${clamp((n & 255) + d)})`;
  }

  function seededRand(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const HATCH_CACHE = new Map();
  function getHatchPattern(g, col, stroke = '#1e293b') {
    const key = `${col}:${stroke}`;
    let pat = HATCH_CACHE.get(key);
    if (pat !== undefined) return pat;
    if (typeof document === 'undefined' || !g.createPattern) { HATCH_CACHE.set(key, null); return null; }
    const sz = 16, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const p = c.getContext('2d');
    p.strokeStyle = col; p.lineCap = 'round'; p.lineWidth = 1.65; p.globalAlpha = 0.72;
    p.beginPath(); p.moveTo(-4, 16); p.lineTo(16, -4); p.moveTo(0, 20); p.lineTo(20, 0); p.moveTo(-4, 8); p.lineTo(8, -4); p.stroke();
    p.strokeStyle = stroke; p.lineWidth = 0.85; p.globalAlpha = 0.22;
    p.beginPath(); p.moveTo(0, 0); p.lineTo(16, 16); p.moveTo(8, -4); p.lineTo(20, 8); p.moveTo(-4, 8); p.lineTo(8, 20); p.stroke();
    pat = g.createPattern(c, 'repeat');
    HATCH_CACHE.set(key, pat);
    return pat;
  }

  function isoPoly(g, pts, col, stroke = '#3f3848', lw = 1.65, washAlpha = 0.36) {
    if (!pts.length) return;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    const prevA = g.globalAlpha;
    g.globalAlpha = washAlpha;
    g.fillStyle = col;
    g.fill();
    const pat = getHatchPattern(g, col, stroke);
    if (pat) {
      g.globalAlpha = 0.85;
      g.fillStyle = pat;
      g.fill();
    }
    if (lw > 0) {
      g.globalAlpha = 0.92;
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.stroke();
    }
    g.globalAlpha = prevA;
  }

  function drawHatchFace(g, b0, b1, t1, t0, darkAlpha = 0.28) {
    const dx = b1[0] - b0[0], dy = b1[1] - b0[1];
    const steps = Math.max(2, Math.min(7, Math.floor(Math.hypot(dx, dy) / 7)));
    g.save();
    g.strokeStyle = `rgba(15, 23, 42, ${darkAlpha})`;
    g.lineWidth = 1.05;
    g.beginPath();
    for (let i = 1; i < steps; i++) {
      const f = i / steps;
      const f2 = Math.min(1, f + 0.16);
      g.moveTo(b0[0] + dx * f, b0[1] + dy * f);
      g.lineTo(t0[0] + (t1[0] - t0[0]) * f2, t0[1] + (t1[1] - t0[1]) * f2);
    }
    g.stroke();
    g.restore();
  }

  function drawExtrudedBox(g, cx, cy, ang, hw, hh, hTop, sideCol, topCol, stroke = '#1e293b', zBase = 0, tilt = RACE_TILT) {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const p = (lx, ly, z) => [cx + lx * ca - ly * sa, cy + (lx * sa + ly * ca) * tilt - z];
    const base = [p(-hw, -hh, zBase), p(hw, -hh, zBase), p(hw, hh, zBase), p(-hw, hh, zBase)];
    const top = [p(-hw, -hh, zBase + hTop), p(hw, -hh, zBase + hTop), p(hw, hh, zBase + hTop), p(-hw, hh, zBase + hTop)];
    const edges = [];
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      const dx = base[n][0] - base[i][0], dy = base[n][1] - base[i][1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = dy / len, ny = -dx / len;
      const light = (-nx * 0.72 - ny * 0.68) * 0.22;
      edges.push({ yAvg: (base[i][1] + base[n][1]) * 0.5, light, shade: shadeHex(sideCol, light), pts: [base[i], base[n], top[n], top[i]] });
    }
    edges.sort((a, b) => a.yAvg - b.yAvg).forEach(e => {
      isoPoly(g, e.pts, e.shade, stroke, 1.45, 0.38);
      if (e.light < 0) drawHatchFace(g, e.pts[0], e.pts[1], e.pts[2], e.pts[3], 0.34);
    });
    isoPoly(g, top, topCol, stroke, 1.65, 0.32);
  }

  function buildRaceProps(tr) {
    const s = tr.samples || [];
    const props = [];
    if (!s.length || !nearestTrackInfo) return props;
    const rnd = seededRand(tr.id === 'canyon_loop' ? 771 : 337);
    const minClear = tr.roadHalfWidth + 82;

    for (let i = 0; i < 62; i++) {
      const px = 80 + rnd() * (tr.w - 160);
      const py = 80 + rnd() * (tr.h - 160);
      if (nearestTrackInfo(s, px, py).dist < minClear) continue;
      if (i % 6 === 0) props.push({ kind: ['pencil', 'ruler', 'eraser'][i % 3], x: px, y: py, ang: (rnd() - 0.5) * 1.4 });
      else props.push({ kind: 'tree', x: px, y: py, r: 16 + rnd() * 11, h: 24 + rnd() * 14, tint: rnd() > 0.5 });
    }

    const sf = s[0];
    props.push({
      kind: 'grandstand',
      x: sf.x + sf.nx * -(tr.roadHalfWidth + 68),
      y: sf.y + sf.ny * -(tr.roadHalfWidth + 68),
      ang: sf.angle
    });

    (tr.turnSigns || []).forEach(sg => props.push({ kind: 'sign', x: sg.x, y: sg.y, ang: sg.angle }));
    return props;
  }

  function drawRaceBackdropGrid(g, tr, w, h) {
    const pal = (tr && tr.palette) || {};
    g.fillStyle = pal.desk || '#e6dec6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = pal.page || '#f8f3e3';
    g.fillRect(16, 12, w - 32, h - 24);
    g.strokeStyle = pal.dark ? '#334155' : '#94a3b8'; g.lineWidth = 3;
    g.strokeRect(16, 12, w - 32, h - 24);

    // Orthographic 45-degree compressed notebook / blueprint lines
    g.strokeStyle = pal.line || 'rgba(110, 155, 195, 0.24)';
    g.lineWidth = 1;
    const stepX = 40, stepY = 40 * RACE_TILT;
    for (let x = 20; x < w - 20; x += stepX) { g.beginPath(); g.moveTo(x, 12); g.lineTo(x, h - 12); g.stroke(); }
    for (let y = 16; y < h - 12; y += stepY) { g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16, y); g.stroke(); }
    g.strokeStyle = pal.margin || 'rgba(220, 95, 110, 0.42)';
    g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(72, 12); g.lineTo(72, h - 12); g.stroke();
    g.fillStyle = pal.dark ? '#1e293b' : '#d6ceb5'; g.strokeStyle = '#64748b'; g.lineWidth = 1.5;
    for (let y = 70; y < h - 40; y += 90) {
      g.beginPath(); g.ellipse(42, y, 8, 5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (pal.dark) {
      const rnd = seededRand(tr.id === 'cosmic_orbit' ? 999 : 444);
      g.fillStyle = 'rgba(248, 250, 252, 0.55)';
      for (let i = 0; i < 160; i++) {
        g.beginPath(); g.arc(80 + rnd() * (w - 110), 24 + rnd() * (h - 48), 0.8 + rnd() * 1.5, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function draw3DProp(g, prop, sx, sy, now) {
    g.save();
    if (prop.kind === 'tree') {
      const r = prop.r, h = prop.h;
      g.fillStyle = 'rgba(15, 23, 42, 0.18)';
      g.beginPath(); g.ellipse(sx + 7, sy + 2, r * 1.1, r * 0.65, 0, 0, Math.PI * 2); g.fill();
      drawExtrudedBox(g, sx, sy, 0, 4.5, 4, h * 0.56, '#78350f', '#92400e', '#451a03');
      const tiers = [
        [sy - h * 0.62, r, prop.tint ? '#16a34a' : '#15803d'],
        [sy - h * 0.90, r * 0.78, prop.tint ? '#22c55e' : '#16a34a'],
        [sy - h * 1.14, r * 0.50, '#4ade80']
      ];
      tiers.forEach(([cy, tr, col], idx) => {
        if (App.looseInk) {
          const pts = [];
          for (let i = 0; i < 18; i++) {
            const a = (i * Math.PI * 2) / 18;
            const wob = tr * (0.94 + Math.sin(a * 3 + idx) * 0.08);
            pts.push([Math.cos(a) * wob, Math.sin(a) * wob * 0.72]);
          }
          const sp = App.looseInk(pts, col, (prop.tint ? 50 : 60) + idx, (App.state && App.state.sketchFrame || 0) % 3);
          g.drawImage(sp.image, sx + sp.x, cy + sp.y, sp.width, sp.height);
        } else {
          g.fillStyle = col; g.strokeStyle = '#14532d'; g.lineWidth = 1.8;
          g.beginPath(); g.ellipse(sx, cy, tr, tr * 0.72, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        }
      });
    } else if (prop.kind === 'pencil') {
      const ca = Math.cos(prop.ang), sa = Math.sin(prop.ang);
      drawExtrudedBox(g, sx, sy, prop.ang, 44, 10, 15, '#ca8a04', '#facc15', '#78350f');
      drawExtrudedBox(g, sx - ca * 44, sy - sa * 44 * RACE_TILT, prop.ang, 7, 10, 15, '#db2777', '#f9a8d4', '#475569');
      const tipX = sx + ca * 44, tipY = sy + sa * 44 * RACE_TILT - 7;
      const tipEndX = tipX + ca * 18, tipEndY = tipY + sa * 18 * RACE_TILT;
      isoPoly(g, [[tipX - sa * 7, tipY + ca * 5], [tipX + sa * 7, tipY - ca * 5], [tipEndX, tipEndY]], '#fde68a', '#78350f', 1.6);
      isoPoly(g, [[tipX + ca * 11 - sa * 3, tipY + sa * 11 * RACE_TILT + ca * 2], [tipX + ca * 11 + sa * 3, tipY + sa * 11 * RACE_TILT - ca * 2], [tipEndX, tipEndY]], '#1e293b', '#0f172a', 1);
    } else if (prop.kind === 'ruler') {
      drawExtrudedBox(g, sx, sy, prop.ang, 58, 13, 12, '#b45309', '#e5c178', '#5c4323');
      const ca = Math.cos(prop.ang), sa = Math.sin(prop.ang);
      g.strokeStyle = '#5c4323'; g.lineWidth = 1.3;
      for (let t = -48; t <= 48; t += 12) {
        const bx = sx + t * ca + sa * 10, by = sy + (t * sa - ca * 10) * RACE_TILT - 12;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - sa * 6, by + ca * 6 * RACE_TILT); g.stroke();
      }
    } else if (prop.kind === 'eraser') {
      drawExtrudedBox(g, sx, sy, prop.ang, 25, 14, 18, '#db2777', '#f9a8d4', '#475569');
      drawExtrudedBox(g, sx + Math.cos(prop.ang) * 14, sy + Math.sin(prop.ang) * 14 * RACE_TILT, prop.ang, 11, 14, 18.5, '#2563eb', '#93c5fd', '#475569');
    } else if (prop.kind === 'grandstand') {
      drawExtrudedBox(g, sx, sy, prop.ang, 114, 24, 16, '#94a3b8', '#e2e8f0', '#334155');
      drawExtrudedBox(g, sx, sy - 10, prop.ang, 108, 14, 24, '#64748b', '#cbd5e1', '#334155');
      drawExtrudedBox(g, sx, sy - 20, prop.ang, 102, 8, 30, '#dc2626', '#f87171', '#334155');
      const cols = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#a855f7', '#ec4899'];
      for (let fx = -90; fx <= 90; fx += 18) {
        const bounce = Math.abs(Math.sin(now * 5.2 + fx)) * 5;
        const bx = sx + fx * Math.cos(prop.ang), by = sy + fx * Math.sin(prop.ang) * RACE_TILT - 27 - bounce;
        g.fillStyle = cols[Math.abs(fx) % cols.length]; g.strokeStyle = '#1e293b'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(bx, by, 5.5, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else if (prop.kind === 'sign') {
      drawExtrudedBox(g, sx, sy, 0, 3, 3, 24, '#475569', '#64748b', '#0f172a');
      g.save(); g.translate(sx, sy - 28);
      g.fillStyle = '#facc15'; g.strokeStyle = '#1e293b'; g.lineWidth = 2;
      g.beginPath(); g.roundRect(-16, -11, 32, 22, 4); g.fill(); g.stroke();
      g.strokeStyle = '#dc2626'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-6, -5); g.lineTo(5, 0); g.lineTo(-6, 5); g.stroke();
      g.restore();
    }
    g.restore();
  }

  Object.assign(App, { RACE_TILT, shadeHex, isoPoly, drawHatchFace, drawExtrudedBox, buildRaceProps, drawRaceBackdropGrid, draw3DProp });
})();
