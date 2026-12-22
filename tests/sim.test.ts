import { describe, expect, it } from 'vitest';
import { createMatch, snapshot, step } from '../src/sim/match';
import { launch, newBall, crossing } from '../src/sim/ball';
import { PITCH } from '../src/sim/data';
import type { Command, Config, GameEvent, MatchState } from '../src/sim/types';

const cfg = (o: Partial<Config> = {}): Config => ({ teams: [['bima', 'rara', 'jabrik'], ['ucup', 'adit', 'danu']], duration: 180, difficulty: 1, seed: 5, ctrl: [false, false], ...o });
const run = (s: MatchState, n: number, c: () => Partial<Record<0 | 1, Command>> = () => ({})) => { const ev: GameEvent[] = []; for (let i = 0; i < n; i++) ev.push(...step(s, c())); return ev; };
const cmd = (o: Partial<Command> = {}): Command => ({ mx: 0, mz: 0, sprint: false, hold: null, ...o });
/** Lapangan kosong: penyerang di titik tertentu, lawan disingkirkan. */
function solo(char: 'bima' | 'rara' | 'adit' | 'ucup' = 'bima', x = 8) {
  const s = createMatch(cfg({ ctrl: [true, false], teams: [[char, char === 'rara' ? 'bima' : 'rara', 'jabrik'], ['ucup', 'adit', 'danu']] }));
  run(s, 95, () => ({ 0: cmd() })); const b = s.ball; for (const p of s.players) { p.st = 'move'; p.vx = p.vz = 0; } s.players[0].x = x; s.players[0].z = 0; s.players[1].x = 4; s.players[1].z = 5; s.players[3].x = s.players[4].x = -12; b.owner = 0; b.x = x; b.z = 0; s.ctrl[0] = 0; s.teams[0].energy = 100; return s;
}
const goalAt = (y: number, z: number) => { const s = solo(); s.ball.owner = -1; s.players[5].x = 16; s.players[5].z = -5; s.players[5].st = 'fall'; s.players[5].dur = 9; Object.assign(s.ball, { x: 15.7, y, z, vx: 20, vy: 0, vz: 0, last: 0, lastTeam: 0 }); s.players[0].x = 0; return { s, ev: run(s, 6, () => ({ 0: cmd() })) }; };

