# 雲端存檔後台

讓玩家用「名稱＋密碼」在不同裝置接著玩，並匿名統計人次。用 Cloudflare 的免費方案（Workers＋D1）。

## 設定（約 10 分鐘，選單名稱可能會改版）
1. 到 cloudflare.com 註冊免費帳號並登入。
2. 建資料庫：**Storage & databases → D1 → Create**，名稱填 `neon-harbor`。不用自己建表格，程式會建。
3. 建後台：**Workers & Pages → Create → Worker**，名稱填 `neon-harbor`，先按部署。
4. 按 **Edit code**，刪掉原本的內容，把 `worker.js` 全部貼上，再按 **Deploy**。
5. 接上資料庫：這個 Worker 的 **Bindings → Add → D1 database**，變數名稱一定要填大寫 `DB`，資料庫選 `neon-harbor`，存檔並部署。
6. 打開 Worker 的網址（`https://neon-harbor.你的名稱.workers.dev`），看到 `{"ok":1,...}` 就好了；加上 `/stats` 可以看人次。
7. 把網址填進 `src/cloud.js` 的 `URL_`（結尾不要斜線），跑 `node tools/stamp.mjs`，測試後上線。

不要把 Cloudflare 的密碼或 API 金鑰放進這個專案。

## 規則
- 最後玩的那份蓋過舊的；時間用後台的時鐘換算。被別台蓋掉、或進度倒退（重新開始）前的那份，後台留一份（`prev`）。
- 每次打開遊戲一定先看過雲端才准上傳，避免用舊進度蓋掉新的。
- 密碼先在玩家裝置用 PBKDF2 換算，後台再加鹽雜湊；連錯 10 次鎖 15 分鐘。沒有信箱，忘記密碼無法找回。
- `/stats` 是公開的，只有人數，沒有名稱。
- 世界紀錄不用登入：暱稱第一次用的裝置佔住，別台不能用；清瀏覽器或換裝置就拿不回同一個暱稱。

## 更新後台
`worker.js` 有改時：Worker 頁面 **Edit code** → 全部刪掉、貼上新的 → **Deploy**。資料庫與 `DB` 綁定不用重設，舊紀錄還在。
