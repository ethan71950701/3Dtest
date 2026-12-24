// 加速結構：無堆疊（threaded）BVH。
// 每個節點 2 個 texel：[min.xyz, 失敗跳轉] [max.xyz, 圖元編號或 -1]
// 依光線方向的 8 個卦限各存一份走訪順序，著色器不需要堆疊就能近似由近到遠走訪。

const BINS = 12;

function buildTree(bounds, count, leafSize) {
  const idx = new Uint32Array(count);
  const cen = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    idx[i] = i;
    for (let a = 0; a < 3; a++) cen[i * 3 + a] = (bounds[i * 6 + a] + bounds[i * 6 + 3 + a]) * 0.5;
  }
  const area = (b) => {
    const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2];
    return x < 0 ? 0 : x * y + y * z + z * x;
  };
  const empty = () => [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
  const grow = (b, i) => {
    const o = i * 6;
    for (let a = 0; a < 3; a++) {
      if (bounds[o + a] < b[a]) b[a] = bounds[o + a];
      if (bounds[o + 3 + a] > b[3 + a]) b[3 + a] = bounds[o + 3 + a];
    }
  };
  const merge = (b, c) => {
    for (let a = 0; a < 3; a++) {
      b[a] = Math.min(b[a], c[a]);
      b[3 + a] = Math.max(b[3 + a], c[3 + a]);
    }
  };

  function rec(s, e) {
    const b = empty();
    for (let i = s; i < e; i++) grow(b, idx[i]);
    const n = e - s;
    if (n <= leafSize) return { b, s, n, size: 1 };
    const cmin = [1e30, 1e30, 1e30], cmax = [-1e30, -1e30, -1e30];
    for (let i = s; i < e; i++) for (let a = 0; a < 3; a++) {
      const c = cen[idx[i] * 3 + a];
      if (c < cmin[a]) cmin[a] = c;
      if (c > cmax[a]) cmax[a] = c;
    }
    let best = Infinity, bestAxis = -1, bestBin = 0;
    for (let a = 0; a < 3; a++) {
      const ext = cmax[a] - cmin[a];
      if (ext < 1e-5) continue;
      const bb = [], bc = new Array(BINS).fill(0);
      for (let k = 0; k < BINS; k++) bb.push(empty());
      for (let i = s; i < e; i++) {
        const k = Math.min(BINS - 1, Math.floor(((cen[idx[i] * 3 + a] - cmin[a]) / ext) * BINS));
        bc[k]++;
        grow(bb[k], idx[i]);
      }
      const ra = new Array(BINS), rc = new Array(BINS);
      let acc = empty(), c = 0;
      for (let k = BINS - 1; k > 0; k--) { merge(acc, bb[k]); c += bc[k]; ra[k] = area(acc); rc[k] = c; }
      acc = empty(); c = 0;
      for (let k = 0; k < BINS - 1; k++) {
        merge(acc, bb[k]); c += bc[k];
        if (!c || !rc[k + 1]) continue;
        const cost = area(acc) * c + ra[k + 1] * rc[k + 1];
        if (cost < best) { best = cost; bestAxis = a; bestBin = k; }
      }
    }
    let m;
    if (bestAxis < 0) { m = (s + e) >> 1; bestAxis = 0; }
    else {
      const ext = cmax[bestAxis] - cmin[bestAxis];
      let i = s, j = e - 1;
      while (i <= j) {
        const k = Math.min(BINS - 1, Math.floor(((cen[idx[i] * 3 + bestAxis] - cmin[bestAxis]) / ext) * BINS));
        if (k <= bestBin) i++;
        else { const t = idx[i]; idx[i] = idx[j]; idx[j] = t; j--; }
      }
      m = i;
      if (m === s || m === e) m = (s + e) >> 1;
    }
    const l = rec(s, m), r = rec(m, e);
    return { b, l, r, axis: bestAxis, size: 1 + l.size + r.size };
  }
  return { root: rec(0, count), idx };
}

/** bounds: Float32Array(count*6)。leafSize 固定為 1，圖元編號直接寫在節點裡。 */
export function buildBVH(bounds, count, orders = 8) {
  const { root, idx } = buildTree(bounds, count, 1);
  const N = root.size;
  const data = new Float32Array(N * orders * 8);
  for (let o = 0; o < orders; o++) {
    let cur = 0;
    const base = o * N;
    const emit = (node) => {
      const at = (base + cur) * 8;
      cur++;
      data.set([node.b[0], node.b[1], node.b[2], 0, node.b[3], node.b[4], node.b[5], node.l ? -1 : idx[node.s]], at);
      if (node.l) {
        const flip = (o >> node.axis) & 1;
        emit(flip ? node.r : node.l);
        emit(flip ? node.l : node.r);
      }
      data[at + 3] = cur; // 跳過整棵子樹後的下一個節點
    };
    emit(root);
  }
  return { data, nodeCount: N };
}
