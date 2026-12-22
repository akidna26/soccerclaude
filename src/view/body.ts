import * as THREE from 'three';
import { cap, ell, polygonise, project, type Part, type Prim, type V3 } from './sdf';
import type { Look } from './looks';
/** Kerangka: posisi istirahat (pose A). L = +x (karakter menghadap +z). */
export const B = { hips: 0, spine: 1, chest: 2, head: 3, uaL: 4, faL: 5, uaR: 6, faR: 7, thL: 8, shL: 9, ftL: 10, thR: 11, shR: 12, ftR: 13, tail: 14 } as const;
export const PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 3];
export const REST: V3[] = [[0, .80, 0], [0, .92, 0], [0, 1.05, 0], [0, 1.255, .0], [.150, 1.165, 0], [.320, .995, 0], [-.150, 1.165, 0], [-.320, .995, 0], [.075, .765, 0], [.082, .41, .008], [.085, .075, 0], [-.075, .765, 0], [-.082, .41, .008], [-.085, .075, 0], [0, 1.45, -.12]];
const TIP: V3[] = [[0, .72, 0], [0, 1.0, 0], [0, 1.18, 0], [0, 1.5, 0], [.320, .995, 0], [.50, .815, 0], [-.320, .995, 0], [-.50, .815, 0], [.082, .41, .008], [.085, .075, 0], [.085, .03, .13], [-.082, .41, .008], [-.085, .075, 0], [-.085, .03, .13], [0, 1.2, -.24]];
const m = (p: V3): V3 => [-p[0], p[1], p[2]];
const mir = (ps: Prim[]): Prim[] => ps.map(p => p.k === 'cap' ? cap(m(p.a), m(p.b), p.ra, p.rb) : ell(m(p.c), p.r));

