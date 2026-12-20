(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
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
      ctx.fillStyle = col; ctx.fillRect(-hw, -hh, w, h);
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 9); ctx.stroke();
    }
    ctx.restore();
  }

  function drawCenterBoard(snap, nowSec) {
    pencilBox(560, 62, 1076, 92, '#fffdf4', 701, INK, 2.6);
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);
    const isFinal = snap.round >= snap.roundsTotal;
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = isFinal ? '#dc2626' : INK;
    ctx.fillText(`РАЗУМ И УДАЧА  |  РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' [x2!]' : ''}  |  ${snap.roundName || ''}`, 40, 48);
    ctx.font = 'bold 13.5px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.phase === 'REVEAL' ? (snap.revealSummary || '') : (snap.roundRule || ''), 40, 78, 910);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 2 ? 1 + Math.sin(nowSec * 14) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    pencilBox(0, 0, 112, 48, left <= 2 ? '#fee2e2' : '#dbeafe', 702, INK, 2.2);
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 2 ? '#b91c1c' : '#1d4ed8'; ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();

    // Central Sketched Desk Showcase
    pencilBox(430, 265, 640, 250, '#fefce8', 703, INK, 2.6);
    if (snap.roundType === 'deck') {
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText('ОТКРЫТЫЕ КАРТЫ КОЛОДЫ (2–10):', 430, 178);
      (snap.openCards || []).forEach((v, i) => {
        const cx = 220 + i * 105;
        pencilBox(cx, 255, 76, 108, '#fffdf4', 704, INK, 2.4);
        ctx.font = 'bold 34px "Comic Sans MS", cursive'; ctx.fillStyle = v <= 5 ? '#0284c7' : (v >= 7 ? '#dc2626' : '#d97706');
        ctx.fillText(String(v), cx, 267);
      });
      if (snap.phase === 'REVEAL' && snap.secretTarget) {
        pencilBox(430, 352, 240, 42, '#fef08a', 705, '#b45309', 2.4);
        ctx.font = 'bold 17px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
        ctx.fillText(`СКРЫТАЯ КАРТА: ${snap.secretTarget}`, 430, 359);
      }
    } else if (snap.roundType === 'heist') {
      drawIco('chest', 270, 252, 34);
      drawIco('shield', 430, 252, 34);
      drawIco('bomb', 590, 252, 34);
      ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText('СОЮЗ (Делим +10)       |       ГРАБЕЖ (+9 если 1 вор!)       |       СЕЙФ (Рандом +13!)', 430, 330);
    } else {
      drawIco('dice', 430, 232, 36, '#0284c7');
      ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(snap.phase === 'REVEAL' ? snap.revealSummary : 'Выбери число 0..100 или испытай Слепой Рандом!', 430, 315, 600);
    }
  }

  function drawPlayersAndTable(snap) {
    const sorted = [...(snap.players || [])].sort((a, b) => b.stars - a.stars);
    const cont = sorted.filter(p => p.inContention !== false);
    const dangerId = cont.length > 1 ? cont[cont.length - 1].id : null;

    (snap.players || []).forEach((p, idx) => {
      const col = idx % 4, row = Math.floor(idx / 4);
      const cx = 185 + col * 170, cy = 472 + row * 95;
      const isLast = p.id === dangerId;
      pencilBox(cx, cy, 156, 82, isLast ? '#fee2e2' : (p.id === state.myId ? '#bae6fd' : '#fffdf4'), 710 + (idx % 6), isLast ? '#dc2626' : INK, 2.1);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(p.name.slice(0, 9), cx - 68, cy - 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#b45309';
      ctx.fillText(`${p.stars} зв.`, cx + 68, cy - 19);
      ctx.textAlign = 'center'; ctx.font = 'bold 13px "Comic Sans MS", cursive';
      ctx.fillStyle = snap.phase === 'REVEAL' ? (p.lastDelta >= 0 ? '#15803d' : '#dc2626') : (p.locked ? '#0284c7' : '#64748b');
      ctx.fillText(snap.phase === 'REVEAL' ? (p.lastLabel || '—') : (p.locked ? '[ГОТОВ]' : 'Думает...'), cx, cy + 16, 142);
    });

    pencilBox(935, 355, 290, 440, '#fffdf4', 720, INK, 2.4);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('РЕЙТИНГ РАЗУМА И УДАЧИ', 935, 162);
    sorted.slice(0, 9).forEach((p, i) => {
      const ry = 186 + i * 42, isL = p.id === dangerId;
      ctx.fillStyle = isL ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.7)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isL ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(805, ry, 260, 34, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${i + 1}. ${p.name.slice(0, 12)}`, 815, ry + 21);
      ctx.textAlign = 'right'; ctx.fillStyle = isL ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isL ? '[!] ' : ''}${p.stars} зв.`, 1055, ry + 21);
    });
    void Shared;
  }

  App.drawMindLuckScene = function drawMindLuckScene(snap, nowSec, dt = 0.016) {
    if (!snap || snap.mode !== 'mind_luck') return;
    drawCenterBoard(snap, nowSec || 0);
    drawPlayersAndTable(snap);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
