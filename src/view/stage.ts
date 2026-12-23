import * as THREE from 'three';
import type { CharId, GameEvent, JurusId, MatchState, Player } from '../sim/types';
import { CHARGE_FULL, CHARGE_GOLD, CHARS, JURUS, PITCH } from '../sim/data';
import { contextOf } from '../sim/match';
import { segDist } from '../sim/ai';
import { angDiff, lerp } from '../sim/util';
import { World } from './world';
import { Fx } from './fx';
import { Director } from './camera';
import { Sprite, loadSprites, portraitUrl, type Pose2D } from './sprite';
import { POSE, campur, lari, type Gerak } from './boneka';
import { LOOKS } from './looks';
import { loadPeople } from './people';
import { toonUniforms } from './toon';
import type { Sound } from './audio';

/** Gambar lari yang lengannya searah; pose 6 dan 8 memutar badan berlawanan sehingga tampak kejang bila disisipkan. */
const LARI_AHMAD = [0, 1, 2, 3, 4, 1, 6, 3];
interface Actor { c: Sprite; ph: number; yaw: number; foot: number; flip: number; turn: number; ghosts: ReturnType<Sprite['ghost']>[]; gi: number; gt: number; lx: number; lz: number; svx: number; svz: number; kt: number; kd: number; kb: number; lean: number; pop: number; last: string; g: Gerak; dari: Gerak; mau: Gerak; bl: number; vs: number; bk: boolean; jl: boolean }
export interface Ui { call(who: string, text: string, color: string): void; cutin(id: CharId, j: JurusId): void; banner(t: string, sub: string, kind: string): void; flash(k: number): void; lines(on: number, x: number, y: number): void; hint(k: string): void }
const TEAM = ['#ff4a3d', '#4a8dff'];

