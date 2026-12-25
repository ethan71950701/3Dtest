// 讓 node 找得到遊戲自帶的 three：ROOT=<遊戲資料夾> node --import ./hook.mjs xxx.mjs <遊戲資料夾>
import { register } from 'node:module'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const T = pathToFileURL(resolve(process.env.ROOT || process.argv[2] || '.', 'vendor/three.module.min.js')).href;
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s,c,n){return s==='three'?{url:'${T}',shortCircuit:true}:n(s,c)}`));
