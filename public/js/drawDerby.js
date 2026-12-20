(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { DERBY_CFG, DERBY_TOKENS } = Shared;
  const TRACK_X0 = 135, TRACK_X1 = 860, TRACK_W = TRACK_X1 - TRACK_X0;
  const LANE_Y0 = 128, LANE_H = 82, LANE_GAP = 10;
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
      ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 9); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBanner(snap, now) {
    ctx.save();
    pencilBox(560, 62, 1076, 92, '#fffdf4', 940, INK, 2.6);
    tape(46, 20, 32, -0.35); tape(1070, 20, 32, 0.35);

    const isFinal = snap.round >= snap.roundsTotal;
    const ph = { BET_PICK: 'СТАВКИ И [?]-ТОКЕНЫ', RACE: 'ЗАБЕГ!', PAYOUT: 'НАГРАДЫ', TIEBREAKER: 'ФОТОФИНИШ-НИЧЬЯ', FINISHED: 'ФИНИШ' };
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'left';
    ctx.fillStyle = isFinal ? '#dc2626' : INK;
    ctx.fillText(`ТЕТРАДНЫЕ СКАЧКИ  |  ЗАБЕГ ${snap.round}/${snap.roundsTotal}${isFinal ? ' [x2 ЗОЛОТО!]' : ''}  |  ${ph[snap.phase] || ''}`, 40, 48);

    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
    ctx.fillText(snap.bannerText || '', 40, 78, 900);

    const left = Math.max(0, snap.phaseLeft || 0);
    const pulse = left <= 1.3 ? 1 + Math.sin(now * 16) * 0.08 : 1;
    ctx.save(); ctx.translate(1018, 62); ctx.scale(pulse, pulse);
    pencilBox(0, 0, 112, 48, left <= 1.3 ? '#fee2e2' : '#dcfce7', 941, INK, 2.2);
    ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = left <= 1.3 ? '#b91c1c' : '#15803d';
    ctx.fillText(`${left.toFixed(1)}с`, 0, 7);
    ctx.restore();
    ctx.restore();
  }

  function drawLanesAndRacers(snap, now) {
    const me = (snap.players || []).find(p => p.id === state.myId);
    const myLane = me ? me.realBetLane : -1;
    const racers = snap.racers || [];

    // Sketched wooden fence posts and checkered finish line
    ctx.save();
    for (let y = LANE_Y0; y < LANE_Y0 + 5 * (LANE_H + LANE_GAP); y += 16) {
      ctx.fillStyle = (Math.floor(y / 16) % 2 === 0) ? INK : '#fffdf4';
      ctx.fillRect(TRACK_X1, y, 12, 16);
    }
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(TRACK_X0, LANE_Y0 - 6); ctx.lineTo(TRACK_X1, LANE_Y0 - 6); ctx.stroke();
    ctx.restore();

    racers.forEach((r, idx) => {
      const ly = LANE_Y0 + idx * (LANE_H + LANE_GAP);
      const isMyLane = idx === myLane;
      const hover = state.modeState.hoverTarget === idx && snap.phase === 'BET_PICK';

      ctx.save();
      const bgCol = isMyLane ? '#e0f2fe' : (hover ? '#fef9c3' : '#fffdf4');
      pencilBox(460, ly + LANE_H * 0.5 + 5, 868, LANE_H, '#cbd5e1', 942, INK, 2.0);
      pencilBox(460, ly + LANE_H * 0.5, 868, LANE_H, bgCol, 943, isMyLane ? '#0284c7' : INK, isMyLane ? 3.2 : 2.1);

      if (!(App.drawDerbyRacer && App.drawDerbyRacer(ctx, r, 74, ly + 27, now, idx, 0.72, true))) {
        drawIco(r.id, 74, ly + 27, 15, r.color);
      }
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#334155';
      ctx.fillText(r.name.split('-')[0].slice(0, 10), 74, ly + 56);
      if (isMyLane) { ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.fillStyle = '#0284c7'; ctx.fillText('ТВОЙ', 74, ly + 71); }
      if (r.speedMult < 0.99) { ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.fillStyle = '#dc2626'; ctx.fillText('-10% вес', 124, ly + 15); }

      if (snap.phase !== 'BET_PICK') {
        (snap.players || []).filter(p => p.betLane === idx).forEach((b, bi) => {
          ctx.fillStyle = b.color; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(146 + bi * 16, ly + 68, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      }

      ctx.strokeStyle = 'rgba(38,30,48,0.35)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(TRACK_X0, ly + LANE_H * 0.5); ctx.lineTo(TRACK_X1, ly + LANE_H * 0.5); ctx.stroke();
      ctx.setLineDash([]);

      (snap.boxes || []).filter(b => b.lane === idx).forEach(bx => {
        const rx = TRACK_X0 + (bx.atX / DERBY_CFG.TRACK_LEN) * TRACK_W;
        if (bx.opened && bx.tokenId && DERBY_TOKENS[bx.tokenId]) {
          drawIco(bx.tokenId, rx, ly + LANE_H * 0.5 + 8, 11);
        } else {
          pencilBox(rx, ly + LANE_H * 0.5, 28, 28, bx.ownerId === state.myId ? '#fef08a' : '#e2e8f0', 944, INK, 2);
          ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
          ctx.fillText('?', rx, ly + LANE_H * 0.5 + 6);
        }
      });

      const curX = TRACK_X0 + (r.x / DERBY_CFG.TRACK_LEN) * TRACK_W;
      const idle = r.sleepT || snap.phase === 'BET_PICK';
      const wob = idle ? 0 : Math.sin(now * 18 + idx) * 3.5;
      ctx.fillStyle = 'rgba(38,30,48,0.18)';
      ctx.beginPath(); ctx.ellipse(curX, ly + LANE_H * 0.5 + 17, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
      if (!(App.drawDerbyRacer && App.drawDerbyRacer(ctx, r, curX, ly + LANE_H * 0.5 + wob, now, idx, 1.04, idle))) {
        drawIco(r.id, curX, ly + LANE_H * 0.5 - 3 + wob, 18, r.color);
      }
      if (r.boostT) drawIco('rocket', curX - 28, ly + LANE_H * 0.5 + 2, 10, '#f97316');
      if (r.sleepT) {
        ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569'; ctx.textAlign = 'center';
        ctx.fillText('Zzz', curX + 18, ly + LANE_H * 0.5 - 14 + Math.sin(now * 5 + idx) * 3);
      }
      if (r.bubble) {
        const bx = Math.max(206, Math.min(820, curX));
        pencilBox(bx, ly + 14, 104, 20, '#fffdf4', 945, INK, 1.6);
        ctx.font = 'bold 10px "Comic Sans MS", cursive'; ctx.fillStyle = INK; ctx.textAlign = 'center';
        ctx.fillText(r.bubble, bx, ly + 17, 96);
      }
      const lPop = (snap.popups || []).find(pp => pp.lane === idx);
      if (lPop) {
        const px = Math.max(200, Math.min(820, TRACK_X0 + (lPop.x / DERBY_CFG.TRACK_LEN) * TRACK_W));
        ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#7c3aed';
        ctx.fillText(lPop.text, px, ly + LANE_H - 12, 130);
      }
      ctx.restore();
    });
  }

  function drawScoreSidebar(snap) {
    const sorted = [...(snap.players || [])].sort((a, b) => (Boolean(a.inContention) !== Boolean(b.inContention)) ? (a.inContention ? -1 : 1) : (b.stars - a.stars));
    const contList = sorted.filter(p => p.inContention !== false);
    const dangerId = contList.length > 1 ? contList[contList.length - 1].id : (sorted.length > 1 ? sorted[sorted.length - 1].id : null);
    const show = sorted.length > 9 ? [...sorted.slice(0, 5), ...sorted.slice(-4)] : sorted;
    const rowStep = show.length > 8 ? 36 : 44, rowH = show.length > 8 ? 30 : 36;

    ctx.save();
    pencilBox(1005, 352, 190, 452, '#fffdf4', 946, INK, 2.4);
    tape(940, 130, 26, -0.3); tape(1070, 130, 26, 0.3);
    ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText('ТОТАЛИЗАТОР', 1005, 152);
    show.forEach((p, i) => {
      const rankNum = sorted.indexOf(p) + 1;
      const ry = 168 + i * rowStep, isLast = p.id === dangerId;
      ctx.fillStyle = isLast ? 'rgba(254,202,202,0.75)' : (p.id === state.myId ? 'rgba(186,230,253,0.7)' : 'rgba(241,245,249,0.9)');
      ctx.strokeStyle = isLast ? '#dc2626' : '#94a3b8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(920, ry, 170, rowH, 7); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`${rankNum}. ${p.name.slice(0, 8)}`, 928, ry + rowH * 0.48, 112);
      ctx.font = '10px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      const tokName = (p.tokenId && DERBY_TOKENS[p.tokenId]) ? DERBY_TOKENS[p.tokenId].name : ((p.tokenInfo && p.tokenInfo.name) || (p.realBetLane >= 0 ? `#${p.realBetLane + 1}` : ''));
      ctx.fillText(tokName, 928, ry + rowH * 0.86, 110);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'right'; ctx.fillStyle = isLast ? '#b91c1c' : '#b45309';
      ctx.fillText(`${isLast ? '[!] ' : ''}${p.stars}`, 1082, ry + rowH * 0.62);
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
