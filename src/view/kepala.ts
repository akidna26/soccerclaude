import * as THREE from 'three';
import type { Look } from './looks';
/** Kepala dan rambut bergaya anime, dibuat dari profil. Satuan lokal: tinggi kepala = 1, dagu -0,5, ubun-ubun +0,5, muka ke +z. */
type V3 = [number, number, number];
const curve = (K: number[][]) => (y: number) => { let i = 0; while (i < K.length - 2 && y > K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(K.length - 1, i + 2)], h = c[0] - b[0], t = Math.min(1, Math.max(0, (y - b[0]) / h)), m1 = (c[1] - a[1]) / (c[0] - a[0]) * h, m2 = (d[1] - b[1]) / (d[0] - b[0]) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2; };
const wide = curve([[-.5, .035], [-.485, .085], [-.44, .142], [-.36, .213], [-.25, .279], [-.12, .322], [0, .343], [.12, .354], [.25, .333], [.36, .269], [.44, .182], [.485, .09], [.5, 0]]);
const front = curve([[-.5, .26], [-.485, .305], [-.44, .335], [-.36, .338], [-.25, .352], [-.12, .360], [0, .352], [.12, .372], [.25, .346], [.36, .270], [.44, .172], [.485, .08], [.5, -.03]]);
const back = curve([[-.5, .16], [-.485, .10], [-.44, .0], [-.36, -.12], [-.25, -.25], [-.12, -.345], [0, -.405], [.12, -.43], [.25, -.405], [.36, -.325], [.44, -.22], [.485, -.13], [.5, -.03]]);
const G = (x: number, s: number) => Math.exp(-x * x / (s * s));
/** Titik kulit kepala pada sudut a (0 = depan) dan tinggi y; k memekarkan permukaan untuk rambut. */
function surf(a: number, y: number, jaw: number, k = 0): V3 {
  const w = wide(y) * (y < 0 ? 1 + jaw * Math.min(1, -y / .25) : 1), f = front(y), b = back(y), c = (f + b) / 2, r = (f - b) / 2, s = Math.sin(a), q = Math.cos(a); let x = w * Math.sign(s) * Math.abs(s) ** .92, z = c + r * Math.sign(q) * Math.abs(q) ** .9;
  if (q > 0 && !k) { z += .058 * G(x, .036) * G(y + .165, .042) + .022 * G(x, .034) * G(y + .09, .07) + .012 * G(x, .075) * G(y + .29, .05); z -= .016 * G(Math.abs(x) - .15, .075) * G(y + .035, .06); }
  if (k) { const l = Math.hypot(x, y - .02, z) || 1; x += x / l * k; y += (y - .02) / l * k; z += z / l * k; } return [x, y, z];
}
/** Batas rambut: tinggi di dahi, turun di pelipis, melewati telinga, rendah di tengkuk. */
const hairline = (a: number) => { a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); const K = curve([[0, .24], [.55, .235], [.85, .17], [1.12, .03], [1.32, -.07], [1.5, .0], [1.75, .0], [2.0, -.17], [2.4, -.29], [3.15, -.31]]); return K(a); };

