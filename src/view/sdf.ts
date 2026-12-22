import * as THREE from 'three';
/** Tiny SDF modeller: blobs of round cones/ellipsoids, polygonised with naive surface nets. All character meshes are generated here, no imported models. */
export type V3 = [number, number, number];
export type Prim = { k: 'cap'; a: V3; b: V3; ra: number; rb: number } | { k: 'ell'; c: V3; r: V3 };
export const cap = (a: V3, b: V3, ra: number, rb = ra): Prim => ({ k: 'cap', a, b, ra, rb });
export const ell = (c: V3, r: V3): Prim => ({ k: 'ell', c, r });
export interface Cut { n: V3; d: number } // keep dot(n,p) < d
export interface Part { prims: Prim[]; blend: number; cell: number; color: string; /** jarak bertanda: negatif = warna kedua, dievaluasi tajam per piksel */ trim?: { color: string; d: (x: number, y: number, z: number) => number }; mat: 0 | 1 | 2 | 3; bones: number[]; cuts?: Cut[]; sharp?: number }

export function field(part: Part) {
  const k = part.blend;
  return (x: number, y: number, z: number) => {
    let d = 9;
    for (const p of part.prims) {
      let e: number;
      if (p.k === 'cap') {
        const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2], ax = x - p.a[0], ay = y - p.a[1], az = z - p.a[2];
        let t = (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax - bx * t, qy = ay - by * t, qz = az - bz * t; e = Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.ra + (p.rb - p.ra) * t);
      } else {
        const qx = (x - p.c[0]) / p.r[0], qy = (y - p.c[1]) / p.r[1], qz = (z - p.c[2]) / p.r[2], k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
        const gx = qx / p.r[0], gy = qy / p.r[1], gz = qz / p.r[2], k1 = Math.sqrt(gx * gx + gy * gy + gz * gz); e = k1 < 1e-6 ? -Math.min(...p.r) : k0 * (k0 - 1) / k1;
      }
      const h = k - Math.abs(d - e); d = Math.min(d, e) - (h > 0 ? h * h / (4 * k) : 0);
    }
    if (part.cuts) for (const c of part.cuts) d = Math.max(d, c.n[0] * x + c.n[1] * y + c.n[2] * z - c.d);
    return d;
  };
}
export interface Raw { pos: number[]; nor: number[]; idx: number[] }
export function polygonise(part: Part): Raw {
  const f = field(part), c = part.cell; const lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const p of part.prims) for (let i = 0; i < 3; i++) {
    if (p.k === 'cap') { lo[i] = Math.min(lo[i], p.a[i] - p.ra, p.b[i] - p.rb); hi[i] = Math.max(hi[i], p.a[i] + p.ra, p.b[i] + p.rb); } else { lo[i] = Math.min(lo[i], p.c[i] - p.r[i]); hi[i] = Math.max(hi[i], p.c[i] + p.r[i]); }
  }
  for (let i = 0; i < 3; i++) { lo[i] -= c * 2 + part.blend * .3; hi[i] += c * 2 + part.blend * .3; }
  const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1, nz = Math.ceil((hi[2] - lo[2]) / c) + 1;
  const g = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // coarse skip: distance field lets us fill far cells cheaply along x
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const y = lo[1] + j * c, z = lo[2] + k * c; for (let i = 0; i < nx; i++) { const d = f(lo[0] + i * c, y, z); g[id(i, j, k)] = d; const skip = Math.floor(Math.abs(d) * .6 / c) - 2; for (let q = 0; q < skip && i + 1 < nx; q++) { i++; g[id(i, j, k)] = d; } } }
  const pos: number[] = [], nor: number[] = [], idx: number[] = [], vi = new Int32Array(nx * ny * nz).fill(-1);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const co = [0, 1, 2, 3, 4, 5, 6, 7].map(q => [q & 1, q >> 1 & 1, q >> 2 & 1]); const e = c * .35;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = co.map(o => g[id(i + o[0], j + o[1], k + o[2])]); let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += co[a][0] + (co[b][0] - co[a][0]) * t; sy += co[a][1] + (co[b][1] - co[a][1]) * t; sz += co[a][2] + (co[b][2] - co[a][2]) * t; n++; }
    let x = lo[0] + (i + sx / n) * c, y = lo[1] + (j + sy / n) * c, z = lo[2] + (k + sz / n) * c;
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); let l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    const d = f(x, y, z); if (Math.abs(d) < c) { x -= gx * d; y -= gy * d; z -= gz * d; }
    vi[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz);
  }
  const quad = (a: number, b: number, c2: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c2 < 0 || d < 0) return; if (flip) idx.push(a, c2, b, a, d, c2); else idx.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], !s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], !s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], !s);
  }
  return { pos, nor, idx };
}
/** Patch of quads projected along z onto a part's surface: used for faces and shirt prints. */
export function project(part: Part, x0: number, x1: number, y0: number, y1: number, front: boolean, nx = 18, ny = 18, off = .0025): Raw & { uv: number[] } {
  const f = field(part), pos: number[] = [], nor: number[] = [], idx: number[] = [], uv: number[] = [], s = front ? 1 : -1, e = .004;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; let z = .35 * s, d = 0; for (let q = 0; q < 40; q++) { d = f(x, y, z); if (d < .0004 || z * s < -.02) break; z -= s * d * .9; }
    if (z * s < 0) z = 0;
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    pos.push(x + gx * off, y + gy * off, z + gz * off); nor.push(gx, gy, gz); uv.push(front ? u : 1 - u, v);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; front ? idx.push(a, b, d, a, d, c) : idx.push(a, d, b, a, c, d); }
  return { pos, nor, idx, uv };
}
export const v3 = (a: V3) => new THREE.Vector3(...a);
