// Keadaan laga sebagai baris angka; urutannya sama dengan io() di rows.h.
import type { Action, MatchState } from '../../src/sim/types';
export const idx = (l: string) => { const a = l.split(' '); return (v: string | null | undefined) => v == null ? 0 : a.indexOf(v); };
export const CH = idx('bima ucup adit rara jabrik danu'), JU = idx('- halilintar pisang roket siluman bayangan beton benteng'), HO = idx('- shoot pass through'), ST = idx('move windup kick tackle slide skill stumble fall dive wall block hold'), MO = idx('normal finesse chip lob ground through'), AC = idx('- shoot fake pass through skill tackle block slide switch rush save'), PH = idx('kickoff play out goal end');
export const actRow = (a?: Action | null) => { const q = (a ?? {}) as Record<string, never>; return [AC(q.t), MO(q.mode ?? 'normal'), +!!q.jurus, +!!q.lob, +!!q.go, q.dx ?? 0, q.dz ?? 0]; };
export const flat = (s: MatchState): number[] => {
  const o: number[] = [s.tick, PH(s.phase), s.phaseT, s.clock, +s.golden, s.kickTeam, ...s.ctrl, s.rng, s.scorer];
  for (const p of s.players) { const k = p.pending, l = p.ai.plan; o.push(p.x, p.z, p.vx, p.vz, p.face, p.stamina, +p.tired, ST(p.st), p.t, p.dur, p.charge, HO(p.holdKind), +p.hit, p.iframe, p.boost, p.touchCd, p.diveZ, p.diveY, p.diveDir, p.react, p.beton, p.guard, p.rush, p.go, p.receive, p.ai.next, +p.ai.press, +p.ai.saveTried); o.push(...(k ? [1, +(k.kind === 'shot'), MO(k.mode), JU(k.jurus), k.tx, k.ty, k.tz, k.speed, k.curve, k.target] : Array(10).fill(0)), ...(l ? [1, HO(l.kind), l.until, ...actRow(l.act)] : Array(10).fill(0))); }
  const b = s.ball; o.push(b.x, b.y, b.z, b.vx, b.vy, b.vz, b.ax, b.az, b.aT, b.owner, b.last, b.lastTeam, ...(b.shot ? [1, b.shot.by, b.shot.team, JU(b.shot.jurus), b.shot.force, b.shot.age, b.shot.t0] : Array(7).fill(0)), ...(b.pass ? [1, b.pass.by, b.pass.to, b.pass.team, b.pass.ghost] : Array(5).fill(0)));
  for (const t of s.teams) o.push(t.score, t.energy, t.shots, t.onTarget, t.saves, t.tackles, t.passes, t.poss); return o;
};
