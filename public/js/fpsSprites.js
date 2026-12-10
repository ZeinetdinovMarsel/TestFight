(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST } = Shared;
  const W = FPS_CONST.RENDER_W;
  const H = FPS_CONST.RENDER_H;

  function isPointVisible(bufs, ci, y, fwd, tol = 0) {
    if (ci < 0 || ci >= bufs.RAYS || fwd >= bufs.wallDistBuf[ci] + tol) return false;
    const occs = bufs.colOccs && bufs.colOccs[ci];
    if (occs) {
      for (let k = 0; k < occs.length; k++) {
        const sp = occs[k];
        if (fwd > sp.dist + tol && y >= sp.topY && y <= sp.botY) return false;
      }
    } else if (bufs.crateDistBuf && fwd >= bufs.crateDistBuf[ci] + tol && y >= bufs.crateTopBuf[ci]) {
      return false;
    }
    return true;
  }

  function clipAndDrawSprite(ctx, cam, horizon, projDist, obj, bufs, drawFn) {
    const { STRIP, RAYS, wallDistBuf, crateDistBuf, crateTopBuf, colOccs } = bufs;
    const dx = obj.x - cam.x, dy = obj.y - cam.y;
    const fwd = dx * Math.cos(cam.yaw) + dy * Math.sin(cam.yaw);
    if (fwd < 14) return;
    const right = -dx * Math.sin(cam.yaw) + dy * Math.cos(cam.yaw);
    const sx = W * 0.5 + (right / fwd) * projDist;
    const sprW = Math.max(12, ((obj.widthU || 32) / fwd) * projDist);
    const i0 = Math.max(0, Math.floor((sx - sprW * 0.7) / STRIP));
    const i1 = Math.min(RAYS - 1, Math.ceil((sx + sprW * 0.7) / STRIP));

    ctx.save();
    ctx.beginPath();
    let anyVis = false;
    for (let i = i0; i <= i1; i++) {
      if (fwd >= wallDistBuf[i]) continue;
      let segs = [0, H];
      const occs = colOccs && colOccs[i];
      if (occs) {
        for (let k = 0; k < occs.length && segs.length; k++) {
          const sp = occs[k];
          if (fwd <= sp.dist) continue;
          const next = [];
          for (let s = 0; s < segs.length; s += 2) {
            const a = segs[s], b = segs[s + 1];
            if (sp.botY <= a || sp.topY >= b) { next.push(a, b); continue; }
            if (sp.topY > a) next.push(a, sp.topY);
            if (sp.botY < b) next.push(sp.botY, b);
          }
          segs = next;
        }
      } else if (fwd >= crateDistBuf[i]) {
        segs = crateTopBuf[i] > 0 ? [0, crateTopBuf[i]] : [];
      }
      for (let s = 0; s < segs.length; s += 2) {
        if (segs[s + 1] - segs[s] > 0.5) {
          ctx.rect(i * STRIP, segs[s], STRIP + 0.5, segs[s + 1] - segs[s]);
          anyVis = true;
        }
      }
    }
    if (anyVis) { ctx.clip(); drawFn(ctx, sx, fwd, horizon, projDist); }
    ctx.restore();
  }

  function drawSiteTag(ctx, label, sx, sy, cam, horizon, projDist, wallDistBuf, STRIP) {
    const dx = sx - cam.x, dy = sy - cam.y;
    const fwd = dx * Math.cos(cam.yaw) + dy * Math.sin(cam.yaw);
    if (fwd < 20) return;
    const right = -dx * Math.sin(cam.yaw) + dy * Math.cos(cam.yaw);
    const px = W * 0.5 + (right / fwd) * projDist;
    const colIdx = Math.floor(px / STRIP);
    if (colIdx < 0 || colIdx >= wallDistBuf.length || fwd >= wallDistBuf[colIdx]) return;
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const py = horizon - ((28 - eyeZ) / fwd) * projDist;
    ctx.save();
    ctx.fillStyle = 'rgba(220,38,38,0.82)'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, px, py + 4);
    ctx.restore();
  }

  function drawTracers(ctx, tracers, cam, horizon, projDist, bufs) {
    const { wallDistBuf, STRIP } = bufs;
    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const toView = (wx, wy, wz) => {
      const dx = wx - cam.x, dy = wy - cam.y;
      return { fwd: dx * cosY + dy * sinY, right: -dx * sinY + dy * cosY, z: wz };
    };
    const toScreen = v => ({ x: W * 0.5 + (v.right / v.fwd) * projDist, y: horizon - ((v.z - eyeZ) / v.fwd) * projDist });

    for (const tr of tracers) {
      let a = toView(tr.sx, tr.sy, tr.sz), b = toView(tr.ex, tr.ey, tr.ez);
      if (a.fwd < 14 && b.fwd < 14) continue;
      if (a.fwd < 14) { const u = (14 - a.fwd) / Math.max(0.1, b.fwd - a.fwd); a = { fwd: 14, right: a.right + (b.right - a.right) * u, z: a.z + (b.z - a.z) * u }; }
      if (b.fwd < 14) { const u = (14 - b.fwd) / Math.max(0.1, a.fwd - b.fwd); b = { fwd: 14, right: b.right + (a.right - b.right) * u, z: b.z + (a.z - b.z) * u }; }
      const p1 = toScreen(a), p2 = toScreen(b);
      ctx.save();
      ctx.beginPath();
      const s0 = Math.max(0, Math.floor(Math.min(p1.x, p2.x) / STRIP));
      const s1 = Math.min(wallDistBuf.length - 1, Math.ceil(Math.max(p1.x, p2.x) / STRIP));
      const spanX = Math.max(1, Math.abs(p2.x - p1.x));
      let vis = false;
      for (let i = s0; i <= s1; i++) {
        const u = Math.max(0, Math.min(1, Math.abs(i * STRIP - p1.x) / spanX));
        const tf = a.fwd + (b.fwd - a.fwd) * u;
        const ty = p1.y + (p2.y - p1.y) * u;
        if (isPointVisible(bufs, i, ty, tf, 0)) { ctx.rect(i * STRIP, 0, STRIP + 0.5, H); vis = true; }
      }
      if (vis) {
        ctx.clip();
        ctx.strokeStyle = tr.code === 3 ? '#facc15' : (tr.code === 2 ? 'rgba(239,68,68,0.9)' : 'rgba(30,41,59,0.55)');
        ctx.lineWidth = tr.code >= 2 ? 2.5 : 1.5;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawFpsEntities(ctx, net, cam, remote, horizon, projDist, bufs, nowPerf) {
    if (net.modeId === 'fps') {
      drawSiteTag(ctx, 'A', net.map.sites.A.x, net.map.sites.A.y, cam, horizon, projDist, bufs.wallDistBuf, bufs.STRIP);
      drawSiteTag(ctx, 'B', net.map.sites.B.x, net.map.sites.B.y, cam, horizon, projDist, bufs.wallDistBuf, bufs.STRIP);
    }

    const list = [];
    const cosY = Math.cos(cam.yaw), sinY = Math.sin(cam.yaw);
    const pushIfFront = (kind, x, y, extra) => {
      const fwd = (x - cam.x) * cosY + (y - cam.y) * sinY;
      if (fwd > 14) list.push({ kind, fwd, x, y, ...extra });
    };

    for (const p of remote) if (p.alive && p.idx !== cam.idx) pushIfFront('p', p.x, p.y, { p, widthU: 36 });
    if (App.fpsFx) {
      for (const c of App.fpsFx.corpses) pushIfFront('corpse', c.x, c.y, { c, widthU: 44 });
    }
    for (const dr of (net.groundItems || [])) pushIfFront('drop', dr.x, dr.y, { dr, widthU: 28 });
    if (net.modeId === 'fps' && net.c4.state !== 'carried' && net.c4.state !== 'none') pushIfFront('c4', net.c4.x, net.c4.y, { widthU: 22 });
    for (const g of (net.grenades || [])) pushIfFront('nade', g.x, g.y, { g, widthU: 16 });
    let inSmoke = 0;
    for (const sm of (net.smokes || [])) {
      const sd = Math.hypot(sm.x - cam.x, sm.y - cam.y);
      if (sd < sm.r) inSmoke = Math.max(inSmoke, Math.min(0.92, 1.05 - (sd / sm.r) * 0.75));
      pushIfFront('smoke', sm.x, sm.y, { sm, widthU: sm.r * 2.25 });
    }
    net.inSmokeAlpha = inSmoke;

    list.sort((a, b) => b.fwd - a.fwd);
    for (const item of list) {
      clipAndDrawSprite(ctx, cam, horizon, projDist, item, bufs, (c, sx, fwd, hz, pd) => {
        if (item.kind === 'p' && App.draw3DHatchedSoldier) {
          const stride = Math.sin(nowPerf * 0.012 + item.p.idx * 1.7);
          App.draw3DHatchedSoldier(c, item.p, cam, sx, fwd, hz, pd, { isDm: net.isFfa, stride });
        } else if (item.kind === 'corpse' && App.draw3DHatchedSoldier) {
          const cp = item.c;
          App.draw3DHatchedSoldier(c, cp, cam, sx, fwd, hz, pd, {
            isDm: net.isFfa, fallT: cp.fallT, fallDir: cp.fallDir, hatOff: cp.hatOff, alpha: Math.min(1, cp.life)
          });
        } else if (item.kind === 'drop' && App.fpsFx) {
          App.fpsFx.drawGroundItem3D(c, item.dr, cam, sx, fwd, hz, pd, nowPerf);
        } else if (item.kind === 'nade' && App.fpsFx) {
          App.fpsFx.drawGrenadeSprite(c, item.g, cam, sx, fwd, hz, pd);
        } else if (item.kind === 'smoke' && App.fpsFx) {
          App.fpsFx.drawSmokeCloud(c, item.sm, cam, sx, fwd, hz, pd);
        } else if (item.kind === 'c4') {
          const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
          const yBot = hz + (eyeZ / fwd) * pd, sz = Math.max(8, (18 / fwd) * pd);
          c.fillStyle = '#475569'; c.strokeStyle = '#0f172a'; c.lineWidth = 1.6;
          c.fillRect(sx - sz * 0.5, yBot - sz * 0.6, sz, sz * 0.6);
          c.strokeRect(sx - sz * 0.5, yBot - sz * 0.6, sz, sz * 0.6);
          if (net.c4.state === 'planted' && (Math.floor(nowPerf / 220) % 2 === 0)) {
            c.fillStyle = '#ef4444'; c.beginPath(); c.arc(sx, yBot - sz * 0.35, Math.max(2, sz * 0.16), 0, Math.PI * 2); c.fill();
          }
        }
      });
    }
    drawTracers(ctx, net.tracers, cam, horizon, projDist, bufs);
    if (App.fpsFx) App.fpsFx.drawSmall3DOverlays(ctx, cam, horizon, projDist, bufs);
  }

  App.isFpsPointVisible = isPointVisible;
  App.drawFpsEntities = drawFpsEntities;
})();
