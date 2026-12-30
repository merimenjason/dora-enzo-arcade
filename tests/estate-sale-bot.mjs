import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import * as g from '../.checks/estate-sale-game.js';
import { powers } from '../.checks/estate-sale-catalogue.js';

// A deliberately modest shopper. No access to rival limits, haggling rolls or hidden grades.
export function play(seed = 1, difficulty = 'trade', style = 'curator') {
  let s = g.create(seed, difficulty);
  const run = (a) => {
    s = g.step(s, a);
  };
  const cash = [],
    trace = [];
  const curator = style === 'curator';
  while (s.phase === 'auction') {
    const pick = curator ? s.auction.findIndex((l) => l.theme === g.week(s)) : 0;
    const index = Math.max(0, pick);
    run({ type: 'inspect', index });
    if (s.auction[index].bid <= s.cash) run({ type: 'challenge', index });
    for (let n = 0; s.phase === 'duel' && n < 20; n++) {
      const lot = s.auction[index];
      const tell = g.tell(s, lot);
      if (lot.bid > s.cash || lot.bid >= g.auctionValue(s, lot)) run({ type: 'fold' });
      else run({ type: curator && s.bluff && ['Sweating', 'Hesitating'].includes(tell) ? 'bluff' : 'raise' });
    }
    if (s.phase === 'auction') run({ type: 'skip' });
    assert.equal(s.phase, 'shop');
    const slots = () => s.shelf.flatMap((p, j) => (p ? [j] : []));
    for (let n = s.hammer; n > 0; n--) {
      const j = slots()
        .filter((i) => s.shelf[i].grade < 2 && !s.shelf[i].copy)
        .sort((a, b) => s.shelf[a].grade - s.shelf[b].grade || b - a)[0];
      if (j !== undefined) run({ type: 'repair', index: j });
    }
    if (curator) {
      const wanted = [
        'sold',
        'mid',
        'vault',
        'buff',
        'market',
        'luck',
        'feed',
        'ward',
        'repair',
        'pass',
        'broker',
      ];
      for (let j = 20; j < 24; j++) {
        const a = s.shelf[j];
        if (!a || !wanted.includes(powers[a.id].kind)) continue;
        let k = s.shelf.findIndex((p, i) => !p && i < s.slots);
        if (k === -1) k = s.shelf.findIndex((p, i) => i < s.slots && p?.copy);
        if (k !== -1) run({ type: 'swap', a: j, b: k });
      }
    }
    for (let buyer = 0; buyer < s.buyers.length; buyer++) {
      if (curator && g.haggleChance(s, s.buyers[buyer]) >= 65) run({ type: 'haggle', index: buyer });
      const candidates = slots().filter(
        (i) =>
          !curator ||
          i >= 20 ||
          s.shelf[i].copy ||
          (i > 1 &&
            i !== 4 &&
            ![
              'sold',
              'mid',
              'vault',
              'buff',
              'market',
              'luck',
              'feed',
              'ward',
              'repair',
              'pass',
              'broker',
            ].includes(powers[s.shelf[i].id].kind)),
      );
      const j = candidates.sort((a, b) => g.offer(s, b, buyer).amount - g.offer(s, a, buyer).amount)[0];
      if (j !== undefined) run({ type: 'sell', buyer, index: j });
    }
    run({ type: 'close' });
    if (s.phase === 'exorcist') run({ type: 'fine' });
    trace.push([s.day, s.sales, s.spent, s.cash - s.cashStart + s.paid, s.cash, s.topSale, s.circuit, s.slots]);
    if (g.due(s)) cash.push(s.cash);
    if (s.phase === 'close') {
      if (!g.due(s)) run({ type: 'next' });
      else {
        const id = [5, 8, 0, 3, 1, 11, 9, 10, 6].find((i) => s.choices.includes(i));
        run(curator && id !== undefined ? { type: 'upgrade', index: id } : { type: 'cash' });
      }
    }
    assert.ok(g.valid(s));
    assert.ok(trace.length <= g.END);
  }
  return { s, cash, trace };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2]) || 8;
  for (const style of ['curator', 'naive']) {
    const results = Array.from({ length: n }, (_, j) => play(j + 1, 'trade', style));
    const winners = results.filter(({ s }) => s.phase === 'won');
    console.log(
      'Estate Sale',
      style,
      winners.length + '/' + n,
      'day counts',
      results.map(({ s }) => s.day).join(','),
    );
    console.log(
      'mean cash after rent',
      Array.from({ length: 7 }, (_, i) => Math.floor(results.reduce((t, r) => t + (r.cash[i] ?? 0), 0) / n)).join(
        ',',
      ),
    );
    if (style === 'curator') assert.ok(winners.length >= n / 4);
  }
}
