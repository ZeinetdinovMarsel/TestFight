(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { GLASS_CFG } = Shared;
  const C = GLASS_CFG;
  const INK = '#261e30';
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 8) => {
    ctx.save(); ctx.fillStyle = col;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, rad); else ctx.rect(cx - w * 0.5, cy - h * 0.5, w, h);
    ctx.fill(); ctx.restore();
    if (App.drawPencilBox) App.drawPencilBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 920, INK, 2.4, 10);
    tape(52, 16, 28, -0.32); tape(1068, 16, 28, 0.32);
    ctx.save();
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText('СТЕКЛЯННЫЙ МОСТ  |  10 ПАР СТЁКОЛ', 48, 39);
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.banner || '', 48, 62, 820);
    const tl = Math.max(0, Number(snap.timeLeft) || 0);
    const pulse = tl <= 10 ? 1 + Math.sin(now * 10) * 0.06 : 1;
    ctx.save(); ctx.translate(1018, 44); ctx.scale(pulse, pulse);
    box(0, 0, 104, 42, tl <= 10 ? '#fee2e2' : '#dcfce7', 921, INK, 2.1, 8);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = tl <= 10 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawBridge(snap, now) {
    // Deep cross-hatched abyss backdrop
    box(436, 374, 834, 520, '#e2e8f0', 922, INK, 2.6, 10);
    if (App.sketchIcons && App.sketchIcons.getHatchPattern) {
      const pat = App.sketchIcons.getHatchPattern(ctx, 'rgba(30,41,59,0.16)', 10);
      if (pat) { ctx.save(); ctx.fillStyle = pat; ctx.fillRect(24, 120, 824, 508); ctx.restore(); }
    }

    // Start & Finish platforms
    box(64, 374, 76, 344, '#fde68a', 923, INK, 2.4, 8);
    box(804, 374, 82, 344, '#bbf7d0', 924, INK, 2.4, 8);
    ctx.save();
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('СТАРТ', 64, 192);
    ctx.fillStyle = '#15803d'; ctx.fillText('ФИНИШ', 804, 192);
    ctx.restore();

    // Hanging rails
    ctx.save(); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 4;
    for (const ry of [196, 552]) {
      ctx.beginPath(); ctx.moveTo(96, ry); ctx.lineTo(768, ry); ctx.stroke();
    }
    ctx.restore();

    const me = (snap.players || []).find(p => p.id === state.myId);
    const nextRow = me && me.alive && !me.finished ? me.row + 1 : -99;

    for (const row of (snap.rows || [])) {
      const rx = C.OX + row.idx * C.ROW_W + C.ROW_W * 0.5;
      for (const side of [0, 1]) {
        const py = (side === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5;
        const st = row.status[side];
        const isNext = row.idx === nextRow;
        ctx.save();
        if (st === 'broken') {
          ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]);
          ctx.strokeRect(rx - C.PANEL_W * 0.5, py - C.PANEL_H * 0.5, C.PANEL_W, C.PANEL_H);
          ctx.setLineDash([]);
          ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(rx - 14, py - 14); ctx.lineTo(rx + 14, py + 14);
          ctx.moveTo(rx + 14, py - 14); ctx.lineTo(rx - 14, py + 14);
          ctx.stroke();
        } else {
          const fill = st === 'safe' ? '#bbf7d0' : (st === 'cracked' ? '#fecaca' : '#bae6fd');
          const bord = isNext ? '#0284c7' : (st === 'cracked' ? '#dc2626' : '#0369a1');
          box(rx, py + 6, C.PANEL_W, C.PANEL_H, 'rgba(30,41,59,0.28)', 925, null, 0, 6);
          box(rx, py, C.PANEL_W, C.PANEL_H, fill, 926, bord, isNext ? 3.2 : 2.1, 6);
          // Glass sheen stripes
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(rx - 16, py - 42); ctx.lineTo(rx + 4, py - 6);
          ctx.moveTo(rx - 12, py + 10); ctx.lineTo(rx + 14, py + 44);
          ctx.stroke();
          if (st === 'cracked') {
            ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(rx - 12, py - 24); ctx.lineTo(rx + 2, py); ctx.lineTo(rx - 8, py + 28); ctx.moveTo(rx + 2, py); ctx.lineTo(rx + 16, py + 14); ctx.stroke();
          } else if (st === 'safe') {
            ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
            ctx.fillStyle = '#15803d'; ctx.fillText('ОК', rx, py + 5);
          } else if (isNext) {
            ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
            ctx.fillStyle = '#0369a1';
            ctx.fillText(side === 0 ? 'W' : 'S', rx, py + 4 + Math.sin(now * 8) * 2);
          }
        }
        ctx.restore();
      }
      ctx.save();
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#334155';
      ctx.fillText(String(row.idx + 1), rx, 379);
      ctx.restore();
    }

    // Falling glass shards
    for (const s of (snap.shards || [])) {
      ctx.save(); ctx.globalAlpha = Math.max(0, s.t);
      ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(s.x, s.y - 6); ctx.lineTo(s.x + 7, s.y + 4); ctx.lineTo(s.x - 6, s.y + 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayers(snap, now) {
    const aliveList = [...(snap.players || [])].filter(p => p.alive).sort((a, b) => a.y - b.y);
    for (const p of aliveList) {
      const isMe = p.id === state.myId;
      const bob = p.stun ? Math.sin(now * 32) * 3 : Math.sin(now * 6 + p.x * 0.05) * 1.6;
      const lbl = isMe ? 'ТЫ' : String(p.name || '').replace(/^\[Бот\]\s*/i, '').slice(0, 7);
      const stackIdx = (snap.players || []).filter(o => o.alive && o.row === p.row && o.side === p.side).findIndex(o => o.id === p.id);
      const ox = stackIdx > 0 ? ((stackIdx % 2 === 0 ? -1 : 1) * 14) : 0;
      const px = p.x + ox;
      ctx.save();
      ctx.fillStyle = 'rgba(30,41,59,0.22)';
      ctx.beginPath(); ctx.ellipse(px, p.y + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      box(px, p.y - bob, 22, 22, p.color, 927, isMe ? '#0284c7' : INK, isMe ? 2.8 : 2, 7);
      box(px, p.y - 14 - bob, 19, 14, '#fffdf4', 928, INK, 1.8, 5);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(px - 3, p.y - 14 - bob, 1.5, 0, Math.PI * 2); ctx.arc(px + 3, p.y - 14 - bob, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,253,244,0.92)'; ctx.lineWidth = 3;
      ctx.strokeText(`${lbl} [${p.hp}]`, px, p.y - 25 - bob - (stackIdx > 0 ? 11 : 0));
      ctx.fillStyle = isMe ? '#0369a1' : INK;
      ctx.fillText(`${lbl} [${p.hp}]`, px, p.y - 25 - bob - (stackIdx > 0 ? 11 : 0));
      ctx.restore();
    }
  }

  function drawSidebar(snap) {
    box(978, 374, 228, 520, '#fffdf4', 929, INK, 2.4, 10);
    tape(902, 118, 24, -0.3); tape(1054, 118, 24, 0.3);
    ctx.save();
    ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ПРОГРЕСС МОСТА', 978, 144);
    const list = [...(snap.players || [])].sort((a, b) => (b.finished - a.finished) || (b.bestRow - a.bestRow) || (b.hp - a.hp));
    const show = list.slice(0, 12), step = show.length > 8 ? 35 : 42, rh = show.length > 8 ? 30 : 36;
    show.forEach((p, i) => {
      const ry = 158 + i * step;
      ctx.fillStyle = !p.alive ? 'rgba(254,202,202,0.72)' : (p.finished ? 'rgba(187,247,208,0.82)' : (p.id === state.myId ? 'rgba(186,230,253,0.78)' : 'rgba(241,245,249,0.92)'));
      ctx.strokeStyle = !p.alive ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.roundRect(876, ry, 204, rh, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(890, ry + rh * 0.5, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 10), 902, ry + rh * 0.46, 110);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(p.finished ? `ФИНИШ #${p.finishRank}` : (p.alive ? `HP:${p.hp} · П:${Math.max(0, p.bestRow + 1)}/10` : 'ВЫБЫЛ'), 902, ry + rh * 0.85, 118);
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
      ctx.fillStyle = p.alive ? '#0369a1' : '#b91c1c';
      ctx.fillText(p.pebbles > 0 ? 'КАМ' : '', 1070, ry + rh * 0.6);
    });
    ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
    ctx.fillText('W/S или клик — прыжок', 978, 594);
    ctx.fillText('[E] толчок · [Q] камешек', 978, 612);
    ctx.restore();
  }

  App.glassHitTest = function glassHitTest(x, y, snap) {
    const me = snap && (snap.players || []).find(p => p.id === state.myId);
    if (!me || !me.alive || me.finished) return -1;
    const nextIdx = me.row + 1;
    if (nextIdx >= C.ROWS) return y < 374 ? 0 : 1;
    const rx = C.OX + nextIdx * C.ROW_W;
    if (x < rx - 10 || x > rx + C.ROW_W + 10) return -1;
    if (y >= C.TOP_Y - 12 && y <= C.TOP_Y + C.PANEL_H + 12) return 0;
    if (y >= C.BOT_Y - 12 && y <= C.BOT_Y + C.PANEL_H + 12) return 1;
    return -1;
  };

  App.drawGlassBridgeScene = function drawGlassBridgeScene(snap) {
    if (!snap || snap.mode !== 'glass_bridge') return;
    const now = performance.now() / 1000;
    drawTopBanner(snap, now);
    drawBridge(snap, now);
    drawPlayers(snap, now);
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, pp.ttl * 1.4));
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.strokeStyle = '#fffdf4'; ctx.lineWidth = 3.5; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
    drawSidebar(snap);
  };
})();
