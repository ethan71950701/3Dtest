# 給本地 AI 的渲染任務

每次開始前先 `git pull` 再重讀一次。你負責執行與檢查，不要改分鏡，不要推送任何分支，影片不要上傳。

## 現在要做：第二版，先出 720p 試片
擁有者看完第一版覺得太慢、很多鏡頭沒有意義，所以整支重新設計：**3 分鐘 → 約 56 秒**。這次**只算 720 寬**，不要算 4K，等擁有者看過再說。

1. 在 `claude/fervent-euler-tm326t` 分支 `git pull`。
2. 舊的 4K 影片與 `frames_2160_ultra` 先留著，不用刪。`frames_720_ultra` 如果已經存在，整個刪掉（分鏡全換了）。
3. 執行（`W` 只給這一次用）：`W=720`、`Q=ultra`，`node render.cjs --full --credit "第一行|第二行|第三行"`。片尾字用擁有者之前給的那三行，不要寫進專案檔案。
4. 成品改名成 `out/第二版_720p.mp4`，並做一張 `out/總覽_第二版.jpg`（每段中間一張）。
5. 看過再回報到 [討論串](https://github.com/ethan71950701/3Dtest/issues/4)，並告訴擁有者檔案在哪。

## 定案的順序（2026-12-28，擁有者同意算 1080p 整支）
`nitro 3 → hwy 2 → drift 2 → cab 2 → crash 4 → race 8 → end 5 → loop 3.5`，29.5 小節＝44.2 秒。`macro`、`lapse` 不用了。
- `crash` 沒有倒放：零件停在空中、鏡頭甩兩次，最後 0.24 秒全黑全靜音（在 `finish.js` 做），下一段直接炸開。
- `cab` 只用前 2 小節（90 格）。
- `race` 從黃昏開始，一邊跑一邊天黑，約 7 秒時入夜；開頭改成車子正後方。
- `hwy` 有兩台車：主角過去 0.68 秒後，青色對手車從左邊衝進畫面。
- 主角車的車漆改成正紅（`shots2.js` 的 `RED`，撞車那台也用同一個）。**有主角車的段落全部要重算**，以前的圖不能混用。

## 整支正式算圖（1080p，給 IG）
真實曝光、`W=1080`、`SHUT=0.9`，放新的資料夾，以前的圖都不能沿用。每段都從第 0 格連續算。
- `nitro hwy drift cab race end loop`：`SPP=192`；`crash`：`SPP=96`。
- 聲音用 `mix_full.m4a`。片尾字三行：前兩行照擁有者給的，第三行是 `音樂：Hot Roadway ─ MintoDog（CC0）`。
- 先用 `CRF=12` 輸出母帶，再轉一份 IG 用的（IG 上限：寬 1920、碼率 25 Mbps、300 MB）：
  `ffmpeg -i 母帶.mp4 -an -c:v libx264 -preset slow -profile:v high -b:v 18M -maxrate 22M -bufsize 11M -g 60 -flags +cgop -pix_fmt yuv420p -pass 1 -f null -`（Windows 的輸出寫 `NUL`），再
  `ffmpeg -i 母帶.mp4 -i mix_ig.m4a -map 0:v -map 1:a -c:v libx264 -preset slow -profile:v high -b:v 18M -maxrate 22M -bufsize 11M -g 60 -flags +cgop -pix_fmt yuv420p -pass 2 -c:a copy -shortest -movflags +faststart 正式版_IG_1080p.mp4`
  聲音用 `mix_ig.m4a` 直接複製，不要再轉一次：`mix_full.m4a` 轉成 128k 後最高點會到 +2.4 dB，會破音。`-maxrate 25M -bufsize 25M` 會讓單秒碼率衝到 32 Mbps。

## 段落（約 56 秒）
主軸是賽車、炫畫質。主角車從頭到尾同一台、同一個橘紅色。沒有功能名稱、時速、劇情字幕，也不拍人（只留賽車裡的機車騎士）。

| 段落 | 內容 |
|---|---|
| `nitro` | 開場：氮氣衝刺 |
| `hwy`、`drift` | 一路高速，不中斷 |
| `macro` | 靜下來看畫質：引擎蓋的水珠 → 焦點一下跳到前面的對手車（鐵絲網拿掉了，`rack` 不再使用） |
| `cab` | 一下爆衝，車內 240→322 公里 |
| `lapse` | 天黑的縮時，撞車前喘口氣 |
| `crash` | 撞上、急停、鏡頭快速甩、倒放 |
| `race` | 飆車一鏡到底，鏡頭輪流貼著每台對手車（青、白、藍、綠、紫、機車） |
| `end` | 一鏡到底急停在片名前 |
| `loop` | 片尾字 |

拿掉：`police rear`（警察追逐）、`drop flip still`（高空掉落、倒影標題、全像舞者）、`hush`、`glide`、`heli`。

## 請特別看
- 主角車在每一段（尤其 `crash` 接 `race`）顏色看起來是不是同一台。
- `hwy` 前 2 秒：天空的黑塊還在不在。
- `macro`：段內約 2～2.5 秒的焦點切換像不像真的鏡頭、水珠散開的邊緣有沒有破。
- `drift`、`macro`、`cab` 的接點：靜 → 爆衝順不順。
- 每一段的輪胎：有沒有離地、陷進地面、轉太快或倒轉（`drift` 特別看）。
- `race` 約 10～12 秒：主角車有沒有穿過機車或別的車。
- `race`：有坡度的地方積水有沒有破。
- 有沒有任何一段還看得到人（遠處、店裡也算，機車騎士除外）。
- 片尾三行字的時間夠不夠看完。

## 回報
commit、長度、檔案路徑、一格幾秒、有問題的段落與段內秒數。截圖貼不上來就用文字寫。
