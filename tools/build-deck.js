#!/usr/bin/env node
/**
 * CSV → deck.json（+ 可選：壓縮圖片）
 *
 * 用法：
 *   node tools/build-deck.js data/vocab.csv \
 *     --images data/images \
 *     --out-dir public \
 *     --image-base https://raw.githubusercontent.com/<you>/<repo>/main/public/images
 *
 * CSV 欄位（第一列為標題，順序不限）：
 *   id, kanji, kana, ja, zh, image, deck, pos, lessons, examples
 *   - pos：詞性（例如 動Ⅰ、名、い形）
 *   - lessons：課別，多個用分號分隔（例如 L08;L32）
 *   - examples：例句，多個用分號分隔（例如 兄に会います;友達に会う）
 *   - kana 必填；id 留空會用 deck + 漢字(或假名) 自動產生（同一個字 ID 不變，進度才不會掉）
 *   - image 填 data/images 底下的檔名
 *
 * 輸出：
 *   <out-dir>/deck.json
 *   <out-dir>/images/*.jpg（有 sharp 就縮到最長邊 --max 像素，預設 600；沒有就直接複製）
 */
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) args[a.slice(2)] = argv[i + 1]?.startsWith('--') ? true : argv[++i];
    else args._.push(a);
  }
  return args;
}

// RFC 4180 CSV：支援引號、逗號、換行、"" 跳脫、BOM、CRLF
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const nonEmpty = rows.filter((r) => r.some((c) => c.trim() !== ''));
  const header = nonEmpty.shift().map((h) => h.trim().toLowerCase());
  return nonEmpty.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

async function loadSharp() {
  try { return require('sharp'); } catch { return null; }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const csvPath = args._[0];
  if (!csvPath) {
    console.error('用法：node tools/build-deck.js <vocab.csv> [--images dir] [--out-dir public] [--image-base URL] [--max 600]');
    process.exit(1);
  }
  const imagesDir = args.images;
  const outDir = args['out-dir'] || 'public';
  const imageBase = (args['image-base'] || '').replace(/\/$/, '');
  const maxSize = Number(args.max || 600);

  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  const errors = [], warnings = [], seen = new Map(), cards = [];

  rows.forEach((r, i) => {
    const line = i + 2; // 第 1 列是標題
    if (!r.kana) { errors.push(`第 ${line} 列：缺少 kana`); return; }
    const id = r.id || [r.deck, r.kanji || r.kana].filter(Boolean).join('-');
    if (seen.has(id)) { errors.push(`第 ${line} 列：id「${id}」與第 ${seen.get(id)} 列重複`); return; }
    seen.set(id, line);
    if (!r.ja) warnings.push(`第 ${line} 列（${id}）：沒有日文解釋`);
    if (r.image && imagesDir && !fs.existsSync(path.join(imagesDir, r.image))) {
      errors.push(`第 ${line} 列（${id}）：找不到圖片 ${path.join(imagesDir, r.image)}`);
    }
    if (!r.image) warnings.push(`第 ${line} 列（${id}）：沒有圖片`);
    cards.push({ ...r, id, line });
  });

  warnings.forEach((w) => console.warn('⚠️ ', w));
  if (errors.length) {
    errors.forEach((e) => console.error('❌', e));
    console.error(`\n有 ${errors.length} 個錯誤，未輸出。`);
    process.exit(1);
  }

  // 處理圖片
  const outImages = path.join(outDir, 'images');
  fs.mkdirSync(outImages, { recursive: true });
  const sharp = imagesDir ? await loadSharp() : null;
  if (imagesDir && !sharp) console.warn('⚠️  沒有安裝 sharp，圖片將原檔複製（npm i -D sharp 可自動壓縮）');

  for (const c of cards) {
    if (!c.image || !imagesDir) continue;
    const src = path.join(imagesDir, c.image);
    let outName = c.image;
    if (sharp) {
      outName = c.image.replace(/\.[^.]+$/, '') + '.jpg';
      await sharp(src)
        .rotate()
        .resize(maxSize, maxSize, { fit: 'inside', withoutEnlargement: true })
        .flatten({ background: '#ffffff' })
        .jpeg({ quality: 80, mozjpeg: true })
        .toFile(path.join(outImages, outName));
    } else {
      fs.copyFileSync(src, path.join(outImages, outName));
    }
    c.imageOut = outName;
  }

  if (imagesDir && !imageBase) console.warn('⚠️  沒有指定 --image-base，deck.json 內的圖片會是相對路徑，App 無法載入');

  const deck = {
    type: 'deck',
    version: 1,
    generatedAt: new Date().toISOString(),
    cards: cards.map((c) => {
      const out = { id: c.id, kana: c.kana };
      if (c.kanji) out.kanji = c.kanji;
      if (c.ja) out.ja = c.ja;
      if (c.zh) out.zh = c.zh;
      if (c.deck) out.deck = c.deck;
      if (c.pos) out.pos = c.pos;
      const split = (v) => (v || '').split(';').map((x) => x.trim()).filter(Boolean);
      if (split(c.lessons).length) out.lessons = split(c.lessons);
      if (split(c.examples).length) out.examples = split(c.examples);
      if (c.imageOut) out.image = imageBase ? `${imageBase}/${encodeURIComponent(c.imageOut)}` : `images/${c.imageOut}`;
      return out;
    }),
  };

  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, 'deck.json');
  fs.writeFileSync(outFile, JSON.stringify(deck, null, 2));
  console.log(`✅ ${deck.cards.length} 張卡片 → ${outFile}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
