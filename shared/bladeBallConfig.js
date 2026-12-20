(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilBladeBallConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BLADE_CFG = {
    CANVAS_W: 1120,
    CANVAS_H: 680,
    CX: 432,
    CY: 374,
    ARENA_R: 258,
    PLAYER_R: 18,
    BALL_R: 14,
    PLAYER_SPEED: 205,
    BALL_BASE_SPEED: 235,
    BALL_SPEED_STEP: 36,
    BALL_MAX_SPEED: 740,
    PARRY_RANGE: 118,
    PERFECT_RANGE: 60,
    PARRY_WINDOW_SEC: 0.34,
    PARRY_CD_SEC: 0.52,
    HIT_GRACE_SEC: 0.14,
    DURATION: 75,
    EVENT_INTERVAL: 14
  };

  const BLADE_EVENTS = [
    { id: 'multiball', name: 'МУЛЬТИБОЛ!', desc: 'На арене второй мяч!' },
    { id: 'ghost', name: 'НЕВИДИМКА!', desc: 'Мяч мерцает в полёте!' },
    { id: 'turbo', name: 'ТУРБО x1.3!', desc: 'Мяч резко ускоряется!' },
    { id: 'swap', name: 'РЕВЕРС!', desc: 'Смена целей мяча!' }
  ];

  return { BLADE_CFG, BLADE_EVENTS };
});
