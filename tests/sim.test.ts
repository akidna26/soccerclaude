import { describe, expect, it } from 'vitest';
import { blockMode, createMatch, snapshot, step } from '../src/sim/match';
import { launch, newBall, crossing } from '../src/sim/ball';
import { PITCH } from '../src/sim/data';
import type { Command, Config, GameEvent, MatchState } from '../src/sim/types';

const cfg = (o: Partial<Config> = {}): Config => ({ teams: [['bima', 'rara', 'jabrik'], ['ucup', 'adit', 'danu']], duration: 180, difficulty: 1, seed: 5, ctrl: [false, false], ...o });
const run = (s: MatchState, n: number, c: () => Partial<Record<0 | 1, Command>> = () => ({})) => { const ev: GameEvent[] = []; for (let i = 0; i < n; i++) ev.push(...step(s, c())); return ev; };
const cmd = (o: Partial<Command> = {}): Command => ({ mx: 0, mz: 0, sprint: false, hold: null, ...o });
/** Lapangan kosong: penyerang di titik tertentu, lawan disingkirkan. */
function solo(char: 'bima' | 'rara' | 'adit' | 'ucup' = 'bima', x = PITCH.hw - 8) {
  const s = createMatch(cfg({ ctrl: [true, false], teams: [[char, char === 'rara' ? 'bima' : 'rara', 'jabrik'], ['ucup', 'adit', 'danu']] }));
  run(s, 95, () => ({ 0: cmd() })); const b = s.ball; for (const p of s.players) { p.st = 'move'; p.vx = p.vz = 0; } s.players[0].x = x; s.players[0].z = 0; s.players[1].x = 4; s.players[1].z = 5; s.players[3].x = s.players[4].x = -12; b.owner = 0; b.x = x; b.z = 0; s.ctrl[0] = 0; s.teams[0].energy = 100; return s;
}
const goalAt = (y: number, z: number) => { const s = solo(); s.ball.owner = -1; s.players[5].x = PITCH.hw; s.players[5].z = -5; s.players[5].st = 'fall'; s.players[5].dur = 9; Object.assign(s.ball, { x: PITCH.hw - .3, y, z, vx: 20, vy: 0, vz: 0, last: 0, lastTeam: 0 }); s.players[0].x = 0; return { s, ev: run(s, 6, () => ({ 0: cmd() })) }; };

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
  const foe = (x: number) => { const s = solo(); const o = s.players[3]; o.x = x; o.z = 0; s.ball.owner = 3; s.ball.last = 3; s.ball.lastTeam = 1; s.ball.x = x - .5; s.ball.z = 0; return s; };
  it('Bek ke-2: rekan mendekati pembawa bola', () => { const gap = (second: boolean) => { const s = foe(-2); s.players[3].st = 'stumble'; s.players[3].dur = 9; s.players[0].x = 9; s.players[1].x = 3; s.players[1].z = 6; let m = 99; for (let i = 0; i < 70 && s.ball.owner === 3; i++) { step(s, { 0: cmd({ second }) }); m = Math.min(m, Math.hypot(s.players[1].x - s.players[3].x, s.players[1].z - s.players[3].z)); } return m; }; expect(gap(true)).toBeLessThan(1.6); expect(gap(true)).toBeLessThan(gap(false)); });
  it('kiper maju meninggalkan garis gawang', () => { const s = foe(-PITCH.hw + 5.5); const k = s.players[2], x = k.x; step(s, { 0: cmd({ act: { t: 'rush' } }) }); expect(k.rush).toBeGreaterThan(0); let far = 0; for (let i = 0; i < 45; i++) { step(s, { 0: cmd() }); far = Math.max(far, k.x - x); } expect(far).toBeGreaterThan(1); });
  it('umpan lalu lari: pengumpan berlari ke depan', () => { const s = solo('adit', -3); s.players[1].x = -1; const x = s.players[0].x; step(s, { 0: cmd({ mx: .4, mz: .9, act: { t: 'pass', lob: false, go: true } }) }); run(s, 70, () => ({ 0: cmd() })); expect(s.players[0].x - x).toBeGreaterThan(2); });
  it('tahan Rebut: mengejar lawan lalu merebut tanpa ketukan tambahan', () => { let won = 0; for (let sd = 0; sd < 20; sd++) { const s = foe(-2); s.rng = sd * 77 + 1; s.players[0].x = -7; s.players[3].st = 'stumble'; s.players[3].dur = 9; let n = 0; while (n++ < 240 && !run(s, 1, () => ({ 0: cmd({ press: true }) })).some(e => e.e === 'tackleWin' && s.players[e.by].team === 0)); if (n < 240) won++; } expect(won).toBeGreaterThan(14); });
  it('Blok dekat bola liar = Halau: bola dibuang menjauhi gawang sendiri', () => { const s = foe(-PITCH.hw + 6); const b = s.ball; b.owner = -1; b.x = -PITCH.hw + 5; b.z = 1; b.vx = b.vz = 0; b.y = .15; s.players[0].x = b.x - .8; s.players[0].z = 1; s.players[3].x = 5; expect(blockMode(s, 0)).toBe('clear'); const ev = step(s, { 0: cmd({ act: { t: 'block' } }) }); expect(ev.some(e => e.e === 'clear')).toBe(true); run(s, 45, () => ({ 0: cmd() })); expect(b.x).toBeGreaterThan(-PITCH.hw + 12); });
  it('Blok memasang badan di jalur tembakan', () => { const n = (block: boolean) => { let k = 0; for (let z = 0; z < 12; z++) { const s = foe(-8); const b = s.ball, tz = -1.2 + z * .2; s.players[3].x = 9; s.players[4].x = 9; s.players[1].x = 9; s.players[0].x = -12; s.players[0].z = 1.1; b.owner = -1; b.y = .3; launch(b, -PITCH.hw, .8, tz, 18, 0); b.shot = { by: 3, team: 1, jurus: null, force: 0, age: 0, t0: .7 }; const ev = [...step(s, { 0: cmd(block ? { act: { t: 'block' } } : {}) }), ...run(s, 40, () => ({ 0: cmd() }))]; if (ev.some(e => e.e === 'block' && e.by === 0)) k++; } return k; }; expect(n(false)).toBeLessThan(4); expect(n(true)).toBeGreaterThan(9); });
  it('Blok saat tembakan masuk membantu kiper walau tenaga jurus habis', () => { const goals = (guard: boolean) => { let g = 0; for (let i = 0; i < 150; i++) { const s = foe(-PITCH.hw + 12); s.rng = i * 991 + 7; s.teams[0].energy = 0; for (const q of [0, 1, 3, 4]) { s.players[q].x = 12; } const b = s.ball; b.owner = -1; b.y = .3; launch(b, -PITCH.hw, .9, (i % 7 - 3) * .42, 20, 0); b.shot = { by: 3, team: 1, jurus: null, force: 0, age: 0, t0: .6 }; const ev = [...step(s, { 0: cmd(guard ? { act: { t: 'block' } } : {}) }), ...run(s, 60, () => ({ 0: cmd() }))]; if (ev.some(e => e.e === 'goal')) g++; } return g; }; const a = goals(false), c = goals(true); console.log({ tanpaTangkis: a, denganTangkis: c }); expect(c).toBeLessThan(a * .75); });
  it('jurus kiper butuh ancaman nyata', () => { const s = solo(); const e = s.teams[0].energy; step(s, { 0: cmd({ act: { t: 'save' } }) }); expect(s.teams[0].energy).toBeGreaterThanOrEqual(e); });
});
describe('arsitektur', () => {
  it('snapshot diputar ulang dengan hasil identik', () => { const a = createMatch(cfg()); run(a, 900); const b = snapshot(a); run(a, 1500); run(b, 1500); expect(b).toEqual(a); });
});
describe('AI lawan AI', () => {
  it('bola tidak pernah telantar, juga saat pemain manusia diam atau asal gerak', () => {
    let worst = 0; for (let sd = 0; sd < 120; sd++) { const s = createMatch(cfg({ seed: sd * 31 + 1, difficulty: sd % 3 as 0, ctrl: [true, false] })); let loose = 0, c = cmd(), n = 0; while (s.phase !== 'end' && n < 12000) { if (sd % 2 && n % 40 === 0) c = cmd({ mx: Math.sin(n * sd), mz: Math.cos(n * sd * 1.3) }); n++; step(s, { 0: c }); loose = s.phase === 'play' && s.ball.owner < 0 ? loose + 1 : 0; worst = Math.max(worst, loose / 60); } }
    expect(worst).toBeLessThan(8);
  }, 60000);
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
    expect(g / 60).toBeGreaterThan(1.5); expect(g / 60).toBeLessThan(6);
    for (const k of ['halilintar', 'pisang', 'roket']) { const [n, m] = js2[k]; expect(m / n).toBeLessThan(.8); }
  }, 60000);
});
