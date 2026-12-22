// Merekam tampilan versi web: posisi tulang, kamera, dan perintah dari tombol. Dibandingkan oleh view_parity.cpp.
import { it, vi } from 'vitest';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
const pen: object = new Proxy(() => { }, { get: () => pen, apply: () => pen, set: () => true });
Object.assign(globalThis, { matchMedia: () => ({ matches: false }), addEventListener: () => { }, document: { createElement: () => ({ getContext: () => pen }), createElementNS: () => ({}) } });
let clock = 0; vi.spyOn(performance, 'now').mockImplementation(() => clock);
import { createMatch, step } from '../../src/sim/match';
import type { Command, GameEvent, MatchState } from '../../src/sim/types';
import { flat, idx, actRow, HO, CH } from './rows';
const seedR = (q: number) => () => (q = q * 16807 % 2147483647) / 2147483647;
it('rekam tampilan', async () => {
  const { Stage } = await import('../../src/view/stage'), { Character } = await import('../../src/view/character'), { PEOPLE } = await import('../../src/view/people'), { LOOKS } = await import('../../src/view/looks'), { Director } = await import('../../src/view/camera'), { Input } = await import('../../src/input/input'), PZ = await import('../../src/view/poses'), { angDiff } = await import('../../src/sim/util'); void angDiff;
  const dir = process.env.TRACE_DIR! + '/view'; mkdirSync(dir, { recursive: true }); const b = gunzipSync(readFileSync('src/assets/people/anak.bin')), H = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { id: string; rest: number[][]; wrist: number[][] }[];
  const V = (a: number[]) => new THREE.Vector3(...a as [number, number, number]), geo = () => { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['skinIndex', 4], ['skinWeight', 4], ['aKind', 1]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), n)); return g; }; const T = new THREE.Texture();
  for (const h of H) PEOPLE.set(h.id, { rest: h.rest.map(V), wrist: h.wrist.map(V), skin: geo(), cloth: geo(), fold: T, head: [0, 1.3, .08, .19], hem: .5 });
  const noop = new Proxy({}, { get: () => () => { } }), btns = ['pass', 'through', 'shoot', 'sprint', 'skill'] as const, camM = idx('match windup track goal intro');
  for (let m = 0; m < 6; m++) {
    const R = seedR(m * 91 + 5), teams = m % 2 ? [['ucup', 'rara', 'danu'], ['bima', 'adit', 'jabrik']] : [['bima', 'rara', 'jabrik'], ['ucup', 'adit', 'danu']], cfg = { teams: teams as never, duration: 30, difficulty: (m % 3) as 0, seed: m * 131 + 7, ctrl: [true, false] as [boolean, boolean] }; const s: MatchState = createMatch(cfg), out: string[] = [[...teams.flat().map(CH), cfg.duration, cfg.difficulty, cfg.seed, 1].join(' ')]; clock = 0; const input = new Input(() => s), cam = new Director(); let sx = 0, sz = 0;
    const actors = s.players.map(p => { const c = new Character(LOOKS[p.char], p.char); (c as unknown as { lastPos: THREE.Vector3 }).lastPos.set(p.x, 0, p.z); c.root.position.set(p.x, 0, p.z); c.root.rotation.y = p.face; const A = { c, pose: PZ.basePose(), ph: p.id * 1.3, yaw: p.face, foot: 0, mood: 'calm', moodT: 0, blink: 1, ghosts: [], gi: 0, gt: 0, lx: p.x, lz: p.z, vel: PZ.zeroPose(), svx: 0, svz: 0, kt: 9, kd: 0, kb: 0 }; c.apply(A.pose, 1 / 60); return A; });
    const fake = { actors, time: 0, dir: { mode: 'match', t: 0, cam: cam.cam }, fx: noop, snd: noop, world: {}, shownGold: false, side: (Stage.prototype as never as { side: unknown }).side, canGold: () => false }, draw = (Stage.prototype as never as { actor: (...a: unknown[]) => void }).actor;
    for (let n = 0; n < 2600 && s.phase !== 'end'; n++) {
      clock += 1000 / 60; const ops: number[] = []; if (R() < .10) { const i = Math.floor(R() * 5); if (input.isDown(btns[i])) { if (R() < .35) { const dx = R() * 80 - 40, dy = R() * 80 - 40; input.drag(btns[i], dx, dy); ops.push(2, i, dx, dy); } input.release(btns[i]); ops.push(1, i, 0, 0); } else { input.press(btns[i]); ops.push(0, i, 0, 0); } } if (R() < .01) { input.useSmart(); ops.push(3, 0, 0, 0); } if (R() < .05) { sx = R() < .2 ? 0 : R() * 2 - 1; sz = R() < .2 ? 0 : R() * 2 - 1; } input.stickX = sx; input.stickZ = sz;
      const c: Command = input.command(); const cmd = [c.mx, c.mz, +c.sprint, HO(c.hold), +!!c.press, +!!c.second, ...actRow(c.act)], ev: GameEvent[] = step(s, { 0: c }), kicks: number[] = [];
      for (const e of ev) if (e.e === 'kick') { const K = actors[e.by]; K.kt = 0; K.kb = e.kind === 'shot' ? .65 + .35 * e.power : e.kind === 'lob' ? .5 : .22; K.kd = e.kind === 'shot' ? .66 : .46; kicks.push(e.by, +(e.kind === 'shot'), +(e.kind === 'lob'), e.power); }
      if (R() < .008) { const k = (['match', 'windup', 'track', 'goal', 'intro'] as const)[Math.floor(R() * 5)], q = s.players[Math.floor(R() * 6)]; cam.set(k, new THREE.Vector3(q.x, 0, q.z), q.team ? -1 : 1); ops.push(4, camM(k), q.x, q.z, 5, q.team ? -1 : 1, 0, 0); }
      fake.time += 1 / 60; const pts: number[] = []; for (const p of s.players) { draw.call(fake, s, p, p.x, p.z, 1 / 60, 1 / 60); const r = actors[p.id].c; r.root.scale.setScalar(1); r.root.updateMatrixWorld(true); const iv = r.root.matrixWorld.clone().invert(); pts.push(r.root.rotation.y); for (const q of [n % 15, (n * 7 + 3) % 15, 14]) { const M = iv.clone().multiply(r.bones[q].matrixWorld); for (const v of [[0, 0, 0], [1, 0, 0], [0, 1, 0]]) pts.push(...V(v).applyMatrix4(M).toArray()); } }
      const me = s.players[s.ctrl[0]], asp = [2.16, 1.5, .6][m % 3]; cam.update(1 / 60, new THREE.Vector3(s.ball.x, s.ball.y, s.ball.z), new THREE.Vector3(s.ball.vx, 0, 0), new THREE.Vector3(me.x, 0, me.z), asp); const cp = cam.cam, look = (cam as unknown as { look: THREE.Vector3 }).look;
      out.push([ops.length / 4, ...ops].join(' '), [sx, sz, clock, asp].join(' '), cmd.join(' '), flat(s).join(' '), [kicks.length / 4, ...kicks].join(' '), pts.join(' '), [...cp.position.toArray(), ...look.toArray(), cp.fov].join(' '));
    } writeFileSync(`${dir}/${m}.txt`, out.join('\n') + '\n');
  }
}, 100000);
