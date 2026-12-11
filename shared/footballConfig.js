(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilFootballConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FB_CONST = {
    W: 1120,
    H: 660,
    X0: 86,
    X1: 1034,
    Y0: 96,
    Y1: 594,
    GY0: 272,
    GY1: 418,
    BALL_R: 13,
    PLAYER_R: 17,
    RUN_SPD: 275,
    DURATION_SEC: 75,
    MAX_GOALS: 4,
    KNIFE_CD: 3.0,
    GUN_CD: 3.6,
    EGO_CD: 6.5
  };

  const FB_EGOS = {
    meteor:  { id: 'meteor',  name: 'Метеор-Удар', color: '#f97316', desc: 'Следующий удар летит x1.65 с огненным следом!' },
    phantom: { id: 'phantom', name: 'Призрак-Дриблинг', color: '#8b5cf6', desc: '1.2с неуязвимости и рывок +55% мимо отборов!' },
    magnet:  { id: 'magnet',  name: 'Магнит-Перехват', color: '#0284c7', desc: 'Мгновенно притягивает свободный мяч к ногам!' }
  };

  const FB_EGO_IDS = Object.keys(FB_EGOS);

  return { FB_CONST, FB_EGOS, FB_EGO_IDS };
});
