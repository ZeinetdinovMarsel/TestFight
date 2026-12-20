(() => {
  'use strict';

  const App = window.PencilApp;
  const { ctx, state } = App;
  const INK = '#261e30';

  function hatchPat(col, step = 7) {
    return (App.sketchIcons && App.sketchIcons.getHatchPattern && App.sketchIcons.getHatchPattern(ctx, col, step)) || col;
  }

  function pencilBox(cx, cy, w, h, fill, stroke = INK, lw = 2.2) {
    if (App.pencilKit && App.pencilKit.sketchBox) {
      App.pencilKit.sketchBox(ctx, cx, cy, w, h, fill || '#fffdf4', 850 + Math.round(cx * 0.05 + cy * 0.03), stroke, lw, state.sketchFrame || 0, 8);
      return;
    }
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = fill || '#fffdf4';
    ctx.beginPath(); ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 10); ctx.fill();
    ctx.fillStyle = hatchPat('rgba(38,30,48,0.12)', 8); ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  function getScamRoomRects(players) {
    const list = (players || []).slice(0, 12);
    const rows = Math.ceil(list.length / 4);
    const cols = 4, w = 232, h = rows > 2 ? 124 : 158, gx = 20, gy = rows > 2 ? 16 : 22;
    const totalW = cols * w + (cols - 1) * gx;
    const sx = 560 - totalW * 0.5 + w * 0.5;
    const sy = rows > 2 ? 186 : 205;
    return list.map((p, idx) => ({
      id: p.id, x: sx + (idx % cols) * (w + gx), y: sy + Math.floor(idx / cols) * (h + gy), w, h, p
    }));
  }

  function getScamPickRects() {
    return [
      { id: 'green', x: 185, y: 468, w: 245, h: 120 },
      { id: 'red', x: 465, y: 468, w: 245, h: 120 }
    ];
  }

  function drawBgAndRibbon(snap) {
    ctx.fillStyle = '#fffdf4'; ctx.fillRect(0, 0, 1120, 660);
    ctx.strokeStyle = 'rgba(130,165,195,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 28; x < 1120; x += 34) { ctx.moveTo(x, 0); ctx.lineTo(x, 660); }
    for (let y = 34; y < 660; y += 34) { ctx.moveTo(0, y); ctx.lineTo(1120, y); }
    ctx.stroke();

    pencilBox(560, 34, 1046, 48, '#fffdf4', INK, 2.3);
    const mod = snap.mod || {};
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`SCAM LINE  |  Раунд ${snap.round}/${snap.roundsTotal}: ${mod.name || ''}`, 56, 40, 860);
    ctx.textAlign = 'right'; ctx.fillStyle = snap.phaseLeft <= 5 ? '#dc2626' : '#15803d';
    ctx.fillText(`${Math.ceil(snap.phaseLeft || 0)}с`, 1058, 40);
  }

  function drawPickPartner(snap, nowSec) {
    const me = (snap.players || []).find(p => p.id === state.myId);
    ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center';
    ctx.fillStyle = me && me.inPair ? '#15803d' : '#0284c7';
    ctx.fillText(
      me && me.inPair
        ? `ПАРА НАЙДЕНА! ЖДЁМ ОСТАЛЬНЫХ ИГРОКОВ (${Math.ceil(snap.phaseLeft || 0)}с)...`
        : 'ШАГ 1/3: КЛИКНИ ПО ИГРОКУ, ЧТОБЫ ПОЗВАТЬ ЕГО В ПРИВАТНЫЙ ЧАТ!',
      560, 96
    );

    getScamRoomRects(snap.players || []).forEach(r => {
      const p = r.p, isMe = p.id === state.myId;
      const bg = p.inPair ? '#e2e8f0' : (p.invitingMe ? '#fef08a' : (p.invitedByMe ? '#dbeafe' : '#fffdf4'));
      const border = p.invitingMe ? '#d97706' : (p.invitedByMe ? '#0284c7' : (isMe ? '#16a34a' : INK));
      pencilBox(r.x, r.y, r.w, r.h, bg, border, p.invitingMe ? 3.2 : 2.1);
      if (p.invitingMe) {
        ctx.save(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -nowSec * 28;
        ctx.strokeRect(r.x - r.w * 0.5 - 4, r.y - r.h * 0.5 - 4, r.w + 8, r.h + 8);
        ctx.restore();
      }

      ctx.fillStyle = p.color || '#334155'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(r.x, r.y - 34, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 15px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText(`${p.name.slice(0, 13)}${isMe ? ' (ТЫ)' : ''}`, r.x, r.y + 8);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = '#15803d';
      ctx.fillText(`Очки: ${p.score}`, r.x, r.y + 30);

      let stTxt = isMe ? (p.inPair ? 'ТЫ В ПАРЕ! ЖДЁМ ОСТАЛЬНЫХ' : 'Твоя комната (выбирай!)') : (p.inPair ? 'УЖЕ В ЗВОНКЕ' : 'НАЖМИ -> ПОЗВАТЬ В ЧАТ');
      let stCol = '#475569';
      if (!isMe && !p.inPair) {
        if (p.invitingMe) { stTxt = 'ЗОВЁТ ТЕБЯ — ПРИНЯТЬ!'; stCol = '#b45309'; }
        else if (p.invitedByMe) { stTxt = 'ВЫЗОВ ОТПРАВЛЕН...'; stCol = '#0284c7'; }
        else stCol = '#16a34a';
      }
      ctx.font = 'bold 11.5px "Comic Sans MS", cursive'; ctx.fillStyle = stCol;
      ctx.fillText(stTxt, r.x, r.y + 56);
    });
  }

  function drawChatPickStage(snap) {
    const mp = snap.myPair;
    const mult = (snap.mod && snap.mod.mult) || 1;
    // Left side: Partner Info + Payoff Matrix + Green/Red Canvas Buttons
    pencilBox(325, 160, 560, 132, '#fffdf4', INK, 2.4);
    if (mp) {
      ctx.fillStyle = mp.partnerColor || '#64748b'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(105, 160, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = 'bold 18px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
      ctx.fillText(`НА ЛИНИИ: ${mp.partnerName}`, 152, 146);
      ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.fillStyle = mp.partnerLocked ? '#16a34a' : '#d97706';
      ctx.fillText(mp.partnerLocked ? 'Собеседник уже НАЖАЛ кнопку!' : `Собеседник думает... (Очки: ${mp.partnerScore})`, 152, 174);
      ctx.fillStyle = '#0284c7'; ctx.fillText((snap.mod && snap.mod.desc) || '', 152, 198, 430);
    } else {
      ctx.font = 'bold 16px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
      ctx.fillText('Режим зрителя — пары общаются в чатах...', 325, 166);
    }

    // Matrix Box
    pencilBox(325, 305, 560, 118, '#f8fafc', '#64748b', 2);
    ctx.font = 'bold 13.5px "Comic Sans MS", cursive'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`МАТРИЦА СКАМА (${mult > 1 ? `ФИНАЛ x${mult}` : 'СТАНДАРТ'}):`, 68, 268);
    ctx.fillStyle = '#15803d'; ctx.fillText(`- Оба ЗЕЛЁНАЯ -> Оба +${1 * mult}`, 68, 294);
    ctx.fillStyle = '#b45309'; ctx.fillText(`- Один КРАСНАЯ, другой ЗЕЛЁНАЯ -> КРАСНОМУ +${3 * mult}, ЗЕЛЁНОМУ -${1 * mult}`, 68, 318);
    ctx.fillStyle = '#dc2626'; ctx.fillText(`- Оба КРАСНАЯ -> Оба -${2 * mult} (теряют оба!)`, 68, 342);

    // Step instruction ribbon right above choice buttons
    ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = mp && mp.myLocked ? '#15803d' : '#0284c7';
    ctx.fillText(
      mp && mp.myLocked
        ? 'ТВОЙ ВЫБОР ЗАКРЕПЛЁН — ЖДЁМ ВСКРЫТИЯ ВСЕХ ПАР!'
        : '1. Поболтай в чате справа  ->  2. Выбери кнопку ниже  ->  3. Жми [Пробел] Зафиксировать!',
      325, 392
    );

    // Big Interactive Choice Buttons
    getScamPickRects().forEach(rc => {
      const isG = rc.id === 'green';
      const chosen = mp && mp.myPick === rc.id;
      const fill = isG ? (chosen ? '#86efac' : '#dcfce7') : (chosen ? '#fca5a5' : '#fee2e2');
      const stroke = isG ? '#15803d' : '#b91c1c';
      pencilBox(rc.x, rc.y, rc.w, rc.h, fill, stroke, chosen ? 4.2 : 2.2);
      ctx.font = 'bold 21px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = stroke;
      ctx.fillText(isG ? 'ЗЕЛЁНАЯ' : 'КРАСНАЯ', rc.x, rc.y - 8);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.fillStyle = INK;
      ctx.fillText(isG ? `Доверие (+${1 * mult} / -${1 * mult})` : `СКАМ (+${3 * mult} / -${2 * mult})`, rc.x, rc.y + 18);
      if (chosen) {
        ctx.fillStyle = stroke; ctx.fillText(mp.myLocked ? '[ ЗАФИКСИРОВАНО ]' : '[ ВЫБРАНО ]', rc.x, rc.y + 42);
      }
    });

    // Right Box Frame behind live DOM Chat overlay
    pencilBox(865, 348, 425, 524, '#fffdf4', INK, 2.5);
    ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#0284c7';
    ctx.fillText('ЧАТ ТЕЛЕФОННОЙ ЛИНИИ (1-НА-1)', 865, 114);
  }

  function drawRevealStage(snap) {
    ctx.font = 'bold 20px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#dc2626';
    ctx.fillText('ВСКРЫТИЕ КНОПОК И НАЧИСЛЕНИЕ ОЧКОВ!', 560, 96);

    const list = snap.revealPairs || [];
    list.slice(0, 6).forEach((rp, idx) => {
      const col = idx % 2, row = Math.floor(idx / 2);
      const cx = 310 + col * 500, cy = 195 + row * 145;
      pencilBox(cx, cy, 468, 122, '#fffdf4', INK, 2.3);
      const drawBadge = (bx, name, pick, delta) => {
        const isR = pick === 'red';
        pencilBox(bx, cy - 8, 175, 68, isR ? '#fee2e2' : '#dcfce7', isR ? '#dc2626' : '#16a34a', 2.4);
        ctx.font = 'bold 13px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = INK;
        ctx.fillText(name.slice(0, 12), bx, cy - 18);
        ctx.font = 'bold 14px "Comic Sans MS", cursive'; ctx.fillStyle = isR ? '#dc2626' : '#15803d';
        ctx.fillText(`${isR ? 'КРАСНАЯ' : 'ЗЕЛЁНАЯ'} (${delta >= 0 ? `+${delta}` : delta})`, bx, cy + 8);
      };
      const res = rp.res || { da: 0, db: 0, tag: '' };
      drawBadge(cx - 122, rp.aName, rp.aPick, res.da);
      drawBadge(cx + 122, rp.bName, rp.bPick, res.db);
      ctx.font = 'bold 12px "Comic Sans MS", cursive'; ctx.textAlign = 'center'; ctx.fillStyle = '#b45309';
      ctx.fillText(res.tag || '', cx, cy + 45);
    });
  }

  App.getScamRoomRects = getScamRoomRects;
  App.getScamPickRects = getScamPickRects;
  App.drawScamScene = function drawScamScene(snap, nowSec = 0, dt = 0.016) {
    if (!snap || snap.mode !== 'scam_line') return;
    drawBgAndRibbon(snap);
    if (snap.phase === 'PICK_PARTNER') drawPickPartner(snap, nowSec);
    else if (snap.phase === 'CHAT_PICK') drawChatPickStage(snap);
    else drawRevealStage(snap);
    if (App.drawEffectsAndParticles) App.drawEffectsAndParticles(dt);
  };
})();
