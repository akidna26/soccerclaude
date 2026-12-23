import * as THREE from 'three';

/** Boneka 2D bersendi: satu gambar pemain dipotong per lengan, paha, dan betis, lalu dibengkokkan halus di sendinya.
 *  Sudut dalam derajat. Paha dan lengan atas: 0 = lurus ke bawah, positif = ke depan. Lutut dan siku: besar tekukan. */
export const CH = ['badan', 'kepala', 'la1', 'si1', 'pa1', 'lu1', 'ka1', 'la2', 'si2', 'pa2', 'lu2', 'ka2', 'angkat', 'putar', 'rambut'] as const;
export type Gerak = Float32Array;
export const gerak = (...v: number[]): Gerak => { const a = new Float32Array(CH.length); a.set(v); return a; };
export const campur = (o: Gerak, a: Gerak, b: Gerak, k: number) => { for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };

/** Kurva berulang yang mulus dari beberapa kunci (fase 0..1, nilai). */
function siklus(k: [number, number][]) {
  const n = k.length, T = new Float32Array(97), at = (i: number): [number, number] => { const w = Math.floor(i / n); return [k[i - w * n][0] + w, k[i - w * n][1]]; };
  const m = (i: number) => { const a = at(i - 1), b = at(i), c = at(i + 1), l = (b[1] - a[1]) / (b[0] - a[0]), r = (c[1] - b[1]) / (c[0] - b[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); };
  for (let j = 0; j < 97; j++) { const x = j / 96; let i = 0; while (at(i + 1)[0] < x) i++; if (x < at(i)[0]) i--; const a = at(i), b = at(i + 1), h = b[0] - a[0], t = (x - a[0]) / h, t2 = t * t, t3 = t2 * t; T[j] = (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * m(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * h * m(i + 1); }
  return (p: number) => { const x = (p - Math.floor(p)) * 96, i = Math.floor(x); return T[i] + (T[Math.min(96, i + 1)] - T[i]) * (x - i); };
}
// Fase 0 = kaki menapak di depan badan.
const LARI = { pa: siklus([[0, 30], [.12, 20], [.38, -30], [.5, -22], [.66, 28], [.80, 64], [.92, 46]]), lu: siklus([[0, 16], [.12, 36], [.26, 22], [.38, 14], [.52, 72], [.64, 112], [.80, 82], [.93, 24]]), ka: siklus([[0, 10], [.1, 0], [.26, -4], [.38, -48], [.52, -84], [.66, -62], [.84, -8]]) };
const JALAN = { pa: siklus([[0, 24], [.3, 0], [.56, -20], [.72, 10], [.88, 28]]), lu: siklus([[0, 5], [.12, 16], [.34, 6], [.52, 16], [.68, 60], [.88, 18]]), ka: siklus([[0, 14], [.1, 0], [.36, 0], [.56, -36], [.7, -30], [.9, 12]]) };
/** Jalan sampai lari kencang. w: 0 jalan..1 lari, s: 0..1 ngebut, k: lebar ayunan (kecil saat menghadap kamera). */
export function lari(o: Gerak, ph: number, w: number, s: number, k: number) {
  const f = ph - Math.floor(ph), m = (a: number, b: number) => a + (b - a) * w, amp = k * m(1, .84 + .20 * s);
  const kaki = (q: number, i: number) => { o[i] = m(JALAN.pa(q), LARI.pa(q)) * amp + w * 4; o[i + 1] = m(JALAN.lu(q), LARI.lu(q) * (.86 + .14 * s)); o[i + 2] = m(JALAN.ka(q), LARI.ka(q)); }; kaki(f, 4); kaki(f + .5, 9);
  const c = Math.cos(f * Math.PI * 2 - .25), A = m(20, 48 + 8 * s) * (.5 + .5 * k); o[2] = m(-2, -8) - c * A; o[7] = m(-2, -8) + c * A; o[3] = m(24, 78) - c * m(8, 12); o[8] = m(24, 78) + c * m(8, 12);
  const h = f * 2 - Math.floor(f * 2), fly = h > .74 ? Math.sin((h - .74) / .26 * Math.PI) : 0; o[0] = m(-19, -10 + 16 * s) + Math.sin(f * Math.PI * 4 + .6) * m(.8, 2); o[1] = -o[0] * .55 + Math.sin(f * Math.PI * 4 - .5) * m(.6, 1.6); o[12] = fly * (.05 + .05 * s) * w; o[13] = 0; o[14] = Math.sin(f * Math.PI * 4 - 1.4) * m(4, 15) + 8 * w * s; return o;
}
export const POSE = {
  siap: gerak(-15, 8, -6, 42, 20, 30, 0, 14, 48, -14, 24, 0), kiper: gerak(-6, 2, 38, 62, 38, 58, 0, 62, 48, -12, 44, 0),
  ancang: gerak(-12, 6, 58, 46, -44, 88, -70, -52, 38, 16, 20, 0), kena: gerak(-20, 12, -46, 42, 44, 14, -18, 50, 40, -10, 14, -6), ikut: gerak(-26, 14, -58, 34, 88, 14, 28, 62, 34, -14, 10, -22),
  rebut: gerak(-24, 14, -42, 40, 60, 14, 26, 46, 46, -24, 52, -10), blok: gerak(-16, 6, -38, 22, 50, 46, 6, 48, 26, -38, 22, -22), oleng: gerak(12, -14, 74, 34, 34, 40, 6, -66, 40, -26, 58, -40),
  sorak1: gerak(-22, -8, 158, 18, 16, 34, 0, 170, 14, -10, 30, 0), sorak2: gerak(-26, -4, 172, 8, 40, 82, -30, 160, 22, -8, 14, -30),
};

type Rect = [number, number, number, number, number, number, number, number];
interface Bagian { rest: Float32Array; w: Float32Array; n: number; at: number; kind: 0 | 1 | 2 | 3; far: number; z: number }
const D = Math.PI / 180, sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const arah = (a: number[], b: number[]) => Math.atan2(b[0] - a[0], b[1] - a[1]);
export class Boneka {
  pos: Float32Array; uv: Float32Array; shade: Float32Array; index: number[] = []; private P: Bagian[] = []; private J: number[][]; private r: Record<string, number>; private sole: number[][]; private last = 0; ground = 0;
  /** F = kotak atlas per bagian, J = sendi, keduanya dalam meter gambar (y ke bawah). */
  constructor(F: Record<string, Rect>, J: number[][]) {
    this.J = J; const [H, K, A, h, t, S, E, W] = J; this.r = { pa: arah(H, K), be: arah(K, A), la: arah(S, E), le: arah(E, W), tapak: Math.atan2(h[1] - t[1], t[0] - h[0]) }; this.sole = [h, t];
    const def: [string, 0 | 1 | 2 | 3, number, number, number, number][] = [['p_lengan', 1, 1, 5, 7, -3], ['p_kaki', 2, 1, 8, 12, -2], ['p_pinggul', 3, 0, 1, 1, -1], ['p_kaki', 2, 0, 8, 12, 0], ['p_badan', 0, 0, 9, 12, 1], ['p_lengan', 1, 0, 5, 7, 2]];
    let N = 0; for (const [, , , a, b] of def) N += (a + 1) * (b + 1); this.pos = new Float32Array(N * 3); this.uv = new Float32Array(N * 2); this.shade = new Float32Array(N); let v = 0;
    for (const [nm, kind, far, a, b, z] of def) {
      const q = F[nm], n = (a + 1) * (b + 1), p: Bagian = { rest: new Float32Array(n * 2), w: new Float32Array(n * 2), n, at: v, kind, far, z }; const x0 = -q[4], y0 = -q[5];
      for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) {
        const k = j * (a + 1) + i, x = x0 + q[6] * i / a, y = y0 + q[7] * j / b; p.rest[k * 2] = x; p.rest[k * 2 + 1] = y; this.uv.set([q[0] + q[2] * i / a, 1 - (q[1] + q[3] * j / b)], (v + k) * 2); this.shade[v + k] = far ? .70 : kind === 3 ? .82 : 1; let w0 = 0, w1 = 0;
        const bagi = (a1: number[], c: number[], d: number[], r: number) => { let ux = c[0] - a1[0], uy = c[1] - a1[1], l = Math.hypot(ux, uy); ux /= l; uy /= l; let vx = d[0] - c[0], vy = d[1] - c[1]; l = Math.hypot(vx, vy); const nx = ux + vx / l, ny = uy + vy / l, m = Math.hypot(nx, ny); return sm(-r, r, ((x - c[0]) * nx + (y - c[1]) * ny) / m); };
        if (kind === 1) w0 = bagi(S, E, W, .07); if (kind === 2) { w0 = bagi(H, K, A, .10); w1 = bagi(K, A, [(h[0] + t[0]) / 2 + .05, (h[1] + t[1]) / 2], .05); }
        if (kind === 0) { const n2 = J[8]; w0 = Math.max(sm(-.015, .06, (x - n2[0]) * .5 - (y - n2[1]) * .87), 1 - sm(n2[1] - .085, n2[1] - .055, y)); w1 = sm(0, .32, n2[0] - .075 - x) * w0; }
        p.w[k * 2] = w0; p.w[k * 2 + 1] = w1; if (i < a && j < b) { const g = v + k; this.index.push(g, g + 1, g + a + 1, g + 1, g + a + 2, g + a + 1); }
      } this.P.push(p); v += n;
    }
  }
  private static rot(o: number[], x: number, y: number, a: number) { const c = Math.cos(a), s = Math.sin(a); o[0] = c * x - s * y; o[1] = s * x + c * y; return o; }
  /** Susun semua titik. Hasil: x ke depan, y ke atas, meter gambar; tapak terendah selalu di y=0 lalu ditambah `angkat`. */
  susun(g: Gerak) {
    const J = this.J, H = J[0], R = Boneka.rot, t = [0, 0], q = [0, 0], out = this.pos, tb = -g[0] * D, th = tb - g[1] * D; let low = 9;
    const rel = (a: number[], b: number[]) => [a[0] - b[0], b[1] - a[1]]; // ke sumbu y atas
    const bahu = (far: number) => { const s = rel(J[5], H); return R([0, 0], s[0] + far * .055, s[1] - far * .01, tb).slice(); };
    const kaki = [0, 1].map(i => { const b = 4 + i * 5, a0 = g[b] * D - this.r.pa, a1 = (g[b] - g[b + 1]) * D - this.r.be, a2 = g[b + 2] * D - this.r.tapak; const hp = [i ? .012 : -.012, 0], k0 = rel(J[1], H), k = R([0, 0], k0[0], k0[1], a0); k[0] += hp[0]; const an0 = rel(J[2], J[1]), an = R([0, 0], an0[0], an0[1], a1); an[0] += k[0]; an[1] += k[1]; for (const s of this.sole) { const e = rel(s, J[2]); R(t, e[0], e[1], a2); low = Math.min(low, an[1] + t[1]); } return { a0, a1, a2, hp, k, an }; });
    const lengan = [0, 1].map(i => { const b = 2 + i * 5, a0 = g[b] * D - this.r.la, a1 = (g[b] + g[b + 1]) * D - this.r.le, s = bahu(i), e0 = rel(J[6], J[5]), e = R([0, 0], e0[0], e0[1], a0); return { a0, a1, s, e: [e[0] + s[0], e[1] + s[1]] }; });
    const nk0 = rel(J[8], H), nk = R([0, 0], nk0[0], nk0[1], tb), base = -low + g[12], pr = -g[13] * D; this.ground = base; const pv = .5;
    for (const p of this.P) for (let i = 0; i < p.n; i++) {
      const x = p.rest[i * 2], y = p.rest[i * 2 + 1], w0 = p.w[i * 2], w1 = p.w[i * 2 + 1]; let ox = 0, oy = 0;
      if (p.kind === 2) { const L = kaki[p.far]; if (w1 > 0) { const a = L.a1 + (L.a2 - L.a1) * w1; R(q, x - J[2][0], J[2][1] - y, a); ox = L.an[0] + q[0]; oy = L.an[1] + q[1]; } else { R(q, x - J[1][0], J[1][1] - y, L.a0 + (L.a1 - L.a0) * w0); ox = L.k[0] + q[0]; oy = L.k[1] + q[1]; } }
      else if (p.kind === 1) { const L = lengan[p.far]; R(q, x - J[6][0], J[6][1] - y, L.a0 + (L.a1 - L.a0) * w0); ox = L.e[0] + q[0]; oy = L.e[1] + q[1]; }
      else if (p.kind === 0) { let hx = x - J[8][0], hy = J[8][1] - y; if (w1 > 0) { R(q, hx + .06, hy - .24, g[14] * D * w1); hx = q[0] - .06; hy = q[1] + .24; } R(q, hx, hy, tb + (th - tb) * w0); ox = nk[0] + q[0]; oy = nk[1] + q[1]; }
      else { R(q, x - H[0], H[1] - y, tb * .5); ox = q[0]; oy = q[1]; }
      oy += base; if (pr) { R(q, ox, oy - pv, pr); ox = q[0]; oy = q[1] + pv; } const o = (p.at + i) * 3; out[o] = ox; out[o + 1] = oy; out[o + 2] = p.z;
    }
  }
}
export const BONEKA_VERT = `attribute float aS; uniform vec3 uXf; uniform float uFlip,uPush; varying vec2 vU,vU2; varying vec4 vL; varying float vY,vS;
void main(){ vU=vU2=uv; vL=vec4(.5); vS=aS; vY=position.y/1.5; vec2 p=vec2(position.x*uFlip*uXf.y,position.y*uXf.z);
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 w=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+R*p.x+U*p.y; w+=normalize(cameraPosition-w)*(uPush+position.z*.012); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
