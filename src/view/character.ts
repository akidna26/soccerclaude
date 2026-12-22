import * as THREE from 'three';
import { outlineMaterial, srgb, toonMaterial } from './toon';
import { exprOffset, faceTexture, printTexture, type Expr } from './faces';
import { Bag, buildHead, sandals } from './kepala';
import { PEOPLE } from './people';
import type { Look } from './looks';
import type { Pose } from './poses';

export type { Expr };
export const B = { hips: 0, spine: 1, chest: 2, head: 3, uaL: 4, faL: 5, uaR: 6, faR: 7, thL: 8, shL: 9, ftL: 10, thR: 11, shR: 12, ftR: 13, tail: 14 } as const;
const PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 3];
const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), S = V(), T = V(), P = V(), D = V(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler();
function frame(out: THREE.Matrix4, dir: THREE.Vector3, bend: THREE.Vector3) { t2.copy(bend).addScaledVector(dir, -bend.dot(dir)); if (t2.lengthSq() < 1e-6) t2.set(.01, 0, 1).addScaledVector(dir, -dir.z); t2.normalize(); t3.crossVectors(dir, t2); return out.makeBasis(dir, t2, t3); }

/** Kepala sedikit lebih besar dari anatomi asli supaya ekspresi terbaca dari kamera pertandingan. */
const HEAD_SCALE = 1.40;
/** Sarung atau rok panjang: kain bawah diganti selongsong dari pinggang ke betis. */
function skirt(g: THREE.BufferGeometry, R: THREE.Vector3[]) {
  const b = new Bag(), h = R[B.hips].y, n = 28; b.grid(8, n, (r, c) => { const a = c * 6.28318, y = h + .10 - r * (h - .06), w = .125 + .075 * Math.min(1, r * 2.2) + .02 * r + .006 * Math.sin(a * 7) * r; return { p: [Math.sin(a) * w * 1.12, y, Math.cos(a) * w + R[B.hips].z], uv: [.5, .5], k: 0, b: 0 }; }, true); const s = b.geometry([0, 0, 0], 1);
  const k = g.attributes.aKind, ix = g.index!, keep: number[] = []; for (let i = 0; i < ix.count; i++) if (k.getX(ix.getX(i - i % 3)) > .5) keep.push(ix.getX(i)); const o = g.attributes.position.count, out = new THREE.BufferGeometry(), sn = s.attributes.position.count;
  const cat = (name: string, size: number, norm = false) => { const a = g.attributes[name], q = s.attributes[name], f = new Float32Array((o + sn) * size); for (let i = 0; i < o; i++) for (let e = 0; e < size; e++) f[i * size + e] = a.getComponent(i, e); for (let i = 0; i < sn; i++) for (let e = 0; e < size; e++) f[(o + i) * size + e] = q ? q.getComponent(i, e) : 1; return new THREE.BufferAttribute(name === 'skinIndex' ? Uint8Array.from(f) : f, size, norm); };
  for (const [m, z] of [['position', 3], ['normal', 3], ['uv', 2], ['skinIndex', 4], ['skinWeight', 4], ['aKind', 1], ['aEdge', 2]] as const) out.setAttribute(m, cat(m, z)); out.setIndex([...keep, ...Array.from(s.index!.array, v => v + o)]); return out;
}

export class Character {
  root = new THREE.Group(); tilt = new THREE.Group(); bones: THREE.Bone[] = []; skeleton: THREE.Skeleton; expr: Expr = 'calm'; private tail = { x: .15, z: 0, vx: 0, vz: 0 }; private lastPos = V(); private u: Record<string, THREE.IUniform>; private geos: THREE.BufferGeometry[];
  private limb: { rest: THREE.Matrix4; rest2: THREE.Matrix4; l1: number; l2: number }[] = [];
  /** `id` memilih tubuh dan baju dari PEOPLE; `look` memberi warna, rambut, wajah, dan motif. */
  constructor(public look: Look, id: string, low = false) {
    const D = PEOPLE.get(id)!, R = D.rest, L = look, H = D.head, hs = H[3] * HEAD_SCALE, blank = new THREE.Texture();
    for (let i = 0; i < R.length; i++) { const b = new THREE.Bone(), p = PARENT[i]; b.position.copy(R[i]); if (p >= 0) { b.position.sub(R[p]); this.bones[p].add(b); } this.bones.push(b); }
    this.tilt.add(this.bones[0]); this.root.add(this.tilt); this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.root.scale.setScalar(L.height);
    const chest = R[B.chest].y + .10, design = { tee: 1, loose: 2, singlet: 0, long: 0, jersey: 3 }[L.cut];
    this.u = { uGlow: { value: new THREE.Vector3() }, uSkin: { value: srgb(L.skin) }, uHair: { value: srgb(L.hair) }, uShirt: { value: srgb(L.shirt) }, uTrim: { value: srgb(L.trim) }, uShorts: { value: srgb(L.shorts) }, uShortsT: { value: srgb(L.shortsTrim) }, uFoot: { value: srgb(L.footColor) }, uGlove: { value: srgb(L.gloves?.[0] ?? '#ffffff') }, uSeed: { value: L.num }, uHem: { value: D.hem }, uNeck: { value: R[B.head].y }, uShX: { value: R[B.uaL].x }, uCut: { value: L.cut === 'singlet' ? 0 : 1 }, uDesign: { value: design }, uHeadY: { value: H[1] }, uMud: { value: L.num ? L.feet === 'shoe' ? .55 : 1 : .15 }, uBuzz: { value: L.hairStyle === 'buzz' ? 1 : 0 }, uFringe: { value: { messy: .85, bowl: .85, pony: .7 }[L.hairStyle as string] ?? 0 }, uFace: { value: faceTexture(L, low) }, uFold: { value: D.fold }, uPrint: { value: printTexture(L, false) ?? blank }, uPrintB: { value: printTexture(L, true) ?? blank }, uExpr: { value: new THREE.Vector2(0, 1) }, uChest: { value: new THREE.Vector4(0, chest, R[B.uaL].z, .235) } };
    const head = buildHead(L, low).geometry([H[0], H[1] + hs * .03, H[2]], hs); this.geos = [D.skin, D.cloth, head]; if (L.feet === 'sandal') this.geos.push(sandals(D.skin).geometry([0, 0, 0], 1)); if (L.skirt) this.geos[1] = skirt(D.cloth, R);
    this.geos.forEach((g, i) => { const kind = i === 1 ? 'cloth' : i === 2 ? 'head' : 'body'; for (const m of [toonMaterial({ kind, uniforms: this.u }), outlineMaterial(kind === 'cloth', this.u)]) { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = m.side !== THREE.BackSide; this.root.add(s); } });
    const lim = (a: number, b: number, end: THREE.Vector3, bend: THREE.Vector3) => { const A = R[a], K = R[b]; return { rest: frame(new THREE.Matrix4(), K.clone().sub(A).normalize(), bend).clone().invert(), rest2: frame(new THREE.Matrix4(), end.clone().sub(K).normalize(), bend).clone().invert(), l1: K.distanceTo(A), l2: end.distanceTo(K) }; }; const bk = new THREE.Vector3(0, 0, -1), fw = new THREE.Vector3(0, 0, 1);
    this.limb = [lim(B.uaL, B.faL, D.wrist[0], bk), lim(B.uaR, B.faR, D.wrist[1], bk), lim(B.thL, B.shL, R[B.ftL], fw), lim(B.thR, B.shR, R[B.ftR], fw)];
  }
  face(e: Expr) { this.expr = e; exprOffset(e, this.u.uExpr.value); }
  glow(c: THREE.Color | null, k = 1) { const g = this.u.uGlow.value as THREE.Vector3; c ? g.set(c.r, c.g, c.b).multiplyScalar(k) : g.set(0, 0, 0); }
  /** Pose → tulang: FK untuk badan, IK dua ruas untuk tangan dan kaki. Semua target dalam ruang karakter. */
  apply(p: Pose, dt: number) {
    const b = this.bones; this.tilt.position.set(p.ox, p.oy, p.oz); this.tilt.rotation.set(p.tx, 0, p.tz);
    const h = b[B.hips]; h.position.set(p.hx, p.hy, p.hz); h.rotation.set(p.hrx, p.hry, p.hrz, 'YXZ'); b[B.spine].rotation.set(p.srx, p.sry, p.srz, 'YXZ'); b[B.chest].rotation.set(p.srx * .7, p.sry * 1.1, p.srz * .8, 'YXZ'); b[B.head].rotation.set(p.nrx, p.nry, p.nrz, 'YXZ');
    for (const i of [B.hips, B.spine, B.chest]) b[i].updateMatrix(); const mh = mA.copy(b[B.hips].matrix); const hq = new THREE.Quaternion().setFromRotationMatrix(mh); const mc = mh.clone().multiply(b[B.spine].matrix).multiply(b[B.chest].matrix), cq = new THREE.Quaternion().setFromRotationMatrix(mc);
    // target tangan relatif bahu dalam ruang dada
    const arm = (k: number, a: number, f: number, x: number, y: number, z: number, side: number, el: number) => { S.copy(b[a].position).applyMatrix4(mc); T.set(x, y, z).applyQuaternion(cq).add(S); P.set(side * (.35 + el), -.25 + el * .4, -1).applyQuaternion(cq); this.ik(k, a, f, cq, P); };
    arm(0, B.uaL, B.faL, p.lx, p.ly, p.lz, 1, p.el); arm(1, B.uaR, B.faR, p.rx, p.ry, p.rz, -1, p.er);
    const leg = (k: number, a: number, f: number, ft: number, x: number, y: number, z: number, side: number, pitch: number, yaw: number) => { S.copy(b[a].position).applyMatrix4(mh); T.set(x, y, z); P.set(side * .18 + Math.sin(p.hry) * .6, .15, 1); this.ik(k, a, f, hq, P); q1.copy(hq).multiply(b[a].quaternion).multiply(b[f].quaternion).invert(); b[ft].quaternion.copy(q1).multiply(q2.setFromEuler(eu.set(pitch, yaw + side * .12, 0, 'YXZ'))); };
    leg(2, B.thL, B.shL, B.ftL, p.flx, p.fly, p.flz, 1, p.fpl, p.hry * .6); leg(3, B.thR, B.shR, B.ftR, p.frx, p.fry, p.frz, -1, p.fpr, p.hry * .6);
    // kuncir berayun
    const t = this.tail, vel = t1.copy(this.root.position).sub(this.lastPos); this.lastPos.copy(this.root.position); if (vel.lengthSq() > .5) vel.set(0, 0, 0); vel.applyAxisAngle(UP, -this.root.rotation.y); const d = Math.min(dt, .033) || .016; const wantX = Math.min(1.2, .1 + vel.z / d * .11 + Math.max(0, -p.hy + .78) * 2); t.vx += ((wantX - t.x) * 90 - t.vx * 9) * d; t.x += t.vx * d; t.vz += ((-vel.x / d * .12 + p.hry * .4 - t.z) * 90 - t.vz * 8) * d; t.z += t.vz * d; b[B.tail].rotation.set(THREE.MathUtils.clamp(t.x, -.4, 1.5), 0, THREE.MathUtils.clamp(t.z, -.9, .9));
  }
  private ik(k: number, a: number, f: number, parentQ: THREE.Quaternion, pole: THREE.Vector3) {
    const L = this.limb[k], b = this.bones; D.copy(T).sub(S); let d = D.length(); const max = (L.l1 + L.l2) * .998; if (d < .06) { D.set(0, -.06, 0); d = .06; } D.divideScalar(d); d = Math.min(d, max);
    const c = THREE.MathUtils.clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), s = Math.sqrt(1 - c * c); const bend = pole.addScaledVector(D, -pole.dot(D)).normalize().clone(), dir = D.clone();
    const u = dir.clone().multiplyScalar(c).addScaledVector(bend, s), K = u.clone().multiplyScalar(L.l1), v = dir.clone().multiplyScalar(d).sub(K).normalize(); const pq = parentQ.clone().invert();
    q1.setFromRotationMatrix(frame(mB, u, bend).multiply(L.rest)); b[a].quaternion.copy(pq).multiply(q1); q2.setFromRotationMatrix(frame(mB, v, bend).multiply(L.rest2)); b[f].quaternion.copy(q1.invert()).multiply(q2);
  }
  ghost(color: string) { // bayangan: skeleton salinan dengan geometri yang sama
    const bones = this.bones.map(() => new THREE.Bone()), sk = new THREE.Skeleton(bones, this.skeleton.boneInverses), m = toonMaterial({ ghost: color }), mesh = new THREE.Group(); for (const g of this.geos) { const q = new THREE.SkinnedMesh(g, m); q.bind(sk, new THREE.Matrix4()); q.frustumCulled = false; mesh.add(q); } mesh.visible = false; bones.forEach(b => { b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; });
    return { mesh, mat: m, stamp: () => { this.bones.forEach((b, i) => bones[i].matrixWorld.copy(b.matrixWorld)); mesh.visible = true; } };
  }
}
