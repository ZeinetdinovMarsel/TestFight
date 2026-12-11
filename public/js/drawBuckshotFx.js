(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx } = App;
  const INK = '#261e30';

  const bFx = { seq: -1, recoil: 0, flashT: 0, shells: [], pellets: [], pops: [] };

  function triggerShotFx(snap) {
    const la = snap && snap.lastAction;
    if (!la) return;
    bFx.recoil = la.kind === 'shot' ? (la.sawed ? 22 : 14) : 6;
    bFx.flashT = la.kind === 'shot' ? 0.36 : 0.22;
    const isLive = la.result === 'live';
    bFx.shells.push({
      x: 560, y: 355, vx: (Math.random() - 0.5) * 140, vy: -110 - Math.random() * 60,
      rot: 0, vrot: (Math.random() - 0.5) * 18, live: isLive, t: 1.35
    });
    const tgt = (snap.players || []).find(p => p.id === la.targetId);
    if (la.kind === 'shot' && tgt) {
      if (isLive) {
        const cnt = la.sawed ? 6 : 3;
        for (let i = 0; i < cnt; i++) {
          const sp = (i - (cnt - 1) * 0.5) * 14;
          bFx.pellets.push({ x0: 560, y0: 365, x1: tgt.x + sp, y1: tgt.y + (Math.random() - 0.5) * 20, t: 0.35, maxT: 0.35 });
        }
        bFx.pops.push({ x: tgt.x, y: tgt.y - 48, text: la.sawed ? `БАБАХ x2! -${la.dmg} HP` : `БАХ! -${la.dmg} HP`, col: '#dc2626', t: 1.4 });
      } else {
        bFx.pops.push({ x: tgt.x, y: tgt.y - 46, text: la.isSelf ? 'ЩЁЛК! +2 ЗВ!' : 'ЩЁЛК! ПУСТО', col: '#0284c7', t: 1.25 });
      }
    } else if (la.kind === 'eject') {
      bFx.pops.push({ x: 560, y: 315, text: isLive ? 'СБРОС: БОЕВОЙ!' : 'СБРОС: ХОЛОСТОЙ', col: isLive ? '#dc2626' : '#0284c7', t: 1.1 });
    }
  }

  function stepAndDrawBuckshotFx(snap, dt) {
    if (snap && snap.actionSeq && snap.actionSeq !== bFx.seq) {
      bFx.seq = snap.actionSeq;
      triggerShotFx(snap);
    }
    bFx.recoil = Math.max(0, bFx.recoil - dt * 42);
    bFx.flashT = Math.max(0, bFx.flashT - dt);

    bFx.pellets = bFx.pellets.filter(pl => {
      pl.t -= dt;
      ctx.save(); ctx.globalAlpha = Math.max(0, pl.t / pl.maxT);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(pl.x0, pl.y0); ctx.lineTo(pl.x1, pl.y1); ctx.stroke();
      ctx.restore();
      return pl.t > 0;
    });
    bFx.shells = bFx.shells.filter(sh => {
      sh.t -= dt; sh.vy += 320 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.rot += sh.vrot * dt;
      ctx.save(); ctx.translate(sh.x, sh.y); ctx.rotate(sh.rot);
      ctx.fillStyle = sh.live ? '#dc2626' : '#38bdf8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.fillRect(-4, -7, 8, 14); ctx.strokeRect(-4, -7, 8, 14);
      ctx.restore();
      return sh.t > 0;
    });
    bFx.pops = bFx.pops.filter(pp => {
      pp.t -= dt; pp.y -= 18 * dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, pp.t * 1.4);
      ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.col; ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
      return pp.t > 0;
    });
  }

  App.buckshotFx = { state: bFx, stepAndDraw: stepAndDrawBuckshotFx };
})();
