(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { GLASS_CFG } = Shared;
  const C = GLASS_CFG;
  const INK = '#2c2535';
  const pk = () => App.pencilKit || {};
  const box = (cx, cy, w, h, col, pat, stroke = INK, lw = 2.0, rad = 6) => {
    if (pk().sketchBox) return pk().sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, rad);
    ctx.fillStyle = col; ctx.fillRect(cx - w * 0.5, cy - h * 0.5, w, h);
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(cx - w * 0.5, cy - h * 0.5, w, h); }
  };
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function drawTopBanner(snap, now) {
    box(560, 44, 1052, 62, '#fffdf4', 920, INK, 2.4, 8);
    tape(52, 16, 28, -0.32); tape(1068, 16, 28, 0.32);
    ctx.save();
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText('СТЕКЛЯННЫЙ МОСТ  |  10 ПАР СТЁКОЛ', 48, 39);
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.banner || '', 48, 62, 820);
    const tl = Math.max(0, Number(snap.timeLeft) || 0);
    const pulse = tl <= 10 ? 1 + Math.sin(now * 10) * 0.06 : 1;
    ctx.save(); ctx.translate(1018, 44); ctx.scale(pulse, pulse);
    box(0, 0, 104, 42, tl <= 10 ? '#fee2e2' : '#dcfce7', 921, INK, 2.1, 6);
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = tl <= 10 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${Math.ceil(tl)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawBridge(snap, now) {
    // Deep cross-hatched graphite abyss
    box(436, 374, 834, 520, '#e5e7eb', 922, INK, 2.6, 8);
    if (pk().sketchHatchFill) pk().sketchHatchFill(ctx, 22, 118, 828, 512, 'rgba(44,37,53,0.18)', 9, 922, true);

    // Hand-drawn wooden/stone start & finish ledges
    box(64, 374, 76, 344, '#fde68a', 923, INK, 2.5, 6);
    box(804, 374, 82, 344, '#bbf7d0', 924, INK, 2.5, 6);
    ctx.save();
    ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('СТАРТ', 64, 192);
    ctx.fillStyle = '#15803d'; ctx.fillText('ФИНИШ', 804, 192);
    ctx.restore();

    // Hand-drawn hanging side ropes
    for (const ry of [196, 552]) {
      if (pk().sketchLine) pk().sketchLine(ctx, 96, ry, 768, ry, '#475569', 3.4, ry, 2);
      else { ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(96, ry); ctx.lineTo(768, ry); ctx.stroke(); }
    }

    const me = (snap.players || []).find(p => p.id === state.myId);
    const nextRow = me && me.alive && !me.finished ? me.row + 1 : -99;

    for (const row of (snap.rows || [])) {
      const rx = C.OX + row.idx * C.ROW_W + C.ROW_W * 0.5;
      for (const side of [0, 1]) {
        const py = (side === 0 ? C.TOP_Y : C.BOT_Y) + C.PANEL_H * 0.5;
        const broken = row.status[side] === 'broken';
        const isNext = row.idx === nextRow;
        ctx.save();
        if (broken) {
          // ONLY shattered/missing panels are revealed!
          if (pk().sketchRectStroke) pk().sketchRectStroke(ctx, rx - C.PANEL_W * 0.5, py - C.PANEL_H * 0.5, C.PANEL_W, C.PANEL_H, '#475569', 2.0, 930 + row.idx * 2 + side, [6, 5]);
          if (pk().sketchLine) {
            pk().sketchLine(ctx, rx - 15, py - 15, rx + 15, py + 15, '#dc2626', 2.6, 950 + row.idx, 2);
            pk().sketchLine(ctx, rx + 15, py - 15, rx - 15, py + 15, '#dc2626', 2.6, 960 + row.idx, 2);
          }
        } else {
          // Every unbroken glass tile (safe, unknown, or pebble-tested) looks IDENTICAL!
          box(rx, py + 6, C.PANEL_W, C.PANEL_H, 'rgba(44,37,53,0.22)', 925, null, 0, 4);
          box(rx, py, C.PANEL_W, C.PANEL_H, '#bae6fd', 926 + (row.idx % 3), isNext ? '#0369a1' : '#334155', isNext ? 3.0 : 2.1, 4);
          if (pk().sketchLine) {
            pk().sketchLine(ctx, rx - 16, py - 42, rx + 6, py - 4, 'rgba(255,255,255,0.78)', 2.4, 970 + row.idx + side, 1);
            pk().sketchLine(ctx, rx - 12, py + 12, rx + 14, py + 44, 'rgba(255,255,255,0.72)', 2.1, 980 + row.idx + side, 1);
          }
        }
        ctx.restore();
      }
      ctx.save();
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = row.idx === nextRow ? '#0369a1' : '#334155';
      ctx.fillText(String(row.idx + 1), rx, 379);
      if (row.idx === nextRow) {
        const b = Math.sin(now * 8) * 1.8;
        ctx.font = 'bold 10.5px "Comic Sans MS", cursive';
        ctx.fillText('W v', rx, C.TOP_Y - 10 + b);
        ctx.fillText('S ^', rx, C.BOT_Y + C.PANEL_H + 17 - b);
      }
      ctx.restore();
    }

    // Falling glass shards (hand-drawn triangles)
    for (const s of (snap.shards || [])) {
      ctx.save(); ctx.globalAlpha = Math.max(0, s.t);
      const pts = [[s.x, s.y - 6], [s.x + 7, s.y + 4], [s.x - 6, s.y + 5]];
      if (pk().sketchPoly) pk().sketchPoly(ctx, pts, '#e0f2fe', '#0284c7', 1.6, Math.round(s.x), 'rgba(2,132,199,0.2)');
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
      const px = p.x + (stackIdx > 0 ? ((stackIdx % 2 === 0 ? -1 : 1) * 14) : 0);
      ctx.save();
      ctx.fillStyle = 'rgba(44,37,53,0.22)';
      ctx.beginPath(); ctx.ellipse(px, p.y + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
      box(px, p.y - bob, 22, 22, p.color, 927, isMe ? '#0284c7' : INK, isMe ? 2.8 : 2, 5);
      box(px, p.y - 14 - bob, 19, 14, '#fffdf4', 928, INK, 1.8, 4);
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(px - 3, p.y - 14 - bob, 1.5, 0, Math.PI * 2); ctx.arc(px + 3, p.y - 14 - bob, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(255,253,244,0.92)'; ctx.lineWidth = 3;
      const ly = p.y - 25 - bob - (stackIdx > 0 ? 11 : 0);
      ctx.strokeText(`${lbl} [${p.hp}]`, px, ly);
      ctx.fillStyle = isMe ? '#0369a1' : INK;
      ctx.fillText(`${lbl} [${p.hp}]`, px, ly);
      ctx.restore();
    }
  }

  function drawSidebar(snap) {
    box(978, 374, 228, 520, '#fffdf4', 929, INK, 2.4, 8);
    tape(902, 118, 24, -0.3); tape(1054, 118, 24, 0.3);
    ctx.save();
    ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ПРОГРЕСС МОСТА', 978, 144);
    const list = [...(snap.players || [])].sort((a, b) => (b.finished - a.finished) || (b.bestRow - a.bestRow) || (b.hp - a.hp));
    const show = list.slice(0, 12), step = show.length > 8 ? 35 : 42, rh = show.length > 8 ? 30 : 36;
    show.forEach((p, i) => {
      const ry = 158 + i * step;
      const bg = !p.alive ? '#fee2e2' : (p.finished ? '#dcfce7' : (p.id === state.myId ? '#e0f2fe' : '#f8fafc'));
      box(978, ry + rh * 0.5, 204, rh, bg, 980 + i, !p.alive ? '#dc2626' : '#64748b', 1.6, 5);
      if (pk().sketchCircle) pk().sketchCircle(ctx, 890, ry + rh * 0.5, 5.5, p.color, INK, 1.4, 990 + i);
      else { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(890, ry + rh * 0.5, 5.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 10), 902, ry + rh * 0.46, 110);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(p.finished ? `ФИНИШ #${p.finishRank}` : (p.alive ? `HP:${p.hp} · П:${Math.max(0, p.bestRow + 1)}/10` : 'ВЫБЫЛ'), 902, ry + rh * 0.85, 118);
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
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
