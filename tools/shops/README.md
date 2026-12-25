# 店內場景的離線製作
八種店用 Blender（`pip install bpy`）的 Cycles 路徑追蹤算好，遊戲只讀 `assets/shops/*.webp`。
1. `objpose.mjs`：把 Microsoft Rocketbox（MIT）人物擺好姿勢匯出 OBJ。
2. `label.py`、`screen.py`：產生商品包裝與螢幕圖樣。
3. `b.py 店名…`：建場景並算五個面（B 後牆、S 側牆、F 地板、C 天花板）與前景 M。
4. `packshop.py 輸出資料夾`：拼成 1024² 貼圖，最後一行 BAND 是反射用的平均色（`src/shaders/scene.js` 的 SHB）。
腳本裡的路徑是當時的工作資料夾，重做時要改。
