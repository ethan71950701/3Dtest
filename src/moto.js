// 機車與騎士：原創造型的低趴跑車，比例參考一般公升級仿賽（軸距 1.45 公尺、座高 0.83、前胎 120／後胎 190）。機車只有兩輪、車身窄，過彎時整台往內壓；騎士是另一個實例，車內視角時藏起頭與上身。
// 座標沿用車身：+x 左、+y 上、+z 前，原點在兩輪中間的地面。
import { tools, seq, mix } from './shell.js';
export { MOTO, STAND, FELL, lean } from './vehicles.js';
export { RIDER, FORK, SCREEN, TOP, DOWN, UP, DUMMY, DOLL, HEAD, MOTO_TYPE, motoBuilders } from './craft.js'; // 造型在 craft.js
import { MOTO_TYPE, HEAD, DOLL } from './craft.js';
/** 翹孤輪時以後輪為支點，車身要抬高多少 */
export const lift = (w) => -MOTO_TYPE.wr * Math.sin(w || 0);
