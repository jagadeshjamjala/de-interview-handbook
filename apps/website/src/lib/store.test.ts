import {test} from 'node:test';
import assert from 'node:assert/strict';
import {markRecent, recentStore} from './store.ts';

// No localStorage under Node: the store keeps values in memory, which is all this needs.
test('markRecent keeps the 10 most recent ids, newest first, without repeats', () => {
  for (const id of ['a', 'b', 'a']) markRecent(id);
  assert.deepEqual(recentStore.get(), ['a', 'b']);
  for (let i = 0; i < 12; i++) markRecent(`q${i}`);
  const now = recentStore.get();
  assert.equal(now.length, 10);
  assert.equal(now[0], 'q11');
  assert.ok(!now.includes('a'));
});
