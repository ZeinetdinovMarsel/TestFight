(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { MARBLE_CFG, clamp } = Shared;
  const INK = '#261e30';

  const visPos = new Map();
  const trails = new Map();

  function pencilBox(cx, cy, w, h, col, _pat, stroke = INK, lw = 2.0) {
    const hw = w * 0.5, hh = h * 0.5;
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = col || '#fffdf4';
    ctx.beginPath(); ctx.roundRect(-hw, -hh, w, h, 8); ctx.fill();
    if (App.sketchIcons && App.sketchIcons.getHatchPattern) {
      ctx.fillStyle = App.sketchIcons.getHatchPattern(ctx, 'rgba(38,30,48,0.06)', 9) || 'transparent';
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.restore();
  }

  function updateCamera(track, snap, dt) {
    const ms = state.modeState;
    if (!ms.marbleCamY && ms.marbleCamY !== 0) ms.marbleCamY = 0;
    if (snap.phase === 'ROLL' || snap.phase === 'PROFIT_REVEAL') {
      ms.marbleCamY += (0 - ms.marbleCamY) * Math.min(1, dt * 8);
      return ms.marbleCamY;
    }
    const msMode = ms.marbleCamMode || 'me';
    if (msMode === 'free') {
      ms.marbleCamY = clamp(ms.marbleCamY, 0, Math.max(0, track.h - 660));
      return ms.marbleCamY;
    }
    const arr = snap.m || [];
    const racers = track.racers || [];
    const myIdx = racers.findIndex(r => r.id === state.myId);
    let targetRow = arr.find(m => m[0] === myIdx);
    if (!targetRow || msMode === 'lead' || state.isSpectator || (targetRow[8] & 4)) {
      const sorted = [...arr].sort((a, b) => (msMode === 'last' ? a[2] - b[2] : b[2] - a[2]));
      targetRow = sorted.find(m => !(m[8] & 4)) || sorted[0];
    }
    if (targetRow) {
      const desired = clamp(targetRow[2] - 265, 0, Math.max(0, track.h - 660));
      ms.marbleCamY += (desired - ms.marbleCamY) * Math.min(1, dt * 7);
    }
    return ms.marbleCamY;
  }

  function drawMarbleActor(m, racer, camY, now, dt) {
    const tx = (App.MARBLE_TRACK_X || 22) + m[1], ty = m[2] - camY;
    const prev = visPos.get(m[0]) || { x: tx, y: m[2] };
    prev.x += (tx - prev.x) * Math.min(1, dt * 20);
    prev.y += (m[2] - prev.y) * Math.min(1, dt * 20);
    visPos.set(m[0], prev);

    const sx = prev.x, sy = prev.y - camY;
    if (sy < -40 || sy > 700) return;

    const tr = trails.get(m[0]) || [];
    tr.push({ x: sx, y: prev.y });
    if (tr.length > 7) tr.shift();
    trails.set(m[0], tr);

    const isTurbo = (m[8] & 2) !== 0, isShield = (m[8] & 1) !== 0;
    const isMe = racer.id === state.myId;
    const R = MARBLE_CFG.BALL_R;

    // Ink trail
    if (tr.length > 1) {
      ctx.save();
      ctx.strokeStyle = isTurbo ? '#f97316' : racer.color;
      for (let i = 1; i < tr.length; i++) {
        ctx.globalAlpha = (i / tr.length) * (isTurbo ? 0.55 : 0.25);
        ctx.lineWidth = (i / tr.length) * (isTurbo ? 11 : 6);
        ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y - camY); ctx.lineTo(tr[i].x, tr[i].y - camY); ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(sx, sy);
    if (isMe) {
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -now * 24;
      ctx.beginPath(); ctx.arc(0, 0, R + 7, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (isShield) {
      ctx.fillStyle = 'rgba(250,204,21,0.25)'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, R + 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // LooseInk hatched marble sphere + rotating inner band
    if (App.looseInk) {
      const pts = [];
      for (let i = 0; i < 14; i++) { const a = (i * Math.PI * 2) / 14; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
      const spr = App.looseInk(pts, racer.color, 900 + m[0], (state.sketchFrame + m[0]) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = racer.color; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    }
    ctx.save(); ctx.rotate(m[5] || 0);
    ctx.strokeStyle = 'rgba(255,253,244,0.85)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-R * 0.65, 0); ctx.lineTo(R * 0.65, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -R * 0.5); ctx.lineTo(0, R * 0.5); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();

    if (racer.profitRank === 1 && App.drawSketchIcon) App.drawSketchIcon(ctx, 'crown', 0, -R - 18, 9);
    const lbl = isMe ? `${racer.name.slice(0, 7)}*` : racer.name.slice(0, 8);
    ctx.font = isMe ? 'bold 11px "Comic Sans MS", cursive' : '10.5px "Comic Sans MS", cursive';
    ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(lbl, 0, -R - 6);
    ctx.fillStyle = isMe ? '#0284c7' : INK; ctx.fillText(lbl, 0, -R - 6);
    ctx.restore();
  }

  function drawRollAndProfitOverlay(track, snap, now) {
    if (snap.phase !== 'ROLL' && snap.phase !== 'PROFIT_REVEAL') return;
    const isRoll = snap.phase === 'ROLL';
    pencilBox(462, 412, 780, 416, '#fffdf4', 920, INK, 3);
    if (App.sketchIcons && App.sketchIcons.drawTape) {
      App.sketchIcons.drawTape(ctx, 100, 210, 42, -0.3); App.sketchIcons.drawTape(ctx, 824, 210, 42, 0.3);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.font = 'bold 22px "Comic Sans MS", cursive';
    if (isRoll) {
      ctx.fillText('ШАГ 1: ВСЕМ ПАДАЕТ ЧИСЛО ОТ 0 ДО 100!', 462, 245);
      ctx.font = 'bold 13.5px "Comic Sans MS", cursive'; ctx.fillStyle = '#475569';
      ctx.fillText('Правило Профита откроется ПОСЛЕ фиксации всех чисел...', 462, 270);
    } else {
      const rl = snap.rule || track.rule || {};
      const tStr = rl.id === 'near_target' ? ` (Цель: ${rl.target})` : '';
      ctx.fillStyle = '#b45309';
      ctx.fillText(`ПРОФИТ: ${(rl.name || '').toUpperCase()}${tStr}!`, 462, 245);
      const noSk = track.skillsEnabled === false;
      ctx.font = 'bold 13.5px "Comic Sans MS", cursive'; ctx.fillStyle = '#0284c7';
      ctx.fillText(noSk ? `${rl.short || ''} БЕЗ СКИЛЛОВ — Профит усилил скорость и массу!` : `${rl.short || ''} Сила скиллов (x0.55..x1.50) и щиты уже розданы!`, 462, 270);
    }

    const spinDone = snap.phaseLeft <= 1.35;
    (track.racers || []).slice(0, 12).forEach((r, idx) => {
      const col = idx % 4, row = Math.floor(idx / 4);
      const cx = 182 + col * 186, cy = 336 + row * 94;
      const isWin = !isRoll && r.profitRank === 1;
      pencilBox(cx, cy, 170, 82, isWin ? '#fef08a' : (r.id === state.myId ? '#e0f2fe' : '#f8fafc'), 922 + (idx % 4), isWin ? '#b45309' : INK, 2.1);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(r.name.slice(0, 12), cx - 74, cy - 20);
      const shownNum = (isRoll && !spinDone) ? Math.floor((now * 73 + idx * 19) % 101) : r.roll;
      ctx.font = 'bold 26px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.fillStyle = isRoll && !spinDone ? '#64748b' : '#0f172a';
      ctx.fillText(String(shownNum), cx - 42, cy + 20);
      if (!isRoll) {
        ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'right';
        ctx.fillStyle = isWin ? '#15803d' : '#7c3aed';
        ctx.fillText(`#${r.profitRank} · x${Number(r.skillMult).toFixed(2)}`, cx + 74, cy + 8);
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.fillStyle = '#b45309';
        ctx.fillText(`Щит x${r.startShields}`, cx + 74, cy + 26);
      }
    });
  }

  function drawSidebarAndBanner(track, snap, camY, now) {
    // Top Ribbon
    pencilBox(560, 32, 1080, 50, '#fffdf4', 930, INK, 2.4);
    const rl = snap.rule;
    const ruleTxt = rl ? `ПРОФИТ: ${rl.name}${rl.id === 'near_target' ? ` (${rl.target})` : ''}` : 'РОЛЛ 0..100...';
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`ШАРЫ ПРОФИТА  |  ${ruleTxt}`, 34, 38);
    const left = Math.max(0, snap.phaseLeft || 0);
    ctx.textAlign = 'right'; ctx.fillStyle = left <= 12 && snap.phase === 'RACE' ? '#dc2626' : '#15803d';
    ctx.fillText(`${Math.ceil(left)}с`, 1086, 38);

    // Right Sidebar Panel (x=916..1106)
    pencilBox(1010, 360, 190, 578, '#fffdf4', 931, INK, 2.2);
    const mArr = snap.m || [], racers = track.racers || [];
    const sorted = [...mArr].sort((a, b) => (b[7] ? 1e6 - b[7] * 1000 : b[2]) - (a[7] ? 1e6 - a[7] * 1000 : a[2]));
    const loserIdx = sorted.length > 1 ? sorted[sorted.length - 1][0] : -1;

    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText('РЕЙТИНГ / ПРОФИТ', 924, 92);
    sorted.slice(0, 12).forEach((row, rank) => {
      const r = racers[row[0]] || {};
      const ry = 104 + rank * 42;
      const isDanger = row[0] === loserIdx && snap.phase === 'RACE';
      ctx.fillStyle = isDanger ? '#fee2e2' : (r.id === state.myId ? '#e0f2fe' : '#f8fafc');
      ctx.strokeStyle = isDanger ? '#dc2626' : '#cbd5e1'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(921, ry, 146, 36, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = r.color || '#333'; ctx.beginPath(); ctx.arc(932, ry + 18, 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.fillText(`${rank + 1}.${(r.name || '?').slice(0, 7)}`, 942, ry + 14);
      ctx.font = '10.5px "Comic Sans MS", cursive';
      ctx.fillStyle = '#0284c7';
      ctx.fillText(`[${r.roll ?? '?'}] ${rl ? `x${Number(r.skillMult || 1).toFixed(2)}` : ''}`, 942, ry + 29);
      ctx.textAlign = 'right'; ctx.fillStyle = isDanger ? '#b91c1c' : '#15803d';
      ctx.fillText(row[7] ? `#${row[7]}` : `${row[6]}%`, 1062, ry + 22);
      ctx.textAlign = 'left';
    });

    // Far-right Vertical Track Minimap (x=1075..1097, y=88..630)
    const mx = 1076, my0 = 90, mh = 540;
    ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.fillRect(mx, my0, 20, mh); ctx.strokeRect(mx, my0, 20, mh);
    const vy0 = my0 + (camY / track.h) * mh, vh = (660 / track.h) * mh;
    ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.8; ctx.strokeRect(mx - 1, vy0, 22, Math.max(12, vh));
    mArr.forEach(row => {
      const r = racers[row[0]] || {};
      const py = my0 + clamp(row[2] / track.h, 0, 1) * mh;
      ctx.fillStyle = r.color || INK;
      ctx.beginPath(); ctx.arc(mx + 10, py, r.id === state.myId ? 4.5 : 3.2, 0, Math.PI * 2); ctx.fill();
    });
    void now;
  }

  App.drawMarbleScene = function drawMarbleScene(dt, nowSec, snap) {
    if (!snap || snap.mode !== 'marble_race') return;
    const track = state.marbleTrack;
    if (!track) return;
    const camY = updateCamera(track, snap, dt || 0.016);
    if (App.drawMarbleCourse) App.drawMarbleCourse(track, snap, camY, nowSec || 0);
    (snap.m || []).forEach(row => {
      const r = (track.racers && track.racers[row[0]]) || { id: '', name: '?', color: '#333' };
      drawMarbleActor(row, r, camY, nowSec || 0, dt || 0.016);
    });
    (snap.fx || []).forEach(e => {
      const sx = (App.MARBLE_TRACK_X || 22) + e.x, sy = e.y - camY;
      if (sy < -60 || sy > 720) return;
      ctx.save(); ctx.globalAlpha = clamp(e.t / Math.max(0.1, e.maxT), 0, 1);
      if (e.kind === 'ring' || e.kind === 'blast') {
        const pr = 1 - e.t / Math.max(0.1, e.maxT);
        ctx.strokeStyle = e.col; ctx.lineWidth = e.kind === 'blast' ? 5 : 3.5;
        ctx.beginPath(); ctx.arc(sx, sy, Math.max(8, e.r * (0.35 + 0.65 * pr)), 0, Math.PI * 2); ctx.stroke();
      } else if (e.kind === 'spark') {
        const pr = 1 - e.t / Math.max(0.1, e.maxT), rad = Math.max(6, (e.r || 18) * (0.5 + 0.7 * pr));
        ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + 0.3;
          ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * rad * 0.35, sy + Math.sin(a) * rad * 0.35);
          ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad); ctx.stroke();
        }
        ctx.strokeStyle = e.col || '#f59e0b'; ctx.lineWidth = 2;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + 0.3;
          ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * rad * 0.35, sy + Math.sin(a) * rad * 0.35);
          ctx.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad); ctx.stroke();
        }
      } else if (e.kind === 'text') {
        ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(e.text, sx, sy);
        ctx.fillStyle = e.col; ctx.fillText(e.text, sx, sy);
      }
      ctx.restore();
    });
    drawRollAndProfitOverlay(track, snap, nowSec || 0);
    drawSidebarAndBanner(track, snap, camY, nowSec || 0);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };

  App.resetMarbleVisuals = () => { visPos.clear(); trails.clear(); };
})();