function headPart(L: Look): Part {
  return { color: L.skin, mat: 0, blend: .028, cell: .0140, bones: [B.head, B.chest], prims: [ell([0, 1.405, -.006], [.106, .118, .115]), ell([0, 1.345, .018], [.084, .084, .089]), cap([0, 1.29, .055], [0, 1.284, .062], .026), cap([0, 1.352, .108], [0, 1.343, .1125], .008, .0095), ell([.106, 1.365, -.012], [.017, .034, .024]), ell([-.106, 1.365, -.012], [.017, .034, .024]), cap([0, 1.13, -.012], [0, 1.30, -.006], .046, .043)] };
}
function hairParts(L: Look): Part[] {
  const out: Part[] = [], ps: Prim[] = [], c: V3 = [0, 1.418, -.016]; let seed = L.num * 7 + 3; const R = () => { seed = (seed * 16807 + 11) % 2147483647; return seed / 2147483647; };
  // helai: akar di permukaan tengkorak pada (azimut, elevasi), ujung ke arah gabungan luar + arah sisir
  const lock = (az: number, el: number, len: number, comb: V3, w = .026, out2 = .55) => { const ce = Math.cos(el), d: V3 = [Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce]; const a: V3 = [c[0] + d[0] * .098, c[1] + d[1] * .106, c[2] + d[2] * .104]; const q: V3 = [d[0] * out2 + comb[0], d[1] * out2 + comb[1], d[2] * out2 + comb[2]], l = Math.hypot(...q); const mid: V3 = [a[0] + q[0] / l * len * .5 + d[0] * .012, a[1] + q[1] / l * len * .5 + d[1] * .012, a[2] + q[2] / l * len * .5 + d[2] * .012]; const b: V3 = [a[0] + q[0] / l * len, a[1] + q[1] / l * len - len * .10, a[2] + q[2] / l * len]; ps.push(cap(a, mid, w * 1.05, w * .70), cap(mid, b, w * .70, .0012)); };
  const H = L.hairStyle, base: Part = { color: L.hair, mat: 2, blend: .016, cell: .0137, bones: [B.head], prims: ps };
  const shell = (r: V3, off: V3 = [0, 0, 0]): Part => ({ color: L.hair, mat: 2, blend: .01, cell: .0128, bones: [B.head], prims: [ell([c[0] + off[0], c[1] + off[1], c[2] + off[2]], r)], cuts: [{ n: [0, -.62, .78], d: -.62 * 1.418 + .78 * .042 }, { n: [0, -1, -.35], d: -1.318 }] });
  if (H === 'hijab') {
    out.push({ color: L.hair, mat: 1, blend: .05, cell: .0159, bones: [B.head, B.chest], prims: [ell([0, 1.405, -.012], [.128, .138, .130]), cap([0, 1.29, .0], [0, 1.16, .0], .10, .15), ell([0, 1.13, .02], [.19, .09, .13])], cuts: [] });
    // bukaan wajah dibuat dengan potongan bidang miring
    out[0].cuts = [{ n: [0, -.05, 1], d: .062 - .05 * 1.39 }]; return out;
  }
  if (H === 'peci') { out.push(shell([.113, .118, .120])); out.push({ color: '#1c1a22', mat: 1, blend: .004, cell: .0134, bones: [B.head], prims: [cap([0, 1.46, -.014], [0, 1.545, -.02], .112, .098)], cuts: [{ n: [0, 1, 0], d: 1.558 }, { n: [0, -1, -.05], d: -1.452 }] }); return out; }
  if (H === 'cap') { out.push({ color: '#2a1f1c', mat: 2, blend: .01, cell: .0146, bones: [B.head], prims: [ell(c, [.112, .112, .117])], cuts: [{ n: [0, -.62, .78], d: -.62 * 1.40 + .78 * .02 }, { n: [0, -1, -.35], d: -1.33 }] }); out.push({ color: L.hair, mat: 1, blend: .012, cell: .0134, bones: [B.head], prims: [ell([0, 1.432, -.012], [.120, .112, .124]), cap([0, 1.437, .09], [0, 1.43, .165], .05, .045)], cuts: [{ n: [0, -1, 0], d: -1.425 }] }); out[1].prims[1] = ell([0, 1.436, .125], [.085, .012, .085]); return out; }
  if (H === 'buzz') { out.push(shell([.1125, .121, .121])); for (let i = 0; i < 9; i++) lock(-.7 + i * .175, .62 + (i % 2) * .1, .035, [0, -.1, .4], .016); out.push(base); return out; }
  out.push(shell(H === 'bowl' ? [.122, .125, .127] : [.116, .120, .124]));
  // sapuan angin: rambut tertiup ke belakang-kiri seperti pada key art
  if (H === 'messy') { for (let i = 0; i < 8; i++) lock(-1.1 + i * .31, .74, .125 + R() * .035, [-.55 + (R() - .5) * .5, -.75, .62], .027, .35); for (let i = 0; i < 9; i++) lock(-1.5 + i * .375, .98, .15 + R() * .04, [-.55 + (R() - .5) * .7, .42 + R() * .3, -.25], .036, .45); for (let i = 0; i < 8; i++) lock(Math.PI - 1.75 + i * .5, .55, .15 + R() * .04, [-.35 + (R() - .5) * .6, .22, -.55], .038, .45); for (let i = 0; i < 8; i++) lock(Math.PI - 1.5 + i * .43, .05, .12 + R() * .03, [-.2, -.45, -.45], .032, .35); for (const q of [-1, 1]) lock(q * 1.32, .22, .115, [0, -1.2, .15], .022, .2); }
  if (H === 'short') { for (let i = 0; i < 8; i++) lock(-1.0 + i * .28, .82, .098 + R() * .03, [.6, -.62, .55], .026, .3); for (let i = 0; i < 8; i++) lock(-1.4 + i * .4, 1.05, .10 + R() * .03, [.55, .38, -.1], .034, .45); for (let i = 0; i < 7; i++) lock(Math.PI - 1.5 + i * .5, .5, .095, [.4, .1, -.45], .034, .4); for (let i = 0; i < 7; i++) lock(Math.PI - 1.35 + i * .45, .0, .075, [.1, -.6, -.2], .028, .3); }
  if (H === 'bowl') { for (let i = 0; i < 11; i++) lock(-1.3 + i * .26, .52, .092, [(i - 5) * .03, -1.25, .18], .027, .28); for (let i = 0; i < 12; i++) lock(Math.PI - 1.7 + i * .31, .12, .10, [0, -1.2, 0], .030, .26); for (let i = 0; i < 5; i++) lock(i * 1.25, 1.1, .07, [.4, -.1, .2], .030, .3); }
  if (H === 'spiky') { for (let i = 0; i < 7; i++) lock(-.95 + i * .32, .8, .10 + R() * .03, [(i - 3) * .16, .8, .35], .027, .7); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) lock(i * .785 + r * .39, .30 + r * .42, .17 + R() * .06, [0, .85, -.14], .042, .7); for (let i = 0; i < 6; i++) lock(Math.PI - 1.2 + i * .48, -.1, .08, [0, -.15, -.3], .028); for (const s of [-1, 0, 1]) lock(s * .35 + .1, .62, .07, [s * .4, -.8, .5], .018); }
  if (H === 'pony') {
    for (let i = 0; i < 9; i++) lock(-1.2 + i * .3, .66, i === 0 || i === 8 ? .13 : .072 + R() * .02, [(i - 4) * .10 + .12, -1, .45], .024, .4); for (let i = 0; i < 8; i++) lock(Math.PI - 1.3 + i * .37, .25, .07, [0, .8, -.3], .026, .3);
    out.push({ color: '#f4c84a', mat: 1, blend: .01, cell: .0134, bones: [B.head, B.tail], prims: [ell([0, 1.475, -.135], [.034, .034, .024])] });
    out.push({ color: L.hair, mat: 2, blend: .02, cell: .0140, bones: [B.tail], prims: [cap([0, 1.475, -.15], [0, 1.44, -.215], .030, .048), cap([0, 1.44, -.215], [0, 1.30, -.255], .048, .036), cap([0, 1.30, -.255], [.012, 1.16, -.225], .036, .004), cap([.02, 1.42, -.225], [.05, 1.21, -.262], .034, .003), cap([-.02, 1.42, -.225], [-.045, 1.24, -.272], .032, .003)] });
  }
  if (ps.length) out.push(base); return out;
}
function bodyParts(L: Look): Part[] {
  const b = L.bulk, out: Part[] = [], sk = L.skin, th = .5 + b * .5;
  // tangan
  const a0 = L.cut === 'singlet' ? 0 : L.cut === 'long' ? .97 : .56; const arm: Prim[] = [cap([.150 + .17 * a0, 1.165 - .17 * a0, 0], [.320, .995, 0], .040 * b - .005 * a0, .033 * th), cap([.320, .995, 0], [.40, .915, 0], .034 * th, .033 * th), cap([.40, .915, 0], [.50, .815, 0], .032 * th, .023)];
  const glove = L.gloves, gs = glove ? 1.28 : 1;
  const hand: Prim[] = [ell([.528, .787, 0], [.030 * gs, .034 * gs, .020 * gs]), cap([.523, .80, .012], [.542, .785, .046], .0115 * gs, .009 * gs), ...[-.017, -.006, .006, .017].map((z, i) => cap([.543, .772, z * 1.15 * gs], [.578 + (i % 3 ? .006 : 0), .732 - (i % 3 ? .006 : 0), z * 1.7 * gs], .0098 * gs, .0082 * gs))];
  const add = (prims: Prim[], o: Omit<Part, 'prims' | 'bones'>, bl: number[], br: number[]) => { out.push({ ...o, prims, bones: bl }); out.push({ ...o, prims: mir(prims), bones: br, cuts: o.cuts?.map(c => ({ n: m(c.n), d: c.d })) }); };
  add(arm, { color: sk, mat: 0, blend: .02, cell: .0165 }, [B.uaL, B.faL], [B.uaR, B.faR]); if (L.cut === 'long') out.splice(0, 2);
  out.push({ prims: [...hand, cap([.50, .815, 0], [.52, .795, 0], .022)], color: glove ? glove[0] : sk, mat: glove ? 1 : 0, blend: .010, cell: .0107, bones: [B.faL] }, { prims: mir([...hand, cap([.50, .815, 0], [.52, .795, 0], .022)]), color: glove ? glove[1] : sk, mat: glove ? 1 : 0, blend: .010, cell: .0107, bones: [B.faR] });
  // kaki dengan betis
  const leg: Prim[] = [cap([.075, .765, 0], [.082, .43, .006], .068 * b, .046 * th), ell([.082, .415, .014], [.043 * th, .046, .044 * th]), cap([.082, .40, .002], [.085, .10, -.004], .040 * th, .027), ell([.084, .31, -.018], [.041 * th, .085, .043 * th])];
  add(leg, { color: sk, mat: 0, blend: .03, cell: .0177 }, [B.thL, B.shL], [B.thR, B.shR]);
  const foot: Prim[] = [cap([.085, .085, -.004], [.085, .045, -.022], .029, .031), cap([.085, .05, -.01], [.090, .030, .085], .031, .026), ...[0, 1, 2, 3, 4].map(i => cap([.068 + i * .0125, .023, .095], [.066 + i * .0145, .017, .137 - i * .0075 - (i === 0 ? .002 : 0)], i ? .0085 : .0125, i ? .0078 : .0125))];
  if (L.feet === 'shoe') { add([cap([.085, .095, -.008], [.085, .05, -.022], .037, .042), cap([.085, .052, -.015], [.089, .040, .105], .043, .038)], { color: L.footColor, trim: { color: '#f7f3e8', d: (_x, y) => Math.min(y - .024, .098 - y) }, mat: 3, blend: .03, cell: .0140, cuts: [{ n: [0, -1, 0], d: -.002 }] }, [B.ftL], [B.ftR]); }
  else {
    add(foot, { color: sk, mat: 0, blend: .013, cell: .0116, cuts: [{ n: [0, -1, 0], d: L.feet === 'sandal' ? -.012 : -.003 }] }, [B.ftL], [B.ftR]);
    if (L.feet === 'sandal') { add([ell([.087, .008, .045], [.043, .3, .108])], { color: L.footColor, trim: { color: '#efe6d2', d: (_x, y) => .009 - y }, mat: 3, blend: .001, cell: .0128, cuts: [{ n: [0, 1, 0], d: .016 }, { n: [0, -1, 0], d: .004 }] }, [B.ftL], [B.ftR]); add([cap([.079, .030, .098], [.052, .052, .030], .0075), cap([.079, .030, .098], [.119, .046, .030], .0075)], { color: L.footColor, mat: 3, blend: .004, cell: .0092 }, [B.ftL], [B.ftR]); }
  }
  // celana / sarung
  if (L.skirt) out.push({ prims: [cap([0, .84, 0], [0, .30, .01], .125 * b, .185 * b)], color: L.shorts, trim: { color: L.shortsTrim, d: (_x, y) => (Math.abs(((y * 11) % 1 + 1) % 1 - .5) - .1) / 11 }, mat: 1, blend: .04, cell: .0201, bones: [B.hips, B.thL, B.thR], cuts: [{ n: [0, -1, 0], d: -.19 }] });
  else {
    const jeans = L.shorts === '#4a5f80'; out.push({ prims: [ell([0, .815, 0], [.128 * b, .085, .096 * b])], color: L.shorts, mat: 1, blend: .02, cell: .0177, bones: [B.hips, B.spine] });
    add([cap([.066, .79, 0], [.093, .50, .012], .083 * b, .092 * th)], { color: L.shorts, trim: { color: L.shortsTrim, d: (x, y, z) => jeans ? y - .512 : Math.min(Math.max(Math.abs(z) - .013, .125 - Math.abs(x)), y - .503) }, mat: 1, blend: .02, cell: .0165, cuts: [{ n: [0, -1, 0], d: -.495 }, { n: [-1, 0, 0], d: .012 }] }, [B.thL, B.hips], [B.thR, B.hips]);
  }
  out.push(...shirtParts(L)); return out;
}
export function torsoPart(L: Look): Part {
  const b = L.bulk, loose = L.cut === 'loose' ? 1.13 : L.cut === 'singlet' ? 1.04 : 1.02, hem = L.cut === 'loose' ? .715 : .752;
  const singlet = L.cut === 'singlet';
  return { mat: 1, blend: .055, cell: .0168, bones: [B.chest, B.spine, B.hips], cuts: [{ n: [0, -1, 0], d: -hem }, { n: [0, .93, .36], d: .93 * 1.212 + .36 * .02 }, ...(singlet ? [{ n: [1, .25, 0] as V3, d: .118 + .25 * 1.16 }, { n: [-1, .25, 0] as V3, d: .118 + .25 * 1.16 }] : [])],
    prims: [ell([0, 1.09, -.004], [.150 * b * loose, .125, .098 * b * loose]), cap([0, 1.0, 0], [0, .74, .004], .108 * b * loose, .124 * b * loose), cap([.10, 1.158, -.004], [-.10, 1.158, -.004], .050 * (.5 + b * .5)), ell([0, .86, .02], [.10 * b * loose, .12, .098 * b * loose * (b > 1.2 ? 1.12 : 1)])],
    color: L.shirt, trim: { color: L.trim, d: (x, y, z) => Math.min(L.cut === 'singlet' ? Math.max(1.02 - y, .107 - Math.abs(x)) : 9, Math.max(1.19 - y, Math.hypot(x, z) - .078), L.print === 'stripes' ? (Math.abs(((x * 13 + .5) % 1 + 1) % 1 - .5) - .17) / 13 : 9) } };
}
function shirtParts(L: Look): Part[] {
  const b = L.bulk, out = [torsoPart(L)]; const sing = L.cut === 'singlet';
  if (sing) { out.push({ prims: [ell([0, 1.10, -.004], [.128 * b, .10, .07 * b]), cap([.125, 1.163, 0], [-.125, 1.163, 0], .040), cap([0, 1.15, 0], [0, 1.22, 0], .055, .05)], color: L.skin, mat: 0, blend: .04, cell: .0177, bones: [B.chest, B.uaL, B.uaR, B.head] }); return out; }
  const long = L.cut === 'long', wide = L.cut === 'loose' ? 1.22 : 1, end = long ? .94 : L.cut === 'loose' ? .92 : .70; // fraksi lengan atas
  const S: V3 = [.118, 1.162, 0], e: V3 = [.150 + .170 * end, 1.165 - .170 * end, 0], n: V3 = [.7071, -.7071, 0];
  const mk = (sgn: number, bones: number[]): Part => { const f = (p: V3): V3 => [p[0] * sgn, p[1], p[2]]; const prims = [cap(f(S), f(e), .058 * (.5 + b * .5) * wide, .060 * (.5 + b * .5) * wide)]; if (long) prims.push(cap(f([.31, 1.005, 0]), f([.495, .82, 0]), .050 * (.5 + b * .5), .034)); const d = long ? .7071 * (.485 - .83) : .7071 * (e[0] - e[1]) + .012; return { prims, color: L.shirt, trim: { color: L.trim, d: (x, y, z) => { const t = (Math.abs(x) - y) * .7071; return Math.min(d - .014 - t, L.trim === '#f0dfc4' ? Math.max(Math.abs(Math.abs(z) - .012) - .0055, 1.0 - y, 1.30 - Math.abs(x) - y) : 9, long ? Math.abs(t + .11) - .02 : 9); } }, mat: 1, blend: .03, cell: .0156, bones, cuts: [{ n: f(n), d }] }; };
  out.push(mk(1, long ? [B.chest, B.uaL, B.faL] : [B.chest, B.uaL]), mk(-1, long ? [B.chest, B.uaR, B.faR] : [B.chest, B.uaR])); return out;
}
// ------------------------------------------------------------------ merge + skin
const hexRgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function segD(x: number, y: number, z: number, i: number) { const a = REST[i], b = TIP[i], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; let t = ((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz); t = Math.min(1, Math.max(0, t)); return Math.hypot(x - a[0] - bx * t, y - a[1] - by * t, z - a[2] - bz * t); }
function toGeo(list: { raw: { pos: number[]; nor: number[]; idx: number[]; uv?: number[] }; part: Part }[]) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], col2: number[] = [], edge: number[] = [], mat: number[] = [], si: number[] = [], sw: number[] = [], idx: number[] = [], uv: number[] = []; let base = 0;
  for (const { raw, part } of list) {
    const n = raw.pos.length / 3; for (let i = 0; i < n; i++) {
      const x = raw.pos[i * 3], y = raw.pos[i * 3 + 1], z = raw.pos[i * 3 + 2]; pos.push(x, y, z); nor.push(raw.nor[i * 3], raw.nor[i * 3 + 1], raw.nor[i * 3 + 2]); col.push(...hexRgb(part.color)); col2.push(...hexRgb(part.trim?.color ?? part.color)); edge.push(part.trim ? part.trim.d(x, y, z) : 9); mat.push(part.mat); uv.push(raw.uv ? raw.uv[i * 2] : 0, raw.uv ? raw.uv[i * 2 + 1] : 0);
      const w = part.bones.map(b => ({ b, w: Math.exp(-segD(x, y, z, b) * 38) })); w.sort((a, b) => b.w - a.w); const s = w.slice(0, 4).reduce((a, q) => a + q.w, 0); for (let k = 0; k < 4; k++) { si.push(w[k]?.b ?? 0); sw.push(w[k] ? w[k].w / s : 0); }
    }
    for (const q of raw.idx) idx.push(q + base); base += n;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('color2', new THREE.Float32BufferAttribute(col2, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(mat, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); return g;
}
export interface BodyGeo { body: THREE.BufferGeometry; face: THREE.BufferGeometry; front: THREE.BufferGeometry | null; back: THREE.BufferGeometry | null }
export function buildBody(L: Look, detail = 1): BodyGeo {
  const head = headPart(L), torso = torsoPart(L); const parts = [head, ...hairParts(L), ...bodyParts(L)];
  const body = toGeo(parts.map(part => ({ part, raw: polygonise({ ...part, cell: part.cell * detail }) })));
  const face = toGeo([{ part: head, raw: project(head, -.0925, .0925, 1.262, 1.462, true, 26, 26, .0022) }]);
  const w = .078 * L.bulk; const front = L.print === 'none' ? null : toGeo([{ part: { ...torso, bones: [B.chest, B.spine] }, raw: project(torso, -w, w, .985, .985 + w * 2, true, 14, 14, .003) }]);
  const back = L.print === 'number' || L.print === 'stripes' ? toGeo([{ part: { ...torso, bones: [B.chest, B.spine] }, raw: project(torso, -w * 1.1, w * 1.1, .95, .95 + w * 2.2, false, 14, 14, .003) }]) : null;
  return { body, face, front, back };
}
