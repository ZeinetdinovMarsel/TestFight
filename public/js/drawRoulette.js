(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { ROULETTE_CFG, ROULETTE_EVENTS } = Shared;
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);
  const hatch = (x, y, w, h, c, s, rad) => App.sketchIcons && App.sketchIcons.drawHatchRect(ctx, x, y, w, h, c, s, rad);
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  const TILE_LOOK = {
    idle: { top: '#fffbeb', side: '#ca8a04', border: '#1e293b', ico: '' },
    safe: { top: '#dcfce7', side: '#15803d', border: '#14532d', ico: 'star' },
    blast: { top: '#fee2e2', side: '#991b1b', border: '#7f1d1d', ico: 'bomb' },
    gold: { top: '#fef08a', side: '#b45309', border: '#78350f', ico: 'crown' },
    chest: { top: '#ffedd5', side: '#c2410c', border: '#7c2d12', ico: 'chest' },
    mimic: { top: '#fae8ff', side: '#86198f', border: '#4a044e', ico: 'mimic' },
    lightning: { top: '#ede9fe', side: '#5b21b6', border: '#2e1065', ico: 'lightning' },
    pizza: { top: '#ffe4e6', side: '#be123c', border: '#881337', ico: 'pizza' }
  };

  function tileRect(idx) {
    const { GRID, BOARD_X, BOARD_Y, TILE_W, TILE_H, TILE_GAP } = ROULETTE_CFG;
    const r = Math.floor(idx / GRID), c = idx % GRID;
    return { x: BOARD_X + c * (TILE_W + TILE_GAP), y: BOARD_Y + r * (TILE_H + TILE_GAP), w: TILE_W, h: TILE_H };
  }

  App.rouletteHitTestTile = function rouletteHitTestTile(cx, cy) {
    for (let i = 0; i < 16; i++) {
      const t = tileRect(i);
      if (cx >= t.x && cx <= t.x + t.w && cy >= t.y && cy <= t.y + t.h) return i;
    }
    return -1;
  };

  function drawBanner(snap, now) {
    ctx.save();
    hatch(28, 24, 1076, 108, 'rgba(30,41,59,0.14)', 7, 12);
    ctx.fillStyle = '#fffef7'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(22, 18, 1076, 108, 12); ctx.fill(); ctx.stroke();
    tape(46, 22, 34, -0.35); tape(1072, 22, 34, 0.35);

    const ev = snap.activeEvent;
    const isFinal = snap.round >= snap.roundsTotal;
    const phaseMap = { PICK: 'ВЫБОР ПЛИТКИ', SPIN: 'КРУТИМ БАРАБАН', RESOLVE: ev ? ev.name.toUpperCase() : 'ИТОГ', TIEBREAKER: 'ДУЭЛЬ d6 ЗА ПОСЛЕДНЕЕ МЕСТО', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : '#1e293b';
    ctx.fillText(`РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? '[x2 СТАВКИ!]' : ''}  |  ${phaseMap[snap.phase] || ''}`, 42, 52);

    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.eventSummary || '', 42, 84, 885);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.5 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1015, 70); ctx.scale(pulse, pulse);
    ctx.fillStyle = left <= 1.5 ? '#fee2e2' : '#e0f2fe';
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-62, -26, 124, 52, 10); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 22px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.5 ? '#b91c1c' : '#0369a1';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 8);
    ctx.restore();
    ctx.restore();
  }

  function drawFortuneWheel(snap, now) {
    const cx = 148, cy = 365, r = 112;
    const evs = ROULETTE_EVENTS || [];
    const seg = (Math.PI * 2) / Math.max(1, evs.length);
    ctx.save();
    ctx.fillStyle = 'rgba(30,41,59,0.22)';
    ctx.beginPath(); ctx.ellipse(cx + 5, cy + 16, r + 6, r + 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(snap.wheelAngle || 0);
    evs.forEach((ev, i) => {
      const a0 = i * seg, a1 = a0 + seg;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, a0, a1); ctx.closePath();
      ctx.fillStyle = ev.color; ctx.globalAlpha = 0.82; ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.save(); ctx.rotate(a0 + seg * 0.5);
      drawIco(ev.id, r * 0.68, 0, 13, ev.color);
      ctx.restore();
    });
    ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    drawIco('dice', 0, 0, 12);
    ctx.restore();

    const wob = snap.phase === 'SPIN' ? Math.sin(now * 34) * 0.14 : 0;
    ctx.save(); ctx.translate(cx, cy - r - 6); ctx.rotate(wob);
    ctx.fillStyle = '#ef4444'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(-14, -10); ctx.lineTo(14, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('КОЛЕСО СУДЬБЫ', cx, cy + r + 36);
    ctx.restore();
  }

  function drawBoard(snap, now) {
    ctx.save();
    hatch(290, 152, 570, 412, 'rgba(30,41,59,0.16)', 8, 14);
    ctx.fillStyle = '#fffef4'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.roundRect(282, 142, 570, 404, 14); ctx.fill(); ctx.stroke();

    const myTile = ((snap.players || []).find(p => p.id === state.myId) || {}).tileIdx;
    (snap.tiles || []).forEach(tile => {
      const box = tileRect(tile.idx);
      const look = TILE_LOOK[tile.state] || TILE_LOOK.idle;
      const depth = tile.state === 'blast' ? 3 : 11;
      const lift = tile.idx === myTile ? -4 : (tile.idx === state.rouletteHoverTile ? -2 : 0);
      const yTop = box.y + lift;

      ctx.fillStyle = look.side; ctx.strokeStyle = look.border; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(box.x, yTop + 6, box.w, box.h - 6 + depth, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = look.top;
      ctx.beginPath(); ctx.roundRect(box.x, yTop, box.w, box.h, 9); ctx.fill(); ctx.stroke();

      if (tile.idx === myTile) {
        ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 3.2;
        ctx.strokeRect(box.x + 3, yTop + 3, box.w - 6, box.h - 6);
      } else if (tile.idx === state.rouletteHoverTile && snap.phase === 'PICK') {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
        ctx.strokeRect(box.x + 4, yTop + 4, box.w - 8, box.h - 8);
      }
      if (tile.idx === snap.bonusTileIdx && snap.phase === 'PICK') {
        const sc = 1 + Math.sin(now * 9) * 0.14;
        ctx.save(); ctx.translate(box.x + box.w * 0.5, yTop + box.h * 0.5); ctx.scale(sc, sc);
        ctx.font = 'bold 26px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#b45309'; ctx.fillText('?', 0, 0);
        ctx.restore();
      } else if (look.ico) {
        drawIco(look.ico, box.x + box.w * 0.5, yTop + box.h * 0.48, 16);
      }
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(30,41,59,0.6)';
      ctx.fillText(`#${tile.idx + 1}`, box.x + 8, yTop + 16);
    });
    ctx.restore();
  }

  function drawPlayers(snap, now) {
    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach(p => {
      const px = p.x, py = p.y;
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath(); ctx.ellipse(px, py + 15, 16, 7, 0, 0, Math.PI * 2); ctx.fill();

      const hop = Math.abs(Math.sin(now * 5 + px * 0.05)) * 3;
      ctx.fillStyle = p.color; ctx.strokeStyle = p.id === state.myId ? '#0284c7' : '#1e293b';
      ctx.lineWidth = p.id === state.myId ? 3.2 : 2.4;
      ctx.beginPath(); ctx.roundRect(px - 13, py - 24 - hop, 26, 36, 12); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(px - 4, py - 11 - hop, 3.2, 0, Math.PI * 2); ctx.arc(px + 5, py - 11 - hop, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(px - 3, py - 11 - hop, 1.5, 0, Math.PI * 2); ctx.arc(px + 6, py - 11 - hop, 1.5, 0, Math.PI * 2); ctx.fill();

      if (p.shielded) { ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.arc(px, py - 6 - hop, 23, 0, Math.PI * 2); ctx.stroke(); }
      if (snap.hotPizzaId === p.id) drawIco('pizza', px, py - 38 - hop, 13);
      if (p.diceVal > 0) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(px + 12, py - 36, 24, 24, 5); ctx.fill(); ctx.stroke();
        ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#0f172a';
        ctx.fillText(String(p.diceVal), px + 24, py - 19);
      }
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = p.id === state.myId ? '#0369a1' : '#0f172a';
      ctx.fillText(`${p.name} (${p.stars} зв.)`, px, py + 31);
      ctx.restore();
    });
  }

  function drawScoreboard(snap) {
    const ranked = [...(snap.players || [])].sort((a, b) => (Boolean(a.inContention) !== Boolean(b.inContention)) ? (a.inContention ? -1 : 1) : (b.stars - a.stars));
    const contList = ranked.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (ranked.length > 1 ? ranked[ranked.length - 1].id : null);
    const show = ranked.length > 10 ? [...ranked.slice(0, 5), ...ranked.slice(-5)] : ranked;
    const rowStep = show.length > 8 ? 33 : 40, rowH = show.length > 8 ? 27 : 32;

    ctx.save();
    hatch(878, 152, 226, 408, 'rgba(30,41,59,0.14)', 7, 12);
    ctx.fillStyle = '#fffef4'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(872, 146, 226, 408, 12); ctx.fill(); ctx.stroke();
    tape(904, 150, 28, -0.3); tape(1066, 150, 28, 0.3);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('ТАБЛО УДАЧИ', 985, 174);

    show.forEach((p, idx) => {
      const rankNum = ranked.indexOf(p) + 1;
      const ry = 188 + idx * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254, 202, 202, 0.72)' : (p.id === state.myId ? 'rgba(186, 230, 253, 0.65)' : 'rgba(241, 245, 249, 0.85)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(884, ry, 202, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(900, ry + rowH * 0.5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 9)}`, 912, ry + rowH * 0.64, 108);
      ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.stars} зв.`, 1076, ry + rowH * 0.64);
    });
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#64748b';
    ctx.fillText('Кто на дне в конце — заказывает!', 985, 540);
    ctx.restore();
  }

  App.drawRouletteScene = function drawRouletteScene(snap) {
    if (!snap || snap.mode !== 'roulette') return;
    const now = performance.now() / 1000;
    drawBanner(snap, now);
    drawFortuneWheel(snap, now);
    drawBoard(snap, now);
    drawPlayers(snap, now);
    drawScoreboard(snap);
    (snap.popups || []).forEach(pp => {
      ctx.save(); ctx.globalAlpha = Math.max(0, Math.min(1, pp.ttl));
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = pp.color || '#0f172a'; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
  };
})();
