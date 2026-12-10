(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state, remoteInterp, Shared } = App;
  const { clamp } = Shared;

  let wasMeAlive = false;
  let spawnBeamUntil = 0;

  function drawSelfSpawnSunbeam(now, alpha) {
    if (alpha <= 0.02) return;
    const elapsed = Math.max(0, 2.8 - (spawnBeamUntil - now));
    ctx.save();
    // 1. Expanding golden arrival ripple during first 1.2s
    if (elapsed < 1.2) {
      const rp = elapsed / 1.2;
      ctx.globalAlpha = (1 - rp) * 0.72;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 3.2 - rp * 2;
      ctx.beginPath(); ctx.arc(0, 0, 24 + rp * 95, 0, Math.PI * 2); ctx.stroke();
    }

    // 2. Tall volumetric warm sunbeam column + side rays
    ctx.globalAlpha = alpha;
    const gBeam = ctx.createLinearGradient(0, -320, 0, 22);
    gBeam.addColorStop(0, 'rgba(254, 240, 138, 0)');
    gBeam.addColorStop(0.45, 'rgba(253, 224, 71, 0.24)');
    gBeam.addColorStop(1, 'rgba(250, 204, 21, 0.50)');
    ctx.fillStyle = gBeam;
    ctx.beginPath();
    ctx.moveTo(-22, -320); ctx.lineTo(22, -320);
    ctx.lineTo(54, 18); ctx.lineTo(-54, 18);
    ctx.closePath();
    ctx.fill();

    // Inner bright ray core
    ctx.fillStyle = 'rgba(255, 251, 214, 0.34)';
    ctx.beginPath();
    ctx.moveTo(-8, -280); ctx.lineTo(8, -280);
    ctx.lineTo(24, 16); ctx.lineTo(-24, 16);
    ctx.closePath();
    ctx.fill();

    // 3. Glowing ground sun pool & animated ring
    const ringR = 42 + Math.sin(now * 9) * 4;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
    ctx.beginPath(); ctx.ellipse(0, 12, ringR, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 12, ringR, 16, 0, 0, Math.PI * 2); ctx.stroke();

    // 4. Rising sun motes & orbiting sparks
    for (let i = 0; i < 10; i++) {
      const sy = 10 - ((now * 62 + i * 24) % 135);
      const sx = Math.sin(now * 4.5 + i * 1.7) * 28;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#f59e0b';
      ctx.beginPath(); ctx.arc(sx, sy, 2.4 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Crisp bobbing spawn locator arrow & pill
    const bob = Math.sin(now * 10) * 4;
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.lineWidth = 3.6; ctx.strokeStyle = '#78350f';
    ctx.strokeText(' ВЫ ЗДЕСЬ! ⬇', 0, -70 + bob);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(' ВЫ ЗДЕСЬ! ⬇', 0, -70 + bob);
    ctx.restore();
  }

  function drawTurrets() {
    const snap = state.latestSnap;
    if (!snap || !Array.isArray(snap.turrets)) return;
    snap.turrets.forEach(tr => {
      ctx.save(); ctx.translate(tr.x, tr.y);
      ctx.fillStyle = tr.flash ? '#fef08a' : '#e2e8f0'; ctx.strokeStyle = tr.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, tr.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.rotate(tr.aimAngle);
      ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.6;
      ctx.fillRect(0, -4, 24, 8); ctx.strokeRect(0, -4, 24, 8);
      ctx.restore();
      ctx.fillStyle = tr.color; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-16, -26, 32, 4);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-16, -26, 32 * clamp(tr.hp / tr.maxHp, 0, 1), 4);
      ctx.restore();
    });
  }

  function drawUnits(now) {
    const snap = state.latestSnap;
    if (!snap || !Array.isArray(snap.units)) return;
    snap.units.forEach((u, idx) => {
      ctx.save(); ctx.translate(u.x, u.y);
      if (u.kind === 'bee') {
        ctx.translate(0, Math.sin(now * 26 + idx * 2) * 2.5); ctx.rotate(u.aimAngle);
        const flap = 0.7 + Math.sin(now * 42 + idx) * 0.35;
        ctx.fillStyle = 'rgba(224, 242, 254, 0.85)'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(-2, -9 * flap, 7, 4, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(-2, 9 * flap, 7, 4, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = u.flash ? '#ffffff' : '#facc15'; ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(0, 0, u.r + 2, u.r - 1, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1e293b'; ctx.fillRect(-4, -u.r + 2, 3, (u.r - 2) * 2); ctx.fillRect(2, -u.r + 2, 3, (u.r - 2) * 2);
        ctx.beginPath(); ctx.moveTo(-u.r - 2, -2.5); ctx.lineTo(-u.r - 8, 0); ctx.lineTo(-u.r - 2, 2.5); ctx.closePath(); ctx.fill();
        ctx.rotate(-u.aimAngle);
      } else {
        ctx.fillStyle = 'rgba(50, 45, 40, 0.12)'; ctx.beginPath(); ctx.ellipse(0, 18, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        const outline = [];
        for (let i = 0; i < 28; i++) {
          const a = (i * Math.PI) / 14, r = 18.5 + Math.sin(a * 3 + idx * 1.1) * 1.6;
          outline.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        const sprite = App.looseInk(outline, u.flash ? '#ffffff' : u.color, idx, state.sketchFrame % 3);
        ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);
        const lookX = Math.cos(u.aimAngle) * 5.2, lookY = Math.sin(u.aimAngle) * 5.2;
        const perpX = -Math.sin(u.aimAngle) * 4.2, perpY = Math.cos(u.aimAngle) * 4.2;
        ctx.fillStyle = '#261e30'; ctx.beginPath();
        ctx.arc(lookX + perpX, lookY + perpY, 2.2, 0, Math.PI * 2); ctx.arc(lookX - perpX, lookY - perpY, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.rotate(u.aimAngle); App.drawWeaponSprite(ctx, u.weaponId || 'mirror', u.color, 0); ctx.restore();
        ctx.font = '11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
        ctx.fillText(u.name || 'Клон', 0, -30);
      }
      const bw = u.kind === 'bee' ? 24 : 34, by = u.kind === 'bee' ? -18 : -25;
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-bw / 2, by, bw, 4);
      ctx.fillStyle = u.kind === 'bee' ? '#f59e0b' : '#38bdf8'; ctx.fillRect(-bw / 2, by, bw * clamp(u.hp / Math.max(1, u.maxHp), 0, 1), 4);
      ctx.restore();
    });
  }

  function drawHooks() {
    const snap = state.latestSnap;
    if (!snap || !Array.isArray(snap.hooks)) return;
    snap.hooks.forEach(h => {
      const owner = snap.fighters.find(f => f.id === h.ownerId);
      if (!owner) return;
      const ox = (h.ownerId === state.myId && state.localPred) ? state.localPred.x : (remoteInterp.get(owner.id)?.x ?? owner.x);
      const oy = (h.ownerId === state.myId && state.localPred) ? state.localPred.y : (remoteInterp.get(owner.id)?.y ?? owner.y);
      ctx.save();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 3]);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(h.x, h.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.translate(h.x, h.y); ctx.rotate(Math.atan2(h.y - oy, h.x - ox));
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 5); ctx.stroke();
      ctx.restore();
    });
  }

  function drawFighterAuras(f, now, isMe, isLeader, rAim) {
    if (isMe) {
      // Unmistakable self spotlight ring + aim guide even in 12-player chaos!
      ctx.save();
      ctx.fillStyle = 'rgba(14, 165, 233, 0.18)';
      ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(now * 6) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 4]); ctx.lineDashOffset = -now * 32;
      ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)'; ctx.lineWidth = 1.6; ctx.setLineDash([4, 5]); ctx.lineDashOffset = 0;
      ctx.beginPath(); ctx.moveTo(Math.cos(rAim) * 28, Math.sin(rAim) * 28); ctx.lineTo(Math.cos(rAim) * 95, Math.sin(rAim) * 95); ctx.stroke();
      ctx.restore();
    }
    if (isLeader) {
      // Bright golden aura around the King
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.20)';
      ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.4; ctx.setLineDash([6, 5]); ctx.lineDashOffset = now * 30;
      ctx.beginPath(); ctx.arc(0, 0, 35, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (f.sharpened) {
      ctx.save(); ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (f.overdrive) {
      ctx.save(); ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 2.4; ctx.setLineDash([4, 4]); ctx.lineDashOffset = now * 35;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (f.rushBoost) {
      ctx.save(); ctx.strokeStyle = f.weaponId === 'flame' ? '#f97316' : '#10b981';
      ctx.lineWidth = 2.4; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -now * 42;
      ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    if (f.burning) {
      ctx.save(); ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)'; ctx.fillStyle = 'rgba(249, 115, 22, 0.25)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 23 + Math.sin(now * 24) * 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (f.spawnShield) {
      ctx.save(); ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2.2; ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    } else if (f.shieldHp > 0) {
      ctx.save(); ctx.fillStyle = 'rgba(56, 189, 248, 0.22)'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }

  function drawFighters(now) {
    const snap = state.latestSnap;
    if (!snap) { wasMeAlive = false; return; }
    const meAlive = (snap.fighters || []).some(f => f.id === state.myId && f.alive && !state.isSpectator);
    if (!meAlive) {
      wasMeAlive = false;
    } else if (!wasMeAlive || (snap.t !== undefined && snap.t < 0.25)) {
      spawnBeamUntil = Math.max(spawnBeamUntil, now + 2.8);
      wasMeAlive = true;
    }
    const drawings = [0, 1, 2, 1, 0, 2];

    (snap.fighters || []).forEach((f, idx) => {
      if (!f.alive) return;
      const isMe = f.id === state.myId && !state.isSpectator;
      const isLeader = f.id === snap.leaderId;
      let rx = f.x, ry = f.y, rAim = f.aimAngle;
      if (isMe && state.localPred) {
        rx = state.localPred.x; ry = state.localPred.y;
        rAim = App.mouse.inside ? Math.atan2(App.mouse.y - ry, App.mouse.x - rx)
          : (App.touchState.aimVec.active ? App.touchState.aimVec.angle : f.aimAngle);
      } else {
        const ip = remoteInterp.get(f.id);
        if (ip) { rx = ip.x; ry = ip.y; }
      }

      const lift = f.airborne ? 16 + Math.sin(now * 20) * 3 : 0;
      ctx.save(); ctx.translate(rx, ry);
      ctx.fillStyle = f.airborne ? 'rgba(50, 45, 40, 0.22)' : 'rgba(50, 45, 40, 0.14)';
      ctx.beginPath(); ctx.ellipse(0, 18, f.airborne ? 13 : 17, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.translate(0, -lift);

      drawFighterAuras(f, now, isMe, isLeader, rAim);
      if (isMe && spawnBeamUntil > now) {
        drawSelfSpawnSunbeam(now, clamp((spawnBeamUntil - now) / 0.75, 0, 1));
      }

      if (f.inkDive) {
        ctx.fillStyle = '#1e1b4b'; ctx.strokeStyle = '#6366f1'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.ellipse(0, 5, 24 + Math.sin(now * 16) * 2, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else {
        const outline = [];
        for (let i = 0; i < 32; i++) {
          const a = (i * Math.PI) / 16, r = 19.5 + Math.sin(a * 3 + idx * 1.4) * 1.8;
          outline.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        const sprite = App.looseInk(outline, f.flash ? '#ffffff' : f.color, idx, drawings[(state.sketchFrame + idx) % drawings.length]);
        ctx.drawImage(sprite.image, sprite.x, sprite.y, sprite.width, sprite.height);
        if (f.flash) { ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill(); }

        const lookX = Math.cos(rAim) * 5.5, lookY = Math.sin(rAim) * 5.5;
        const perpX = -Math.sin(rAim) * 4.5, perpY = Math.cos(rAim) * 4.5;
        ctx.fillStyle = '#261e30'; ctx.beginPath();
        ctx.arc(lookX + perpX, lookY + perpY, 2.3, 0, Math.PI * 2); ctx.arc(lookX - perpX, lookY - perpY, 2.3, 0, Math.PI * 2); ctx.fill();

        ctx.save(); ctx.rotate(rAim); App.drawWeaponSprite(ctx, f.weaponId, f.color, f.recoil || 0); ctx.restore();
      }

      const tagY = isMe ? -52 : -46;
      if (f.stunned) {
        ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(' ОГЛУШЁН', 0, tagY);
      } else if (isLeader) {
        ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.roundRect(-36, tagY - 11, 72, 16, 6); ctx.fill(); ctx.stroke();
        ctx.font = 'bold 10.5px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#92400e';
        ctx.fillText(f.streak >= 3 ? '[Лидер x2] КОРОЛЬ' : '[1] КОРОЛЬ', 0, tagY + 1);
      } else if (f.streak >= 3) {
        ctx.font = 'bold 11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#ea580c';
        ctx.fillText(`[x2]x${f.streak}`, 0, tagY);
      }

      if (isMe) {
        const label = ` зв. ВЫ · ${f.name}`;
        ctx.font = 'bold 11.5px "Comic Sans MS", cursive';
        const tw = Math.max(54, ctx.measureText(label).width + 12);
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.roundRect(-tw / 2, -40, tw, 15, 5); ctx.fill();
        ctx.textAlign = 'center'; ctx.fillStyle = '#fde047'; ctx.fillText(label, 0, -29);
      } else {
        ctx.font = '11px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#475569';
        ctx.fillText(f.name, 0, -31);
      }

      const barW = isMe ? 44 : 38;
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-barW / 2, -24, barW, 5);
      ctx.fillStyle = f.slowed ? '#f59e0b' : (f.hp / f.maxHp > 0.4 ? '#22c55e' : '#ef4444');
      ctx.fillRect(-barW / 2, -24, barW * clamp(f.hp / f.maxHp, 0, 1), 5);
      ctx.strokeStyle = isMe ? '#0284c7' : '#334155'; ctx.lineWidth = isMe ? 1.4 : 1; ctx.strokeRect(-barW / 2, -24, barW, 5);
      ctx.restore();
    });
  }

  App.drawTurrets = drawTurrets; App.drawUnits = drawUnits; App.drawHooks = drawHooks; App.drawFighters = drawFighters;
})();
