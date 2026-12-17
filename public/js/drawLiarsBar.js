(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { LIARS_CARDS, LIARS_CFG, clamp } = Shared;
  const INK = '#261e30';

  function hatchPat(col, step = 7) {
    return (App.sketchIcons && App.sketchIcons.getHatchPattern && App.sketchIcons.getHatchPattern(ctx, col, step)) || col;
  }

  function pencilCard(cx, cy, w, h, fill, stroke = INK, lw = 2.2) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = fill || '#fffdf4';
    ctx.beginPath(); ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 9); ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.06)', 9); ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  function drawPlayingCard(cx, cy, w, h, cardId, faceDown = false, badge = null, borderCol = INK) {
    const meta = LIARS_CARDS[cardId] || { name: '?', short: '?', col: INK };
    pencilCard(cx, cy, w, h, faceDown ? '#cbd5e1' : '#fffdf4', borderCol, badge ? 3.2 : 2.2);
    ctx.save(); ctx.translate(cx, cy);
    if (faceDown) {
      ctx.fillStyle = hatchPat('rgba(38,30,48,0.28)', 6);
      ctx.beginPath(); ctx.roundRect(-w * 0.36, -h * 0.36, w * 0.72, h * 0.72, 6); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore(); return;
    }
    ctx.strokeStyle = meta.col; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-w * 0.4, -h * 0.4, w * 0.8, h * 0.8, 6); ctx.stroke();
    ctx.font = `bold ${Math.round(w * 0.32)}px "Comic Sans MS", cursive`;
    ctx.textAlign = 'center'; ctx.fillStyle = meta.col;
    ctx.fillText(meta.short, 0, 5);
    ctx.font = 'bold 10px "Comic Sans MS", cursive';
    ctx.fillText(meta.name, 0, h * 0.34);
    if (badge) {
      ctx.fillStyle = borderCol;
      ctx.beginPath(); ctx.arc(w * 0.34, -h * 0.36, 9, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.fillStyle = '#fffdf4';
      ctx.fillText(badge, w * 0.34, -h * 0.36 + 3.5);
    }
    ctx.restore();
  }

  function getLiarsCardRects(count) {
    const w = 88, h = 114, gap = 14;
    const totalW = count * w + Math.max(0, count - 1) * gap;
    const startX = 560 - totalW * 0.5 + w * 0.5;
    const rects = [];
    for (let i = 0; i < count; i++) {
      rects.push({ idx: i, x: startX + i * (w + gap), y: 582, w, h });
    }
    return rects;
  }

  function drawBarTableAndBg(snap, nowSec) {
    ctx.fillStyle = '#fffdf4'; ctx.fillRect(0, 0, 1120, 660);
    ctx.strokeStyle = 'rgba(130,165,195,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 34; y < 660; y += 34) { ctx.moveTo(0, y); ctx.lineTo(1120, y); }
    ctx.stroke();

    // Elliptical saloon table
    ctx.save(); ctx.translate(560, 295);
    ctx.fillStyle = '#d6c3a1'; ctx.beginPath(); ctx.ellipse(0, 0, 275, 138, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.16)', 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 245, 116, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    // Top Ribbon
    pencilCard(560, 32, 1040, 48, '#fffdf4', INK, 2.3);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`LIAR'S BAR  |  Раунд ${snap.round}  |  ${snap.banner || ''}`, 60, 38, 860);
    ctx.textAlign = 'right'; ctx.fillStyle = snap.phaseLeft <= 4 ? '#dc2626' : '#15803d';
    ctx.fillText(`${Math.ceil(snap.phaseLeft || 0)}с`, 1055, 38);

    // Table Card Easel on table top-left
    const tc = LIARS_CARDS[snap.tableCard] || LIARS_CARDS.ace;
    drawPlayingCard(388, 295, 76, 104, snap.tableCard, false, null, tc.col);
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('КАРТА СТОЛА', 388, 234);

    // Center Reveal / Roulette / Pile
    if (snap.phase === 'REVEAL' && snap.revealInfo) {
      const cards = snap.revealInfo.cards || [];
      const cw = 72, startX = 585 - (cards.length * 80) * 0.5 + 40;
      cards.forEach((cid, k) => {
        const good = cid === snap.tableCard || cid === 'joker';
        drawPlayingCard(startX + k * 80, 295, cw, 98, cid, false, cid === 'devil' ? '!' : (good ? 'OK' : 'Х'), cid === 'devil' ? '#991b1b' : (good ? '#16a34a' : '#dc2626'));
      });
    } else if (snap.phase === 'ROULETTE') {
      ctx.save(); ctx.translate(585, 295); ctx.rotate(nowSec * 9);
      ctx.fillStyle = '#94a3b8'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI * 2) / 6;
        ctx.fillStyle = k === 0 ? '#dc2626' : '#1e293b';
        ctx.beginPath(); ctx.arc(Math.cos(a) * 28, Math.sin(a) * 28, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    } else {
      const pile = Math.min(5, snap.pileCount || 0);
      for (let i = 0; i < pile; i++) drawPlayingCard(575 + i * 5, 295 - i * 3, 66, 90, 'ace', true);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(snap.pileCount > 0 ? `Стопка: ${snap.pileCount}` : 'Стол пуст', 585, 360);
    }
  }

  function drawPlayers(snap) {
    (snap.players || []).forEach(p => {
      const isAct = p.id === snap.activeId && snap.phase === 'TURN';
      const isMe = p.id === state.myId;
      const border = p.ko ? '#94a3b8' : (isAct ? '#f59e0b' : (isMe ? '#0284c7' : INK));
      pencilCard(p.x, p.y, 198, 88, p.ko ? '#e2e8f0' : (isAct ? '#fef9c3' : '#fffdf4'), border, isAct ? 3.2 : 2.1);

      ctx.save();
      ctx.fillStyle = p.color || '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(p.x - 74, p.y - 17, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = p.ko ? '#64748b' : INK;
      ctx.fillText(`${p.name.slice(0, 11)}${isMe ? '*' : ''}`, p.x - 53, p.y - 14);

      // 3 HP pips + 6-chamber risk indicator + hidden card count
      for (let h = 0; h < (p.maxHp || LIARS_CFG.MAX_HP); h++) {
        ctx.fillStyle = h < p.hp ? '#dc2626' : '#cbd5e1';
        ctx.beginPath(); ctx.arc(p.x - 76 + h * 17, p.y + 12, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText(`Бар: ${p.chamberSlot}/6 · Карт: ${p.cardsCount}`, p.x - 22, p.y + 16);
      if (p.ko) {
        ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
        ctx.fillText('ВЫБЫЛ (ЗАКАЗ!)', p.x, p.y + 34);
      } else if (p.lastSpeech) {
        ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
        ctx.fillText(p.lastSpeech.slice(0, 26), p.x, p.y + 35);
      }
      ctx.restore();
    });
  }

  App.getLiarsCardRects = getLiarsCardRects;
  App.drawLiarsScene = function drawLiarsScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'liars_bar') return;
    drawBarTableAndBg(snap, nowSec);
    drawPlayers(snap);

    const hand = snap.myHand || [];
    const sel = new Set((state.modeState && state.modeState.liarsSel) || []);
    const rects = getLiarsCardRects(hand.length);
    rects.forEach(rc => {
      const picked = sel.has(rc.idx);
      const cid = hand[rc.idx];
      const match = cid === snap.tableCard || cid === 'joker';
      drawPlayingCard(rc.x, rc.y - (picked ? 18 : 0), rc.w, rc.h, cid, false, picked ? 'V' : null, picked ? '#16a34a' : (match ? '#0284c7' : INK));
    });
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
