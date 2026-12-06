import type { SQLiteDatabase } from 'expo-sqlite';

// 用 PRAGMA user_version 管理資料庫版本；之後改 schema 就新增一個 migration
const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE IF NOT EXISTS cards (
    id          TEXT PRIMARY KEY,
    kanji       TEXT,
    kana        TEXT NOT NULL,
    meaning_ja  TEXT,
    meaning_zh  TEXT,
    image       TEXT,
    deck        TEXT,
    updated_at  INTEGER
  );
  CREATE TABLE IF NOT EXISTS progress (
    card_id       TEXT PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE,
    status        TEXT NOT NULL DEFAULT 'unpracticed'
                  CHECK (status IN ('unpracticed','unfamiliar','familiar')),
    review_count  INTEGER NOT NULL DEFAULT 0,
    last_reviewed INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_progress_status ON progress(status);
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
  `,
  // v2：詞性、課別、例句（日本語GoGoGo 單字表）
  `
  ALTER TABLE cards ADD COLUMN pos TEXT;      -- 詞性，例如 "動Ⅰ" 或 "名,感"
  ALTER TABLE cards ADD COLUMN lessons TEXT;  -- 課別，例如 "L08,L32"
  CREATE TABLE IF NOT EXISTS examples (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id  TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    text     TEXT NOT NULL,
    sort     INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_examples_card ON examples(card_id);
  `,
];

export async function migrateDb(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]);
    });
    version++;
    await db.execAsync(`PRAGMA user_version = ${version}`);
  }
}