describe('bola', () => {
  it('melewati target persis, termasuk lintasan melengkung', () => { for (const curve of [0, 13, -26]) { const b = newBall(); b.x = 4; b.z = 1; launch(b, 16, 1, -1.2, 20, curve); const c = crossing(b, 16)!; expect(c.z).toBeCloseTo(-1.2, 1); expect(c.y).toBeCloseTo(1, 1); } });
});
describe('gawang sandal', () => {
  it('gol sah dihitung tepat sekali', () => { const { s, ev } = goalAt(.6, .5); expect(ev.filter(e => e.e === 'goal')).toHaveLength(1); expect(s.teams[0].score).toBe(1); run(s, 60); expect(s.teams[0].score).toBe(1); });
  it('terlalu tinggi atau melebar bukan gol', () => { for (const [y, z] of [[2.3, 0], [.6, 2.4], [.6, -2.4]]) { const { s } = goalAt(y, z); expect(s.teams[0].score).toBe(0); expect(s.phase).toBe('out'); } });
  it('bola rendah mengenai sandal memantul', () => { const { s, ev } = goalAt(.15, PITCH.goalHalf); expect(ev.some(e => e.e === 'post')).toBe(true); expect(s.teams[0].score).toBe(0); });
  it('restart setelah gol: tim kebobolan memegang bola', () => { const { s } = goalAt(.6, 0); run(s, 3.6 * 60); expect(s.phase).toBe('kickoff'); expect(s.players[s.ball.owner].team).toBe(1); expect(Math.abs(s.ball.x)).toBeLessThan(1); });
});
describe('aksi', () => {
  const hold = (s: MatchState, n: number, k: 'shoot' | 'through') => run(s, n, () => ({ 0: cmd({ hold: k }) }));
  it('tahan lebih lama menghasilkan tembakan lebih cepat', () => { const v = [4, 34].map(n => { const s = solo(); hold(s, n, 'shoot'); step(s, { 0: cmd({ act: { t: 'shoot', mode: 'normal', jurus: false } }) }); for (let i = 0; i < 30 && !s.ball.shot; i++) step(s, { 0: cmd() }); return Math.hypot(s.ball.vx, s.ball.vz); }); expect(v[1]).toBeGreaterThan(v[0] + 4); });
  it('jurus tembak memakai tenaga dan memicu event sekali', () => { const s = solo(); step(s, { 0: cmd({ act: { t: 'shoot', mode: 'normal', jurus: true } }) }); expect(s.teams[0].energy).toBeLessThan(55); const ev = run(s, 40, () => ({ 0: cmd() })); expect(ev.filter(e => e.e === 'jurus' && e.jurus === 'halilintar')).toHaveLength(1); });
  it('tanpa tenaga, jurus turun jadi tembakan biasa', () => { const s = solo(); s.teams[0].energy = 5; step(s, { 0: cmd({ act: { t: 'shoot', mode: 'normal', jurus: true } }) }); const ev = run(s, 30, () => ({ 0: cmd() })); expect(ev.some(e => e.e === 'jurus')).toBe(false); expect(s.teams[0].shots).toBe(1); });
  it('umpan sampai ke rekan dan kontrol ikut pindah', () => { const s = solo('adit'); const ev = [...step(s, { 0: cmd({ mx: -.6, mz: .8, act: { t: 'pass', lob: false } }) }), ...run(s, 90, () => ({ 0: cmd() }))]; expect(s.ctrl[0]).toBe(1); expect(ev.some(e => e.e === 'trap' && e.by === 1)).toBe(true); });
  it('ganti pemain memindahkan kontrol', () => { const s = solo(); s.ball.owner = 3; s.ball.x = -12; const a = s.ctrl[0]; step(s, { 0: cmd({ act: { t: 'switch' } }) }); expect(s.ctrl[0]).not.toBe(a); });
  it('jurus kiper butuh ancaman nyata', () => { const s = solo(); const e = s.teams[0].energy; step(s, { 0: cmd({ act: { t: 'save' } }) }); expect(s.teams[0].energy).toBeGreaterThanOrEqual(e); });
});
describe('arsitektur', () => {
  it('snapshot diputar ulang dengan hasil identik', () => { const a = createMatch(cfg()); run(a, 900); const b = snapshot(a); run(a, 1500); run(b, 1500); expect(b).toEqual(a); });
});
describe('AI lawan AI', () => {
  it('60 laga selesai, seimbang, tanpa bola hilang atau jurus auto-gol', () => {
    let g = 0, shots = 0, sv = 0, w = [0, 0], tk = 0, js = 0, jg = 0, js2: Record<string, number[]> = {}, passes = 0, ic = 0;
    for (let i = 0; i < 60; i++) {
      const s = createMatch(cfg({ seed: i * 977 + 3 })); let n = 0;
      while (s.phase !== 'end' && n++ < 30000) for (const e of step(s, {})) {
        if (!Number.isFinite(s.ball.x + s.ball.y + s.ball.z)) throw new Error('NaN');
        if (e.e === 'jurus') { (js2[e.jurus] ??= [0, 0])[0]++; js++; } if (e.e === 'goal' && e.jurus) { js2[e.jurus][1]++; jg++; } if (e.e === 'intercept') ic++;
      }
      expect(s.phase).toBe('end'); for (const T of s.teams) { g += T.score; shots += T.shots; sv += T.saves; tk += T.tackles; passes += T.passes; } if (s.teams[0].score !== s.teams[1].score) w[s.teams[0].score > s.teams[1].score ? 0 : 1]++;
    }
    console.log({ golPerLaga: g / 60, tembakan: shots / 60, saves: sv / 60, tackles: tk / 60, passes: passes / 60, ic: ic / 60, menang: w, jurus: js2 });
    expect(g / 60).toBeGreaterThan(2); expect(g / 60).toBeLessThan(11);
    for (const k of ['halilintar', 'pisang', 'roket']) { const [n, m] = js2[k]; expect(m / n).toBeLessThan(.8); }
  }, 60000);
});
