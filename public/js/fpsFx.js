(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared, SoundFX } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_GRENADES } = Shared;
  const W = FPS_CONST.RENDER_W;
  const H = FPS_CONST.RENDER_H;

  const fx = { impacts: [], corpses: [], bursts: [], blasts: [], hitNumbers: [] };

  function resetFx() {
    fx.impacts = []; fx.corpses = []; fx.bursts = []; fx.blasts = []; fx.hitNumbers = [];
  }

  function stepFx(dt) {
    for (let i = fx.impacts.length - 1; i >= 0; i--) if ((fx.impacts[i].life -= dt) <= 0) fx.impacts.splice(i, 1);
    for (let i = fx.hitNumbers.length - 1; i >= 0; i--) {
      fx.hitNumbers[i].life -= dt; fx.hitNumbers[i].z += dt * 26;
      if (fx.hitNumbers[i].life <= 0) fx.hitNumbers.splice(i, 1);
    }
    for (let i = fx.blasts.length - 1; i >= 0; i--) if ((fx.blasts[i].life -= dt) <= 0) fx.blasts.splice(i, 1);
    for (let i = fx.bursts.length - 1; i >= 0; i--) {
      const b = fx.bursts[i];
      b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= 290 * dt;
      if (b.life <= 0) fx.bursts.splice(i, 1);
    }
    for (let i = fx.corpses.length - 1; i >= 0; i--) {
      const c = fx.corpses[i];
      c.fallT = Math.min(1, c.fallT + dt * 2.8);
      if ((c.life -= dt) <= 0) fx.corpses.splice(i, 1);
    }
  }

  function addImpact(ex, ey, ez, code, dmg) {
    fx.impacts.push({ x: ex, y: ey, z: ez, code, life: code >= 2 ? 0.45 : 0.75, maxLife: code >= 2 ? 0.45 : 0.75 });
    if (dmg > 0) {
      fx.hitNumbers.push({ x: ex, y: ey, z: ez + 8, dmg, hs: code === 3, life: 0.75 });
    }
    const cnt = code >= 2 ? 6 : 3;
    for (let i = 0; i < cnt; i++) {
      fx.bursts.push({
        x: ex, y: ey, z: ez,
        vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, vz: 40 + Math.random() * 110,
        col: code === 3 ? '#facc15' : (code === 2 ? '#ef4444' : '#334155'), life: 0.38
      });
    }
  }

  function addKillDeathFx(victim, meta, hs) {
    if (!victim) return;
    fx.corpses.push({
      x: victim.x, y: victim.y, z: victim.z || 0, yaw: victim.yaw || 0,
      team: (meta && meta.team) || victim.team || 'T', color: (meta && meta.color) || victim.color || '#dc2626',
      crouch: victim.crouch, wIdx: victim.wIdx || 0, hs, hatOff: hs,
      fallDir: Math.random() < 0.5 ? -1 : 1, fallT: 0.05, life: 4.5
    });
    const cnt = hs ? 14 : 9;
    for (let i = 0; i < cnt; i++) {
      const a = (Math.PI * 2 * i) / cnt + Math.random() * 0.4;
      const spd = 70 + Math.random() * 150;
      fx.bursts.push({
        x: victim.x, y: victim.y, z: (victim.z || 0) + (hs ? 42 : 28),
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 80 + Math.random() * 140,
        col: hs && i % 2 === 0 ? '#facc15' : '#dc2626', life: 0.65
      });
    }
  }

  function addNadeDetonation(kind, x, y, z) {
    fx.blasts.push({ kind, x, y, z, life: kind === 4 ? 0.55 : 0.42, maxLife: kind === 4 ? 0.55 : 0.42 });
    if (kind === 4) {
      if (SoundFX.fpsExplosion) SoundFX.fpsExplosion();
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, spd = 90 + Math.random() * 190;
        fx.bursts.push({ x, y, z: z + 6, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, vz: 100 + Math.random() * 180, col: i % 2 ? '#f97316' : '#0f172a', life: 0.55 });
      }
    } else if (kind === 5 && SoundFX.fpsSmoke) SoundFX.fpsSmoke();
    else if (kind === 6 && SoundFX.fpsFlash) SoundFX.fpsFlash();
  }

  function projectWorld(wx, wy, wz, cam, horizon, projDist) {
    const dx = wx - cam.x, dy = wy - cam.y;
    const fwd = dx * Math.cos(cam.yaw) + dy * Math.sin(cam.yaw);
    if (fwd < 14) return null;
    const right = -dx * Math.sin(cam.yaw) + dy * Math.cos(cam.yaw);
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    return { x: W * 0.5 + (right / fwd) * projDist, y: horizon - ((wz - eyeZ) / fwd) * projDist, fwd };
  }

  function drawSmokeCloud(ctx, s, cam, sx, fwd, horizon, projDist) {
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const baseY = horizon + (eyeZ / fwd) * projDist;
    const r = Math.max(16, (s.r * 0.72 / fwd) * projDist);
    const puffs = [[0, -r * 0.45, 0.95], [-r * 0.52, -r * 0.28, 0.72], [r * 0.52, -r * 0.25, 0.75], [0, -r * 0.85, 0.72]];
    ctx.save();
    ctx.globalAlpha = Math.min(0.92, (s.life || 2) * 0.65);
    for (const [ox, oy, sr] of puffs) {
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx + ox, baseY + oy, r * sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function overlayVisible(bufs, ci, py, fwd, tol) {
    if (App.isFpsPointVisible) return App.isFpsPointVisible(bufs, ci, py, fwd, tol);
    const w = bufs.wallDistBuf || bufs;
    return ci >= 0 && ci < w.length && fwd <= w[ci] + tol;
  }

  function drawSmall3DOverlays(ctx, cam, horizon, projDist, bufs, legacyStrip) {
    const strip = (bufs && bufs.STRIP) || legacyStrip || 2;
    const b = bufs && bufs.wallDistBuf ? bufs : { wallDistBuf: bufs, STRIP: strip, RAYS: (bufs && bufs.length) || 0 };
    for (const im of fx.impacts) {
      const p = projectWorld(im.x, im.y, im.z, cam, horizon, projDist);
      if (!p || !overlayVisible(b, Math.floor(p.x / strip), p.y, p.fwd, 10)) continue;
      const sz = Math.max(4, Math.min(18, (2200 / p.fwd)));
      ctx.save();
      ctx.globalAlpha = im.life / im.maxLife;
      ctx.strokeStyle = im.code === 3 ? '#facc15' : (im.code === 2 ? '#dc2626' : '#0f172a');
      ctx.lineWidth = im.code >= 2 ? 2.8 : 1.8;
      ctx.beginPath();
      ctx.moveTo(p.x - sz, p.y - sz); ctx.lineTo(p.x + sz, p.y + sz);
      ctx.moveTo(p.x + sz, p.y - sz); ctx.lineTo(p.x - sz, p.y + sz);
      ctx.stroke();
      ctx.restore();
    }
    for (const br of fx.bursts) {
      const p = projectWorld(br.x, br.y, br.z, cam, horizon, projDist);
      if (!p || !overlayVisible(b, Math.floor(p.x / strip), p.y, p.fwd, 0)) continue;
      ctx.fillStyle = br.col;
      ctx.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
    }
    for (const bl of fx.blasts) {
      const p = projectWorld(bl.x, bl.y, bl.z + 18, cam, horizon, projDist);
      if (!p || !overlayVisible(b, Math.floor(p.x / strip), p.y, p.fwd, 16)) continue;
      const pr = 1 - bl.life / bl.maxLife;
      const rad = Math.max(16, ((60 + pr * 170) / p.fwd) * projDist);
      ctx.save(); ctx.globalAlpha = bl.life / bl.maxLife;
      ctx.fillStyle = bl.kind === 4 ? '#f97316' : '#fef08a';
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    for (const hn of fx.hitNumbers) {
      const p = projectWorld(hn.x, hn.y, hn.z, cam, horizon, projDist);
      if (!p || !overlayVisible(b, Math.floor(p.x / strip), p.y, p.fwd, 12)) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, hn.life * 1.6);
      ctx.font = hn.hs ? 'bold 18px sans-serif' : 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
      const txt = hn.hs ? ` -${hn.dmg}!` : `-${hn.dmg}`;
      ctx.strokeText(txt, p.x, p.y);
      ctx.fillStyle = hn.hs ? '#facc15' : '#ef4444';
      ctx.fillText(txt, p.x, p.y);
      ctx.restore();
    }
  }

  function drawGrenadeSprite(ctx, g, cam, sx, fwd, horizon, projDist) {
    const spec = FPS_GRENADES[g.typeIdx] || FPS_GRENADES[0];
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const py = horizon - ((g.z - eyeZ) / fwd) * projDist;
    const r = Math.max(4, (7 / fwd) * projDist);
    ctx.fillStyle = spec.color; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(sx, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function drawGroundItem3D(ctx, it, cam, sx, fwd, horizon, projDist, nowPerf) {
    const eyeZ = (cam.z || 0) + (cam.crouch ? FPS_CONST.CROUCH_EYE_H : FPS_CONST.EYE_H);
    const bob = Math.sin(nowPerf * 0.005 + it.id) * 2.5;
    const groundZ = Math.max(0, (it.z || 0) - 4);
    const yBot = horizon + ((eyeZ - groundZ) / fwd) * projDist;
    const py = horizon - ((it.z + bob - eyeZ) / fwd) * projDist;
    const sz = Math.max(8, (20 / fwd) * projDist);

    ctx.fillStyle = 'rgba(15,23,42,0.28)';
    ctx.beginPath(); ctx.ellipse(sx, yBot, sz * 0.72, Math.max(2.5, sz * 0.22), 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = '#0f172a';
    let label = '';
    if (it.kindCode === 0) {
      const sp = (FPS_WEAPONS && FPS_WEAPONS[it.itemIdx]) || FPS_WEAPONS[1];
      if (App.drawFpsGun2D) {
        const gSc = Math.max(0.18, sz / 34);
        ctx.save();
        ctx.translate(sx, py - sz * 0.12);
        ctx.rotate(Math.sin(nowPerf * 0.002 + it.id) * 0.14 - 0.12);
        ctx.scale(gSc, gSc);
        App.drawFpsGun2D(ctx, it.itemIdx, it.skinIdx || 0, true);
        ctx.restore();
      } else {
        ctx.fillStyle = sp.color || '#475569';
        ctx.beginPath();
        ctx.moveTo(sx - sz * 0.9, py - sz * 0.08); ctx.lineTo(sx - sz * 0.25, py - sz * 0.26);
        ctx.lineTo(sx + sz * 0.92, py - sz * 0.26); ctx.lineTo(sx + sz * 0.92, py - sz * 0.12);
        ctx.lineTo(sx + sz * 0.24, py - sz * 0.08); ctx.lineTo(sx + sz * 0.34, py + sz * 0.26);
        ctx.lineTo(sx + sz * 0.14, py + sz * 0.28); ctx.lineTo(sx - sz * 0.2, py + sz * 0.04);
        ctx.lineTo(sx - sz * 0.48, py + sz * 0.24); ctx.lineTo(sx - sz * 0.9, py + sz * 0.14);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      label = `${sp.short} [${it.ammo}]`;
    } else if (it.kindCode === 1) {
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.moveTo(sx - sz * 0.38, py - sz * 0.56); ctx.lineTo(sx - sz * 0.16, py - sz * 0.56);
      ctx.quadraticCurveTo(sx, py - sz * 0.32, sx + sz * 0.16, py - sz * 0.56);
      ctx.lineTo(sx + sz * 0.38, py - sz * 0.56); ctx.lineTo(sx + sz * 0.52, py - sz * 0.18);
      ctx.lineTo(sx + sz * 0.42, py + sz * 0.24); ctx.lineTo(sx - sz * 0.42, py + sz * 0.24);
      ctx.lineTo(sx - sz * 0.52, py - sz * 0.18); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(sx - sz * 0.22, py - sz * 0.22); ctx.lineTo(sx + sz * 0.22, py - sz * 0.22);
      ctx.lineTo(sx + sz * 0.18, py + sz * 0.1); ctx.lineTo(sx - sz * 0.18, py + sz * 0.1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      label = `[Щит] +${it.ammo}`;
    } else if (it.kindCode === 2) {
      ctx.beginPath(); ctx.arc(sx, py - sz * 0.46, sz * 0.16, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(sx - sz * 0.46, py - sz * 0.36); ctx.lineTo(sx - sz * 0.26, py - sz * 0.48);
      ctx.lineTo(sx + sz * 0.5, py - sz * 0.48); ctx.lineTo(sx + sz * 0.34, py - sz * 0.36);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(sx + sz * 0.34, py - sz * 0.36); ctx.lineTo(sx + sz * 0.5, py - sz * 0.48);
      ctx.lineTo(sx + sz * 0.5, py + sz * 0.08); ctx.lineTo(sx + sz * 0.34, py + sz * 0.22);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx - sz * 0.46, py - sz * 0.36, sz * 0.8, sz * 0.58);
      ctx.strokeRect(sx - sz * 0.46, py - sz * 0.36, sz * 0.8, sz * 0.58);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(sx - sz * 0.24, py - sz * 0.14, sz * 0.36, sz * 0.12);
      ctx.fillRect(sx - sz * 0.12, py - sz * 0.26, sz * 0.12, sz * 0.36);
      label = `+HP +${it.ammo}`;
    } else {
      const gSpec = FPS_GRENADES[it.itemIdx] || FPS_GRENADES[0];
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx - sz * 0.08, py - sz * 0.56, sz * 0.16, sz * 0.14);
      ctx.strokeRect(sx - sz * 0.08, py - sz * 0.56, sz * 0.16, sz * 0.14);
      ctx.beginPath(); ctx.arc(sx + sz * 0.16, py - sz * 0.52, sz * 0.11, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = gSpec.color;
      ctx.beginPath(); ctx.ellipse(sx, py - sz * 0.16, sz * 0.26, sz * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      label = gSpec.icon;
    }
    if (fwd < 220 && label) {
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a'; ctx.fillText(label, sx, py - sz * 0.72);
    }
  }

  App.fpsFx = Object.assign(fx, { resetFx, stepFx, addImpact, addKillDeathFx, addNadeDetonation, drawSmokeCloud, drawSmall3DOverlays, drawGrenadeSprite, drawGroundItem3D });
})();
