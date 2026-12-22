import * as THREE from 'three';
import { PITCH } from '../sim/data';
export type Shot = 'match' | 'windup' | 'track' | 'goal' | 'intro';
/** Kamera siaran tiga-perempat + sisipan sinematik. Hanya membaca posisi tampilan, tidak pernah memengaruhi simulasi. */
export class Director {
  cam = new THREE.PerspectiveCamera(30, 16 / 9, .2, 260); mode: Shot = 'match'; t = 0; private pos = new THREE.Vector3(0, 9.6, 21); private look = new THREE.Vector3(); private wp = new THREE.Vector3(); private wl = new THREE.Vector3(); private fov = 30; shake = 0; subject = new THREE.Vector3(); dir = 1; calm = false; private fx = 0; cine = 0;
  set(m: Shot, subject?: THREE.Vector3, dir = 1) { this.mode = m; this.t = 0; this.dir = dir; if (subject) this.subject.copy(subject); if (m !== 'match' && m !== 'goal') this.snap = m === 'windup' || m === 'intro'; }
  private snap = false;
  update(dt: number, ball: THREE.Vector3, bv: THREE.Vector3, me: THREE.Vector3 | null, aspect: number) {
    this.t += dt; let rate = 5, f = 30; const wide = Math.min(1, Math.max(0, (aspect - 1.6) / .6));
    // potret/aspek sempit butuh lapangan pandang lebih lebar
    const base = aspect < 1 ? 42 : aspect < 1.45 ? 34 : 28 - wide * 4, half = Math.tan(base * Math.PI / 360) * aspect * 21, lim = Math.max(3, PITCH.hw + 3 - half);
    const fx = ball.x * .86 + Math.max(0, ball.x - 7) * .55 + (me ? me.x * .14 : 0) + THREE.MathUtils.clamp(bv.x * .16, -1.8, 1.8); this.fx += (fx - this.fx) * Math.min(1, dt * 3.2); const cx = THREE.MathUtils.clamp(this.fx, -lim, lim + half * .5), bz = THREE.MathUtils.clamp(ball.z, -10, 10);
    const mp = this.wp, ml = this.wl;
    if (this.mode === 'match' || this.calm && this.mode !== 'intro') { const far = 1 - THREE.MathUtils.smoothstep(bz, -1, 8); mp.set(cx * .95, 8.3 - far * .8, 19.4 + bz * .5); ml.set(cx, .45, -1.1 + bz * .66 - far * 1.9); f = base; }
    else if (this.mode === 'windup') { const s = this.subject, k = Math.min(1, this.t / .8); mp.set(s.x + this.dir * (3.3 - k * .3), .72 + k * .08, s.z + 1.9 - k * .25); ml.set(s.x + this.dir * .1, .72, s.z - .1); f = 36 - k * 3; rate = 60; }
    else if (this.mode === 'track') { mp.set(ball.x - this.dir * 4.6, 2.5, ball.z + 5.4); ml.set(ball.x + this.dir * 2.6, .85, ball.z * .7); f = 38; rate = 7; }
    else if (this.mode === 'goal') { const s = this.subject, a = .35 + this.t * .16; mp.set(s.x - this.dir * Math.sin(a) * 3.6, 1.35, s.z + Math.cos(a) * 4.4); ml.set(s.x, 1.05, s.z); f = 32; rate = 4.5; }
    else if (this.mode === 'intro') { const k = Math.min(1, this.t / 1.5), e = 1 - (1 - k) ** 3; mp.set(-7 + 7 * e, 3.2 + 5.1 * e, 15.5 + 3.9 * e); ml.set(1 - e, 2.3 - 1.85 * e, -3 + 2.05 * e); f = 38 + (base - 38) * e; rate = 60; if (k >= 1) this.mode = 'match'; }
    mp.x = THREE.MathUtils.clamp(mp.x, -25, 25); mp.z = Math.min(mp.z, 25); const q = this.snap ? 1 : 1 - Math.exp(-dt * rate); this.snap = false; this.pos.lerp(mp, q); this.look.lerp(ml, q); this.fov += (f - this.fov) * q; this.cine = this.mode === 'match' ? 0 : 1;
    const c = this.cam; c.position.copy(this.pos); if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.2); const s = this.shake * this.shake * .22; if (!this.calm) { c.position.x += (Math.random() - .5) * s; c.position.y += (Math.random() - .5) * s; } } c.fov = this.fov; c.aspect = aspect; c.lookAt(this.look); c.updateProjectionMatrix();
  }
}
