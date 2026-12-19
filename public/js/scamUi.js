(() => {
  'use strict';

  const App = window.PencilApp;
  const { $, state, escapeHtml, registerMode, renderVerdictShell, buildStandingsTable, Shared } = App;
  const { SCAM_QUICK_PHRASES } = Shared;

  let chatWrap = null, lastChatSig = '';

  function removeChatOverlay() {
    if (chatWrap && chatWrap.parentNode) chatWrap.parentNode.removeChild(chatWrap);
    chatWrap = null; lastChatSig = '';
  }

  function sendChatMsg(txt) {
    const clean = String(txt || '').trim();
    if (!clean || state.gameMode !== 'scam_line' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    App.send({ type: 'input', action: 'chat', text: clean });
  }

  function sendPick(btn, lock) {
    if (state.gameMode !== 'scam_line' || state.roomStatus !== 'PLAYING' || state.isSpectator) return;
    App.send({ type: 'input', action: 'pick', btn, lock });
  }

  function ensureChatOverlay() {
    if (chatWrap || typeof document === 'undefined') return chatWrap;
    const host = $('canvasWrap');
    if (!host) return null;
    chatWrap = document.createElement('div');
    chatWrap.id = 'scamChatBox';
    chatWrap.className = 'scam-chat-box';
    chatWrap.style.display = 'none';
    chatWrap.innerHTML = `
      <div id="scamChatLog" style="flex:1;overflow-y:auto;background:#f8fafc;border:2px solid #261e30;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:5px;font-size:12px;"></div>
      <div id="scamQuickRow" style="display:flex;flex-wrap:wrap;gap:4px;"></div>
      <div style="display:flex;gap:5px;">
        <input id="scamChatInput" type="text" maxlength="100" placeholder="Напиши в линию..." style="flex:1;padding:6px 8px;border:2px solid #261e30;border-radius:7px;font-size:12px;background:#fffdf4;" />
        <button type="button" id="scamChatSend" class="button" style="padding:6px 10px;font-size:12px;background:#0284c7;color:#fff;">Шли</button>
      </div>
    `;
    host.appendChild(chatWrap);
    const qr = $('scamQuickRow');
    if (qr) {
      SCAM_QUICK_PHRASES.forEach((phrase, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'button secondary';
        b.style.cssText = 'padding:3px 6px;font-size:10.5px;';
        b.textContent = phrase;
        b.onclick = () => sendChatMsg(SCAM_QUICK_PHRASES[i]);
        qr.appendChild(b);
      });
    }
    const inp = $('scamChatInput');
    if (inp) {
      inp.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Enter' && inp.value.trim()) { sendChatMsg(inp.value); inp.value = ''; e.preventDefault(); }
      });
    }
    if ($('scamChatSend')) {
      $('scamChatSend').onclick = () => {
        if (inp && inp.value.trim()) { sendChatMsg(inp.value); inp.value = ''; }
      };
    }
    return chatWrap;
  }

  function syncChatOverlay(snap) {
    const box = ensureChatOverlay();
    if (!box) return;
    const show = Boolean(snap && snap.phase === 'CHAT_PICK' && snap.myPair && !state.isSpectator);
    box.style.display = show ? 'flex' : 'none';
    if (!show) {
      const inp = $('scamChatInput');
      if (inp && inp.value) inp.value = '';
      return;
    }
    const msgs = (snap.myPair && snap.myPair.chat) || [];
    const sig = msgs.map(m => m.id).join(',');
    if (sig !== lastChatSig) {
      lastChatSig = sig;
      const log = $('scamChatLog');
      if (log) {
        log.innerHTML = msgs.map(m => {
          const mine = m.senderId === state.myId;
          const cStr = App.safeColor ? App.safeColor(m.col, '#cbd5e1') : escapeHtml(m.col || '#cbd5e1');
          return `<div style="background:${mine ? '#e0f2fe' : '#fffdf4'};border:1.5px solid ${cStr};border-radius:7px;padding:4px 7px;align-self:${mine ? 'flex-end' : 'flex-start'};max-width:92%;"><b style="color:${cStr};">${escapeHtml(m.senderName)}:</b> ${escapeHtml(m.text)}</div>`;
        }).join('');
        log.scrollTop = log.scrollHeight;
      }
    }
  }

  function mountScamHud(bar) {
    if (!bar) return;
    bar.innerHTML = `
      <button type="button" id="scBtnGreen" class="button" style="background:#16a34a;color:#fff;padding:8px 14px;font-size:13px;">[1] ЗЕЛЁНАЯ (+1 / -1)</button>
      <button type="button" id="scBtnRed" class="button" style="background:#dc2626;color:#fff;padding:8px 14px;font-size:13px;">[2] КРАСНАЯ (+3 / -2)</button>
      <button type="button" id="scBtnLock" class="button" style="background:#f59e0b;color:#fff;padding:8px 14px;font-size:13px;">[Пробел] Зафиксировать</button>
      <div class="hud-pill" id="scHintPill">Выбери напарника -> поболтай в чате -> жми Зелёную или Красную!</div>
    `;
    $('scBtnGreen').onclick = e => { sendPick('green', false); e.currentTarget.blur(); };
    $('scBtnRed').onclick = e => { sendPick('red', false); e.currentTarget.blur(); };
    $('scBtnLock').onclick = e => {
      const mp = state.latestSnap && state.latestSnap.myPair;
      sendPick((mp && mp.myPick) || 'green', true);
      e.currentTarget.blur();
    };
  }

  function updateScamHud(snap) {
    if (!snap || snap.mode !== 'scam_line') return;
    syncChatOverlay(snap);
    const me = (snap.players || []).find(p => p.id === state.myId);
    const mp = snap.myPair;
    if ($('hudMyStats')) $('hudMyStats').textContent = me ? `Очки: ${me.score}${mp ? ` · Выбор: ${mp.myPick === 'red' ? 'КРАСНАЯ' : 'ЗЕЛЁНАЯ'}` : ''}` : 'Зритель';
    const badge = $('hudPhaseBadge');
    if (badge) {
      badge.textContent = snap.phase === 'PICK_PARTNER' ? 'Выбор пары!' : (snap.phase === 'CHAT_PICK' ? 'Линия чата + выбор' : 'Вскрытие!');
      badge.classList.remove('hidden');
    }
    const canPick = snap.phase === 'CHAT_PICK' && Boolean(mp) && !mp.myLocked && !state.isSpectator;
    const mult = (snap.mod && snap.mod.mult) || 1;
    if ($('scBtnGreen')) { $('scBtnGreen').disabled = !canPick; $('scBtnGreen').textContent = `[1] ЗЕЛЁНАЯ (+${mult} / -${mult})`; }
    if ($('scBtnRed')) { $('scBtnRed').disabled = !canPick; $('scBtnRed').textContent = `[2] КРАСНАЯ (+${3 * mult} / -${2 * mult})`; }
    if ($('scBtnLock')) {
      $('scBtnLock').disabled = !canPick;
      $('scBtnLock').textContent = mp && mp.myLocked ? 'Зафиксировано!' : '[Пробел] Зафиксировать';
    }
  }

  function renderScamGameOverHtml(res) {
    removeChatOverlay();
    const champ = res.champion || {}, loser = res.loser || {};
    const rows = (res.standings || []).map(s => `
      <tr class="${s.isLoser ? 'row-loser' : ''}">
        <td>${s.rank === 1 ? '[1]' : s.isLoser ? '[Заказ]' : s.rank}</td>
        <td><span class="roster-dot" style="display:inline-block;width:9px;height:9px;background:${App.safeColor ? App.safeColor(s.color) : escapeHtml(s.color)};margin-right:5px;"></span>${escapeHtml(s.name)}</td>
        <td><b>${s.score}</b></td>
        <td>${s.scams} / ${s.trusts || 0}</td>
        <td>${s.isLoser ? 'ЗАКАЗЫВАЕТ' : (s.rank === 1 ? 'Король Линии!' : 'Спасён')}</td>
      </tr>`).join('');
    return renderVerdictShell({
      stamp: `SCAM LINE · ЧЕМПИОН: [1] ${escapeHtml(champ.name || '—')}`,
      subtitle: 'Попался на скаме и набрал меньше всех очков — оплачивает заказ:',
      loserIcon: '[Заказ]', loserName: loser.name || '—', loserColor: loser.color || '#dc2626',
      tableHtml: buildStandingsTable(['#', 'Игрок', 'Очки', 'Скамы/Союз', 'Итог'], rows),
      orderSuggestion: res.orderSuggestion
    });
  }

  registerMode('scam_line', {
    onReset: removeChatOverlay,
    sendInput() {},
    drawScene(dt, nowSec, snap) { if (App.drawScamScene) App.drawScamScene(snap, nowSec, dt); },
    onCanvasClick(mx, my) {
      if (typeof document !== 'undefined' && document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return false;
      const snap = state.latestSnap;
      if (!snap || state.isSpectator) return;
      if (snap.phase === 'PICK_PARTNER' && App.getScamRoomRects) {
        const hit = App.getScamRoomRects(snap.players || []).find(r => r.id !== state.myId && !r.p.inPair
          && mx >= r.x - r.w * 0.5 && mx <= r.x + r.w * 0.5 && my >= r.y - r.h * 0.5 && my <= r.y + r.h * 0.5);
        if (hit) App.send({ type: 'input', action: 'invite', targetId: hit.id });
      } else if (snap.phase === 'CHAT_PICK' && snap.myPair && !snap.myPair.myLocked && App.getScamPickRects) {
        const hit = App.getScamPickRects().find(r => mx >= r.x - r.w * 0.5 && mx <= r.x + r.w * 0.5 && my >= r.y - r.h * 0.5 && my <= r.y + r.h * 0.5);
        if (hit) sendPick(hit.id, false);
      }
    },
    onKeyDown(e) {
      if (typeof document !== 'undefined' && document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return false;
      const snap = state.latestSnap;
      if (!snap || snap.phase !== 'CHAT_PICK' || !snap.myPair || snap.myPair.myLocked) return false;
      if (e.code === 'Digit1') { sendPick('green', false); return true; }
      if (e.code === 'Digit2') { sendPick('red', false); return true; }
      if (e.code === 'Space') { sendPick(snap.myPair.myPick || 'green', true); return true; }
      return false;
    },
    getRoundBadge(snap) { return snap ? `Раунд ${snap.round}/${snap.roundsTotal}` : 'Scam Line'; },
    mountHud: mountScamHud,
    updateHud: updateScamHud,
    renderGameOverHtml: renderScamGameOverHtml
  });
})();
