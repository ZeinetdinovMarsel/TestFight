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
    // 2.5D Shaded Dojo Pillars & Floor Deck
    pencilBox(560, 545, 990, 82, '#d6c3a1', 601, INK, 2.6);
    pencilBox(560, 588, 990, 22, '#9c8664', 602, INK, 2.4);
    for (const px of [95, 1025]) pencilBox(px, 310, 42, 390, '#cbd5e1', 603, INK, 2.4);
    ctx.strokeStyle = 'rgba(38,30,48,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(90, MK_CONST.FLOOR_Y); ctx.lineTo(1030, MK_CONST.FLOOR_Y); ctx.stroke();

    // Cheering spectators sketched behind arena wall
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

  function drawWarrior(f, nowSec, idx) {
    ctx.save();
    // Floor shadow scaled cleanly by jump height
    const hOff = Math.max(0, MK_CONST.FLOOR_Y - f.y);
    ctx.fillStyle = `rgba(38,30,48,${Math.max(0.08, 0.25 - hOff * 0.001).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(f.x, MK_CONST.FLOOR_Y + 6, 30, 9, 0, 0, Math.PI * 2); ctx.fill();

    ctx.translate(f.x, f.y);
    ctx.scale(f.dir || 1, f.crouch ? 0.72 : 1);
    const pat = 610 + idx * 3;
    const isAtk = Boolean(f.atkKind), atkExt = isAtk ? 34 : 0;

    // Articulated Legs (front kick vs stance)
    const kickY = f.atkKind === 'air_kick' || f.atkKind === 'slide' ? -18 : 0;
    inkHatch([[-15, -36], [-4, -36], [-8, 0], [-18, 0]], '#334155', pat, INK, 2);
    inkHatch([[5, -36], [16 + (f.atkKind === 'slide' ? 28 : 0), -36], [20 + (f.atkKind === 'slide' ? 28 : 0), kickY], [6, kickY]], '#334155', pat, INK, 2);

    // Hatched Torso & Sash
    inkHatch([[-18, -82], [18, -82], [15, -34], [-15, -34]], f.color || '#f59e0b', pat + 1, INK, 2.2);
    // Head + Hood / Hat
    inkHatch([[-13, -108], [13, -108], [13, -82], [-13, -82]], '#fffdf4', 625, INK, 2.2);
    if (f.hat === 'straw_hat') {
      inkHatch([[-28, -102], [28, -102], [0, -124]], '#eab308', 626, INK, 2.2);
    } else if (f.hat === 'ninja_hood' || f.hat === 'ninja_mask') {
      inkHatch([[-14, -108], [14, -108], [14, -95], [-14, -95]], f.color, 627, INK, 2);
      inkHatch([[-14, -92], [14, -92], [12, -82], [-12, -82]], f.color, 627, INK, 1.8);
    } else if (f.hat === 'crown_ink') {
      inkHatch([[-12, -108], [-6, -122], [0, -110], [6, -122], [12, -108]], '#7c3aed', 628, INK, 2);
    } else {
      inkHatch([[-14, -106], [14, -106], [14, -99], [-14, -99]], '#ef4444', 629, INK, 1.8);
    }

    // Angry Anime Eye
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(7, -96, 2.7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(2, -101); ctx.lineTo(11, -98); ctx.stroke();

    // Extended Punching Arm / Gauntlet
    const gloveCol = f.hat === 'gauntlets' ? '#ef4444' : '#facc15';
    inkHatch([[8, -74], [22 + atkExt, -74], [22 + atkExt, -60], [8, -60]], gloveCol, 630, INK, 2.2);

    if (f.blocking) {
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(14, -58, 36, -1.1, 1.1); ctx.stroke();
    }
    if (f.frozen) {
      inkHatch([[-28, -116], [28, -116], [30, 4], [-30, 4]], 'rgba(125,211,252,0.52)', 631, '#0284c7', 2.4);
    }
    ctx.restore();
  }

  function drawTopHud(snap, nowSec) {
    const [fA, fB] = snap.fighters || [];
    if (!fA || !fB) return;
    const hpBar = (f, x, alignRight) => {
      const w = 390, h = 24, frac = clamp(f.hp / Math.max(1, f.maxHp), 0, 1);
      pencilBox(x + w * 0.5, 58, w, h, '#334155', 632, INK, 2.4);
      const fillW = Math.max(2, w * frac);
      const fx = alignRight ? (x + w - fillW) : x;
      ctx.fillStyle = frac > 0.35 ? (f.color || '#ef4444') : '#dc2626';
      ctx.fillRect(fx + 2, 48, Math.max(0, fillW - 4), 20);
      ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.textAlign = alignRight ? 'right' : 'left';
      ctx.fillText(`${f.name} (${f.hp}/${f.maxHp})`, alignRight ? x + w : x, 38);
      for (let r = 0; r < (snap.roundsToWin || 2); r++) {
        const mx = alignRight ? (x + w - 12 - r * 22) : (x + 12 + r * 22);
        ctx.fillStyle = r < f.roundWins ? '#facc15' : '#e2e8f0';
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(mx, 84, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    };
    hpBar(fA, 50, false);
    hpBar(fB, 680, true);

    // Center Round Timer & Tournament Tag
    pencilBox(560, 58, 96, 48, '#fffdf4', 633, INK, 2.4);
    ctx.font = 'bold 24px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
    ctx.fillText(String(Math.ceil(snap.phaseLeft || 0)), 560, 66);
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = '#b45309';
    ctx.fillText(snap.tag || 'ТУРНИР', 560, 24);

    if (snap.phase !== 'FIGHT') {
      pencilBox(560, 200, 420, 52, '#fffdf4', 634, '#dc2626', 2.8);
      ctx.font = 'bold 22px "Comic Sans MS", cursive'; ctx.fillStyle = '#dc2626';
      ctx.fillText(snap.banner || 'БОЙ!', 560, 208);
    }

    // Bottom Live Bracket Strip
    const b = snap.bracket;
    if (b) {
      pencilBox(560, 622, 1020, 40, '#fffdf4', 635, INK, 2);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      const ubTxt = 'Верх. сетка: ' + (b.upper || []).map(x => x.name).join(', ');
      const lbTxt = 'Нижн. сетка: ' + ((b.lower || []).map(x => x.name).join(', ') || '—');
      const elTxt = 'Выбыли: ' + ((b.eliminated || []).map(x => x.name).join(', ') || '—');
      ctx.fillText(`${ubTxt}   |   ${lbTxt}   |   ${elTxt}`, 560, 627, 995);
    }
    void nowSec;
  }

  function drawMkFightScene(snap, nowSec, dt = 0.016) {
    if (!snap || snap.mode !== 'mk_fight') return;
    drawArenaFloor(snap, nowSec || 0);
    (snap.fighters || []).forEach((f, idx) => drawWarrior(f, nowSec || 0, idx));

    (snap.projectiles || []).forEach(pr => {
      pencilBox(pr.x, pr.y, 26, 14, pr.col || '#ef4444', 636, INK, 2);
    });
    (snap.fx || []).forEach(e => {
      ctx.save(); ctx.globalAlpha = clamp(e.ttl * 2, 0, 1);
      if (e.kind === 'bolt') {
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(e.x, 80); ctx.lineTo(e.x - 16, 260); ctx.lineTo(e.x + 12, 380); ctx.lineTo(e.x, e.y); ctx.stroke();
      } else if (e.kind === 'wave') {
        ctx.strokeStyle = e.col || '#dc2626'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1 - e.ttl), 0, Math.PI * 2); ctx.stroke();
      } else if (e.kind === 'text') {
        ctx.font = 'bold 18px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#fffdf4'; ctx.strokeText(e.text, e.x, e.y);
        ctx.fillStyle = e.col || '#dc2626'; ctx.fillText(e.text, e.x, e.y);
      }
      ctx.restore();
    });

    drawTopHud(snap, nowSec || 0);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  }

  App.drawMkFightScene = drawMkFightScene;
})();
