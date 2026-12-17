(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilScamConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SCAM_CFG = {
    START_SCORE: 5,
    ROUNDS_TOTAL: 4,
    PICK_SEC: 13,
    CHAT_PICK_SEC: 24,
    REVEAL_SEC: 6.2
  };

  const SCAM_MODIFIERS = [
    { id: 'normal', name: 'Прямая Линия', desc: 'Договорись в чате — Зелёный (+1) или Скам (+3 / -1 / -2)!', mult: 1, anon: false },
    { id: 'hot', name: 'Перехват Линии', desc: 'Меняй напарника — никто не верит прежним союзникам!', mult: 1, anon: false },
    { id: 'anon', name: 'Анонимный Звонок [?]', desc: 'Личность собеседника скрыта до вскрытия кнопок!', mult: 1, anon: true },
    { id: 'double', name: 'Финал Линии x2', desc: 'Двойная ставка! (+2/+2, -2/+6, взаимно -4/-4)', mult: 2, anon: false }
  ];

  const SCAM_QUICK_PHRASES = [
    'Жму ЗЕЛЁНУЮ, честно!',
    'Клянусь, не предам!',
    'Точно не заскамишь?',
    'Давай оба по +1!'
  ];

  const SCAM_BOT_LINES = {
    replyGreen: [
      'Ладно, давай оба зелёную — я за мирное +1!',
      'Не ссы, я точно жму зелёную!',
      'Без скама в этом раунде, верь мне.'
    ],
    replyTrap: [
      'Я нажму зелёную, только ты тоже жми зелёную, ок?',
      'Слушай, у меня мало очков — не топи, беру зелёную!',
      'Клянусь едой, жму зелёную!'
    ],
    opener: [
      'Ну что, по +1 без крысятничества?',
      'Чувствую, ты хочешь нажать красную...',
      'Давай оба зелёную, в финале пригодится!'
    ]
  };

  function resolveScamPair(pickA, pickB, mult = 1) {
    const a = pickA === 'red' ? 'red' : 'green';
    const b = pickB === 'red' ? 'red' : 'green';
    if (a === 'green' && b === 'green') return { da: 1 * mult, db: 1 * mult, tag: `СДЕЛКА! Оба +${1 * mult}` };
    if (a === 'red' && b === 'red') return { da: -2 * mult, db: -2 * mult, tag: `ОБА СКАМЕРЫ! Оба -${2 * mult}` };
    if (a === 'red') return { da: 3 * mult, db: -1 * mult, tag: `СКАМ! Красный +${3 * mult} / Зелёный -${1 * mult}` };
    return { da: -1 * mult, db: 3 * mult, tag: `СКАМ! Красный +${3 * mult} / Зелёный -${1 * mult}` };
  }

  return { SCAM_CFG, SCAM_MODIFIERS, SCAM_QUICK_PHRASES, SCAM_BOT_LINES, resolveScamPair };
});
