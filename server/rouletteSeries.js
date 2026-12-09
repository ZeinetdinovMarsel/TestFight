'use strict';

const Shared = require('../shared/constants');
const { PLAYER_COLORS, WEAPONS, ORDER_SUGGESTIONS, ROULETTE_CFG } = Shared;
const { RouletteEngine } = require('./rouletteEngine');

function startRouletteMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
  const participants = activeHumans.map(p => ({
    id: p.id, name: p.name, color: p.color, weaponId: p.weaponId || WEAPONS[0].id, isBot: false
  }));
  for (let b = 0; b < effectiveBots; b++) {
    const usedColors = new Set(participants.map(x => x.color));
    const color = PLAYER_COLORS.find(c => !usedColors.has(c)) || PLAYER_COLORS[(participants.length + b) % PLAYER_COLORS.length];
    const w = WEAPONS[b % WEAPONS.length];
    participants.push({
      id: `bot_${b + 1}`, name: botNames[b % botNames.length], color, weaponId: w.id, isBot: true
    });
  }

  clearTimers();
  room.participants = participants;
  room.lastResult = null;
  room.lastIntermission = null;
  room.currentRound = 1;

  const totalRounds = Math.max(5, Math.min(10, Number(room.roundsTotal) || ROULETTE_CFG.TOTAL_ROUNDS));
  room.rouletteEngine = new RouletteEngine({ roundsTotal: totalRounds });
  room.rouletteEngine.initMatch(participants);

  room.status = 'COUNTDOWN';
  room.countdownSec = 3;
  broadcast({
    type: 'match_countdown', mode: 'roulette', left: room.countdownSec, duration: room.duration,
    round: 1, roundsTotal: totalRounds, map: { w: 1120, h: 660 },
    participants: participants.map(p => ({ id: p.id, name: p.name, color: p.color })),
    spectatorIds: Array.from(room.players.values()).filter(p => p.isSpectator).map(p => p.id)
  });

  room.countdownTimer = setInterval(() => {
    room.countdownSec--;
    if (room.countdownSec <= 0) {
      clearInterval(room.countdownTimer);
      room.countdownTimer = null;
      room.status = 'PLAYING';
      room.lastTickAt = Date.now();
      broadcast({
        type: 'match_started', mode: 'roulette',
        round: 1, roundsTotal: totalRounds,
        map: { w: 1120, h: 660 }, snapshot: room.rouletteEngine.getSnapshot()
      });

      room.tickTimer = setInterval(() => {
        const now = Date.now();
        const dt = Math.min(0.05, (now - room.lastTickAt) / 1000);
        room.lastTickAt = now;
        room.rouletteEngine.step(dt);
        broadcast({ type: 'tick', mode: 'roulette', snapshot: room.rouletteEngine.getSnapshot() });

        if (room.rouletteEngine.phase === 'FINISHED') {
          clearInterval(room.tickTimer);
          room.tickTimer = null;
          const ranked = room.rouletteEngine.getRankedStandings();
          const champion = ranked[0];
          const loserPlayer = ranked[ranked.length - 1] || champion;
          const loser = { id: loserPlayer.id, name: loserPlayer.name, color: loserPlayer.color, weaponId: loserPlayer.weaponId };
          const pickSuggestion = () => ORDER_SUGGESTIONS[Math.floor(Math.random() * ORDER_SUGGESTIONS.length)];
          room.status = 'GAME_OVER';
          room.lastResult = {
            mode: 'roulette',
            champion,
            loser,
            standings: ranked.map((r, i) => ({
              rank: i + 1, name: r.name, color: r.color, weaponId: r.weaponId,
              stars: r.stars, diceVal: r.diceVal, isLoser: r.id === loser.id
            })),
            orderSuggestion: pickSuggestion()
          };
          broadcast({ type: 'game_over', result: room.lastResult });
        }
      }, 33);
    } else {
      broadcast({ type: 'countdown_tick', left: room.countdownSec, round: 1, roundsTotal: totalRounds });
    }
  }, 1000);
}

module.exports = { startRouletteMatch };
