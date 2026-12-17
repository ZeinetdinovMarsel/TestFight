(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state } = App;
  const INK = '#261e30';

  const TRACK_X = 22;

  function hatchPat(col, step = 7) {
    return (App.sketchIcons && App.sketchIcons.getHatchPattern && App.sketchIcons.getHatchPattern(ctx, col, step)) || col;
  }

  function looseCircle(cx, cy, r, col, pat) {
    if (App.looseInk) {
      const pts = [];
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const sp = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(sp.image, cx + sp.x, cy + sp.y, sp.width, sp.height);
    } else {
      ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  function drawPlank(x1, y1, x2, y2, col = '#d6c3a1', stroke = INK, w = 10) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (w * 0.5), ny = (dx / len) * (w * 0.5);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny);
    ctx.lineTo(x2 - nx, y2 - ny); ctx.lineTo(x1 - nx, y1 - ny);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.22)', 7); ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 2.1; ctx.lineJoin = 'round'; ctx.stroke();
    // Double sketchy graphite stroke
    ctx.strokeStyle = 'rgba(38,30,48,0.38)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x1 + 1.4, y1 - 1.2); ctx.lineTo(x2 - 1.2, y2 + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawHatchedZone(x, y, w, h, fill, patCol, border, label, now) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
    ctx.fillStyle = hatchPat(patCol, 8); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 2.2; ctx.setLineDash([8, 5]);
    ctx.lineDashOffset = -now * 16;
    ctx.stroke(); ctx.setLineDash([]);
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = border; ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 4);
    ctx.restore();
  }

  function drawMarbleCourse(track, snap, camY, now) {
    if (!track) return;
    const minY = camY - 220, maxY = camY + 880;
    const vis = (y0, y1 = y0) => Math.max(y0, y1) >= minY && Math.min(y0, y1) <= maxY;
    const toSx = x => TRACK_X + x;
    const toSy = y => y - camY;

    ctx.save();
    // Scrolling notebook paper + blue grid moving smoothly with camY
    ctx.fillStyle = '#fffdf4';
    ctx.fillRect(0, 0, 1120, 660);
    ctx.strokeStyle = 'rgba(130, 165, 195, 0.22)'; ctx.lineWidth = 1;
    const yOff = ((camY % 34) + 34) % 34;
    ctx.beginPath();
    for (let x = 28; x < 1120; x += 34) { ctx.moveTo(x, 0); ctx.lineTo(x, 660); }
    for (let y = 34 - yOff; y < 660; y += 34) { ctx.moveTo(0, y); ctx.lineTo(1120, y); }
    ctx.stroke();
    // Left notebook margin rule & hatched side containment walls
    ctx.strokeStyle = 'rgba(239,68,68,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(TRACK_X + 6, 0); ctx.lineTo(TRACK_X + 6, 660); ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(TRACK_X, 0, 24, 660); ctx.fillRect(TRACK_X + track.w - 24, 0, 24, 660);
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.28)', 7);
    ctx.fillRect(TRACK_X, 0, 24, 660); ctx.fillRect(TRACK_X + track.w - 24, 0, 24, 660);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(TRACK_X + 24, 0); ctx.lineTo(TRACK_X + 24, 660);
    ctx.moveTo(TRACK_X + track.w - 24, 0); ctx.lineTo(TRACK_X + track.w - 24, 660);
    ctx.stroke();

    // Ice & Slime puddles
    (track.ices || []).forEach(iz => {
      if (!vis(iz.y, iz.y + iz.h)) return;
      drawHatchedZone(toSx(iz.x), toSy(iz.y), iz.w, iz.h, 'rgba(186,230,253,0.45)', 'rgba(2,132,199,0.26)', '#0284c7', 'ЛЁД (УСКОР)', now);
    });
    (track.slimes || []).forEach(sz => {
      if (!vis(sz.y, sz.y + sz.h)) return;
      drawHatchedZone(toSx(sz.x), toSy(sz.y), sz.w, sz.h, 'rgba(216,180,254,0.48)', 'rgba(126,34,206,0.34)', '#7e22ce', 'СЛИЗЬ (ТОРМОЗ)', now);
    });

    // Vacuum Tubes
    (track.tubes || []).forEach(tb => {
      if (!vis(tb.y1, tb.y2)) return;
      const sx1 = toSx(tb.x1), sy1 = toSy(tb.y1), sx2 = toSx(tb.x2), sy2 = toSy(tb.y2);
      const mx = (sx1 + sx2) * 0.5, my = (sy1 + sy2) * 0.5 - 45;
      ctx.strokeStyle = 'rgba(6,182,212,0.32)'; ctx.lineWidth = 22; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.quadraticCurveTo(mx, my, sx2, sy2); ctx.stroke();
      ctx.strokeStyle = '#0891b2'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]); ctx.lineDashOffset = -now * 65;
      ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.quadraticCurveTo(mx, my, sx2, sy2); ctx.stroke();
      ctx.setLineDash([]);
      looseCircle(sx1, sy1, tb.r * 0.85, '#22d3ee', 802);
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText('ТРУБА', sx1, sy1 + 4);
    });

    // Fans (with reversed state support from dyn!)
    const spLen = (track.spinners || []).length;
    const pdLen = (track.pendulums || []).length;
    const fgLen = (track.flipGates || []).length;
    const gtLen = (track.gates || []).length;
    const dyn = (snap && snap.dyn) || [];

    (track.fans || []).forEach((fn, i) => {
      if (!vis(fn.y - fn.r, fn.y + fn.r)) return;
      const rev = dyn[spLen + pdLen + fgLen + gtLen + i] === -1;
      const sx = toSx(fn.x), sy = toSy(fn.y);
      ctx.fillStyle = rev ? 'rgba(244,63,94,0.16)' : 'rgba(56,189,248,0.16)';
      ctx.beginPath(); ctx.arc(sx, sy, fn.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rev ? '#dc2626' : '#0284c7'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = (rev ? 1 : -1) * now * 45; ctx.stroke(); ctx.setLineDash([]);
      looseCircle(sx, sy, 18, rev ? '#fda4af' : '#7dd3fc', 805 + i);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(rev ? 'РЕВЕРС' : 'ВЕТЕР', sx, sy + 4);
    });

    // Black Holes
    (track.blackholes || []).forEach(bh => {
      if (!vis(bh.y - bh.r, bh.y + bh.r)) return;
      const sx = toSx(bh.x), sy = toSy(bh.y);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(now * 2.4);
      ctx.strokeStyle = '#6b21a8'; ctx.lineWidth = 2.6; ctx.setLineDash([9, 6]);
      for (const rr of [bh.r, bh.r * 0.65, bh.r * 0.35]) {
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.setLineDash([]);
      looseCircle(0, 0, 18, '#312e81', 820);
      ctx.restore();
    });

    // Speed Boost Pads & Fork Labels
    (track.boosts || []).forEach(bs => {
      if (!vis(bs.y - bs.r, bs.y + bs.r)) return;
      const sx = toSx(bs.x), sy = toSy(bs.y);
      looseCircle(sx, sy, bs.r * 0.72, '#fde047', 830);
      ctx.strokeStyle = '#15803d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx - 9, sy - 6); ctx.lineTo(sx, sy + 7); ctx.lineTo(sx + 9, sy - 6); ctx.stroke();
    });
    (track.forks || []).forEach(fk => {
      if (!vis(fk.y - 40, fk.y + 80)) return;
      const sx = toSx(fk.x), sy = toSy(fk.y);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0284c7'; ctx.fillText(`<- ${fk.leftLabel}`, sx - 135, sy + 42);
      ctx.fillStyle = '#dc2626'; ctx.fillText(`${fk.rightLabel} ->`, sx + 135, sy + 42);
    });

    // Static Walls / Chutes / Ramps & Interactive Traps (Switches, Pistons, Color/Weight/Break Barriers)
    (track.segments || []).forEach(s => {
      if (!vis(s.y1, s.y2)) return;
      drawPlank(toSx(s.x1), toSy(s.y1), toSx(s.x2), toSy(s.y2), s.kind === 'div' ? '#cbd5e1' : '#d6c3a1');
    });
    if (App.drawMarbleInteractive) {
      App.drawMarbleInteractive(track, snap, now, vis, toSx, toSy, { hatchPat, looseCircle, drawPlank });
    }
    (track.pegs || []).forEach((p, idx) => {
      if (!vis(p.y - p.r, p.y + p.r)) return;
      looseCircle(toSx(p.x), toSy(p.y), p.r, '#fde047', 840 + (idx % 6));
    });
    (track.bumpers || []).forEach((b, idx) => {
      if (!vis(b.y - b.r, b.y + b.r)) return;
      looseCircle(toSx(b.x), toSy(b.y), b.r, '#fb7185', 850 + (idx % 5));
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(toSx(b.x), toSy(b.y), b.r * 0.52, 0, Math.PI * 2); ctx.stroke();
    });
    (track.coins || []).forEach(cn => {
      if (!vis(cn.y - cn.r, cn.y + cn.r)) return;
      if (App.drawSketchIcon) App.drawSketchIcon(ctx, 'star', toSx(cn.x), toSy(cn.y + Math.sin(now * 4 + cn.id) * 3), 12);
    });

    // Dynamic Obstacles (Spinners, Pendulums, FlipGates, Holding Gates)
    (track.spinners || []).forEach((sp, i) => {
      if (!vis(sp.y - sp.arm, sp.y + sp.arm)) return;
      const ang = Number.isFinite(dyn[i]) ? dyn[i] : 0, sx = toSx(sp.x), sy = toSy(sp.y);
      for (let k = 0; k < sp.blades; k++) {
        const a = ang + (k * Math.PI * 2) / sp.blades;
        drawPlank(sx, sy, sx + Math.cos(a) * sp.arm, sy + Math.sin(a) * sp.arm, '#fca5a5', INK, 9);
      }
      looseCircle(sx, sy, 13, '#ef4444', 865);
    });
    (track.pendulums || []).forEach((pd, i) => {
      const pos = dyn[spLen + i];
      const bx = (pos && Number.isFinite(pos[0])) ? pos[0] : pd.px;
      const by = (pos && Number.isFinite(pos[1])) ? pos[1] : (pd.py + pd.len);
      if (!vis(Math.min(pd.py, by) - pd.r, Math.max(pd.py, by) + pd.r)) return;
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(toSx(pd.px), toSy(pd.py)); ctx.lineTo(toSx(bx), toSy(by)); ctx.stroke();
      looseCircle(toSx(bx), toSy(by), pd.r, '#94a3b8', 870 + i);
    });
    (track.flipGates || []).forEach((fg, i) => {
      if (!vis(fg.y - 60, fg.y + 60)) return;
      const dir = dyn[spLen + pdLen + i] || 1;
      const dx = Math.cos(dir * 0.62) * (fg.len * 0.5), dy = Math.sin(0.55) * (fg.len * 0.5);
      drawPlank(toSx(fg.x - dx), toSy(fg.y - dy), toSx(fg.x + dx), toSy(fg.y + dy), '#c084fc', '#581c87', 12);
      looseCircle(toSx(fg.x), toSy(fg.y), 9, '#facc15', 879);
    });
    (track.gates || []).forEach((gt, i) => {
      if (!vis(gt.y - 30, gt.y + 30)) return;
      const closed = dyn[spLen + pdLen + fgLen + i] === 1;
      if (closed) {
        drawPlank(toSx(gt.x - gt.w * 0.5), toSy(gt.y + 8), toSx(gt.x), toSy(gt.y - 6), '#f87171', '#991b1b', 11);
        drawPlank(toSx(gt.x), toSy(gt.y - 6), toSx(gt.x + gt.w * 0.5), toSy(gt.y + 8), '#f87171', '#991b1b', 11);
      } else {
        ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(toSx(gt.x - gt.w * 0.5), toSy(gt.y)); ctx.lineTo(toSx(gt.x + gt.w * 0.5), toSy(gt.y)); ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // Checkered Finish Line
    if (vis(track.finishY - 40, track.finishY + 90)) {
      const fy = toSy(track.finishY);
      const cell = 20;
      for (let x = 30; x < track.w - 34; x += cell) {
        ctx.fillStyle = (Math.floor(x / cell) % 2 === 0) ? INK : '#fffdf4';
        ctx.fillRect(toSx(x), fy, cell, 14);
        ctx.fillStyle = (Math.floor(x / cell) % 2 === 1) ? INK : '#fffdf4';
        ctx.fillRect(toSx(x), fy + 14, cell, 14);
      }
      ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
      ctx.fillText('ФИНИШ — КТО ПОСЛЕДНИЙ, ТОТ ЗАКАЗЫВАЕТ!', toSx(track.w * 0.5), fy + 58);
    }
    ctx.restore();
  }

  App.MARBLE_TRACK_X = TRACK_X;
  App.drawMarbleCourse = drawMarbleCourse;
  App.marbleScreenToWorld = (sx, sy, camY) => ({ x: sx - TRACK_X, y: sy + camY });
})();
