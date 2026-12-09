(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilRouletteConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROULETTE_CFG = {
    GRID: 4,
    START_STARS: 10,
    TOTAL_ROUNDS: 7,
    PICK_SEC: 4.5,
    SPIN_SEC: 1.8,
    RESOLVE_SEC: 2.2,
    TIE_SEC: 2.4,
    BOARD_X: 300,
    BOARD_Y: 165,
    TILE_W: 126,
    TILE_H: 88,
    TILE_GAP: 10
  };

  const ROULETTE_EVENTS = [
    { id: 'minefield', icon: '💣', name: 'Минное Поле', color: '#ef4444', desc: 'Случайные плитки взрываются! Выжил: +2★, попал: -2★' },
    { id: 'dice_duel', icon: '🎲', name: 'Бросок Кубика d6', color: '#3b82f6', desc: 'Все кидают d6! Максимум +3★ и карта, минимум -2★' },
    { id: 'russian_roulette', icon: '🔫', name: 'Карандаш-Барабан', color: '#f97316', desc: 'Щелчок: +2★, БАХ кляксой: -2★!' },
    { id: 'mimic_chests', icon: '🎁', name: 'Сундуки-Мимики', color: '#eab308', desc: 'Часть сундуков с золотом (+3★ + карта), часть кусает (-2★)!' },
    { id: 'hot_pizza', icon: '🍕', name: 'Горячая Пицца', color: '#e11d48', desc: 'Проклятая пицца скачет по головам — у кого взорвётся: -3★!' },
    { id: 'robin_hood', icon: '🏹', name: 'Робин Гуд', color: '#16a34a', desc: 'Отбирает 2★ у #1 лидера и дарит беднякам на последнем месте!' },
    { id: 'lightning_cross', icon: '⚡', name: 'Грозовой Крест', color: '#8b5cf6', desc: 'Молния бьёт случайный ряд и столбец (-2★), уцелевшим +2★!' },
    { id: 'golden_bunker', icon: '🛡️', name: 'Золотой Бункер', color: '#f59e0b', desc: '1 плитка становится золотой (+4★ + карта), остальные -1★!' },
    { id: 'butterfly_swap', icon: '🦋', name: 'Эффект Бабочки', color: '#ec4899', desc: 'Всех телепортирует и случайно меняет двоечку игроков звёздами!' },
    { id: 'coin_storm', icon: '🪙', name: 'Шторм Монет', color: '#0ea5e9', desc: 'На каждой занятой плитке монетка 50/50: Орёл +3★ / Решка -1★!' }
  ];

  const ROULETTE_CARDS = {
    shield: { id: 'shield', icon: '🛡️', name: 'Зонтик', desc: 'Блокирует следующий минус-удар!' },
    swap: { id: 'swap', icon: '🔀', name: 'Свап', desc: 'Меняет тебя плиткой со случайным игроком!' },
    magnet: { id: 'magnet', icon: '🧲', name: 'Магнит', desc: 'Тянет случайного соседа прямо на твою плитку!' },
    lucky_die: { id: 'lucky_die', icon: '🎲', name: '+1 и Щит', desc: 'Даёт +1★ сразу и щит на раунд!' }
  };

  return { ROULETTE_CFG, ROULETTE_EVENTS, ROULETTE_CARDS };
});
