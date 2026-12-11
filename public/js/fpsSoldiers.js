(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST } = Shared;

  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function drawHatchLines(ctx, x, y, w, h, step = 5) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(15,23,42,0.28)';
    ctx.lineWidth = 1;
    for (let i = x - h; i < x + w + h; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, y);
      ctx.lineTo(i + h * 0.65, y + h);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw3DHatchedSoldier(ctx, p, cam, sx, fwd, horizon, projDist, opts = {}) {
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const ph = p.crouch ? FPS_CONST.CROUCH_H : FPS_CONST.STAND_H;
    const pz = p.z || 0;
    const yBot = horizon + ((eyeZ - pz) / fwd) * projDist;
    const yTop = horizon - ((pz + ph - eyeZ) / fwd) * projDist;
    const headR = Math.max(3.6, (FPS_CONST.HEAD_R / fwd) * projDist);
    const headY = horizon - ((pz + ph - FPS_CONST.HEAD_R - eyeZ) / fwd) * projDist;
    const bodyTopY = headY + headR * 0.85;
    const bodyH = Math.max(7, yBot - bodyTopY);
    const baseW = Math.max(11, (FPS_CONST.PLAYER_R * 2.1 / fwd) * projDist);

    const relYaw = wrapAngle((p.yaw || 0) - cam.yaw);
    const facingFront = -Math.cos(relYaw);
    const sideSin = Math.sin(relYaw);
    const w = baseW * (0.82 + 0.18 * Math.abs(facingFront));
    const walkAmp = (opts.stride || 0) * bodyH * 0.08;
    const fallT = opts.fallT || 0;

    ctx.save();
    if (fallT > 0) {
      ctx.globalAlpha = Math.max(0.25, opts.alpha ?? 1);
      ctx.translate(sx, yBot);
      ctx.rotate((opts.fallDir || 1) * fallT * 1.48);
      ctx.scale(1, 1 - fallT * 0.18);
      ctx.translate(-sx, -yBot);
    }

    // 3D Ground contact shadow
    ctx.fillStyle = 'rgba(15,23,42,0.24)';
    ctx.beginPath();
    ctx.ellipse(sx, yBot, w * 0.48, Math.max(2.2, bodyH * 0.09), 0, 0, Math.PI * 2);
    ctx.fill();

    const isDm = Boolean(opts.isDm);
    const mainCol = isDm ? (p.color || '#0284c7') : (p.team === 'CT' ? '#2563eb' : '#dc2626');
    const darkCol = isDm ? '#334155' : (p.team === 'CT' ? '#1e3a8a' : '#7f1d1d');
    const inkW = Math.max(1.2, Math.min(2.6, baseW * 0.07));
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = inkW;

    // 3D animated legs with cylindrical shading & hatch
    const legW = w * 0.24;
    const legY = bodyTopY + bodyH * 0.54;
    const legH = bodyH * 0.44;
    const lShift = sideSin * w * 0.08;
    ctx.fillStyle = darkCol;
    ctx.fillRect(sx - w * 0.30 + lShift, legY + walkAmp, legW, legH);
    ctx.strokeRect(sx - w * 0.30 + lShift, legY + walkAmp, legW, legH);
    ctx.fillRect(sx + w * 0.06 - lShift, legY - walkAmp, legW, legH);
    ctx.strokeRect(sx + w * 0.06 - lShift, legY - walkAmp, legW, legH);
    drawHatchLines(ctx, sx - w * 0.30 + lShift, legY, w * 0.62, legH, 5);

    // 3D Torso with cylinder rim shadow + diagonal ink hatching
    const tx = sx - w * 0.38, tw = w * 0.76, th = bodyH * 0.62;
    ctx.fillStyle = mainCol;
    ctx.beginPath(); ctx.roundRect(tx, bodyTopY, tw, th, 4); ctx.fill();
    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    const shadeX = sideSin >= 0 ? tx : (tx + tw * 0.66);
    ctx.fillRect(shadeX, bodyTopY + 2, tw * 0.34, th - 4);
    drawHatchLines(ctx, tx, bodyTopY, tw, th, Math.max(4, Math.round(tw / 6)));
    ctx.beginPath(); ctx.roundRect(tx, bodyTopY, tw, th, 4); ctx.stroke();

    // Chest pouches or Back tactical pack based on 3D yaw!
    if (facingFront < -0.25) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx - tw * 0.32, bodyTopY + th * 0.14, tw * 0.64, th * 0.62);
      ctx.strokeRect(sx - tw * 0.32, bodyTopY + th * 0.14, tw * 0.64, th * 0.62);
    } else {
      ctx.fillStyle = 'rgba(15,23,42,0.35)';
      ctx.fillRect(sx - tw * 0.28, bodyTopY + th * 0.25, tw * 0.56, th * 0.22);
    }

    // 3D Foreshortened Weapon & Forearm
    if (fallT === 0) {
      const gx = sx + sideSin * w * 0.25 + (facingFront > 0 ? w * 0.1 : -w * 0.1);
      const gy = bodyTopY + th * 0.38;
      const gDir = sideSin >= 0 ? 1 : -1;
      if (App.drawFpsGun2D) {
        const gSc = Math.max(0.14, (w * 0.8) / 72);
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(gDir * gSc * (0.48 + 0.52 * Math.abs(sideSin)), gSc);
        App.drawFpsGun2D(ctx, p.wIdx || 0, p.fpsSkinId || 'classic', false);
        ctx.restore();
      } else {
        const wList = Shared.FPS_WEAPONS || [], gList = Shared.FPS_GRENADES || [];
        const wCol = p.wIdx >= 8 ? ((gList[p.wIdx - 8] || {}).color || '#dc2626') : ((wList[p.wIdx] || {}).color || '#1e293b');
        const gLen = Math.max(5, (0.35 + Math.abs(sideSin) * 0.65) * w * 0.85);
        ctx.fillStyle = wCol; ctx.fillRect(gx, gy, gDir * gLen, Math.max(3, bodyH * 0.11));
        ctx.strokeRect(gx, gy, gDir * gLen, Math.max(3, bodyH * 0.11));
      }
    }

    // 3D Head Sphere + Crescent Shade + Side-rotated Face/Helmet/Bandana
    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.arc(sx, headY, headR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,53,15,0.16)';
    ctx.beginPath(); ctx.arc(sx + headR * 0.22, headY, headR * 0.85, -0.7, 1.8); ctx.fill();
    ctx.beginPath(); ctx.arc(sx, headY, headR, 0, Math.PI * 2); ctx.stroke();

    const eyeOff = sideSin * headR * 0.42;
    if (!opts.hatOff) {
      ctx.fillStyle = isDm ? mainCol : (p.team === 'CT' ? '#1d4ed8' : '#b91c1c');
      if (isDm) {
        ctx.fillRect(sx - headR, headY - headR * 0.48, headR * 2, headR * 0.42);
        ctx.strokeRect(sx - headR, headY - headR * 0.48, headR * 2, headR * 0.42);
      } else if (p.team === 'CT') {
        ctx.beginPath(); ctx.arc(sx, headY - headR * 0.16, headR * 1.06, Math.PI, 0); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillRect(sx - headR, headY - headR * 0.42, headR * 2, headR * 0.45);
        ctx.strokeRect(sx - headR, headY - headR * 0.42, headR * 2, headR * 0.45);
      }
    }
    if (facingFront > -0.15) {
      ctx.fillStyle = p.team === 'CT' && !isDm ? '#38bdf8' : '#0f172a';
      ctx.fillRect(sx + eyeOff - headR * 0.42, headY - headR * 0.1, headR * 0.32, Math.max(1.8, headR * 0.24));
      ctx.fillRect(sx + eyeOff + headR * 0.12, headY - headR * 0.1, headR * 0.32, Math.max(1.8, headR * 0.24));
    }

    if (p.spawnShield) {
      ctx.strokeStyle = 'rgba(56,189,248,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(sx, (yTop + yBot) * 0.5, w * 0.68, (yBot - yTop) * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (!isDm && p.team === cam.team && fallT === 0) {
      const bw = Math.max(24, w * 0.9);
      ctx.fillStyle = '#0f172a'; ctx.fillRect(sx - bw * 0.5, yTop - 10, bw, 4);
      const maxHp = p.team === 'T' && cam.modeId === 'fps_infect' ? 1000 : 100;
      ctx.fillStyle = '#22c55e'; ctx.fillRect(sx - bw * 0.5, yTop - 10, bw * Math.max(0, Math.min(1, p.hp / maxHp)), 4);
    }
    ctx.restore();
  }

  App.draw3DHatchedSoldier = draw3DHatchedSoldier;
})();
