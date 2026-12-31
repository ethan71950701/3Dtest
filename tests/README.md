# 測試（只存在這個分支，不併回主要分支）

先準備兩個資料夾：這個分支，以及要測的遊戲分支。`ROOT` 一定要指到**要測的那一份**，瀏覽器測試開頭會印出版本，先確認版本對再看結果。

## 邏輯測試 `logic/`（幾秒，不需要瀏覽器）
```
cd tests/logic
ROOT=/路徑/遊戲 node --import ./hook.mjs flow.mjs /路徑/遊戲
```
| 檔案 | 內容 |
|---|---|
| flow.mjs、play.mjs | 主線流程、舊存檔轉換、各結局完整通關 |
| t.mjs | 聲望與人脈 |
| pass.mjs | 任務點：中間的點開過去就算、終點要停靠 |
| ds2.mjs、dz.mjs、cn.mjs、hd.mjs | 甩尾角、反打、過彎容錯、整體手感 |
| bk.mjs | 煞車距離 |
| nf.mjs | 螺旋坡道的導航 |
| tfc.mjs | 車流互撞 |
| sc.mjs | 甩尾得分 |
| heli.mjs | 直升機物理 |
| zips.mjs | 滑索淨空、滑翔落地、據點平台 |
| lifts.mjs | 每座電梯、頂樓欄杆、爛尾樓樓梯 |
| limit.mjs | 極限測試的判斷：假的顯示卡（升速慢、會發熱） |
| armor.mjs | 守衛護甲：十種身形的網格、權重、有沒有飛走的頂點 |
| fall.mjs | 守衛倒地：貼地、穿地、避牆（十種人物的真實網格） |
| cmpcity.mjs | 兩個版本的街景是否完全相同（舊路徑 新路徑） |
| airgrid.mjs | 全城每 0.8 公尺量空氣牆（比 airwall 準；地下道入口會誤報） |
| airwall.mjs | 量空氣牆：後面加 foot 或 car |

