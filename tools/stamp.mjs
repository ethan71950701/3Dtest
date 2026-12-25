// 上線前執行：node tools/stamp.mjs。把版本號加到 index.html 裡每個檔案的網址，手機才不會把新舊檔案混著用
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const v = /VERSION = '([^']+)'/.exec(readFileSync('src/version.js', 'utf8'))[1], list = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`./${d}/${e.name}`] : [])).sort();
const imports = { three: './vendor/three.module.min.js' }; for (const f of list('src')) imports[f] = `${f}?v=${v}`;
let s = readFileSync('index.html', 'utf8'); const put = (re, t) => { if (!re.test(s)) throw new Error('找不到 ' + re); s = s.replace(re, t); };
put(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports })}</script>`); put(/href="style\.css[^"]*"/, `href="style.css?v=${v}"`); put(/src="src\/main\.js[^"]*"/, `src="src/main.js?v=${v}"`);
put(/var NHV = '[^']*'/, `var NHV = '${v}'`);
writeFileSync('index.html', s); console.log(v, Object.keys(imports).length - 1, '個檔案');
