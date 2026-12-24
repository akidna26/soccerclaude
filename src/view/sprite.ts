import * as THREE from 'three';
import type { CharId } from '../sim/types';
import metaJson from '../assets/sprite/sprite.json';
import { Rangka, type RangkaData } from './rangka';
import { BONEKA_VERT, Boneka, type Gerak } from './boneka';

/** Bingkai atlas: u, v, lebar, tinggi (pecahan atlas), lalu pusat badan, tinggi pijakan, lebar, tinggi (meter). */
type Frame = [number, number, number, number, number, number, number, number];
export type Pose2D = 'ancang' | 'tendang' | 'ayun' | 'sliding' | 'hadang' | 'jatuh' | 'sorak' | 'terbang' | 'peluk' | 'siap' | 'siapb' | 'sorak2' | `l${number}` | `b${number}`;
const META = metaJson as unknown as Record<string, { w: number; h: number; f: Record<string, Frame>; j?: number[][]; r?: RangkaData }>;
const URLS = import.meta.glob('../assets/sprite/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const url = (n: string) => URLS[`../assets/sprite/${n}.webp`];
const TEX = new Map<string, THREE.Texture>();
export async function loadSprites() {
  await Promise.all(Object.keys(META).map(async id => { const t = await new THREE.TextureLoader().loadAsync(url(id)); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; TEX.set(id, t); }));
}
export const portraitUrl = (id: CharId, k: 'calm' | 'jurus') => url(id + (k === 'jurus' ? '_jurus' : '_muka'));
/** Tinggi badan dalam gim terhadap gambar aslinya, dan lebar badan. */
const SIZE: Record<CharId, [number, number]> = { bima: [1.14, 1.0], ucup: [1.05, .96], adit: [1.11, .98], rara: [1.09, .97], jabrik: [1.15, 1.0], danu: [1.15, 1.16] };

const VERT = `uniform vec4 uRect,uRect2,uBox,uBox2; uniform vec3 uXf; uniform float uFlip,uPush; varying vec2 vU,vU2; varying vec4 vL; varying float vY,vS;
void main(){ vS=1.; vec2 q=position.xy+.5; // papan menutupi dua gambar sekaligus supaya bisa dilebur
 vec2 lo=min(vec2(-uBox.x,uBox.y-uBox.w),vec2(-uBox2.x,uBox2.y-uBox2.w)),hi=max(vec2(uBox.z-uBox.x,uBox.y),vec2(uBox2.z-uBox2.x,uBox2.y)),m=mix(lo,hi,q);
 vL=vec4((m.x+uBox.x)/uBox.z,(uBox.y-m.y)/uBox.w,(m.x+uBox2.x)/uBox2.z,(uBox2.y-m.y)/uBox2.w); vU=vec2(uRect.x+uRect.z*vL.x,1.-(uRect.y+uRect.w*vL.y)); vU2=vec2(uRect2.x+uRect2.z*vL.z,1.-(uRect2.y+uRect2.w*vL.w)); vY=1.-vL.y;
 vec2 p=vec2(m.x*uFlip*uXf.y,m.y*uXf.z); float s=sin(uXf.x),c=cos(uXf.x); p.y-=.55; p=vec2(c*p.x-s*p.y,s*p.x+c*p.y); p.y+=.55;
 vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
 vec3 w=(modelMatrix*vec4(0.,0.,0.,1.)).xyz+R*p.x+U*p.y; w+=normalize(cameraPosition-w)*uPush; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const FRAG = `uniform sampler2D map; uniform vec2 uTexel; uniform vec3 uGlow; uniform float uGlowK,uAlpha,uGhost,uMix; varying vec2 vU,vU2; varying vec4 vL; varying float vY,vS;
float dalam(vec2 l){ vec2 s=step(vec2(0.),l)*step(l,vec2(1.)); return s.x*s.y; }
void main(){ vec4 t=texture2D(map,vU); t.a*=dalam(vL.xy); if(uMix>0.){ vec4 b=texture2D(map,vU2); b.a*=dalam(vL.zw); /* gambar baru muncul di atas dulu, baru yang lama memudar: badan selalu padat */ b.a*=min(1.,uMix*2.); t.a*=min(1.,2.-uMix*2.); float a=b.a+t.a*(1.-b.a); t=vec4((b.rgb*b.a+t.rgb*t.a*(1.-b.a))/max(a,.001),a); } if(t.a<.06) discard; vec3 c=t.rgb;
 if(uGhost>.5){ gl_FragColor=vec4(mix(uGlow,c,.25),t.a*uAlpha); return; }
 c=mix(c,c*vec3(1.05,1.,.92),.6); c*=mix(.90,1.03,smoothstep(0.,.5,vY))*mix(vec3(.78,.74,.92),vec3(1.),smoothstep(.7,1.,vS))*mix(.86,1.,vS);
 if(uGlowK>.0){ float m=1.; for(int i=0;i<8;i++){ float a=float(i)*.7854; m=min(m,texture2D(map,vU+vec2(cos(a),sin(a))*uTexel*5.).a); } c=mix(c,uGlow,(1.-m)*min(1.,uGlowK*3.)); c+=uGlow*uGlowK*.35; }
 gl_FragColor=vec4(c,t.a*uAlpha); }`;
const QUAD = new THREE.PlaneGeometry(1, 1);
// Bayangan: papan yang menghadap matahari, supaya siluet utuh jatuh di tanah.
const SR = new THREE.Vector3(7, 0, -9).normalize();

/** Pemain sebagai gambar anime 2D yang selalu menghadap kamera. */
export class Sprite {
  root = new THREE.Group(); frame: Pose2D | 'boneka' = 'sorak'; flip = 1; private u: Record<string, THREE.IUniform>; private sh: THREE.Mesh; private F: Record<string, Frame>; private k: [number, number]; private lit = -1; private B: Boneka | Rangka; /** Punya gambar khusus untuk lari dan berdiri dari belakang. */ readonly punggung: boolean; private quad: THREE.Mesh; private bm!: THREE.Mesh; private bs!: THREE.Mesh; private sp!: Float32Array;
  constructor(public id: CharId) {
    const map = TEX.get(id)!, M = META[id]; this.F = M.f; this.k = SIZE[id];
    this.u = { map: { value: map }, uTexel: { value: new THREE.Vector2(1 / M.w, 1 / M.h) }, uRect: { value: new THREE.Vector4() }, uBox: { value: new THREE.Vector4() }, uXf: { value: new THREE.Vector3(0, 1, 1) }, uFlip: { value: 1 }, uPush: { value: .14 }, uGlow: { value: new THREE.Color(0, 0, 0) }, uGlowK: { value: 0 }, uAlpha: { value: 1 }, uGhost: { value: 0 }, uMix: { value: 0 }, uRect2: { value: new THREE.Vector4() }, uBox2: { value: new THREE.Vector4() } };
    const m = new THREE.Mesh(QUAD, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide })); m.frustumCulled = false; this.root.add(m); this.quad = m;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(8), 2)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(12).fill(.5), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.sh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, alphaTest: .5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); this.sh.castShadow = true; this.sh.frustumCulled = false; this.root.add(this.sh);
    this.punggung = 'b0' in M.f;
    const B = this.B = M.r ? new Rangka(M.f, M.r) : new Boneka(M.f, M.j!), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(B.pos, 3).setUsage(THREE.DynamicDrawUsage)); bg.setAttribute('uv', new THREE.BufferAttribute(B.uv, 2)); bg.setAttribute('aS', new THREE.BufferAttribute(B.shade, 1)); bg.setIndex(B.index);
    this.bm = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: BONEKA_VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide })); this.bm.frustumCulled = false;
    this.sp = new Float32Array(B.pos.length); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('uv', bg.attributes.uv); sg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.pos.length).fill(.5), 3)); sg.setIndex(B.index); this.bs = new THREE.Mesh(sg, this.sh.material); this.bs.castShadow = true; this.bs.frustumCulled = false; this.root.add(this.bm, this.bs); this.show('sorak', 1, 0, 1, 1);
  }
  has(f: string) { return f in this.F; }
  private pakai(b: boolean) { this.bm.visible = this.bs.visible = b; this.quad.visible = this.sh.visible = !b; }
  /** Boneka bersendi untuk hampir semua gerak dalam laga. */
  pose(g: Gerak, flip: number, sx: number) {
    const B = this.B, n = B instanceof Rangka ? 1.02 : .97, X = sx * this.k[0] * this.k[1] * n, Y = this.k[0] * n, P = B.pos, Q = this.sp; this.pakai(true); this.frame = 'boneka'; this.u.uMix.value = 0; this.flip = flip; B.susun(g); this.u.uXf.value.set(0, X, Y); this.u.uFlip.value = flip;
    for (let i = 0; i < P.length; i += 3) { const x = P[i] * flip * X; Q[i] = SR.x * x; Q[i + 1] = Math.max(0, P[i + 1] * Y); Q[i + 2] = SR.z * x; } this.bm.geometry.attributes.position.needsUpdate = this.bs.geometry.attributes.position.needsUpdate = true;
  }
  /** Gambar kunci utuh. rot = kemiringan (radian), sx/sy = regang-gepeng, f2/mix = gambar berikutnya yang mulai dilebur. */
  show(f: Pose2D, flip: number, rot: number, sx: number, sy: number, f2: Pose2D = f, mix = 0) {
    const q = this.F[f] ?? this.F.sorak, u = this.u, X = sx * this.k[0] * this.k[1], Y = sy * this.k[0]; this.pakai(false); this.frame = f; this.flip = flip; u.uRect.value.set(q[0], q[1], q[2], q[3]); u.uBox.value.set(q[4], q[5], q[6], q[7]); { const r = this.F[f2] ?? q; u.uRect2.value.set(r[0], r[1], r[2], r[3]); u.uBox2.value.set(r[4], r[5], r[6], r[7]); u.uMix.value = mix; } u.uXf.value.set(rot, X, Y); u.uFlip.value = flip;
    const P = this.sh.geometry.attributes.position as THREE.BufferAttribute, T = this.sh.geometry.attributes.uv as THREE.BufferAttribute, s = Math.sin(rot), c = Math.cos(rot);
    for (let i = 0; i < 4; i++) { const a = i & 1, b = i >> 1; let x = (a * q[6] - q[4]) * flip * X, y = (q[5] - (1 - b) * q[7]) * Y - .55; [x, y] = [c * x - s * y, s * x + c * y + .55]; P.setXYZ(i, SR.x * x, Math.max(0, y), SR.z * x); T.setXY(i, q[0] + q[2] * a, 1 - (q[1] + q[3] * (1 - b))); } P.needsUpdate = T.needsUpdate = true;
  }
  glow(c: THREE.Color | null, k = 0) { if (!c && this.lit === 0) return; this.lit = c ? k : 0; this.u.uGlowK.value = c ? k : 0; if (c) this.u.uGlow.value.copy(c); }
  /** Bayangan gerak untuk Gocek Bayangan. */
  ghost(color: string) {
    const u: Record<string, THREE.IUniform> = {}; for (const [k, v] of Object.entries(this.u)) u[k] = { value: v.value?.clone && !(v.value instanceof THREE.Texture) ? v.value.clone() : v.value }; u.uGhost.value = 1; u.uGlow.value.setStyle(color, THREE.LinearSRGBColorSpace); u.uPush.value = 0;
    const g = this.bm.geometry.clone(), mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: BONEKA_VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })); mesh.frustumCulled = false; mesh.visible = false;
    return { mesh, alpha: u.uAlpha, stamp: () => { if (this.frame !== 'boneka') return; mesh.visible = true; mesh.position.copy(this.root.position); (g.attributes.position.array as Float32Array).set(this.B.pos); g.attributes.position.needsUpdate = true; u.uXf.value.copy(this.u.uXf.value); u.uFlip.value = this.u.uFlip.value; } };
  }
}
