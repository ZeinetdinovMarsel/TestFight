(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { DERBY_CFG, DERBY_TOKENS } = Shared;

  const TRACK_X0 = 135, TRACK_X1 = 860, TRACK_W = TRACK_X1 - TRACK_X0;
  const LANE_Y0 = 128, LANE_H = 82, LANE_GAP = 10;

  function drawBanner(snap, now) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 240, 0.94)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(22, 16, 1076, 92, 14); ctx.fill(); ctx.stroke();

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { BET_PICK: '🕵️ СТАВКИ И ❓-ТОКЕНЫ', RACE: '🏁 ЗАБЕГ!', PAYOUT: '🏆 НАГРАДЫ', TIEBREAKER: '⚖️ ФОТОФИНИШ-НИЧЬЯ', FINISHED: '🏁 ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : '#1e293b';
    ctx.fillText(`🪳 ТЕТРАДНЫЕ СКАЧКИ · ЗАБЕГ ${snap.round}/${snap.roundsTotal}${isFinal ? ' 🔥 x2 ЗОЛОТО!' : ''}  •  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.3 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    ctx.fillStyle = left <= 1.3 ? '#fee2e2' : '#dcfce7'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-56, -24, 112, 48, 12); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 21px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.3 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawLanesAndRacers(snap, now) {
    const me = (snap.players || []).find(p => p.id === state.myId);
    const myLane = me ? me.realBetLane : -1;
    const racers = snap.racers || [];

    // 2.5D Finish Ribbon
    ctx.save();
    for (let y = LANE_Y0; y < LANE_Y0 + 5 * (LANE_H + LANE_GAP); y += 16) {
      ctx.fillStyle = (Math.floor(y / 16) % 2 === 0) ? '#0f172a' : '#fff';
      ctx.fillRect(TRACK_X1, y, 12, 16);
    }
    ctx.restore();

    racers.forEach((r, idx) => {
      const ly = LANE_Y0 + idx * (LANE_H + LANE_GAP);
      const isMyLane = idx === myLane;
      const hover = state.modeState.hoverTarget === idx && snap.phase === 'BET_PICK';

      ctx.save();
      ctx.fillStyle = '#64748b';
      ctx.beginPath(); ctx.roundRect(26, ly + 8, 868, LANE_H, 12); ctx.fill();
      ctx.fillStyle = isMyLane ? '#e0f2fe' : (hover ? '#fef9c3' : '#fffdf4');
      ctx.strokeStyle = isMyLane ? '#0284c7' : '#3f3848'; ctx.lineWidth = isMyLane ? 3.2 : 2;
      ctx.beginPath(); ctx.roundRect(26, ly, 868, LANE_H, 12); ctx.fill(); ctx.stroke();

      // Left racer stall card
      ctx.font = '26px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.icon, 56, ly + 28);
      ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#334155';
      ctx.fillText(r.name.split('-')[0].slice(0, 10), 74, ly + 56);
      if (isMyLane) {
        ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#0284c7';
        ctx.fillText('★ ТВОЙ', 74, ly + 71);
      }
      if (r.speedMult < 0.99) {
        ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#dc2626';
        ctx.fillText('🏋️ -10%', 125, ly + 15);
      }

      // Revealed bet chips along stall after BET_PICK locks
      if (snap.phase !== 'BET_PICK') {
        const backers = (snap.players || []).filter(p => p.betLane === idx);
        backers.forEach((b, bi) => {
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.arc(146 + bi * 16, ly + 68, 5, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Track dotted line
      ctx.strokeStyle = 'rgba(148,163,184,0.5)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(TRACK_X0, ly + LANE_H * 0.5); ctx.lineTo(TRACK_X1, ly + LANE_H * 0.5); ctx.stroke();
      ctx.setLineDash([]);

      // Secret '?' Mystery Crates on track
      (snap.boxes || []).filter(b => b.lane === idx).forEach(bx => {
        const rx = TRACK_X0 + (bx.atX / DERBY_CFG.TRACK_LEN) * TRACK_W;
        if (bx.opened && bx.tokenId && DERBY_TOKENS[bx.tokenId]) {
          ctx.font = '18px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(DERBY_TOKENS[bx.tokenId].icon, rx, ly + LANE_H * 0.5 + 16);
        } else {
          ctx.fillStyle = bx.ownerId === state.myId ? '#fef08a' : '#e2e8f0';
          ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.roundRect(rx - 14, ly + LANE_H * 0.5 - 14, 28, 28, 6); ctx.fill(); ctx.stroke();
          ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
          ctx.fillText('❓', rx, ly + LANE_H * 0.5 + 1);
        }
      });

      // Moving Racer Sprite + Speech Bubble
      const curX = TRACK_X0 + (r.x / DERBY_CFG.TRACK_LEN) * TRACK_W;
      const wob = r.sleepT ? 0 : Math.sin(now * 18 + idx) * 4;
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath(); ctx.ellipse(curX, ly + LANE_H * 0.5 + 18, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '32px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(r.icon, curX, ly + LANE_H * 0.5 - 4 + wob);
      if (r.boostT) { ctx.font = '18px sans-serif'; ctx.fillText('🔥', curX - 24, ly + LANE_H * 0.5 + 4); }
      if (r.bubble) {
        const bx = Math.max(206, Math.min(820, curX));
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(bx - 52, ly + 4, 104, 20, 6); ctx.fill(); ctx.stroke();
        ctx.font = 'bold 10px sans-serif'; ctx.fillStyle = '#0f172a';
        ctx.fillText(r.bubble, bx, ly + 14, 96);
      }
      ctx.restore();
      const lPop = (snap.popups || []).find(pp => pp.lane === idx);
      if (lPop) {
        const px = Math.max(200, Math.min(820, TRACK_X0 + (lPop.x / DERBY_CFG.TRACK_LEN) * TRACK_W));
        ctx.font = 'bold 12px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7c3aed';
        ctx.fillText(lPop.text, px, ly + LANE_H - 12, 130);
      }
      ctx.restore();
    });
  }

  function drawScoreSidebar(snap) {
    const sorted = [...(snap.players || [])].sort((a, b) => {
      if (Boolean(a.inContention) !== Boolean(b.inContention)) return a.inContention ? -1 : 1;
      return b.stars - a.stars;
    });
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);
    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 36 : 44;
    const rowH = show.length > 8 ? 30 : 36;

    ctx.save();
    ctx.fillStyle = 'rgba(255,253,244,0.95)'; ctx.strokeStyle = '#3f3848'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(910, 126, 190, 452, 14); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#1e293b';
    ctx.fillText('🎟️ ТОТАЛИЗАТОР', 1005, 154);

    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 172 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.7)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(920, ry, 170, rowH, 8); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 8)}`, 928, ry + rowH * 0.45, 110);
      const tok = p.tokenInfo ? p.tokenInfo.icon : '';
      ctx.font = '11px sans-serif'; ctx.fillStyle = '#475569';
      ctx.fillText(`${p.id === state.myId ? tok : (p.locked ? '✓' : '⏳')} ${p.lastDelta ? `+${p.lastDelta}` : ''}`, 928, ry + rowH * 0.86, 108);
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '🍕 ' : ''}${p.stars}★`, 1082, ry + rowH * 0.62);
    });
    ctx.restore();
  }

  App.derbyHitTestLane = function derbyHitTestLane(cx, cy) {
    if (cx < 26 || cx > 894) return -1;
    for (let i = 0; i < 5; i++) {
      const ly = LANE_Y0 + i * (LANE_H + LANE_GAP);
      if (cy >= ly && cy <= ly + LANE_H) return i;
    }
    return -1;
  };

  App.drawDerbyScene = function drawDerbyScene(snap) {
    if (!snap || snap.mode !== 'derby') return;
    const now = performance.now() / 1000;
    drawBanner(snap, now);
    drawLanesAndRacers(snap, now);
    drawScoreSidebar(snap);
  };
})();
