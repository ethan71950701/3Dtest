# 實拍貼圖

來源：Poly Haven（https://polyhaven.com），授權 CC0。
- `grit.webp` ← asphalt_02
- `wall.webp` ← cracked_concrete_wall

通道已轉成遊戲的格式（見 `src/shaders/mats.js` 開頭）：RG 法線斜率、B 明暗、A 遮罩。不是原圖。
- `grit_col.webp`、`wall_col.webp` ← 同兩張的顏色圖：轉成線性後除掉平均色、再除以 2，存成 1K。
