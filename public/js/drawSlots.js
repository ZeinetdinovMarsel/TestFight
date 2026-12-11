(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { SLOT_SYMBOLS } = Shared;
  const ALL_IDS = Object.keys(SLOT_SYMBOLS);
  const INK = '#261e30';
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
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
      ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 10); ctx.stroke();
    }
    ctx.restore();
  }

  function sym(id, spinOffset) {
    if (id === 'spin') return { id: ALL_IDS[spinOffset % ALL_IDS.length], bg: '#f1f5f9' };
    if (id === 'hidden') return { id: 'hidden', bg: '#e2e8f0' };
    return SLOT_SYMBOLS[id] || SLOT_SYMBOLS.coin;
  }

  function drawBanner(snap, now) {
    ctx.save();
    pencilBox(560, 62, 1076, 92, '#fffdf4', 920, INK, 2.6);
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { SPIN1: 'КРУТИМ!', REROLL_PICK: 'РЕ-РОЛЛ ИЛИ СЕЙФ?', SPIN2: 'ДОВЕРТ!', RESOLVE: 'ИТОГ РАУНДА', TIEBREAKER: 'СПОР БАНКРОТОВ', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : INK;
    ctx.fillText(`СЛОТ-ЗАМЕС  |  РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' [ВА-БАНК x2!]' : ''}  |  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.3 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    pencilBox(0, 0, 112, 48, left <= 1.3 ? '#fee2e2' : '#fef3c7', 921, INK, 2.2);
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.3 ? '#b91c1c' : '#b45309';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawPersonalCabinet(snap, me, now) {
    ctx.save();
    const pull = (snap.phase === 'SPIN1' || snap.phase === 'SPIN2') ? Math.abs(Math.sin(now * 8)) : 0;
    // Lever arm on right of cabinet
    ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(695, 250); ctx.lineTo(716, 250); ctx.lineTo(716, 170 + pull * 115); ctx.stroke();
    ctx.fillStyle = '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(716, 170 + pull * 115, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 2.5D Hatched Slot Chassis
    pencilBox(435, 278, 520, 290, '#b91c1c', 922, INK, 2.8);
    pencilBox(435, 267, 520, 286, '#ef4444', 923, INK, 2.8);

    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
    ctx.fillText(me ? `АВТОМАТ: ${me.name.toUpperCase()} (${me.stars} зв.)` : 'ОБЩИЙ СТОЛ', 435, 152);

    const reels = me ? [...me.reels, snap.communityReel] : ['coin', 'coin', snap.communityReel];
    const labels = ['БАРАБАН 1', 'БАРАБАН 2', 'ОБЩИЙ'];
    reels.forEach((symId, idx) => {
      const rx = 204 + idx * 160, ry = 166, rw = 142, rh = 144;
      const spinPersonal = snap.phase === 'SPIN2' && idx < 2 && me && me.choice === 'respin' && (me.respinTarget === 2 || me.respinTarget === idx);
      const spinning = (snap.phase === 'SPIN1') || spinPersonal;
      const st = sym(spinning ? 'spin' : symId, Math.floor(now * 16 + idx * 3));

      pencilBox(rx + rw * 0.5, ry + rh * 0.5 + 6, rw, rh, '#334155', 924, INK, 2.2);
      pencilBox(rx + rw * 0.5, ry + rh * 0.5, rw, rh, idx === 2 ? '#fef9c3' : st.bg, 924, idx === 2 ? '#b45309' : INK, 2.6);

      ctx.save();
      if (ctx.clip) { ctx.beginPath(); ctx.rect(rx + 6, ry + 6, rw - 12, rh - 36); ctx.clip(); }
      if (spinning) {
        const frac = (now * 10 + idx * 0.35) % 1;
        const prevS = sym('spin', Math.floor(now * 10 + idx * 3) + 1);
        const yCur = ry + rh * 0.44 + frac * 76;
        drawIco(st.id, rx + rw * 0.5, yCur, 28);
        drawIco(prevS.id, rx + rw * 0.5, yCur - 76, 28);
      } else if (st.id === 'hidden') {
        ctx.font = 'bold 46px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#475569';
        ctx.fillText('?', rx + rw * 0.5, ry + rh * 0.44);
      } else {
        drawIco(st.id, rx + rw * 0.5, ry + rh * 0.44, 30);
      }
      ctx.restore();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(labels[idx], rx + rw * 0.5, ry + rh - 12);
    });

    pencilBox(435, 361, 474, 70, '#fffdf4', 925, INK, 1.8);
    ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.fillText('Алмаз +3 (x3:+14) | Монета +1 | Щит блок | Граната врагам | Вампир у #1', 435, 352, 456);
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('Бомба: себе (3x=Камикадзе) | 777=+15 | >50% Сейф = ОГРАБЛЕНИЕ!', 435, 376, 456);
    ctx.restore();
  }

  function drawPlayersGrid(snap, now) {
    const sorted = [...(snap.players || [])].sort((a, b) => (Boolean(a.inContention) !== Boolean(b.inContention)) ? (a.inContention ? -1 : 1) : (b.stars - a.stars));
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);
    const players = snap.players || [];
    const cols = players.length > 8 ? 5 : 4;
    const pw = players.length > 8 ? 132 : 160, ph = players.length > 8 ? 64 : 88;
    const gapX = players.length > 8 ? 138 : 172, gapY = players.length > 8 ? 68 : 98;
    const startY = players.length > 8 ? 436 : 442;
    const cardPat = players.length > 8 ? 927 : 926;

    players.forEach((p, idx) => {
      const col = idx % cols, row = Math.floor(idx / cols);
      const px = 26 + col * gapX, py = startY + row * gapY, isLast = p.id === dangerId;
      ctx.save();
      const cardCol = isLast ? '#fecaca' : (p.id === state.myId ? '#bae6fd' : '#fffdf4');
      pencilBox(px + pw * 0.5, py + ph * 0.5, pw, ph, cardCol, cardPat, isLast ? '#dc2626' : (p.id === state.myId ? '#0284c7' : INK), 2.1);

      ctx.font = `bold ${players.length > 8 ? 11 : 13}px "Comic Sans MS", cursive`; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.name.slice(0, 8)}`, px + 8, py + 18, pw - 48);
      ctx.textAlign = 'right'; ctx.fillStyle = p.stars < 0 ? '#dc2626' : '#b45309';
      ctx.fillText(`${p.stars} зв.`, px + pw - 8, py + 18);

      const hide = snap.hideOthers && p.id !== state.myId;
      if (hide) {
        ctx.font = `bold ${players.length > 8 ? 17 : 22}px "Comic Sans MS", cursive`; ctx.textAlign = 'center'; ctx.fillStyle = '#64748b';
        ctx.fillText('?  ?', px + pw * 0.5, py + (players.length > 8 ? 41 : 54));
      } else {
        const s0 = sym(p.reels[0], Math.floor(now * 12)), s1 = sym(p.reels[1], Math.floor(now * 12));
        const iy = py + (players.length > 8 ? 37 : 48), ir = players.length > 8 ? 9 : 12;
        drawIco(s0.id, px + pw * 0.5 - 16, iy, ir);
        drawIco(s1.id, px + pw * 0.5 + 16, iy, ir);
      }

      const selfPick = p.choice === 'respin'
        ? (p.respinTarget === 2 ? 'ОБА' : (p.respinTarget === 0 || p.respinTarget === 1 ? `#${p.respinTarget + 1}` : 'РИСК'))
        : (p.choice === 'lock' ? 'СЕЙФ' : (p.choice === 'ready' ? 'ГОТОВ' : '...'));
      ctx.font = `bold ${players.length > 8 ? 10 : 11}px "Comic Sans MS", cursive`; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
      ctx.fillText(`${p.shielded ? '[Щит] ' : ''}${selfPick}${p.lastDelta ? ` (${p.lastDelta > 0 ? '+' : ''}${p.lastDelta})` : ''}`, px + pw * 0.5, py + ph - 9, pw - 10);

      const pPop = (snap.popups || []).find(pp => pp.id === p.id);
      if (pPop) { ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = pPop.color || INK; ctx.fillText(pPop.text, px + pw * 0.5, py - 6, pw); }
      ctx.restore();
    });

    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 39 : 44, rowH = show.length > 8 ? 32 : 36;
    ctx.save();
    pencilBox(912, 343, 372, 434, '#fffdf4', 928, INK, 2.4);
    tape(756, 130, 30, -0.3); tape(1068, 130, 30, 0.3);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('БАНК ВЕГАСА (Долг разрешён!)', 912, 156);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 176 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.68)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(742, ry, 340, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 12)}${p.stars < 0 ? ' (БАНКРОТ)' : ''}`, 754, ry + rowH * 0.62, 230);
      ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.stars} зв.`, 1070, ry + rowH * 0.62);
    });
    ctx.restore();
  }

  App.slotsHitTestReel = function slotsHitTestReel(cx, cy) {
    for (let i = 0; i < 2; i++) {
      const rx = 204 + i * 160, ry = 166, rw = 142, rh = 144;
      if (cx >= rx && cx <= rx + rw && cy >= ry && cy <= ry + rh) return i;
    }
    return -1;
  };

  App.drawSlotsScene = function drawSlotsScene(snap) {
    if (!snap || snap.mode !== 'slots') return;
    const now = performance.now() / 1000;
    const me = (snap.players || []).find(p => p.id === state.myId) || (snap.players || [])[0];
    drawBanner(snap, now);
    drawPersonalCabinet(snap, me, now);
    drawPlayersGrid(snap, now);
  };
})();
