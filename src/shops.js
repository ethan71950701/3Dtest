// 店內場景：八種店各有五個面與一層前景（離線用路徑追蹤算好，見 tools/shops），合成一個貼圖陣列
import * as THREE from 'three';
import { VERSION } from './version.js';
export const SHOPS = ['ramen', 'konbini', 'bar', 'arcade', 'boutique', 'tech', 'clinic', 'laundry'];
const tex = (d, s) => { const t = new THREE.DataArrayTexture(d, s, s, SHOPS.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.magFilter = THREE.LinearFilter; t.minFilter = s > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = s > 1; t.needsUpdate = true; return t; };
export const shopBlank = () => tex(new Uint8Array(4 * SHOPS.length), 1);
/** 下載並組好；任何一張失敗就整組放棄，畫面會退回單色的店內 */
export async function loadShops(size) {
  const all = new Uint8Array(size * size * 4 * SHOPS.length), c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true });
  const im = await Promise.all(SHOPS.map(async (n) => { const i = new Image(); i.src = `assets/shops/${n}.webp?v=${VERSION}`; await i.decode(); return i; }));
  for (let k = 0; k < im.length; k++) { g.drawImage(im[k], 0, 0, size, size); all.set(g.getImageData(0, 0, size, size).data, k * size * size * 4); await new Promise((r) => setTimeout(r)); }
  c.width = c.height = 1; return tex(all, size);
}
