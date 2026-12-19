(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, particles, Shared } = App;
  const { clamp } = Shared;

  function drawFallBean25D(r, idx, camX, now) {
    const isMe = r.id === state.myId && !state.isSpectator;
    const gZ = r.groundZ || 0;
    const zPos = r.z !== undefined ? r.z : (r.airborne ? 24 : gZ);
    const [gx, gy] = App.fallProj(r.x, r.y, gZ, camX);
    const [sx, sy] = App.fallProj(r.x, r.y, zPos, camX);
    const heightGap = Math.max(0, zPos - gZ);

    ctx.save();
    if (!r.falling) {
      const shScale = Math.max(0.45, 1 - heightGap / 95);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath(); ctx.ellipse(gx, gy + 4, 17 * shScale, 9 * shScale, 0, 0, Math.PI * 2); ctx.fill();
    }

    if (isMe && !r.falling) {
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 4]); ctx.lineDashOffset = -now * 30;
      ctx.beginPath(); ctx.ellipse(gx, gy + 4, 28, 16, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }

    const scale = r.falling ? Math.max(0.32, 1 + zPos / 95) : 1;
    ctx.translate(sx, sy - 14);
    ctx.scale(scale, scale);

    // Tall plump 2.5D Fall Guys pill bean
    const outline = [];
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24;
      const rx = 16.5 + Math.sin(a * 3 + idx) * 1.1;
      const ry = 23.0 + Math.cos(a * 2) * 1.2;
      outline.push([Math.cos(a) * rx, Math.sin(a) * ry]);
    }
    if (App.looseInk) {
      const sp = App.looseInk(outline, r.flash ? '#ffffff' : r.color, idx + 30, (state.sketchFrame + idx) % 3);
      ctx.drawImage(sp.image, sp.x, sp.y, sp.width, sp.height);
    } else {
      ctx.fillStyle = r.flash ? '#ffffff' : r.color; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Little kicking bean feet
    const stepSwing = r.airborne ? 5 : Math.sin(now * 16 + idx) * 4;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-6, 21 + stepSwing * 0.4, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(6, 21 - stepSwing * 0.4, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Face visor & tall eyes
    const lx = Math.cos(r.aimAngle || 0) * 5, ly = Math.sin(r.aimAngle || 0) * 3;
    const px = -Math.sin(r.aimAngle || 0) * 4.2, py = Math.cos(r.aimAngle || 0) * 2.5;
    ctx.fillStyle = '#261e30';
    ctx.beginPath();
    ctx.ellipse(lx + px, ly + py - 5, 2.2, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(lx - px, ly - py - 5, 2.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const tag = r.finished ? `[OK] #${r.finishOrder} ${r.name}` : isMe ? `> ${r.name}` : r.name;
    ctx.font = isMe || r.finished ? 'bold 11.5px "Comic Sans MS", cursive' : '11px "Comic Sans MS", cursive';
    ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(tag, 0, -34);
    ctx.fillStyle = r.finished ? '#15803d' : isMe ? '#1d4ed8' : '#334155';
    ctx.fillText(tag, 0, -34);
    ctx.restore();
  }

  function drawFallProgressBar(course, snap, viewW, viewH) {
    const bw = Math.min(540, viewW - 60), bx = (viewW - bw) / 2, by = viewH - 24;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 244, 0.92)'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(bx, by - 9, bw, 18, 9); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = '#b45309'; ctx.fillText('ФИН', bx + bw - 18, by + 4);
    (snap.runners || []).forEach(r => {
      const isMe = r.id === state.myId;
      const rx = bx + 12 + clamp(r.x / course.finishX, 0, 1) * (bw - 32);
      ctx.fillStyle = r.color || '#2563eb';
      ctx.beginPath(); ctx.arc(rx, by, isMe ? 6 : 4, 0, Math.PI * 2); ctx.fill();
      if (isMe) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke(); }
    });
    ctx.restore();
  }

  function drawFallSpectatorBar(runners, target, viewW, viewH) {
    const sy = viewH - 54, cx = viewW * 0.5, isFree = state.modeState && state.modeState.fallCamMode === 'free';
    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 244, 0.94)'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(cx - 224, sy - 14, 448, 28, 8); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a'; ctx.fillText('< [Q]', cx - 175, sy); ctx.fillText('[E] >', cx + 175, sy);
    ctx.fillStyle = isFree ? '#0284c7' : '#334155';
    ctx.fillText(isFree ? 'ПОЛЁТ [F] · [WASD/Драг]' : `${target ? target.name.slice(0, 12) : '—'} (${target ? target.pct : 0}%)`, cx - 45, sy, 155);
    ctx.fillStyle = isFree ? '#dcfce7' : '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(cx + 28, sy - 10, 94, 20, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0369a1'; ctx.font = 'bold 11px "Comic Sans MS", cursive';
    ctx.fillText(isFree ? 'За игроком' : 'Полёт [F]', cx + 75, sy);
    ctx.restore();
  }

  App.drawFallScene = function drawFallScene(dt, now) {
    const snap = state.latestSnap, course = state.fallCourse;
    const { w: viewW, h: viewH } = App.getMapDims();
    if (!course) return;
    const runners = (snap && snap.runners) || [];
    const me = runners.find(r => r.id === state.myId);
    const canSpec = Boolean(state.isSpectator || (me && me.finished));
    const ms = state.modeState || (state.modeState = {});
    const specById = canSpec && ms.fallSpecId ? runners.find(r => r.id === ms.fallSpecId) : null;
    const target = specById || runners.find(r => r.id === state.myId && !r.finished) || runners.find(r => !r.finished) || runners[0];
    if (canSpec) {
      const ks = App.keys, mv = App.touchState && App.touchState.moveVec;
      let fx = 0, fy = 0;
      if (ks && (ks.has('KeyA') || ks.has('ArrowLeft'))) fx -= 1;
      if (ks && (ks.has('KeyD') || ks.has('ArrowRight'))) fx += 1;
      if (ks && (ks.has('KeyW') || ks.has('ArrowUp'))) fy -= 1;
      if (ks && (ks.has('KeyS') || ks.has('ArrowDown'))) fy += 1;
      if (mv && mv.active) { fx = mv.x; fy = mv.y; }
      if (Math.abs(fx) > 0.05 || Math.abs(fy) > 0.05) {
        ms.fallCamMode = 'free';
        const spd = ks && (ks.has('ShiftLeft') || ks.has('ShiftRight')) ? 1320 : 780;
        state.fallCamera.x = clamp((state.fallCamera.x || 0) + fx * spd * dt, 0, Math.max(0, course.w - viewW));
        state.fallCamera.y = clamp((state.fallCamera.y || 0) + fy * 340 * dt, -95, 95);
      } else if (ms.fallCamMode !== 'free' && target) {
        const wantX = clamp(target.x - viewW * 0.36, 0, Math.max(0, course.w - viewW));
        state.fallCamera.x += (wantX - (state.fallCamera.x || 0)) * Math.min(1, dt * 8);
        state.fallCamera.y = (state.fallCamera.y || 0) * Math.max(0, 1 - dt * 8);
      }
    } else if (target) {
      const wantX = clamp(target.x - viewW * 0.36, 0, Math.max(0, course.w - viewW));
      state.fallCamera.x += (wantX - (state.fallCamera.x || 0)) * Math.min(1, dt * 8);
      state.fallCamera.y = 0;
    }
    const camX = state.fallCamera.x || 0, camY = state.fallCamera.y || 0;
    ctx.save();
    if (camY) ctx.translate(0, -camY);

    if (App.drawFallFloor25D) App.drawFallFloor25D(course, snap, camX, viewW, now);

    // Draw runners plummeting deep into abyss pits first
    runners.forEach((r, idx) => {
      if (r.falling && (r.z || 0) < -2) drawFallBean25D(r, idx, camX, now);
    });

    const items = [];
    if (App.collectFallWorldSprites) App.collectFallWorldSprites(course, snap, camX, viewW, now, items);
    if (App.collectFallTrapSprites) App.collectFallTrapSprites(course, snap, camX, viewW, now, items);
    runners.forEach((r, idx) => {
      if (r.falling && (r.z || 0) < -2) return;
      const layer = (r.groundZ || 0) >= 24 || (r.z || 0) >= 38 ? 4 : 2;
      items.push({ layer, sortY: r.y, draw: () => drawFallBean25D(r, idx, camX, now) });
    });

    items.sort((a, b) => (a.layer - b.layer) || (a.sortY - b.sortY));
    for (let i = 0; i < items.length; i++) items[i].draw();

    if (snap) {
      (snap.effects || []).forEach(e => {
        const a = clamp(e.t / Math.max(0.01, e.maxT), 0, 1);
        const [ex, ey] = App.fallProj(e.x, e.y, 26, camX);
        ctx.save(); ctx.globalAlpha = a;
        if (e.kind === 'ring' || e.kind === 'boom') {
          ctx.strokeStyle = e.color; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.ellipse(ex, ey, (e.radius || 40) * (1.2 - a * 0.5), (e.radius || 40) * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (e.kind === 'text') {
          ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(e.text, ex, ey - (1 - a) * 20);
          ctx.fillStyle = e.color || '#1e293b'; ctx.fillText(e.text, ex, ey - (1 - a) * 20);
        }
        ctx.restore();
      });
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const [px, py] = App.fallProj(p.x, p.y, 16, camX);
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();

    if (snap) {
      if (canSpec) drawFallSpectatorBar(runners, target, viewW, viewH);
      drawFallProgressBar(course, snap, viewW, viewH);
    }
  };
})();
