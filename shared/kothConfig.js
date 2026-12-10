(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilKothConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KOTH_CONST = {
    DURATION_SEC: 75,
    HEAT_SEC: 20,
    COLLAPSE_AT_SEC: 35,
    OUTER_R: 380,
    MID_R: 245,
    CROWN_R: 108,
    MID_Z: 16,
    CROWN_Z: 34,
    PLAYER_R: 17,
    MOVE_SPEED: 225,
    GRAVITY: 860,
    JUMP_VEL: 320,
    DASH_SPEED: 560,
    DASH_DUR: 0.2,
    DASH_CD: 2.2,
    WAVE_CD: 4.4,
    WAVE_R: 122,
    RESPAWN_SEC: 1.5,
    ORBS_MAX: 3
  };

  const KOTH_ORBS = {
    feather: { id: 'feather', name: 'Перо (+Скорость)', color: '#38bdf8', dur: 4.5 },
    anchor: { id: 'anchor', name: 'Утяжелитель (Отброс)', color: '#f97316', dur: 5.0 },
    bubble: { id: 'bubble', name: 'Мыльный Щит', color: '#a855f7', dur: 6.0 }
  };

  function getKothFloorZ(x, y, elapsedLostOuter) {
    const d = Math.hypot(x, y);
    if (d <= KOTH_CONST.CROWN_R) return KOTH_CONST.CROWN_Z;
    if (d <= KOTH_CONST.MID_R) return KOTH_CONST.MID_Z;
    if (!elapsedLostOuter && d <= KOTH_CONST.OUTER_R) return 0;
    return -999;
  }

  return { KOTH_CONST, KOTH_ORBS, getKothFloorZ };
});
