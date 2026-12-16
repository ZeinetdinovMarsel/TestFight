(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx } = App;

  function proj(x, y, z, camX) { return App.fallProj(x, y, z, camX); }
  function box(x, y, w, h, z0, z1, topC, frontC, stroke) { App.fallGeoBox3D(x, y, w, h, z0, z1, topC, frontC, stroke); }

  function drawCircleSprite(cx, cy, r, col, seed) {
    if (App.looseInk) {
      const pts = [];
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI * 2) / 16; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      const sp = App.looseInk(pts, col, seed, (App.state && App.state.sketchFrame || 0) % 3);
      ctx.drawImage(sp.image, cx + sp.x, cy + sp.y, sp.width, sp.height);
    } else {
      ctx.fillStyle = col; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  function drawSegBeam(x0, y0, x1, y1, z, zb, col, outline, lw, camX) {
    const [s0x, s0y] = proj(x0, y0, zb, camX), [s1x, s1y] = proj(x1, y1, zb, camX);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)'; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s0x, s0y); ctx.lineTo(s1x, s1y); ctx.stroke();
    const [b0x, b0y] = proj(x0, y0, zb + z, camX), [b1x, b1y] = proj(x1, y1, zb + z, camX);
    ctx.strokeStyle = outline; ctx.lineWidth = lw + 4; ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(b1x, b1y); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(b1x, b1y); ctx.stroke();
  }

  function addSplitArm(add, layer, cx, cy, arm, ang, z, zb, col, outline, lw, camX, capFn) {
    const dx = Math.cos(ang) * arm, dy = Math.sin(ang) * arm;
    const mx = cx + dx * 0.5, my = cy + dy * 0.5, tx = cx + dx, ty = cy + dy;
    add(layer, cy + dy * 0.25, () => drawSegBeam(cx, cy, mx, my, z, zb, col, outline, lw, camX));
    add(layer, cy + dy * 0.75, () => {
      drawSegBeam(mx, my, tx, ty, z, zb, col, outline, lw, camX);
      if (capFn) capFn(tx, ty);
    });
  }

  App.collectFallTrapSprites = function collectFallTrapSprites(course, snap, camX, viewW, now, items) {
    if (!snap) return;
    const h = (course && course.h) || 660;
    const visX = (x, w = 80) => x + w >= camX - 70 && x <= camX + viewW + 70;
    const add = (layer, sortY, draw) => items.push({ layer, sortY, draw });

    (snap.sliders || []).forEach(sl => {
      if (!visX(sl.x - sl.w * 0.5, sl.w)) return;
      add(2, sl.y + sl.h * 0.5, () => box(sl.x - sl.w * 0.5 - camX, sl.y - sl.h * 0.5, sl.w, sl.h, 0, 38, '#fb923c', '#9a3412', '#431407'));
    });

    (snap.slidingBlocks || []).forEach(sb => {
      if (!visX(sb.x, sb.w)) return;
      add(2, sb.y + sb.h * 0.5, () => box(sb.x - camX, sb.y - sb.h * 0.5, sb.w, sb.h, 0, sb.zH || 48, '#f87171', '#7f1d1d', '#0f172a'));
    });

    (snap.crushers || []).forEach(cr => {
      if (!visX(cr.x - cr.w * 0.5, cr.w)) return;
      const wob = cr.warn ? Math.sin(now * 44) * 2.5 : 0;
      const minY = cr.minY ?? 32, maxY = cr.maxY ?? (h - 32);
      const topH = Math.max(10, cr.gapY - cr.curGap - minY), botY = cr.gapY + cr.curGap, botH = Math.max(10, maxY - botY);
      const tCol = cr.closed ? '#ef4444' : (cr.warn ? '#fb923c' : '#94a3b8');
      add(2, cr.gapY - cr.curGap, () => box(cr.x - cr.w * 0.5 + wob - camX, minY, cr.w, topH, 0, 48, tCol, '#334155', '#0f172a'));
      add(2, maxY, () => box(cr.x - cr.w * 0.5 + wob - camX, botY, cr.w, botH, 0, 48, tCol, '#334155', '#0f172a'));
    });

    // Low floor-level rollers & sawblades sit below Layer 2 standing/jumping beans (Layer 1.5)
    (snap.rollers || []).forEach(rl => {
      if (!visX(rl.x - 16, 32)) return;
      add(1.5, rl.y2, () => {
        const [a0, a1] = proj(rl.x, rl.y1, 10, camX), [b0, b1] = proj(rl.x, rl.y2, 10, camX);
        ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 17; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a0, a1); ctx.lineTo(b0, b1); ctx.stroke();
        ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 11; ctx.stroke();
      });
    });

    (snap.sawblades || []).forEach((sb, idx) => {
      if (!visX(Math.min(sb.x1, sb.x2) - 35, Math.abs(sb.x2 - sb.x1) + 70)) return;
      add(1.5, sb.y + sb.r * 0.3, () => {
        const [a0, a1] = proj(sb.x1, sb.y1, 1, camX), [b0, b1] = proj(sb.x2, sb.y2, 1, camX);
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a0, a1); ctx.lineTo(b0, b1); ctx.stroke();
        const [sx, sy] = proj(sb.x, sb.y, 11, camX);
        drawCircleSprite(sx, sy, sb.r, '#94a3b8', 190 + idx);
      });
    });

    (snap.punchers || []).forEach(pn => {
      if (!visX(Math.min(pn.x, pn.armX) - 30, 60)) return;
      add(2, Math.max(pn.y, pn.armY), () => {
        box(pn.x - 16 - camX, pn.y - 16, 32, 32, 0, 32, '#ef4444', '#7f1d1d', '#0f172a');
        const [sx, sy] = proj(pn.x, pn.y, 18, camX), [ax, ay] = proj(pn.armX, pn.armY, 18, camX);
        ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ax, ay, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });
    });

    // Rotating bars: hub post in Layer 2/4, low ankle bar in Layer 1.5, waist arms split by half-arm Y!
    (snap.spinners || []).forEach(sp => {
      if (!visX(sp.x - sp.arm, sp.arm * 2)) return;
      add(2, sp.y + 12, () => box(sp.x - 12 - camX, sp.y - 12, 24, 24, 0, 36, '#ef4444', '#7f1d1d', '#0f172a'));
      addSplitArm(add, 1.5, sp.x, sp.y, sp.arm, sp.angle, 12, 0, '#facc15', '#3f3848', 9, camX);
      addSplitArm(add, 1.5, sp.x, sp.y, sp.arm, sp.angle + Math.PI, 12, 0, '#facc15', '#3f3848', 9, camX);
    });

    (snap.turnstiles || []).forEach(ts => {
      if (!visX(ts.x - ts.arm, ts.arm * 2)) return;
      add(2, ts.y + 12, () => box(ts.x - 12 - camX, ts.y - 12, 24, 24, 0, 42, '#fde047', '#0f766e', '#0f172a'));
      for (let i = 0; i < 4; i++) addSplitArm(add, 2, ts.x, ts.y, ts.arm, ts.angle + i * (Math.PI * 0.5), 18, 0, '#14b8a6', '#0f172a', 8, camX);
    });

    (snap.yeetuses || []).forEach(yt => {
      if (!visX(yt.x - yt.arm, yt.arm * 2)) return;
      add(2, yt.y + 12, () => box(yt.x - 12 - camX, yt.y - 12, 24, 24, 0, 46, '#fde047', '#831843', '#4c0519'));
      [-1, 1].forEach(s => {
        addSplitArm(add, 2, yt.x, yt.y, yt.arm, yt.angle + (s < 0 ? Math.PI : 0), 22, 0, '#ec4899', '#831843', 11, camX, (tx, ty) => {
          const [mx, my] = proj(tx, ty, 22, camX);
          drawCircleSprite(mx, my, 16, '#fde047', 110 + s);
        });
      });
    });

    (snap.sweeperBars || []).forEach(sw => {
      if (!visX(sw.x - sw.arm, sw.arm * 2)) return;
      const zb = sw.zBase || 0, postL = zb >= 24 ? 4 : 2;
      add(postL, sw.y + 11, () => box(sw.x - 11 - camX, sw.y - 11, 22, 22, zb, zb + 50, '#fbbf24', '#1e293b', '#0f172a'));
      const lowL = zb >= 24 ? 3.5 : 1.5, highL = zb >= 24 ? 4.5 : 3.2;
      addSplitArm(add, lowL, sw.x, sw.y, sw.arm, sw.lowA, 10, zb, '#f43f5e', '#4c0519', 8, camX);
      addSplitArm(add, lowL, sw.x, sw.y, sw.arm, sw.lowA + Math.PI, 10, zb, '#f43f5e', '#4c0519', 8, camX);
      addSplitArm(add, highL, sw.x, sw.y, sw.arm, sw.highA, 34, zb, '#38bdf8', '#0c4a6e', 8, camX);
      addSplitArm(add, highL, sw.x, sw.y, sw.arm, sw.highA + Math.PI, 34, zb, '#38bdf8', '#0c4a6e', 8, camX);
    });

    (snap.thiccBonkus || []).forEach((tb, idx) => {
      if (!visX(tb.x - tb.arm, tb.arm * 2)) return;
      add(2, tb.y + 14, () => box(tb.x - 14 - camX, tb.y - 14, 28, 28, 0, 58, '#94a3b8', '#334155', '#0f172a'));
      [-1, 1].forEach(s => {
        addSplitArm(add, 2, tb.x, tb.y, tb.arm, tb.angle + (s < 0 ? Math.PI : 0), 22, 0, '#be123c', '#0f172a', 19, camX, (tx, ty) => {
          const [bx, by] = proj(tb.x + (tx - tb.x) * 0.78, tb.y + (ty - tb.y) * 0.78, 22, camX);
          drawCircleSprite(bx, by, 17, '#fb7185', 160 + idx + s);
        });
      });
    });

    (snap.pendulums || []).forEach((pd, idx) => {
      if (!visX(Math.min(pd.px, pd.bx) - 35, 70)) return;
      add(5, pd.by, () => {
        const [px, py] = proj(pd.px, pd.py, 68, camX), [bx, by] = proj(pd.bx, pd.by, 18, camX);
        const [gx, gy] = proj(pd.bx, pd.by, 0, camX);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.2)'; ctx.beginPath(); ctx.ellipse(gx, gy, pd.r * 0.8, pd.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.stroke();
        drawCircleSprite(bx, by, pd.r || 24, '#334155', 70 + idx);
      });
    });

    (snap.lasers || []).forEach(ls => {
      if (!visX(ls.x - 20, 40)) return;
      const y1 = ls.y1 ?? 40, y2 = ls.y2 ?? 620;
      add(2, y1 + 8, () => box(ls.x - 10 - camX, y1 - 8, 20, 16, 0, 38, '#64748b', '#1e293b', '#0f172a'));
      add(2, y2 + 8, () => box(ls.x - 10 - camX, y2 - 8, 20, 16, 0, 38, '#64748b', '#1e293b', '#0f172a'));
      if (ls.active || ls.warn) {
        add(1.5, y2, () => {
          const [ax, ay] = proj(ls.x, y1, 13, camX), [bx, by] = proj(ls.x, y2, 13, camX);
          ctx.strokeStyle = ls.active ? '#ef4444' : 'rgba(249, 115, 22, 0.78)';
          ctx.lineWidth = ls.active ? 6 : 2.2;
          if (ls.warn && !ls.active) ctx.setLineDash([7, 7]);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
        });
      }
    });

    (snap.rhinos || []).forEach((rh, idx) => {
      if (!visX(rh.x - rh.r - 20, rh.r * 2 + 40)) return;
      add(2, rh.y + rh.r * 0.4, () => {
        const [gx, gy] = proj(rh.x, rh.y, 0, camX);
        if (rh.state === 'aim') {
          const [ex, ey] = proj(rh.x + Math.cos(rh.aimAngle) * 260, rh.y + Math.sin(rh.aimAngle) * 260, 4, camX);
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.moveTo(gx, gy - 8); ctx.lineTo(ex, ey); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = 'rgba(15,23,42,0.22)'; ctx.beginPath(); ctx.ellipse(gx, gy, rh.r, rh.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        const [sx, sy] = proj(rh.x, rh.y, 18, camX);
        drawCircleSprite(sx, sy, rh.r, rh.state === 'charge' ? '#dc2626' : '#64748b', 230 + idx);
        ctx.strokeStyle = '#261e30'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(sx - 6, sy - 6); ctx.lineTo(sx, sy - 18); ctx.lineTo(sx + 6, sy - 6); ctx.stroke();
      });
    });

    (snap.rollBoulders || []).forEach((rb, idx) => {
      if (!visX(rb.x - rb.r, rb.r * 2)) return;
      add(2, rb.y + rb.r * 0.4, () => {
        const [gx, gy] = proj(rb.x, rb.y, 0, camX), [sx, sy] = proj(rb.x, rb.y, 16, camX);
        ctx.fillStyle = 'rgba(15,23,42,0.2)'; ctx.beginPath(); ctx.ellipse(gx, gy, rb.r * 0.9, rb.r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        drawCircleSprite(sx, sy, rb.r, rb.kind === 'melon' ? '#16a34a' : (rb.kind === 'log' ? '#92400e' : '#312e81'), 210 + idx);
      });
    });

    (course.cannons || []).forEach(cn => {
      if (!visX(cn.x - 28, 56)) return;
      add(2, cn.y + 14, () => box(cn.x - 16 - camX, cn.y - 14, 32, 28, 0, 34, '#334155', '#0f172a', '#261e30'));
    });

    (snap.balls || []).forEach(b => {
      if (!visX(b.x - b.r, b.r * 2)) return;
      add(2, b.y + b.r * 0.4, () => {
        const [gx, gy] = proj(b.x, b.y, 0, camX), [sx, sy] = proj(b.x, b.y, 18, camX);
        ctx.fillStyle = 'rgba(15,23,42,0.2)'; ctx.beginPath(); ctx.ellipse(gx, gy, b.r * 0.85, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        drawCircleSprite(sx, sy, b.r, '#334155', 88 + (b.id % 10));
      });
    });

    (snap.popSpikes || []).forEach(pk => {
      if (!visX(pk.x, pk.w)) return;
      add(pk.active ? 2 : 1, pk.y + pk.h, () => {
        if (pk.active) {
          box(pk.x - camX, pk.y, pk.w, pk.h, 0, 30, '#ef4444', '#991b1b', '#0f172a');
        } else {
          const p0 = proj(pk.x, pk.y, 1, camX), p1 = proj(pk.x + pk.w, pk.y, 1, camX);
          const p2 = proj(pk.x + pk.w, pk.y + pk.h, 1, camX), p3 = proj(pk.x, pk.y + pk.h, 1, camX);
          App.fallGeoPoly([p0, p1, p2, p3], pk.warn ? 'rgba(249,115,22,0.48)' : 'rgba(100,116,139,0.22)', pk.warn ? '#ea580c' : '#475569', pk.warn ? 2.4 : 1.4, 0.55);
        }
      });
    });
  };
})();
