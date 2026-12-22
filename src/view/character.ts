import * as THREE from 'three';
import { toonMaterial } from './toon';
import { PEOPLE, type Person } from './people';
import type { Look } from './looks';
import type { Pose } from './poses';

export type Expr = 'calm' | 'grit' | 'shout' | 'happy' | 'shock' | 'sad' | 'blink' | 'focus';
/** Bobot ekspresi: kedip, mulut terbuka, senyum, alis turun. */
const FACE: Record<Expr, number[]> = { calm: [0, 0, .12, 0], grit: [.25, 0, .15, 1], shout: [.15, .9, .2, .6], happy: [.15, 0, .38, 0], shock: [0, .7, 0, 0], sad: [.35, 0, 0, .3], blink: [1, 0, .12, 0], focus: [.12, .1, 0, .7] };
export const B = { hips: 0, spine: 1, chest: 2, head: 3, uaL: 4, faL: 5, uaR: 6, faR: 7, thL: 8, shL: 9, ftL: 10, thR: 11, shR: 12, ftR: 13, tail: 14 } as const;
const PARENT = [-1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 3];
/** [kaus, aksen, celana] untuk pemain dan kiper tiap tim. */
export const KITS = [[['#c4161f', '#ffffff', '#f1f1ee'], ['#e8b10c', '#20242c', '#20242c']], [['#1450b4', '#ffffff', '#12244c'], ['#1f8a4c', '#ffffff', '#123c26']]];
const tint = (hex: string) => { const c = new THREE.Color(hex), b = new THREE.Color('#d3a98a'); return new THREE.Color(c.r / b.r, c.g / b.g, c.b / b.b); };
const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), S = V(), T = V(), P = V(), D = V(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler();
function frame(out: THREE.Matrix4, dir: THREE.Vector3, bend: THREE.Vector3) { t2.copy(bend).addScaledVector(dir, -bend.dot(dir)); if (t2.lengthSq() < 1e-6) t2.set(.01, 0, 1).addScaledVector(dir, -dir.z); t2.normalize(); t3.crossVectors(dir, t2); return out.makeBasis(dir, t2, t3); }

export class Character {
  root = new THREE.Group(); tilt = new THREE.Group(); bones: THREE.Bone[] = []; skeleton: THREE.Skeleton; expr: Expr = 'calm'; private tail = { x: .15, z: 0, vx: 0, vz: 0 }; private lastPos = V(); private P: Person; private skin: THREE.SkinnedMesh; private u = { uGlow: { value: new THREE.Color(0, 0, 0) }, uTeam: { value: new THREE.Color() }, uTrim: { value: new THREE.Color() }, uShorts: { value: new THREE.Color() } }; private want = [0, 0, 0, 0]; private geos: THREE.BufferGeometry[];
  private limb: { rest: THREE.Matrix4; rest2: THREE.Matrix4; l1: number; l2: number }[] = [];
  constructor(public look: Look, id: string) {
    const D = this.P = PEOPLE.get(id)!, R = D.rest;
    for (let i = 0; i < R.length; i++) { const b = new THREE.Bone(), p = PARENT[i]; b.position.copy(R[i]); if (p >= 0) { b.position.sub(R[p]); this.bones[p].add(b); } this.bones.push(b); }
    this.tilt.add(this.bones[0]); this.root.add(this.tilt); this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.root.scale.setScalar(look.height);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = s.receiveShadow = true; this.root.add(s); return s; }; this.geos = [D.skin, D.cloth, D.gear];
    this.skin = mk(D.skin, this.mat(new THREE.MeshStandardMaterial({ map: D.skinMap, color: tint(look.skin), roughness: .58 }), 'skin'));
    mk(D.cloth, this.mat(new THREE.MeshStandardMaterial({ map: D.kit, normalMap: D.bump, roughness: .82, normalScale: new THREE.Vector2(.42, .42), side: THREE.DoubleSide }), 'cloth')); mk(D.gear, this.mat(new THREE.MeshStandardMaterial({ map: D.gearMap, alphaTest: .42, roughness: .6, side: THREE.DoubleSide }), 'gear'));
    const lim = (a: number, b: number, end: THREE.Vector3, bend: THREE.Vector3) => { const A = R[a], K = R[b]; return { rest: frame(new THREE.Matrix4(), K.clone().sub(A).normalize(), bend).clone().invert(), rest2: frame(new THREE.Matrix4(), end.clone().sub(K).normalize(), bend).clone().invert(), l1: K.distanceTo(A), l2: end.distanceTo(K) }; }; const bk = new THREE.Vector3(0, 0, -1), fw = new THREE.Vector3(0, 0, 1);
    this.limb = [lim(B.uaL, B.faL, D.wrist[0], bk), lim(B.uaR, B.faR, D.wrist[1], bk), lim(B.thL, B.shL, R[B.ftL], fw), lim(B.thR, B.shR, R[B.ftR], fw)]; this.kit(0, false);
  }
  /** Warna seragam: kaus dan kaus kaki warna tim, celana dan aksen kontras. */
  kit(team: number, keeper: boolean) { const c = KITS[team][keeper ? 1 : 0]; this.colors(c[0], c[1], c[2]); }
  colors(shirt: string, trim: string, shorts: string) { this.u.uTeam.value.set(shirt); this.u.uTrim.value.set(trim); this.u.uShorts.value.set(shorts); }
  private mat(m: THREE.MeshStandardMaterial, kind: 'skin' | 'cloth' | 'gear') {
    m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u);
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uGlow,uTeam,uTrim,uShorts;' + (kind === 'gear' ? 'varying float vT;' : '') + 'void main() {').replace('#include <opaque_fragment>', `{ float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.); ${kind === 'skin' ? 'outgoingLight+=diffuseColor.rgb*vec3(.30,.09,.04)*fr*.5;' : ''} outgoingLight+=uGlow*(.05+fr*1.5); }\n#include <opaque_fragment>`);
      if (kind === 'cloth') s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec3 k=texture2D(map,vMapUv).rgb; diffuseColor.rgb=mix(mix(uShorts,uTeam,smoothstep(.3,.7,k.g)),uTrim,smoothstep(.3,.7,k.b))*(k.r*k.r*1.35);');
      if (kind === 'gear') { s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aTint; varying float vT; void main() { vT=aTint;'); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if(vT>.5&&vT<1.5) diffuseColor.rgb*=uTeam*1.15; else if(vT>1.5&&vT<2.5) diffuseColor.rgb*=mix(uTrim,vec3(1.),.4);'); }
    }; m.customProgramCacheKey = () => 'org-' + kind; return m;
  }
  face(e: Expr) { this.expr = e; this.want = FACE[e]; }
  glow(c: THREE.Color | null, k = 1) { const g = this.u.uGlow.value; c ? g.copy(c).multiplyScalar(k * 1.6) : g.setRGB(0, 0, 0); }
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
    const mi = this.skin.morphTargetInfluences!, mk = 1 - Math.exp(-dt * 26); for (let i = 0; i < 4; i++) mi[i] += (this.want[i] - mi[i]) * mk;
    // kuncir berayun
    const t = this.tail, vel = t1.copy(this.root.position).sub(this.lastPos); this.lastPos.copy(this.root.position); vel.applyAxisAngle(UP, -this.root.rotation.y); const d = Math.min(dt, .033) || .016; const wantX = Math.min(1.2, .1 + vel.z / d * .11 + Math.max(0, -p.hy + .78) * 2); t.vx += ((wantX - t.x) * 90 - t.vx * 9) * d; t.x += t.vx * d; t.vz += ((-vel.x / d * .12 + p.hry * .4 - t.z) * 90 - t.vz * 8) * d; t.z += t.vz * d; b[B.tail].rotation.set(THREE.MathUtils.clamp(t.x, -.4, 1.5), 0, THREE.MathUtils.clamp(t.z, -.9, .9));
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
