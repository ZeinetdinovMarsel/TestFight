'use strict';

const Shared = require('../shared/constants');
const { FPS_CONST, FPS_WEAPON_SKINS } = Shared;
const { FpsEngine } = require('./fpsEngine');
const { buildParticipants, finishMatch, runCountdownAndLoop } = require('./modeRunner');
const { registerServerMode } = require('./modeRegistry');

function makeFpsStarter(fixedModeId) {
  return function startMatch({ room, broadcast, clearTimers, botNames }, activeHumans, effectiveBots) {
    const modeId = fixedModeId === 'fps' ? (room.fpsSubMode || 'fps') : fixedModeId;
    const isFfa = modeId !== 'fps';
    const defDur = modeId === 'fps_gg' ? FPS_CONST.GG_DURATION_SEC : (modeId === 'fps_infect' ? 80 : FPS_CONST.DM_DURATION_SEC);
    const skins = FPS_WEAPON_SKINS || [{ id: 'classic' }];
    const participants = buildParticipants(activeHumans, effectiveBots, botNames, {
      pickHuman: p => ({ fpsSkinId: p.fpsSkinId || 'asiimov' }),
      pickBot: b => ({ fpsSkinId: skins[b % skins.length].id })
    });
    room.participants = participants;
    room.lastResult = null;
    room.lastIntermission = null;
    room.currentRound = 1;

    const roundsToWin = isFfa ? 1 : Math.max(2, Math.min(3, Number(room.roundsTotal) || 2));
    const eng = new FpsEngine({
      modeId, roundsToWin,
      duration: room.duration || defDur,
      mapId: room.fpsMapId || 'random',
      prevMapId: room.lastFpsMapId || null
    });
    room.lastFpsMapId = eng.mapDef.id;
    eng.initMatch(participants);
    room.activeEngine = eng;
    room.modeState.fps = eng;

    runCountdownAndLoop({
      room, broadcast, clearTimers, mode: modeId,
      round: 1, roundsTotal: isFfa ? 1 : roundsToWin,
      map: { w: FPS_CONST.RENDER_W, h: FPS_CONST.RENDER_H },
      participants,
      countdownOnlyPayload: eng.getInitPayload(),
      getSnapshot: () => eng.getSnapshotFor(null),
      getSnapshotFor: vid => eng.getSnapshotFor(vid),
      onStep: dt => { eng.step(dt); return eng.phase !== 'FINISHED'; },
      onFinished: () => {
        const { winnerTeam, champion, loser, ranked } = eng.getFinalOutcome();
        finishMatch({
          room, broadcast,
          result: {
            mode: modeId, isFfa,
            mapName: eng.mapDef.name, mapIcon: eng.mapDef.icon,
            winnerTeam, ctWins: eng.ctWins, tWins: eng.tWins,
            champion: { id: champion.id, name: champion.name, color: champion.color, team: champion.team },
            loser: { id: loser.id, name: loser.name, color: loser.color, team: loser.team },
            standings: ranked.map((p, i) => ({
              rank: i + 1, id: p.id, name: p.name, color: p.color, team: p.team,
              kills: p.kills, deaths: p.deaths, dmgDealt: p.dmgDealt, ggLevel: p.ggLevel || 0,
              plants: p.plants, defuses: p.defuses, score: p.score,
              armorBonus: p.armorBonus, isBot: p.isBot, isLoser: p.id === loser.id
            }))
          }
        });
      }
    });
  };
}

function registerFpsVariant(modeId) {
  registerServerMode(modeId, {
    startMatch: makeFpsStarter(modeId),
    getEngine: room => room.modeState.fps || null,
    setInput: (room, id, msg) => room.modeState.fps && room.modeState.fps.setInput(id, msg),
    handleAction: (room, player, msg) => room.modeState.fps && room.modeState.fps.handleAction(player.id, msg),
    onPong: (room, id, msg) => room.modeState.fps && room.modeState.fps.onPong(id, msg),
    onDisconnect: (room, id) => room.modeState.fps && room.modeState.fps.markDisconnected(id),
    getHandshakeExtra: room => (room.modeState.fps ? room.modeState.fps.getInitPayload() : {}),
    getSnapshot: room => (room.modeState.fps ? room.modeState.fps.getSnapshotFor(null) : null),
    getSnapshotFor: (room, id) => (room.modeState.fps ? room.modeState.fps.getSnapshotFor(id) : null),
    getHandshakeSnapshot: (room, id) => (room.modeState.fps ? room.modeState.fps.getHandshakeSnapshotFor(id) : null),
    getMapDims: () => ({ w: FPS_CONST.RENDER_W, h: FPS_CONST.RENDER_H })
  });
}

['fps', 'fps_dm', 'fps_gg', 'fps_loot', 'fps_infect'].forEach(registerFpsVariant);

module.exports = { makeFpsStarter };
