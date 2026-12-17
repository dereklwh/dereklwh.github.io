import { BufferAttribute, BufferGeometry } from 'three';

// Distance helpers: negative inside, positive outside
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export const ellipsoid = (x, y, z, a, b, c) => {
  const k0 = Math.hypot(x / a, y / b, z / c);
  const k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c));
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, b, c);
};
export const capsule = (x, y, z, [ax, ay, az], [bx, by, bz], ra, rb) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(x - ax - dx * k, y - ay - dy * k, z - az - dz * k) - ra - (rb - ra) * k;
};

// Surface nets: one vertex per cell the surface crosses, one quad per crossed grid edge
export function sculpt(f, lo, hi, cell) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1);
  const at = (i, j, k) => i + n[0] * (j + n[1] * k);
  const d = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) {
    d[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  const ids = new Int32Array(d.length).fill(-1);
  const pos = [];
  const nor = [];
  const h = cell * 0.2;
  const grad = (x, y, z) => {
    const g = [f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)];
    const l = Math.hypot(...g) || 1;
    return [g.map((v) => v / l), l / (2 * h)];
  };
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const sum = [0, 0, 0];
    let hits = 0;
    for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) {
      if (a & bit) continue;
      const b = a | bit;
      const da = d[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))];
      const db = d[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
      if (da < 0 === db < 0) continue;
      const m = da / (da - db);
      sum[0] += (a & 1) + (bit === 1 ? m : 0);
      sum[1] += ((a >> 1) & 1) + (bit === 2 ? m : 0);
      sum[2] += (a >> 2) + (bit === 4 ? m : 0);
      hits++;
    }
    if (!hits) continue;
    let p = [i, j, k].map((v, e) => lo[e] + (v + sum[e] / hits) * cell);
    // Pull the averaged point back onto the true surface
    const [g0, l0] = grad(...p);
    const off = Math.max(-cell / 2, Math.min(cell / 2, f(...p) / l0));
    p = p.map((v, e) => v - g0[e] * off);
    ids[at(i, j, k)] = pos.length / 3;
    pos.push(...p);
    nor.push(...grad(...p)[0]);
  }
  const idx = [];
  const step = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = at(i, j, k);
    for (let e = 0; e < 3; e++) {
      const inside = d[o] < 0;
      if (inside === d[o + step[e]] < 0) continue;
      const u = step[(e + 1) % 3];
      const w = step[(e + 2) % 3];
      const q = [ids[o - u - w], ids[o - w], ids[o], ids[o - u]];
      if (!inside) q.reverse();
      idx.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geo.setIndex(idx);
  return geo;
}
