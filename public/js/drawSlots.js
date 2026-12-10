(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { SLOT_SYMBOLS } = Shared;
  const ALL_IDS = Object.keys(SLOT_SYMBOLS);
  const drawIco = (k, x, y, r, col) => App.drawSketchIcon && App.drawSketchIcon(ctx, k, x, y, r, col);
  const hatch = (x, y, w, h, c, s, rad) => App.sketchIcons && App.sketchIcons.drawHatchRect(ctx, x, y, w, h, c, s, rad);
  const tape = (x, y, w, a) => App.sketchIcons && App.sketchIcons.drawTape(ctx, x, y, w, a);

  function sym(id, spinOffset) {
    if (id === 'spin') return { id: ALL_IDS[spinOffset % ALL_IDS.length], bg: '#f1f5f9' };
    if (id === 'hidden') return { id: 'hidden', bg: '#e2e8f0' };
    return SLOT_SYMBOLS[id] || SLOT_SYMBOLS.coin;
  }

  function drawBanner(snap, now) {
    ctx.save();
    hatch(28, 22, 1076, 92, 'rgba(30,41,59,0.14)', 7, 12);
    ctx.fillStyle = '#fffef7'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(22, 16, 1076, 92, 12); ctx.fill(); ctx.stroke();
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { SPIN1: 'КРУТИМ!', REROLL_PICK: 'РЕ-РОЛЛ ИЛИ СЕЙФ?', SPIN2: 'ДОВЕРТ!', RESOLVE: 'ИТОГ РАУНДА', TIEBREAKER: 'СПОР БАНКРОТОВ', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : '#1e293b';
    ctx.fillText(`СЛОТ-ЗАМЕС  |  РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? '[ВА-БАНК x2!]' : ''}  |  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.3 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    ctx.fillStyle = left <= 1.3 ? '#fee2e2' : '#fef3c7'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-56, -24, 112, 48, 10); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.3 ? '#b91c1c' : '#b45309';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawPersonalCabinet(snap, me, now) {
    ctx.save();
    hatch(183, 138, 520, 290, 'rgba(127,29,29,0.28)', 7, 18);
    ctx.fillStyle = '#b91c1c'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(175, 132, 520, 290, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.roundRect(175, 124, 520, 286, 18); ctx.fill(); ctx.stroke();

    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
    ctx.fillText(me ? `АВТОМАТ: ${me.name.toUpperCase()} (${me.stars} зв.)` : 'ОБЩИЙ СТОЛ', 435, 152);

    const reels = me ? [...me.reels, snap.communityReel] : ['coin', 'coin', snap.communityReel];
    const labels = ['БАРАБАН 1', 'БАРАБАН 2', 'ОБЩИЙ'];
    reels.forEach((symId, idx) => {
      const rx = 204 + idx * 160, ry = 166, rw = 142, rh = 144;
      const spinPersonal = snap.phase === 'SPIN2' && idx < 2 && me && me.choice === 'respin' && (me.respinTarget === 2 || me.respinTarget === idx);
      const spinning = (snap.phase === 'SPIN1') || spinPersonal;
      const st = sym(spinning ? 'spin' : symId, Math.floor(now * 16 + idx * 3));

      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(rx, ry + 6, rw, rh, 11); ctx.fill();
      ctx.fillStyle = idx === 2 ? '#fef9c3' : st.bg; ctx.strokeStyle = idx === 2 ? '#b45309' : '#0f172a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 11); ctx.fill(); ctx.stroke();

      if (st.id === 'hidden') {
        ctx.font = 'bold 46px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#475569';
        ctx.fillText('?', rx + rw * 0.5, ry + rh * 0.44);
      } else {
        drawIco(st.id, rx + rw * 0.5, ry + rh * 0.44, 30);
      }
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(labels[idx], rx + rw * 0.5, ry + rh - 12);
    });

    ctx.fillStyle = '#fffef4'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(198, 326, 474, 70, 9); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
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

    players.forEach((p, idx) => {
      const col = idx % cols, row = Math.floor(idx / cols);
      const px = 26 + col * gapX, py = startY + row * gapY, isLast = p.id === dangerId;
      ctx.save();
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.88)' : (p.id === state.myId ? 'rgba(186,230,253,0.9)' : '#fffef4');
      ctx.strokeStyle = isLast ? '#dc2626' : (p.id === state.myId ? '#0284c7' : '#1e293b'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 9); ctx.fill(); ctx.stroke();

      ctx.font = `bold ${players.length > 8 ? 11 : 13}px "Comic Sans MS", cursive`; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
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
      if (pPop) { ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = pPop.color || '#0f172a'; ctx.fillText(pPop.text, px + pw * 0.5, py - 6, pw); }
      ctx.restore();
    });

    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 39 : 44, rowH = show.length > 8 ? 32 : 36;
    ctx.save();
    hatch(732, 132, 372, 434, 'rgba(30,41,59,0.14)', 7, 12);
    ctx.fillStyle = '#fffef4'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(726, 126, 372, 434, 12); ctx.fill(); ctx.stroke();
    tape(756, 130, 30, -0.3); tape(1068, 130, 30, 0.3);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('БАНК ВЕГАСА (Долг разрешён!)', 912, 156);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 176 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.68)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(742, ry, 340, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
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
