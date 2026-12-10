(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_GRENADES, FPS_WEAPON_SKINS, FPS_SKINS_BY_ID } = Shared;

  function resolveSkin(skinOrIdx) {
    const list = FPS_WEAPON_SKINS || [];
    if (typeof skinOrIdx === 'number') return list[skinOrIdx] || list[0] || { base: '#334155', sec: '#92400e', accent: '#cbd5e1', ink: '#0f172a', pattern: 'classic' };
    if (typeof skinOrIdx === 'string' && FPS_SKINS_BY_ID && FPS_SKINS_BY_ID[skinOrIdx]) return FPS_SKINS_BY_ID[skinOrIdx];
    return (FPS_SKINS_BY_ID && FPS_SKINS_BY_ID.asiimov) || list[0] || { base: '#334155', sec: '#92400e', accent: '#cbd5e1', ink: '#0f172a', pattern: 'classic' };
  }

  function paintSkinFill(ctx, bx, by, bw, bh, skin, woodPart) {
    const p = skin.pattern || 'classic';
    if (p === 'classic') {
      const col = woodPart ? '#9a5827' : skin.base;
      const g = ctx.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, woodPart ? '#c2783e' : '#64748b');
      g.addColorStop(0.55, col);
      g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      ctx.fillRect(bx, by, bw, bh);
      if (woodPart) {
        ctx.strokeStyle = 'rgba(69,26,3,0.35)'; ctx.lineWidth = 1.1;
        for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(bx, by + bh * (0.25 + k * 0.25)); ctx.quadraticCurveTo(bx + bw * 0.5, by + bh * (0.1 + k * 0.28), bx + bw, by + bh * (0.3 + k * 0.22)); ctx.stroke(); }
      }
    } else if (p === 'fade') {
      const g = ctx.createLinearGradient(bx, by, bx + bw, by);
      g.addColorStop(0, '#facc15'); g.addColorStop(0.52, '#f43f5e'); g.addColorStop(1, '#7e22ce');
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
    } else if (p === 'asiimov') {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(bx + bw * 0.08, by); ctx.lineTo(bx + bw * 0.36, by); ctx.lineTo(bx + bw * 0.16, by + bh); ctx.lineTo(bx - bw * 0.06, by + bh); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(bx + bw * 0.58, by); ctx.lineTo(bx + bw * 0.84, by); ctx.lineTo(bx + bw * 0.68, by + bh); ctx.lineTo(bx + bw * 0.44, by + bh); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.moveTo(bx + bw * 0.40, by); ctx.lineTo(bx + bw * 0.50, by); ctx.lineTo(bx + bw * 0.34, by + bh); ctx.lineTo(bx + bw * 0.24, by + bh); ctx.closePath(); ctx.fill();
    } else if (p === 'dragon') {
      const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      g.addColorStop(0, '#eab308'); g.addColorStop(1, '#854d0e');
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#991b1b';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(bx + bw * (0.1 + i * 0.23), by + bh); ctx.lineTo(bx + bw * (0.22 + i * 0.23), by + bh * 0.22); ctx.lineTo(bx + bw * (0.34 + i * 0.23), by + bh); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(bx + bw * 0.1, by + bh * 0.5); ctx.bezierCurveTo(bx + bw * 0.38, by, bx + bw * 0.62, by + bh, bx + bw * 0.92, by + bh * 0.4); ctx.stroke();
    } else if (p === 'hyper') {
      ctx.fillStyle = '#1e1b4b'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#ec4899';
      ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.8); ctx.quadraticCurveTo(bx + bw * 0.35, by, bx + bw * 0.65, by + bh * 0.65); ctx.lineTo(bx + bw, by + bh * 0.2); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx, by + bh); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.45); ctx.quadraticCurveTo(bx + bw * 0.45, by + bh * 0.95, bx + bw, by + bh * 0.25); ctx.stroke();
      ctx.fillStyle = '#facc15'; ctx.fillRect(bx + bw * 0.62, by + bh * 0.22, bw * 0.08, bh * 0.25);
    } else if (p === 'print') {
      const g = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      g.addColorStop(0, '#f8fafc'); g.addColorStop(0.5, '#e0f2fe'); g.addColorStop(1, '#fce7f3');
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(bx, by + bh * 0.72, bw, bh * 0.28);
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4;
      const sx = bx + bw * 0.46, sy = by + bh * 0.38;
      ctx.beginPath(); ctx.moveTo(sx - 4, sy - 4); ctx.lineTo(sx + 4, sy + 4); ctx.moveTo(sx + 4, sy - 4); ctx.lineTo(sx - 4, sy + 4); ctx.stroke();
    } else if (p === 'neon') {
      ctx.fillStyle = '#0f172a'; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#db2777';
      ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.35); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + bh * 0.32); ctx.lineTo(bx, by + bh * 0.68); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(bx, by + bh * 0.75); ctx.lineTo(bx + bw, by + bh * 0.42); ctx.stroke();
    } else {
      const g = ctx.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, '#fef08a'); g.addColorStop(0.45, '#eab308'); g.addColorStop(1, '#a16207');
      ctx.fillStyle = g; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(bx + bw * (0.2 + i * 0.22), by + bh * 0.5, Math.min(8, bh * 0.34), 0, Math.PI * 1.4); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.24)'; ctx.fillRect(bx, by, bw, Math.max(2, bh * 0.2));
    ctx.fillStyle = 'rgba(15,23,42,0.18)'; ctx.fillRect(bx, by + bh * 0.78, bw, bh * 0.22);
    ctx.strokeStyle = 'rgba(15,23,42,0.16)'; ctx.lineWidth = 1;
    for (let hx = bx - bh; hx < bx + bw + bh; hx += 9) {
      ctx.beginPath(); ctx.moveTo(hx, by + bh); ctx.lineTo(hx + bh * 0.6, by); ctx.stroke();
    }
  }

  function skinnedPath(ctx, bx, by, bw, bh, pathFn, skin, opts = {}) {
    ctx.save();
    ctx.beginPath(); pathFn();
    ctx.clip();
    if (opts.solid) {
      ctx.fillStyle = opts.solid; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(bx, by, bw, bh * 0.25);
    } else {
      paintSkinFill(ctx, bx, by, bw, bh, skin, Boolean(opts.wood));
    }
    ctx.restore();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = opts.lw || 2.2;
    ctx.beginPath(); pathFn(); ctx.stroke();
  }

  function poly(ctx, pts) {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function drawWeaponGeometry(ctx, wIdx, skinOrIdx, detailed) {
    const skin = resolveSkin(skinOrIdx), lw = detailed ? 2.2 : 1.7;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (wIdx >= 8) {
      const g = FPS_GRENADES[wIdx - 8] || FPS_GRENADES[0];
      if (wIdx === 8) {
        skinnedPath(ctx, -18, -22, 36, 44, () => ctx.ellipse(0, 2, 16, 20, 0, 0, Math.PI * 2), skin, { solid: '#b91c1c', lw });
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(14, 2); ctx.moveTo(0, -16); ctx.lineTo(0, 20); ctx.stroke();
      } else {
        skinnedPath(ctx, -14, -22, 28, 46, () => ctx.roundRect(-13, -20, 26, 42, 6), skin, { solid: g.color, lw });
        ctx.fillStyle = wIdx === 9 ? '#38bdf8' : '#fef08a'; ctx.fillRect(-12, -2, 24, 9);
      }
      ctx.fillStyle = '#cbd5e1'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = lw;
      ctx.fillRect(-6, -29, 12, 10); ctx.strokeRect(-6, -29, 12, 10);
      ctx.beginPath(); ctx.arc(10, -24, 6, 0, Math.PI * 2); ctx.stroke();
      return;
    }

    if (wIdx === 0) {
      skinnedPath(ctx, -50, -14, 42, 24, () => ctx.roundRect(-48, -9, 38, 16, 6), skin, { solid: '#1e293b', lw });
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-44, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-44, 0, 4, 0, Math.PI * 2); ctx.fill();
      skinnedPath(ctx, -12, -26, 76, 36, () => { ctx.moveTo(-10, -9); ctx.quadraticCurveTo(32, -28, 62, 0); ctx.quadraticCurveTo(26, -3, -10, 7); ctx.closePath(); }, skin, { lw });
      return;
    }

    if (wIdx === 1 || wIdx === 2) {
      const len = wIdx === 2 ? 84 : 68, h = wIdx === 2 ? 18 : 14;
      skinnedPath(ctx, -36, -4, 26, 34, () => poly(ctx, [[-30, -4], [-10, -4], [-14, 30], [-36, 30]]), skin, { solid: '#1e293b', lw });
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = lw; ctx.strokeRect(-10, -4, 15, 13);
      skinnedPath(ctx, -34, -22, len + 2, h, () => poly(ctx, [[-32, -22], [len - 34, -22], [len - 32, -22 + h], [-32, -22 + h]]), skin, { lw });
      if (wIdx === 2) { ctx.fillStyle = '#94a3b8'; ctx.fillRect(len - 38, -26, 6, 4); }
      return;
    }

    if (wIdx === 3) {
      skinnedPath(ctx, -64, -14, 32, 18, () => poly(ctx, [[-62, -12], [-34, -14], [-34, 2], [-62, 4]]), skin, { solid: '#1e293b', lw });
      skinnedPath(ctx, -6, -2, 22, 36, () => poly(ctx, [[-4, -2], [8, -2], [14, 34], [2, 34]]), skin, { solid: '#334155', lw });
      skinnedPath(ctx, -28, -2, 16, 26, () => ctx.roundRect(-28, -2, 13, 24, 4), skin, { solid: '#0f172a', lw });
      skinnedPath(ctx, -36, -21, 78, 22, () => ctx.roundRect(-36, -21, 76, 21, 4), skin, { lw });
      ctx.fillStyle = '#334155'; ctx.fillRect(40, -16, 18, 7); ctx.strokeRect(40, -16, 18, 7);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(-14, -30, 22, 9);
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(-3, -25, 2.5, 0, Math.PI * 2); ctx.fill();
      return;
    }

    if (wIdx === 4) {
      skinnedPath(ctx, -74, -16, 46, 28, () => poly(ctx, [[-74, -2], [-32, -16], [-28, 2], [-68, 12]]), skin, { wood: true, lw });
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = lw;
      ctx.fillRect(10, -21, 66, 7); ctx.strokeRect(10, -21, 66, 7);
      ctx.fillRect(10, -13, 56, 6); ctx.strokeRect(10, -13, 56, 6);
      skinnedPath(ctx, 14, -13, 32, 12, () => ctx.roundRect(14, -13, 32, 12, 3), skin, { wood: true, lw });
      skinnedPath(ctx, -34, -22, 46, 20, () => ctx.roundRect(-34, -22, 46, 20, 4), skin, { lw });
      return;
    }

    if (wIdx === 5) {
      skinnedPath(ctx, -78, -16, 46, 26, () => poly(ctx, [[-78, -2], [-34, -16], [-32, 0], [-74, 10]]), skin, { wood: true, lw });
      skinnedPath(ctx, -30, -2, 18, 28, () => poly(ctx, [[-26, -2], [-14, -2], [-18, 26], [-30, 26]]), skin, { solid: '#451a03', lw });
      skinnedPath(ctx, -4, -2, 34, 42, () => { ctx.moveTo(-2, -2); ctx.lineTo(12, -2); ctx.quadraticCurveTo(18, 22, 28, 36); ctx.lineTo(15, 40); ctx.quadraticCurveTo(3, 22, -2, -2); ctx.closePath(); }, skin, { solid: '#d97706', lw });
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = lw;
      ctx.fillRect(26, -18, 48, 6); ctx.strokeRect(26, -18, 48, 6);
      skinnedPath(ctx, -36, -20, 82, 20, () => poly(ctx, [[-34, -20], [18, -20], [46, -15], [46, -3], [-34, -1]]), skin, { lw });
      ctx.beginPath(); ctx.moveTo(62, -18); ctx.lineTo(66, -27); ctx.lineTo(69, -18); ctx.stroke();
      return;
    }

    if (wIdx === 6) {
      skinnedPath(ctx, -78, -18, 46, 24, () => poly(ctx, [[-76, -16], [-34, -16], [-34, 4], [-72, 6]]), skin, { solid: '#1e293b', lw });
      skinnedPath(ctx, -28, -2, 16, 27, () => poly(ctx, [[-24, -2], [-12, -2], [-16, 25], [-28, 25]]), skin, { solid: '#0f172a', lw });
      skinnedPath(ctx, -2, -2, 16, 36, () => poly(ctx, [[0, -2], [12, -2], [14, 33], [2, 33]]), skin, { solid: '#334155', lw });
      skinnedPath(ctx, -36, -20, 82, 20, () => ctx.roundRect(-36, -20, 82, 19, 3), skin, { lw });
      skinnedPath(ctx, 46, -18, 42, 13, () => ctx.roundRect(46, -18, 42, 13, 4), skin, { solid: '#0f172a', lw });
      ctx.fillStyle = '#1e293b'; ctx.fillRect(-16, -29, 26, 9);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-12, -26, 8, 4);
      return;
    }

    // 7: AWP
    skinnedPath(ctx, 22, -20, 68, 8, () => ctx.rect(22, -20, 66, 7), skin, { solid: '#1e293b', lw });
    ctx.fillStyle = '#0f172a'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = lw;
    ctx.fillRect(84, -23, 12, 13); ctx.strokeRect(84, -23, 12, 13);
    skinnedPath(ctx, -82, -19, 114, 31, () => poly(ctx, [[-82, -10], [-36, -18], [30, -18], [32, -4], [-24, 0], [-38, 12], [-78, 10]]), skin, { lw });
    ctx.fillStyle = '#fff'; ctx.fillRect(-62, -9, 18, 10); ctx.strokeRect(-62, -9, 18, 10);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(-20, -37, 46, 12); ctx.strokeRect(-20, -37, 46, 12);
    ctx.fillRect(22, -40, 12, 18); ctx.strokeRect(22, -40, 12, 18);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(30, -38, 3, 14);
  }

  function drawHands(ctx, teamCol, wIdx) {
    ctx.save();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
    if (wIdx >= 8) {
      ctx.fillStyle = teamCol; ctx.beginPath(); ctx.roundRect(-6, 12, 48, 28, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2c2a2'; ctx.beginPath(); ctx.roundRect(-16, -2, 28, 22, 8); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = teamCol;
      ctx.beginPath(); ctx.roundRect(14, 14, 48, 26, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(8, 2, 24, 24, 7); ctx.fill(); ctx.stroke();
      if (wIdx >= 3) {
        ctx.fillStyle = teamCol;
        ctx.beginPath(); ctx.roundRect(-48, 2, 34, 20, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e293b';
        ctx.beginPath(); ctx.roundRect(-42, -5, 20, 16, 6); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }

  App.drawFpsGun2D = (ctx, wIdx, skinOrIdx, detailed = false) => drawWeaponGeometry(ctx, wIdx, skinOrIdx, detailed);

  App.drawFpsViewmodel = function (ctx, cam, net) {
    if (cam.scoped || cam.isSpec) return;
    const W = ctx.canvas.width || FPS_CONST.RENDER_W, H = ctx.canvas.height || FPS_CONST.RENDER_H;
    const bobX = Math.sin(net.bobPhase) * 6, bobY = Math.abs(Math.cos(net.bobPhase)) * 5;
    const kick = (cam.recoil || 0) * 28;
    const reloadDrop = net.meHud.reloadLeft > 0 ? Math.sin(net.meHud.reloadLeft * 5) * 18 + 26 : 0;
    const drawDrop = net.meHud.drawCd > 0 ? net.meHud.drawCd * 120 : 0;
    const insp = (net.inspectT || 0) > 0 ? Math.sin((1.6 - net.inspectT) * ((Math.PI * 2) / 1.6)) * 0.24 : 0;
    const meMeta = net.rosterByIdx && net.rosterByIdx.get(cam.idx);
    const skinId = (meMeta && meMeta.fpsSkinId) || App.state.myFpsSkinId || 'asiimov';
    const armCol = net.isFfa ? ((meMeta && meMeta.color) || '#334155') : (cam.team === 'CT' ? '#1e3a8a' : '#7f1d1d');

    ctx.save();
    ctx.translate(W - 250 + bobX + kick * 0.45, H - 118 + bobY + kick + reloadDrop + drawDrop);
    ctx.rotate(0.42 + (cam.recoil || 0) * 0.14 + insp);
    ctx.scale(-1.9, 1.9);
    drawWeaponGeometry(ctx, cam.wIdx, skinId, true);
    ctx.scale(-1, 1);
    drawHands(ctx, armCol, cam.wIdx);
    if (cam.wIdx > 0 && cam.wIdx < 8 && (cam.recoil || 0) > 0.35) {
      const mx = [0, -38, -54, -64, -82, -80, -94, -102][cam.wIdx] || -60;
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, r = i % 2 === 0 ? 15 : 6;
        ctx[i === 0 ? 'moveTo' : 'lineTo'](mx + Math.cos(a) * r, -14 + Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  };
})();
