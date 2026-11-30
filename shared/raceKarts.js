(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PencilRaceKarts = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RACE_KARTS = [
    {
      id: 'pencil_f1', name: 'Карандаш-F1', icon: '🏎️', badge: 'Формула', body: 'f1',
      maxSpeed: 284, accel: 288, turnRate: 2.46, driftRate: 1.62, driftBoost: 1.12, offroadGrip: 0.80, weight: 0.92, hitRes: 1.0,
      skillName: 'Графит-Форсаж', skillCd: 9.5, skillDesc: 'Рывок вперёд (+25 нитро) и расталкивает в упор.'
    },
    {
      id: 'eraser_drift', name: 'Скейт-Ластик', icon: '🧼', badge: 'Дрифт', body: 'eraser',
      maxSpeed: 268, accel: 286, turnRate: 2.55, driftRate: 1.75, driftBoost: 1.24, offroadGrip: 0.79, weight: 0.92, hitRes: 1.0,
      skillName: 'Стирающий Прыжок', skillCd: 10.0, skillDesc: 'Подпрыгивает, очищает кляксы и даёт щит на 3.5с!'
    },
    {
      id: 'pen_rocket', name: 'Ракета-Ручка', icon: '🚀', badge: 'Нитро', body: 'rocket',
      maxSpeed: 274, accel: 272, turnRate: 2.34, driftRate: 1.62, driftBoost: 1.14, offroadGrip: 0.75, weight: 0.96, hitRes: 1.0,
      skillName: 'Чернильный Форсаж', skillCd: 9.5, skillDesc: 'Супер-тяга 1.9с + оставляет скользкий след позади!'
    },
    {
      id: 'magnet_kart', name: 'Магнит-Карт', icon: '🧲', badge: 'Ударный', body: 'magnet',
      maxSpeed: 271, accel: 282, turnRate: 2.42, driftRate: 1.62, driftBoost: 1.12, offroadGrip: 0.78, weight: 1.10, hitRes: 0.92,
      skillName: 'ЭМИ-Разряд', skillCd: 10.5, skillDesc: 'Волна тормозит и крутит соперников рядом с вами!'
    },
    {
      id: 'sharpener_4x4', name: 'Джип-Точилка', icon: '🚜', badge: 'Джип', body: 'jeep',
      maxSpeed: 266, accel: 276, turnRate: 2.34, driftRate: 1.56, driftBoost: 1.08, offroadGrip: 0.91, weight: 1.32, hitRes: 0.80,
      skillName: 'Таранная Броня', skillCd: 10.0, skillDesc: 'Не тормозит на обочине + щит и таран на 3.0с!'
    },
    {
      id: 'tesla_scooter', name: 'Тесла-Скутер', icon: '⚡', badge: 'Реактив', body: 'scooter',
      maxSpeed: 274, accel: 306, turnRate: 2.54, driftRate: 1.72, driftBoost: 1.18, offroadGrip: 0.80, weight: 0.88, hitRes: 1.0,
      skillName: 'Шок Спереди', skillCd: 9.5, skillDesc: 'Бьёт молнией ближайшего гонщика впереди вас!'
    },
    {
      id: 'tesla_roadster', name: 'Tesla Roadster', icon: '⚡', badge: 'Электро-Супер', body: 'roadster',
      maxSpeed: 282, accel: 320, turnRate: 2.38, driftRate: 1.64, driftBoost: 1.12, offroadGrip: 0.76, weight: 1.02, hitRes: 0.95,
      skillName: 'SpaceX Трастер', skillCd: 9.5, skillDesc: 'Холодно-газовый прыжок (+38 нитро) и пролёт над ловушками!'
    },
    {
      id: 'changan_uni', name: 'Changan UNI-V', icon: '💠', badge: 'Турбо-Седан', body: 'sport_sedan',
      maxSpeed: 277, accel: 294, turnRate: 2.48, driftRate: 1.72, driftBoost: 1.20, offroadGrip: 0.85, weight: 1.06, hitRes: 0.92,
      skillName: 'Матрица Дрифта', skillCd: 9.0, skillDesc: 'Щит 2.8с, +32 нитро и магнит монет вокруг себя!'
    },
    {
      id: 'skoda_octavia', name: 'Skoda Octavia RS', icon: '🟢', badge: 'Лифтбек', body: 'liftback',
      maxSpeed: 273, accel: 284, turnRate: 2.44, driftRate: 1.65, driftBoost: 1.16, offroadGrip: 0.86, weight: 1.08, hitRes: 0.90,
      skillName: 'Simply Clever', skillCd: 9.0, skillDesc: 'Достаёт предмет в пустой слот или стреляет рикошет-шаром!'
    },
    {
      id: 'oka_mini', name: 'Малютка Хэтч', icon: '🐥', badge: 'Хэтчбек', body: 'hatchback',
      maxSpeed: 270, accel: 330, turnRate: 2.82, driftRate: 1.82, driftBoost: 1.30, offroadGrip: 0.86, weight: 0.84, hitRes: 0.96,
      skillName: 'Юркий Обгон', skillCd: 8.0, skillDesc: 'Быстрый перезаряд 8с: рывок + щит на 2.2с + 24 нитро!'
    },
    {
      id: 'rally_hatch', name: 'Ралли Хот-Хэтч', icon: '🏁', badge: 'Ралли', body: 'rally',
      maxSpeed: 269, accel: 288, turnRate: 2.46, driftRate: 1.70, driftBoost: 1.15, offroadGrip: 0.90, weight: 1.04, hitRes: 0.92,
      skillName: 'Гравийный Срыв', skillCd: 8.5, skillDesc: 'Игнор обочины 4с, буст 1.4с и ловушка позади!'
    },
    {
      id: 'muscle_v8', name: 'Маслкар V8', icon: '🔥', badge: 'Маслкар', body: 'muscle',
      maxSpeed: 279, accel: 265, turnRate: 2.24, driftRate: 1.68, driftBoost: 1.18, offroadGrip: 0.76, weight: 1.24, hitRes: 0.82,
      skillName: 'Рёв Бернаута', skillCd: 9.5, skillDesc: 'Ударная волна раскидывает близких и даёт буст 1.6с!'
    },
    {
      id: 'drift_silvia', name: 'Дрифт-Купе S15', icon: '💨', badge: 'Дрифт-Про', body: 'coupe',
      maxSpeed: 270, accel: 288, turnRate: 2.54, driftRate: 1.84, driftBoost: 1.30, offroadGrip: 0.78, weight: 0.98, hitRes: 0.95,
      skillName: 'Гипер-Угол', skillCd: 8.5, skillDesc: 'Мгновенный турбо-буст 1.6с и +34 нитро в занос!'
    },
    {
      id: 'cyber_pickup', name: 'Кибер-Пикап', icon: '🛡️', badge: 'Пикап', body: 'pickup',
      maxSpeed: 270, accel: 278, turnRate: 2.28, driftRate: 1.56, driftBoost: 1.09, offroadGrip: 0.93, weight: 1.38, hitRes: 0.74,
      skillName: 'Стальной Таран', skillCd: 9.5, skillDesc: 'Броня + таран на 3.2с, выбивает монетку при ударе!'
    },
    {
      id: 'city_bus', name: 'Школьный Автобус', icon: '🚌', badge: 'Автобус', body: 'bus',
      maxSpeed: 266, accel: 260, turnRate: 2.22, driftRate: 1.50, driftBoost: 1.08, offroadGrip: 0.85, weight: 1.52, hitRes: 0.62,
      skillName: 'Знак СТОП', skillCd: 10.0, skillDesc: 'Щит 2.8с и замедляет всех гонщиков рядом на 2.2с!'
    },
    {
      id: 'kamaz_rally', name: 'Ралли-Фура 6x6', icon: '🚚', badge: 'Грузовик', body: 'truck',
      maxSpeed: 268, accel: 264, turnRate: 2.20, driftRate: 1.48, driftBoost: 1.08, offroadGrip: 0.93, weight: 1.60, hitRes: 0.58,
      skillName: 'Дизель-Паровоз', skillCd: 10.0, skillDesc: 'Таран + вездеход на 3.8с и рывок сквозь обочину!'
    },
    {
      id: 'mega_dump', name: 'Карьерный Самосвал', icon: '🏗️', badge: 'Тяжеловоз', body: 'dumptruck',
      maxSpeed: 271, accel: 274, turnRate: 2.26, driftRate: 1.50, driftBoost: 1.10, offroadGrip: 0.94, weight: 1.72, hitRes: 0.50,
      skillName: 'Сброс Щебня', skillCd: 9.5, skillDesc: 'Сбрасывает 3 каменные ловушки позади + рывок 1.4с!'
    }
  ];

  return RACE_KARTS;
});
