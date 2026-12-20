(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { LIARS_CARDS, LIARS_CFG, clamp } = Shared;
  const INK = '#261e30';

  const flyAnim = { seq: 0, ax: 560, ay: 300, count: 1, t: 0 };

  function hatchPat(col, step = 7) {
    return (App.sketchIcons && App.sketchIcons.getHatchPattern && App.sketchIcons.getHatchPattern(ctx, col, step)) || col;
  }

  function pencilCard(cx, cy, w, h, fill, stroke = INK, lw = 2.2) {
    if (App.pencilKit && App.pencilKit.sketchBox) {
      App.pencilKit.sketchBox(ctx, cx, cy, w, h, fill || '#fffdf4', 820 + Math.round(cx * 0.05), stroke, lw, state.sketchFrame || 0, 8);
      return;
    }
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = fill || '#fffdf4';
    ctx.beginPath(); ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 9); ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.12)', 8); ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  function drawPlayingCard(cx, cy, w, h, cardId, faceDown = false, badge = null, borderCol = INK, subHint = '') {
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
    ctx.font = `bold ${Math.round(w * 0.31)}px "Comic Sans MS", cursive`;
    ctx.textAlign = 'center'; ctx.fillStyle = meta.col;
    ctx.fillText(meta.short, 0, -2);
    ctx.font = 'bold 10px "Comic Sans MS", cursive';
    ctx.fillText(meta.name, 0, h * 0.18);
    if (subHint) {
      ctx.font = 'bold 8.5px "Comic Sans MS", cursive';
      ctx.fillStyle = borderCol === '#0284c7' || borderCol === '#16a34a' ? '#15803d' : (cardId === 'devil' ? '#991b1b' : '#b45309');
      ctx.fillText(subHint, 0, h * 0.34);
    }
    if (badge) {
      ctx.fillStyle = borderCol;
      ctx.beginPath(); ctx.arc(w * 0.34, -h * 0.36, 9, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.fillStyle = '#fffdf4';
      ctx.fillText(badge, w * 0.34, -h * 0.36 + 3.5);
    }
    ctx.restore();
  }

  function getLiarsCardRects(count) {
    const w = 90, h = 114, gap = 14;
    const startX = 560 - (count * w + Math.max(0, count - 1) * gap) * 0.5 + w * 0.5;
    return Array.from({ length: count }, (_, i) => ({ idx: i, x: startX + i * (w + gap), y: 580, w, h }));
  }

  function drawRevolverProp(snap, nowSec) {
    const targets = snap.rouletteTargets || [];
    const pls = snap.players || [];
    const mainT = pls.find(p => p.id === targets[0]) || pls[0] || { x: 560, y: 150 };
    const gx = 590, gy = 295;
    const ang = Math.atan2(mainT.y - gy, mainT.x - gx) + (!snap.rouletteFired ? Math.sin(nowSec * 36) * 0.05 : -0.14);

    if (!snap.rouletteFired) {
      targets.forEach(tid => {
        const tp = pls.find(p => p.id === tid);
        if (!tp) return;
        ctx.save(); ctx.strokeStyle = 'rgba(220,38,38,0.65)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -nowSec * 45;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(tp.x, tp.y); ctx.stroke(); ctx.setLineDash([]);
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(tp.x, tp.y, 56 + Math.sin(nowSec * 14) * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
    } else {
      (snap.rouletteLog || []).forEach(r => {
        const tp = pls.find(p => p.id === r.id);
        if (!tp) return;
        ctx.save();
        ctx.strokeStyle = r.live ? '#f97316' : '#94a3b8'; ctx.lineWidth = r.live ? 4 : 2; ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(tp.x, tp.y); ctx.stroke(); ctx.setLineDash([]);
        if (r.live) {
          ctx.fillStyle = '#dc2626';
          for (let k = 0; k < 6; k++) {
            const a = k * 1.05 + nowSec * 4;
            ctx.beginPath(); ctx.arc(tp.x + Math.cos(a) * 32, tp.y + Math.sin(a) * 22, 4.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.font = 'bold 17px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4';
        const txt = r.live ? `БАХ! -${r.dmg} HP!` : `ЩЁЛК! -${r.dmg} HP`;
        ctx.strokeText(txt, tp.x, tp.y - 54);
        ctx.fillStyle = r.live ? '#dc2626' : '#475569';
        ctx.fillText(txt, tp.x, tp.y - 54);
        ctx.restore();
      });
    }

    ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang);
    ctx.fillStyle = '#92400e'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(-34, -4, 24, 26, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-16, -12, 26, 22); ctx.strokeRect(-16, -12, 26, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, -10, 44, 12); ctx.strokeRect(10, -10, 44, 12);
    if (snap.rouletteFired) {
      const anyLive = (snap.rouletteLog || []).some(r => r.live);
      ctx.fillStyle = anyLive ? '#facc15' : '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(54, -4); ctx.lineTo(94, -22); ctx.lineTo(84, -4); ctx.lineTo(96, 14); ctx.closePath(); ctx.fill();
      if (anyLive) { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(64, -4, 10, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawTableAndCenter(snap, nowSec, dt) {
    ctx.fillStyle = '#fffdf4'; ctx.fillRect(0, 0, 1120, 660);
    ctx.strokeStyle = 'rgba(130,165,195,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); for (let y = 34; y < 660; y += 34) { ctx.moveTo(0, y); ctx.lineTo(1120, y); } ctx.stroke();

    ctx.save(); ctx.translate(560, 295);
    ctx.fillStyle = '#d6c3a1'; ctx.beginPath(); ctx.ellipse(0, 0, 285, 138, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.16)', 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 255, 116, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    pencilCard(560, 32, 1052, 48, '#fffdf4', INK, 2.3);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`LIAR'S BAR  |  Раунд ${snap.round}  |  ${snap.banner || ''}`, 52, 38, 880);
    ctx.textAlign = 'right'; ctx.fillStyle = snap.phaseLeft <= 4 ? '#dc2626' : '#15803d';
    ctx.fillText(`${Math.ceil(snap.phaseLeft || 0)}с`, 1064, 38);

    // Clarity prompt right above hand
    const tc = LIARS_CARDS[snap.tableCard] || LIARS_CARDS.ace;
    drawPlayingCard(382, 295, 76, 104, snap.tableCard, false, null, tc.col, 'СТОЛ');
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('КЛАДЁМ КАК:', 382, 234);

    if (snap.phase === 'REVEAL' && snap.revealInfo) {
      const cards = snap.revealInfo.cards || [], startX = 590 - (cards.length * 80) * 0.5 + 40;
      cards.forEach((cid, k) => {
        const good = cid === snap.tableCard || cid === 'joker';
        drawPlayingCard(startX + k * 80, 295, 72, 98, cid, false, cid === 'devil' ? '!' : (good ? 'OK' : 'Х'), cid === 'devil' ? '#991b1b' : (good ? '#16a34a' : '#dc2626'));
      });
    } else if (snap.phase === 'ROULETTE') {
      drawRevolverProp(snap, nowSec);
    } else {
      const pile = Math.min(5, snap.pileCount || 0);
      for (let i = 0; i < pile; i++) drawPlayingCard(575 + i * 5, 295 - i * 3, 66, 90, 'ace', true);
      if (snap.playFly && snap.playFly.seq !== flyAnim.seq) {
        const act = (snap.players || []).find(p => p.id === snap.playFly.actorId);
        flyAnim.seq = snap.playFly.seq; flyAnim.ax = act ? act.x : 560; flyAnim.ay = act ? act.y : 420; flyAnim.t = 0.36;
      }
      if (flyAnim.t > 0) {
        flyAnim.t = Math.max(0, flyAnim.t - dt);
        const pr = 1 - flyAnim.t / 0.36;
        drawPlayingCard(flyAnim.ax + (580 - flyAnim.ax) * pr, flyAnim.ay + (295 - flyAnim.ay) * pr - Math.sin(pr * Math.PI) * 35, 62, 86, 'ace', true);
      }
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(snap.lastPlay ? `${snap.lastPlay.actorName}: положил ${snap.lastPlay.count}` : 'Клади 1–3 карты рубашкой!', 585, 360);
    }
  }

  function drawPlayers(snap, nowSec) {
    (snap.players || []).forEach(p => {
      const hitMe = snap.phase === 'ROULETTE' && snap.rouletteFired && (snap.rouletteLog || []).some(r => r.id === p.id);
      const sx = hitMe ? Math.sin(nowSec * 65) * 6 : 0, sy = hitMe ? Math.cos(nowSec * 55) * 4 : 0;
      const isAct = p.id === snap.activeId && snap.phase === 'TURN', isMe = p.id === state.myId;
      const isLast = snap.lastPlay && snap.lastPlay.actorId === p.id && snap.phase === 'TURN';
      const border = p.ko ? '#94a3b8' : (isAct ? '#f59e0b' : (isLast ? '#dc2626' : (isMe ? '#0284c7' : INK)));
      pencilCard(p.x + sx, p.y + sy, 200, 88, p.ko ? '#e2e8f0' : (isAct ? '#fef9c3' : '#fffdf4'), border, isAct || isLast ? 3.2 : 2.1);

      ctx.save();
      ctx.fillStyle = p.color || '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(p.x + sx - 74, p.y + sy - 17, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = p.ko ? '#64748b' : INK;
      ctx.fillText(`${p.name.slice(0, 11)}${isMe ? '*' : ''}`, p.x + sx - 53, p.y + sy - 14);
      for (let h = 0; h < (p.maxHp || LIARS_CFG.MAX_HP); h++) {
        ctx.fillStyle = h < p.hp ? '#dc2626' : '#cbd5e1';
        ctx.beginPath(); ctx.arc(p.x + sx - 78 + h * 14, p.y + sy + 12, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569'; ctx.textAlign = 'right';
      ctx.fillText(`Бар:${p.chamberSlot}/6 · Карт:${p.cardsCount}`, p.x + sx + 88, p.y + sy + 16);
      ctx.textAlign = 'center';
      if (p.ko) { ctx.fillStyle = '#dc2626'; ctx.fillText('ВЫБЫЛ (ЗАКАЗ!)', p.x + sx, p.y + sy + 35); }
      else if (p.lastSpeech) { ctx.fillStyle = isLast ? '#dc2626' : '#b45309'; ctx.fillText(p.lastSpeech.slice(0, 26), p.x + sx, p.y + sy + 35); }
      ctx.restore();
    });
  }

  App.getLiarsCardRects = getLiarsCardRects;
  App.drawLiarsScene = function drawLiarsScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'liars_bar') return;
    drawTableAndCenter(snap, nowSec, dt);
    drawPlayers(snap, nowSec);
    const hand = snap.myHand || [], sel = new Set((state.modeState && state.modeState.liarsSel) || []);
    getLiarsCardRects(hand.length).forEach(rc => {
      const picked = sel.has(rc.idx), cid = hand[rc.idx], match = cid === snap.tableCard || cid === 'joker';
      const sub = cid === 'devil' ? 'ТОЛЬКО 1!' : (match ? 'ВЕРНАЯ' : 'БЛЕФ');
      drawPlayingCard(rc.x, rc.y - (picked ? 18 : 0), rc.w, rc.h, cid, false, picked ? 'V' : null, picked ? '#16a34a' : (cid === 'devil' ? '#991b1b' : (match ? '#0284c7' : INK)), sub);
    });
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
