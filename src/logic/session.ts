// 選卡邏輯：純函式，不碰資料庫，方便單元測試
export type Status = 'unpracticed' | 'unfamiliar' | 'familiar';

export const STATUS_ORDER: Status[] = ['unpracticed', 'unfamiliar', 'familiar'];

export const DEFAULT_QUOTA: Record<Status, number> = {
  unpracticed: 10,
  unfamiliar: 5,
  familiar: 5,
};

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 依配額挑卡：
 * 1. 依序 未練習 → 不熟悉 → 熟悉 取配額；某一層不足的名額遞補給下一層。
 * 2. 走完三層仍不足（熟悉也不夠），從任何剩下的卡補滿。
 * 3. 最後打亂出題順序。
 * pools 的每一組應已隨機排序（DB 端 ORDER BY RANDOM()）。
 */
export function pickSession<T>(
  pools: Record<Status, T[]>,
  total = 20,
  quota: Record<Status, number> = DEFAULT_QUOTA,
  rand: () => number = Math.random,
): T[] {
  const left: Record<Status, T[]> = {
    unpracticed: [...pools.unpracticed],
    unfamiliar: [...pools.unfamiliar],
    familiar: [...pools.familiar],
  };
  const picked: T[] = [];
  let carry = 0;

  for (const s of STATUS_ORDER) {
    const want = quota[s] + carry;
    const got = left[s].splice(0, want);
    picked.push(...got);
    carry = want - got.length;
  }

  for (const s of STATUS_ORDER) {
    if (picked.length >= total) break;
    picked.push(...left[s].splice(0, total - picked.length));
  }

  return shuffle(picked.slice(0, total), rand);
}
