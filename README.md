# jp-review — 日文單字複習 App

Expo (React Native) + expo-sqlite，資料全部存在手機本地。

## 1. 補上 Expo 模板（只需做一次）

這個 repo 目前只有 App 程式碼，還沒有 `package.json`、`app.json` 等 Expo 設定檔。做法是在別的資料夾產生模板，再把設定檔搬進來（不會覆蓋這裡的 `app/` 和 README）：

```bash
mkdir -p ~/tmp-expo && cd ~/tmp-expo
npx create-expo-app@latest japanese-practice-app   # 預設模板已含 expo-router / reanimated / gesture-handler / expo-image
cd japanese-practice-app
npm run reset-project                              # 問要不要保留範例時選 n

rsync -a \
  --exclude .git --exclude node_modules --exclude app --exclude README.md \
  ~/tmp-expo/japanese-practice-app/ \
  ~/Documents/workspace/japanese_practice/japanese-practice-app/
rm -rf ~/tmp-expo

cd ~/Documents/workspace/japanese_practice/japanese-practice-app
npm install
npx expo install expo-sqlite expo-document-picker
```

接著在 `package.json` 的 `scripts` 加上：

```json
"test": "npx tsx --test src/logic/*.test.ts",
"deck": "node tools/build-deck.js data/vocab.csv --images data/images --out-dir public --image-base https://raw.githubusercontent.com/<你的帳號>/<repo>/main/public/images"
```

（要自動壓縮圖片的話再執行 `npm i -D sharp`；沒有 sharp 的話會直接複製原圖。）

## 2. 在 iPhone 上執行

```bash
npx expo start
```

在 iPhone 安裝 **Expo Go**，用相機掃描 QR code。手機跟電腦要在同一個網路，不同網路時改用 `npx expo start --tunnel`。

有 Mac 的話，可以接上 iPhone 執行 `npx expo run:ios --device`，用免費 Apple ID 簽名安裝成獨立 App。限制是每 7 天要重裝一次。

## 3. 準備題庫

1. 用 Excel / Google Sheets 編輯 `data/vocab.csv`，欄位如下：

   | 欄位 | 說明 |
   |---|---|
   | id | 可留空，會自動產生成 `deck-漢字`（沒有漢字就用假名）。**同一個字的 ID 不能變**，否則學習進度會對不上 |
   | kanji | 漢字（可空） |
   | kana | 假名（必填） |
   | ja | 日文解釋 |
   | zh | 中文解釋 |
   | image | `data/images/` 底下的檔名 |
   | deck | 分類，例如 N5、GoGoGo |
   | pos | 詞性，例如 `動Ⅰ`、`名`、`い形`（可空） |
   | lessons | 課別，多個用分號分隔，例如 `L08;L32`（可空） |
   | examples | 例句，多個用分號分隔，例如 `兄に会います;友達に会う`（可空） |

   目前的 `data/vocab.csv` 是《日本語GoGoGo》1–4 冊的單字（1787 個），加上原本 N5 表裡 GoGoGo 沒有的 8 個字。GoGoGo 單字的 ID 格式是 `GG-假名-漢字`；原本 N5 就有的字沿用舊 ID（`N5-漢字`），學習進度不會掉。

2. 圖片放到 `data/images/`。
3. 執行 `npm run deck`。腳本會先檢查缺欄位、重複 ID、找不到的圖片，有錯就不會輸出。通過後產生 `public/deck.json` 和壓縮好的 `public/images/`。
4. 把 `public/` 推到一個 **public** GitHub repo。
5. App 首頁貼上 `https://raw.githubusercontent.com/<帳號>/<repo>/main/public/deck.json`，按「從網址匯入 / 更新」。

之後新增單字只要重複步驟 1–5。匯入是 upsert：會更新卡片內容，但**不會動到學習進度**。

不想用 GitHub 的話，也可以把 `deck.json` 放到 iCloud Drive，改用「從檔案匯入」。不過這樣圖片網址仍然要能從網路讀到。

## 4. 備份

「匯出學習進度」會打開 iOS 分享選單，選「儲存到檔案」即可。要還原時，用「從檔案匯入」選這個備份檔，App 會自動辨識。

## 5. 結構

```
app/
  _layout.tsx       SQLiteProvider + GestureHandlerRootView + Stack
  index.tsx         首頁：統計、開始複習、匯入、備份
  review.tsx        複習 20 張；翻面後顯示 👁 中文開關（記住設定）
  cards.tsx         單字列表（依狀態篩選）
src/
  db/schema.ts      建表 + migration（PRAGMA user_version）
  db/repo.ts        查詢、選卡、更新狀態、設定
  logic/session.ts  選卡演算法（10/5/5 + 遞補），純函式
  logic/session.test.ts
  import/importer.ts 網址 / 檔案匯入、進度匯出還原
  components/SwipeCard.tsx 翻面 + 左右滑
tools/build-deck.js CSV → deck.json + 壓縮圖片
data/vocab.csv      範例題庫
```

## 規則摘要

- 每輪 20 張：未練習 10、不熟悉 5、熟悉 5。某一層不夠，名額依序往下一層遞補；三層都不夠，就從剩下的卡補滿。
- 卡片點一下翻面，**翻到背面後**才能滑：右滑設為熟悉，左滑設為不熟悉。
