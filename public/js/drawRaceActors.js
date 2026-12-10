(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, particles, RACE_TILT, isoPoly, Shared } = App;
  const { clamp } = Shared;

  const skidmarks = [];

  function recordSkid(r) {
    if (r.airborne || r.spinning) return;
    if (r.driftDir !== 0 || r.nitroActive) {
      const rx = -Math.sin(r.angle) * 9, ry = Math.cos(r.angle) * 9;
      const bx = r.x - Math.cos(r.angle) * 12, by = r.y - Math.sin(r.angle) * 12;
      skidmarks.push({ x1: bx + rx, y1: by + ry, x2: bx - rx, y2: by - ry, life: 1.8, maxLife: 1.8, nitro: r.nitroActive });
      if (skidmarks.length > 260) skidmarks.shift();
      if (r.driftDir !== 0 && (r.speed || 0) > 85 && Math.random() < 0.36 && particles.length < 180) {
        particles.push({
          x: bx + (Math.random() - 0.5) * 10, y: by + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 28, vy: (Math.random() - 0.5) * 24,
          life: 0.42, maxLife: 0.42, size: 4 + (r.driftLevel || 0) * 1.1,
          color: r.nitroActive ? '#7dd3fc' : 'rgba(148, 163, 184, 0.72)'
        });
      }
    }
  }

  function drawSkidmarks(dt, camX, camY) {
    ctx.fillStyle = '#0f172a';
    for (let i = skidmarks.length - 1; i >= 0; i--) {
      const s = skidmarks[i];
      s.life -= dt;
      if (s.life <= 0) { skidmarks.splice(i, 1); continue; }
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1) * 0.42;
      ctx.fillStyle = s.nitro ? '#0284c7' : '#0f172a';
      ctx.beginPath();
      ctx.ellipse(s.x1 - camX, (s.y1 - camY) * RACE_TILT, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(s.x2 - camX, (s.y2 - camY) * RACE_TILT, 3.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawKart25D(r, camX, camY, isMe, now) {
    const sx = r.x - camX, sy = (r.y - camY) * RACE_TILT;
    const zLift = r.airborne ? 28 + Math.sin(now * 14) * 4 : 0;
    const ang = r.angle + (r.driftDir ? r.driftDir * 0.25 : 0) + (r.spinning ? now * 22 : 0);

    ctx.save();
    if (isMe) {
      ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -now * 26;
      ctx.beginPath(); ctx.ellipse(sx, sy + 2, 31, 20, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }

    if (App.drawKart25DModel) {
      App.drawKart25DModel(ctx, {
        x: sx, y: sy, liftZ: zLift, angle: ang, steer: r.steer || 0,
        kartId: r.kartId, color: r.color || '#2563eb', tilt: RACE_TILT,
        isMe, boost: !!(r.nitroActive || r.boost), nitroActive: !!r.nitroActive,
        driftDir: r.driftDir || 0, driftLevel: r.driftLevel || 0,
        spinning: !!r.spinning, braking: isMe ? !!state.raceBraking : false,
        speed: r.speed || 0, now
      });
    }

    if (r.shield) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(sx, sy - zLift - 8, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    const tag = isMe ? `ВЫ · ${r.name}` : `${r.place}. ${r.name}`;
    ctx.font = isMe ? 'bold 12px "Comic Sans MS", cursive' : '11px "Comic Sans MS", cursive';
    ctx.textAlign = 'center'; ctx.lineWidth = 3.2; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(tag, sx, sy - zLift - 34);
    ctx.fillStyle = isMe ? '#1d4ed8' : '#334155'; ctx.fillText(tag, sx, sy - zLift - 34);
    ctx.restore();
  }

  function drawRaceEntities(snap, camX, camY) {
    (snap.traps || []).forEach(t => {
      const sx = t.x - camX, sy = (t.y - camY) * RACE_TILT;
      if (t.kind === 'ink_spill') {
        ctx.fillStyle = '#312e81'; ctx.beginPath(); ctx.ellipse(sx, sy, 15, 10, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(sx - 9, sy + 2); ctx.quadraticCurveTo(sx, sy - 11, sx + 9, sy + 2); ctx.quadraticCurveTo(sx, sy - 2, sx - 9, sy + 2); ctx.fill(); ctx.stroke();
      }
    });
    (snap.projectiles || []).forEach(p => {
      const sx = p.x - camX, sy = (p.y - camY) * RACE_TILT;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(sx, sy - 10); ctx.rotate(Math.atan2(p.vy * RACE_TILT, p.vx));
      if (p.kind === 'rocket') isoPoly(ctx, [[13, 0], [-10, -7], [-10, 7]], '#ef4444', '#0f172a', 2);
      else { ctx.fillStyle = '#22c55e'; ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      ctx.restore();
    });
    (snap.effects || []).forEach(e => {
      const alpha = clamp(e.t / Math.max(0.01, e.maxT), 0, 1);
      const sx = e.x - camX, sy = (e.y - camY) * RACE_TILT - 10;
      ctx.save(); ctx.globalAlpha = alpha;
      if (e.kind === 'chain' && e.x2 !== undefined) {
        ctx.strokeStyle = e.color || '#38bdf8'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(e.x2 - camX, (e.y2 - camY) * RACE_TILT - 10); ctx.stroke();
      } else if (e.kind === 'boom' || e.kind === 'ring') {
        ctx.strokeStyle = e.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, sy, (e.radius || 40) * (1.2 - alpha * 0.6), (e.radius || 40) * 0.7 * (1.2 - alpha * 0.6), 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.kind === 'text') {
        const rise = (1 - alpha) * 22;
        ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.lineWidth = 3.2; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(e.text, sx, sy - rise);
        ctx.fillStyle = e.color || '#1e293b'; ctx.fillText(e.text, sx, sy - rise);
      }
      ctx.restore();
    });
  }

  function drawSpeedLinesAndMinimap(tr, racers, target, viewW, viewH, now) {
    if (target && (target.nitroActive || target.boost)) {
      ctx.save(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 2.5;
      const cx = viewW / 2, cy = viewH / 2;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16 + Math.sin(now * 20 + i) * 0.04;
        const r1 = 310 + ((now * 900 + i * 47) % 160);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.68);
        ctx.lineTo(cx + Math.cos(a) * (r1 + 95), cy + Math.sin(a) * (r1 + 95) * 0.68); ctx.stroke();
      }
      ctx.restore();
    }
    if (!tr || !tr.samples || !tr.samples.length) return;
    const mw = 186, mh = 114, mx = viewW - mw - 12, my = 12;
    const sx = (mw - 18) / tr.w, sy = (mh - 18) / tr.h;
    ctx.save(); ctx.translate(mx, my);
    ctx.fillStyle = 'rgba(255, 253, 244, 0.9)'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(0, 0, mw, mh, 9); ctx.fill(); ctx.stroke();
    ctx.translate(9, 9); ctx.strokeStyle = '#64748b'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    ctx.beginPath(); tr.samples.forEach((pt, idx) => (idx ? ctx.lineTo(pt.x * sx, pt.y * sy) : ctx.moveTo(pt.x * sx, pt.y * sy))); ctx.closePath(); ctx.stroke();
    const sf = tr.samples[0]; ctx.fillStyle = '#fde047'; ctx.fillRect(sf.x * sx - 3, sf.y * sy - 3, 6, 6);
    (racers || []).forEach(r => {
      const isMe = r.id === state.myId;
      ctx.fillStyle = r.color || '#2563eb';
      ctx.beginPath(); ctx.arc(r.x * sx, r.y * sy, isMe ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
      if (isMe) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke(); }
    });
    ctx.restore();
  }

  function drawRaceScene(dt, now) {
    const snap = state.latestSnap, tr = state.raceTrack;
    const { w: viewW, h: viewH } = App.getMapDims();
    if (!tr) return;

    const racers = (snap && snap.racers) || [];
    const target = racers.find(r => r.id === state.myId) || racers[0];
    if (target) {
      const lookFwd = clamp(target.speed / 280, 0, 1) * 95;
      const aimX = target.x + Math.cos(target.angle || 0) * lookFwd;
      const aimY = target.y + Math.sin(target.angle || 0) * lookFwd;
      const wantX = clamp(aimX - viewW / 2, -50, Math.max(0, tr.w - viewW + 50));
      const wantY = clamp(aimY - (viewH / 2) / RACE_TILT, -50, Math.max(0, tr.h - viewH / RACE_TILT + 50));
      state.raceCamera.x += (wantX - state.raceCamera.x) * Math.min(1, dt * 7);
      state.raceCamera.y += (wantY - state.raceCamera.y) * Math.min(1, dt * 7);
    }
    racers.forEach(recordSkid);

    const camX = state.raceCamera.x, camY = state.raceCamera.y;
    const minX = camX - 180, maxX = camX + viewW + 180;
    const minY = camY - 240, maxY = camY + viewH / RACE_TILT + 240;
    const inView = (px, py) => px >= minX && px <= maxX && py >= minY && py <= maxY;
    const { canvas: trackCanvas, props } = App.ensureTrackCache(tr);
    ctx.drawImage(trackCanvas, -camX, -camY * RACE_TILT);
    drawSkidmarks(dt, camX, camY);
    if (tr.portal) App.draw3DPortal(tr.portal, camX, camY, now);
    (tr.jumpRamps || []).forEach(rmp => { if (inView(rmp.x, rmp.y)) App.draw3DRamp(rmp, camX, camY); });
    if (tr.samples && tr.samples[0]) App.drawStartArch(tr.samples[0], tr.roadHalfWidth * 2, camX, camY, false);

    // Depth-sorted 2.5D Painter's Algorithm queue with viewport culling
    const queue = [];
    props.forEach(p => { if (inView(p.x, p.y)) queue.push({ y: p.y, draw: () => App.draw3DProp(ctx, p, p.x - camX, (p.y - camY) * RACE_TILT, now) }); });
    (tr.bumpers || []).forEach(b => { if (inView(b.x, b.y)) queue.push({ y: b.y, draw: () => App.draw3DBumper(b, camX, camY) }); });
    (snap && snap.spinners || []).forEach(sp => { if (inView(sp.x, sp.y)) queue.push({ y: sp.y, draw: () => App.draw3DSpinner(sp, camX, camY) }); });
    (snap && snap.coins || []).forEach((c, i) => { if (inView(c.x, c.y)) queue.push({ y: c.y, draw: () => App.draw3DCoin(c, camX, camY, now, i) }); });
    (snap && snap.boxes || []).forEach((b, i) => { if (inView(b.x, b.y)) queue.push({ y: b.y, draw: () => App.draw3DBox(b, camX, camY, now, i) }); });
    if (App.pushRaceEventQueue) App.pushRaceEventQueue(queue, tr, snap, camX, camY, now);
    racers.forEach(r => queue.push({ y: r.y, draw: () => drawKart25D(r, camX, camY, r.id === state.myId, now) }));
    queue.sort((a, b) => a.y - b.y).forEach(q => q.draw());

    if (snap) drawRaceEntities(snap, camX, camY);
    if (tr.samples && tr.samples[0]) App.drawStartArch(tr.samples[0], tr.roadHalfWidth * 2, camX, camY, true);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x - camX, (p.y - camY) * RACE_TILT - 8, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (App.drawRaceWeatherOverlay) App.drawRaceWeatherOverlay(tr, snap, viewW, viewH, now);
    drawSpeedLinesAndMinimap(tr, racers, target, viewW, viewH, now);
  }

  App.drawRaceScene = drawRaceScene;
})();
