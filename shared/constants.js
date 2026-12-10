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
      require('./rouletteConfig'),
      require('./boardConfig'),
      require('./slotsConfig'),
      require('./derbyConfig'),
      require('./randomFairness'),
      require('./fpsMaps'),
      require('./fpsConfig'),
      require('./fpsPhysics'),
      require('./kothConfig'),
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
      root.PencilRouletteConfig,
      root.PencilBoardConfig,
      root.PencilSlotsConfig,
      root.PencilDerbyConfig,
      root.PencilRandomFairness,
      root.PencilFpsMaps,
      root.PencilFpsConfig,
      root.PencilFpsPhysics,
      root.PencilKothConfig,
      root.PencilGameModes
    );
  }
})(typeof self !== 'undefined' ? self : this, function (cfg, weaponsCore, weaponsExpanded, weaponsMore, physics, mapGen, autobattle, raceCfg, fallCourses, rouletteCfg, boardCfg, slotsCfg, derbyCfg, randomFairness, fpsMaps, fpsCfg, fpsPhys, kothCfg, gameModes) {
  'use strict';

  const WEAPONS = [...weaponsCore, ...weaponsExpanded, ...(weaponsMore || [])];

  function getWeaponById(id) {
    return WEAPONS.find(w => w.id === id) || WEAPONS[0];
  }

  return {
    ...cfg,
    WEAPONS,
    getWeaponById,
    ...physics,
    ...mapGen,
    ...(autobattle || {}),
    ...(raceCfg || {}),
    ...(fallCourses || {}),
    ...(rouletteCfg || {}),
    ...(boardCfg || {}),
    ...(slotsCfg || {}),
    ...(derbyCfg || {}),
    ...(randomFairness || {}),
    ...(fpsCfg || {}),
    ...(fpsPhys || {}),
    ...(kothCfg || {}),
    ...(gameModes || {})
  };
});
