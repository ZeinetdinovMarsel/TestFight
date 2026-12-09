(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { BOARD_TILE_META, getBoardCellCoords } = Shared;

  function drawTopBanner(snap, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 240, 0.93)';
    ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(22, 16, 1076, 94, 14); ctx.fill(); ctx.stroke();

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { PICK: '👆 ВЫБОР КУБИКА', HOP: '🦘 ПРЫГАЕМ!', RESOLVE: '⚡ СЮРПРИЗ КЛЕТКИ', TIEBREAKER: '⚖️ СПИЧКА ПОЗОРА', FINISHED: '🏁 ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : '#1e293b';
    ctx.fillText(`🗺️ ТРОПА СЮРПРИЗОВ · РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' 🔥 x2!' : ''}  •  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.4 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 63); ctx.scale(pulse, pulse);
    ctx.fillStyle = left <= 1.4 ? '#fee2e2' : '#dcfce7'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-56, -24, 112, 48, 12); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 21px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.4 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawPathConnectors() {
    ctx.save();
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)'; ctx.lineWidth = 5; ctx.setLineDash([8, 6]);
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const c = getBoardCellCoords(i);
      if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    // Directional arrows between cells
    for (let i = 0; i < 27; i++) {
      const a = getBoardCellCoords(i), b = getBoardCellCoords(i + 1);
      const mx = (a.x + b.x) * 0.5, my = (a.y + b.y) * 0.5;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
      ctx.fillStyle = '#475569';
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
      ctx.fillStyle = look.side; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(c.x - w * 0.5, c.y - h * 0.5 + 10, w, h, 10); ctx.fill(); ctx.stroke();

      ctx.fillStyle = look.bg;
      ctx.beginPath(); ctx.roundRect(c.x - w * 0.5, c.y - h * 0.5, w, h, 10); ctx.fill(); ctx.stroke();

      if (inRange) {
        ctx.strokeStyle = preview === 'safe' ? '#0284c7' : `rgba(249, 115, 22, ${0.55 + Math.sin(now * 9) * 0.35})`;
        ctx.lineWidth = 3.5;
        ctx.strokeRect(c.x - w * 0.5 + 3, c.y - h * 0.5 + 3, w - 6, h - 6);
      }

      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(30,41,59,0.65)';
      ctx.fillText(String(tile.idx), c.x - w * 0.5 + 6, c.y - h * 0.5 + 14);
      if (look.icon) {
        ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(look.icon, c.x, c.y - 2);
        ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#1e293b';
        ctx.fillText(look.label, c.x, c.y + 22);
      }
      if ((snap.bananas || []).includes(tile.idx)) {
        ctx.font = '20px sans-serif'; ctx.textAlign = 'right';
        ctx.fillText('🍌', c.x + w * 0.5 - 4, c.y - h * 0.5 + 18);
      }
      ctx.restore();
    });
  }

  function drawPlayersAndSidebar(snap, now) {
    const sorted = [...(snap.players || [])].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.pos - a.pos;
    });
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);

    [...(snap.players || [])].sort((a, b) => a.y - b.y).forEach(p => {
      const hop = snap.phase === 'HOP' ? Math.abs(Math.sin(now * 14 + p.x)) * 12 : Math.abs(Math.sin(now * 5 + p.x * 0.04)) * 2;
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.28)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.color; ctx.strokeStyle = p.id === state.myId ? '#0284c7' : '#1e293b';
      ctx.lineWidth = p.id === state.myId ? 3 : 2.2;
      ctx.beginPath(); ctx.roundRect(p.x - 11, p.y - 22 - hop, 22, 32, 10); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x - 3, p.y - 10 - hop, 2.8, 0, Math.PI * 2); ctx.arc(p.x + 4, p.y - 10 - hop, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(p.x - 2.5, p.y - 10 - hop, 1.3, 0, Math.PI * 2); ctx.arc(p.x + 4.5, p.y - 10 - hop, 1.3, 0, Math.PI * 2); ctx.fill();

      if (p.shielded) { ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(p.x, p.y - 6 - hop, 20, 0, Math.PI * 2); ctx.stroke(); }
      const tag = p.id === state.myId ? (p.id === dangerId ? '▼ ТЫ 🍕' : '▼ ТЫ') : (p.id === dangerId ? '🍕' : '');
      if (tag) {
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillStyle = p.id === dangerId ? '#dc2626' : '#0284c7';
        ctx.fillText(tag, p.x, p.y - 28 - hop);
      }

      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${p.name.slice(0, 7)} (${p.pos})`, p.x, p.y + 26);
      ctx.restore();
    });

    // Right compact ranking ledger supporting up to 12-15 players cleanly
    const show = sorted.length > 10 ? [...sorted.slice(0, 5), ...sorted.slice(-5)] : sorted;
    const rowStep = show.length > 8 ? 35 : 42;
    const rowH = show.length > 8 ? 29 : 35;

    ctx.save();
    ctx.fillStyle = 'rgba(255,253,244,0.95)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(910, 124, 190, 442, 14); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('🏁 ПОЗИЦИИ', 1005, 150);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 166 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.7)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(920, ry, 170, rowH, 8); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 8)} ${p.item ? p.item.icon : ''}`, 928, ry + rowH * 0.45, 118);
      ctx.font = '10px sans-serif'; ctx.fillStyle = isLast ? '#b91c1c' : '#475569';
      ctx.fillText(p.lastRollLabel || (p.item ? p.item.name : ''), 928, ry + rowH * 0.86, 122);
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#15803d';
      ctx.fillText(`${isLast ? '🍕 ' : ''}${p.pos}`, 1082, ry + rowH * 0.62);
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
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pp.ttl));
      ctx.font = 'bold 14px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = pp.color || '#0f172a'; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    });
  };
})();
