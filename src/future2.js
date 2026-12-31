// 未來感車款之二（原創造型）：無縫流線電動轎跑、雙座無人計程車。介面同 newcars.js
import { makeShell, kit, mix, sm, seq, bell } from './shell.js';

export const TYPES2 = [
  { name: 'aura', rim: 'aero', dish: 0.02, wf: 1.5, wr: -1.45, tx: 0.84, r: 0.38, tw: 0.14, hs: [0.97, 2.4], half: 2.45, dent: true, jet: [0.4, 0.35, -2.45], eye: [1.12, 0.7], hl: 2.45 },
  { name: 'duo', rim: 'aero', dish: 0.02, wf: 1.3, wr: -1.3, tx: 0.79, r: 0.36, tw: 0.12, hs: [0.92, 2.05], half: 2.1, dent: true, jet: [0.4, 0.35, -2.1], eye: [1.2, 0.6], hl: 2.1 },
];
export const builders2 = ({ key, inner, M }) => ({
  aura(S, hi) { S.box(0, 0.7, 0, 0.95, 0.4, 2.35, M.PAINT); },
  duo(S, hi) { S.box(0, 0.7, 0, 0.9, 0.4, 2, M.PAINT); },
});
