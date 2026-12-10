(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, FPS_GRENADES, tileAt } = Shared;
  const W = FPS_CONST.RENDER_W, H = FPS_CONST.RENDER_H;

  function drawViewmodel(ctx, cam, net) {
    if (cam.scoped || cam.isSpec) return;
    const bobX = Math.sin(net.bobPhase) * 6, bobY = Math.abs(Math.cos(net.bobPhase)) * 5, kick = (cam.recoil || 0) * 28;
    const reloadDrop = net.meHud.reloadLeft > 0 ? Math.sin(net.meHud.reloadLeft * 5) * 18 + 26 : 0;
    const drawDrop = net.meHud.drawCd > 0 ? net.meHud.drawCd * 120 : 0;

    ctx.save();
    ctx.translate(W - 210 + bobX + kick * 0.4, H - 110 + bobY + kick + reloadDrop + drawDrop);
    ctx.rotate(-0.18 + (cam.recoil || 0) * 0.14);
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#0f172a';
    if (cam.wIdx >= 8) {
      const g = FPS_GRENADES[cam.wIdx - 8] || FPS_GRENADES[0];
      ctx.fillStyle = g.color; ctx.beginPath(); ctx.arc(40, -10, 26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(32, -44, 16, 12); ctx.strokeRect(32, -44, 16, 12);
    } else {
      const w = FPS_WEAPONS[cam.wIdx] || FPS_WEAPONS[0];
      ctx.fillStyle = w.color;
      if (w.melee) {
        ctx.fillRect(20, -16, 44, 24); ctx.strokeRect(20, -16, 44, 24);
        ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(-45, -10); ctx.lineTo(20, -18); ctx.lineTo(20, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (w.slot === 'secondary') {
        ctx.fillRect(10, -24, 90, 24); ctx.strokeRect(10, -24, 90, 24);
        ctx.fillRect(62, 0, 22, 36); ctx.strokeRect(62, 0, 22, 36);
      } else if ((w.zoom || 1) > 1) {
        ctx.fillRect(-25, -20, 210, 22); ctx.strokeRect(-25, -20, 210, 22);
        ctx.fillStyle = '#0f172a'; ctx.fillRect(12, -40, 88, 16); ctx.strokeRect(12, -40, 88, 16);
      } else {
        ctx.fillRect(-10, -24, 170, 26); ctx.strokeRect(-10, -24, 170, 26);
        if (w.id === 'm4') { ctx.fillStyle = '#334155'; ctx.fillRect(-52, -21, 42, 16); ctx.strokeRect(-52, -21, 42, 16); }
        else { ctx.fillStyle = '#d97706'; ctx.fillRect(42, 2, 22, 46); ctx.strokeRect(42, 2, 22, 46); }
      }
      if (!w.melee && (cam.recoil || 0) > 0.35) {
        ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-18, -12, 16, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawScopeAndCrosshair(ctx, cam, net, nowPerf) {
    if (cam.scoped) {
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(W / 2, H / 2, 220, 0, Math.PI * 2, true); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke();
    } else if (!cam.isSpec) {
      const gap = 6 + (cam.recoil || 0) * 14;
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(W / 2 - gap - 9, H / 2); ctx.lineTo(W / 2 - gap, H / 2);
      ctx.moveTo(W / 2 + gap, H / 2); ctx.lineTo(W / 2 + gap + 9, H / 2);
      ctx.moveTo(W / 2, H / 2 - gap - 9); ctx.lineTo(W / 2, H / 2 - gap);
      ctx.moveTo(W / 2, H / 2 + gap); ctx.lineTo(W / 2, H / 2 + gap + 9);
      ctx.stroke();
    }
    if (net.meHud.hitMarker > 0) {
      const hs = net.meHud.hitHs;
      ctx.strokeStyle = hs ? '#dc2626' : '#0f172a'; ctx.lineWidth = hs ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 14, H / 2 - 14); ctx.lineTo(W / 2 - 5, H / 2 - 5);
      ctx.moveTo(W / 2 + 14, H / 2 - 14); ctx.lineTo(W / 2 + 5, H / 2 - 5);
      ctx.moveTo(W / 2 - 14, H / 2 + 14); ctx.lineTo(W / 2 - 5, H / 2 + 5);
      ctx.moveTo(W / 2 + 14, H / 2 + 14); ctx.lineTo(W / 2 + 5, H / 2 + 5);
      ctx.stroke();
      if (net.meHud.hitDmg > 0) {
        ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = hs ? '#facc15' : '#ef4444';
        ctx.fillText(hs ? `🎯 HEADSHOT -${net.meHud.hitDmg}` : `-${net.meHud.hitDmg}`, W / 2, H / 2 + 30);
      }
    }
    if (nowPerf < net.meHud.dmgUntil && net.meHud.dmgDir !== null) {
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(net.meHud.dmgDir - cam.yaw - Math.PI / 2);
      ctx.fillStyle = 'rgba(220,38,38,0.68)'; ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(-14, -48); ctx.lineTo(14, -48); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  }

  function drawRadar(ctx, cam, remote, net) {
    const map = net.map;
    if (!map) return;
    const sc = 6, rw = map.cols * sc, rh = map.rows * sc, rs = sc / map.tile;
    ctx.save(); ctx.translate(12, 12);
    ctx.fillStyle = 'rgba(250,247,240,0.88)'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(0, 0, rw, rh); ctx.strokeRect(0, 0, rw, rh);
    for (let gy = 0; gy < map.rows; gy++) {
      for (let gx = 0; gx < map.cols; gx++) {
        const ch = tileAt(map, gx, gy);
        if (ch === '#' || ch === 'C') { ctx.fillStyle = ch === 'C' ? '#475569' : '#1e293b'; ctx.fillRect(gx * sc, gy * sc, sc, sc); }
        else if (ch === 'X') { ctx.fillStyle = '#d97706'; ctx.fillRect(gx * sc + 1, gy * sc + 1, sc - 2, sc - 2); }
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
    ctx.save(); ctx.font = 'bold 14px "Comic Sans MS", sans-serif';
    ctx.fillStyle = 'rgba(250,247,240,0.92)'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(W / 2 - 140, 10, 280, 34); ctx.strokeRect(W / 2 - 140, 10, 280, 34);
    if (net.isGg) {
      const cw = FPS_WEAPONS[cam.wIdx] || FPS_WEAPONS[0];
      const lv = cam.isSpec ? (net.ggLevels.get(cam.idx) ?? net.ggLevel) : net.ggLevel;
      ctx.fillStyle = '#0f172a'; ctx.fillText(`🏆 Ур.${Math.min(8, lv + 1)}/8: ${cw.short} · ${net.map.name}`, W / 2 - 126, 32);
    } else if (net.isFfa) {
      const top = remote.slice().sort((a, b) => b.score - a.score)[0];
      ctx.fillStyle = '#0f172a'; ctx.fillText(`${net.isLoot ? '🎒' : '💀'} ${net.map.name} · 👑 ${top ? top.name.slice(0, 8) : '—'} (${top ? top.score : 0})`, W / 2 - 128, 32);
    } else {
      ctx.fillStyle = '#2563eb'; ctx.fillText(`CT ${net.roundInfo.ctWins}`, W / 2 - 126, 32);
      ctx.fillStyle = '#0f172a'; ctx.fillText(`${net.map.name.slice(0, 7)} R${net.roundInfo.num}`, W / 2 - 48, 32);
      ctx.fillStyle = '#dc2626'; ctx.fillText(`${net.roundInfo.tWins} T`, W / 2 + 78, 32);
    }
    if (net.modeId === 'fps' && net.c4.state === 'planted') {
      ctx.fillStyle = '#dc2626'; ctx.fillRect(W / 2 - 80, 48, 160, 22);
      ctx.fillStyle = '#fff'; ctx.fillText(`💣 C4 (${net.c4.site}): ${Math.ceil(net.c4.bombLeft)}с`, W / 2 - 66, 64);
    }
    if (!cam.isSpec && net.meHud.interactProg > 0) {
      ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(W / 2 - 110, H - 108, 220, 22);
      ctx.fillStyle = '#facc15'; ctx.fillRect(W / 2 - 106, H - 104, 212 * net.meHud.interactProg, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText(cam.team === 'T' ? '💣 СТАВИМ C4...' : '✂️ ОБЕЗВРЕЖИВАЕМ...', W / 2 - 64, H - 93);
    }
    net.killfeed.forEach((k, i) => {
      const y = 16 + i * 24, wn = k.wIdx === 8 ? '💣HE' : ((FPS_WEAPONS[k.wIdx] || {}).short || '🔫');
      ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillRect(W - 266, y, 254, 20);
      ctx.font = 'bold 12px sans-serif'; ctx.fillStyle = net.isFfa ? '#0f172a' : (k.kTeam === 'CT' ? '#2563eb' : '#dc2626');
      ctx.fillText(`${k.kName.slice(0, 9)} [${wn}${k.hs ? '🎯' : ''}] ${k.vName.slice(0, 9)}`, W - 260, y + 14);
    });
    if (nowPerf < net.banner.until) {
      ctx.fillStyle = 'rgba(15,23,42,0.88)'; ctx.fillRect(W / 2 - 190, 82, 380, 32);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 15px sans-serif'; ctx.fillText(net.banner.text, W / 2 - 160, 103);
    }
    if (!cam.isSpec) {
      const pN = net.slots.primary !== null ? FPS_WEAPONS[net.slots.primary].short : '—';
      const sN = net.slots.secondary !== null ? FPS_WEAPONS[net.slots.secondary].short : '—';
      ctx.fillStyle = 'rgba(250,247,240,0.88)'; ctx.fillRect(12, H - 40, 328, 28); ctx.strokeRect(12, H - 40, 328, 28);
      ctx.font = 'bold 11px sans-serif'; ctx.fillStyle = '#0f172a';
      ctx.fillText(`[1]${pN} [2]${sN} [3]Нож · [Q]Брос · 💣${net.nades[0]}💨${net.nades[1]}⚡${net.nades[2]}`, 18, H - 22);
      const near = net.groundItems
        .filter(it => it.kindCode === 0 && FPS_WEAPONS[it.itemIdx] && net.slots[FPS_WEAPONS[it.itemIdx].slot] !== it.itemIdx && Math.hypot(it.x - cam.x, it.y - cam.y) <= FPS_CONST.DROP_PICKUP_R + 12)
        .sort((a, b) => Math.hypot(a.x - cam.x, a.y - cam.y) - Math.hypot(b.x - cam.x, b.y - cam.y))[0];
      if (near && near.kindCode === 0) {
        ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(W / 2 - 125, H - 78, 250, 24);
        ctx.fillStyle = '#fde047'; ctx.font = 'bold 12px sans-serif';
        ctx.fillText(`[E] Взять ${FPS_WEAPONS[near.itemIdx].name}`, W / 2 - 108, H - 62);
      }
    } else {
      ctx.fillStyle = 'rgba(15,23,42,0.84)'; ctx.fillRect(W / 2 - 165, H - 46, 330, 28);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      const msg = net.isFfa && net.meHud.respawnLeft > 0 ? `💀 Убил ${net.killedBy || 'враг'} · Респавн ${net.meHud.respawnLeft.toFixed(1)}с` : `👁 Камера: ${cam.specName} (ЛКМ)`;
      ctx.fillText(msg, W / 2 - 148, H - 27);
    }
    ctx.restore();
  }

  App.drawFpsHud = function (ctx, cam, remote, nowPerf) {
    const net = App.fpsNet;
    if (!net) return;
    drawViewmodel(ctx, cam, net);
    if ((net.inSmokeAlpha || 0) > 0.05) { ctx.fillStyle = `rgba(203,213,225,${net.inSmokeAlpha.toFixed(2)})`; ctx.fillRect(0, 0, W, H); }
    drawScopeAndCrosshair(ctx, cam, net, nowPerf);
    if (!cam.isSpec && net.meHud.flashLeft > 0) { ctx.fillStyle = `rgba(255,253,245,${Math.min(0.95, net.meHud.flashLeft * 0.7).toFixed(2)})`; ctx.fillRect(0, 0, W, H); }
    if (!cam.isSpec && net.meHud.spawnShield) { ctx.strokeStyle = 'rgba(56,189,248,0.65)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6); }
    drawRadar(ctx, cam, remote, net);
    drawTopAndKillfeed(ctx, cam, remote, net, nowPerf);
  };
})();
