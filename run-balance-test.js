'use strict';

const { WEAPONS } = require('./shared/constants');
const { GameEngine } = require('./server/gameEngine');

function simMatch(participants, duration = 90) {
  const engine = new GameEngine({ duration });
  engine.initMatch(participants);
  const dt = 0.033;
  let guard = 0;
  while (engine.phase !== 'FINISHED' && guard < 4000) {
    engine.step(dt);
    guard++;
  }
  return {
    standings: engine.standings,
    loser: engine.loser,
    elapsed: engine.elapsed
  };
}

console.log('===============================================================');
console.log(`📊 ТЕСТ БАЛАНСА: Тетрадный Замес (Все ${WEAPONS.length} персонажей + Прокачка)`);
console.log('===============================================================\n');

const ffaStats = new Map();
WEAPONS.forEach(w => {
  ffaStats.set(w.id, { name: w.name, icon: w.icon, firsts: 0, lasts: 0, totalScore: 0, totalKills: 0, games: 0 });
});

// 360 randomized 5-player matches ensuring every weapon gets ~100 games across mixes of all 18!
const FFA_RUNS = 360;
const builds = ['balanced', 'dmg', 'rate', 'spd', 'hp'];
for (let r = 0; r < FFA_RUNS; r++) {
  const pool = [...WEAPONS].sort(() => Math.random() - 0.5).slice(0, 5);
  const parts = pool.map((w, idx) => ({
    id: `bot_${idx}`,
    name: w.name,
    color: '#333',
    weaponId: w.id,
    isBot: true,
    botBuild: builds[(r + idx) % builds.length]
  }));
  const res = simMatch(parts, 90);
  res.standings.forEach((s, idx) => {
    const st = ffaStats.get(s.weaponId);
    st.games++;
    st.totalScore += s.score;
    st.totalKills += s.kills;
    if (idx === 0) st.firsts++;
    if (s.isLoser) st.lasts++;
  });
}

console.log(`--- 1. Замесы по 5 игроков из пула ${WEAPONS.length} героев (${FFA_RUNS} матчей по 90 сек; идеал: ~20% / ~20%) ---`);
WEAPONS.forEach(w => {
  const s = ffaStats.get(w.id);
  const winPct = ((s.firsts / Math.max(1, s.games)) * 100).toFixed(1).padStart(5);
  const losePct = ((s.lasts / Math.max(1, s.games)) * 100).toFixed(1).padStart(5);
  const avgScore = (s.totalScore / Math.max(1, s.games)).toFixed(0).padStart(4);
  const avgKills = (s.totalKills / Math.max(1, s.games)).toFixed(1).padStart(4);
  console.log(`  ${w.icon} ${w.name.padEnd(15)} | Игр:${String(s.games).padStart(4)} | Ср.Очки: ${avgScore}★ | Килы: ${avgKills} | Топ-1: ${winPct}% | Проиграл: ${losePct}%`);
});

console.log('\n--- 2. Влияние прокачки (Билд против билда, 40 матчей на 5 участников) ---');
const buildStats = new Map(builds.map(b => [b, { score: 0, wins: 0, losses: 0, n: 0 }]));
for (let r = 0; r < 40; r++) {
  const pool = [...WEAPONS].sort(() => Math.random() - 0.5);
  const parts = builds.map((b, idx) => ({
    id: `b_${idx}`,
    name: b,
    color: '#333',
    weaponId: pool[idx].id,
    isBot: true,
    botBuild: b
  }));
  const res = simMatch(parts, 90);
  res.standings.forEach((s, idx) => {
    const b = builds[Number(s.id.split('_')[1])];
    const st = buildStats.get(b);
    st.n++;
    st.score += s.score;
    if (idx === 0) st.wins++;
    if (s.isLoser) st.losses++;
  });
}
builds.forEach(b => {
  const st = buildStats.get(b);
  console.log(`  Билд [${b.padEnd(8)}] | Ср.Очки: ${(st.score / st.n).toFixed(0).padStart(4)}★ | Топ-1: ${((st.wins / st.n) * 100).toFixed(1).padStart(5)}% | Проиграл: ${((st.losses / st.n) * 100).toFixed(1).padStart(5)}%`);
});

console.log('\n🏁 Готово!');