export class Bag {
  p: number[] = []; n: number[] = []; uv: number[] = []; k: number[] = []; b: number[] = []; i: number[] = [];
  grid(rows: number, cols: number, f: (r: number, c: number) => { p: V3; n?: V3; uv?: [number, number]; k: number; b: number }, wrap = false) {
    const o = this.p.length / 3; for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) { const q = f(r / rows, c / cols); this.p.push(...q.p); this.n.push(...(q.n ?? [0, 0, 0])); this.uv.push(...(q.uv ?? [-1, -1])); this.k.push(q.k); this.b.push(q.b); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = o + r * (cols + 1) + c, d = a + cols + 1; this.i.push(a, a + 1, d + 1, a, d + 1, d); } this.fix(o, cols, rows, wrap);
  }
  private fix(o: number, cols: number, rows: number, wrap: boolean) { const m = (rows + 1) * (cols + 1), acc = new Float32Array(m * 3), need = this.n[o * 3] === 0 && this.n[o * 3 + 1] === 0 && this.n[o * 3 + 2] === 0; if (!need) return; const t = this.i.length - rows * cols * 6, P = (v: number) => new THREE.Vector3(this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]); for (let q = t; q < this.i.length; q += 3) { const [a, b, c] = [this.i[q], this.i[q + 1], this.i[q + 2]], x = P(b).sub(P(a)).cross(P(c).sub(P(a))); for (const v of [a, b, c]) { acc[(v - o) * 3] += x.x; acc[(v - o) * 3 + 1] += x.y; acc[(v - o) * 3 + 2] += x.z; } } if (wrap) for (let r = 0; r <= rows; r++) { const a = r * (cols + 1), b = a + cols; for (let e = 0; e < 3; e++) { const s = acc[a * 3 + e] + acc[b * 3 + e]; acc[a * 3 + e] = acc[b * 3 + e] = s; } } for (let v = 0; v < m; v++) { const l = Math.hypot(acc[v * 3], acc[v * 3 + 1], acc[v * 3 + 2]) || 1; for (let e = 0; e < 3; e++) this.n[(o + v) * 3 + e] = acc[v * 3 + e] / l; } }
  /** Selongsong meruncing sepanjang kurva: dipakai untuk helai rambut, tali sandal, dan ikat kepala. */
  strand(P: THREE.Vector3[], W: (t: number) => number, thick: number, out: (p: THREE.Vector3) => THREE.Vector3, kind: number, bone: number, round = .55, sides = 6) {
    const N = P.length - 1, fr = P.map((p, i) => { const t = P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize(), o = out(p).addScaledVector(t, -out(p).dot(t)).normalize(); return { p, t, o, s: new THREE.Vector3().crossVectors(t, o).normalize() }; });
    this.grid(N, sides, (r, c) => { const q = fr[Math.round(r * N)], a = -c * 6.28318, w = Math.max(.0008, W(r)), x = Math.cos(a), y = Math.sin(a), v = q.p.clone().addScaledVector(q.s, x * w).addScaledVector(q.o, (y > 0 ? y : y * .5) * w * thick), nn = q.s.clone().multiplyScalar(x * (1 - round * .6)).addScaledVector(q.o, y > 0 ? .55 + y : y).normalize(); const h = out(q.p); nn.lerp(h, y > -.1 ? round : 0).normalize(); return { p: v.toArray() as V3, n: nn.toArray() as V3, uv: [-2 - r, c], k: kind, b: bone }; });
  }
  geometry(o: V3, s: number) {
    const g = new THREE.BufferGeometry(), n = this.k.length; g.setAttribute('position', new THREE.Float32BufferAttribute(this.p.map((v, i) => v * s + o[i % 3]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(this.k, 1));
    const j = new Uint8Array(n * 4), w = new Uint8Array(n * 4); this.b.forEach((b, i) => { j[i * 4] = b; w[i * 4] = 255; }); g.setAttribute('skinIndex', new THREE.BufferAttribute(j, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); g.setIndex(this.i); return g;
  }
}
const HEAD = 3, TAIL = 14;
export const K = { skin: 0, hair: 1, shoe: 2, glove: 3, face: 4, band: 5, cloth: 6, strap: 7 } as const;
export function buildHead(L: Look, low: boolean): Bag {
  const B = new Bag(), jaw = (L.bulk - 1) * .55 + (L.lash ? -.08 : 0); let seed = L.num * 7919 + 13; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, RR = (a: number, b: number) => a + (b - a) * R();
  // tengkorak dan wajah; normalnya didekatkan ke bola supaya bayangan toon di pipi bersih
  const rows = low ? 34 : 46, cols = low ? 40 : 56; B.grid(rows, cols, (r, c) => { const y = -.5 * Math.cos(r * Math.PI), u = c * 2 - 1, a = Math.PI * (u * .62 + u * u * u * .38), p = surf(a, y, jaw); return { p, uv: [p[0] / .8 + .5, (y + .5) / .8], k: K.face, b: HEAD }; }, true);
  { const n = B.n.length / 3; for (let i = 0; i < n; i++) { const x = B.p[i * 3], y = B.p[i * 3 + 1], z = B.p[i * 3 + 2]; const s = new THREE.Vector3(x * 1.25, (y + .04) * .85, z + .02).normalize(), v = new THREE.Vector3(B.n[i * 3], B.n[i * 3 + 1], B.n[i * 3 + 2]), k = z > 0 ? .72 : .4; v.lerp(s, k).normalize(); B.n[i * 3] = v.x; B.n[i * 3 + 1] = v.y; B.n[i * 3 + 2] = v.z; } }
  if (L.hairStyle !== 'hijab') for (const s of [-1, 1]) { // telinga
    B.grid(10, 12, (r, c) => { const a = c * 6.28318, t = r * Math.PI, q = Math.sin(t), y = Math.cos(t) * .098, w = q * (.052 + .012 * Math.cos(t)); return { p: [s * (.335 + Math.cos(a) * w * .55 + q * .03), -.075 + y + 0, -.035 + s * Math.sin(a) * w * 1.25 - y * .18] as V3, k: K.skin, b: HEAD }; }, true); }
  if (L.hairStyle === 'hijab') { // kerudung
    B.grid(26, 40, (r, c) => { const a = c * 6.28318 - Math.PI, open = Math.abs(a), y = .5 - r * 1.12; const yy = Math.max(-.42, y), q = surf(a, Math.min(.499, yy), 0, .05), l = Math.max(0, -.3 - y), fr = G(open, .9); const bite = open < .95 && y < .2 && y > -.45 ? 1 : 0; return { p: [q[0] * (1 + l * 1.6 + .06), y + .02, q[2] * (1 + l * .8) - bite * .055 * fr + (y < -.4 ? .05 : 0)] as V3, k: K.band, b: HEAD }; }, true); return B; }
  const style = L.hairStyle, buzz = style === 'buzz', capH = buzz ? .014 : style === 'peci' || style === 'cap' ? .018 : .035;
  // tempurung rambut mengikuti batas rambut
  B.grid(12, 44, (r, c) => { const a = c * 6.28318 - Math.PI, h = hairline(a) + (buzz ? .015 : 0), y = h + (.499 - h) * Math.sin(r * Math.PI / 2), p = surf(a, y, 0, capH * Math.min(1, .25 + r * 5)); return { p, k: K.hair, b: HEAD, uv: [-2 - r * .3, c * 9] }; }, true);
  if (style === 'peci') { B.grid(3, 32, (r, c) => { const a = c * 6.28318, k = r > .9 ? 0 : 1, y = [.17, .52, .53, .53][Math.round(r * 3)], f = [1, .96, .9, 0][Math.round(r * 3)]; return { p: [Math.sin(a) * .385 * f, y + (Math.cos(a) * .02), Math.cos(a) * .455 * f - .02 + 0 * k] as V3, k: K.band, b: HEAD }; }, true); return B; }
  if (style === 'cap') { B.grid(10, 32, (r, c) => { const a = c * 6.28318 - Math.PI, y = .16 + .355 * Math.sin(r * Math.PI / 2), p = surf(a, Math.min(.499, y - .015), 0, .065); return { p, k: K.band, b: HEAD }; }, true); B.grid(4, 16, (r, c) => { const a = (c - .5) * 2.1, z = .40 + r * .26 * Math.cos(a * .8); return { p: [Math.sin(a) * (.40 - r * .03), .20 - r * .055 - Math.abs(a) * .02, z * Math.cos(a) + .02] as V3, k: K.band, b: HEAD }; }); return B; }
  if (buzz) return B;
  // helai rambut: titik akar di kulit kepala, mengalir dari pusaran, terangkat, lalu jatuh
  const C = new THREE.Vector3(0, .03, -.03), whorl = style === 'pony' ? new THREE.Vector3(0, .3, .62) : new THREE.Vector3(.05, .47, -.18), out = (p: THREE.Vector3) => p.clone().sub(C).normalize();
  const lock = (a: number, y: number, len: number, w: number, o: { lift: number; grav: number; sweep: number; curl: number; from?: THREE.Vector3; thick?: number; pull?: THREE.Vector3; pk?: number }) => {
    const p = new THREE.Vector3(...surf(a, y, 0, .02)), n = low ? 5 : 7, P = [p.clone()], st = len / n; let f = p.clone().sub(o.from ?? whorl); const o0 = out(p); f.addScaledVector(o0, -f.dot(o0)).normalize(); const sd = new THREE.Vector3().crossVectors(o0, f); const tw = RR(-1, 1) * o.curl;
    for (let i = 0; i < n; i++) { const t = i / n, N = out(p), d = f.clone().multiplyScalar(1).addScaledVector(N, o.lift * (1 - t * .75)).addScaledVector(sd, o.sweep + tw * (t + .3)).add(new THREE.Vector3(0, -o.grav * (t * 1.6 + .1), 0)); if (o.pull) d.addScaledVector(o.pull.clone().sub(p).normalize(), o.pk ?? 1); d.normalize(); f.lerp(d, .55).normalize(); p.addScaledVector(d, st); const r = p.clone().sub(C), e = r.x * r.x / .15 + r.y * r.y / .245 + r.z * r.z / .19; if (e < 1.06 && p.y > -.12) p.copy(C).addScaledVector(r, Math.sqrt(1.06 / e)); P.push(p.clone()); }
    B.strand(P, t => w * (t < .3 ? .6 + t * 1.33 : Math.pow(Math.max(0, 1 - (t - .3) / .7), .95)), o.thick ?? .34, out, K.hair, HEAD, .5);
  };
  const ring = (n: number, y0: number, y1: number, a0: number, a1: number, len: [number, number], w: [number, number], o: Parameters<typeof lock>[4]) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + RR(.2, .8)) / n; lock(a, RR(y0, y1), RR(...len), RR(...w), { ...o, sweep: o.sweep + RR(-.12, .12) }); } };
  const q = low ? .7 : 1, N = (n: number) => Math.round(n * q);
  if (style === 'messy') { // Bima: lebat, tertiup angin
    ring(N(12), -.17, -.05, 1.95, 4.33, [.20, .30], [.075, .10], { lift: .35, grav: .5, sweep: .12, curl: .4 }); ring(N(14), .04, .18, 1.45, 4.83, [.28, .40], [.085, .12], { lift: .52, grav: .42, sweep: .2, curl: .5 }); ring(N(13), .24, .35, 0, 6.28, [.34, .46], [.09, .125], { lift: .62, grav: .34, sweep: .22, curl: .5 }); ring(N(9), .39, .47, 0, 6.28, [.32, .46], [.08, .115], { lift: .78, grav: .2, sweep: .28, curl: .6 });
    ring(N(9), .27, .34, -1.1, 1.1, [.32, .43], [.06, .085], { lift: .40, grav: .75, sweep: .34, curl: .4 }); for (const s of [-1, 1]) ring(3, .02, .14, s * 1.15 - .2, s * 1.15 + .2, [.22, .30], [.04, .055], { lift: .22, grav: .9, sweep: 0, curl: .3 }); ring(N(9), .15, .46, .9, 5.4, [.40, .50], [.010, .015], { lift: .95, grav: .35, sweep: .3, curl: 1.3 });
  } else if (style === 'short') { // Ucup: pendek, jambul kecil
    ring(N(13), -.2, -.06, 1.9, 4.38, [.13, .19], [.065, .085], { lift: .12, grav: .4, sweep: .05, curl: .3 }); ring(N(14), .04, .2, 1.4, 4.88, [.18, .24], [.075, .10], { lift: .22, grav: .3, sweep: .1, curl: .3 }); ring(N(14), .26, .38, 0, 6.28, [.22, .30], [.08, .10], { lift: .38, grav: .15, sweep: .14, curl: .4 }); ring(N(9), .41, .48, 0, 6.28, [.22, .30], [.07, .095], { lift: .62, grav: 0, sweep: .25, curl: .5 }); ring(N(8), .25, .30, -1.0, 1.0, [.16, .24], [.055, .075], { lift: .62, grav: .2, sweep: -.3, curl: .35 });
  } else if (style === 'bowl') { // Adit: poni tebal, jatuh rapi
    ring(N(14), -.06, .04, 1.35, 4.93, [.20, .25], [.08, .105], { lift: .10, grav: .9, sweep: 0, curl: .12 }); ring(N(15), .12, .24, 1.2, 5.08, [.32, .40], [.095, .125], { lift: .18, grav: .85, sweep: 0, curl: .14 }); ring(N(14), .30, .41, 0, 6.28, [.38, .47], [.10, .13], { lift: .26, grav: .6, sweep: .04, curl: .15 }); ring(N(9), .43, .48, 0, 6.28, [.38, .46], [.09, .12], { lift: .22, grav: .5, sweep: .06, curl: .2 }); ring(N(10), .27, .33, -1.15, 1.15, [.29, .35], [.06, .08], { lift: .28, grav: .95, sweep: .04, curl: .1 });
  } else if (style === 'spiky') { // Jabrik: tegak ke atas-belakang
    const up = new THREE.Vector3(0, 1.5, -.35); ring(N(18), -.18, -.02, 1.95, 4.33, [.18, .26], [.045, .06], { lift: .35, grav: .2, sweep: 0, curl: .25 }); ring(N(18), .06, .2, 1.4, 4.88, [.26, .36], [.06, .08], { lift: .5, grav: 0, sweep: 0, curl: .25, pull: up, pk: .55 }); ring(N(18), .24, .36, 0, 6.28, [.36, .50], [.065, .09], { lift: .5, grav: 0, sweep: 0, curl: .2, pull: up, pk: 1.3 }); ring(N(12), .38, .48, 0, 6.28, [.38, .54], [.065, .09], { lift: .5, grav: 0, sweep: 0, curl: .2, pull: up, pk: 1.5 }); ring(N(8), .25, .29, -.95, .95, [.34, .46], [.055, .075], { lift: .6, grav: 0, sweep: 0, curl: .18, pull: up, pk: 1.5 }); lock(.35, .27, .30, .03, { lift: .45, grav: .9, sweep: .2, curl: .2 }); lock(-.2, .27, .24, .024, { lift: .45, grav: .9, sweep: -.1, curl: .2 });
  } else if (style === 'pony') { // Rara: disisir ke belakang, poni samping, kuncir ikut tulang ekor
    const kn = new THREE.Vector3(0, .24, -.47); for (let i = 0; i < N(34); i++) { const a = .75 + 4.78 * (i + .5) / N(34); lock(a, hairline(a) + .02, RR(.42, .56), .055, { lift: .02, grav: 0, sweep: 0, curl: .04, pull: kn, pk: 2.2, thick: .35 }); } for (let i = 0; i < N(16); i++) lock(-1.2 + 2.4 * (i + .5) / N(16), RR(.27, .38), RR(.5, .62), .06, { lift: .1, grav: 0, sweep: 0, curl: .05, pull: kn, pk: 2.0, thick: .35 });
    for (const s of [-1, 1]) { ring(4, .27, .33, s > 0 ? .12 : -1.0, s > 0 ? 1.0 : -.3, [.32, .42], [.05, .07], { lift: .40, grav: .9, sweep: s * .22, curl: .15, from: new THREE.Vector3(0, .5, -.1) }); ring(2, .08, .16, s * 1.12 - .1, s * 1.12 + .1, [.38, .46], [.03, .042], { lift: .22, grav: 1, sweep: 0, curl: .12, from: new THREE.Vector3(0, .5, -.05) }); }
    B.grid(8, 14, (r, c) => { const a = r * 6.28318, b = c * 6.28318, q = .072 + .034 * Math.cos(b); return { p: [Math.cos(a) * q, .25 + Math.sin(a) * q, -.485 - Math.sin(b) * .034] as V3, k: K.strap, b: HEAD }; }, false);
    for (let i = 0; i < N(17); i++) { const a = i * 2.4, r = .055 * Math.sqrt((i + .5) / 17), P: THREE.Vector3[] = [], l = RR(.62, .84), sp = 1 + RR(.3, 1.2); for (let t = 0; t <= 8; t++) { const u = t / 8, s = r * (1 + Math.sin(Math.min(1, u * 1.5) * 1.57) * sp * 1.1); P.push(new THREE.Vector3(Math.cos(a) * s * 1.2, .25 + Math.sin(a) * s + .10 * Math.sin(u * 2.4) - u * u * l, -.49 - .20 * Math.sin(u * 1.75) - u * .04)); } B.strand(P, t => .045 * (t < .2 ? .7 + t * 1.5 : Math.pow(Math.max(0, 1 - (t - .2) / .8), .6)), .6, p => new THREE.Vector3(p.x, .1, p.z + .55 - .35).normalize(), K.hair, TAIL, .4); }
  }
  return B;
}

