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

  function segQuad(x1, y1, x2, y2, w1, w2, col) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * w1, y1 + ny * w1); ctx.lineTo(x2 + nx * w2, y2 + ny * w2);
    ctx.lineTo(x2 - nx * w2, y2 - ny * w2); ctx.lineTo(x1 - nx * w1, y1 - ny * w1);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
  }

  function drawBoot(x, y, ang, col = '#1e293b') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(-6, -5, 16, 8, 3); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawGlove(x, y, r, col) {
    ctx.fillStyle = col; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function drawWarrior(f, nowSec, idx, dt) {
    const walkP = App.mkFx ? App.mkFx.stepWalkPhase(f.id, f.vx || 0, dt) : nowSec * 5;
    const isMoving = Math.abs(f.vx || 0) > 25, isKo = f.hp <= 0;
    const k = f.atkKind;
    const p = k ? clamp(1 - (f.atkT || 0) / 0.34, 0, 1) : 0;
    const punchCurve = Math.sin(clamp(p * Math.PI, 0, Math.PI));

    // Shadow stays cleanly on arena floor
    ctx.save();
    const hOff = Math.max(0, MK_CONST.FLOOR_Y - f.y);
    ctx.fillStyle = `rgba(38,30,48,${Math.max(0.08, 0.24 - hOff * 0.001).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(f.x, MK_CONST.FLOOR_Y + 5, isKo || f.knockdown ? 44 : 28, 8, 0, 0, Math.PI * 2); ctx.fill();

    // Whole-body KO/knockdown/grabbed tumble orbits center mass rather than lifting feet crookedly
    if (isKo || f.knockdown || f.grabbed) {
      ctx.translate(f.x, f.y - (f.grabbed ? 44 : 18));
      ctx.scale(f.dir || 1, 1);
      ctx.rotate(f.grabbed ? (-0.85 - Math.sin(nowSec * 16) * 0.25) : -1.52);
      ctx.translate(0, 44);
    } else {
      const bob = isMoving ? -Math.abs(Math.cos(walkP)) * 3.5 : Math.sin(nowSec * 4 + idx) * 1.4;
      ctx.translate(f.x, f.y + bob);
      ctx.scale(f.dir || 1, 1);
    }

    const crouchY = (f.crouch && !k) || k === 'sweep' ? 16 : (k === 'heavy' || k === 'l_upper' ? (1 - p) * 7 : 0);
    const hipY = -42 + crouchY;
    let leanX = isMoving ? 5 : 0;
    if (f.hitstunOn) leanX = -9;
    else if (k === 'l3_spin' || k === 'air_kick') leanX = -8;
    else if (k === 'l1' || k === 'l2' || k === 'grab_throw' || k === 'rush') leanX = 7 * punchCurve + 2;
    else if (k === 'sweep') leanX = -6;

    const legCol = '#334155', bodyCol = f.color || '#f59e0b', gloveCol = f.hat === 'gauntlets' ? '#ef4444' : '#facc15';
    const pat = 610 + idx * 3;
    const stride = isMoving ? Math.sin(walkP) * 14 : 9;

    // 1. Back Leg (clean thigh + shin + boot planted on ground)
    const bKneeX = -10 - stride * 0.45, bKneeY = hipY + 20;
    const bFootX = k === 'air_atk' ? -14 : (-13 - stride), bFootY = k === 'air_atk' ? -14 : -3;
    segQuad(-4, hipY, bKneeX, bKneeY, 5.5, 4.5, legCol);
    segQuad(bKneeX, bKneeY, bFootX, bFootY, 4.5, 3.8, '#1e293b');
    drawBoot(bFootX + 2, bFootY + 1, 0);

    // 2. Back Arm (behind torso)
    if (k === 'l2' || k === 'grab_try' || k === 'grab_throw') {
      const rx = 28 + punchCurve * 16;
      segQuad(leanX - 2, hipY - 34, leanX + 12, hipY - 32, 4.5, 3.8, bodyCol);
      segQuad(leanX + 12, hipY - 32, rx, hipY - 34, 3.8, 3.4, bodyCol);
      drawGlove(rx + 2, hipY - 34, 6.5, gloveCol);
    } else if (!f.blocking) {
      segQuad(leanX - 4, hipY - 34, leanX + 5, hipY - 19, 4.5, 3.8, bodyCol);
      segQuad(leanX + 5, hipY - 19, leanX + 14, hipY - 31, 3.8, 3.4, bodyCol);
      drawGlove(leanX + 15, hipY - 32, 6, gloveCol);
    }

    // 3. Tilted Torso + Headband + Head
    const shY = hipY - 38;
    inkHatch([[leanX - 15, shY], [leanX + 16, shY], [13, hipY + 4], [-13, hipY + 4]], bodyCol, pat + 1, INK, 2.2);
    ctx.strokeStyle = bodyCol; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.moveTo(leanX - 10, shY - 16); ctx.quadraticCurveTo(leanX - 26, shY - 12 + Math.sin(nowSec * 11) * 5, leanX - 36, shY - 2); ctx.stroke();

    inkHatch([[leanX - 12, shY - 26], [leanX + 12, shY - 26], [leanX + 12, shY - 1], [leanX - 12, shY - 1]], '#fffdf4', 625, INK, 2.1);
    if (f.hat === 'straw_hat') inkHatch([[leanX - 26, shY - 20], [leanX + 26, shY - 20], [leanX, shY - 41]], '#eab308', 626, INK, 2.1);
    else if (f.hat === 'ninja_hood' || f.hat === 'ninja_mask') {
      inkHatch([[leanX - 13, shY - 26], [leanX + 13, shY - 26], [leanX + 13, shY - 13], [leanX - 13, shY - 13]], bodyCol, 627, INK, 1.9);
      inkHatch([[leanX - 13, shY - 10], [leanX + 13, shY - 10], [leanX + 11, shY], [leanX - 11, shY]], bodyCol, 627, INK, 1.8);
    } else if (f.hat === 'crown_ink') inkHatch([[leanX - 11, shY - 26], [leanX - 5, shY - 38], [leanX, shY - 28], [leanX + 5, shY - 38], [leanX + 11, shY - 26]], '#7c3aed', 628, INK, 2);
    else inkHatch([[leanX - 13, shY - 23], [leanX + 13, shY - 23], [leanX + 13, shY - 16], [leanX - 13, shY - 16]], '#ef4444', 629, INK, 1.8);

    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    if (isKo || f.knockdown) {
      ctx.beginPath(); ctx.moveTo(leanX + 3, shY - 17); ctx.lineTo(leanX + 9, shY - 11); ctx.moveTo(leanX + 9, shY - 17); ctx.lineTo(leanX + 3, shY - 11); ctx.stroke();
    } else {
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(leanX + 6, shY - 14, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(leanX + 1, shY - 19); ctx.lineTo(leanX + 10, shY - 16); ctx.stroke();
    }

    // 4. Front Leg (roundhouse kick / sweep / air dropkick / stance)
    if (k === 'l3_spin' || k === 'air_kick') {
      const kx = 18 + punchCurve * 12, ky = hipY - 12 - punchCurve * 10;
      const fx = 30 + punchCurve * 26, fy = hipY - 22 - punchCurve * 18;
      segQuad(6, hipY, kx, ky, 5.5, 4.5, legCol);
      segQuad(kx, ky, fx, fy, 4.5, 3.8, '#1e293b');
      drawBoot(fx, fy, -0.35, '#facc15');
    } else if (k === 'sweep' || k === 'slide') {
      const ext = 24 + punchCurve * 34;
      segQuad(6, hipY, 16 + ext * 0.45, -14, 5.5, 4.5, legCol);
      segQuad(16 + ext * 0.45, -14, 24 + ext, -5, 4.5, 3.8, '#1e293b');
      drawBoot(26 + ext, -4, 0, '#f97316');
    } else {
      const fKneeX = 9 + stride * 0.55, fKneeY = hipY + 19 - Math.max(0, stride) * 0.25;
      const fFootX = 11 + stride, fFootY = -3 - (isMoving ? Math.max(0, -Math.cos(walkP)) * 4 : 0);
      segQuad(6, hipY, fKneeX, fKneeY, 5.5, 4.5, legCol);
      segQuad(fKneeX, fKneeY, fFootX, fFootY, 4.5, 3.8, '#1e293b');
      drawBoot(fFootX + 2, fFootY + 1, 0);
    }

    // 5. Front Guard / Punch / Uppercut Arm
    if (f.blocking) {
      segQuad(leanX + 4, shY + 6, leanX + 16, shY + 14, 4.5, 4, bodyCol);
      segQuad(leanX + 16, shY + 14, leanX + 18, shY - 12, 4.5, 4, gloveCol);
      drawGlove(leanX + 18, shY - 14, 6.5, gloveCol);
      ctx.strokeStyle = f.parryOn ? '#fde047' : '#38bdf8'; ctx.lineWidth = f.parryOn ? 5 : 4;
      ctx.beginPath(); ctx.arc(leanX + 16, shY + 2, 36, -1.05, 1.05); ctx.stroke();
    } else if (k === 'heavy' || k === 'l_upper') {
      const up = punchCurve * 44;
      segQuad(leanX + 5, shY + 6, leanX + 18, shY - up * 0.45, 5, 4.2, bodyCol);
      segQuad(leanX + 18, shY - up * 0.45, leanX + 24, shY - 22 - up, 4.5, 4, '#f97316');
      drawGlove(leanX + 25, shY - 25 - up, 7.5, '#f97316');
    } else if (k === 'l1' || k === 'grab_try' || k === 'grab_throw' || k === 'rush') {
      const rx = 26 + punchCurve * 24;
      segQuad(leanX + 5, shY + 6, leanX + 18 + punchCurve * 8, shY + 6, 4.8, 4, bodyCol);
      segQuad(leanX + 18 + punchCurve * 8, shY + 6, rx, shY + 5, 4.2, 3.8, gloveCol);
      drawGlove(rx + 2, shY + 5, 7, gloveCol);
    } else {
      const sw = isMoving ? Math.cos(walkP) * 5 : Math.sin(nowSec * 4) * 2;
      segQuad(leanX + 4, shY + 6, leanX + 15 + sw, shY + 18, 4.5, 3.8, bodyCol);
      segQuad(leanX + 15 + sw, shY + 18, leanX + 24 + sw, shY + 5, 4, 3.6, bodyCol);
      drawGlove(leanX + 25 + sw, shY + 4, 6.2, gloveCol);
    }

    if (f.frozen) inkHatch([[-28, -116], [28, -116], [30, 4], [-30, 4]], 'rgba(125,211,252,0.52)', 631, '#0284c7', 2.4);
    ctx.restore();
  }

  App.mkDrawWarrior = { inkHatch, drawWarrior };
})();
