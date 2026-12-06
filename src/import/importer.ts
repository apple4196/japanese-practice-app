import type { SQLiteDatabase } from 'expo-sqlite';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { Share } from 'react-native';
import { STATUS_ORDER, Status } from '../logic/session';

// tools/build-deck.js 產生的格式
export type DeckFile = {
  type: 'deck';
  version: 1;
  cards: {
    id: string;
    kanji?: string;
    kana: string;
    ja?: string;
    zh?: string;
    image?: string; // 完整 URL（例如 GitHub raw）
    deck?: string;
    pos?: string; // 詞性
    lessons?: string[]; // 課別，例如 ["L08", "L32"]
    examples?: string[]; // 例句
  }[];
};

export type ProgressBackup = {
  type: 'progress-backup';
  version: 1;
  exportedAt: string;
  progress: { card_id: string; status: Status; review_count: number; last_reviewed: number | null }[];
};

export type ImportResult = { kind: 'deck'; count: number } | { kind: 'backup'; count: number };

/** 從網址匯入（例如 GitHub raw 的 deck.json） */
export async function importFromUrl(db: SQLiteDatabase, url: string): Promise<ImportResult> {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`下載失敗：HTTP ${res.status}`);
  return importJson(db, await res.text());
}

/** 從「檔案」App / iCloud Drive 選 JSON 匯入（題庫或進度備份都可以） */
export async function importFromFile(db: SQLiteDatabase): Promise<ImportResult | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', '*/*'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;
  const text = await (await fetch(picked.assets[0].uri)).text();
  return importJson(db, text);
}

export async function importJson(db: SQLiteDatabase, text: string): Promise<ImportResult> {
  let data: any;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    throw new Error('檔案不是合法的 JSON');
  }
  if (data?.type === 'deck') return { kind: 'deck', count: await upsertDeck(db, data) };
  if (data?.type === 'progress-backup') return { kind: 'backup', count: await restoreProgress(db, data) };
  throw new Error('無法辨識的檔案格式（需要 type: "deck" 或 "progress-backup"）');
}

async function upsertDeck(db: SQLiteDatabase, deck: DeckFile): Promise<number> {
  const cards = (deck.cards ?? []).filter((c) => c?.id && c?.kana);
  if (cards.length === 0) throw new Error('題庫裡沒有有效的卡片（每張至少要有 id 與 kana）');
  const now = Date.now();

  await db.withTransactionAsync(async () => {
    const upsertCard = await db.prepareAsync(
      `INSERT INTO cards (id, kanji, kana, meaning_ja, meaning_zh, image, deck, pos, lessons, updated_at)
       VALUES ($id, $kanji, $kana, $ja, $zh, $image, $deck, $pos, $lessons, $now)
       ON CONFLICT(id) DO UPDATE SET
         kanji = excluded.kanji, kana = excluded.kana,
         meaning_ja = excluded.meaning_ja, meaning_zh = excluded.meaning_zh,
         image = excluded.image, deck = excluded.deck,
         pos = excluded.pos, lessons = excluded.lessons, updated_at = excluded.updated_at`,
    );
    // 例句以題庫為準：先清掉再重新寫入
    const clearExamples = await db.prepareAsync('DELETE FROM examples WHERE card_id = $id');
    const insertExample = await db.prepareAsync(
      'INSERT INTO examples (card_id, text, sort) VALUES ($id, $text, $sort)',
    );
    // 已有學習進度就不動，只替新卡建立 unpracticed
    const initProgress = await db.prepareAsync('INSERT OR IGNORE INTO progress (card_id) VALUES ($id)');
    try {
      for (const c of cards) {
        await upsertCard.executeAsync({
          $id: c.id,
          $kanji: c.kanji ?? null,
          $kana: c.kana,
          $ja: c.ja ?? null,
          $zh: c.zh ?? null,
          $image: c.image ?? null,
          $deck: c.deck ?? null,
          $pos: c.pos ?? null,
          $lessons: c.lessons?.length ? c.lessons.join(',') : null,
          $now: now,
        });
        await initProgress.executeAsync({ $id: c.id });
        await clearExamples.executeAsync({ $id: c.id });
        for (const [i, text] of (c.examples ?? []).entries()) {
          await insertExample.executeAsync({ $id: c.id, $text: text, $sort: i });
        }
      }
    } finally {
      await upsertCard.finalizeAsync();
      await initProgress.finalizeAsync();
      await clearExamples.finalizeAsync();
      await insertExample.finalizeAsync();
    }
  });

  // 預先把圖片下載到磁碟快取，之後離線也能看
  const urls = cards.map((c) => c.image).filter((u): u is string => !!u && /^https?:/.test(u));
  if (urls.length) Image.prefetch(urls, 'disk').catch(() => {});

  return cards.length;
}

async function restoreProgress(db: SQLiteDatabase, backup: ProgressBackup): Promise<number> {
  let n = 0;
  await db.withTransactionAsync(async () => {
    for (const p of backup.progress ?? []) {
      if (!STATUS_ORDER.includes(p.status)) continue;
      const r = await db.runAsync(
        'UPDATE progress SET status = ?, review_count = ?, last_reviewed = ? WHERE card_id = ?',
        [p.status, p.review_count ?? 0, p.last_reviewed ?? null, p.card_id],
      );
      n += r.changes;
    }
  });
  return n;
}

/** 匯出學習進度 → 分享選單（可存到「檔案」/ iCloud Drive、傳給自己） */
export async function exportProgress(db: SQLiteDatabase) {
  const progress = await db.getAllAsync<ProgressBackup['progress'][number]>(
    'SELECT card_id, status, review_count, last_reviewed FROM progress',
  );
  const backup: ProgressBackup = {
    type: 'progress-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    progress,
  };
  await Share.share({ title: 'jp-review-progress.json', message: JSON.stringify(backup) });
}
