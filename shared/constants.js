(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./arenaConfig'),
      require('./weaponsCore'),
      require('./weaponsExpanded'),
      require('./weaponsMore'),
      require('./physics'),
      require('./mapGenerator'),
      require('./autobattleRoles'),
      require('./raceConfig'),
      require('./fallguysCourses'),
      require('./buckshotConfig'),
      require('./diceDropConfig'),
      require('./boardConfig'),
      require('./rouletteConfig'),
      require('./derbyConfig'),
      require('./randomFairness'),
      require('./fpsMaps'),
      require('./fpsConfig'),
      require('./fpsPhysics'),
      require('./kothConfig'),
      require('./mkConfig'),
      require('./footballConfig'),
      require('./mindLuckConfig'),
      require('./marbleConfig'),
      require('./liarsConfig'),
      require('./scamConfig'),
      require('./bombermanConfig'),
      require('./bladeBallConfig'),
      require('./glassBridgeConfig'),
      require('./paperIoConfig'),
      require('./gameModes')
    );
  } else {
    root.PencilShared = factory(
      root.PencilArenaConfig,
      root.PencilWeaponsCore,
      root.PencilWeaponsExpanded,
      root.PencilWeaponsMore,
      root.PencilPhysics,
      root.PencilMapGen,
      root.PencilAutobattleRoles,
      root.PencilRaceConfig,
      root.PencilFallCourses,
      root.PencilBuckshotConfig,
      root.PencilDiceDropConfig,
      root.PencilBoardConfig,
      root.PencilRouletteConfig,
      root.PencilDerbyConfig,
      root.PencilRandomFairness,
      root.PencilFpsMaps,
      root.PencilFpsConfig,
      root.PencilFpsPhysics,
      root.PencilKothConfig,
      root.PencilMkConfig,
      root.PencilFootballConfig,
      root.PencilMindLuckConfig,
      root.PencilMarbleConfig,
      root.PencilLiarsConfig,
      root.PencilScamConfig,
      root.PencilBombermanConfig,
      root.PencilBladeBallConfig,
      root.PencilGlassBridgeConfig,
      root.PencilPaperIoConfig,
      root.PencilGameModes
    );
  }
})(typeof self !== 'undefined' ? self : this, function (cfg, weaponsCore, weaponsExpanded, weaponsMore, physics, mapGen, autobattle, raceCfg, fallCourses, buckshotCfg, diceDropCfg, boardCfg, rouletteCfg, derbyCfg, randomFairness, fpsMaps, fpsCfg, fpsPhys, kothCfg, mkCfg, fbCfg, mindCfg, marbleCfg, liarsCfg, scamCfg, bomberCfg, bladeCfg, glassCfg, paperCfg, gameModes) {
  'use strict';

  const WEAPONS = [...weaponsCore, ...weaponsExpanded, ...(weaponsMore || [])];

  const APP_SYNC_TAG = 'r42';

  function fnv32Hex(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  const SYNC_SIG = fnv32Hex([
    APP_SYNC_TAG,
    WEAPONS.map(w => w.id).join(','),
    ((gameModes && gameModes.GAME_MODES) || []).map(m => m.id).join(','),
    ((fpsCfg && fpsCfg.FPS_WEAPONS) || []).map(w => w.id).join(','),
    ((fpsMaps && fpsMaps.FPS_MAPS) || []).map(m => m.id).join(','),
    ((derbyCfg && derbyCfg.DERBY_RACERS) || []).map(r => r.id).join(',')
  ].join('|'));

  function getWeaponById(id) {
    return WEAPONS.find(w => w.id === id) || WEAPONS[0];
  }

  return {
    APP_SYNC_TAG,
    SYNC_SIG,
    ...cfg,
    WEAPONS,
    getWeaponById,
    ...physics,
    ...mapGen,
    ...(autobattle || {}),
    ...(raceCfg || {}),
    ...(fallCourses || {}),
    ...(buckshotCfg || {}),
    ...(diceDropCfg || {}),
    ...(boardCfg || {}),
    ...(rouletteCfg || {}),
    ...(derbyCfg || {}),
    ...(randomFairness || {}),
    ...(fpsCfg || {}),
    ...(fpsPhys || {}),
    ...(kothCfg || {}),
    ...(mkCfg || {}),
    ...(fbCfg || {}),
    ...(mindCfg || {}),
    ...(marbleCfg || {}),
    ...(liarsCfg || {}),
    ...(scamCfg || {}),
    ...(bomberCfg || {}),
    ...(bladeCfg || {}),
    ...(glassCfg || {}),
    ...(paperCfg || {}),
    ...(gameModes || {})
  };
});
