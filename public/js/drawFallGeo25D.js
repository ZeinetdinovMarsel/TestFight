(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx } = App;
  const TILT = 0.60;
  const BASE_Y = 128;

  App.FALL_TILT = TILT;
  App.FALL_BASE_Y = BASE_Y;
  App.fallProj = (x, y, z = 0, camX = 0) => [x - camX, BASE_Y + y * TILT - z];

  function poly(pts, col, stroke = '#3f3848', lw = 1.6, alpha = 0.34) {
    if (App.isoPoly) { App.isoPoly(ctx, pts, col, stroke, lw, alpha); return; }
    ctx.save(); ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.fill();
    if (lw > 0) { ctx.globalAlpha = 0.92; ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
    ctx.restore();
  }

  function hatchRect(x, y, w, h, z, col, stroke = '#334155', alpha = 0.32) {
    const p0 = App.fallProj(x, y, z), p1 = App.fallProj(x + w, y, z);
    const p2 = App.fallProj(x + w, y + h, z), p3 = App.fallProj(x, y + h, z);
    poly([p0, p1, p2, p3], col, stroke, 1.5, alpha);
  }

  function box3D(x, y, w, h, z0, z1, topCol, frontCol, stroke = '#1e293b') {
    const t0 = App.fallProj(x, y, z1), t1 = App.fallProj(x + w, y, z1);
    const t2 = App.fallProj(x + w, y + h, z1), t3 = App.fallProj(x, y + h, z1);
    const b2 = App.fallProj(x + w, y + h, z0), b3 = App.fallProj(x, y + h, z0);
    const b1 = App.fallProj(x + w, y, z0);
    if (b2[1] > t2[1] + 1) poly([t3, t2, b2, b3], frontCol, stroke, 1.5, 0.52);
    if (b1[0] > t2[0] + 0.5 || t1[1] < b1[1]) poly([t1, t2, b2, b1], frontCol, stroke, 1.3, 0.42);
    poly([t0, t1, t2, t3], topCol, stroke, 1.7, 0.36);
  }

  App.fallGeoPoly = poly;
  App.fallGeoBox3D = box3D;

  App.drawFallFloor25D = function drawFallFloor25D(course, snap, camX, viewW, now) {
    const pal = (course && course.palette) || {};
    ctx.save();
    ctx.translate(-camX, 0);

    // Orthographic 45-degree compressed notebook backdrop grid
    ctx.strokeStyle = pal.gridCol || 'rgba(130, 165, 195, 0.22)'; ctx.lineWidth = 1;
    const gx0 = Math.floor(camX / 40) * 40, gx1 = camX + viewW + 40;
    for (let x = gx0; x <= gx1; x += 40) { ctx.beginPath(); ctx.moveTo(x, BASE_Y); ctx.lineTo(x, BASE_Y + course.h * TILT); ctx.stroke(); }
    for (let y = 0; y <= course.h; y += 48) {
      const sy = BASE_Y + y * TILT;
      ctx.beginPath(); ctx.moveTo(gx0, sy); ctx.lineTo(gx1, sy); ctx.stroke();
    }

    // Thick 3D floating arena slab cliff below bottom rim
    const vL = Math.max(0, camX - 40), vR = Math.min(course.w, camX + viewW + 40);
    if (vR > vL) {
      const topY = BASE_Y + 32 * TILT, botY = BASE_Y + (course.h - 32) * TILT;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(vL, botY + 34, vR - vL, 14);
      poly([[vL, botY], [vR, botY], [vR, botY + 34], [vL, botY + 34]], pal.cliffCol || '#64748b', '#1e293b', 2, 0.48);
      ctx.fillStyle = pal.floorBg || 'rgba(255, 253, 244, 0.62)';
      ctx.fillRect(vL, topY, vR - vL, botY - topY);
      if (pal.dark) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
        for (let sx = Math.floor(vL / 90) * 90; sx < vR; sx += 90) {
          ctx.beginPath(); ctx.arc(sx + 25, topY + 40 + ((sx * 7) % Math.max(40, botY - topY - 80)), 1.6, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.strokeStyle = pal.dark ? '#38bdf8' : '#3f3848'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(vL, topY); ctx.lineTo(vR, topY); ctx.moveTo(vL, botY); ctx.lineTo(vR, botY); ctx.stroke();
    }

    // Recessed 3D abyss pits with deep inner cliff walls & bubbling biome abyss at z=-56
    (course.pits || []).forEach(p => {
      if (p.x + p.w < camX - 40 || p.x > camX + viewW + 40) return;
      const depth = -56;
      const ul = App.fallProj(p.x, p.y, 0), ur = App.fallProj(p.x + p.w, p.y, 0);
      const ll = App.fallProj(p.x, p.y + p.h, 0), lr = App.fallProj(p.x + p.w, p.y + p.h, 0);
      const dul = App.fallProj(p.x, p.y, depth), dur = App.fallProj(p.x + p.w, p.y, depth);
      const dll = App.fallProj(p.x, p.y + p.h, depth), dlr = App.fallProj(p.x + p.w, p.y + p.h, depth);

      poly([dul, dur, dlr, dll], pal.pitFloor || '#581c87', '#3b0764', 1.6, 0.58);
      poly([ul, ur, dur, dul], pal.pitWallA || '#334155', '#0f172a', 1.8, 0.64);
      poly([ul, dul, dll, ll], pal.pitWallB || '#475569', '#0f172a', 1.6, 0.52);

      ctx.fillStyle = pal.bubbleCol || 'rgba(232, 121, 249, 0.36)';
      for (let bx = p.x + 36; bx < p.x + p.w - 30; bx += 76) {
        const by = p.y + 70 + ((bx * 3) % Math.max(80, p.h - 140));
        const [, sy] = App.fallProj(bx, by, depth);
        ctx.beginPath(); ctx.ellipse(bx, sy, 16 + Math.sin(now * 3 + bx) * 4, 8, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = pal.rimCol || '#facc15'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(ul[0], ul[1]); ctx.lineTo(ur[0], ur[1]); ctx.lineTo(lr[0], lr[1]); ctx.lineTo(ll[0], ll[1]); ctx.closePath(); ctx.stroke();
      ctx.setLineDash([]);
    });

    // Floor surface zones (Zero-G, Sticky pink mud, Ice, Conveyors, Geysers, Shockwaves)
    (course.lowGravZones || []).forEach(gz => {
      if (gz.x + gz.w < camX - 40 || gz.x > camX + viewW + 40) return;
      hatchRect(gz.x, gz.y, gz.w, gz.h, 0, 'rgba(139, 92, 246, 0.45)', '#6d28d9', 0.25);
      ctx.fillStyle = '#4c1d95'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
      for (let y = gz.y + 60; y < gz.y + gz.h - 40; y += 96) {
        const [, sy] = App.fallProj(gz.x, y, (now * 28) % 24);
        ctx.fillText('↑ ZERO-G ↑', gz.x + gz.w * 0.5, sy);
      }
    });
    (course.stickyZones || []).forEach(sz => {
      if (sz.x + sz.w < camX - 40 || sz.x > camX + viewW + 40) return;
      hatchRect(sz.x, sz.y, sz.w, sz.h, 0, '#f472b6', '#be185d', 0.38);
      ctx.fillStyle = 'rgba(255, 228, 230, 0.72)';
      for (let i = 0; i < 6; i++) {
        const bx = sz.x + 22 + ((i * 53) % Math.max(24, sz.w - 40));
        const by = sz.y + 22 + ((i * 67) % Math.max(24, sz.h - 40));
        const [, sy] = App.fallProj(bx, by, 1);
        ctx.beginPath(); ctx.ellipse(bx, sy, 6 + Math.sin(now * 4 + i) * 2, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    });
    (course.iceZones || []).forEach(iz => {
      if (iz.x + iz.w < camX - 40 || iz.x > camX + viewW + 40) return;
      hatchRect(iz.x, iz.y, iz.w, iz.h, 0, '#38bdf8', '#0284c7', 0.32);
    });
    (course.conveyors || []).forEach(cv => {
      if (cv.x + cv.w < camX - 40 || cv.x > camX + viewW + 40) return;
      box3D(cv.x, cv.y, cv.w, cv.h, 0, 5, '#a855f7', '#581c87', '#3b0764');
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4;
      const ang = Math.atan2(cv.vy * TILT, cv.vx), shift = (now * 40) % 24;
      for (let gx = 42; gx < cv.w - 28; gx += 68) {
        for (let gy = 48; gy < cv.h - 28; gy += 72) {
          const [, sy] = App.fallProj(cv.x + gx, cv.y + gy, 6);
          ctx.save(); ctx.translate(cv.x + gx, sy); ctx.rotate(ang);
          ctx.beginPath(); ctx.moveTo(-8 + shift * 0.25, -5); ctx.lineTo(3 + shift * 0.25, 0); ctx.lineTo(-8 + shift * 0.25, 5); ctx.stroke();
          ctx.restore();
        }
      }
    });

    // Rotating 3D turntable carousel discs over pits or floor
    ((snap && snap.turntables) || course.turntables || []).forEach(tb => {
      if (tb.x + tb.r < camX - 40 || tb.x - tb.r > camX + viewW + 40) return;
      const [sx, sy] = App.fallProj(tb.x, tb.y, 0);
      ctx.fillStyle = '#78350f'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, sy + 10, tb.r, tb.r * TILT, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.ellipse(sx, sy, tb.r, tb.r * TILT, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)'; ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        const a = (tb.angle || 0) + i * (Math.PI * 0.5);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * (tb.r - 8), sy + Math.sin(a) * (tb.r - 8) * TILT); ctx.stroke();
      }
    });

    // Geysers & Shockwave emitters
    (snap && snap.geysers || []).forEach(gs => {
      if (gs.x + gs.r < camX - 40 || gs.x - gs.r > camX + viewW + 40) return;
      const [sx, sy] = App.fallProj(gs.x, gs.y, 1);
      ctx.fillStyle = gs.active ? 'rgba(236, 72, 153, 0.62)' : (gs.warn ? 'rgba(245, 158, 11, 0.45)' : 'rgba(190, 24, 93, 0.28)');
      ctx.strokeStyle = '#831843'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(sx, sy, gs.r, gs.r * TILT, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (gs.active) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.beginPath(); ctx.ellipse(sx, sy - 24, gs.r * 0.6, 22, 0, 0, Math.PI * 2); ctx.fill();
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('', sx, sy - 18);
      }
    });

    (snap && snap.shockwaves || []).forEach(sw => {
      if (sw.x + sw.maxR < camX - 40 || sw.x - sw.maxR > camX + viewW + 40) return;
      const [sx, sy] = App.fallProj(sw.x, sw.y, 0);
      if (sw.active && sw.ringR > 6) {
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.ellipse(sx, sy - 3, sw.ringR, sw.ringR * TILT, 0, 0, Math.PI * 2); ctx.stroke();
      }
      box3D(sw.x - 10, sw.y - 10, 20, 20, 0, 24, sw.active ? '#ef4444' : '#f59e0b', '#334155', '#0f172a');
    });

    // 3D Floating Crumbling & Tip-Toe Tiles
    (snap && snap.tiles || []).forEach(tl => {
      if (tl.x + tl.w < camX - 30 || tl.x > camX + viewW + 30) return;
      if (tl.state === 'gone') {
        const p0 = App.fallProj(tl.x, tl.y, 0), p1 = App.fallProj(tl.x + tl.w, tl.y, 0);
        const p2 = App.fallProj(tl.x + tl.w, tl.y + tl.h, 0), p3 = App.fallProj(tl.x, tl.y + tl.h, 0);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.stroke();
        ctx.setLineDash([]); return;
      }
      const warn = tl.state === 'warn', rev = tl.state === 'revealed';
      const wob = warn ? Math.sin(now * 38) * 2.5 : 0;
      box3D(tl.x + wob, tl.y, tl.w, tl.h, -10, warn ? -2 : 2, warn ? '#f97316' : (rev ? '#22c55e' : '#60a5fa'), warn ? '#9a3412' : (rev ? '#15803d' : '#1e40af'));
    });

    // Checkpoints & 2.5D Finish Arch
    (course.checkpoints || []).forEach(cpX => {
      if (cpX < camX - 40 || cpX > camX + viewW + 40) return;
      const a = App.fallProj(cpX, 36, 0), b = App.fallProj(cpX, course.h - 36, 0);
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#0369a1'; ctx.fillText(' ЧЕКПОИНТ', a[0] + 6, a[1] - 6);
    });
    if (course.finishX > camX - 80 && course.finishX < camX + viewW + 80) {
      const f0 = App.fallProj(course.finishX, 36, 0), f1 = App.fallProj(course.finishX, course.h - 36, 0);
      for (let y = f0[1]; y < f1[1]; y += 16) {
        ctx.fillStyle = (Math.floor(y / 16) % 2 === 0) ? '#0f172a' : '#fff'; ctx.fillRect(f0[0], y, 16, 16);
        ctx.fillStyle = (Math.floor(y / 16) % 2 === 0) ? '#fff' : '#0f172a'; ctx.fillRect(f0[0] + 16, y, 16, 16);
      }
      box3D(course.finishX, 34, 24, 24, 0, 56, '#fde047', '#b45309');
      box3D(course.finishX, course.h - 58, 24, 24, 0, 56, '#fde047', '#b45309');
      ctx.font = 'bold 18px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
      ctx.fillText('[1] ФИНИШ [1]', course.finishX + 12, f0[1] - 62);
    }

    ctx.restore();
  };
})();
