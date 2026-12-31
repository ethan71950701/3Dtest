// 未來感車款之一（原創造型）：折面電動皮卡、裝甲風廂型車。介面同 newcars.js
import { makeShell, kit, mix, sm, seq, bell } from './shell.js';

export const TYPES1 = [
  { name: 'fold', rim: 'aero', dish: 0.02, wf: 1.75, wr: -1.75, tx: 0.88, r: 0.43, tw: 0.15, hs: [1.02, 2.8], half: 2.85, dent: true, jet: [0.6, 0.45, -2.85], eye: [1.5, 0.8], hl: 2.8 },
  { name: 'pod', rim: 'aero', dish: 0.02, wf: 1.75, wr: -1.75, tx: 0.88, r: 0.38, tw: 0.14, hs: [1.02, 2.6], half: 2.65, dent: true, jet: [0.6, 0.35, -2.65], eye: [1.6, 1.2], hl: 2.6 },
];
export const builders1 = ({ key, inner, M }) => ({
  fold(S, hi) { S.box(0, 0.9, 0, 1, 0.5, 2.7, M.PAINT); },
  pod(S, hi) { S.box(0, 1.2, 0, 1, 0.9, 2.5, M.PAINT); },
});
