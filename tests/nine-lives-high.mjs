import assert from 'node:assert/strict';
import { stages, resolveTurn, forecast, readStage, savedCount, valid } from '../.checks/nine-lives-high-game.js';

for (const bad of [null, 'NaN', '-1', '3', '1.4']) assert.equal(readStage(bad), 0);
assert.equal(readStage('2'), 2);
assert.deepEqual(resolveTurn(0, 2, 0, null, null).hits, [23, 34]);
assert.deepEqual(resolveTurn(0, 2, 0, 4, 34).hits, []);
assert.deepEqual(resolveTurn(0, 2, 1, 5, null).paws, [5, 5]);
assert.equal(forecast(0, 2, 34), 2);
assert.equal(forecast(0, 5, 34), 0);

for (const [index, {route, paws, name}] of stages.entries()) {
  assert.equal(paws.length, route.length - 1);
  assert.equal(new Set(route).size, route.length);
  assert.ok([...route, ...paws.flat()].every(valid));
  assert.equal(savedCount(index, 0), 0);
  assert.equal(savedCount(index, paws.length), 3);
  const free = Array.from({length: 56}, (_, n) => n).filter(n => valid(n) && !route.includes(n));
  // Search legal moves, carrying each single-use item across turns.
  function solve(t, box, fish) {
    if (t === paws.length) return [];
    const targets = free.filter(n => !paws[t].includes(n));
    for (const cover of [box, ...(box === null ? paws[t].filter(n => route.indexOf(n) > t) : [])]) {
      const target = [null, ...targets].find(n => !resolveTurn(index,t,0,n,cover).hits.length);
      const useFish = target === undefined;
      if (useFish && !fish) continue;
      const rest = solve(t+1, cover, fish && !useFish);
      if (rest) return [[cover === box ? null : cover, useFish ? 'fish' : target], ...rest];
    }
    return null;
  }
  const solution = solve(0, null, true);
  assert.ok(solution, name);
  console.log(name, JSON.stringify(solution));
}
