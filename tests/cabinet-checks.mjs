import assert from 'node:assert/strict';
export function campaign(game, bot) {
  for (const [level, name] of game.levels.entries()) {
    const s = game.create(level);
    assert.deepEqual(s, game.create(level));
    while (s.status === 'play' && s.t < 6000) {
      game.step(s, { held: {}, tap: {}, ...bot(s) });
      s.events.length = 0;
    }
    assert.equal(s.status, 'won', name + ' at tick ' + s.t);
    assert.equal(s.stars, 3, name);
    assert.ok(s.score > 0);
    const end = structuredClone(s);
    game.step(s, { tap: { a: true }, held: { left: true } });
    assert.deepEqual(s, end);
    console.log('PASS', name, s.score);
  }
  // A fortnight of UTC challenges. Replaying a seed must preserve the board.
  for (let day = 20800; day < 20814; day++) {
    const s = game.create(3, day);
    assert.deepEqual(s, game.create(3, day));
    assert.notDeepEqual(s, game.create(3));
    while (s.status === 'play' && s.t < 6000) {
      game.step(s, { held: {}, tap: {}, ...bot(s) });
      s.events.length = 0;
    }
    assert.equal(s.status, 'won', 'day ' + day);
  }
}
