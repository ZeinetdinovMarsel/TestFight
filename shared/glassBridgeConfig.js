(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilGlassBridgeConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GLASS_CFG = {
    CANVAS_W: 1120,
    CANVAS_H: 680,
    ROWS: 10,
    OX: 108,
    ROW_W: 65,
    PANEL_W: 56,
    PANEL_H: 132,
    TOP_Y: 220,
    BOT_Y: 396,
    START_X: 64,
    FINISH_X: 804,
    MAX_HP: 3,
    SHOVE_CD: 3.5,
    JUMP_CD: 0.42,
    FALL_STUN_SEC: 1.25,
    DURATION: 75
  };

  return { GLASS_CFG };
});
