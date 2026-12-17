(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, Shared } = App;
  const INK = '#261e30';

  function drawBadgeText(x, y, text, fg, bg = 'rgba(255,253,244,0.92)', stroke = INK) {
    ctx.save();
    ctx.font = 'bold 11px "Comic Sans MS", cursive';
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = bg; ctx.strokeStyle = stroke; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(x - w * 0.5, y - 10, w, 19, 6); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = fg;
    ctx.fillText(text, x, y + 3);
    ctx.restore();
  }

  App.drawMarbleInteractive = function drawMarbleInteractive(track, snap, now, vis, toSx, toSy, helpers) {
    const { hatchPat, looseCircle, drawPlank } = helpers;
    const movArr = (snap && snap.mov) || [];
    const barArr = (snap && snap.bar) || [];
    const swArr = (snap && snap.sw) || [];

    // 1. Wires linking switches to locked doors
    (track.switches || []).forEach((sw, i) => {
      const door = (track.barriers || []).find(b => b.kind === 'linked_door' && b.linkId === sw.linkId);
      if (!door) return;
      const dMidY = (door.y1 + door.y2) * 0.5;
      if (!vis(Math.min(sw.y, dMidY) - 40, Math.max(sw.y, dMidY) + 40)) return;
      const pressed = swArr[i] === 1;
      ctx.save();
      ctx.strokeStyle = pressed ? '#16a34a' : '#dc2626';
      ctx.lineWidth = 2.4; ctx.setLineDash([7, 6]); ctx.lineDashOffset = -now * 32;
      ctx.beginPath();
      ctx.moveTo(toSx(sw.x), toSy(sw.y));
      ctx.lineTo(toSx((door.x1 + door.x2) * 0.5), toSy(dMidY));
      ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    });

    // 2. Interactive floor Switch Pads
    (track.switches || []).forEach((sw, i) => {
      if (!vis(sw.y - sw.r - 20, sw.y + sw.r + 20)) return;
      const pressed = swArr[i] === 1;
      const sx = toSx(sw.x), sy = toSy(sw.y);
      looseCircle(sx, sy, sw.r, pressed ? '#86efac' : '#fca5a5', 890 + (i % 4));
      ctx.strokeStyle = pressed ? '#15803d' : '#b91c1c'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(sx, sy, sw.r * 0.62, 0, Math.PI * 2); ctx.stroke();
      drawBadgeText(sx, sy - sw.r - 10, pressed ? 'НАЖАТО!' : 'КНОПКА!', pressed ? '#15803d' : '#dc2626');
    });

    // 3. Moving Horizontal Pistons (movers)
    (track.movers || []).forEach((mv, i) => {
      if (!vis(mv.y - 36, mv.y + 36)) return;
      const curX = Number.isFinite(movArr[i]) ? movArr[i] : mv.x;
      const rx = toSx(mv.x - mv.amp), rw = mv.amp * 2, sy = toSy(mv.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(71,85,105,0.45)'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(rx, sy); ctx.lineTo(rx + rw, sy); ctx.stroke(); ctx.setLineDash([]);
      const bx = toSx(curX - mv.w * 0.5), by = sy - mv.h * 0.5;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.roundRect(bx, by, mv.w, mv.h, 7); ctx.fill();
      ctx.fillStyle = hatchPat('rgba(38,30,48,0.28)', 6); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(bx + 10, sy, 3.2, 0, Math.PI * 2); ctx.arc(bx + mv.w - 10, sy, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 4. Conditional Barriers (color_gate, weight_gate, break_hp, speed_gate, linked_door)
    (track.barriers || []).forEach((br, i) => {
      if (!vis(Math.min(br.y1, br.y2) - 45, Math.max(br.y1, br.y2) + 45)) return;
      const st = barArr[i] || [0, br.maxHp || 0, br.ownerIdx || 0, 0];
      const opened = st[0] === 1;
      const x1 = toSx(br.x1), y1 = toSy(br.y1), x2 = toSx(br.x2), y2 = toSy(br.y2);
      const cx = (x1 + x2) * 0.5, cy = (y1 + y2) * 0.5;

      if (opened) {
        ctx.save();
        ctx.strokeStyle = 'rgba(100,116,139,0.38)'; ctx.lineWidth = 4; ctx.setLineDash([4, 7]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * 0.14, y1 + (y2 - y1) * 0.14);
        ctx.moveTo(x2, y2); ctx.lineTo(x2 - (x2 - x1) * 0.14, y2 - (y2 - y1) * 0.14);
        ctx.stroke(); ctx.setLineDash([]); ctx.restore();
        return;
      }

      if (br.kind === 'color_gate') {
        const ownerIdx = Number.isFinite(st[2]) ? st[2] : (br.ownerIdx || 0);
        const racer = (track.racers && track.racers[ownerIdx]) || { name: '?', color: '#e11d48' };
        const col = racer.color || '#e11d48';
        const colRu = (Shared.describeHexColorRu && Shared.describeHexColorRu(col)) || 'СВОЙ';
        drawPlank(x1, y1, x2, y2, col, INK, 14);
        looseCircle(cx, cy, 13, col, 901 + ownerIdx);
        ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();
        drawBadgeText(cx, cy - 22, `ЛОМАЕТ: ${colRu} (${(racer.name || '').slice(0, 7)})`, col, '#fffdf4', col);
        const waitPct = Math.min(1, (st[3] || 0) / 105);
        if (waitPct > 0.05) {
          ctx.fillStyle = '#fef08a'; ctx.fillRect(cx - 48, cy + 12, 96 * waitPct, 5);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.strokeRect(cx - 48, cy + 12, 96, 5);
        }
      } else if (br.kind === 'weight_gate') {
        const cur = st[1] || 0;
        const sag = cur * 3;
        drawPlank(x1, y1 + sag, x2, y2 + sag, '#ddd6fe', '#581c87', 13);
        drawBadgeText(cx, cy - 18, `ЖДЁМ ШАРОВ: ${cur}/${br.reqCount}`, '#581c87', '#f3e8ff', '#7c3aed');
      } else if (br.kind === 'break_hp') {
        const hp = Math.max(0, st[1]);
        drawPlank(x1, y1, x2, y2, '#fed7aa', '#9a3412', 13);
        const cracks = Math.max(0, (br.maxHp || 5) - hp);
        if (cracks > 0) {
          ctx.strokeStyle = INK; ctx.lineWidth = 2;
          for (let k = 0; k < cracks; k++) {
            const tx = x1 + (x2 - x1) * ((k + 1) / (br.maxHp + 1)), ty = y1 + (y2 - y1) * ((k + 1) / (br.maxHp + 1));
            ctx.beginPath(); ctx.moveTo(tx - 6, ty - 7); ctx.lineTo(tx + 2, ty); ctx.lineTo(tx - 3, ty + 7); ctx.stroke();
          }
        }
        drawBadgeText(cx, cy - 18, `ПРОБЕЙ: x${hp}`, '#9a3412', '#ffedd5', '#ea580c');
      } else if (br.kind === 'speed_gate') {
        drawPlank(x1, y1, x2, y2, '#a5f3fc', '#0e7490', 12);
        drawBadgeText(cx, cy - 18, `С РАЗГОНУ! (${st[1] || 0}/6)`, '#0e7490', '#cffafe', '#0284c7');
      } else {
        drawPlank(x1, y1, x2, y2, '#94a3b8', '#334155', 14);
        drawBadgeText(cx, cy - 18, 'ЗАТВОР -> КНОПКА!', '#991b1b', '#fee2e2', '#dc2626');
      }
    });
  };
})();
