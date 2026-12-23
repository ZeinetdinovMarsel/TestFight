'use strict';

const Shared = require('../shared/constants');
const { ORDER_SUGGESTIONS, getWeaponById } = Shared;

function getSeriesContenders(room) {
  const all = Array.from(room.seriesStats.values()).filter(s => s.isBot || room.players.has(s.id));
  const humans = all.filter(s => !s.isBot);
  return humans.length >= 2 ? humans : all;
}

function buildSeriesStandings(room, forcedLoserId = null) {
  const contenders = getSeriesContenders(room);
  const sorted = [...contenders].sort((a, b) => {
    if (forcedLoserId) {
      if (a.id === forcedLoserId) return 1;
      if (b.id === forcedLoserId) return -1;
    }
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return b.damageDealt - a.damageDealt;
  });
  const lastId = forcedLoserId || (sorted.length ? sorted[sorted.length - 1].id : null);
  return sorted.map((s, idx) => ({
    rank: idx + 1,
    id: s.id,
    name: s.name,
    color: s.color,
    weaponId: s.weaponId,
    weaponName: getWeaponById(s.weaponId).name,
    weaponIcon: getWeaponById(s.weaponId).icon,
    isBot: s.isBot,
    score: s.score,
    kills: s.kills,
    deaths: s.deaths,
    damageDealt: Math.round(s.damageDealt),
    starsCollected: s.starsCollected,
    isLoser: s.id === lastId
  }));
}

function finishEntireMatch(room, broadcast, result) {
  room.status = 'GAME_OVER';
  if (room.scheduleGameOverReset) room.scheduleGameOverReset(45);
  room.lastResult = { ...result, autoResetLeft: room.gameOverLeft || 0 };
  broadcast({ type: 'game_over', result: room.lastResult, autoResetLeft: room.gameOverLeft || 0 });
}

function handleRoundCompletion({ room, broadcast, startRoundNumber, beginLiveSimulation, resetToLobby }) {
  if (room.roundsTotal === 1) {
    finishEntireMatch(room, broadcast, {
      loser: room.engine.loser ? {
        id: room.engine.loser.id,
        name: room.engine.loser.name,
        color: room.engine.loser.color,
        weaponId: room.engine.loser.weaponId,
        score: room.engine.loser.score,
        isBot: room.engine.loser.isBot
      } : null,
      standings: room.engine.standings,
      orderSuggestion: room.engine.orderSuggestion,
      roundsTotal: 1,
      elapsed: Math.round(room.engine.elapsed)
    });
    return;
  }

  if (room.inSeriesOvertime) {
    const otLoser = room.engine.loser;
    const standings = buildSeriesStandings(room, otLoser ? otLoser.id : null);
    const loserRow = standings.find(s => s.isLoser) || standings[standings.length - 1];
    finishEntireMatch(room, broadcast, {
      loser: loserRow,
      standings,
      orderSuggestion: room.engine.orderSuggestion || ORDER_SUGGESTIONS[0],
      roundsTotal: room.roundsTotal,
      elapsed: Math.round(room.engine.elapsed)
    });
    return;
  }

  for (const f of room.engine.fighters) {
    const entry = room.seriesStats.get(f.id);
    if (entry) {
      entry.score += f.score;
      entry.kills += f.kills;
      entry.deaths += f.deaths;
      entry.damageDealt += f.damageDealt;
      entry.starsCollected += f.starsCollected;
    }
  }

  if (room.currentRound < room.roundsTotal) {
    room.status = 'INTERMISSION';
    room.intermissionSec = 5;
    const payload = {
      round: room.currentRound,
      roundsTotal: room.roundsTotal,
      roundStandings: room.engine.standings,
      seriesStandings: buildSeriesStandings(room),
      left: room.intermissionSec
    };
    room.lastIntermission = payload;
    broadcast({ type: 'round_intermission', ...payload });

    if (room.intermissionTimer) { clearInterval(room.intermissionTimer); room.intermissionTimer = null; }
    const intMs = (room.timing && room.timing.intermissionMs) || 1000;
    room.intermissionTimer = setInterval(() => {
      room.intermissionSec--;
      if (room.intermissionSec <= 0) {
        clearInterval(room.intermissionTimer);
        room.intermissionTimer = null;
        room.lastIntermission = null;
        startRoundNumber(room.currentRound + 1);
      } else {
        broadcast({ type: 'intermission_tick', left: room.intermissionSec });
      }
    }, intMs);
    return;
  }

  const contenders = getSeriesContenders(room);
  const minTotal = Math.min(...contenders.map(c => c.score));
  const tiedBottom = contenders.filter(c => c.score === minTotal);

  if (tiedBottom.length > 1 && contenders.length >= 2) {
    room.inSeriesOvertime = true;
    room.engine.skipOvertime = false;
    room.engine.startOvertimeForIds(tiedBottom.map(t => t.id));
    beginLiveSimulation();
    return;
  }

  const standings = buildSeriesStandings(room);
  if (!standings.length) {
    if (resetToLobby) resetToLobby('Недостаточно игроков в комнате');
    else { room.status = 'LOBBY'; broadcast({ type: 'reset_lobby', notice: 'Недостаточно игроков в комнате', players: [] }); }
    return;
  }
  const loserRow = standings[standings.length - 1];
  const suggestion = ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
  finishEntireMatch(room, broadcast, {
    loser: loserRow,
    standings,
    orderSuggestion: suggestion,
    roundsTotal: room.roundsTotal,
    elapsed: room.duration * room.roundsTotal
  });
}

module.exports = { handleRoundCompletion };
