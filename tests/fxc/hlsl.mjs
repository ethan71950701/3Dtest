// node --import ../logic/hook.mjs hlsl.mjs <遊戲資料夾> <輸出資料夾> [名稱,名稱]：把片段著色器轉成 HLSL，給 fx.exe 計時
import fs from 'fs';
import { execFileSync as X } from 'child_process';
const [, , root, out, names] = process.argv, S = await import(root + '/src/shaders/passes.js'); fs.mkdirSync(out, { recursive: true });
for (const k of names ? names.split(',') : Object.keys(S).filter((n) => /_FRAG$/.test(n))) {
  const f = `${out}/${k}`; fs.writeFileSync(f + '.frag', '#version 320 es\n' + (S.slim ? S.slim(S[k]) : S[k]));
  try { X('glslangValidator', ['-G', '--aml', '--amb', '-S', 'frag', '-o', f + '.spv', f + '.frag'], { stdio: 'pipe' }); X('spirv-cross', [f + '.spv', '--hlsl', '--shader-model', '50', '--output', f + '.hlsl'], { stdio: 'pipe' }); fs.writeFileSync(f + '.hlsl', fs.readFileSync(f + '.hlsl', 'utf8').replace(/ : register\([ts]\d+\)/g, '')); } catch (e) { console.log(k, '轉換失敗', String(e.stdout || e).slice(0, 400)); }
}
