// 加速結構：無堆疊（threaded）BVH。
// 每個節點 1 個 RGBA32UI texel：xyz = 16 位元量化的 min | max<<16（向外取整，保守），
// w = 內部節點的「失敗跳轉」，或葉節點的 0x80000000 | 圖元編號（葉節點失敗時就是下一個）。
// 建好後再以 SAH 期望成本移除「測了不划算」的內部節點：走訪步數更少，命中結果完全相同。
// 依光線方向的 8 個卦限各存一份走訪順序，著色器不需要堆疊就能近似由近到遠走訪。

const BINS = 32;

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

  const BB = new Float64Array(BINS * 6), BC = new Int32Array(BINS), RA = new Float64Array(BINS), RC = new Int32Array(BINS);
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
    const nb = n <= 6 ? 8 : n <= 24 ? 16 : BINS; let best = Infinity, bestAxis = -1, bestBin = 0;
    for (let a = 0; a < 3; a++) {
      const ext = cmax[a] - cmin[a];
      if (ext < 1e-5) continue;
      BC.fill(0); for (let k = 0; k < nb; k++) for (let q = 0; q < 3; q++) { BB[k * 6 + q] = 1e30; BB[k * 6 + 3 + q] = -1e30; } // 預先配置的分箱，啟動時少很多垃圾回收
      for (let i = s; i < e; i++) {
        const id = idx[i], k = Math.min(nb - 1, Math.floor(((cen[id * 3 + a] - cmin[a]) / ext) * nb)), o = k * 6, w = id * 6;
        BC[k]++;
        for (let q = 0; q < 3; q++) { if (bounds[w + q] < BB[o + q]) BB[o + q] = bounds[w + q]; if (bounds[w + 3 + q] > BB[o + 3 + q]) BB[o + 3 + q] = bounds[w + 3 + q]; }
      }
      let x0 = 1e30, y0 = 1e30, z0 = 1e30, x1 = -1e30, y1 = -1e30, z1 = -1e30, c = 0;
      const mg = (k) => { const o = k * 6; if (BB[o] < x0) x0 = BB[o]; if (BB[o + 1] < y0) y0 = BB[o + 1]; if (BB[o + 2] < z0) z0 = BB[o + 2]; if (BB[o + 3] > x1) x1 = BB[o + 3]; if (BB[o + 4] > y1) y1 = BB[o + 4]; if (BB[o + 5] > z1) z1 = BB[o + 5]; c += BC[k]; const X = x1 - x0, Y = y1 - y0, Z = z1 - z0; return X < 0 ? 0 : X * Y + Y * Z + Z * X; };
      for (let k = nb - 1; k > 0; k--) { RA[k] = mg(k); RC[k] = c; }
      x0 = y0 = z0 = 1e30; x1 = y1 = z1 = -1e30; c = 0;
      for (let k = 0; k < nb - 1; k++) {
        const A = mg(k);
        if (!c || !RC[k + 1]) continue;
        const cost = A * c + RA[k + 1] * RC[k + 1];
        if (cost < best) { best = cost; bestAxis = a; bestBin = k; }
      }
    }
    let m;
    if (bestAxis < 0) { m = (s + e) >> 1; bestAxis = 0; }
    else {
      const ext = cmax[bestAxis] - cmin[bestAxis];
      let i = s, j = e - 1;
      while (i <= j) {
        const k = Math.min(nb - 1, Math.floor(((cen[idx[i] * 3 + bestAxis] - cmin[bestAxis]) / ext) * nb));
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

/** 把又長又大的軸對齊盒拆成數段參考（同一個圖元編號），讓樹更緊密。不含表面的內部塊可略過。 */
export function splitRefs(bounds, count, aligned, S = 40) {
  const out = [], ids = [];
  for (let i = 0; i < count; i++) {
    const b = bounds.subarray(i * 6, i * 6 + 6), c = [0, 1, 2].map((a) => (aligned[i] ? Math.max(1, Math.ceil((b[3 + a] - b[a]) / (a === 1 ? S * 1.5 : S))) : 1)), at = (a, k) => b[a] + (b[3 + a] - b[a]) * k / c[a];
    for (let x = 0; x < c[0]; x++) for (let y = 0; y < c[1]; y++) for (let z = 0; z < c[2]; z++) {
      if (x > 0 && x < c[0] - 1 && y > 0 && y < c[1] - 1 && z > 0 && z < c[2] - 1) continue;
      out.push(at(0, x), at(1, y), at(2, z), at(0, x + 1), at(1, y + 1), at(2, z + 1)); ids.push(i);
    }
  }
  return { bounds: new Float32Array(out), ids };
}

/** bounds: Float32Array(count*6)。回傳 data、nodeCount 與量化用的 org / inv（世界座標 → 16 位元格）。 */
export function buildBVH(bounds, count, orders = 8, ids = null, idBase = 0, quant = null, skipBase = 0) {
  const { root, idx } = buildTree(bounds, count, 1), org = quant ? quant.org : [0, 1, 2].map((a) => root.b[a]), inv = quant ? quant.inv : [0, 1, 2].map((a) => 65535 / Math.max(root.b[3 + a] - root.b[a], 1e-6));
  const area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x * y + y * z + z * x + 1e-9; };
  const flat = (n, up, depth) => { // 自上而下決定；命中機率 = 相對於最近保留祖先的表面積比，往下看幾層估計成本
    if (!n.l) return;
    const A = area(n.b), k = (m, u, d) => { if (!m.l || d === 0) return m.l ? 1 + Math.min(1, area(m.b) / u) * 2 : 1; const a = area(m.b); return Math.min(1 + Math.min(1, a / u) * (k(m.l, a, d - 1) + k(m.r, a, d - 1)), k(m.l, u, d - 1) + k(m.r, u, d - 1)); };
    const keep = 1 + Math.min(1, A / up) * (k(n.l, A, 3) + k(n.r, A, 3)), drop = k(n.l, up, 3) + k(n.r, up, 3);
    n.drop = depth === 0 || drop <= keep; const u = n.drop ? up : A; flat(n.l, u, depth + 1); flat(n.r, u, depth + 1);
  };
  flat(root, area(root.b), 0);
  let N = 0; const cnt = (n) => { if (n.l) { cnt(n.l); cnt(n.r); if (!n.drop) N++; } else N++; }; cnt(root);
  const data = new Uint32Array(N * orders * 4), lo = (v, a) => Math.max(0, Math.min(65535, Math.floor((v - org[a]) * inv[a] - 0.01))), hi = (v, a) => Math.max(0, Math.min(65535, Math.ceil((v - org[a]) * inv[a] + 0.01)));
  for (let o = 0; o < orders; o++) {
    let cur = 0;
    const base = o * N;
    const emit = (node) => {
      const at = (base + cur) * 4;
      if (!node.drop) { cur++; for (let a = 0; a < 3; a++) data[at + a] = (lo(node.b[a], a) | (hi(node.b[3 + a], a) << 16)) >>> 0; }
      if (node.l) {
        const flip = (o >> node.axis) & 1;
        emit(flip ? node.r : node.l);
        emit(flip ? node.l : node.r);
        if (!node.drop) data[at + 3] = cur + skipBase; // 跳過整棵子樹後的下一個節點
      } else data[at + 3] = (0x80000000 | ((ids ? ids[idx[node.s]] : idx[node.s]) + idBase)) >>> 0;
    };
    emit(root);
  }
  return { data, nodeCount: N, org, inv };
}

/**
 * 兩層結構：xz 平面切成 cell 公尺的格子，每格一棵獨立的 threaded BVH。
 * 光線以 2D DDA 逐格前進，省掉單一大樹頂層（約佔一半步數）的測試。跨格的圖元在各格各有一份裁切後的參考。
 * data：所有格子的節點（8 個方向各一份，佈局相同）；cells：每格 [起點, 終點, 最高點(float), 0]
 */
export function buildGrid(bounds, count, aligned, cell = 60, cover = [-661, -661, 661, 661]) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < count; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], bounds[i * 6 + a]); hi[a] = Math.max(hi[a], bounds[i * 6 + 3 + a]); }
  for (const a of [0, 2]) { lo[a] = Math.min(lo[a], cover[a >> 1]); hi[a] = Math.max(hi[a], cover[2 + (a >> 1)]); } // 至少蓋住整片地面，光線起點一定在格子內
  const x0 = Math.floor(lo[0] / cell), z0 = Math.floor(lo[2] / cell), nx = Math.ceil(hi[0] / cell) - x0, nz = Math.ceil(hi[2] / cell) - z0, list = Array.from({ length: nx * nz }, () => []);
  for (let i = 0; i < count; i++) {
    const b = bounds.subarray(i * 6, i * 6 + 6), i0 = Math.max(0, Math.floor(b[0] / cell) - x0), i1 = Math.min(nx - 1, Math.floor(b[3] / cell) - x0), j0 = Math.max(0, Math.floor(b[2] / cell) - z0), j1 = Math.min(nz - 1, Math.floor(b[5] / cell) - z0);
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) {
      const X = (x0 + k) * cell, Z = (z0 + j) * cell;
      list[j * nx + k].push(i, Math.max(b[0], X), b[1], Math.max(b[2], Z), Math.min(b[3], X + cell), b[4], Math.min(b[5], Z + cell));
    }
  }
  const org = [x0 * cell, lo[1], z0 * cell], ext = [nx * cell, hi[1] - lo[1], nz * cell], q = { org, inv: ext.map((e) => 65535 / e) }, parts = [], cells = new Uint32Array(nx * nz * 4), f = new Float32Array(cells.buffer); let N = 0;
  list.forEach((l, c) => {
    const n = l.length / 7; cells[c * 4] = N; cells[c * 4 + 1] = N; f[c * 4 + 2] = -1e9; if (!n) return;
    const b = new Float32Array(n * 6), al = [], id = []; let top = -1e9; for (let i = 0; i < n; i++) { id.push(l[i * 7]); al.push(aligned[l[i * 7]]); for (let a = 0; a < 6; a++) b[i * 6 + a] = l[i * 7 + 1 + a]; top = Math.max(top, b[i * 6 + 4]); }
    const s = splitRefs(b, n, al), t = buildBVH(s.bounds, s.ids.length, 8, s.ids.map((k) => id[k]), 0, q, N); parts.push([N, t]); N += t.nodeCount; cells[c * 4 + 1] = N; f[c * 4 + 2] = top + 0.01;
  });
  const data = new Uint32Array(N * 8 * 4); for (const [at, t] of parts) for (let o = 0; o < 8; o++) data.set(t.data.subarray(o * t.nodeCount * 4, (o + 1) * t.nodeCount * 4), (o * N + at) * 4);
  return { data, cells, nodeCount: N, nx, nz, cell, ...q };
}

/** 在另一個執行緒建，主執行緒同時做別的。這個檔案本身就是工作者的程式；開不了工作者（或太久沒回應）就在原地算 */
export function buildGridAsync(...a) {
  return new Promise((ok) => {
    let w, t, done = 0; const end = (r) => { if (done) return; done = 1; clearTimeout(t); w?.terminate(); ok(r || buildGrid(...a)); };
    try { w = new Worker(import.meta.url, { type: 'module' }); w.onmessage = (e) => end(e.data); w.onerror = (e) => { e.preventDefault?.(); end(); }; w.postMessage({ grid: a }); t = setTimeout(end, 60000); } catch { end(); }
  });
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage && typeof WorkerGlobalScope !== 'undefined') self.onmessage = (e) => { if (e.data?.grid) { const r = buildGrid(...e.data.grid); self.postMessage(r, [r.data.buffer, r.cells.buffer]); } };
