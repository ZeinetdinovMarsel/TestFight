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
      require('./rouletteConfig')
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
      root.PencilRouletteConfig
    );
  }
})(typeof self !== 'undefined' ? self : this, function (cfg, weaponsCore, weaponsExpanded, weaponsMore, physics, mapGen, autobattle, raceCfg, fallCourses, rouletteCfg) {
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
    ...(rouletteCfg || {})
  };
});
