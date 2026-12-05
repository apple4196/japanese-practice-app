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
  status: Status;
  review_count: number;
};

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
  return pickSession(pools, total);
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
  return status
    ? db.getAllAsync<Card>(`${CARD_SELECT} WHERE p.status = ? ORDER BY c.id`, [status])
    : db.getAllAsync<Card>(`${CARD_SELECT} ORDER BY c.id`);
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