export class Stage {
  renderer: THREE.WebGLRenderer; world: World; fx = new Fx(); dir = new Director(); actors: Actor[] = []; ball = new THREE.Group(); private bg = { value: new THREE.Color(0, 0, 0) }; private marks: THREE.Mesh[] = []; private aim!: THREE.Mesh; private arrow!: THREE.Mesh; time = 0; calm = false; scale = 1; private slow = 1; private slowT = 0; private stop = 0; private bp = new THREE.Vector3(); private bv = new THREE.Vector3(); private roll = new THREE.Quaternion(); private linesK = 0; private pool = new Map<CharId, Sprite>(); private shownGold = false;
  constructor(canvas: HTMLCanvasElement, private low: boolean, private snd: Sound, private ui: Ui) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; this.world = new World(low);
  }
  async init(progress: (k: number) => void) {
    progress(.05); await Promise.all([loadPeople(), loadSprites()]); await this.world.init(); progress(.35); const ids = Object.keys(LOOKS) as CharId[]; for (let i = 0; i < ids.length; i++) { this.pool.set(ids[i], new Sprite(ids[i])); progress(.35 + .6 * (i + 1) / ids.length); await new Promise(r => setTimeout(r)); }
    this.world.scene.add(this.fx.group); this.makeBall(); this.makeMarks(); progress(1);
  }
  private makeBall() {
    const v: string[] = [], p = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-p, p]) for (const t of [[0, a, b], [a, b, 0], [b, 0, a]]) { const q = new THREE.Vector3(...t as [number, number, number]).normalize(); v.push(`d=dot(n,vec3(${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)})); if(d>a){b=a;a=d;}else if(d>b)b=d;`); }
    const m = new THREE.ShaderMaterial({ uniforms: { ...toonUniforms, g: this.bg }, vertexShader: 'varying vec3 o,w,v; void main(){o=normalize(position); w=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); v=cameraPosition-q.xyz; gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `uniform vec3 uKey,uSun,g; varying vec3 o,w,v; void main(){ vec3 n=normalize(o); float a=-1.,b=-1.,d; ${v.join('')} float e=fwidth(a)+.002; float pent=smoothstep(.921-e,.921+e,a); float seam=(1.-smoothstep(.0,.03,a-b))*(1.-pent)*step(a,.915); vec3 c=mix(vec3(.96,.93,.86),vec3(.15,.13,.15),pent); c=mix(c,vec3(.45,.40,.38),seam*.7); float mud=smoothstep(.1,.8,sin(n.x*7.+n.z*3.)*sin(n.y*6.+n.z*5.)+.35*sin(n.x*23.+n.y*17.)); c=mix(c,vec3(.62,.44,.28),mud*.34*(1.-pent*.5)); vec3 N=normalize(w); float l=smoothstep(-.02,.1,dot(N,uKey)); c*=mix(vec3(.60,.53,.64),vec3(1.04,1.01,.95),l); float r=pow(1.-max(dot(N,normalize(v)),0.),2.)*smoothstep(0.,.5,dot(N,uSun)); c+=vec3(1.,.74,.4)*smoothstep(.25,.4,r)*.5+g; gl_FragColor=vec4(c,1.);}` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(.172, 32, 22), m), o = new THREE.Mesh(new THREE.SphereGeometry(.181, 22, 16), new THREE.MeshBasicMaterial({ color: '#2a1714', side: THREE.BackSide })); s.castShadow = true; this.ball.add(s, o); this.world.scene.add(this.ball);
  }
  private makeMarks() {
    const ring = () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() }, k: { value: 0 }, gold: { value: 0 }, me: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; uniform vec3 c; uniform float k,gold,me,t; float band(float r,float a,float b){return smoothstep(a-.03,a,r)*(1.-smoothstep(b,b+.03,r));} void main(){ float r=length(u), an=fract(atan(u.x,u.y)/6.2832+1.); float a=band(r,.48,.56)*(me>.5?1.:.85); vec3 q=c; a=max(a,smoothstep(.5,.1,r)*.22*me); if(k>0.){ float tr=band(r,.66,.84); a=max(a,tr*.35); if(tr>.01){ q=vec3(.12,.07,.05); if(an<k){ q=gold>.5?mix(vec3(1.,.80,.16),vec3(1.,.97,.75),.5+.5*sin(t*18.-an*12.)):mix(vec3(1.,.96,.85),vec3(1.,.45,.2),smoothstep(.55,1.,k)); a=tr; } } } gl_FragColor=vec4(q,a*.95); }` })); m.rotation.x = -Math.PI / 2; m.position.y = .02; m.renderOrder = 1; this.world.scene.add(m); return m; }; for (let i = 0; i < 6; i++) this.marks.push(ring());
    this.aim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) }, l: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float t,l; uniform vec3 c; void main(){ float x=u.x*l; float d=fract(x*1.6-t*2.2-abs(u.y-.5)*.9); float a=smoothstep(.0,.08,d)*smoothstep(.55,.45,d)*smoothstep(.5,.38,abs(u.y-.5)); a*=smoothstep(0.,.12,u.x)*(1.-smoothstep(.75,1.,u.x)*.7); gl_FragColor=vec4(c,a*.8); }' })); this.aim.renderOrder = 1; this.world.scene.add(this.aim);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.15, .2); s.lineTo(.05, .17); s.lineTo(-.05, .17); s.lineTo(-.15, .2); s.closePath(); this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#ffe14a', toneMapped: false, side: THREE.DoubleSide, depthTest: false, transparent: true })); this.arrow.renderOrder = 8; this.world.scene.add(this.arrow);
  }
  portrait(id: CharId, k: 'calm' | 'jurus' = 'calm') { return portraitUrl(id, k); }
  setup(s: MatchState) {
    for (const a of this.actors) { this.world.scene.remove(a.c.root); a.ghosts.forEach(g => this.world.scene.remove(g.mesh)); } this.actors = s.players.map(p => { const c = this.pool.get(p.char)!; c.glow(null); this.world.scene.add(c.root); const gh = CHARS[p.char].jurus.skill ? [0, 1, 2, 3].map(() => { const g = c.ghost(JURUS.bayangan.color); this.world.scene.add(g.mesh); return g; }) : []; return { c, ph: Math.random() * 6, yaw: p.face, foot: 0, flip: p.team === 0 ? 1 : -1, turn: 0, ghosts: gh, gi: 0, gt: 0, lx: p.x, lz: p.z, svx: 0, svz: 0, kt: 9, kd: 0, kb: .1, lean: 0, pop: 0, last: '', g: POSE.siap.slice(), dari: POSE.siap.slice(), mau: POSE.siap.slice(), bl: 1, vs: 0, bk: false, jl: false }; }); this.reset(); this.dir.set('intro');
  }
  reset() { this.fx.trailColor = null; this.fx.lightning = 0; this.fx.resetTrail(); this.slow = 1; this.slowT = 0; this.stop = 0; this.linesK = 0; if (this.dir.mode !== 'match') this.dir.set('match'); }
  setCalm(v: boolean) { this.calm = v; this.dir.calm = v; this.fx.calm = v; }
  /** Skala waktu tampilan. Offline saja: urutan tick simulasi tidak berubah, jadi hasil pertandingan tetap sama. */
  timeScale() { return this.stop > 0 ? 0.02 : this.slow; }
  private slowmo(k: number, t: number) { if (this.calm) return; this.slow = k; this.slowT = t; }
  handle(ev: GameEvent[], s: MatchState) {
    const S = this.snd, P = (i: number) => s.players[i], name = (i: number) => CHARS[P(i).char].name, col = (i: number) => TEAM[P(i).team], at = (i: number) => new THREE.Vector3(P(i).x, 0, P(i).z), b = s.ball, pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
    for (const e of ev) switch (e.e) {
      case 'whistle': S.whistle(1); break; case 'kickoff': this.reset(); break; case 'golden': S.whistle(2); this.ui.banner('GOL EMAS!', 'Seri. Siapa cetak gol duluan, menang.', 'gold'); break; case 'end': S.whistle(3); this.reset(); break;
      case 'kick': { const K = this.actors[e.by]; K.kt = 0; K.kd = e.kind === 'shot' ? .66 : .46; } S.kick(e.power); this.fx.dust(P(e.by).x, P(e.by).z, e.kind === 'shot' ? 7 : 2, e.kind === 'shot' ? 1.1 : .6); if (e.kind === 'shot') { this.fx.clods(P(e.by).x, P(e.by).z, 7, Math.sin(P(e.by).face) * 1.4, Math.cos(P(e.by).face) * 1.4); } else if (Math.random() < .12) this.ui.call(name(P(e.by).team === 0 ? s.ctrl[0] >= 0 ? s.ctrl[0] : e.by : e.by), pick(['Oper sini, woi!', 'Gue kosong!', 'Sip, mantap!']), col(e.by)); break;
      case 'jurusStart': { const J = JURUS[e.jurus]; S.charge(); if (J.slot === 'shoot') { this.ui.cutin(P(e.by).char, e.jurus); this.dir.set('windup', at(e.by), P(e.by).team === 0 ? 1 : -1); this.slowmo(.42, 1.1); this.fx.ring(P(e.by).x, .05, P(e.by).z, J.color, 1.7, .5, true); } break; }
      case 'jurus': { const J = JURUS[e.jurus], p = P(e.by); S.jurus(e.jurus); S.say(J.shout, p.char === 'rara' ? 1.7 : 1.15, true); this.fx.ring(p.x, .9, p.z, J.color, 1.6, .45, false, this.dir.cam); this.fx.sparks(p.x, .7, p.z, 16, J.color);
        if (J.slot === 'shoot') { this.fx.resetTrail(); this.fx.trailColor = J.color; if (e.jurus === 'halilintar') this.fx.lightning = 1.6; this.dir.set('track', at(e.by), p.team === 0 ? 1 : -1); this.slowmo(p.team === 0 ? .5 : .36, 1.6); this.stop = this.calm ? 0 : .07; this.dir.shake = 1; this.ui.flash(.5); this.fx.dust(p.x, p.z, 16, 2.0); this.fx.clods(p.x, p.z, 16, Math.sin(p.face) * 2, Math.cos(p.face) * 2, 1.4); this.linesK = 1; }
        else { this.ui.cutin(p.char, e.jurus); if (e.jurus === 'siluman') { this.fx.resetTrail(); this.fx.trailColor = J.color; } this.dir.shake = .5; if (J.slot === 'save') this.slowmo(.5, .5); this.fx.dust(p.x, p.z, 10, 1.4); } break; }
      case 'trap': S.trap(); if (this.fx.trailColor) this.fx.trailColor = null; break; case 'intercept': S.trap(); S.tackle(false); this.fx.trailColor = null; if (Math.random() < .5) this.ui.call(name(e.by), pick(['Kepotong!', 'Kebaca, bro!', 'Eits!']), col(e.by)); break;
      case 'bounce': S.bounce(e.v); if (e.v > 3) this.fx.dust(b.x, b.z, 3, .6); break; case 'wall': S.wood(); if (Math.random() < .35) this.ui.call('Bu Warung', pick(['Bolanya jangan kena genteng!', 'Eh, jangan masuk halaman!', 'Awas jemuran!']), '#f2a93b'); break;
      case 'post': S.wood(); this.world.hitSandal(e.x, e.z); this.fx.dust(e.x, e.z, 6); this.ui.call(b.last >= 0 ? name(b.last) : 'Ahmad', 'Waduh, tiang!', '#fff1cf'); S.groan(); this.dir.shake = .4; break;
      case 'block': S.slap(); this.fx.sparks(b.x, b.y, b.z, e.jurus ? 14 : 6, '#fff1cf'); this.fx.dust(P(e.by).x, P(e.by).z, 5); if (e.jurus) { this.dir.shake = .8; this.fx.ring(b.x, b.y, b.z, '#fff1cf', 1.4, .3, false, this.dir.cam); } else this.fx.trailColor = null; break;
      case 'clear': this.fx.dust(P(e.by).x, P(e.by).z, 8, 1.2); if (Math.random() < .6) this.ui.call(name(e.by), pick(['Buang jauh!', 'Halau!', 'Aman!']), col(e.by)); break; case 'guard': this.fx.ring(P(e.by).x, .9, P(e.by).z, '#9fe8ff', 1.2, .35, false, this.dir.cam); break;
      case 'dive': S.swish(); break; case 'burst': S.slap(); this.dir.shake = 1; this.fx.ring(b.x, b.y, b.z, '#ffffff', 2, .35, false, this.dir.cam); this.fx.sparks(b.x, b.y, b.z, 18, '#ffd27a'); this.stop = this.calm ? 0 : .06; break;
      case 'catch': case 'deflect': { S.slap(); const j = e.jurus; this.fx.ring(b.x, b.y, b.z, j ? JURUS[j].color : '#fff1cf', j ? 2.6 : 1, j ? .5 : .28, false, this.dir.cam); this.fx.sparks(b.x, b.y, b.z, j ? 26 : 8, j ? JURUS[j].color : '#fff1cf'); if (j) { this.stop = this.calm ? 0 : .10; this.dir.shake = 1; this.ui.flash(.4); } else this.dir.shake = .3; this.fx.trailColor = null; this.fx.lightning = 0; this.linesK = 0; S.cheer(.5); this.world.excite = 1.2; this.ui.call(name(e.by), e.e === 'catch' ? pick(['Dapet!', 'Aman, aman!', 'Lengket nih tangan!']) : pick(['Awas bola liar!', 'Buang! Buang!']), col(e.by)); this.endCine(.35); break; }
      case 'tackle': S.swish(); break; case 'tackleWin': S.tackle(true); this.fx.dust(P(e.on).x, P(e.on).z, e.slide ? 14 : 7, 1.2); this.fx.clods(P(e.on).x, P(e.on).z, 6, 0, 0); this.dir.shake = e.slide ? .5 : .25; if (this.dir.mode !== 'match' && this.dir.mode !== 'intro') { this.endCine(0); this.ui.call(name(e.by), 'Gak jadi jurus!', col(e.by)); } break; case 'tackleMiss': S.tackle(false); this.fx.dust(P(e.by).x, P(e.by).z, 4); break;
      case 'skill': S.swish(); this.fx.dust(P(e.by).x, P(e.by).z, 7, 1); break; case 'fake': S.swish(); this.ui.call(name(e.by), 'Ketipu!', col(e.by)); break;
      case 'goal': { S.cheer(1.3); S.say('Gooool!', 1.2, true); this.world.excite = 5; this.dir.shake = .9; this.slowmo(.35, .35); this.fx.dust(b.x, b.z, 12, 1.6); this.linesK = 0; const own = e.own, who = e.by >= 0 ? name(e.by) : ''; this.ui.banner('GOOOL!', own ? `Gol bunuh diri ${who}` : e.jurus ? `${who} · ${JURUS[e.jurus].name}` : who, e.team === 0 ? 'us' : 'them'); setTimeout(() => { if (s.phase === 'goal' && !this.calm) { const h = own || e.by < 0 ? s.players.find(p => p.team === e.team && p.role === 'field')!.id : e.by; this.fx.trailColor = null; this.fx.lightning = 0; this.dir.set('goal', at(h), s.players[h].team === 0 ? 1 : -1); } }, 750); break; }
      case 'out': this.fx.trailColor = null; this.fx.lightning = 0; this.linesK = 0; this.endCine(.3); if (e.near) { S.groan(); this.ui.call(b.last >= 0 ? name(b.last) : '', pick(['Yaaah, dikit lagi!', 'Tipis, woi!', 'Aduh, melenceng!']), '#fff1cf'); } break;
    }
  }
  private endCine(delay: number) { const f = () => { if (this.dir.mode === 'track' || this.dir.mode === 'windup') this.dir.set('match'); this.slow = 1; this.slowT = 0; this.linesK = 0; }; delay ? setTimeout(f, delay * 1000) : f(); }
  /** dt nyata, sdt = dt yang sudah diskalakan; a = interpolasi antar tick. */
  render(s: MatchState, prev: Float32Array, a: number, dt: number, sdt: number) {
    this.time += sdt; if (this.stop > 0) this.stop -= dt; if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) { this.slow = 1; if (this.dir.mode === 'track') this.dir.set('match'); } }
    const b = s.ball, X = (i: number, v: number) => lerp(prev[i], v, a); const bx = X(0, b.x), by = X(1, b.y), bz = X(2, b.z); this.bv.set(b.vx, b.vy, b.vz); const owner = b.owner >= 0 ? s.players[b.owner] : null;
    let ox = 0; if (owner && owner.st === 'move') { const sp = Math.hypot(owner.vx, owner.vz); const f = this.actors[owner.id].ph % 1; ox = (Math.sin(Math.PI * f ** .6) - .3) * Math.min(.5, .075 * sp); } const nb = new THREE.Vector3(bx + (owner ? Math.sin(owner.face) * ox : 0), by + .02, bz + (owner ? Math.cos(owner.face) * ox : 0));
    const dx = nb.x - this.bp.x, dz = nb.z - this.bp.z, dd = Math.hypot(dx, dz); if (dd > 0.0005 && dd < 2 && !(owner?.st === 'hold')) { this.roll.setFromAxisAngle(new THREE.Vector3(dz / dd, 0, -dx / dd), dd / .17); this.ball.quaternion.premultiply(this.roll); } this.bp.copy(nb); this.ball.position.copy(nb); const speed = b.owner < 0 ? this.bv.length() : 0; const st = Math.min(1.35, 1 + Math.max(0, speed - 16) * .018); this.ball.scale.setScalar(1); if (speed > 16) this.ball.scale.set(st, 1 / Math.sqrt(st), 1 / Math.sqrt(st)); const tc = this.fx.trailColor; this.bg.value.setStyle(tc ?? '#000', THREE.LinearSRGBColorSpace).multiplyScalar(tc ? .5 : 0); const ghost = !!b.pass && b.pass.ghost > 0; this.ball.visible = !ghost || Math.floor(this.time * 24) % 3 === 0;
    for (const p of s.players) this.actor(s, p, X(3 + p.id * 2, p.x), X(4 + p.id * 2, p.z), dt, sdt); this.markers(s);
    if (tc === JURUS.roket.color && speed > 5) for (let i = 0; i < 2; i++) this.fx.spawn({ k: 'puff', x: nb.x, y: nb.y, z: nb.z, vx: (Math.random() - .5) * 1.5, vy: .6 + Math.random(), vz: (Math.random() - .5) * 1.5, s0: .5, s1: .1, life: .3, c: Math.random() < .5 ? '#ffb02e' : '#ff5a1f', add: .7 }); if (tc && speed > 12 && nb.y < .8 && Math.random() < .6) this.fx.dust(nb.x, nb.z, 1, 1.1);
    const mode = contextOf(s, 0); this.snd.heat = lerp(this.snd.heat, s.clock < 30 || s.golden || mode === 'save' ? 1 : Math.abs(b.x) > PITCH.hw - 7 ? .5 : .1, .02);
    this.world.focusShadow(this.dir.cam.position.x); this.world.update(sdt, bx, bz); this.fx.update(sdt, nb, speed, this.dir.cam); const c = this.renderer.domElement, me = s.ctrl[0] >= 0 ? this.actors[s.ctrl[0]].c.root.position : null; if (this.dir.mode === 'windup' && owner) this.dir.subject.set(owner.x, 0, owner.z); this.dir.update(dt, nb, this.bv, me, c.clientWidth / Math.max(1, c.clientHeight)); this.linesK = Math.max(0, this.linesK - dt * .7); const sp = nb.clone().project(this.dir.cam); this.ui.lines(this.calm ? 0 : this.dir.mode === 'windup' ? .8 : this.linesK, sp.x * .5 + .5, .5 - sp.y * .5); this.renderer.render(this.world.scene, this.dir.cam);
  }
  private tmp: Gerak = POSE.siap.slice();
  private actor(s: MatchState, p: Player, x: number, z: number, dt: number, sdt: number) {
    const A = this.actors[p.id], c = A.c, d = Math.hypot(x - A.lx, z - A.lz), v = sdt > 0 && d < 1 ? Math.min(12, d / sdt) : 0; A.lx = x; A.lz = z; if (sdt > 0) A.vs += (v - A.vs) * (1 - Math.exp(-sdt * 14)); const V = A.vs; A.yaw += angDiff(A.yaw, p.face) * (1 - Math.exp(-sdt * 14));
    // irama langkah mengikuti kecepatan, dibatasi supaya kaki tidak bergetar saat ngebut
    A.ph += sdt * (V < .3 ? 0 : c.gambar ? Math.min(.62 + .12 * V, 1.3) : Math.min(.62 + .34 * V, 1.25 + .105 * V));
    const t = this.time + p.id * 1.7, u = p.dur > 0 ? Math.min(1, p.t / p.dur) : 0, keeper = p.role === 'keeper', e = this.dir.cam.matrixWorld.elements, rx = e[0], rz = e[2], side = Math.sin(A.yaw) * rx + Math.cos(A.yaw) * rz, close = this.dir.mode === 'windup' || this.dir.mode === 'track';
    // hadap kiri atau kanan mengikuti layar; ada ambang supaya gambar tidak bolak-balik saat lari ke arah kamera
    const want = Math.abs(side) > .24 ? Math.sign(side) : A.flip; if (want !== A.flip) { A.flip = want; A.turn = .16; } A.turn = Math.max(0, A.turn - sdt);
    const rk = 1 - Math.exp(-sdt * 6.5); A.svx += (p.vx - A.svx) * rk; A.svz += (p.vz - A.svz) * rk; const acc = ((p.vx - A.svx) * rx + (p.vz - A.svz) * rz) * A.flip;
    let f: Pose2D | null = null, f2: Pose2D | undefined, mix = 0, key = 'gerak', rot = 0, y = 0, sx = 1, sy = 1, bd = .16; const m = A.mau;
    const loco = () => {
      const w = Math.max(0, Math.min(1, (V - 1.9) / 2.2)), sp = Math.max(0, Math.min(1, (V - 4.4) / 2.6)), go = Math.max(0, Math.min(1, (V - .15) / .9)); lari(m, A.ph, w * w * (3 - 2 * w), sp, .62 + .38 * Math.min(1, Math.abs(side) * 1.5));
      if (go < 1) { const b = Math.sin(t * (keeper ? 5.5 : 2.6)), q = keeper ? POSE.kiper : POSE.siap; campur(m, q, m, go); const k = 1 - go; m[0] += b * 1.2 * k; m[2] += b * 3 * k; m[7] -= b * 3 * k; m[5] += (b + 1) * 3 * k; m[10] += (b + 1) * 3 * k; m[14] += b * 3 * k; }
    };
    const pose = (k: keyof typeof POSE, d = .1) => { key = k; m.set(POSE[k]); bd = d; };
    const win = s.scorer >= 0 && s.phase === 'goal' ? (s.ball.x > 0 ? 0 : 1) : -1;
    if (A.kt < A.kd) A.kt += sdt;
    if (s.phase === 'goal' && s.phaseT > .5) { if (p.team === win) { const j = Math.abs(Math.sin(t * 4.6)); key = 'sorak'; campur(m, POSE.sorak1, POSE.sorak2, j); m[12] = j * .40; bd = .2; } else { loco(); key = 'lesu'; bd = .3; m[0] += 14; m[1] += 16; m[2] = m[7] = 6; } }
    else switch (p.st) {
      case 'windup': if (p.pending?.jurus && close) { f = 'ancang'; rot = -.05 * u - .04 + Math.sin(this.time * 60) * .008; sy = 1 - .04 * Math.sin(u * Math.PI); } else { pose('ancang', .07); if (p.pending?.kind === 'pass') campur(m, POSE.siap, m, .7); } break;
      case 'tackle': pose('rebut', .07); break; case 'slide': f = 'sliding'; break; case 'stumble': pose('oleng', .1); m[13] = 16 * Math.sin(u * Math.PI); m[2] += Math.sin(t * 16) * 14; m[7] -= Math.sin(t * 16) * 14; break; case 'fall': f = 'jatuh'; break;
      case 'dive': { if (!c.has('terbang')) { pose('blok'); break; } f = 'terbang'; const up = -Math.sign(p.diveDir || 1) * (Math.abs(e[8]) > .8 ? 0 : 1), k = Math.min(1, p.t / .14); rot = up * .62 * k; y = .15 + Math.min(1.1, p.diveY) * .55 * Math.sin(Math.min(1, p.t / .5) * Math.PI * .8); break; }
      case 'wall': f = 'hadang'; { const k = Math.min(1, p.t / .12); sx = 1.12 - .12 * k; sy = .9 + .1 * k; } break; case 'block': pose('blok', .07); break;
      case 'hold': if (p.t < 0) f = 'jatuh'; else if (V > 1) loco(); else if (c.has('peluk')) f = 'peluk'; else loco(); break;
      case 'skill': loco(); m[0] += Math.sin(p.t * 18) * 14; m[2] += 26; m[7] -= 26; break;
      default: loco();
        if (p.charge > .1 && p.holdKind === 'shoot') { key = 'tahan'; campur(m, m, POSE.ancang, .22 + .2 * Math.min(1, p.charge)); }
        if (A.kt < A.kd) { const q = A.kt / A.kd, big = A.kd > .5; if (close && s.ball.shot?.jurus) f = q < .4 ? 'tendang' : 'ayun'; else if (q < .92) { key = 'tendang'; const a = Math.min(1, q / .3), b = Math.max(0, (q - .42) / .5), h = 1 - (1 - a) * (1 - a), lo = this.tmp; lo.set(m); campur(m, POSE.kena, POSE.ikut, h * (big ? 1 : .35)); if (!big) campur(m, POSE.siap, m, .75); campur(m, m, lo, b * b * (3 - 2 * b)); bd = .08; } }
    }
    if (p.st !== 'move' && p.st !== 'kick' && p.st !== 'windup') A.kt = A.kd;
    if (c.gambar) { const q = this.gambar(A, key, f, V, u, t, e[8], e[10]); f = q.f; rot += q.rot; y += q.y; sx *= q.sx; sy *= q.sy; f2 = q.f2; mix = q.mix; }
    const own = s.ball.owner === p.id && f === 'peluk'; if (own) this.ball.visible = false; if (A.turn > 0) sx *= .3 + .7 * Math.abs(Math.cos((1 - A.turn / .16) * Math.PI));
    c.root.position.set(x, y, z);
    if (f) { // gambar kunci utuh: sedikit gepeng lalu balik saat berganti
      const grup = /^[lb]\d$/.test(f) ? 'jalan' : f; if (grup !== A.last) A.pop = 1; A.last = grup; A.pop = Math.max(0, A.pop - sdt * 9); const pp = A.pop * A.pop; c.show(f, A.flip, rot * A.flip, sx * (1 + pp * .07), sy * (1 - pp * .06), f2, mix);
    } else {
      // condong ke arah percepatan, dan peralihan antar gerak selalu dilebur
      A.lean += (Math.max(-13, Math.min(13, acc * 3.4)) - A.lean) * (1 - Math.exp(-sdt * 11)); m[13] += A.lean; if (key !== A.last) { if (A.last !== '') { A.dari.set(A.g); A.bl = 0; } A.last = key; A.kb = bd; } A.bl = Math.min(1, A.bl + sdt / A.kb); const k = A.bl * A.bl * (3 - 2 * A.bl); campur(A.g, A.dari, m, k); if (k >= 1) A.g.set(m);
      c.pose(A.g, A.flip, sx * (1 - .14 * Math.max(0, 1 - Math.abs(side) * 1.5)));
    }
    { const o = s.ball.owner >= 0 ? s.ball.owner : s.ball.last; let vis = true; if ((this.dir.mode === 'windup' || this.dir.mode === 'track' && this.dir.t < .7) && o >= 0 && o !== p.id) { const q = s.players[o], cp = this.dir.cam.position; vis = segDist(q.x, q.z, cp.x, cp.z, x, z) > .95 && Math.hypot(cp.x - x, cp.z - z) > 1.3; } c.root.visible = vis; }
    if (sdt > 0 && v > 3.2 && p.st !== 'dive') { const n = Math.floor(A.ph * 2); if (n !== A.foot) { A.foot = n; this.fx.dust(x - Math.sin(p.face) * .2, z - Math.cos(p.face) * .2, v > 5.8 ? 2 : 1, v > 5.8 ? .75 : .45, -Math.sin(p.face) * .8, -Math.cos(p.face) * .8); this.snd.step(v / 7); } } if (p.st === 'slide' && sdt > 0) this.fx.dust(x, z, 1, 1.2, p.vx * .2, p.vz * .2);
    const gold = p.charge >= CHARGE_GOLD && p.holdKind !== 'pass' && this.canGold(s, p), jw = p.st === 'windup' && p.pending?.jurus, J = p.beton > 0 ? JURUS[CHARS[p.char].jurus.save!] : jw ? JURUS[jw] : gold ? { color: '#ffcf3a' } : p.boost > 0 && CHARS[p.char].jurus.skill ? JURUS.bayangan : null; if (J) { c.glow(new THREE.Color().setStyle(J.color, THREE.LinearSRGBColorSpace), .26 + Math.sin(this.time * 24) * .08); if (Math.random() < .6 && sdt > 0) this.fx.spawn({ k: 'streak', x: x + (Math.random() - .5) * .8, y: .1 + Math.random() * .5, z: z + (Math.random() - .5) * .8, vy: 2.4 + Math.random() * 2.5, r: Math.PI / 2, s0: .5 + Math.random() * .5, life: .35, c: J.color, add: .85, a: .9 }); } else c.glow(null);
    if (p.id === s.ctrl[0]) { if (gold && !this.shownGold) { this.snd.gold(); this.fx.ring(x, .05, z, '#ffd23f', 1.3, .35, true); } this.shownGold = gold; }
    if (A.ghosts.length) { A.gt -= sdt; if (p.boost > 0 && v > 2 && A.gt <= 0) { A.gt = .055; A.ghosts[A.gi++ % A.ghosts.length].stamp(); A.ghosts[(A.gi - 1) % A.ghosts.length].alpha.value = .55; } for (const g of A.ghosts) if (g.mesh.visible) { const al = g.alpha; al.value -= sdt * 2.4; if (al.value <= 0) g.mesh.visible = false; } }
  }
  /** Pemain yang tiap geraknya sudah digambar utuh: pilih gambar menurut gerak, kecepatan, dan arah terhadap kamera. */
  private gambar(A: Actor, key: string, f: Pose2D | null, V: number, u: number, t: number, bx: number, bz: number) {
    const o = { f: 'siap' as Pose2D, f2: undefined as Pose2D | undefined, mix: 0, rot: 0, y: 0, sx: 1, sy: 1 }, hadap = (Math.sin(A.yaw) * bx + Math.cos(A.yaw) * bz) / Math.max(.01, Math.hypot(bx, bz)); if (hadap < -.5) A.bk = true; else if (hadap > -.25) A.bk = false;
    if (f) { o.f = f; return o; }
    const jalan = () => { if (A.jl = V > (A.jl ? .45 : .9)) {
      // urutan dipilih supaya lengan dan badan tidak melompat; tiap gambar ditahan lalu dilebur ke gambar berikutnya
      const x = (A.ph - Math.floor(A.ph)) * 8, i = Math.floor(x), k = Math.max(0, (x - i - .6) / .4), n = (j: number) => (A.bk ? `b${j % 4}` : `l${LARI_AHMAD[j % 8]}`) as Pose2D; o.f = n(i); o.f2 = n(i + 1); o.mix = k * k * (3 - 2 * k); o.y = Math.abs(Math.sin((x / 4 - .12) * Math.PI)) * .035; } else { o.f = A.bk ? 'siapb' : 'siap'; o.sy = 1 + Math.sin(t * 2.6) * .007; } };
    switch (key) {
      case 'ancang': o.f = 'ancang'; break; case 'tahan': if (V > .8) jalan(); else o.f = 'ancang'; break;
      case 'tendang': if (A.kt < (A.kd > .5 ? .13 : 0)) o.f = 'tendang'; else if (A.kt < (A.kd > .5 ? .34 : .2)) o.f = 'ayun'; else jalan(); break; case 'rebut': o.f = 'ayun'; o.sy = .97; break;
      case 'oleng': o.f = 'l5'; o.rot = -.32 * Math.sin(u * Math.PI); break; case 'blok': o.sx = 1.05; o.sy = .93; break;
      case 'sorak': { const j = Math.abs(Math.sin(t * 4.6)); o.f = j > .4 ? 'sorak2' : 'sorak'; o.y = Math.max(0, j - .4) * .5; break; }
      case 'lesu': jalan(); if (!A.jl) o.f = 'siapb'; o.sy *= .97; break; default: jalan();
    } return o;
  }
  private canGold(s: MatchState, p: Player) { const j = p.holdKind === 'shoot' ? CHARS[p.char].jurus.shoot : p.holdKind === 'through' ? CHARS[p.char].jurus.through : null; return !!j && s.teams[p.team].energy >= JURUS[j].cost; }
  private markers(s: MatchState) {
    const live = s.phase !== 'end' && s.phase !== 'goal' && this.dir.mode !== 'goal'; s.players.forEach((p, i) => { const m = this.marks[i], u = (m.material as THREE.ShaderMaterial).uniforms, r = this.actors[i].c.root.position; m.visible = live; m.position.set(r.x, .02, r.z); const me = p.id === s.ctrl[0]; u.c.value.setStyle(me ? '#ffe14a' : TEAM[p.team], THREE.LinearSRGBColorSpace); u.me.value = me ? 1 : 0; u.t.value = this.time; const g = this.canGold(s, p); u.k.value = me && p.charge > .08 ? (g ? Math.min(1, p.charge / CHARGE_GOLD) : Math.min(1, p.charge / CHARGE_FULL)) : 0; u.gold.value = g && p.charge >= CHARGE_GOLD ? 1 : 0; });
    const me = s.ctrl[0] >= 0 ? s.players[s.ctrl[0]] : null; this.arrow.visible = !!me && live && this.dir.mode === 'match'; if (me) { const r = this.actors[me.id].c.root.position; this.arrow.position.set(r.x, 1.96 + Math.sin(this.time * 5) * .05, r.z); this.arrow.quaternion.copy(this.dir.cam.quaternion); }
    const sh = !!me && me.charge > .12 && me.holdKind === 'shoot' && s.ball.owner === me.id; this.aim.visible = sh && live; if (sh && me) { const mz = this.aimZ, kp = s.players.find(q => q.team === 1 && q.role === 'keeper')!, az = (Math.abs(mz) > .22 ? Math.max(-1, Math.min(1, mz * 1.25)) : (kp.z > 0 ? -1 : 1) * .72) * (PITCH.goalHalf - .32); const x0 = s.ball.x, z0 = s.ball.z, dx = PITCH.hw - x0, dz = az - z0, L = Math.hypot(dx, dz), l = Math.min(L, 4.2); this.aim.scale.set(l, .42, 1); this.aim.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); this.aim.position.set(x0 + dx / L * (l / 2 + .3), .025, z0 + dz / L * (l / 2 + .3)); const u = (this.aim.material as THREE.ShaderMaterial).uniforms; u.t.value = this.time; u.l.value = l; u.c.value.setStyle(this.canGold(s, me) && me.charge >= CHARGE_GOLD ? '#ffd23f' : '#fff6e0', THREE.LinearSRGBColorSpace); }
  }
  aimZ = 0;
  // Resolusi menyesuaikan kemampuan perangkat supaya gerak tetap mulus.
  private avg = 1 / 60; private tuneT = 0; private pr = 0;
  tune(dt: number) { this.avg += (dt - this.avg) * .05; this.tuneT += dt; if (this.tuneT < 1.5) return; this.pr ||= this.renderer.getPixelRatio(); const max = Math.min(devicePixelRatio, this.low ? 1.5 : 2); let n = this.pr; if (this.avg > 1 / 42) n = Math.max(.7, n * .84); else if (this.avg < 1 / 57 && n < max && this.tuneT > 12) n = Math.min(max, n * 1.1); if (n !== this.pr) { this.pr = n; this.renderer.setPixelRatio(n); this.resize(); this.tuneT = 0; } }
  resize() { const c = this.renderer.domElement, p = c.parentElement!; this.renderer.setSize(p.clientWidth, p.clientHeight, false); }
}
