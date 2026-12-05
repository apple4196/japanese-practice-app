// 執行：npx tsx --test src/logic/session.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickSession, Status } from './session';

const make = (s: Status, n: number) => Array.from({ length: n }, (_, i) => ({ s, i }));
const count = (arr: { s: Status }[]) =>
  arr.reduce((m, c) => ({ ...m, [c.s]: (m[c.s] ?? 0) + 1 }), {} as Record<string, number>);

const run = (u: number, uf: number, f: number) =>
  count(pickSession({ unpracticed: make('unpracticed', u), unfamiliar: make('unfamiliar', uf), familiar: make('familiar', f) }));

test('資料充足：10 / 5 / 5', () => {
  assert.deepEqual(run(50, 50, 50), { unpracticed: 10, unfamiliar: 5, familiar: 5 });
});

test('未練習不足 → 由不熟悉遞補', () => {
  assert.deepEqual(run(3, 50, 50), { unpracticed: 3, unfamiliar: 12, familiar: 5 });
});

test('未練習、不熟悉都不足 → 由熟悉遞補', () => {
  assert.deepEqual(run(3, 2, 50), { unpracticed: 3, unfamiliar: 2, familiar: 15 });
});

test('熟悉不足 → 從剩下的卡補滿', () => {
  assert.deepEqual(run(50, 50, 0), { unpracticed: 15, unfamiliar: 5 });
});

test('全部都是新卡', () => {
  assert.deepEqual(run(100, 0, 0), { unpracticed: 20 });
});

test('總數不到 20 張 → 全部出題', () => {
  assert.deepEqual(run(4, 3, 2), { unpracticed: 4, unfamiliar: 3, familiar: 2 });
});

test('不會重複出同一張', () => {
  const r = pickSession({ unpracticed: make('unpracticed', 12), unfamiliar: make('unfamiliar', 12), familiar: make('familiar', 12) });
  assert.equal(new Set(r).size, r.length);
});
