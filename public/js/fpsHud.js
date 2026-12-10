(() => {
  'use strict';

  const App = window.PencilApp;
  const { Shared } = App;
  const { FPS_CONST, FPS_WEAPONS, tileAt } = Shared;
  const W = FPS_CONST.RENDER_W;
  const H = FPS_CONST.RENDER_H;

  function drawViewmodel(ctx, cam, net) {
    if (cam.scoped) return;
    const w = FPS_WEAPONS[cam.wIdx] || FPS_WEAPONS[0];
    const bobX = Math.sin(net.bobPhase) * 6;
    const bobY = Math.abs(Math.cos(net.bobPhase)) * 5;
    const kick = (cam.recoil || 0) * 28;
    const reloadDrop = net.meHud.reloadLeft > 0 ? Math.sin(net.meHud.reloadLeft * 5) * 18 + 26 : 0;
    const drawDrop = net.meHud.drawCd > 0 ? net.meHud.drawCd * 120 : 0;
    const bx = W - 210 + bobX + kick * 0.4;
    const by = H - 110 + bobY + kick + reloadDrop + drawDrop;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.18 + (cam.recoil || 0) * 0.14);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0f172a';
    ctx.fillStyle = w.color;
    if (w.idx === 0) {
      ctx.fillRect(-10, -24, 170, 26); ctx.strokeRect(-10, -24, 170, 26);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(42, 2, 22, 46); ctx.strokeRect(42, 2, 22, 46);
    } else if (w.idx === 1) {
      ctx.fillRect(-20, -20, 200, 22); ctx.strokeRect(-20, -20, 200, 22);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(10, -40, 88, 16); ctx.strokeRect(10, -40, 88, 16);
    } else {
      ctx.fillRect(-12, -26, 140, 32); ctx.strokeRect(-12, -26, 140, 32);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(88, -32, 34, 8); ctx.strokeRect(88, -32, 34, 8);
    }
    if ((cam.recoil || 0) > 0.35) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(-18, -12, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawScopeAndCrosshair(ctx, cam, net, nowPerf) {
    if (cam.scoped) {
      ctx.fillStyle = 'rgba(15,23,42,0.86)';
      ctx.beginPath();
      ctx.rect(0, 0, W, H);
      ctx.arc(W / 2, H / 2, 220, 0, Math.PI * 2, true);
      ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2);
      ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H);
      ctx.stroke();
      return;
    }

    const gap = 6 + (cam.recoil || 0) * 14;
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - gap - 9, H / 2); ctx.lineTo(W / 2 - gap, H / 2);
    ctx.moveTo(W / 2 + gap, H / 2); ctx.lineTo(W / 2 + gap + 9, H / 2);
    ctx.moveTo(W / 2, H / 2 - gap - 9); ctx.lineTo(W / 2, H / 2 - gap);
    ctx.moveTo(W / 2, H / 2 + gap); ctx.lineTo(W / 2, H / 2 + gap + 9);
    ctx.stroke();

    if (net.meHud.hitMarker > 0) {
      ctx.strokeStyle = net.meHud.hitHs ? '#dc2626' : '#0f172a';
      ctx.lineWidth = net.meHud.hitHs ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 12, H / 2 - 12); ctx.lineTo(W / 2 - 5, H / 2 - 5);
      ctx.moveTo(W / 2 + 12, H / 2 - 12); ctx.lineTo(W / 2 + 5, H / 2 - 5);
      ctx.moveTo(W / 2 - 12, H / 2 + 12); ctx.lineTo(W / 2 - 5, H / 2 + 5);
      ctx.moveTo(W / 2 + 12, H / 2 + 12); ctx.lineTo(W / 2 + 5, H / 2 + 5);
      ctx.stroke();
    }

    if (nowPerf < net.meHud.dmgUntil && net.meHud.dmgDir !== null) {
      const rel = net.meHud.dmgDir - cam.yaw;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(rel - Math.PI / 2);
      ctx.fillStyle = 'rgba(220,38,38,0.65)';
      ctx.beginPath();
      ctx.moveTo(0, -68); ctx.lineTo(-14, -48); ctx.lineTo(14, -48); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRadar(ctx, cam, remote, net) {
    const map = net.map;
    if (!map) return;
    const sc = 6;
    const rw = map.cols * sc;
    const rh = map.rows * sc;
    ctx.save();
    ctx.translate(12, 12);
    ctx.fillStyle = 'rgba(250,247,240,0.88)';
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(0, 0, rw, rh); ctx.strokeRect(0, 0, rw, rh);

    for (let gy = 0; gy < map.rows; gy++) {
      for (let gx = 0; gx < map.cols; gx++) {
        const ch = tileAt(map, gx, gy);
        if (ch === '#' || ch === 'C') {
          ctx.fillStyle = ch === 'C' ? '#475569' : '#1e293b';
          ctx.fillRect(gx * sc, gy * sc, sc, sc);
        } else if (ch === 'X') {
          ctx.fillStyle = '#d97706';
          ctx.fillRect(gx * sc + 1, gy * sc + 1, sc - 2, sc - 2);
        } else if (ch === '1' || ch === '2') {
          ctx.fillStyle = 'rgba(239,68,68,0.22)';
          ctx.fillRect(gx * sc, gy * sc, sc, sc);
        }
      }
    }

    const rScale = sc / map.tile;
    ctx.font = 'bold 9px sans-serif';
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('A', map.sites.A.x * rScale - 3, map.sites.A.y * rScale + 3);
    ctx.fillText('B', map.sites.B.x * rScale - 3, map.sites.B.y * rScale + 3);

    for (const p of remote) {
      if (!p.alive) continue;
      const isAlly = p.team === cam.team;
      if (!isAlly && Math.hypot(p.x - cam.x, p.y - cam.y) > 420) continue;
      ctx.fillStyle = p.team === 'CT' ? '#2563eb' : '#dc2626';
      ctx.beginPath(); ctx.arc(p.x * rScale, p.y * rScale, isAlly ? 3.2 : 2.8, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(cam.x * rScale, cam.y * rScale, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cam.x * rScale, cam.y * rScale);
    ctx.lineTo(cam.x * rScale + Math.cos(cam.yaw) * 11, cam.y * rScale + Math.sin(cam.yaw) * 11);
    ctx.stroke();

    if (net.c4.state !== 'carried') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(net.c4.x * rScale - 2.5, net.c4.y * rScale - 2.5, 5, 5);
    }
    ctx.restore();
  }

  function drawTopAndKillfeed(ctx, cam, net, nowPerf) {
    ctx.save();
    ctx.font = 'bold 14px "Comic Sans MS", sans-serif';
    ctx.fillStyle = 'rgba(250,247,240,0.9)';
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
    ctx.fillRect(W / 2 - 112, 10, 224, 34); ctx.strokeRect(W / 2 - 112, 10, 224, 34);
    ctx.fillStyle = '#2563eb'; ctx.fillText(`CT ${net.roundInfo.ctWins}`, W / 2 - 96, 32);
    ctx.fillStyle = '#0f172a'; ctx.fillText(`R${net.roundInfo.num}`, W / 2 - 14, 32);
    ctx.fillStyle = '#dc2626'; ctx.fillText(`${net.roundInfo.tWins} T`, W / 2 + 44, 32);

    if (net.c4.state === 'planted') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(W / 2 - 80, 48, 160, 22);
      ctx.fillStyle = '#fff';
      ctx.fillText(`💣 C4 (${net.c4.site}): ${Math.ceil(net.c4.bombLeft)}с`, W / 2 - 66, 64);
    }

    if (net.meHud.interactProg > 0) {
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      ctx.fillRect(W / 2 - 110, H - 108, 220, 22);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(W / 2 - 106, H - 104, 212 * net.meHud.interactProg, 14);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif';
      ctx.fillText(cam.team === 'T' ? '💣 СТАВИМ C4...' : '✂️ ОБЕЗВРЕЖИВАЕМ...', W / 2 - 64, H - 93);
    }

    net.killfeed.forEach((k, i) => {
      const y = 16 + i * 24;
      ctx.fillStyle = 'rgba(255,255,255,0.86)';
      ctx.fillRect(W - 262, y, 250, 20);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillStyle = k.kTeam === 'CT' ? '#2563eb' : '#dc2626';
      ctx.fillText(`${k.kName.slice(0, 9)} [${FPS_WEAPONS[k.wIdx].short}${k.hs ? '🎯' : ''}] ${k.vName.slice(0, 9)}`, W - 256, y + 14);
    });

    if (nowPerf < net.banner.until) {
      ctx.fillStyle = 'rgba(15,23,42,0.88)';
      ctx.fillRect(W / 2 - 180, 82, 360, 32);
      ctx.fillStyle = '#fde047'; ctx.font = 'bold 16px sans-serif';
      ctx.fillText(net.banner.text, W / 2 - 140, 104);
    }
    if (cam.isSpec) {
      ctx.fillStyle = 'rgba(15,23,42,0.8)';
      ctx.fillRect(W / 2 - 130, H - 44, 260, 26);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`👁 Камера: ${cam.specName} (ЛКМ сменить)`, W / 2 - 115, H - 26);
    }
    ctx.restore();
  }

  App.drawFpsHud = function (ctx, cam, remote, nowPerf) {
    const net = App.fpsNet;
    if (!net) return;
    drawViewmodel(ctx, cam, net);
    drawScopeAndCrosshair(ctx, cam, net, nowPerf);
    drawRadar(ctx, cam, remote, net);
    drawTopAndKillfeed(ctx, cam, net, nowPerf);
  };
})();
