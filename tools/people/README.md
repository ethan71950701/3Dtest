# 行人資料製作

遊戲本身不需要這些腳本，只有想換人物或動作時才用。成品在 `assets/people/`。

1. 取得 [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)（MIT）。每位人物放成 `raw/<資料夾名>/m.fbx`，貼圖去掉編號前綴（`body_color.tga`、`head_normal.tga`…）；動作放在 `raw/anim/<名稱>.fbx`（拿掉 `.max`）。
2. 在這個資料夾裝 `three@0.184.0` 與 `meshoptimizer@1.3.0`（`npm i --no-save`），執行 `node bake.mjs <raw> <work>`，產生 `work/people.bin` 與給貼圖用的 `.tri`。
3. 執行 `python3 tex.py <raw> <work> ../../assets/people`（需要 numpy、Pillow），再把 `work/people.bin` 複製到 `assets/people/`。

劇情人物（`cast.mjs` 的 `EXTRA`）不進 `people.bin`，每人自己一個檔、指名才下載：`node bake.mjs <raw> <work> extra`，再用 `tex.py … <id>` 做貼圖。只換動作時用 `node bake.mjs <raw> <work> clips ../../assets/people/people.bin`，人物資料會原封不動照抄。

`cast.mjs` 是人物與動作清單，`gear.mjs` 是配件，衣服顏色與發光飾條在 `tex.py` 的 `STY`。
