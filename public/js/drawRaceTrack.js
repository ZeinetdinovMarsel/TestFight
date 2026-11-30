(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, RACE_TILT, isoPoly, drawExtrudedBox, buildRaceProps, drawRaceBackdropGrid } = App;

  let trackCache = null;
  let trackCacheId = '';
  let cachedProps = [];

  function buildStaticTrackCanvas(tr) {
    const c = document.createElement('canvas');
    c.width = tr.w;
    c.height = Math.ceil(tr.h * RACE_TILT) + 40;
    const g = c.getContext('2d');
    drawRaceBackdropGrid(g, tr, c.width, c.height);

    const s = tr.samples || [];
    if (!s.length) return c;
    const strokeGround = (w, col, dash = [], ox = 0, oy = 0) => {
      g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
      g.setLineDash(dash);
      g.beginPath();
      s.forEach((pt, i) => {
        const px = pt.x + ox, py = pt.y * RACE_TILT + oy;
        if (i) g.lineTo(px, py); else g.moveTo(px, py);
      });
      g.closePath(); g.stroke(); g.setLineDash([]);
    };

    const rw = tr.roadHalfWidth * 2;
    // Ground projection under 45 deg with extruded depth wall
    g.save();
    g.scale(1, RACE_TILT);
    const strokeIso = (w, col, dash = [], oy = 0) => {
      g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round';
      g.setLineDash(dash); g.beginPath();
      s.forEach((pt, i) => (i ? g.lineTo(pt.x, pt.y + oy / RACE_TILT) : g.moveTo(pt.x, pt.y + oy / RACE_TILT)));
      g.closePath(); g.stroke(); g.setLineDash([]);
    };

    const pal = tr.palette || {};
    const roadCol = pal.asphalt || '#3f4959';
    const curbA = pal.curbA || '#ef4444';
    const curbB = pal.curbB || '#f8fafc';
    const shade = App.shadeHex || (c => c);

    strokeIso(rw + 106, 'rgba(15, 23, 42, 0.24)', [], 24);
    strokeIso(rw + 94, '#1e293b', [], 18);
    strokeIso(rw + 90, '#475569', [], 10);
    strokeIso(rw + 86, '#94a3b8', [], 3);
    strokeIso(rw + 74, pal.shoulder || '#ede4cb');
    strokeIso(rw + 22, shade(curbA, -0.22), [], 6);
    strokeIso(rw + 22, curbA);
    strokeIso(rw + 22, curbB, [20, 20]);
    strokeIso(rw, shade(roadCol, -0.18), [], 6);
    strokeIso(rw, shade(roadCol, -0.08));
    strokeIso(rw - 12, roadCol);
    strokeIso(rw - 60, shade(roadCol, 0.08));
    strokeIso(3.5, 'rgba(241, 245, 249, 0.45)', [20, 22]);

    // Painted directional lane chevrons around the track
    g.strokeStyle = 'rgba(255, 253, 244, 0.26)';
    g.lineWidth = 3;
    for (let i = 6; i < s.length; i += Math.max(8, Math.floor(s.length / 10))) {
      const pt = s[i];
      g.save(); g.translate(pt.x, pt.y); g.rotate(pt.angle);
      g.beginPath(); g.moveTo(-10, -14); g.lineTo(6, 0); g.lineTo(-10, 14); g.stroke();
      g.restore();
    }

    // Checkered Start / Finish strips
    const sf = s[0];
    g.save();
    g.translate(sf.x, sf.y); g.rotate(sf.angle);
    const segs = 12, cell = rw / segs;
    for (let col = 0; col < 2; col++) {
      for (let row = 0; row < segs; row++) {
        g.fillStyle = (col + row) % 2 === 0 ? '#0f172a' : '#ffffff';
        g.fillRect(-cell + col * cell, -tr.roadHalfWidth + row * cell, cell, cell);
      }
    }
    g.restore();

    // Flat floor boost chevrons & ink patches on asphalt
    (tr.boostPads || []).forEach(pad => {
      g.save(); g.translate(pad.x, pad.y); g.rotate(pad.angle);
      g.fillStyle = '#0369a1'; g.strokeStyle = '#38bdf8'; g.lineWidth = 2.4;
      g.beginPath(); g.roundRect(-24, -18, 48, 36, 7); g.fill(); g.stroke();
      g.strokeStyle = '#fef08a'; g.lineWidth = 3.6;
      [-10, 3].forEach(ox => { g.beginPath(); g.moveTo(ox - 6, -9); g.lineTo(ox + 6, 0); g.lineTo(ox - 6, 9); g.stroke(); });
      g.restore();
    });

    (tr.inkPatches || []).forEach(p => {
      g.save();
      g.fillStyle = 'rgba(30, 27, 75, 0.8)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(99, 102, 241, 0.35)'; g.beginPath(); g.arc(p.x + p.r * 0.35, p.y - p.r * 0.25, p.r * 0.42, 0, Math.PI * 2); g.fill();
      g.restore();
    });
    g.restore();
    void strokeGround;
    return c;
  }

  function draw3DRamp(ramp, camX, camY) {
    const sx = ramp.x - camX, sy = (ramp.y - camY) * RACE_TILT;
    const ca = Math.cos(ramp.angle), sa = Math.sin(ramp.angle);
    const p = (lx, ly, z) => [sx + lx * ca - ly * sa, sy + (lx * sa + ly * ca) * RACE_TILT - z];
    const b0 = p(-26, -30, 0), b1 = p(26, -30, 0), b2 = p(26, 30, 0), b3 = p(-26, 30, 0);
    const t1 = p(26, -30, 24), t2 = p(26, 30, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath(); ctx.moveTo(b0[0] + 6, b0[1] + 4); ctx.lineTo(b1[0] + 6, b1[1] + 4); ctx.lineTo(b2[0] + 6, b2[1] + 4); ctx.lineTo(b3[0] + 6, b3[1] + 4); ctx.closePath(); ctx.fill();
    isoPoly(ctx, [b1, b2, t2, t1], '#b45309', '#451a03', 1.8);
    isoPoly(ctx, [b0, b1, t1], '#d97706', '#451a03', 1.8);
    isoPoly(ctx, [b3, b2, t2], '#d97706', '#451a03', 1.8);
    isoPoly(ctx, [b0, t1, t2, b3], '#f59e0b', '#78350f', 2);
    const midL = p(-8, 0, 7), midR = p(14, 0, 17);
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(midL[0], midL[1]); ctx.lineTo(midR[0], midR[1]); ctx.stroke();
  }

  function draw3DBumper(b, camX, camY) {
    const sx = b.x - camX, sy = (b.y - camY) * RACE_TILT;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; ctx.beginPath(); ctx.ellipse(sx + 5, sy + 3, b.r, b.r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, b.r, b.r * 0.62, 0, 0, Math.PI); ctx.lineTo(sx - b.r, sy - 16); ctx.ellipse(sx, sy - 16, b.r, b.r * 0.62, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f43f5e'; ctx.beginPath(); ctx.ellipse(sx, sy - 16, b.r, b.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.ellipse(sx, sy - 17, b.r * 0.52, b.r * 0.33, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(sx - b.r * 0.2, sy - 19, b.r * 0.16, b.r * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  }

  function draw3DSpinner(sp, camX, camY) {
    const sx = sp.x - camX, sy = (sp.y - camY) * RACE_TILT;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'; ctx.beginPath(); ctx.ellipse(sx + 5, sy + 3, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
    drawExtrudedBox(ctx, sx, sy, sp.angle, sp.arm, 8, 22, '#64748b', '#e2e8f0', '#0f172a');
    ctx.fillStyle = '#f59e0b'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy - 23, 12, 8.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function draw3DCoin(c, camX, camY, now, idx) {
    if (!c.ready) return;
    const sx = c.x - camX, sy = (c.y - camY) * RACE_TILT;
    const bob = 12 + Math.sin(now * 5 + idx) * 3.5;
    const rx = Math.max(3.2, Math.abs(Math.cos(now * 3.8 + idx)) * 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)'; ctx.beginPath(); ctx.ellipse(sx, sy, 8.5, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.ellipse(sx + 1.8, sy - bob + 1.2, rx, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.ellipse(sx, sy - bob, rx, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (rx > 4.5) {
      ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(sx, sy - bob - 5); ctx.lineTo(sx, sy - bob + 5); ctx.stroke();
    }
  }

  function draw3DBox(b, camX, camY, now, idx) {
    const sx = b.x - camX, sy = (b.y - camY) * RACE_TILT;
    if (!b.ready) {
      ctx.save(); ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(sx, sy, 14, 9, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      return;
    }
    const zFloat = 15 + Math.sin(now * 4 + idx) * 4.5;
    const hue = Math.floor((now * 120 + idx * 45) % 360);
    ctx.fillStyle = `hsla(${hue}, 90%, 60%, 0.22)`; ctx.beginPath(); ctx.ellipse(sx, sy, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, 12, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    drawExtrudedBox(ctx, sx, sy, now * 1.5 + idx, 13.5, 13.5, 23, `hsl(${hue}, 82%, 44%)`, `hsl(${hue}, 95%, 70%)`, '#1e293b', zFloat);
    ctx.font = 'bold 17px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#0f172a'; ctx.strokeText('?', sx, sy - zFloat - 7);
    ctx.fillStyle = '#ffffff'; ctx.fillText('?', sx, sy - zFloat - 7);
  }

  function draw3DPortal(pt, camX, camY, now) {
    [[pt.inX, pt.inY, '#7c3aed', '🌀'], [pt.outX, pt.outY, '#06b6d4', '✨']].forEach(([px, py, col, ico]) => {
      const sx = px - camX, sy = (py - camY) * RACE_TILT;
      for (let k = 0; k < 3; k++) {
        const z = ((now * 28 + k * 14) % 42);
        ctx.save(); ctx.globalAlpha = 1 - z / 44; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(sx, sy - z, pt.r * (1 - z * 0.008), pt.r * 0.65 * (1 - z * 0.008), 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(ico, sx, sy - 16);
    });
  }

  function drawStartArch(sf, rw, camX, camY, upperOnly) {
    const sx = sf.x - camX, sy = (sf.y - camY) * RACE_TILT;
    const hw = rw * 0.5 + 16;
    const lx = sx + sf.nx * -hw, ly = sy + sf.ny * -hw * RACE_TILT;
    const rx = sx + sf.nx * hw, ry = sy + sf.ny * hw * RACE_TILT;
    if (!upperOnly) {
      drawExtrudedBox(ctx, lx, ly, sf.angle, 7, 7, 58, '#475569', '#94a3b8', '#0f172a');
      drawExtrudedBox(ctx, rx, ry, sf.angle, 7, 7, 58, '#475569', '#94a3b8', '#0f172a');
      return;
    }
    isoPoly(ctx, [[lx - 8, ly - 58], [rx + 8, ry - 58], [rx + 8, ry - 40], [lx - 8, ly - 40]], '#facc15', '#0f172a', 2.2);
    isoPoly(ctx, [[lx - 8, ly - 63], [rx + 8, ry - 63], [rx + 8, ry - 58], [lx - 8, ly - 58]], '#fde047', '#0f172a', 1.6);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillText('🏁 ТЕТРАДНЫЙ СТАРТ 🏁', (lx + rx) / 2, (ly + ry) / 2 - 45);
  }

  function ensureTrackCache(tr) {
    if (!trackCache || trackCacheId !== tr.id) {
      trackCache = buildStaticTrackCanvas(tr);
      trackCacheId = tr.id;
      cachedProps = buildRaceProps(tr);
    }
    return { canvas: trackCache, props: cachedProps };
  }

  App.resetRaceTrackCache = () => { trackCache = null; trackCacheId = ''; cachedProps = []; };
  Object.assign(App, { ensureTrackCache, draw3DRamp, draw3DBumper, draw3DSpinner, draw3DCoin, draw3DBox, draw3DPortal, drawStartArch });
})();
