# 介紹影片

用程式碼即時演算的 3D 影片，加上遊戲實機畫面。1920×1080、30 fps、3 分 29 秒，繁體中文字幕。這個資料夾不影響遊戲，遊戲不會載入它。

| 檔案 | 內容 |
|---|---|
| `script.js` | 旁白、字幕、每一幕的開始時間（玩法段落對齊音樂的拍子） |
| `timeline.js` | 把每一幕接起來：轉場、字幕、閃光 |
| `core.js` | 畫面輸出、泛光、八種轉場、文字與立體字、實機畫面的載入 |
| `ocean.js` | 海浪、天空、帆船、遠方的城市。八道 Gerstner 波，船用同一組公式算浮沉與傾斜 |
| `acts/` | 每一幕的內容：`sea` 開場結尾、`story` 故事、`play` 玩法、`feat` 特色 |
| `render.cjs` | 逐格算圖（Playwright＋Chromium），接到 ffmpeg |
| `mix.py` | 混音 |

## 重做一次
1. `npm i opentype.js @expo-google-fonts/noto-sans-tc @expo-google-fonts/noto-serif-tc @expo-google-fonts/orbitron @expo-google-fonts/chakra-petch`，把用到的五個字型檔（檔名見 `core.js` 的 `loadFonts`）放到同一個資料夾，用 `NPM` 指過去。
2. 實機畫面放在另一個資料夾，用 `CLIPS` 指過去。`record/` 可以重錄：先開 `node record/srv.cjs`，印出 `ready` 後跑 `CLIPS=資料夾 record/rec.sh`。每段一個子資料夾，裡面是 `0000.jpg` 起的圖片；`info.json` 記錄每段幾張。圖片沒有放進儲存庫。
3. `node render.cjs still 24,71 輸出資料夾` 看單格；`node render.cjs range 0 6285 輸出.mp4` 算整支。
4. `python3 mix.py 素材資料夾 - 輸出.wav`；要加旁白就把 `-` 換成旁白資料夾。

## 音樂與音效
全部是網路上的 CC0 素材，只做剪輯、變速、倒放與音量調整。

| 用途 | 作品 | 作者 | 來源 |
|---|---|---|---|
| 開場、結尾 | Cyberpunk Moonlight Sonata | Joth | https://opengameart.org/content/cyberpunk-moonlight-sonata |
| 故事 | Corrupt Data Stream | Tsorthan Grove | https://opengameart.org/content/corrupt-data-stream |
| 玩法、特色 | Midnight Drive | congusbongus | https://opengameart.org/content/midnight-drive |
| 海浪 | Sea and river wave sounds | RandomMind | https://opengameart.org/content/sea-and-river-wave-sounds |
| 水花 | 40 CC0 water / splash / slime SFX | rubberduck | https://opengameart.org/content/40-cc0-water-splash-slime-sfx |
| 氣泡 | Bubble Sound Effects | BMacZero | https://opengameart.org/content/bubble-sound-effects |
| 低頻隆隆聲 | underwater or space engine rumble | gmason | https://opengameart.org/content/underwater-or-space-engine-rumble |
| 雷聲 | Rain + Long Thunder | WuxiaScrub | https://opengameart.org/content/rain-long-thunder |
| 揮動 | Swishes Sound Pack | artisticdude | https://opengameart.org/content/swishes-sound-pack |
| 風聲 | Air whoosh | pyranostudios | https://opengameart.org/content/air-whoosh |
| 撞擊 | Muffled Distant Explosion | NenadSimic | https://opengameart.org/content/muffled-distant-explosion |
| 打字 | Keyboard Soundpack #1 | unicaegames | https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes |
| 警示音 | Beep Tone Sound SFX | qubodup | https://opengameart.org/content/beep-tone-sound-sfx |
| 直式短片 | Hot Roadway | MintoDog | https://opengameart.org/content/hot-roadway |
| 引擎（直式短片） | Racing car engine sound loops | domasx2 | https://opengameart.org/content/racing-car-engine-sound-loops |
| 環境低音 | Dark Ambiences | Ogrebane | https://opengameart.org/content/dark-ambiences |
| 金屬、玻璃、介面聲 | 100 CC0 SFX #2 | rubberduck | https://opengameart.org/content/100-cc0-sfx-2 |
| 雨聲、警笛、槍聲 | 遊戲裡的 `snd/` | 見 [snd/README.md](../snd/README.md) | |

旁白版的人聲是電腦語音（Kokoro 多語模型 v1.1，Apache 2.0），不是真人。字型是 Noto Sans TC、Noto Serif TC、Orbitron、Chakra Petch（SIL OFL）。

## 內容
台詞與名稱都取自遊戲：夜鶯的話在 `src/story.js`，幫派在 `src/dens.js`，義體在 `src/ware.js`，車款在 `src/garage.js`。沒有透露結局。

## 直式短片（`short/`，第二版製作中）
1080×1920、約 56 秒，畫面全部由遊戲引擎逐格算出來，不改 `src/`。
- `srv.cjs` 攝影棚（開遊戲、逐格存圖）、`stage.js` 工具、`shots.js`／`shots2.js` 分鏡、`cut.json` 剪接表、`finish.*` 剪接與後製、`mix.py` 混音、`neon.js` 場景裡加的霓虹片名與撞車用的牆、`lens.js` 景深、`tyres.js` 輪胎。
- `wreck.js` 撞車：先用低模的節點與樑算一次碰撞，再帶動高模車殼；輕的零件與碎屑是粒子。要 `WRECK=1`，並用 `PARTS` 指到寫實零件的資料夾。
- 寫實零件（都標示 CC0，檔案沒有放進專案）：[Mint 汽車零件](https://mint.gg/free-3d-models/collection/car-parts)、[Grab3D](https://grab3d.com/models/vehicles/)。每個 glb 拆成 `名稱.bin`（頂點數、索引數、位置、法線、貼圖座標、索引）與 `_b`／`_m`／`_n` 三張 jpg。
- 音樂：Hot Roadway（MintoDog，CC0）。`MUSIC=md python3 mix.py …` 可以換回 Midnight Drive。

### 直式短片：用自己的電腦算
需要 Node 20 以上與獨立顯示卡，不用另外裝 ffmpeg 或瀏覽器。在 `promo/short/`：
- `node render.cjs --test`：先算二十幾格，印出抓到的顯示卡與一格幾秒。
- 加上 `--full` 是整支（`out/全片.mp4`），已經算好的段落不會重算；片尾字用 `--credit "第一行|第二行|第三行"`。
- 加上 `--4k` 就是 2160×3840：`node render.cjs --4k --test`、`node render.cjs --4k`，成品是 `out/前30秒_4K.mp4`。顯示記憶體需求大很多，不夠就用 `W=1440`。
- `node render.cjs`：算前 30 秒（1080×1920、最高畫質），成品是 `out/前30秒.mp4`。中斷了再跑一次會接著算。
- 顯示卡名稱出現 `SwiftShader` 或 `llvmpipe` 代表沒用到顯示卡，改用 `HEADED=1`。記憶體不夠或太慢就用 `Q=high`。
- 零件模型與字型第一次執行時會自動下載；音樂是 `mix_30s.m4a`（Midnight Drive 與 CC0 音效混好的）。`out/` 不進版本控制。
- 目前要本地算什麼，見 [`RENDER_TASK.md`](RENDER_TASK.md)。
