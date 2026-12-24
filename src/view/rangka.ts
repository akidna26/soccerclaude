import type { Gerak } from './boneka';

/** Rangka bertulang untuk pemain dengan gambar rinci (Ahmad): satu gambar, 15 tulang, jala yang lentur di sendi.
 *  Menerima daftar sudut yang sama dengan Boneka, jadi semua gerak pemain lain langsung berlaku.
 *  Data dihitung tools/rangka_ahmad.py: meter, y ke bawah, titik nol di panggul. */
export interface RangkaData { J: Record<string, [number, number, number]>; tapak: [number, number][]; p: { f: string; b: string[]; z: number; s: number; v: number[]; t: number[] }[] }
type Rect = [number, number, number, number, number, number, number, number];
const D = Math.PI / 180;
/** Putaran tulang dari sikap di gambar (a) dan letak pangkalnya sekarang (x, y ke atas). */
interface Tulang { a: number; c: number; s: number; x: number; y: number; x0: number; y0: number }
export class Rangka {
  pos: Float32Array; uv: Float32Array; shade: Float32Array; index: number[] = []; ground = 0;
  private T: Record<string, Tulang> = {}; private bagian: { at: number; n: number; k: number; v: number[]; b: Tulang[]; z: number }[] = [];
  constructor(F: Record<string, Rect>, private R: RangkaData) {
    for (const n in R.J) this.T[n] = { a: 0, c: 1, s: 0, x: 0, y: 0, x0: R.J[n][0], y0: -R.J[n][1] };
    let N = 0; for (const p of R.p) N += p.v.length / (4 + p.b.length); this.pos = new Float32Array(N * 3); this.uv = new Float32Array(N * 2); this.shade = new Float32Array(N); let at = 0;
    for (const p of R.p) { const k = 4 + p.b.length, n = p.v.length / k, q = F[p.f]; for (let i = 0; i < n; i++) { this.uv[(at + i) * 2] = q[0] + q[2] * p.v[i * k + 2]; this.uv[(at + i) * 2 + 1] = 1 - (q[1] + q[3] * p.v[i * k + 3]); this.shade[at + i] = p.s; } for (const t of p.t) this.index.push(at + t); this.bagian.push({ at, n, k, v: p.v, b: p.b.map(b => this.T[b]), z: p.z }); at += n; }
  }
  private putar(n: string, a: number) { const t = this.T[n]; t.a = a; t.c = Math.cos(a); t.s = Math.sin(a); return t; }
  /** Pasang pangkal tulang anak pada induknya, lalu putar anak itu. */
  private sambung(n: string, induk: string, a: number) { const p = this.T[induk], t = this.putar(n, a), x = t.x0 - p.x0, y = t.y0 - p.y0; t.x = p.x + p.c * x - p.s * y; t.y = p.y + p.s * x + p.c * y; return t; }
  susun(g: Gerak) {
    const J = this.R.J, T = this.T, P = this.putar('panggul', 0); P.x = P.y = 0;
    // condong badan di gambar aslinya sekitar 9 derajat; daftar gerak dibuat untuk gambar yang lebih condong
    this.sambung('badan', 'panggul', -(12.1 + .6 * g[0]) * D); this.sambung('kepala', 'badan', -(1.5 + .57 * (g[0] + g[1])) * D); this.sambung('rambut', 'kepala', T.kepala.a + g[14] * .6 * D);
    let low = 9;
    for (const [k, i] of [['D', 4], ['B', 9]] as [string, number][]) {
      this.sambung('paha' + k, 'panggul', (g[i] - J['paha' + k][2]) * D); this.sambung('betis' + k, 'paha' + k, (g[i] - g[i + 1] - J['betis' + k][2]) * D); const f = this.sambung('kaki' + k, 'betis' + k, g[i + 2] * D);
      for (const [x, y] of this.R.tapak) { const dx = x - T.kakiD.x0, dy = -y - T.kakiD.y0; low = Math.min(low, f.y + f.s * dx + f.c * dy); }
    }
    for (const [k, i] of [['D', 2], ['B', 7]] as [string, number][]) { this.sambung('atas' + k, 'badan', (g[i] * .9 - J['atas' + k][2]) * D); const a = g[i] * .9 + g[i + 1] * .8; /* tangan tidak naik menutupi muka */ this.sambung('bawah' + k, 'atas' + k, (a - J['bawah' + k][2]) * D); this.sambung('tangan' + k, 'bawah' + k, (a + 6 - J['tangan' + k][2]) * D); }
    const base = -low + g[12], pc = Math.cos(-g[13] * D), ps = Math.sin(-g[13] * D), pv = .5, out = this.pos; this.ground = base;
    for (const { at, n, k, v, b, z } of this.bagian) for (let i = 0; i < n; i++) {
      const o = i * k, vx = v[o], vy = -v[o + 1]; let x = 0, y = 0;
      for (let j = 0; j < b.length; j++) { const w = v[o + 4 + j]; if (!w) continue; const t = b[j], dx = vx - t.x0, dy = vy - t.y0; x += w * (t.x + t.c * dx - t.s * dy); y += w * (t.y + t.s * dx + t.c * dy); }
      y += base - pv; const e = (at + i) * 3; out[e] = pc * x - ps * y; out[e + 1] = ps * x + pc * y + pv; out[e + 2] = z;
    }
  }
}
