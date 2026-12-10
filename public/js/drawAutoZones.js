(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, particles, Shared } = App;
  const { clamp } = Shared;

  function objLine(points, color = '#514d56', width = 1.25, targetCtx = ctx) {
    targetCtx.strokeStyle = color;
    targetCtx.lineWidth = width;
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';
    targetCtx.beginPath();
    points.forEach(([x, y], i) => (i ? targetCtx.lineTo(x, y) : targetCtx.moveTo(x, y)));
    targetCtx.stroke();
  }

  function objShape(points, color, targetCtx = ctx) {
    targetCtx.fillStyle = color;
    targetCtx.beginPath();
    points.forEach(([x, y], i) => (i ? targetCtx.lineTo(x, y) : targetCtx.moveTo(x, y)));
    targetCtx.closePath();
    targetCtx.fill();
    objLine(points.concat([points[0]]), '#514d56', 1.25, targetCtx);
  }

  function objOval(x, y, rx, ry, color, targetCtx = ctx) {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI * 2) / 16;
      const r = 1 + Math.sin(a * 3) * 0.03;
      pts.push([x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]);
    }
    objShape(pts, color, targetCtx);
  }

  function drawAutoZones(zones, now) {
    for (const z of zones || []) {
      ctx.save();
      ctx.translate(z.x, z.y);
      const pulse = Math.sin(now * 3.5 + z.x * 0.05) * 0.04;
      const rx = z.r * (1 + pulse), ry = z.r * 0.72 * (1 + pulse);

      ctx.strokeStyle = z.color;
      ctx.fillStyle = z.color;
      ctx.globalAlpha = 0.08 + Math.sin(now * 4 + z.y) * 0.03;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();

      ctx.globalAlpha = 0.65; ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 5]); ctx.lineDashOffset = -now * 22;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      const rp = (now * 1.2 + (z.x % 10) * 0.1) % 1;
      ctx.globalAlpha = (1 - rp) * 0.45; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 0, rx * rp, ry * rp, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;

      if (z.kind === 'barricade') {
        ctx.translate(Math.sin(now * 25) * 0.8, 0);
        ctx.globalAlpha = 0.25; ctx.fillStyle = '#277c60';
        ctx.beginPath(); ctx.ellipse(0, -6, 38, 20, 0, Math.PI, 0); ctx.fill();
        ctx.globalAlpha = 0.95; ctx.fillStyle = '#deb86f'; ctx.fillRect(-34, -8, 68, 16);
        ctx.strokeStyle = '#5c4323'; ctx.lineWidth = 1.4; ctx.strokeRect(-34, -8, 68, 16);
        for (let mx = -30; mx <= 30; mx += 6) objLine([[mx, -8], [mx, mx % 12 === 0 ? 0 : -3]], '#4a361c', 1);
      } else if (z.kind === 'summon_bee') {
        ctx.translate(Math.sin(now * 7) * 9, Math.cos(now * 14) * 5);
        objOval(0, 0, 12, 8, '#f5be28');
        objLine([[-3, -7], [-3, 7]], '#2c2214', 2.6);
        objLine([[2, -7], [2, 7]], '#2c2214', 2.6);
        objShape([[-11, -2], [-16, 0], [-11, 2]], '#2c2214');
      } else if (z.kind === 'gravity') {
        ctx.rotate(now * 3.2);
        for (let arm = 0; arm < 3; arm++) {
          ctx.save(); ctx.rotate((arm * Math.PI * 2) / 3);
          ctx.strokeStyle = '#8b43b1'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.7; ctx.beginPath();
          for (let s = 0; s < 18; s++) {
            const th = s * 0.24, rad = 6 + s * 4.4;
            const px = Math.cos(th) * rad, py = Math.sin(th) * rad * 0.8;
            if (s) ctx.lineTo(px, py); else ctx.moveTo(px, py);
          }
          ctx.stroke(); ctx.restore();
        }
        ctx.fillStyle = '#170c24'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      } else if (z.kind === 'bubble') {
        ctx.globalAlpha = 0.28; ctx.fillStyle = '#67e8f9';
        ctx.beginPath(); ctx.arc(0, 0, z.r * 0.75, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.85; ctx.strokeStyle = '#008f9b'; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(-z.r * 0.25, -z.r * 0.25, z.r * 0.35, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
      } else if (z.kind === 'popcorn') {
        objOval(0, 2, 10, 8, '#f59e0b');
        ctx.fillStyle = Math.random() < 0.5 ? '#f59e0b' : '#ef4444';
        ctx.beginPath(); ctx.arc(7 + Math.sin(now * 15) * 2, -13, 3.5, 0, Math.PI * 2); ctx.fill();
      } else if (z.kind === 'storm') {
        ctx.strokeStyle = Math.random() < 0.5 ? '#facc15' : '#60a5fa';
        ctx.lineWidth = 1.8;
        for (let b = 0; b < 3; b++) {
          const a = Math.random() * Math.PI * 2;
          objLine([[Math.cos(a) * z.r, Math.sin(a) * z.r * 0.7], [(Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14], [0, 0]], ctx.strokeStyle, 1.8);
        }
        objOval(0, 0, 6, 6, '#fef08a');
      } else if (z.kind === 'landing') {
        ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2;
        for (let c = 0; c < 5; c++) {
          const a = (c * Math.PI * 2) / 5 + 0.3;
          objLine([[0, 0], [Math.cos(a) * z.r * 0.85, Math.sin(a) * z.r * 0.62]], '#dc2626', 2);
        }
      } else if (z.kind === 'spin') {
        ctx.rotate(now * 16);
        for (let t = 0; t < 8; t++) {
          const a = (t * Math.PI * 2) / 8, tr = z.r * 0.82;
          objShape([[Math.cos(a) * tr, Math.sin(a) * tr], [Math.cos(a + 0.25) * (tr + 9), Math.sin(a + 0.25) * (tr + 9)], [Math.cos(a + 0.35) * tr, Math.sin(a + 0.35) * tr]], z.color);
        }
      }
      ctx.restore();
    }
  }

  function drawAutoAmmo(shots, drawWeaponFn) {
    for (const s of shots || []) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.atan2(s.vy, s.vx));
      if (s.small) ctx.scale(0.7, 0.7);
      if (s.kind === 'gun') objOval(0, 0, 5, 4.5, '#9fc66f');
      else if (s.kind === 'bow') { objOval(-1, -5, 4, 5, '#e3eef1'); objOval(1, 0, 7, 4.5, '#e5bd62'); }
      else if (s.kind === 'bomb') objOval(0, 0, 6.5, 6.5, '#edc260');
      else if (s.kind === 'magic') objOval(0, 0, 9, 8, '#cae9e4');
      else if (s.kind === 'boomerang') { ctx.scale(0.65, 0.65); drawWeaponFn('boomerang', s.color); }
      else if (s.kind === 'dynamite') drawWeaponFn('dynamite', s.color);
      ctx.restore();
    }
  }

  function drawAutoEffects(effects, dt, mapW, now) {
    for (const e of effects || []) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (e.t / Math.max(0.01, e.max)) * 2);
      ctx.strokeStyle = e.color;
      ctx.fillStyle = e.color;
      if (e.lightning) {
        const pts = [[e.x, e.y]], dx = e.x2 - e.x, dy = e.y2 - e.y;
        for (let i = 1; i < 6; i++) pts.push([e.x + (dx * i) / 6 + (i % 2 ? 11 : -11), e.y + (dy * i) / 6 + (i % 2 ? -11 : 11)]);
        pts.push([e.x2, e.y2]);
        objLine(pts, e.color, 2.2);
      } else if (e.explosion || e.burst) {
        const pts = [];
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, r = 16 + (1 - e.t / Math.max(0.01, e.max)) * 38;
          pts.push([e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8]);
        }
        pts.push(pts[0]);
        objLine(pts, e.color, 2);
      } else if (e.text) {
        const p = 1 - e.t / Math.max(0.01, e.max);
        if (e.isUlt) {
          const bannerY = 82;
          ctx.fillStyle = 'rgba(20, 16, 28, 0.72)'; ctx.fillRect(0, bannerY - 38, mapW, 76);
          ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(0, bannerY - 38); ctx.lineTo(mapW, bannerY - 38); ctx.moveTo(0, bannerY + 38); ctx.lineTo(mapW, bannerY + 38); ctx.stroke();
          ctx.save(); ctx.translate(mapW / 2, bannerY);
          const sc = 1 + Math.sin(p * Math.PI * 3) * 0.06; ctx.scale(sc, sc);
          ctx.fillStyle = '#ffcf33'; ctx.strokeStyle = '#c94036'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.roundRect(-170, -24, 340, 48, 12); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.fillStyle = '#7a2218';
          ctx.fillText(' зв. СВЕРХСПОСОБНОСТЬ  зв.', 0, -9);
          ctx.font = 'bold 19px "Comic Sans MS", cursive'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b1b36'; ctx.lineWidth = 4;
          ctx.strokeText(e.text, 0, 15); ctx.fillText(e.text, 0, 15);
          ctx.restore();
          ctx.strokeStyle = e.color; ctx.lineWidth = (1 - p) * 4; ctx.globalAlpha = (1 - p) * 0.8;
          ctx.beginPath(); ctx.arc(e.x, e.y, p * 190, 0, Math.PI * 2); ctx.stroke();
        } else {
          const rise = Math.sin(p * Math.PI * 0.5) * 32;
          ctx.save(); ctx.translate(e.x, e.y - 20 - rise);
          ctx.textAlign = 'center'; ctx.font = 'bold 15px "Comic Sans MS", cursive';
          ctx.lineWidth = 3.5; ctx.strokeStyle = '#fffef8'; ctx.strokeText(e.text, 0, 0);
          ctx.fillStyle = e.color || '#333'; ctx.fillText(e.text, 0, 0);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
      ctx.save(); ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    void now;
  }

  Object.assign(App, { autoObjLine: objLine, autoObjShape: objShape, autoObjOval: objOval, drawAutoZones, drawAutoAmmo, drawAutoEffects });
})();
