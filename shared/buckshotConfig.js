(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilBuckshotConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const BUCKSHOT_CFG = {
    TOTAL_CHAMBERS: 3,
    MAX_HP: 3,
    MAX_ITEMS: 3,
    TURN_SEC: 8.5,
    RESOLVE_SEC: 1.45,
    CHAMBER_INTRO_SEC: 1.4,
    TIE_SEC: 2.6,
    MIN_SHELLS: 4,
    MAX_SHELLS: 8
  };

  const BUCKSHOT_ITEMS = {
    magnifier: { id: 'magnifier', name: 'Лупа', short: 'Подгляд', color: '#0284c7', desc: 'Тайно проверить верхний патрон' },
    tea:       { id: 'tea',       name: 'Чай',  short: '+1 HP',   color: '#16a34a', desc: 'Восстановить 1 сердце' },
    cuffs:     { id: 'cuffs',     name: 'Наручники', short: 'Пропуск', color: '#7c3aed', desc: 'Следующий соперник пропускает ход' },
    saw:       { id: 'saw',       name: 'Обрез', short: 'x2 Урон', color: '#dc2626', desc: 'Удвоить урон выстрела в этот ход' },
    eject:     { id: 'eject',     name: 'Сброс', short: 'Выброс', color: '#d97706', desc: 'Выбросить верхний патрон вхолостую' }
  };

  const BUCKSHOT_ITEM_IDS = Object.keys(BUCKSHOT_ITEMS);

  return { BUCKSHOT_CFG, BUCKSHOT_ITEMS, BUCKSHOT_ITEM_IDS };
});
