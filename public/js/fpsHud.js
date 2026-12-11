(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, tileAt } = Shared;
  const W = FPS_CONST.RENDER_W, H = FPS_CONST.RENDER_H;

  function drawScopeAndCrosshair(ctx, cam, net, nowPerf) {
    ctx.save();
    if (cam.scoped) {
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, 220, 0, Math.PI * 2, true); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    } else if (!cam.isSpec) {
      const cw = FPS_WEAPONS[cam.wIdx] || {};
      const pr = net.localPred;
      const moving = App.keys && (App.keys.has('KeyW') || App.keys.has('KeyS') || App.keys.has('KeyA') || App.keys.has('KeyD'));
      const mvAdd = moving ? (cw.moveSpread || 0.02) * 180 : 0;
      const airAdd = pr && !pr.onGround ? 14 : 0;
      const crouchK = pr && pr.crouch ? 0.65 : 1;
      const spreadGap = ((cw.spread || 0.015) * 240 + (net.sprayStep || 0) * 1.35 + (cam.recoil || 0) * 14 + Math.abs(net.camKickPitch || 0) * 90 + mvAdd + airAdd) * crouchK;
      const gap = Math.max(4, Math.min(38, spreadGap));
      ctx.strokeStyle = '#fffdf5'; ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - gap - 8, H / 2); ctx.lineTo(W / 2 - gap, H / 2);
      ctx.moveTo(W / 2 + gap, H / 2); ctx.lineTo(W / 2 + gap + 8, H / 2);
      ctx.moveTo(W / 2, H / 2 - gap - 8); ctx.lineTo(W / 2, H / 2 - gap);
      ctx.moveTo(W / 2, H / 2 + gap); ctx.lineTo(W / 2, H / 2 + gap + 8);
      ctx.stroke();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (net.meHud.hitMarker > 0) {
      const hs = net.meHud.hitHs;
      const hm = 5 + (net.meHud.hitMarker / 0.25) * 4;
      ctx.strokeStyle = hs ? '#dc2626' : '#0f172a'; ctx.lineWidth = hs ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 14, H / 2 - 14); ctx.lineTo(W / 2 - hm, H / 2 - hm);
      ctx.moveTo(W / 2 + 14, H / 2 - 14); ctx.lineTo(W / 2 + hm, H / 2 - hm);
      ctx.moveTo(W / 2 - 14, H / 2 + 14); ctx.lineTo(W / 2 - hm, H / 2 + hm);
      ctx.moveTo(W / 2 + 14, H / 2 + 14); ctx.lineTo(W / 2 + hm, H / 2 + hm);
      ctx.stroke();
      if (net.meHud.hitDmg > 0) {
        ctx.font = 'bold 14px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = hs ? '#facc15' : '#ef4444';
        ctx.fillText(hs ? `В ГОЛОВУ -${net.meHud.hitDmg}` : `-${net.meHud.hitDmg}`, W / 2, H / 2 + 30);
      }
    }
    if (nowPerf < net.meHud.dmgUntil && net.meHud.dmgDir !== null) {
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(net.meHud.dmgDir - cam.yaw - Math.PI / 2);
      ctx.fillStyle = 'rgba(220,38,38,0.68)'; ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(-14, -48); ctx.lineTo(14, -48); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }

  function drawRadar(ctx, cam, remote, net) {
    const map = net.map;
    if (!map) return;
    const sc = 6, rw = map.cols * sc, rh = map.rows * sc, rs = sc / map.tile;
    ctx.save(); ctx.translate(12, 12); ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(250,247,240,0.88)'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(0, 0, rw, rh); ctx.strokeRect(0, 0, rw, rh);
    for (let gy = 0; gy < map.rows; gy++) {
      for (let gx = 0; gx < map.cols; gx++) {
        const ch = tileAt(map, gx, gy);
        if (ch === '#' || ch === '^') { ctx.fillStyle = ch === '^' ? '#0f172a' : '#334155'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (ch === 'C') { ctx.fillStyle = (map.palette && map.palette.pillarBg) || '#475569'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (ch === 'D') { ctx.fillStyle = (map.palette && map.palette.doorBg) || '#7c4a21'; ctx.fillRect(gx * sc + 1, gy * sc, sc - 2, sc); }
        else if (ch === 'A') { ctx.fillStyle = 'rgba(100,116,139,0.34)'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (ch === 'B' || ch === 'X') { ctx.fillStyle = ch === 'B' ? '#b45309' : '#d97706'; ctx.fillRect(gx * sc + 1, gy * sc + 1, sc - 2, sc - 2); }
        else if (ch === 'W') { ctx.fillStyle = '#64748b'; ctx.fillRect(gx * sc + 1, gy * sc + 1, sc - 2, sc - 2); }
        else if (ch === 'H') { ctx.fillStyle = 'rgba(148,163,184,0.52)'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (ch === '=') { ctx.fillStyle = 'rgba(217,119,6,0.44)'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (net.modeId === 'fps' && (ch === '1' || ch === '2')) { ctx.fillStyle = 'rgba(239,68,68,0.22)'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
      }
    }
    if (net.modeId === 'fps') {
      ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#b91c1c';
      ctx.fillText('A', map.sites.A.x * rs - 3, map.sites.A.y * rs + 3);
      ctx.fillText('B', map.sites.B.x * rs - 3, map.sites.B.y * rs + 3);
      if (net.c4.state !== 'carried' && net.c4.state !== 'none') { ctx.fillStyle = '#facc15'; ctx.fillRect(net.c4.x * rs - 2.5, net.c4.y * rs - 2.5, 5, 5); }
    } else if (net.isLoot) {
      ctx.fillStyle = '#eab308';
      for (const dr of net.groundItems) ctx.fillRect(dr.x * rs - 1.5, dr.y * rs - 1.5, 3, 3);
    }
    for (const p of remote) {
      if (!p.alive) continue;
      const isAlly = !net.isFfa && p.team === cam.team;
      if (!isAlly && Math.hypot(p.x - cam.x, p.y - cam.y) > 400) continue;
      ctx.fillStyle = net.isFfa ? (p.color || '#dc2626') : (p.team === 'CT' ? '#2563eb' : '#dc2626');
      ctx.beginPath(); ctx.arc(p.x * rs, p.y * rs, isAlly ? 3.2 : 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(cam.x * rs, cam.y * rs, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cam.x * rs, cam.y * rs); ctx.lineTo(cam.x * rs + Math.cos(cam.yaw) * 11, cam.y * rs + Math.sin(cam.yaw) * 11); ctx.stroke();
    ctx.restore();
  }

  function drawTopAndKillfeed(ctx, cam, remote, net, nowPerf) {
    ctx.save(); ctx.textAlign = 'left'; ctx.font = 'bold 14px "Comic Sans MS", sans-serif';
    ctx.fillStyle = 'rgba(250,247,240,0.92)'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(W / 2 - 140, 10, 280, 34); ctx.strokeRect(W / 2 - 140, 10, 280, 34);
    if (net.isGg) {
      const cw = FPS_WEAPONS[cam.wIdx] || FPS_WEAPONS[0];
      const lv = cam.isSpec ? (net.ggLevels.get(cam.idx) ?? net.ggLevel) : net.ggLevel;
      ctx.fillStyle = '#0f172a'; ctx.fillText(`Ур.${Math.min(8, lv + 1)}/8: ${cw.short} · ${net.map.name}`, W / 2 - 126, 32);
    } else if (net.isFfa) {
      const top = remote.slice().sort((a, b) => b.score - a.score)[0];
      ctx.fillStyle = '#0f172a'; ctx.fillText(`${net.isLoot ? 'ЛУТ' : 'DM'} · ${net.map.name} · ${top ? top.name.slice(0, 8) : '—'} (${top ? top.score : 0})`, W / 2 - 128, 32);
    } else if (net.isInfect) {
      const zCnt = remote.filter(p => p.alive && p.team === 'T').length;
      const hCnt = remote.filter(p => p.alive && p.team === 'CT').length;
      ctx.fillStyle = '#2563eb'; ctx.fillText(`Выж ${hCnt}`, W / 2 - 126, 32);
      ctx.fillStyle = '#0f172a'; ctx.fillText(`Вирус ${net.map.name.slice(0, 6)}`, W / 2 - 48, 32);
      ctx.fillStyle = '#7e22ce'; ctx.fillText(`${zCnt} Зомби`, W / 2 + 64, 32);
    } else {
      ctx.fillStyle = '#2563eb'; ctx.fillText(`CT ${net.roundInfo.ctWins}`, W / 2 - 126, 32);
      ctx.fillStyle = '#0f172a'; ctx.fillText(`${net.map.name.slice(0, 7)} R${net.roundInfo.num}`, W / 2 - 48, 32);
      ctx.fillStyle = '#dc2626'; ctx.fillText(`${net.roundInfo.tWins} T`, W / 2 + 78, 32);
    }
    if (net.modeId === 'fps' && net.c4.state === 'planted') {
      ctx.fillStyle = '#dc2626'; ctx.fillRect(W / 2 - 80, 48, 160, 22);
      ctx.fillStyle = '#fff'; ctx.fillText(`C4 (${net.c4.site}): ${Math.ceil(net.c4.bombLeft)}с`, W / 2 - 58, 64);
    }
    if (!cam.isSpec && net.meHud.interactProg > 0) {
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(W / 2 - 110, H - 108, 220, 22);
      ctx.fillStyle = '#facc15'; ctx.fillRect(W / 2 - 106, H - 104, 212 * net.meHud.interactProg, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px "Comic Sans MS", sans-serif';
      ctx.fillText(cam.team === 'T' ? 'СТАВИМ C4...' : 'ОБЕЗВРЕЖИВАЕМ...', W / 2 - 64, H - 93);
    }
    net.killfeed.forEach((k, i) => {
      const y = 16 + i * 24, wn = k.wIdx === 8 ? 'HE' : ((FPS_WEAPONS[k.wIdx] || {}).short || 'КИЛЛ');
      ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillRect(W - 266, y, 254, 20);
      ctx.font = 'bold 12px "Comic Sans MS", sans-serif'; ctx.fillStyle = net.isFfa ? '#0f172a' : (k.kTeam === 'CT' ? '#2563eb' : '#dc2626');
      ctx.fillText(`${k.kName.slice(0, 9)} [${wn}${k.hs ? ' HS' : ''}] ${k.vName.slice(0, 9)}`, W - 260, y + 14);
    });
    if (nowPerf < net.banner.until) {
      ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(W / 2 - 190, 82, 380, 32);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 15px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center'; ctx.fillText(net.banner.text, W / 2, 103); ctx.textAlign = 'left';
    }
    if (net.killBanner && nowPerf < net.killBanner.until) {
      ctx.fillStyle = net.killBanner.hs ? 'rgba(185,28,28,0.9)' : 'rgba(15,23,42,0.85)';
      ctx.fillRect(W / 2 - 120, H - 142, 240, 26); ctx.strokeStyle = '#fff'; ctx.strokeRect(W / 2 - 120, H - 142, 240, 26);
      ctx.fillStyle = net.killBanner.hs ? '#fde047' : '#fff'; ctx.font = 'bold 13px "Comic Sans MS", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(net.killBanner.text, W / 2, H - 124); ctx.textAlign = 'left';
    }
    if (!cam.isSpec) {
      const pN = net.slots.primary !== null ? FPS_WEAPONS[net.slots.primary].short : '—';
      const sN = net.slots.secondary !== null ? FPS_WEAPONS[net.slots.secondary].short : '—';
      const hint = `[1]${pN} [2]${sN} [3]Нож · [Q]Брос [R]Перезар. [T]Скин · HE:${net.nades[0]} Дым:${net.nades[1]} Флеш:${net.nades[2]}`;
      ctx.font = 'bold 11px "Comic Sans MS", sans-serif';
      const mw = (ctx.measureText && ctx.measureText(hint)) ? (ctx.measureText(hint).width || 0) : 0;
      const hintW = Math.max(350, Math.ceil(mw) + 16);
      ctx.fillStyle = 'rgba(250,247,240,0.88)'; ctx.fillRect(12, H - 40, hintW, 28); ctx.strokeRect(12, H - 40, hintW, 28);
      ctx.fillStyle = '#0f172a'; ctx.fillText(hint, 18, H - 22);
      const near = net.groundItems
        .filter(it => it.kindCode === 0 && FPS_WEAPONS[it.itemIdx] && net.slots[FPS_WEAPONS[it.itemIdx].slot] !== it.itemIdx && Math.hypot(it.x - cam.x, it.y - cam.y) <= FPS_CONST.DROP_PICKUP_R + 12)
        .sort((a, b) => Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y))[0];
      if (near && near.kindCode === 0) {
        ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(W / 2 - 125, H - 78, 250, 24);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px "Comic Sans MS", sans-serif';
        ctx.fillText(`[E] Взять ${FPS_WEAPONS[near.itemIdx].name}`, W / 2 - 108, H - 62);
      }
    } else {
      ctx.fillStyle = 'rgba(15,23,42,0.84)'; ctx.fillRect(W / 2 - 165, H - 46, 330, 28);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px "Comic Sans MS", sans-serif';
      const msg = (net.isFfa || net.isInfect) && net.meHud.respawnLeft > 0 ? `Убил ${net.killedBy || 'враг'} · Респавн ${net.meHud.respawnLeft.toFixed(1)}с` : `Камера: ${cam.specName} (ЛКМ)`;
      ctx.fillText(msg, W / 2 - 148, H - 27);
    }
    ctx.restore();
  }

  App.drawFpsHud = function (ctx, cam, remote, nowPerf) {
    const net = App.fpsNet;
    if (!net) return;
    if (!(App.threeFps && App.threeFps.viewmodelActive && App.threeFps.viewmodelActive()) && App.drawFpsViewmodel) {
      App.drawFpsViewmodel(ctx, cam, net);
    }
    if ((net.inSmokeAlpha || 0) > 0.05) { ctx.fillStyle = `rgba(203,213,225,${net.inSmokeAlpha.toFixed(2)})`; ctx.fillRect(0, 0, W, H); }
    drawScopeAndCrosshair(ctx, cam, net, nowPerf);
    if (!cam.isSpec && net.meHud.flashLeft > 0) { ctx.fillStyle = `rgba(255,253,245,${Math.min(0.95, net.meHud.flashLeft * 0.7).toFixed(2)})`; ctx.fillRect(0, 0, W, H); }
    if (!cam.isSpec && net.meHud.spawnShield) { ctx.strokeStyle = 'rgba(56,189,248,0.65)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); }
    drawRadar(ctx, cam, remote, net);
    drawTopAndKillfeed(ctx, cam, remote, net, nowPerf);
  };
})();