## 瀏覽器測試 `web/`（每個約一分鐘，需要 Playwright 與 Chromium）
```
cd tests/web
ROOT=/路徑/遊戲 node itx.js a        # 基本流程，a、b 兩組
ROOT=/路徑/遊戲 node gpx.js a        # 手把，a、b、c 三組
ROOT=/路徑/遊戲 node mi.js x 1280x720            # 地圖接任務；手機用 x 390x780 touch
ROOT=/路徑/遊戲 node kx.js x 1280x720            # 按鍵、甩尾、煞車
ROOT=/路徑/遊戲 node mt2.js x 1280x720 A         # 當面談，A、B、C 三組
ROOT=/路徑/遊戲 node mt5.js x 1280x720 lu,mai    # 角色平常待的地方
ROOT=/路徑/遊戲 node rf.js x 1280x720            # 站上車頂、路人搭話
ROOT=/路徑/遊戲 node gigs.js 0 5                 # 步行委託，0 5 與 5 9
ROOT=/路徑/遊戲 node shops.js x                  # 走進每一間店、買東西
ROOT=/路徑/遊戲 node heli.js x                   # 直升機；手把與觸控用 helipad.js x 844x390 touch
ROOT=/路徑/遊戲 node lifts.js bar:i '' a         # 搭電梯；b 是廣場與開車進入
ROOT=/路徑/遊戲 node dens.js bar:i '' a          # 滑翔翼與滑索；b 是幫派據點
ROOT=/路徑/遊戲 OUT=前綴 node daylight.js "名:時段:天氣:x,y,z:看向x,y,z,視野"   # 各時段截圖；DET=1 可逐像素比對
ROOT=/路徑/遊戲 node thugs.js bar:i '' x         # 真人守衛
ROOT=/路徑/遊戲 OUT=前綴 node fall.js bar:i '' x   # 倒地：站、蹲、跑、舉槍各截四張圖；CASES=stand,run 只跑幾種
ROOT=/路徑/遊戲 node limit.js bar:i '' x          # 極限測試整個流程（假時鐘）；PART=real 真的算圖，約四分鐘
ROOT=/路徑/遊戲 OUT=前綴 node walkto.js '[["名稱",x,z,面向,仰角,走幾格]]'   # 站到某處往前走並截圖
ROOT=/路徑/遊戲 OUT=前綴 PART=a node street.js   # 街頭打架：a 打路人、b 互打與勸架、g 撿槍、c 截圖（不要加其他參數）
ROOT=/路徑/遊戲 DEV=phone OUT=前綴 node newbie.js   # 新玩家開場：phone 觸控、desk 鍵盤、pad 手把
ROOT=/路徑/遊戲 DEV=phone OUT=前綴 node school.js   # 主線第 1～7 段帶出的玩法：圖層、教學提示、免費改裝、第一個據點
ROOT=/路徑/遊戲 DEV=phone OUT=前綴 node school2.js  # 第 9～16 段帶出的玩法：駭入、高樓、滑索、義體、直升機、每件都能跳過、舊存檔
ROOT=/路徑/遊戲 DEV=desk CM=0 node spillcam.js   # 摔車後站起來，鏡頭接回第一人稱不能閃（CM=1 第一人稱騎車）
ROOT=/路徑/遊戲 node cpu.js drive 0           # 每幀程式時間（drive／foot），不受顯示卡影響；最後的數字是列出幾個最耗時的函式
ROOT=/路徑/遊戲 node gsame.js 輸出檔           # 八個地點的 G-buffer 雜湊；新舊兩版各跑一次再 cmp。車流用 logic/same.mjs 舊 新
MV=20 ROOT=/路徑/遊戲 OUT=前綴 node lowq.js eco 780x360 0.45   # 低畫質行進中截圖；最後是自動降解析度的倍率，要自己看
ROOT=/路徑/遊戲 OUT=前綴 node beats.js jump   # 第 3 段從頭玩到尾；lift＝搭電梯下來，PHONE=1＝手機橫屏。邏輯在 logic/beats.mjs
ROOT=/路徑/遊戲 OUT=前綴 node beats2.js tunnel   # 第 7 段；brake＝中途踩煞車，bait＝第 16 段當誘餌
ROOT=/路徑/遊戲 OUT=前綴 node beats3.js fight   # 第 9 段打三個人；flee＝丟下他們，quiet／loud＝第 12 段沒被發現／被發現。PHONE=1 手機橫屏
ROOT=/路徑/遊戲 OUT=前綴 node beats4.js win   # 第 2 段；miss＝駭入失手兩次
ROOT=/路徑/遊戲 OUT=前綴 node beats5.js look   # 第 4 段照描述找路；lost＝一直找不到
ROOT=/路徑/遊戲 OUT=前綴 node beats6.js repo   # 第 10 段打掉回收車；shake＝不打，homes＝第 13 段，sky＝第 15 段
ROOT=/路徑/遊戲 node starts.js   # 第 5、17 段起點、沒有起點的主線就地開始
ROOT=/路徑/遊戲 LOG=時間軸檔 node play.js 0 20   # 假玩家從頭玩，找過不去、繞路、空等；技術比真人差，不能拿來判斷難度
# logic/nav.mjs 斜街導航、logic/spots.mjs 任務點有沒有落在坡道上、logic/gaps.mjs 段落之間要開多遠
ROOT=/路徑/遊戲 OUT=前綴 node scene.js   # 劇情演出：第 3 段。SKIP=1 測跳過、OFF=1 關掉演出、PHONE=1 手機
ROOT=/路徑/遊戲 OUT=前綴 node police.js   # 通緝、逮捕、爆炸拖吊的原因與過程
ROOT=/路徑/遊戲 OUT=前綴 node ending.js free   # 結局演出：free、back、stay、all；SKIP=1 測跳過
ROOT=/路徑/遊戲 OUT=前綴 HOUR=6 RAIN=0 node cam.js '[[x,y,z,tx,ty,tz,fov]]'   # 找演出的機位
ROOT=/路徑/遊戲 OUT=前綴 node tape.js   # 第 7 段監視器回憶；logic/keep.mjs 試音失敗後接著走
ROOT=/路徑/遊戲 OUT=前綴 node scenes3.js gang   # 演出：gang 第 9 段、keys 第 12 段、holt 第 15 段
ROOT=/路徑/遊戲 node calfps.js   # 手機測速不誤降 30 幀、蹲下提示不重疊
ROOT=/路徑/遊戲 node five.js   # 叫車停點、證人跟車、停車塔出口、電梯口
ROOT=/路徑/遊戲 OUT=前綴 node turf.js      # 占地盤
ROOT=/路徑/遊戲 OUT=前綴 node lk.js walk alley roof  # 手電筒開關對比與檢查
ROOT=/路徑/遊戲 node wall61.js       # 貼牆鏡頭後退、找車帶路、結局文字
ROOT=/路徑/遊戲 node walk56.js       # 走路帶路、守衛不擠電梯口、蹲下提示
ROOT=/路徑/遊戲 node silence.js      # 對話選項的「（沉默）」與不限時
ROOT=/路徑/遊戲 node fixes53.js     # 第二次試玩的修正
（邏輯）node --import ./hook.mjs play.mjs /路徑/遊戲 resume  # 主線每一步都先失敗一次，確認接得回來
（邏輯）node --import ./hook.mjs resume.mjs /路徑/遊戲  # 接著做的細節
（邏輯）node --import ./hook.mjs ending.mjs /路徑/遊戲  # 最後的抉擇只認選好的地方
（邏輯）node --import ./hook.mjs witness.mjs /路徑/遊戲 # 第 16 段：提示、接著做、不罰錢
（邏輯）node --import ./hook.mjs cloud.mjs /路徑/遊戲   # 雲端存檔：兩台裝置、離線、時鐘不準（需要 Node 22 的 node:sqlite）
ROOT=/路徑/遊戲 node upright.js                       # 手機直拿時存檔管理轉直
ROOT=/路徑/遊戲 node title.js                         # 主畫面開設定後回得去、回主畫面按鈕
ROOT=/路徑/遊戲 node cloud.js                         # 雲端存檔畫面
（邏輯）node --import ./hook.mjs sim.mjs /路徑/遊戲     # 擬真操控：加速、煞車、過彎、甩尾、懸吊
（邏輯）node --import ./hook.mjs arcade.mjs /新版 /舊版  # 街機操控和舊版逐步相同
ROOT=/路徑/遊戲 node sim.js                           # 擬真操控的瀏覽器測試
（邏輯）node --import ./hook.mjs cars.mjs /路徑/遊戲    # 擬真模式每款車對照真車數據
ROOT=/路徑/遊戲 node calib.js                         # 開場量顯卡只做一次
ROOT=/路徑/遊戲 OUT=前綴 node subs.js                 # 手機對話字幕、對話速度、紀錄按鈕
ROOT=/路徑/遊戲 node touchplay.js                     # 浮動方向盤、踏板滑動、射擊拖動轉視角
ROOT=/路徑/遊戲 node missile.js                       # 飛彈齊射
ARGS="…" node hdr.js                                  # HDR 設定（參數見檔頭）
ROOT=/路徑/遊戲 node hdrpix.js                          # HDR 輸出像素
ROOT=/路徑/遊戲 node hdrscene.js                        # HDR 著色器：哪些像素超過一般白色
ROOT=/路徑/遊戲 OUT=前綴 node hudlap.js               # 手機對話時介面不互相蓋到
ROOT=/路徑/遊戲 OUT=前綴 node mates.js                # 地圖上看得到連線的朋友
ROOT=/路徑/遊戲 OUT=圖 node wrask.js                 # 沒登入上榜的暱稱卡片
ROOT=/路徑/遊戲 node update.js                       # 手機按更新要真的換到新版
ROOT=/路徑/遊戲 node rampcam.js                      # 匝道上下時追車鏡頭不跳動
ROOT=/路徑/遊戲 OUT=圖 node lboard.js                # 地圖點比賽看排行榜
ROOT=/路徑/遊戲 node lamps.js                        # 大燈左右兩盞（含其他車）
ROOT=/路徑/遊戲 node spray.js                        # 對手與朋友車後的水霧
ROOT=/路徑/遊戲 node multitouch.js                    # 手機第二指點按鈕
ROOT=/路徑/遊戲 OUT=前綴 node btn.js                  # 手機車上／步行有哪些按鈕
ROOT=/路徑/遊戲 node net.js                           # P2P 連線（三個分頁）
（邏輯）node --import ./hook.mjs netsim.mjs /路徑/遊戲  # 連線預測與碰撞
（邏輯）node --import ./hook.mjs ghost.mjs /路徑/遊戲   # 幽靈車與世界紀錄
ROOT=/路徑/遊戲 node ghost.js                         # 幽靈車畫面
（邏輯）node --import ./hook.mjs race.mjs /路徑/遊戲    # 連輸後對手放慢、比賽中不通緝
（邏輯）node --import ./hook.mjs lane.mjs /路徑/遊戲    # 導航線不穿過箭頭牆
（邏輯）node --import ./hook.mjs guard.mjs /路徑/遊戲   # 守衛巡邏不擠電梯口
（邏輯）node --import ./hook.mjs walk.mjs /路徑/遊戲   # 步行帶路、樓梯口、拖吊放車
（邏輯）node --import ./hook.mjs ramp.mjs /路徑/遊戲   # 導航正面開進匝道、不來回跳
（邏輯）node --import ./hook.mjs heat.mjs /路徑/遊戲   # 通緝提示不重複跳
ROOT=/路徑/遊戲 OUT=前綴 node turf4.js      # 占地盤結尾、城市變化、再來一輪
ROOT=/路徑/遊戲 OUT=前綴 node turf3.js corp # 幫主對決；neontown、harbor、lotus、coast、perk 區域好處
ROOT=/路徑/遊戲 OUT=前綴 node turf2.js amb  # 路上被攔；con 車隊、gar 駐守與四五級守衛
ROOT=/路徑/遊戲 OUT=前綴 node fixes47.js   # 路人撞衫、公車與鏡頭、天橋樓梯
ROOT=/路徑/遊戲 OUT=前綴 node small5.js n6   # 第 14 段騎機車；n6car 開車、n9 第 17 段、n10 第 18 段
ROOT=/路徑/遊戲 OUT=前綴 node small4.js s1   # 第 1 段；n2 第 8 段、n4 第 11 段、s9 第 19 段
ROOT=/路徑/遊戲 DEV=desk OUT=前綴 node legs.js d6   # 任務整條路線畫在兩張地圖上（截圖要自己看）
ROOT=/路徑/遊戲 OUT=前綴 node turn.js   # 手機直拿也顯示橫的、觸控方向、按開始就全螢幕（其他測試的網址都加 ?flat，不包外框）
ROOT=/路徑/遊戲 DEV=desk OUT=前綴 node hand.js  # 只拍照：駭入時的手與投影鍵盤（有面板／沒面板），要自己看
ROOT=/路徑/遊戲 PART=a DEV=phone OUT=前綴 node saves.js   # 存檔管理：a 切換與匯入、b 重新開始與兩個分頁；邏輯在 logic/saves.mjs
ROOT=/路徑/遊戲 DEV=desk OUT=前綴 node hackstill.js   # 玩駭入小遊戲時主角站定
ROOT=/路徑/遊戲 OUT=前綴 PART=p node moto.js     # 機車：r 騎士繞車走回去與騎走倒地機車、s 摔車、p 駕駛與鏡頭、t 車流偷車與碰撞、k 倒車與壓低過彎、v 造型截圖
ROOT=/路徑/遊戲 OUT=前綴 node menus.js 866x400,740x360   # 選單每個分頁在各種手機尺寸有沒有重疊或超出
ROOT=/路徑/遊戲 OUT=前綴 PART=a node melee.js bar:i '' x   # 近身：a 雙手與出招截圖，b 命中、格擋、還手；手把用 gpx.js m
ROOT=/路徑/遊戲 OUT=前綴 RIGS=m1,f1 node armor.js bar:i '' x   # 守衛護甲：各身形正面與背面截圖
ROOT=/路徑/遊戲 node ware.js bar:i '' x          # 義體
ROOT=/路徑/遊戲 node crouch.js bar:i '' a        # 蹲下操作；b 掩體與反應時間，c、d 脫身。觸控版面用 crouch-touch.js x 844x390 touch
ROOT=/路徑/遊戲 node den-retreat.js bar:i '' x   # 據點增援跟丟玩家後回去巡邏
ROOT=/路徑/遊戲 node isolate.js bar:i '' x       # 一塊出錯時其他系統照常
ROOT=/路徑/遊戲 node react.js 名稱 1             # 路人反應狀態被清掉時不出錯
ROOT=/路徑/遊戲 node fuzz-city.js bar:i '' x drive   # 自動亂玩找錯：drive、foot、sky；另有 fuzz-traffic.js（tr、car）、fuzz-kill.js（den、gig）
ROOT=/路徑/遊戲 node prepass.js 名稱 1           # 深度先畫，G-buffer 逐值比對
ROOT=/路徑/遊戲 node overdraw.js 名稱 1          # 每像素重複上色幾次
ROOT=/路徑/遊戲 node framecpu.js 名稱 1          # 每幀的處理器時間；載入用 loadprof.js
API='Direct3D 11' ROOT=/路徑/遊戲 node bench.js 名稱 1   # 遊戲內的效能檢測
ROOT=/路徑/遊戲 node load.js 名稱 1 par        # 載入：重複編譯、多重輸出的大著色器
ROOT=/路徑/遊戲 node map.js x                    # 地圖圖示、打烊與休息
ROOT=/路徑/遊戲 node hours/pop.js                # 各時段的人車數量
ROOT=/路徑/遊戲 node storywalk.js                # 主線的步行段落
```
每行開頭 `OK`／`FAIL`。沒有顯示卡時用軟體算圖，很慢，一次跑兩三個就好（`fuzz-*` 很吃記憶體，一次一個）；載入逾時不算通過，要重跑。第三個參數 `par` 是模擬「支援平行編譯」，會讓路人載不進來，要測路人就不要加。測試開頭通常會關掉劇情來電與碰面，和這兩者有關的錯誤要另外測。`gpx.js b` 的「準星設導航」偶爾會剛好停在任務圖示上而失敗，重跑即可。