/** Sandal jepit atau tali untuk satu kaki, langsung dalam satuan meter pada pose istirahat. */
export function sandals(g: THREE.BufferGeometry): Bag {
  const B = new Bag(), p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight;
  for (const bone of [10, 13]) {
    let x0 = 9, x1 = -9, z0 = 9, z1 = -9; const top = (z: number) => { let m = 0; for (let i = 0; i < p.count; i++) if (j.getX(i) === bone && w.getX(i) > .6 && Math.abs(p.getZ(i) - z) < .02) m = Math.max(m, p.getY(i)); return m; };
    for (let i = 0; i < p.count; i++) if (j.getX(i) === bone && w.getX(i) > .6 && p.getY(i) < .045) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i)); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2 + .008, hz = (z1 - z0) / 2 + .012, lv = [[-.016, 0], [-.016, 1], [-.002, 1.04], [.006, 1], [.006, 0]];
    B.grid(4, 24, (r, c) => { const a = c * 6.28318, [y, f] = lv[Math.round(r * 4)], s = Math.sin(a), z = Math.cos(a), nar = z < 0 ? .78 - .06 * z : 1 - .1 * (1 - Math.abs(z)); return { p: [cx + s * hx * f * nar, y, cz + z * hz * f] as V3, k: K.shoe, b: bone }; }, true);
    for (const s of [-1, 1]) { const zt = cz + hz * .62, zm = cz + hz * .22, zb = cz - hz * .22, P = new THREE.CatmullRomCurve3([new THREE.Vector3(cx, .012, zt), new THREE.Vector3(cx + s * hx * .15, top(zt - .01) + .006, zt - .012), new THREE.Vector3(cx + s * hx * .62, top(zm) * .86 + .004, zm), new THREE.Vector3(cx + s * hx * 1.0, .004, zb)]).getPoints(9); B.strand(P, () => .0065, .8, () => new THREE.Vector3(0, 1, 0), K.strap, bone, .2); }
  } return B;
}
