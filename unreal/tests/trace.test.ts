// Merekam laga dari simulasi web: setiap tick, keadaan sebelum dan sesudah, sebagai baris angka. Dibaca parity.cpp.
import { it } from 'vitest';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createMatch, step } from '../../src/sim/match';
import type { Action, Command, MatchState } from '../../src/sim/types';
const idx = (l: string) => { const a = l.split(' '); return (v: string | null | undefined) => v == null ? 0 : a.indexOf(v); };
const CH = idx('bima ucup adit rara jabrik danu'), JU = idx('- halilintar pisang roket siluman bayangan beton benteng'), HO = idx('- shoot pass through'), ST = idx('move windup kick tackle slide skill stumble fall dive wall block hold'), MO = idx('normal finesse chip lob ground through'), AC = idx('- shoot fake pass through skill tackle block slide switch rush save'), PH = idx('kickoff play out goal end');
const act = (a?: Action | null) => { const q = (a ?? {}) as Record<string, never>; return [AC(q.t), MO(q.mode ?? 'normal'), +!!q.jurus, +!!q.lob, +!!q.go, q.dx ?? 0, q.dz ?? 0]; };
export const flat = (s: MatchState): number[] => {
  const o: number[] = [s.tick, PH(s.phase), s.phaseT, s.clock, +s.golden, s.kickTeam, ...s.ctrl, s.rng, s.scorer];
  for (const p of s.players) { const k = p.pending, l = p.ai.plan; o.push(p.x, p.z, p.vx, p.vz, p.face, p.stamina, +p.tired, ST(p.st), p.t, p.dur, p.charge, HO(p.holdKind), +p.hit, p.iframe, p.boost, p.touchCd, p.diveZ, p.diveY, p.diveDir, p.react, p.beton, p.guard, p.rush, p.go, p.receive, p.ai.next, +p.ai.press, +p.ai.saveTried); o.push(...(k ? [1, +(k.kind === 'shot'), MO(k.mode), JU(k.jurus), k.tx, k.ty, k.tz, k.speed, k.curve, k.target] : Array(10).fill(0)), ...(l ? [1, HO(l.kind), l.until, ...act(l.act)] : Array(10).fill(0))); }
  const b = s.ball; o.push(b.x, b.y, b.z, b.vx, b.vy, b.vz, b.ax, b.az, b.aT, b.owner, b.last, b.lastTeam, ...(b.shot ? [1, b.shot.by, b.shot.team, JU(b.shot.jurus), b.shot.force, b.shot.age, b.shot.t0] : Array(7).fill(0)), ...(b.pass ? [1, b.pass.by, b.pass.to, b.pass.team, b.pass.ghost] : Array(5).fill(0)));
  for (const t of s.teams) o.push(t.score, t.energy, t.shots, t.onTarget, t.saves, t.tackles, t.passes, t.poss); return o;
};
it('rekam', () => {
  const dir = process.env.TRACE_DIR!; mkdirSync(dir, { recursive: true }); let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647;
  const acts: Action[] = [{ t: 'shoot', mode: 'normal', jurus: false }, { t: 'shoot', mode: 'normal', jurus: true }, { t: 'shoot', mode: 'finesse', jurus: false }, { t: 'shoot', mode: 'chip', jurus: false }, { t: 'fake' }, { t: 'pass', lob: false }, { t: 'pass', lob: true }, { t: 'pass', lob: false, go: true }, { t: 'through', lob: false, jurus: true }, { t: 'through', lob: true, jurus: false }, { t: 'skill', dx: .7, dz: .5, jurus: false }, { t: 'skill', dx: 1, dz: -.3, jurus: true }, { t: 'tackle' }, { t: 'block' }, { t: 'block' }, { t: 'slide' }, { t: 'switch' }, { t: 'rush' }, { t: 'save' }];
  const T = [['bima', 'rara', 'jabrik'], ['ucup', 'adit', 'danu'], ['ucup', 'rara', 'danu'], ['bima', 'adit', 'jabrik']] as never[];
  for (let m = 0; m < 24; m++) {
    const human = m % 2 === 1, a = m % 4, cfg = { teams: [T[a], T[a ^ 1]] as never, duration: 45, difficulty: (m % 3) as 0, seed: m * 977 + 3, ctrl: [human, false] as [boolean, boolean] }, s = createMatch(cfg), rows: string[] = []; let c: Command = { mx: 0, mz: 0, sprint: false, hold: null };
    rows.push([...(cfg.teams as unknown as string[][]).flat().map(CH), cfg.duration, cfg.difficulty, cfg.seed, +human].join(' '), flat(s).join(' '));
    for (let n = 0; n < 9000 && s.phase !== 'end'; n++) {
      if (n % 25 === 0) c = { mx: R() * 2 - 1, mz: R() * 2 - 1, sprint: R() < .4, hold: (['shoot', 'pass', 'through', null] as const)[Math.floor(R() * 4)], press: R() < .4, second: R() < .3 }; const now: Command = { ...c, act: human && R() < .06 ? acts[Math.floor(R() * acts.length)] : undefined };
      if (now.act) now.hold = null; step(s, human ? { 0: now } : {}); rows.push([+human, now.mx, now.mz, +now.sprint, HO(now.hold), +!!now.press, +!!now.second, ...act(human ? now.act : null)].join(' '), flat(s).join(' '));
    } writeFileSync(`${dir}/${m}.txt`, rows.join('\n') + '\n');
  }
}, 60000);
