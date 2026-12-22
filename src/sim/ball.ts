import type { Ball, GameEvent, MatchState } from './types';
import { BALL_R, GRAV, PITCH, TICK } from './data';
import { clamp } from './util';

export function newBall(): Ball {
  return { x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, ax: 0, az: 0, aT: 0, owner: -1, last: -1, lastTeam: -1, shot: null, pass: null };
}
/** Free flight aimed so the ball passes exactly through (tx,ty,tz), curve included. Returns flight time. */
export function launch(b: Ball, tx: number, ty: number, tz: number, speed: number, curve: number): number {
  const dx = tx - b.x, dz = tz - b.z, d = Math.max(.01, Math.hypot(dx, dz)), t = d / speed, ux = dx / d, uz = dz / d;
  b.ax = -uz * curve; b.az = ux * curve; b.aT = curve ? t : 0;
  b.vx = ux * speed - b.ax * t / 2; b.vz = uz * speed - b.az * t / 2;
  b.vy = (ty - b.y + .5 * GRAV * t * t) / t;
  b.owner = -1;
  return t;
}
/** Rolling pass that arrives at `arrive` m/s. */
export const ROLL = 2.6;
export function roll(b: Ball, tx: number, tz: number, arrive: number, min = 7, max = 19) {
  const dx = tx - b.x, dz = tz - b.z, d = Math.max(.01, Math.hypot(dx, dz));
  const v = clamp(Math.sqrt(arrive * arrive + 2 * ROLL * d), min, max);
  b.vx = dx / d * v; b.vz = dz / d * v; b.vy = 0; b.y = BALL_R; b.ax = b.az = b.aT = 0; b.owner = -1;
}
/** Predict lateral position when the ball reaches plane x=px. knowCurve=false models a keeper fooled by spin. */
export function crossing(b: Ball, px: number, knowCurve = true): { t: number; z: number; y: number } | null {
  if (Math.abs(b.vx) < .5) return null;
  let t = (px - b.x) / b.vx; if (t < 0) return null;
  if (b.aT > 0 && b.ax) { const q = b.vx * b.vx + 2 * b.ax * (px - b.x); if (q > 0) { const r = (-b.vx + Math.sign(b.vx) * Math.sqrt(q)) / b.ax; if (r > 0) t = r; } }
  if (t > 2.2) return null;
  const z = b.z + b.vz * t + (knowCurve && b.aT > 0 ? .5 * b.az * t * t : 0);
  let y = b.y + b.vy * t - .5 * GRAV * t * t; if (b.y < .3 && Math.abs(b.vy) < 1) y = BALL_R;
  return { t, z, y: Math.max(BALL_R, y) };
}
export function stepBall(s: MatchState, ev: GameEvent[]) {
  const b = s.ball, dt = TICK;
  if (b.shot) b.shot.age += dt;
  if (b.pass) b.pass.ghost = Math.max(0, b.pass.ghost - dt);
  if (b.owner >= 0) return;
  if (b.aT > 0) { b.vx += b.ax * dt; b.vz += b.az * dt; b.aT -= dt; }
  b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - .5 * GRAV * dt * dt;
  if (b.y > BALL_R + .001 || b.vy > 0) b.vy -= GRAV * dt;
  if (b.y <= BALL_R) {
    b.y = BALL_R;
    if (b.vy < -1.6) { ev.push({ e: 'bounce', v: -b.vy }); b.vy *= -.52; const k = b.shot ? .86 : .70; b.vx *= k; b.vz *= k; b.aT = 0; }
    else {
      b.vy = 0; const v = Math.hypot(b.vx, b.vz);
      if (v > 0 && b.aT <= 0) { const k = Math.max(0, v - (ROLL + v * .05) * dt) / v; b.vx *= k; b.vz *= k; }
    }
  }
  // Aturan kampung: tidak ada out samping, bola mantul dari pagar.
  if (Math.abs(b.z) > PITCH.wallZ && Math.sign(b.vz) === Math.sign(b.z)) { b.z = Math.sign(b.z) * PITCH.wallZ; if (Math.abs(b.vz) > 2) ev.push({ e: 'wall' }); b.vz *= -.55; b.vx *= .8; b.aT = 0; b.shot = null; }
  if (Math.abs(b.x) > PITCH.wallX + 1.6) { b.vx *= -.2; b.x = Math.sign(b.x) * (PITCH.wallX + 1.6); b.vz *= .4; }
}
