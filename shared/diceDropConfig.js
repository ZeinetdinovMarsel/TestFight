(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilDiceDropConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DICE_DROP_CFG = {
    COLS: 7,
    ROWS: 5,
    START_STARS: 6,
    MATCH_SEC: 50,
    TELEGRAPH_SEC: 1.55,
    LINGER_SEC: 1.65,
    PLAYER_SPEED: 3.1,
    DASH_SPEED: 6.4,
    DASH_DUR: 0.24,
    DASH_CD: 1.5,
    TIE_SEC: 2.5
  };

  const DICE_EVENTS = {
    1: { face: 1, id: 'lightning', name: 'Грань 1: Молнии!', color: '#facc15', desc: 'Разряды бьют по случайным клеткам!' },
    2: { face: 2, id: 'pitfall',   name: 'Грань 2: Провал пола!', color: '#475569', desc: 'Плитки обваливаются в бездну!' },
    3: { face: 3, id: 'monsters',  name: 'Грань 3: Чернильные монстры!', color: '#7c3aed', desc: 'Из кубика выпрыгивают злые охотники!' },
    4: { face: 4, id: 'ink_wave',  name: 'Грань 4: Волна и кляксы!', color: '#2563eb', desc: 'Ударная волна и скользкие лужи чернил!' },
    5: { face: 5, id: 'mini_dice', name: 'Грань 5: Град кубиков!', color: '#ef4444', desc: 'С неба падают тяжёлые мини-кубики!' },
    6: { face: 6, id: 'jackpot',   name: 'Грань 6: Звёздный куш!', color: '#f59e0b', desc: 'Дождь золотых звёзд и ускорение!' }
  };

  function diceGridToScreen(gx, gy, z = 0) {
    const cx = DICE_DROP_CFG.COLS * 0.5;
    const cy = DICE_DROP_CFG.ROWS * 0.5;
    const dx = gx - cx;
    const dy = gy - cy;
    return {
      x: 560 + dx * 102 - dy * 18,
      y: 368 + dy * 72 - z * 54
    };
  }

  return { DICE_DROP_CFG, DICE_EVENTS, diceGridToScreen };
});