其餘 `*.js` 與 `run.ps1` 是在 Windows 電腦的真顯示卡上測效能與畫面用的：`run.ps1 腳本 參數…`。

## 著色器編譯時間
改動 `src/shaders/` 之後，用 `fxc/` 量 Windows 要編多久，做法見 `fxc/README.md`。

## 真顯示卡的效能測試 `perf/`
```
cd tests/perf
npm i playwright --no-save            # 只要做一次；用電腦上的 Chrome，不必下載瀏覽器
node perf.cjs /路徑/遊戲               # 載入、極限測試、效能檢測，約十分鐘
node perf.cjs /路徑/遊戲 load          # 只量載入；也可以 limit、bench，用逗號隔開
```
會開一個真的 Chrome 視窗，測試中不要切換視窗。結果存成 `perf-版本.md`。偵測到內建顯示會直接停止。第一次載入用全新的瀏覽器資料，等於著色器全部重編；第 2、3 次才是平常的速度。要比較兩個版本，用 `git worktree add ../舊版 <提交>` 拿出舊版，輪流各跑兩次。
腳本在雲端只用軟體算圖檢查過載入與效能檢測能跑完；極限測試那段還沒有跑過。

`logic/roofs.mjs`：斜著蓋的樓不能只剩屋頂飄在天上（`node --import ./hook.mjs roofs.mjs 遊戲路徑`）。

## 真手機測試 `phone/`
`serve.sh` 用 Android 內建的 `toybox nc` 在手機上開一個只有本機連得到的網站，不用安裝東西；網址和正式版不同，存檔、雲端、排行榜都不受影響。`qa.js` 會執行放在 `cmd.js` 的測試（`suite.js` 是整套，約六分鐘）並把結果寫進 `log.txt`。用 adb 的 shell：
```
mkdir -p /data/local/tmp/nh-qa/www; cd /data/local/tmp/nh-qa
curl -sfO <這個資料夾的 raw 網址>/serve.sh; curl -sf -o www/qa.js <raw 網址>/qa.js
nohup toybox nc -s 127.0.0.1 -p 8099 -L sh /data/local/tmp/nh-qa/serve.sh >/dev/null 2>&1 &
```
手機瀏覽器開 http://127.0.0.1:8099/ 。測完刪掉 `/data/local/tmp/nh-qa` 並關掉 nc。
