# 手機測試用的小網站（Android 內建的 sh 就能跑，不用安裝）。每個連線執行一次：讀請求、回檔案。
# 遊戲檔案沒有就從正式網址抓來放著；網址不同，所以存檔和正式版分開，也不會連到雲端存檔與排行榜。
D=${QA_DIR:-/data/local/tmp/nh-qa}; O=${QA_ORIGIN:-https://ethan71950701.github.io/3Dtest}
read -r M U V; U=${U%%\?*}; L=0
while read -r H; do H=${H%?}; [ -z "$H" ] && break; case "$H" in [Cc]ontent-[Ll]ength:*) L=${H#*: };; esac; done
say() { printf 'HTTP/1.1 %s\r\nContent-Type: %s\r\nContent-Length: %s\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n' "$1" "$2" "$3"; }
case "$U" in *..*|*[!A-Za-z0-9._/-]*) say '403 No' text/plain 0; exit;; /) U=/index.html;; esac
case "$U" in
  /qa/log) head -c "$L" >> "$D/log.txt"; echo >> "$D/log.txt"; say '200 OK' text/plain 0; exit;;
  /qa/cmd) if [ -f "$D/cmd.js" ]; then mv "$D/cmd.js" "$D/cmd.run"; say '200 OK' text/plain "$(wc -c < "$D/cmd.run")"; cat "$D/cmd.run"; else say '200 OK' text/plain 0; fi; exit;;
esac
F="$D/www$U"
if [ ! -f "$F" ]; then
  mkdir -p "${F%/*}"; T="$F.$$"
  if curl -sf -m 60 -o "$T" "$O$U"; then [ "$U" = /index.html ] && { sed 's#</head>#<script src="qa.js"></script></head>#' "$T" > "$T.2"; mv "$T.2" "$T"; }; mv "$T" "$F"; else rm -f "$T"; say '404 No' text/plain 0; exit; fi
fi
case "$U" in *.html) C=text/html;; *.js|*.mjs) C=text/javascript;; *.css) C=text/css;; *.json) C=application/json;; *.webp) C=image/webp;; *.jpg) C=image/jpeg;; *.png) C=image/png;; *.mp4) C=video/mp4;; *.mp3) C=audio/mpeg;; *.ogg) C=audio/ogg;; *) C=application/octet-stream;; esac
say '200 OK' "$C" "$(wc -c < "$F")"; cat "$F"
