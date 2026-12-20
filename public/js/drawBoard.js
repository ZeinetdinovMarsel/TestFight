(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { BOARD_TILE_META, getBoardCellCoords } = Shared;
  const INK = '#261e30';
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
    if (App.pencilKit && App.pencilKit.sketchBox) { App.pencilKit.sketchBox(ctx, cx, cy, w, h, col, pat, stroke, lw, state.sketchFrame || 0, 7); return; }
    const hw = w * 0.5, hh = h * 0.5;
    const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    ctx.save(); ctx.translate(cx, cy);
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.fillRect(-hw, -hh, w, h);
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 8); ctx.stroke();
    }
    ctx.restore();
  }

  function drawTopBanner(snap, now) {
    ctx.save();
    pencilBox(560, 63, 1076, 92, '#fffdf4', 901, INK, 2.6);
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { PICK: 'ВЫБОР КУБИКА', HOP: 'ПРЫГАЕМ!', RESOLVE: 'СЮРПРИЗ КЛЕТКИ', TIEBREAKER: 'ДУЭЛЬ СПИЧЕК', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : INK;
    ctx.fillText(`ТРОПА СЮРПРИЗОВ  |  РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' [x2!]' : ''}  |  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.4 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 63); ctx.scale(pulse, pulse);
    pencilBox(0, 0, 112, 48, left <= 1.4 ? '#fee2e2' : '#dcfce7', 902, INK, 2.2);
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.4 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawPathConnectors() {
    ctx.save();
    ctx.strokeStyle = 'rgba(38, 30, 48, 0.45)'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const c = getBoardCellCoords(i);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 27; i++) {
      const a = getBoardCellCoords(i), b = getBoardCellCoords(i + 1);
      ctx.save(); ctx.translate((a.x + b.x) * 0.5, (a.y + b.y) * 0.5); ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawBoardCells(snap, now) {
    const me = (snap.players || []).find(p => p.id === state.myId);
    const preview = (snap.phase === 'PICK' && me) ? (state.modeState.boardPreview || (me.locked ? null : 'chaos')) : null;
    const minOff = preview === 'safe' ? 1 : (preview === 'chaos' ? -2 : 999);
    const maxOff = preview === 'safe' ? (me.stickyCap ? 2 : 4) : (preview === 'chaos' ? 6 : -999);

    (snap.tiles || []).forEach(tile => {
      const c = getBoardCellCoords(tile.idx);
      const look = BOARD_TILE_META[tile.type] || BOARD_TILE_META.empty;
      const w = 96, h = 72;
      const inRange = me && preview && tile.idx >= me.pos + minOff && tile.idx <= me.pos + maxOff;

      ctx.save();
      pencilBox(c.x, c.y + 9, w, h, look.side, 903, INK, 2);
      pencilBox(c.x, c.y, w, h, look.bg, 904, INK, 2);

      if (inRange) {
        ctx.strokeStyle = preview === 'safe' ? '#0284c7' : `rgba(249, 115, 22, ${0.55 + Math.sin(now * 9) * 0.35})`;
        ctx.lineWidth = 3.2; ctx.strokeRect(c.x - w * 0.5 + 3, c.y - h * 0.5 + 3, w - 6, h - 6);
      }

      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(String(tile.idx), c.x - w * 0.5 + 6, c.y - h * 0.5 + 14);
      if (tile.type !== 'empty') {
        drawIco(tile.type, c.x, c.y - 4, 13);
        ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
        ctx.fillText(look.label, c.x, c.y + 24);
      }
      if ((snap.bananas || []).includes(tile.idx)) drawIco('banana', c.x + w * 0.5 - 12, c.y - h * 0.5 + 12, 9);
      ctx.restore();
    });
  }

  function drawPlayersAndSidebar(snap, now) {
    const sorted = [...(snap.players || [])].sort((a, b) => (Boolean(a.inContention) !== Boolean(b.inContention)) ? (a.inContention ? -1 : 1) : (b.pos - a.pos));
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);

    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach((p, idx) => {
      const hop = snap.phase === 'HOP' ? Math.abs(Math.sin(now * 14 + p.x)) * 12 : Math.abs(Math.sin(now * 5 + p.x * 0.04)) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(38,30,48,0.22)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
      pencilBox(p.x, p.y - 2 - hop, 22, 24, p.color, 905 + (idx % 8), p.id === state.myId ? '#0284c7' : INK, p.id === state.myId ? 2.8 : 2.1);
      pencilBox(p.x, p.y - 19 - hop, 20, 16, '#fffdf4', 915, INK, 2.0);

      for (const ex of [-3.5, 4]) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(p.x + ex, p.y - 19 - hop, 2.8, 3.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x + ex + 0.6, p.y - 19 - hop, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      if (p.shielded) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(p.x, p.y - 9 - hop, 21, 0, Math.PI * 2); ctx.stroke(); }
      const tag = p.id === state.myId ? (p.id === dangerId ? 'ТЫ [!]' : 'ТЫ') : (p.id === dangerId ? '[!]' : '');
      if (tag) {
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.fillStyle = p.id === dangerId ? '#dc2626' : '#0284c7';
        ctx.fillText(tag, p.x, p.y - 33 - hop);
      }
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(`${p.name.slice(0, 7)} (${p.pos})`, p.x, p.y + 26);
      ctx.restore();
    });

    const show = sorted.length > 10 ? [...sorted.slice(0, 5), ...sorted.slice(-5)] : sorted;
    const rowStep = show.length > 8 ? 35 : 42, rowH = show.length > 8 ? 29 : 35;
    ctx.save();
    pencilBox(1005, 345, 190, 442, '#fffdf4', 916, INK, 2.4);
    tape(940, 128, 26, -0.3); tape(1070, 128, 26, 0.3);
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ПОЗИЦИИ', 1005, 150);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 166 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.7)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(920, ry, 170, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 8)}`, 928, ry + rowH * 0.45, 112);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = isLast ? '#b91c1c' : '#475569';
      ctx.fillText(p.lastRollLabel || (p.item ? p.item.name : ''), 928, ry + rowH * 0.86, 122);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#15803d';
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.pos}`, 1082, ry + rowH * 0.62);
    });
    ctx.restore();
  }

  App.drawBoardScene = function drawBoardScene(snap) {
    if (!snap || snap.mode !== 'board') return;
    const now = performance.now() / 1000;
    drawTopBanner(snap, now);
    drawPathConnectors();
    drawBoardCells(snap, now);
    drawPlayersAndSidebar(snap, now);
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, pp.ttl));
      ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = pp.color || INK; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
  };
})();
