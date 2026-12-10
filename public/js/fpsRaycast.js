(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST, tileAt } = Shared;

  const W = FPS_CONST.RENDER_W;
  const H = FPS_CONST.RENDER_H;
  const STRIP = 2;
  const RAYS = W / STRIP;
  const wallDistBuf = new Float32Array(RAYS);
  const crateDistBuf = new Float32Array(RAYS);
  const crateTopBuf = new Float32Array(RAYS);

  function getCameraPose(net, remoteList) {
    const auth = net.lastAuthByIdx.get(net.myIdx);
    if (auth && auth.alive && net.localPred) {
      return {
        idx: net.myIdx,
        team: (net.rosterByIdx.get(net.myIdx) || {}).team || 'CT',
        x: net.localPred.x + net.corrErr.x,
        y: net.localPred.y + net.corrErr.y,
        z: (net.localPred.z || 0) + net.corrErr.z,
        yaw: net.yaw,
        pitch: net.pitch,
        crouch: net.localPred.crouch,
        scoped: Boolean(net.scoped && ((Shared.FPS_WEAPONS[net.wIdx] || {}).zoom || 1) > 1),
        wIdx: net.wIdx,
        recoil: net.recoil,
        isSpec: false,
        specName: ''
      };
    }
    if (auth && !auth.alive && net.localPred && (net.deathDropT > 0 || net.isFfa)) {
      const drop = Math.min(1, 1 - (net.deathDropT || 0) / 0.9);
      return {
        idx: net.myIdx, team: 'SPEC', x: net.localPred.x, y: net.localPred.y, z: -22 * drop,
        yaw: net.yaw + drop * 0.22, pitch: -0.18 * drop, crouch: true, scoped: false,
        wIdx: net.wIdx, recoil: 0, isSpec: true, specName: '💀 Повержен'
      };
    }
    const team = (net.rosterByIdx.get(net.myIdx) || {}).team;
    const allies = net.isFfa ? [] : remoteList.filter(p => p.alive && (!team || p.team === team));
    const fallback = remoteList.filter(p => p.alive);
    const pool = allies.length ? allies : fallback;
    if (pool.length) {
      let target = pool.find(p => p.idx === net.specIdx) || pool[0];
      net.specIdx = target.idx;
      return {
        idx: target.idx, team: target.team, x: target.x, y: target.y, z: target.z,
        yaw: target.yaw, pitch: target.pitch, crouch: target.crouch, scoped: false,
        wIdx: target.wIdx, recoil: 0, isSpec: true, specName: target.name
      };
    }
    return {
      idx: -1, team: team || 'CT', x: 768, y: 576, z: 0, yaw: 0, pitch: 0,
      crouch: false, scoped: false, wIdx: 0, recoil: 0, isSpec: true, specName: 'Обзор'
    };
  }

  function drawSkyAndFloor(ctx, horizon, pal) {
    const p = pal || {};
    const hY = Math.max(0, Math.min(H, horizon));
    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(1, hY));
    sky.addColorStop(0, p.skyTop || '#f3efe6');
    sky.addColorStop(1, p.skyBot || '#fbf9f3');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, hY + 1);

    const flr = ctx.createLinearGradient(0, hY, 0, H);
    flr.addColorStop(0, p.flrTop || '#d8d2c5');
    flr.addColorStop(1, p.flrBot || '#ede8dc');
    ctx.fillStyle = flr;
    ctx.fillRect(0, hY, W, H - hY);

    ctx.strokeStyle = 'rgba(100,116,139,0.18)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 7; i++) {
      const t = (i * i) / 49;
      const y = hY + (H - hY) * t;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, hY); ctx.lineTo(W, hY); ctx.stroke();
  }

  function drawWallColumn(ctx, ch, side, u, sx, topY, botY, dist, map) {
    const h = Math.max(1, botY - topY);
    const tex = App.getFpsTexture && App.getFpsTexture(ch, map);
    if (tex) {
      const tx = Math.max(0, Math.min(63, Math.floor(u * 64)));
      ctx.drawImage(tex, tx, 0, 1, 64, sx, topY, STRIP, h);
    } else {
      ctx.fillStyle = ch === 'C' ? '#334155' : (ch === 'X' ? '#d4b483' : '#f1ede4');
      ctx.fillRect(sx, topY, STRIP, h);
    }
    const shade = (side ? 0.14 : 0) + Math.min(0.45, dist / 1450);
    if (shade > 0.02) {
      ctx.fillStyle = `rgba(30,41,59,${shade.toFixed(2)})`;
      ctx.fillRect(sx, topY, STRIP, h);
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx, topY, STRIP, 1.4);
    ctx.fillRect(sx, botY - 1.2, STRIP, 1.2);
  }

  function castSceneWalls(ctx, map, cam, horizon, projDist, fov) {
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const T = map.tile;
    const halfTan = Math.tan(fov * 0.5);
    let prevWallD = 9999;
    let prevSide = -1;

    for (let i = 0; i < RAYS; i++) {
      const camX = ((i + 0.5) / RAYS) * 2 - 1;
      const ang = cam.yaw + Math.atan(camX * halfTan);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const perp = Math.max(0.2, Math.cos(ang - cam.yaw));

      let gx = Math.floor(cam.x / T);
      let gy = Math.floor(cam.y / T);
      const stX = dx >= 0 ? 1 : -1;
      const stY = dy >= 0 ? 1 : -1;
      const tDX = Math.abs(dx) > 1e-6 ? T / Math.abs(dx) : 1e9;
      const tDY = Math.abs(dy) > 1e-6 ? T / Math.abs(dy) : 1e9;
      let tMX = Math.abs(dx) > 1e-6 ? ((stX > 0 ? (gx + 1) * T - cam.x : cam.x - gx * T) / Math.abs(dx)) : 1e9;
      let tMY = Math.abs(dy) > 1e-6 ? ((stY > 0 ? (gy + 1) * T - cam.y : cam.y - gy * T) / Math.abs(dy)) : 1e9;

      let wallDist = 1600, wallType = '#', wallSide = 0, wallU = 0;
      const crateHits = [];

      for (let s = 0; s < 42; s++) {
        let side = 0, dist = 0;
        if (tMX < tMY) { dist = tMX; tMX += tDX; gx += stX; side = 0; }
        else { dist = tMY; tMY += tDY; gy += stY; side = 1; }
        const ch = tileAt(map, gx, gy);
        if (ch === 'X' && crateHits.length < 3) {
          const hitCoord = side === 0 ? (cam.y + dy * dist) : (cam.x + dx * dist);
          crateHits.push({ dist, side, u: ((hitCoord % T) + T) % T / T });
        } else if (ch === '#' || ch === 'C') {
          wallDist = dist; wallType = ch; wallSide = side;
          const hitCoord = side === 0 ? (cam.y + dy * dist) : (cam.x + dx * dist);
          wallU = ((hitCoord % T) + T) % T / T;
          break;
        }
      }

      const sx = i * STRIP;
      const pWall = Math.max(8, wallDist * perp);
      const wTop = horizon - ((FPS_CONST.WALL_H - eyeZ) / pWall) * projDist;
      const wBot = horizon + (eyeZ / pWall) * projDist;
      drawWallColumn(ctx, wallType, wallSide, wallU, sx, wTop, wBot, pWall, map);
      wallDistBuf[i] = pWall;

      if (i > 0 && (Math.abs(pWall - prevWallD) > 22 || (wallSide !== prevSide && Math.min(pWall, prevWallD) < 380))) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(sx, Math.min(wTop, horizon), 1.5, Math.max(4, wBot - wTop));
      }
      prevWallD = pWall;
      prevSide = wallSide;

      crateDistBuf[i] = 9999;
      crateTopBuf[i] = H;
      for (let k = crateHits.length - 1; k >= 0; k--) {
        const ch = crateHits[k];
        if (ch.dist >= wallDist) continue;
        const pCrate = Math.max(8, ch.dist * perp);
        const cTop = horizon - ((FPS_CONST.CRATE_H - eyeZ) / pCrate) * projDist;
        const cBot = horizon + (eyeZ / pCrate) * projDist;
        drawWallColumn(ctx, 'X', ch.side, ch.u, sx, cTop, cBot, pCrate, map);
        if (k === 0) { crateDistBuf[i] = pCrate; crateTopBuf[i] = cTop; }
      }
    }
  }

  const bufs = { STRIP, RAYS, wallDistBuf, crateDistBuf, crateTopBuf };

  function renderFpsScene(ctx, nowPerf) {
    const net = App.fpsNet;
    if (!net || !net.map) return;
    const remote = net.sampleRemotePlayers(nowPerf);
    const cam = getCameraPose(net, remote);
    const fov = cam.scoped ? (FPS_CONST.FOV / 1.75) : FPS_CONST.FOV;
    const projDist = (W * 0.5) / Math.tan(fov * 0.5);
    const horizon = H * 0.5 + Math.tan(cam.pitch || 0) * projDist + (cam.recoil || 0) * 14;

    drawSkyAndFloor(ctx, horizon, net.map.palette);
    castSceneWalls(ctx, net.map, cam, horizon, projDist, fov);
    if (App.drawFpsEntities) App.drawFpsEntities(ctx, net, cam, remote, horizon, projDist, bufs, nowPerf);
    if (App.drawFpsHud) App.drawFpsHud(ctx, cam, remote, nowPerf);
  }

  App.renderFpsScene = renderFpsScene;
})();
