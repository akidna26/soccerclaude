import * as THREE from 'three';
import { B, PARENT, REST, buildBody, type BodyGeo } from './body';
import { exprOffset, faceTexture, printTexture, type Expr } from './faces';
import { outlineMaterial, toonMaterial } from './toon';
import type { Look } from './looks';
import type { Pose } from './poses';

const cache = new Map<Look, BodyGeo>();
const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), t1 = V(), t2 = V(), t3 = V(), S = V(), T = V(), P = V(), D = V(), mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), eu = new THREE.Euler();
function frame(out: THREE.Matrix4, dir: THREE.Vector3, bend: THREE.Vector3) { t2.copy(bend).addScaledVector(dir, -bend.dot(dir)); if (t2.lengthSq() < 1e-6) t2.set(.01, 0, 1).addScaledVector(dir, -dir.z); t2.normalize(); t3.crossVectors(dir, t2); return out.makeBasis(dir, t2, t3); }

export class Character {
  root = new THREE.Group(); tilt = new THREE.Group(); bones: THREE.Bone[] = []; mats: THREE.ShaderMaterial[] = []; skeleton: THREE.Skeleton; faceMat: THREE.ShaderMaterial; geo: BodyGeo; outline: THREE.SkinnedMesh; body: THREE.SkinnedMesh; expr: Expr = 'calm'; private tail = { x: .15, z: 0, vx: 0, vz: 0 }; private lastPos = V();
  private limb: { rest: THREE.Matrix4; l1: number; l2: number }[] = [];
  constructor(public look: Look, seed = 1, outline = true, detail = 1) {
    this.geo = cache.get(look) ?? buildBody(look, detail); cache.set(look, this.geo);
    for (let i = 0; i < REST.length; i++) { const b = new THREE.Bone(), p = PARENT[i]; b.position.set(...REST[i]); if (p >= 0) { b.position.sub(t1.set(...REST[p])); this.bones[p].add(b); } this.bones.push(b); }
    this.tilt.add(this.bones[0]); this.root.add(this.tilt); this.root.scale.setScalar(look.height); this.root.updateMatrixWorld(true);
    const rs = this.root.scale.clone(); this.root.scale.setScalar(1); this.root.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones); this.root.scale.copy(rs);
    const mk = (g: THREE.BufferGeometry, m: THREE.Material) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; this.root.add(s); return s; };
    const bm = toonMaterial({ seed }); this.body = mk(this.geo.body, bm); this.body.castShadow = true; this.mats.push(bm);
    this.outline = mk(this.geo.body, outlineMaterial()); this.outline.visible = outline;
    this.faceMat = toonMaterial({ map: faceTexture(look), seed }); this.faceMat.uniforms.uRep.value.set(.25, .5); mk(this.geo.face, this.faceMat).renderOrder = 2; this.mats.push(this.faceMat);
    for (const [g, back] of [[this.geo.front, false], [this.geo.back, true]] as const) { const t = g && printTexture(look, back); if (g && t) { const m = toonMaterial({ map: t, seed }); this.mats.push(m); mk(g, m).renderOrder = 2; } }
    const lim = (a: number, b: number, end: THREE.Vector3, bend: THREE.Vector3) => { const A = t1.set(...REST[a]).clone(), K = new THREE.Vector3(...REST[b]); return { rest: frame(new THREE.Matrix4(), K.clone().sub(A).normalize(), bend).clone().invert(), l1: K.distanceTo(A), l2: end.distanceTo(K) }; };
    this.limb = [lim(B.uaL, B.faL, new THREE.Vector3(.515, .80, 0), new THREE.Vector3(0, 0, -1)), lim(B.uaR, B.faR, new THREE.Vector3(-.515, .80, 0), new THREE.Vector3(0, 0, -1)), lim(B.thL, B.shL, new THREE.Vector3(...REST[B.ftL]), new THREE.Vector3(0, 0, 1)), lim(B.thR, B.shR, new THREE.Vector3(...REST[B.ftR]), new THREE.Vector3(0, 0, 1))];
    this.bones[B.head].scale.setScalar(1.13); this.face('calm');
  }
  face(e: Expr) { this.expr = e; exprOffset(e, this.faceMat.uniforms.uOff.value); }
  glow(c: THREE.Color | null, k = 1) { for (const m of this.mats) c ? m.uniforms.uGlow.value.copy(c).multiplyScalar(k) : m.uniforms.uGlow.value.setRGB(0, 0, 0); }
  shade(v: number) { for (const m of this.mats) m.uniforms.uShade.value += (v - m.uniforms.uShade.value) * .15; }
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
    const t = this.tail, vel = t1.copy(this.root.position).sub(this.lastPos); this.lastPos.copy(this.root.position); vel.applyAxisAngle(UP, -this.root.rotation.y); const d = Math.min(dt, .033) || .016; const wantX = Math.min(1.2, .1 + vel.z / d * .11 + Math.max(0, -p.hy + .78) * 2); t.vx += ((wantX - t.x) * 90 - t.vx * 9) * d; t.x += t.vx * d; t.vz += ((-vel.x / d * .12 + p.hry * .4 - t.z) * 90 - t.vz * 8) * d; t.z += t.vz * d; b[B.tail].rotation.set(THREE.MathUtils.clamp(t.x, -.4, 1.5), 0, THREE.MathUtils.clamp(t.z, -.9, .9));
  }
  private ik(k: number, a: number, f: number, parentQ: THREE.Quaternion, pole: THREE.Vector3) {
    const L = this.limb[k], b = this.bones; D.copy(T).sub(S); let d = D.length(); const max = (L.l1 + L.l2) * .998; if (d < .06) { D.set(0, -.06, 0); d = .06; } D.divideScalar(d); d = Math.min(d, max);
    const c = THREE.MathUtils.clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1), s = Math.sqrt(1 - c * c); const bend = pole.addScaledVector(D, -pole.dot(D)).normalize().clone(), dir = D.clone();
    const u = dir.clone().multiplyScalar(c).addScaledVector(bend, s), K = u.clone().multiplyScalar(L.l1), v = dir.clone().multiplyScalar(d).sub(K).normalize(); const pq = parentQ.clone().invert();
    q1.setFromRotationMatrix(frame(mB, u, bend).multiply(L.rest)); b[a].quaternion.copy(pq).multiply(q1); q2.setFromRotationMatrix(frame(mB, v, bend).multiply(L.rest)); b[f].quaternion.copy(q1.invert()).multiply(q2);
  }
  ghost(color: string) { // bayangan: skeleton salinan dengan geometri yang sama
    const bones = this.bones.map(() => new THREE.Bone()); const sk = new THREE.Skeleton(bones, this.skeleton.boneInverses); const m = toonMaterial({ ghost: color }), mesh = new THREE.SkinnedMesh(this.geo.body, m); mesh.bind(sk, new THREE.Matrix4()); mesh.frustumCulled = false; mesh.visible = false; bones.forEach(b => { b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; });
    return { mesh, mat: m, stamp: () => { this.bones.forEach((b, i) => bones[i].matrixWorld.copy(b.matrixWorld)); mesh.visible = true; } };
  }
}
