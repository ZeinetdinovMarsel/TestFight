'use strict';

const Shared = require('../shared/constants');
const { PLAYER_COLORS, WEAPONS, ORDER_SUGGESTIONS } = Shared;

function buildParticipants(activeHumans, effectiveBots, botNames, opts = {}) {
  const pickHuman = opts.pickHuman || (p => ({ weaponId: p.weaponId || WEAPONS[0].id }));
  const pickBot = opts.pickBot || (b => ({ weaponId: WEAPONS[b % WEAPONS.length].id }));

  const participants = activeHumans.map(p => ({
    id: p.id, name: p.name, color: p.color, isBot: false,
    ...pickHuman(p)
  }));

  for (let b = 0; b < effectiveBots; b++) {
    const usedColors = new Set(participants.map(x => x.color));
    const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    participants.push({
      id: `bot_${b + 1}`,
      name: botNames[b % botNames.length],
      color,
      isBot: true,
      ...pickBot(b, participants)
    });
  }
  return participants;
}

function pickOrderSuggestion() {
  return ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
}

function finishMatch({ room, broadcast, result }) {
  room.status = 'GAME_OVER';
  if (room.scheduleGameOverReset) room.scheduleGameOverReset(45);
  room.lastResult = {
    orderSuggestion: pickOrderSuggestion(),
    ...result,
    autoResetLeft: room.gameOverLeft || 0
  };
  broadcast({ type: 'game_over', result: room.lastResult, autoResetLeft: room.gameOverLeft || 0 });
}

function sendScoped(room, broadcast, payloadFn, isPureTick = false) {
  let sentCount = 0;
  for (const p of room.players.values()) {
    if (p.ws && p.ws.readyState === 1) {
      if (isPureTick && p.ws.bufferedAmount > 131072) { sentCount++; continue; }
      try { p.ws.send(JSON.stringify(payloadFn(p.id))); } catch { try { p.ws.terminate(); } catch {} }
      sentCount++;
    }
  }
  if (sentCount === 0) broadcast(payloadFn(null));
}

function runCountdownAndLoop({
  room, broadcast, clearTimers, mode, round, roundsTotal, map,
  participants, spectatorIds, extraPayload = {}, countdownOnlyPayload = {},
  getSnapshot, getSnapshotFor, onStep, onFinished
}) {
  const timing = room.timing || {};
  const cdMs = timing.countdownMs || 1000;
  const tickMs = timing.tickMs || 33;

  clearTimers();
  room.status = 'COUNTDOWN';
  room.countdownSec = 3;

  broadcast({
    type: 'match_countdown',
    mode,
    left: room.countdownSec,
    duration: room.duration,
    round,
    roundsTotal,
    map,
    ...extraPayload,
    ...countdownOnlyPayload,
    participants: participants.map(p => ({ id: p.id, name: p.name, color: p.color, isBot: Boolean(p.isBot), roleId: p.roleId, kartId: p.kartId })),
    spectatorIds: spectatorIds || Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
  });

  function beginLoop() {
    room.lastIntermission = null;
    room.status = 'PLAYING';
    room.lastTickAt = Date.now();
    const emitSnap = (type, viewerId) => ({
      type, mode, round, roundsTotal, map, ...extraPayload,
      snapshot: getSnapshotFor ? getSnapshotFor(viewerId) : getSnapshot()
    });
    if (getSnapshotFor) sendScoped(room, broadcast, vid => emitSnap('match_started', vid), false);
    else broadcast(emitSnap('match_started', null));

    room.tickTimer = setInterval(() => {
      try {
        const now = Date.now();
        const dt = Math.max(0, Math.min(0.05, (now - room.lastTickAt) / 1000));
        room.lastTickAt = now;
        const alive = onStep(dt);
        if (room.status !== 'PLAYING') {
          if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
          return;
        }
        if (getSnapshotFor) {
          sendScoped(room, broadcast, vid => {
            const snap = getSnapshotFor(vid);
            return { type: 'tick', mode, snapshot: snap };
          }, true);
        } else {
          broadcast({ type: 'tick', mode, snapshot: getSnapshot() });
        }
        if (!alive && onFinished) {
          clearInterval(room.tickTimer);
          room.tickTimer = null;
          onFinished(getSnapshot());
        }
      } catch (err) {
        if (room.tickTimer) { clearInterval(room.tickTimer); room.tickTimer = null; }
        console.error('[modeRunner tick error]', mode, err && err.message);
      }
    }, tickMs);
  }

  room.countdownTimer = setInterval(() => {
    room.countdownSec--;
    if (room.countdownSec <= 0) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      beginLoop();
    } else {
      broadcast({ type: 'countdown_tick', left: room.countdownSec, round, roundsTotal });
    }
  }, cdMs);
}

function runIntermission({ room, broadcast, payload, sec, onComplete }) {
  if (room.intermissionTimer) { clearInterval(room.intermissionTimer); room.intermissionTimer = null; }
  const intMs = (room.timing && room.timing.intermissionMs) || 1000;
  room.status = 'INTERMISSION';
  room.intermissionSec = sec;
  room.lastIntermission = { ...payload, left: room.intermissionSec };
  broadcast({ type: 'round_intermission', ...room.lastIntermission });

  room.intermissionTimer = setInterval(() => {
    room.intermissionSec--;
    if (room.intermissionSec <= 0) {
      clearInterval(room.intermissionTimer);
      room.intermissionTimer = null;
      room.lastIntermission = null;
      onComplete();
    } else {
      broadcast({ type: 'intermission_tick', left: room.intermissionSec });
    }
  }, intMs);
}

module.exports = { buildParticipants, pickOrderSuggestion, finishMatch, runCountdownAndLoop, runIntermission };
