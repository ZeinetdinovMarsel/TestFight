(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, Shared } = App;
  const { MK_CONST, clamp } = Shared;
  const INK = '#261e30';

  function inkHatch(pts, col, pat, stroke = INK, lw = 2.0) {
    if (App.looseInk) {
      const spr = App.looseInk(pts, col, pat, (state.sketchFrame || 0) % 3);
      ctx.drawImage(spr.image, spr.x, spr.y, spr.width, spr.height);
    } else {
      ctx.fillStyle = col;
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.stroke();
    }
  }

  function pencilBox(cx, cy, w, h, col, pat, stroke = INK, lw = 2.0) {
    const hw = w * 0.5, hh = h * 0.5;
    ctx.save(); ctx.translate(cx, cy);
    inkHatch([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], col, pat, stroke, lw);
    ctx.restore();
  }

  function drawArenaFloor(snap, nowSec) {
    pencilBox(560, 545, 990, 82, '#d6c3a1', 601, INK, 2.6);
    pencilBox(560, 588, 990, 22, '#9c8664', 602, INK, 2.4);
    for (const px of [95, 1025]) pencilBox(px, 310, 42, 390, '#cbd5e1', 603, INK, 2.4);
    ctx.strokeStyle = 'rgba(38,30,48,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(90, MK_CONST.FLOOR_Y); ctx.lineTo(1030, MK_CONST.FLOOR_Y); ctx.stroke();

    const b = snap.bracket;
    if (b) {
      const idle = [...(b.upper || []), ...(b.lower || [])].slice(0, 6);
      idle.forEach((sp, i) => {
        const sx = 240 + i * 125, sy = 448 - Math.abs(Math.sin(nowSec * 5 + i)) * 8;
        pencilBox(sx, sy, 22, 32, sp.color || '#64748b', 604 + i, INK, 1.8);
        pencilBox(sx, sy - 22, 16, 15, '#fffdf4', 609, INK, 1.6);
      });
    }
  }

  function drawWarrior(f, nowSec, idx, dt) {
    const walkP = App.mkFx ? App.mkFx.stepWalkPhase(f.id, f.vx || 0, dt) : nowSec * 5;
    const isMoving = Math.abs(f.vx || 0) > 25, isKo = f.hp <= 0;
    const stride = isMoving ? Math.sin(walkP) * 14 : Math.sin(nowSec * 3.5 + idx) * 2;
    const bob = isMoving ? -Math.abs(Math.cos(walkP)) * 4 : Math.sin(nowSec * 4 + idx) * 1.5;

    ctx.save();
    const hOff = Math.max(0, MK_CONST.FLOOR_Y - f.y);
    ctx.fillStyle = `rgba(38,30,48,${Math.max(0.08, 0.25 - hOff * 0.001).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(f.x, MK_CONST.FLOOR_Y + 6, isKo ? 46 : 30, 9, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(f.x, f.y + (isKo ? -14 : bob));
    ctx.scale(f.dir || 1, f.crouch ? 0.72 : 1);
    if (isKo) ctx.rotate(-1.42);
    else if (f.hitstunOn) ctx.rotate(-0.24);
    else if (f.atkKind === 'heavy') ctx.rotate(0.16);
    else if (f.atkKind) ctx.rotate(0.12);
    else if (isMoving) ctx.rotate(0.06);

    const pat = 610 + idx * 3;
    const isKick = f.atkKind === 'air_kick' || f.atkKind === 'slide' || (f.atkKind === 'light' && f.comboStep === 2);
    const frontLegX = isKick ? 32 : stride, frontLegY = isKick ? -26 : 0;

    // Articulated Legs
    inkHatch([[-15, -36], [-4, -36], [-8 - stride, 0], [-19 - stride, 0]], '#334155', pat, INK, 2);
    inkHatch([[5, -36], [16, -36], [20 + frontLegX, frontLegY], [6 + frontLegX, frontLegY]], '#334155', pat, INK, 2);

    // Torso & Flowing Headband
    inkHatch([[-18, -82], [18, -82], [15, -34], [-15, -34]], f.color || '#f59e0b', pat + 1, INK, 2.2);
    ctx.strokeStyle = f.color || '#ef4444'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-12, -98); ctx.quadraticCurveTo(-28, -94 + Math.sin(nowSec * 11) * 5, -38, -84); ctx.stroke();

    // Head + Hat / Hood
    inkHatch([[-13, -108], [13, -108], [13, -82], [-13, -82]], '#fffdf4', 625, INK, 2.2);
    if (f.hat === 'straw_hat') inkHatch([[-28, -102], [28, -102], [0, -124]], '#eab308', 626, INK, 2.2);
    else if (f.hat === 'ninja_hood' || f.hat === 'ninja_mask') {
      inkHatch([[-14, -108], [14, -108], [14, -95], [-14, -95]], f.color, 627, INK, 2);
      inkHatch([[-14, -92], [14, -92], [12, -82], [-12, -82]], f.color, 627, INK, 1.8);
    } else if (f.hat === 'crown_ink') inkHatch([[-12, -108], [-6, -122], [0, -110], [6, -122], [12, -108]], '#7c3aed', 628, INK, 2);
    else inkHatch([[-14, -106], [14, -106], [14, -99], [-14, -99]], '#ef4444', 629, INK, 1.8);

    // Eyes (X on KO, angry otherwise)
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    if (isKo) {
      ctx.beginPath(); ctx.moveTo(4, -99); ctx.lineTo(10, -93); ctx.moveTo(10, -99); ctx.lineTo(4, -93); ctx.stroke();
    } else {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(7, -96, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, -101); ctx.lineTo(11, -98); ctx.stroke();
    }

    // Punching / Uppercut / Guard Arm
    const gloveCol = f.hat === 'gauntlets' ? '#ef4444' : '#facc15';
    if (f.blocking) {
      inkHatch([[6, -86], [20, -86], [20, -52], [6, -52]], gloveCol, 630, INK, 2.2);
      ctx.strokeStyle = f.parryOn ? '#fde047' : '#38bdf8'; ctx.lineWidth = f.parryOn ? 5 : 4;
      ctx.beginPath(); ctx.arc(16, -62, 38, -1.1, 1.1); ctx.stroke();
    } else if (f.atkKind === 'heavy') {
      inkHatch([[8, -68], [26, -112], [38, -108], [18, -58]], '#f97316', 630, INK, 2.4);
    } else {
      const atkExt = f.atkKind && !isKick ? clamp((0.36 - (f.atkT || 0)) * 180, 14, 38) : Math.cos(walkP) * (isMoving ? 8 : 3);
      inkHatch([[8, -74], [22 + atkExt, -74], [22 + atkExt, -60], [8, -60]], gloveCol, 630, INK, 2.2);
    }
    if (f.frozen) inkHatch([[-28, -116], [28, -116], [30, 4], [-30, 4]], 'rgba(125,211,252,0.52)', 631, '#0284c7', 2.4);
    ctx.restore();
  }

  function drawTopHud(snap) {
    const [fA, fB] = snap.fighters || [];
    if (!fA || !fB) return;
    const hpBar = (f, x, alignRight) => {
      const w = 390, h = 24, frac = clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
      pencilBox(x + w * 0.5, 58, w, h, '#334155', 632, INK, 2.4);
      const fillW = Math.max(2, w * frac), fx = alignRight ? (x + w - fillW) : x;
      ctx.fillStyle = frac > 0.35 ? (f.color || '#ef4444') : '#dc2626';
      ctx.fillRect(fx + 2, 48, Math.max(0, fillW - 4), 20);
      ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText(`${f.name}${f.id === state.myId ? ' (ВЫ)' : ''} (${f.hp}/${f.maxHp})`, alignRight ? x + w : x, 38);
      for (let r = 0; r < (snap.roundsToWin || 2); r++) {
        const mx = alignRight ? (x + w - 12 - r * 22) : (x + 12 + r * 22);
        ctx.fillStyle = r < f.roundWins ? '#facc15' : '#e2e8f0';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(mx, 84, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    };
    hpBar(fA, 50, false); hpBar(fB, 680, true);
    pencilBox(560, 58, 96, 48, '#fffdf4', 633, INK, 2.4);
    ctx.font = 'bold 24px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(String(Math.ceil(snap.phaseLeft || 0)), 560, 66);
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#b45309';
    ctx.fillText(`${snap.tag || 'ТУРНИР'}${snap.totalArenas > 1 ? ` · Арена ${(snap.arenaIdx || 0) + 1}/${snap.totalArenas}` : ''}`, 560, 24);
    if (snap.phase !== 'FIGHT') {
      pencilBox(560, 200, 440, 52, '#fffdf4', 634, '#dc2626', 2.8);
      ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.fillStyle = '#dc2626';
      ctx.fillText(snap.banner || 'БОЙ!', 560, 208);
    }
    const b = snap.bracket;
    if (b) {
      pencilBox(560, 622, 1020, 40, '#fffdf4', 635, INK, 2);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(`Верх. сетка: ${(b.upper || []).map(x => x.name).join(', ')}   |   Нижн. сетка: ${(b.lower || []).map(x => x.name).join(', ') || '—'}   |   Выбыли: ${(b.eliminated || []).map(x => x.name).join(', ') || '—'}`, 560, 627, 995);
    }
  }

  App.drawMkFightScene = function drawMkFightScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'mk_fight') return;
    drawArenaFloor(snap, nowSec);
    (snap.fighters || []).forEach((f, idx) => drawWarrior(f, nowSec, idx, dt));
    if (App.mkFx) {
      (snap.projectiles || []).forEach(pr => App.mkFx.drawProjectile(pr, nowSec));
      (snap.fx || []).forEach(e => App.mkFx.drawFightFx(e));
      App.mkFx.drawParallelArenasStrip(snap);
    }
    drawTopHud(snap);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
