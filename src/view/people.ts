import * as THREE from 'three';
import binUrl from '../assets/people/anak.bin?url';
/** Tubuh dan baju anak kampung hasil tools/bake_anak.py. Kepala dan rambut dibuat di kepala.ts. */
export interface Person { rest: THREE.Vector3[]; wrist: THREE.Vector3[]; skin: THREE.BufferGeometry; cloth: THREE.BufferGeometry; fold: THREE.Texture; head: number[]; hem: number }
type Span = [number, number]; interface M { p: Span; n: Span; u: Span; j: Span; w: Span; i: Span; t: Span } interface Head { id: string; rest: number[][]; wrist: number[][]; m: M[]; head: number[]; hem: number }
const files = import.meta.glob('../assets/people/*_kain.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Isi berkas biner. Data yang tertanam di HTML dibaca langsung, karena sebagian halaman melarang fetch ke data:. */
export async function bytes(u: string): Promise<ArrayBuffer> { if (!u.startsWith('data:')) return (await fetch(u)).arrayBuffer(); const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
export const PEOPLE = new Map<string, Person>();
export async function loadPeople() {
  const buf = await new Response(new Blob([await bytes(binUrl)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head[], o = 4 + n;
  const geo = (m: M) => {
    const g = new THREE.BufferGeometry(), S = 1 / 16000;
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(buf, o + m.p[0], m.p[1]), v => v * S), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(buf, o + m.n[0], m.n[1]), v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o + m.u[0], m.u[1]), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + m.j[0], m.j[1]), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + m.w[0], m.w[1]), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + m.i[0], m.i[1]), 1));
    g.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, o + m.t[0], m.t[1])), 1)); return g;
  };
  await Promise.all(head.map(async h => { const V = (a: number[]) => new THREE.Vector3(...a as [number, number, number]); const fold = await new THREE.TextureLoader().loadAsync(files[`../assets/people/${h.id}_kain.webp`]); fold.colorSpace = THREE.NoColorSpace; fold.anisotropy = 4; const cloth = geo(h.m[1]); edges(cloth); PEOPLE.set(h.id, { rest: h.rest.map(V), wrist: h.wrist.map(V), skin: geo(h.m[0]), cloth, fold, head: h.head, hem: h.hem }); }));
}
/** Jarak tiap titik kain ke tepi kerah (x) dan ke tepi lengan, bawah kaus, atau bawah celana (y): dasar untuk garis tepi baju. */
function edges(g: THREE.BufferGeometry) {
  const p = g.attributes.position, k = g.attributes.aKind, ix = g.index!, n = p.count, id = new Int32Array(n), map = new Map<string, number>();
  for (let i = 0; i < n; i++) { const s = `${Math.round(p.getX(i) * 4000)},${Math.round(p.getY(i) * 4000)},${Math.round(p.getZ(i) * 4000)},${k.getX(i)}`; if (!map.has(s)) map.set(s, i); id[i] = map.get(s)!; }
  const cnt = new Map<string, [number, number, number]>(); for (let t = 0; t < ix.count; t += 3) for (let e = 0; e < 3; e++) { const a = id[ix.getX(t + e)], b = id[ix.getX(t + (e + 1) % 3)]; if (a === b) continue; const s = a < b ? `${a},${b}` : `${b},${a}`, c = cnt.get(s); c ? c[2]++ : cnt.set(s, [a, b, 1]); }
  const par = new Int32Array(n).map((_, i) => i), find = (a: number): number => { while (par[a] !== a) a = par[a]; return a; }; const bd: number[] = []; for (const [a, b, c] of cnt.values()) if (c === 1) { par[find(a)] = find(b); bd.push(a, b); }
  const loops = new Map<number, Set<number>>(); for (const a of bd) { const r = find(a); (loops.get(r) ?? loops.set(r, new Set()).get(r)!).add(a); }
  const top: number[][] = [], low: number[][] = []; for (const L of loops.values()) { if (L.size < 10) continue; const v = [...L].map(i => [p.getX(i), p.getY(i), p.getZ(i), k.getX(i)]), m = v.reduce((s, q) => [s[0] + q[0] / v.length, s[1] + q[1] / v.length], [0, 0]); if (v[0][3] > .5 && Math.abs(m[0]) < .03 && m[1] > 1) top.push(...v); else if (!(v[0][3] < .5 && Math.abs(m[0]) < .03)) low.push(...v); }
  const out = new Float32Array(n * 2), near = (i: number, S: number[][]) => { let d = 1; for (const q of S) if (q[3] === k.getX(i)) d = Math.min(d, Math.hypot(p.getX(i) - q[0], p.getY(i) - q[1], p.getZ(i) - q[2])); return d; }; for (let i = 0; i < n; i++) { out[i * 2] = near(i, top); out[i * 2 + 1] = near(i, low); } g.setAttribute('aEdge', new THREE.BufferAttribute(out, 2));
}
