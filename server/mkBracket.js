'use strict';

class MkBracket {
  constructor(participants) {
    this.nodes = participants.map((p, i) => ({
      id: p.id, name: p.name, color: p.color, weaponId: p.weaponId,
      mkFighterId: p.mkFighterId, isBot: Boolean(p.isBot),
      seed: i + 1, losses: 0, wins: 0, matches: 0,
      status: 'UB', elimOrder: 0
    }));
    this.byId = new Map(this.nodes.map(n => [n.id, n]));
    this.elimCounter = 0;
    this.history = [];
    this.matchSeq = 0;
    this.championId = null;
    this.bracketResetPending = false;
  }

  getActive() { return this.nodes.filter(n => n.status !== 'ELIM'); }
  getUpper() { return this.nodes.filter(n => n.status === 'UB'); }
  getLower() { return this.nodes.filter(n => n.status === 'LB'); }

  nextMatch(commit = true) {
    if (this.championId) return null;
    const active = this.getActive();
    if (active.length <= 1) {
      this.championId = active[0] ? active[0].id : null;
      return null;
    }

    const ub = this.getUpper().sort((a, b) => a.matches - b.matches || a.seed - b.seed);
    const lb = this.getLower().sort((a, b) => a.matches - b.matches || a.seed - b.seed);

    let pA, pB, tag, tier;
    if (this.bracketResetPending && lb.length === 2 && ub.length === 0) {
      pA = lb[0]; pB = lb[1];
      tier = 'GF';
      tag = 'Гранд-Финал (Сброс сетки!)';
    } else if (ub.length >= 2 && (lb.length < 2 || (this.matchSeq % 2 === 0))) {
      pA = ub[0]; pB = ub[1];
      tier = 'UB';
      tag = ub.length === 2 && active.length > 2 ? 'Финал Верхней Сетки' : 'Верхняя Сетка (Без поражений)';
    } else if (lb.length >= 2) {
      pA = lb[0]; pB = lb[1];
      tier = 'LB';
      tag = ub.length === 1 && lb.length === 2 ? 'Финал Нижней Сетки (На вылет!)' : 'Нижняя Сетка (Последний шанс!)';
    } else if (ub.length === 1 && lb.length === 1) {
      pA = ub[0]; pB = lb[0];
      tier = 'GF';
      tag = 'Гранд-Финал (UB vs LB)';
    } else {
      return null;
    }

    const seq = commit ? ++this.matchSeq : this.matchSeq + 1;
    return { seq, pA, pB, tier, tag };
  }

  nextWave(commit = true) {
    if (this.championId) return [];
    const active = this.getActive();
    if (active.length <= 1) {
      this.championId = active[0] ? active[0].id : null;
      return [];
    }
    const ub = this.getUpper().sort((a, b) => a.matches - b.matches || a.seed - b.seed);
    const lb = this.getLower().sort((a, b) => a.matches - b.matches || a.seed - b.seed);
    let seq = this.matchSeq;
    const out = [];
    const mkSeq = () => (++seq);

    if (this.bracketResetPending && lb.length === 2 && ub.length === 0) {
      out.push({ seq: mkSeq(), arenaIdx: 0, pA: lb[0], pB: lb[1], tier: 'GF', tag: 'Гранд-Финал (Сброс сетки!)' });
    } else if (ub.length === 1 && lb.length === 1) {
      out.push({ seq: mkSeq(), arenaIdx: 0, pA: ub[0], pB: lb[0], tier: 'GF', tag: 'Гранд-Финал (UB vs LB)' });
    } else {
      for (let i = 0; i + 1 < ub.length; i += 2) {
        const tag = ub.length === 2 && active.length > 2 ? 'Финал Верхней Сетки' : 'Верхняя Сетка (Без поражений)';
        out.push({ seq: mkSeq(), arenaIdx: out.length, pA: ub[i], pB: ub[i + 1], tier: 'UB', tag });
      }
      for (let i = 0; i + 1 < lb.length; i += 2) {
        const tag = ub.length <= 1 && lb.length === 2 ? 'Финал Нижней Сетки (На вылет!)' : 'Нижняя Сетка (Последний шанс!)';
        out.push({ seq: mkSeq(), arenaIdx: out.length, pA: lb[i], pB: lb[i + 1], tier: 'LB', tag });
      }
    }
    if (commit) this.matchSeq = seq;
    return out;
  }

  recordResult(winnerId, loserId, tier, tag, seq = null) {
    const w = this.byId.get(winnerId), l = this.byId.get(loserId);
    if (!w || !l) return;
    w.wins++; w.matches++;
    l.losses++; l.matches++;
    this.history.push({ seq: seq || this.matchSeq, tier, tag, winnerName: w.name, loserName: l.name });

    if (tier === 'UB') {
      l.status = 'LB';
    } else if (tier === 'LB') {
      l.status = 'ELIM';
      this.elimCounter++;
      l.elimOrder = this.elimCounter;
    } else if (tier === 'GF') {
      if (w.status === 'LB' && l.status === 'UB' && l.losses === 1 && !this.bracketResetPending) {
        l.status = 'LB';
        this.bracketResetPending = true;
      } else {
        l.status = 'ELIM';
        this.elimCounter++;
        l.elimOrder = this.elimCounter;
        this.championId = w.id;
      }
    }
    if (this.getActive().length <= 1) {
      this.championId = (this.getActive()[0] || w).id;
    }
  }

  getStandings() {
    return [...this.nodes].sort((a, b) => {
      if (a.id === this.championId && b.id !== this.championId) return -1;
      if (b.id === this.championId && a.id !== this.championId) return 1;
      if ((a.status !== 'ELIM') !== (b.status !== 'ELIM')) return a.status !== 'ELIM' ? -1 : 1;
      if (a.elimOrder !== b.elimOrder) return b.elimOrder - a.elimOrder;
      return (b.wins - b.losses * 2) - (a.wins - a.losses * 2);
    });
  }

  getSummary(currentMatch = null) {
    return {
      championId: this.championId,
      upper: this.getUpper().map(n => ({ id: n.id, name: n.name, color: n.color, wins: n.wins })),
      lower: this.getLower().map(n => ({ id: n.id, name: n.name, color: n.color, wins: n.wins })),
      eliminated: this.nodes.filter(n => n.status === 'ELIM').sort((a, b) => b.elimOrder - a.elimOrder).map(n => ({ id: n.id, name: n.name, color: n.color, elimOrder: n.elimOrder })),
      history: this.history.slice(-4),
      currentTag: currentMatch ? currentMatch.tag : ''
    };
  }
}

module.exports = { MkBracket };
