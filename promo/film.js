// 時間軸：把每一幕接起來。window.frame(秒) 畫出那一秒，影片就是逐格呼叫它錄下來的。
import * as K from './core.js';
const Q = new URLSearchParams(location.search), base = Q.get('fonts') || '/fonts/';
K.initGL(document.getElementById('c'), +(Q.get('s') || 1)); await K.loadFonts(base); K.setInfo(await (await fetch('/clips/info.json')).json()); K.Clip.base = '/clips/';
const mod = Q.get('mod') || './timeline.js', T = await import(mod);
window.frame = async (t) => { const f = await T.frame(t); await K.settle(); f(); return 1; };
window.K = K; window.T = T; window.ready = 1;
