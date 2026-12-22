import * as THREE from 'three';
import groundUrl from '../assets/ground.webp';
import backdropUrl from '../assets/backdrop.webp';
import { PAINT, unproject } from './paintcam';
import { PITCH } from '../sim/data';
import { Character } from './character';
import { WARGA } from './looks';
import { basePose, blend, cheer, idle, type Pose } from './poses';
import { ell, cap, polygonise, type Part } from './sdf';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const load = (u: string) => new Promise<THREE.Texture>((res, rej) => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej));

export class World {
  scene = new THREE.Scene(); sun: THREE.DirectionalLight; sandals: { g: THREE.Group; x: number; z: number; kick: number; vx: number; vz: number; r: number }[] = [];
  warga: { c: Character; pose: Pose; seed: number }[] = []; private grass!: THREE.ShaderMaterial; private chicken!: { g: THREE.Group; head: THREE.Object3D; legs: THREE.Object3D[]; x: number; z: number; tx: number; tz: number; wait: number }; private kite!: THREE.Group; excite = 0; private time = 0;
  constructor(private low: boolean) { this.sun = new THREE.DirectionalLight('#fff', 1); }
  async init() {
    const s = this.scene, [ground, back] = await Promise.all([load(groundUrl), load(backdropUrl)]);
    // langit kubah untuk sudut kamera rendah
    s.add(new THREE.Mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 p; float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);} float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ float y=p.y; vec3 c=mix(vec3(.98,.80,.55),vec3(.50,.70,.90),smoothstep(-.02,.22,y)); c=mix(c,vec3(.24,.50,.82),smoothstep(.2,.75,y)); vec2 u=vec2(atan(p.x,-p.z)*3.2,y*7.); float f=n(u*1.4)*.5+n(u*3.1)*.3+n(u*7.)*.2; float cl=smoothstep(.52,.60,f)*smoothstep(.02,.15,y)*smoothstep(.75,.35,y); vec3 cc=mix(vec3(.93,.76,.70),vec3(1.,.96,.88),smoothstep(.55,.72,f)); gl_FragColor=vec4(mix(c,cc,cl*.9),1.); }` })));
    const gm = new THREE.MeshBasicMaterial({ map: ground });
    gm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vW; void main() { vW=(modelMatrix*vec4(position,1.)).xz;'); sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec2 vW; float hh(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);} float nn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);} void main() {`).replace('#include <map_fragment>', `#include <map_fragment>
        float near=1.-smoothstep(4.,26.,length(vViewPosition_)); float g=nn(vW*vec2(9.,16.))*.45+nn(vW*vec2(26.,44.))*.35+nn(vW*vec2(70.,110.))*.2; float peb=smoothstep(.80,.86,nn(vW*vec2(17.,23.)+3.)); diffuseColor.rgb*=1.+(g-.5)*.30*(.35+near)-peb*.10*near;`).replace('varying vec2 vW;', 'varying vec2 vW; varying vec3 vViewPosition_;'); sh.vertexShader = sh.vertexShader.replace('varying vec2 vW;', 'varying vec2 vW; varying vec3 vViewPosition_;').replace('#include <project_vertex>', '#include <project_vertex>\n vViewPosition_=mvPosition.xyz;'); };
    ground.wrapS = ground.wrapT = THREE.MirroredRepeatWrapping; const groundGeo = new THREE.PlaneGeometry(56, 23 * 1.5); { const a = groundGeo.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, (a.getX(i) - .5) * 56 / 42 + .5, (a.getY(i) - 1) * 1.5 + 1); }
    const gp = new THREE.Mesh(groundGeo, gm); gp.rotation.x = -Math.PI / 2; gp.position.z = -11 + 23 * .75; s.add(gp);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.MeshBasicMaterial({ color: '#5a6b2c' })); under.rotation.x = -Math.PI / 2; under.position.set(0, -.03, 20); s.add(under);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(46, 26), new THREE.ShadowMaterial({ color: '#2a2440', opacity: .42 })); sh.rotation.x = -Math.PI / 2; sh.position.set(0, .006, .5); sh.receiveShadow = true; s.add(sh);
    this.backdrop(back); this.lights(); this.makeSandals(); this.makeGrass(); this.makeChicken(); this.makeKite(); this.makeWarga();
  }
  private backdrop(t: THREE.Texture) {
    t.wrapS = THREE.MirroredRepeatWrapping; const NX = 100, NY = 26, g = new THREE.BufferGeometry(), pos: number[] = [], uv: number[] = [], idx: number[] = []; const zb = -9.95, ext = 700;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const u = -ext + (PAINT.w + ext * 2) * i / NX, v = 396 * (1 - j / NY); const push = 14 * smooth(235, 60, v); const p = unproject(u, v, zb - push); pos.push(...p); uv.push(u / PAINT.w, 1 - v / PAINT.stripH); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + 1, a + NX + 2, a, a + NX + 2, a + NX + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }); m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.a*=smoothstep(1.,.80,vMapUv.y);'); };
    const me = new THREE.Mesh(g, m); me.renderOrder = -1; this.scene.add(me);
    for (const sd of [-1, 1]) { // sisi gang di belakang tiap gawang
      const w = 40, wg = new THREE.PlaneGeometry(w, 9.6), a = wg.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { const k = sd < 0 ? a.getX(i) * w / 26 : 1 - (1 - a.getX(i)) * w / 26; a.setXY(i, sd < 0 ? .36 - k * .38 : 1.02 - k * .36, .02 + a.getY(i) * .97); } const wm = new THREE.Mesh(wg, m); wm.position.set(sd * 23.5, 4.75, 15.6 - w / 2); wm.rotation.y = -sd * Math.PI / 2; wm.renderOrder = -1; this.scene.add(wm);
    }
  }
  private lights() { const L = this.sun; L.position.set(-9, 14, -7); L.castShadow = true; L.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048); const c = L.shadow.camera; c.left = -13; c.right = 13; c.top = 10; c.bottom = -10; c.near = 1; c.far = 50; L.shadow.radius = 2.5; L.shadow.bias = -.0006; this.scene.add(L, L.target); }
  focusShadow(x: number) { this.sun.target.position.set(x, 0, 0); this.sun.position.set(x - 9, 14, -7); }
  private makeSandals() {
    const shape = new THREE.Shape(); shape.moveTo(0, -.24); shape.bezierCurveTo(.11, -.24, .10, -.06, .085, 0); shape.bezierCurveTo(.10, .10, .125, .24, 0, .26); shape.bezierCurveTo(-.115, .24, -.085, .08, -.075, 0); shape.bezierCurveTo(-.09, -.08, -.11, -.24, 0, -.24);
    const sole = (h: number) => { const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 14 }); g.rotateX(-Math.PI / 2); return g; }; const a = sole(.028), b = sole(.012); b.translate(0, .034, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const g = new THREE.Group(), col = sx < 0 ? '#2f62b8' : '#c8332c'; const mk = (ge: THREE.BufferGeometry, c: string) => { const m = new THREE.Mesh(ge, new THREE.MeshBasicMaterial({ color: c })); m.castShadow = true; g.add(m); return m; };
      const o = new THREE.Mesh(a, new THREE.MeshBasicMaterial({ color: '#2a1512', side: THREE.BackSide })); o.scale.set(1.09, 1.4, 1.04); o.position.y = -.004; g.add(o); mk(a, col); mk(b, '#f4ecdb');
      for (const q of [-1, 1]) { const cu = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .05, -.14), new THREE.Vector3(q * .05, .105, -.06), new THREE.Vector3(q * .083, .045, .07)]); mk(new THREE.TubeGeometry(cu, 10, .013, 6), col); }
      const r = sz * .35 + (sx > 0 ? Math.PI : 0); g.scale.setScalar(1.35); g.rotation.y = r; g.position.set(sx * PITCH.hw, .01, sz * (PITCH.goalHalf + .12)); this.scene.add(g); this.sandals.push({ g, x: g.position.x, z: g.position.z, kick: 0, vx: 0, vz: 0, r });
    }
  }
  /** "Waduh, tiang!" — sandal terpental lalu dikembalikan. Murni visual, gawang di simulasi tidak berubah. */
  hitSandal(x: number, z: number) { const s = this.sandals.reduce((a, b) => Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b); s.kick = 1.6; s.vx = Math.sign(x) * 1.6; s.vz = Math.sign(z) * 1.2; }
  private makeGrass() {
    const N = this.low ? 1700 : 3400, g = new THREE.InstancedBufferGeometry(), p: number[] = [], ix: number[] = []; const seg = 3; for (let i = 0; i <= seg; i++) { const t = i / seg, w = .5 * (1 - t * .92); p.push(-w, t, 0, w, t, 0); if (i < seg) { const a = i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const o: number[] = [], d: number[] = []; let s = 11; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const clump = (x: number, z: number, k: number, h: number) => { for (let i = 0; i < k && o.length / 3 < N; i++) { const a = R() * 6.28, r = R() * .30; o.push(x + Math.cos(a) * r, z + Math.sin(a) * r * .7, R() * 6.28); d.push(h * (.55 + R() * .7), .026 + R() * .03, R(), (R() - .5) * 1.4); } };
    while (o.length / 3 < N) { const q = R(); if (q < .36) clump((R() - .5) * 42, PITCH.hd + 1.7 + R() * 2.6, 9, .34 + R() * .25); else if (q < .62) clump((R() < .5 ? -1 : 1) * (PITCH.hw + 1.7 + R() * 3.4), (R() - .5) * 20, 9, .30 + R() * .2); else if (q < .92) clump((R() - .5) * 42, -PITCH.hd - .85 - R() * .5, 9, .24 + R() * .18); else clump((R() - .5) * 30, (R() - .5) * 16, 5, .10 + R() * .06); }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(o), 3)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(new Float32Array(d), 4)); g.instanceCount = o.length / 3;
    this.grass = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: `attribute vec3 aO; attribute vec4 aD; uniform float t; varying float h,r; void main(){ h=position.y; r=aD.z; float a=aO.z; vec3 p=vec3(cos(a)*position.x*aD.y,position.y*aD.x,sin(a)*position.x*aD.y*.4); float b=h*h*aD.x; p.x+=b*(aD.w+.35*sin(t*1.7+aO.x*.8+aO.y)); p.z+=b*.3*sin(a*3.); p.y-=b*.22*abs(aD.w); gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(aO.x,0.,aO.y),1.); }`, fragmentShader: `varying float h,r; void main(){ vec3 a=mix(vec3(.20,.27,.10),vec3(.26,.34,.12),r), b=mix(vec3(.50,.58,.18),vec3(.74,.68,.28),r*r); gl_FragColor=vec4(mix(a,b,smoothstep(.05,.95,h)),1.); }` });
    const m = new THREE.Mesh(g, this.grass); m.frustumCulled = false; this.scene.add(m);
  }
  private makeChicken() {
    const g = new THREE.Group(), geo = (prims: Part['prims'], cell = .02) => { const r = polygonise({ prims, blend: .03, cell, color: '#fff', mat: 0, bones: [] }), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(r.pos, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(r.nor, 3)); b.setIndex(r.idx); return b; };
    const mat = (c: string) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c).convertLinearToSRGB() } }, vertexShader: 'varying vec3 n; void main(){ n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; varying vec3 n; void main(){ float l=smoothstep(-.02,.08,dot(normalize(n),normalize(vec3(-.42,.62,.6)))); gl_FragColor=vec4(c*mix(vec3(.62,.52,.62),vec3(1.05,1.,.95),l),1.); }' });
    const add = (p: THREE.Object3D, ge: THREE.BufferGeometry, c: string) => { const m = new THREE.Mesh(ge, mat(c)); m.castShadow = true; const o = new THREE.Mesh(ge, new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position+normal*.009,1.); }', fragmentShader: 'void main(){gl_FragColor=vec4(.2,.1,.08,1.);}' })); p.add(m, o); return m; };
    add(g, geo([ell([0, .24, 0], [.10, .11, .15]), cap([0, .28, -.10], [0, .42, -.22], .05, .02), cap([0, .28, -.10], [0, .34, -.27], .05, .015)]), '#a8481f'); const head = new THREE.Group(); head.position.set(0, .30, .10); add(head, geo([cap([0, 0, 0], [0, .13, .05], .055, .042)], .015), '#d98a35'); add(head, geo([ell([0, .19, .04], [.012, .035, .04]), ell([0, .10, .09], [.014, .026, .014])], .011), '#d8342b'); add(head, geo([cap([0, .135, .09], [0, .125, .13], .014, .003)], .009), '#f0b93a'); g.add(head); const legs = [-1, 1].map(q => { const l = new THREE.Group(); l.position.set(q * .04, .16, 0); add(l, geo([cap([0, 0, 0], [0, -.15, 0], .012), cap([0, -.15, 0], [0, -.155, .06], .011)], .011), '#e0a03a'); g.add(l); return l; });
    g.scale.setScalar(1.25); g.position.set(6, 0, -9.1); this.scene.add(g); this.chicken = { g, head, legs, x: 6, z: -9.1, tx: 6, tz: -9.1, wait: 1 };
  }
  private makeKite() { const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, .62); s.lineTo(.46, .1); s.lineTo(0, -.6); s.lineTo(-.46, .1); s.closePath(); const m = (c: string) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); g.add(new THREE.Mesh(new THREE.ShapeGeometry(s), m('#d8352c'))); const h = new THREE.Shape(); h.moveTo(-.46, .1); h.lineTo(.46, .1); h.lineTo(0, -.6); h.closePath(); const w = new THREE.Mesh(new THREE.ShapeGeometry(h), m('#fff6e2')); w.position.z = .01; g.add(w); for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.PlaneGeometry(.12, .07), m(i % 2 ? '#f3b52f' : '#d8352c')); t.position.y = -.72 - i * .17; t.name = 't'; g.add(t); } g.position.set(-4, 8.2, -20); this.scene.add(g); this.kite = g; }
  private makeWarga() { const at = [[4.4, -9.45], [6.1, -9.5], [-3.2, -9.4]]; WARGA.forEach((L, i) => { const c = new Character(L, 20 + i, !this.low, this.low ? 2.3 : 1.75); c.root.position.set(at[i][0], 0, at[i][1]); this.scene.add(c.root); this.warga.push({ c, pose: basePose(), seed: i }); }); }
  update(dt: number, ballX: number, ballZ: number) {
    this.time += dt; const t = this.time; this.grass.uniforms.t.value = t; this.excite = Math.max(0, this.excite - dt);
    for (const w of this.warga) { const e = this.excite > 0; blend(w.pose, e ? cheer(t + w.seed, w.seed) : idle(t + w.seed * 2), dt, 12); w.c.root.rotation.y = Math.atan2(ballX - w.c.root.position.x, ballZ - w.c.root.position.z) * .8; const want = e ? 'happy' : (t + w.seed) % 4 < .14 ? 'blink' : 'calm'; if (w.c.expr !== want) w.c.face(want); w.c.apply(w.pose, dt); }
    for (const s of this.sandals) if (s.kick > 0) { s.kick -= dt; const p = s.g.position; if (s.kick > .55) { const a = 1.6 - s.kick; p.x = s.x + s.vx * Math.min(a, .45); p.z = s.z + s.vz * Math.min(a, .45); p.y = .01 + Math.max(0, Math.sin(Math.min(a / .45, 1) * Math.PI)) * .4; s.g.rotation.set(a < .45 ? a * 14 : 0, s.r + Math.min(a, .45) * 9, 0); } else { const k = Math.max(0, s.kick / .55); p.x = s.x + s.vx * .45 * k; p.z = s.z + s.vz * .45 * k; p.y = .01; s.g.rotation.set(0, s.r + 4.05 * k, 0); } }
    const c = this.chicken, near = Math.hypot(ballX - c.x, ballZ - c.z) < 2.4; c.wait -= dt; if (near) { c.tx = c.x + Math.sign(c.x - ballX || 1) * 3; c.tz = -9.5; c.wait = 1; } else if (c.wait < 0) { c.wait = 2 + Math.random() * 4; c.tx = -14 + Math.random() * 28; c.tz = -9.0 - Math.random() * .5; } c.tx = Math.max(-17, Math.min(17, c.tx));
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), v = near ? 4.5 : .8; if (d > .1) { c.x += dx / d * v * dt; c.z += dz / d * v * dt; c.g.rotation.y = Math.atan2(dx, dz); c.legs.forEach((l, i) => l.rotation.x = Math.sin(t * v * 9 + i * Math.PI) * .7); c.head.position.z = .10 + Math.sin(t * 12) * .02; c.head.rotation.x = 0; } else { c.head.rotation.x = Math.max(0, Math.sin(t * 5)) * 1.7; } c.g.position.set(c.x, near ? Math.abs(Math.sin(t * 16)) * .12 : 0, c.z);
    const k = this.kite; k.position.set(-5 + Math.sin(t * .3) * 1.6, 8.0 + Math.sin(t * .7) * .4, -21); k.rotation.z = Math.sin(t * 1.1) * .22 - .15; k.children.forEach((q, i) => { if (q.name === 't') q.position.x = Math.sin(t * 5 - i * .8) * .05 * (i - 1); });
  }
}
