import type { SQLiteDatabase } from 'expo-sqlite';
import { STATUS_ORDER, Status, pickSession } from '../logic/session';

export type Card = {
  id: string;
  kanji: string | null;
  kana: string;
  meaning_ja: string | null;
  meaning_zh: string | null;
  image: string | null;
  deck: string | null;
  pos: string | null; // 詞性，例如 "動Ⅰ"
  lessons: string | null; // 課別，例如 "L08,L32"
  status: Status;
  review_count: number;
  examples?: string[];
};

/** 幫一批卡片補上例句 */
async function attachExamples(db: SQLiteDatabase, cards: Card[]): Promise<Card[]> {
  if (cards.length === 0) return cards;
  const rows = await db.getAllAsync<{ card_id: string; text: string }>(
    `SELECT card_id, text FROM examples WHERE card_id IN (${cards.map(() => '?').join(',')}) ORDER BY card_id, sort`,
    cards.map((c) => c.id),
  );
  const map = new Map<string, string[]>();
  rows.forEach((r) => map.set(r.card_id, [...(map.get(r.card_id) ?? []), r.text]));
  return cards.map((c) => ({ ...c, examples: map.get(c.id) ?? [] }));
}

const CARD_SELECT = `
  SELECT c.*, p.status, p.review_count
  FROM cards c JOIN progress p ON p.card_id = c.id`;

export async function getCounts(db: SQLiteDatabase): Promise<Record<Status, number>> {
  const rows = await db.getAllAsync<{ status: Status; n: number }>(
    'SELECT status, COUNT(*) AS n FROM progress GROUP BY status',
  );
  const counts: Record<Status, number> = { unpracticed: 0, unfamiliar: 0, familiar: 0 };
  rows.forEach((r) => (counts[r.status] = r.n));
  return counts;
}

export async function buildSession(db: SQLiteDatabase, total = 20): Promise<Card[]> {
  const pools = {} as Record<Status, Card[]>;
  for (const s of STATUS_ORDER) {
    pools[s] = await db.getAllAsync<Card>(
      `${CARD_SELECT} WHERE p.status = ? ORDER BY RANDOM() LIMIT ?`,
      [s, total],
    );
  }
  return attachExamples(db, pickSession(pools, total));
}

export async function setStatus(db: SQLiteDatabase, cardId: string, status: Status) {
  await db.runAsync(
    `UPDATE progress
     SET status = ?, review_count = review_count + 1, last_reviewed = ?
     WHERE card_id = ?`,
    [status, Date.now(), cardId],
  );
}

export async function listCards(db: SQLiteDatabase, status?: Status): Promise<Card[]> {
  // 依課別排序，沒有課別的（原本的 N5 單字）放最後
  const order = 'ORDER BY c.lessons IS NULL, c.lessons, c.kana';
  return status
    ? db.getAllAsync<Card>(`${CARD_SELECT} WHERE p.status = ? ${order}`, [status])
    : db.getAllAsync<Card>(`${CARD_SELECT} ${order}`);
}

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string) {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}
