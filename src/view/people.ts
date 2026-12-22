import * as THREE from 'three';
import binUrl from '../assets/people/people.bin?url';
/** Data pemain hasil tools/bake_people.py: tiga mesh per orang (kulit, kain, perlengkapan) dan kerangkanya. */
export interface Person { rest: THREE.Vector3[]; wrist: THREE.Vector3[]; skin: THREE.BufferGeometry; cloth: THREE.BufferGeometry; gear: THREE.BufferGeometry; kit: THREE.Texture; bump: THREE.Texture; gearMap: THREE.Texture; skinMap: THREE.Texture }
type Span = [number, number]; interface M { p: Span; n: Span; u: Span; j: Span; w: Span; i: Span; m?: Span[]; t?: Span } interface Head { id: string; rest: number[][]; wrist: number[][]; m: M[] }
const files = import.meta.glob('../assets/people/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cache = new Map<string, THREE.Texture>();
async function tex(name: string, srgb: boolean) { const had = cache.get(name); if (had) return had; const t = await new THREE.TextureLoader().loadAsync(files[`../assets/people/${name}.webp`]); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; cache.set(name, t); return t; }
/** Isi berkas biner. Data yang tertanam di HTML dibaca langsung, karena sebagian halaman melarang fetch ke data:. */
export async function bytes(u: string): Promise<ArrayBuffer> { if (!u.startsWith('data:')) return (await fetch(u)).arrayBuffer(); const s = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
export const PEOPLE = new Map<string, Person>();
export async function loadPeople(female: (id: string) => boolean) {
  const buf = await new Response(new Blob([await bytes(binUrl)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as Head[], o = 4 + n;
  const geo = (m: M) => {
    const g = new THREE.BufferGeometry(), S = 1 / 16000, xyz = (s: Span) => Float32Array.from(new Int16Array(buf, o + s[0], s[1]), v => v * S);
    g.setAttribute('position', new THREE.BufferAttribute(xyz(m.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o + m.n[0], m.n[1]), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, o + m.u[0], m.u[1]), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o + m.j[0], m.j[1]), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + m.w[0], m.w[1]), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + m.i[0], m.i[1]), 1));
    if (m.m) { g.morphAttributes.position = m.m.map(s => new THREE.BufferAttribute(xyz(s), 3)); g.morphTargetsRelative = true; } if (m.t) g.setAttribute('aTint', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, o + m.t[0], m.t[1])), 1)); return g;
  };
  await Promise.all(head.map(async h => { const V = (a: number[]) => new THREE.Vector3(...a as [number, number, number]); const [kit, bump, gearMap, skinMap] = await Promise.all([tex(h.id + '_kit', false), tex(h.id + '_n', false), tex(h.id + '_gear', true), tex(female(h.id) ? 'skin_female' : 'skin_male', true)]); PEOPLE.set(h.id, { rest: h.rest.map(V), wrist: h.wrist.map(V), skin: geo(h.m[0]), cloth: geo(h.m[1]), gear: geo(h.m[2]), kit, bump, gearMap, skinMap }); }));
}
