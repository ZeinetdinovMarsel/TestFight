ПАПКА ДЛЯ ЗВУКОВ КС 1.6 (РУССКИЕ СЕРВЕРЫ / QUAKE SOUNDS / РАДИО)

Сюда можно положить свои .mp3, .wav или .ogg файлы (например из пака Advanced Quake Sounds RU).
На локальном сервере список подхватывается автоматически; при деплое на Beget скрипт deploy.py
сам обновляет manifest.json и заливает все звуки на сайт.

Если одного файла нет — игра продолжает работать на встроенных звуках без ошибок.
Можно добавлять номера (например headshot1.mp3, headshot2.mp3) — игра будет выбирать случайный!

ПОДДЕРЖИВАЕМЫЕ ИМЕНА ФАЙЛОВ:

[Озвучка убийств и Quake Sounds]
- firstblood.mp3     (или pervaya_krov.mp3)   — Первая кровь в раунде
- headshot.mp3       (или hs / v_golovu)      — Выстрел в голову
- doublekill.mp3     (или multikill)          — 2 убийства за жизнь/раунд
- triplekill.mp3                              — 3 убийства
- ultrakill.mp3      (или megakill / killingspree) — 4 убийства
- monsterkill.mp3    (или rampage / unstoppable)   — 5 убийств
- godlike.mp3        (или holyshit / dominating)   — 6+ убийств
- knife.mp3          (или humiliation / na_nozh)   — Убийство ножом!

[Радио, C4 и раунды]
- prepare.mp3        (или round_start / letsgo / pognali) — Старт боевой фазы раунда
- bombpl.mp3         (или bomb_planted)       — Бомба установлена
- bombdef.mp3        (или bomb_defused)       — Бомба обезврежена
- bombexp.mp3        (или bomb_explode)       — Взрыв C4
- ctwin.mp3          (или ct_win)             — Победа спецназа
- terwin.mp3         (или t_win)              — Победа террористов
- fireinhole.mp3     (или nade_throw)         — Бросок гранаты
- infect.mp3         (или zombie_start)       — Заражение в зомби-режиме
- levelup.mp3        (или gun_levelup)        — Повышение ствола в Gun Game

[Опционально — звуки оружия CS 1.6]
- knife_slash.wav    — Удар ножом
- usp.wav / glock.wav — Стартовый пистолет
- shotgun.wav / m3.wav — Дробовик
- mp5.wav / smg.wav  — Пистолет-пулемёт
- scout.wav          — Полуавтомат / Scout
- ak47.wav / m4a1.wav — Штурмовая винтовка
- deagle.wav         — Desert Eagle
- awp.wav            — AWP
