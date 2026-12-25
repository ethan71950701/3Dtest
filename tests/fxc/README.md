# 在 Linux 上量 Windows 的著色器編譯時間

Windows 的 Chrome 用 `d3dcompiler_47.dll` 編譯著色器，這是載入最久的一步。這裡用 Wine 跑同一個編譯器計時，最佳化等級與 ANGLE 相同（LEVEL2）。

1. `apt-get install wine64 wine glslang-tools spirv-cross gcc-mingw-w64-x86-64`
2. 取得 `d3dcompiler_47.dll`（`pip download --no-deps --only-binary=:all: --platform win_amd64 --python-version 3.9 PyQt5-Qt5`，在 `PyQt5/Qt5/bin/` 裡），放在 `fx.exe` 旁邊。不要提交這個檔案。
3. `x86_64-w64-mingw32-gcc fx.c -O1 -o fx.exe`
4. `node --import ../logic/hook.mjs hlsl.mjs /路徑/遊戲 out`
5. `env -i HOME=$HOME PATH=/usr/bin:/bin WINEDEBUG=-all WINEDLLOVERRIDES=d3dcompiler_47=n /usr/lib/wine/wine64 fx.exe out/RT3_FRAG.hlsl`（環境變數沒清空時 Wine 會當掉）

轉換路徑和 Chrome 不同，數字只適合互相比較；GTX 1060 那台大約是這裡的兩倍。`RT1_FRAG` 會讓這個工具當掉，原因不明。
