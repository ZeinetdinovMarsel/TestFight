'use strict';

const assert = require('assert');
const Shared = require('../shared/constants');
const { AutobattleEngine } = require('../server/autobattleEngine');
const { computeAutobattleTotalRounds } = require('../server/autoSeries');

const { AUTOBATTLE_ROLES, AUTOBATTLE_ARENA } = Shared;

function runAutobattleTests() {
  console.log('2f. Checking legacy Autobattle 15 roles, stats, ultimates & elimination math...');
  assert.strictEqual(AUTOBATTLE_ROLES.length, 15, 'Must preserve all 15 legacy autobattle roles');
  assert.strictEqual(computeAutobattleTotalRounds(2), 1);
  assert.strictEqual(computeAutobattleTotalRounds(3), 2);
  assert.strictEqual(computeAutobattleTotalRounds(5), 2);
  assert.strictEqual(computeAutobattleTotalRounds(6), 3);
  assert.strictEqual(computeAutobattleTotalRounds(12), 4);

  const eng = new AutobattleEngine({ duration: 25 });
  const sampleParts = [
    { id: 'a1', name: 'Танк', color: '#e11d48', roleId: 0, stats: { str: 8, agi: 2, int: 2 } },
    { id: 'a2', name: 'Ловкач', color: '#2563eb', roleId: 6, stats: { str: 2, agi: 8, int: 2 } },
    { id: 'a3', name: 'Маг', color: '#059669', roleId: 13, stats: { str: 2, agi: 2, int: 8 } },
    { id: 'a4', name: 'Панчер', color: '#d97706', roleId: 11, stats: { str: 4, agi: 4, int: 4 } }
  ];
  eng.initRound(sampleParts);
  assert.strictEqual(eng.fighters[0].maxHp, 130 + 8 * 20, 'STR must scale maxHp in autobattle');
  assert.strictEqual(eng.fighters[0].color, '#e11d48', 'Player custom hex color must carry into autobattle fighter');

  for (let i = 0; i < 800 && eng.phase === 'ACTIVE'; i++) eng.step(0.033);
  assert.strictEqual(eng.phase, 'FINISHED', '4-fighter autobattle must finish cleanly within round time or half eliminated');
  const ranked = eng.getRankedFighters();
  assert.strictEqual(ranked.length, 4, 'Ranking must include all 4 fighters');
  const snap = eng.getSnapshot();
  assert.strictEqual(snap.mode, 'autobattle');
  assert(AUTOBATTLE_ARENA.W === 1000 && AUTOBATTLE_ARENA.H === 645);

  const eng2 = new AutobattleEngine({ duration: 8 });
  eng2.initRound(AUTOBATTLE_ROLES.slice(0, 8).map((r, i) => ({
    id: `r_${i}`, name: r.roleName, color: r.color, roleId: r.id, stats: { str: 4, agi: 4, int: 4 }
  })));
  for (let i = 0; i < 120 && eng2.phase === 'ACTIVE'; i++) eng2.step(0.033);
  eng2.dispose();
  assert(eng2.timers.length === 0, 'dispose() must clean pending ult timers');
}

module.exports = { runAutobattleTests };
