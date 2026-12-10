(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx } = App;

  function proj(x, y, z, camX) { return App.fallProj(x, y, z, camX); }
  function poly(pts, col, stroke, lw, alpha) { App.fallGeoPoly(pts, col, stroke, lw, alpha); }
  function box(x, y, w, h, z0, z1, topC, frontC, stroke) { App.fallGeoBox3D(x, y, w, h, z0, z1, topC, frontC, stroke); }

  App.collectFallWorldSprites = function collectFallWorldSprites(course, snap, camX, viewW, now, items) {
    const T = App.FALL_TILT || 0.6;
    const visX = (x, w = 80) => x + w >= camX - 60 && x <= camX + viewW + 60;
    const add = (layer, sortY, draw) => items.push({ layer, sortY, draw });

    (course.walls || []).forEach(w => {
      if (!visX(w.x, w.w)) return;
      add(2, w.y + w.h, () => box(w.x - camX, w.y, w.w, w.h, 0, 48, '#94a3b8', '#334155', '#0f172a'));
    });

    (course.ramps || []).forEach(rp => {
      if (!visX(rp.x, rp.w)) return;
      const up = rp.z1 >= rp.z0;
      add(1, rp.y + rp.h, () => {
        if (rp.axis === 'y') {
          const zN = rp.dir < 0 ? rp.z1 : rp.z0, zS = rp.dir < 0 ? rp.z0 : rp.z1;
          const p0 = proj(rp.x, rp.y, zN, camX), p1 = proj(rp.x + rp.w, rp.y, zN, camX);
          const p2 = proj(rp.x + rp.w, rp.y + rp.h, zS, camX), p3 = proj(rp.x, rp.y + rp.h, zS, camX);
          const b2 = proj(rp.x + rp.w, rp.y + rp.h, 0, camX), b3 = proj(rp.x, rp.y + rp.h, 0, camX);
          if (zS > 2) poly([p3, p2, b2, b3], '#15803d', '#0f172a', 1.6, 0.54);
          poly([p0, p1, p2, p3], '#4ade80', '#0f172a', 1.8, 0.44);
          const [cx, cy] = proj(rp.x + rp.w * 0.5, rp.y + rp.h * 0.5, (zN + zS) * 0.5 + 2, camX);
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
          const dyA = rp.dir < 0 ? -7 : 7;
          ctx.beginPath(); ctx.moveTo(cx - 8, cy - dyA); ctx.lineTo(cx, cy + dyA); ctx.lineTo(cx + 8, cy - dyA); ctx.stroke();
          return;
        }
        const p0 = proj(rp.x, rp.y, rp.z0, camX), p1 = proj(rp.x + rp.w, rp.y, rp.z1, camX);
        const p2 = proj(rp.x + rp.w, rp.y + rp.h, rp.z1, camX), p3 = proj(rp.x, rp.y + rp.h, rp.z0, camX);
        const b3 = proj(rp.x, rp.y + rp.h, 0, camX), b2 = proj(rp.x + rp.w, rp.y + rp.h, 0, camX);
        poly([p3, p2, b2, b3], up ? '#15803d' : '#0369a1', '#0f172a', 1.6, 0.54);
        poly([p0, p1, p2, p3], up ? '#4ade80' : '#38bdf8', '#0f172a', 1.8, 0.42);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
        for (let f = 0.22; f <= 0.82; f += 0.28) {
          const rx = rp.x + rp.w * f, rz = rp.z0 + f * (rp.z1 - rp.z0) + 2;
          const [cx, cy] = proj(rx, rp.y + rp.h * 0.5, rz, camX);
          ctx.beginPath(); ctx.moveTo(cx - 8, cy - 7); ctx.lineTo(cx + 6, cy); ctx.lineTo(cx - 8, cy + 7); ctx.stroke();
        }
      });
    });

    (course.elevations || []).forEach(el => {
      if (!visX(el.x, el.w)) return;
      if (el.underpass) {
        add(2, el.y + 20, () => {
          const s0 = proj(el.x, el.y, 0, camX), s1 = proj(el.x + el.w, el.y, 0, camX);
          const s2 = proj(el.x + el.w, el.y + el.h, 0, camX), s3 = proj(el.x, el.y + el.h, 0, camX);
          poly([s0, s1, s2, s3], 'rgba(15, 23, 42, 0.22)', 'rgba(15,23,42,0.08)', 0, 0.22);
          [[el.x + 8, el.y + 8], [el.x + el.w - 20, el.y + 8]].forEach(([px, py]) => box(px - camX, py, 12, 12, 0, el.z - 12, '#64748b', '#334155', '#0f172a'));
        });
        add(2, el.y + el.h, () => {
          [[el.x + 8, el.y + el.h - 20], [el.x + el.w - 20, el.y + el.h - 20]].forEach(([px, py]) => box(px - camX, py, 12, 12, 0, el.z - 12, '#64748b', '#334155', '#0f172a'));
        });
        add(3, el.y + el.h, () => box(el.x - camX, el.y, el.w, el.h, el.z - 12, el.z, '#fde047', '#b45309', '#451a03'));
      } else {
        add(2, el.y + el.h, () => box(el.x - camX, el.y, el.w, el.h, 0, el.z, '#fbbf24', '#92400e', '#451a03'));
      }
    });

    (snap && snap.platforms || []).forEach(pl => {
      if (!visX(pl.x, pl.w)) return;
      add(1, pl.y + pl.h, () => box(pl.x - camX, pl.y, pl.w, pl.h, -12, 4, '#f59e0b', '#78350f', '#451a03'));
    });

    (snap && snap.lilies || []).forEach(l => {
      if (!visX(l.x - l.r, l.r * 2)) return;
      add(1, l.y + l.r * 0.5, () => {
        const rr = l.r * (l.bounceT > 0 ? 1.18 : 1.0), [sx, sy] = proj(l.x, l.y, 0, camX);
        ctx.fillStyle = '#9d174d'; ctx.strokeStyle = '#500724'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, sy + 8, rr, rr * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ec4899';
        ctx.beginPath(); ctx.ellipse(sx, sy - 4, rr, rr * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(sx, sy - 4, rr * 0.55, rr * 0.55 * T, 0, 0, Math.PI * 2); ctx.stroke();
      });
    });

    ((snap && snap.trampolines) || course.trampolines || []).forEach(tr => {
      if (!visX(tr.x - tr.r, tr.r * 2)) return;
      add(1, tr.y + tr.r * 0.5, () => {
        const sc = tr.bounceT > 0 ? 1.18 : 1.0, rr = tr.r * sc, [sx, sy] = proj(tr.x, tr.y, 0, camX);
        ctx.fillStyle = '#0369a1'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, sy + 6, rr, rr * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.ellipse(sx, sy - (tr.bounceT > 0 ? 9 : 4), rr, rr * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('', sx, sy - 1);
      });
    });

    ((snap && snap.flippers) || course.flippers || []).forEach(fl => {
      if (!visX(fl.x - 40, 80)) return;
      add(1, fl.y, () => {
        const sc = fl.snapT > 0 ? 1.24 : 1.0, [sx, sy] = proj(fl.x, fl.y, 0, camX);
        ctx.fillStyle = '#b45309'; ctx.strokeStyle = '#451a03'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(sx, sy + 5, fl.r * sc, fl.r * sc * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = fl.snapT > 0 ? '#f97316' : '#fbbf24';
        ctx.beginPath(); ctx.ellipse(sx, sy - (fl.snapT > 0 ? 8 : 2), fl.r * sc, fl.r * sc * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('[!]', sx, sy + 2);
      });
    });

    (course.pads || []).forEach(pad => {
      if (!visX(pad.x - pad.r, pad.r * 2)) return;
      add(1, pad.y, () => {
        const [sx, sy] = proj(pad.x, pad.y, 2, camX);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(sx, sy, pad.r, pad.r * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('^', sx, sy + 4);
      });
    });

    (course.fans || []).forEach(f => {
      if (!visX(f.x, f.w)) return;
      add(2, f.y + f.h, () => {
        box(f.x - camX, f.y, f.w, f.h, 0, 28, '#22d3ee', '#155e75', '#0f172a');
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.36)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = (f.vy > 0 ? -now : now) * 130;
        const y0 = f.vy > 0 ? f.y + f.h : f.y - 360, y1 = f.vy > 0 ? f.y + 360 : f.y;
        for (let gx = 28; gx < f.w - 14; gx += 42) {
          const [ax, ay] = proj(f.x + gx, y0, 12, camX), [bx, by] = proj(f.x + gx, y1, 12, camX);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        }
        ctx.setLineDash([]);
      });
    });

    (course.tubes || []).forEach(tb => {
      if (!visX(Math.min(tb.x1, tb.x2), Math.abs(tb.x2 - tb.x1) + 60)) return;
      add(5, Math.max(tb.y1, tb.y2), () => {
        const [ax, ay] = proj(tb.x1, tb.y1, 12, camX), [bx, by] = proj(tb.x2, tb.y2, 28, camX);
        ctx.save(); ctx.strokeStyle = 'rgba(6, 182, 212, 0.34)'; ctx.lineWidth = 16; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) * 0.5, Math.min(ay, by) - 65, bx, by); ctx.stroke();
        ctx.strokeStyle = '#0891b2'; ctx.lineWidth = 2.8; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -now * 55;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) * 0.5, Math.min(ay, by) - 65, bx, by); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(34, 211, 238, 0.42)'; ctx.strokeStyle = '#0e7490'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(ax, ay, tb.r, tb.r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('', ax, ay + 5);
        ctx.restore();
      });
    });

    (course.hoops || []).forEach(hp => {
      if (!visX(hp.x - hp.r, hp.r * 2)) return;
      add(5, hp.y, () => {
        const [sx, sy] = proj(hp.x, hp.y, 26, camX);
        ctx.strokeStyle = '#eab308'; ctx.lineWidth = 4.2; ctx.setLineDash([7, 4]); ctx.lineDashOffset = -now * 32;
        ctx.beginPath(); ctx.ellipse(sx, sy, 14, hp.r * 0.85, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('[!]', sx, sy + 5);
      });
    });

    (course.bumpers || []).forEach(b => {
      if (!visX(b.x - b.r, b.r * 2)) return;
      add(2, b.y + b.r * 0.4, () => {
        const [bx, by] = proj(b.x, b.y, 0, camX), [tx, ty] = proj(b.x, b.y, 26, camX);
        ctx.fillStyle = '#9f1239'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(bx, by, b.r, b.r * T, 0, 0, Math.PI); ctx.lineTo(tx - b.r, ty); ctx.ellipse(tx, ty, b.r, b.r * T, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.ellipse(tx, ty, b.r, b.r * T, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(tx, ty, b.r * 0.5, b.r * 0.5 * T, 0, 0, Math.PI * 2); ctx.stroke();
      });
    });

    (snap && snap.doors || []).forEach(d => {
      if (d.broken || !visX(d.x, d.w)) return;
      add(2, d.y + d.h, () => {
        box(d.x - camX, d.y, d.w, d.h, 0, 44, d.revealFake ? '#94a3b8' : '#f472b6', d.revealFake ? '#475569' : '#be185d', '#3f3848');
        const [cx, cy] = proj(d.x + d.w * 0.5, d.y + d.h * 0.5, 22, camX);
        ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
        ctx.fillText(d.revealFake ? 'X' : '?', cx, cy + 5);
      });
    });

    (snap && snap.seesaws || []).forEach(sw => {
      if (!visX(sw.x, sw.w)) return;
      add(1, sw.y + sw.h, () => {
        const tilt = sw.tilt || 0, topZ = 14 - tilt * 22, botZ = 14 + tilt * 22;
        const p0 = proj(sw.x, sw.y, topZ, camX), p1 = proj(sw.x + sw.w, sw.y, topZ, camX);
        const p2 = proj(sw.x + sw.w, sw.y + sw.h, botZ, camX), p3 = proj(sw.x, sw.y + sw.h, botZ, camX);
        const f2 = proj(sw.x + sw.w, sw.y + sw.h, 0, camX), f3 = proj(sw.x, sw.y + sw.h, 0, camX);
        poly([p3, p2, f2, f3], '#92400e', '#451a03', 1.6, 0.5);
        poly([p0, p1, p2, p3], Math.abs(tilt) > 0.35 ? '#fb923c' : '#fde047', '#78350f', 2, 0.44);
        const [cx, cy] = proj(sw.x + sw.w * 0.5, sw.y + sw.h * 0.5, 16, camX);
        ctx.fillStyle = '#451a03'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(tilt > 0.08 ? 'vv' : (tilt < -0.08 ? '^' : ''), cx, cy + 4);
      });
    });
  };
})();
