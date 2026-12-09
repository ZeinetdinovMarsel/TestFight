(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { SLOT_SYMBOLS } = Shared;
  const ALL_ICONS = Object.values(SLOT_SYMBOLS).map(s => s.icon);

  function sym(id, spinOffset) {
    if (id === 'spin') return { icon: ALL_ICONS[spinOffset % ALL_ICONS.length], bg: '#f1f5f9', name: '...' };
    if (id === 'hidden') return { icon: '❓', bg: '#e2e8f0', name: '?' };
    return SLOT_SYMBOLS[id] || SLOT_SYMBOLS.coin;
  }

  function drawBanner(snap, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 240, 0.94)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(22, 16, 1076, 92, 14); ctx.fill(); ctx.stroke();

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { SPIN1: '🎰 КРУТИМ!', REROLL_PICK: '🤑 РЕ-РОЛЛ ИЛИ СЕЙФ?', SPIN2: '🎲 ДОВЕРТ!', RESOLVE: '💥 ИТОГ РАУНДА', TIEBREAKER: '⚖️ СПОР БАНКРОТОВ', FINISHED: '🏁 ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : '#1e293b';
    ctx.fillText(`🎰 СЛОТ-ЗАМЕС · РАУНД ${snap.round}/${snap.roundsTotal}${isFinal ? ' 🔥 ВА-БАНК x2!' : ''}  •  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.3 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    ctx.fillStyle = left <= 1.3 ? '#fee2e2' : '#fef3c7'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-56, -24, 112, 48, 12); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 21px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.3 ? '#b91c1c' : '#b45309';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawPersonalCabinet(snap, me, now) {
    ctx.save();
    // 2.5D Comic Cabinet Body
    ctx.fillStyle = '#991b1b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(175, 134, 520, 290, 20); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.roundRect(175, 124, 520, 286, 20); ctx.fill(); ctx.stroke();

    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
    ctx.fillText(me ? `АВТОМАТ ИГРОКА: ${me.name.toUpperCase()} (${me.stars}★)` : 'ОБЩИЙ СТОЛ', 435, 152);

    const reels = me ? [...me.reels, snap.communityReel] : ['coin', 'coin', snap.communityReel];
    const labels = ['БАРАБАН 1', 'БАРАБАН 2', '🌟 ОБЩИЙ'];
    reels.forEach((symId, idx) => {
      const rx = 204 + idx * 160, ry = 166, rw = 142, rh = 144;
      const spinPersonal = snap.phase === 'SPIN2' && idx < 2 && me && me.choice === 'respin' && (me.respinTarget === 2 || me.respinTarget === idx);
      const spinning = (snap.phase === 'SPIN1') || spinPersonal;
      const visualId = spinning ? 'spin' : symId;
      const st = sym(visualId, Math.floor(now * 16 + idx * 3));

      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(rx, ry + 6, rw, rh, 12); ctx.fill();
      ctx.fillStyle = idx === 2 ? '#fef08a' : st.bg; ctx.strokeStyle = idx === 2 ? '#b45309' : '#0f172a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(rx, ry, rw, rh, 12); ctx.fill(); ctx.stroke();

      ctx.font = '56px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(st.icon, rx + rw * 0.5, ry + rh * 0.44);
      ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = '#1e293b';
      ctx.fillText(labels[idx], rx + rw * 0.5, ry + rh - 18);
    });

    // Cheat-sheet paytable neatly constrained to 454px inside cabinet frame
    ctx.fillStyle = 'rgba(255, 253, 244, 0.92)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(198, 326, 474, 70, 10); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 11.5px sans-serif'; ctx.fillStyle = '#1e293b'; ctx.textAlign = 'center';
    ctx.fillText('💎+3 (x3:+14) · 🪙+1 · 🛡️Щит · 💥Врагам · 🧛Кража #1', 435, 352, 454);
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('💣Себе! (3x=Камикадзе) · 7️⃣77=+15 · >50% Сейф=ГРАБЁЖ!', 435, 376, 454);
    ctx.restore();
  }

  function drawPlayersGrid(snap, now) {
    const sorted = [...(snap.players || [])].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.stars - a.stars;
    });
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);

    // Compact bottom strip up to 15 players without overflowing y=660
    const players = snap.players || [];
    const cols = players.length > 8 ? 5 : 4;
    const pw = players.length > 8 ? 132 : 160, ph = players.length > 8 ? 64 : 88;
    const gapX = players.length > 8 ? 138 : 172, gapY = players.length > 8 ? 68 : 98;
    const startY = players.length > 8 ? 436 : 442;

    players.forEach((p, idx) => {
      const col = idx % cols, row = Math.floor(idx / cols);
      const px = 26 + col * gapX, py = startY + row * gapY;
      const isLast = p.id === dangerId;
      ctx.save();
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.88)' : (p.id === state.myId ? 'rgba(186,230,253,0.9)' : 'rgba(255,253,244,0.92)');
      ctx.strokeStyle = isLast ? '#dc2626' : (p.id === state.myId ? '#0284c7' : '#3f3848'); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 10); ctx.fill(); ctx.stroke();

      ctx.font = `bold ${players.length > 8 ? 11 : 13}px sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${isLast ? '🍕 ' : ''}${p.name.slice(0, 8)}`, px + 8, py + 18, pw - 48);
      ctx.textAlign = 'right'; ctx.fillStyle = p.stars < 0 ? '#dc2626' : '#b45309';
      ctx.fillText(`${p.stars}★`, px + pw - 8, py + 18);

      const hide = snap.hideOthers && p.id !== state.myId;
      const rTxt = hide ? '❓ ❓' : `${sym(p.reels[0], Math.floor(now * 12)).icon} ${sym(p.reels[1], Math.floor(now * 12)).icon}`;
      ctx.font = `${players.length > 8 ? 17 : 22}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(rTxt, px + pw * 0.5, py + (players.length > 8 ? 39 : 52));

      const selfPick = p.choice === 'respin'
        ? (p.respinTarget === 2 ? '🔥 ОБА' : (p.respinTarget === 0 || p.respinTarget === 1 ? `🔄 #${p.respinTarget + 1}` : '🔥 РИСК'))
        : (p.choice === 'lock' ? '🔒 СЕЙФ' : (p.choice === 'ready' ? '✓ ГОТОВ' : '⏳'));
      ctx.font = `bold ${players.length > 8 ? 10 : 11}px sans-serif`; ctx.fillStyle = '#475569';
      ctx.fillText(`${p.shielded ? '🛡️ ' : ''}${selfPick}${p.lastDelta ? ` (${p.lastDelta > 0 ? '+' : ''}${p.lastDelta})` : ''}`, px + pw * 0.5, py + ph - 9, pw - 10);

      // Render popups targeting this player card cleanly!
      const pPop = (snap.popups || []).find(pp => pp.id === p.id);
      if (pPop) {
        ctx.font = 'bold 12px "Comic Sans MS", sans-serif'; ctx.fillStyle = pPop.color || '#0f172a';
        ctx.fillText(pPop.text, px + pw * 0.5, py - 6, pw);
      }
      ctx.restore();
    });

    // Right Standings Leaderboard (supports up to 15)
    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 39 : 44;
    const rowH = show.length > 8 ? 32 : 36;
    ctx.save();
    ctx.fillStyle = 'rgba(255,253,244,0.94)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(726, 126, 372, 434, 14); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('💰 БАНК ВЕГАСА (Долг разрешён!)', 912, 156);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 176 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.68)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(742, ry, 340, rowH, 8); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 12)}${p.stars < 0 ? ' (БАНКРОТ)' : ''}`, 754, ry + rowH * 0.62, 230);
      ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '🍕 ' : ''}${p.stars}★`, 1070, ry + rowH * 0.62);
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
