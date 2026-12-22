import type { Action, Command, MatchState, Player } from './types';
import { CHARGE_FULL, CHARGE_GOLD, CHARS, JURUS, PITCH } from './data';
import { clamp, dirOf, rnd } from './util';
import { crossing } from './ball';

const LEVEL = [
  { react: .42, press: .72, tackle: .30, aim: .55, jurus: .25, save: .25 },
  { react: .26, press: .9, tackle: .55, aim: .8, jurus: .55, save: .55 },
  { react: .15, press: 1, tackle: .85, aim: 1, jurus: .85, save: .85 },
];
export const levelOf = (s: MatchState, team: number) => LEVEL[s.cfg.ctrl[team] ? 1 : s.cfg.difficulty];
const idle = (): Command => ({ mx: 0, mz: 0, sprint: false, hold: null });

function go(c: Command, p: Player, x: number, z: number, near = .35, sprintAt = 99) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  if (d < near) return; const k = clamp(d / 1.2, .25, 1);
  c.mx = dx / d * k; c.mz = dz / d * k; c.sprint = d > sprintAt && p.stamina > 25;
}
/** Titik temu bola bebas: waktu termuda di mana pemain sempat sampai. */
export function meet(s: MatchState, p: Player): { x: number; z: number; t: number } {
  const b = s.ball, v = 4.2 + CHARS[p.char].stats.speed * .033; let x = b.x, z = b.z, vx = b.vx, vz = b.vz;
  for (let t = 0; t < 3.5; t += .1) {
    if (Math.hypot(x - p.x, z - p.z) < v * t + .5) return { x, z, t };
    x += vx * .1; z += vz * .1; vx *= .965; vz *= .965;
    if (Math.abs(z) > PITCH.wallZ) vz *= -.55;
  }
  return { x: clamp(x, -PITCH.hw, PITCH.hw), z, t: 3.5 + Math.hypot(x - p.x, z - p.z) / v };
}

export function aiCommand(s: MatchState, p: Player): Command {
  const c = idle(); if (s.phase !== 'play') return c;
  return p.role === 'keeper' ? keeperAi(s, p, c) : fieldAi(s, p, c);
}

function keeperAi(s: MatchState, p: Player, c: Command): Command {
  const b = s.ball, dir = dirOf(p.team), gx = -dir * PITCH.hw, L = levelOf(s, p.team);
  if (p.st === 'hold') {
    if (p.t > 1.1 + ((p.id % 3) % 2) * .3) {
      const mates = s.players.filter(q => q.team === p.team && q.role === 'field');
      const m = mates.map(q => ({ q, open: Math.min(...s.players.filter(o => o.team !== p.team).map(o => Math.hypot(o.x - q.x, o.z - q.z))) })).sort((a, b) => b.open - a.open)[0];
      const dx = m.q.x - p.x, dz = m.q.z - p.z, d = Math.hypot(dx, dz); c.mx = dx / d; c.mz = dz / d;
      c.act = { t: 'pass', lob: d > 9 };
    }
    return c;
  }
  if (b.owner === p.id) { c.mx = dir; c.act = { t: 'pass', lob: false }; return c; }
  // jurus kiper saat ada tembakan jurus
  if (b.shot && b.shot.team !== p.team && s.ctrl[p.team] < 0 && !p.ai.saveTried) {
    const cr = crossing(b, gx);
    if (cr && Math.abs(cr.z) < PITCH.goalHalf + .4 && cr.t < .42) { p.ai.saveTried = true; if (rnd(s) < (b.shot.jurus ? L.save : L.save * .22)) c.act = { t: 'save' }; }
  }
  if (!b.shot) p.ai.saveTried = false;
  const free = b.owner < 0 && !b.shot;
  if (free && Math.abs(b.x - gx) < 6 && Math.abs(b.z) < 5.4) {
    const m = meet(s, p); const opp = Math.min(...s.players.filter(o => o.team !== p.team).map(o => meet(s, o).t));
    if (m.t < opp + .1) { go(c, p, m.x, m.z, .05, .5); return c; }
  }
  const bd = Math.hypot(b.x - gx, b.z), out = clamp(bd * .13, .5, 1.9), ang = Math.atan2(b.z, Math.abs(b.x - gx) + .5);
  go(c, p, gx + dir * out * Math.cos(ang), clamp(out * Math.sin(ang) * 1.25, -1.35, 1.35), .08);
  return c;
}

function fieldAi(s: MatchState, p: Player, c: Command): Command {
  const b = s.ball, dir = dirOf(p.team), gx = dir * PITCH.hw, L = levelOf(s, p.team), now = s.tick / 60, st = CHARS[p.char].stats;
  const mates = s.players.filter(q => q.team === p.team && q.id !== p.id && q.role === 'field'), mate = mates[0];
  const opps = s.players.filter(q => q.team !== p.team), of = opps.filter(q => q.role === 'field');
  const owner = b.owner >= 0 ? s.players[b.owner] : null;

  if (owner?.id === p.id) {
    const near = of.map(o => ({ o, d: Math.hypot(o.x - p.x, o.z - p.z) })).sort((a, b) => a.d - b.d)[0], gd = Math.hypot(gx - p.x, p.z);
    const pl = p.ai.plan;
    if (pl) {
      const kp = opps.find(o => o.role === 'keeper')!; const side = kp.z > p.z * .15 ? -1 : 1;
      const tz = side * (.35 + L.aim * .55); const dx = gx - p.x, dz = side * 1.4 - p.z, d = Math.hypot(dx, dz);
      if (pl.kind === 'shoot') { c.mx = dx / d * .6; c.mz = clamp(dz / d * .4 + tz * .8, -1, 1); }
      else if (mate) { const ex = mate.x - p.x, ez = mate.z - p.z, e = Math.hypot(ex, ez) || 1; c.mx = ex / e; c.mz = ez / e; }
      if (now >= pl.until) { c.act = pl.act; p.ai.plan = null; p.ai.next = now + .3; } else c.hold = pl.kind;
      return c;
    }
    // menggiring: ke gawang sambil menghindari lawan
    let ax = (gx - dir * 3) - p.x, az = -p.z * .5; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
    for (const o of of) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 4 && (o.x - p.x) * dir > -1) { const w = (4 - d) / 4 * 1.5; az += (Math.abs(dz) < .3 ? ((p.id % 3) % 2 ? 1 : -1) : Math.sign(dz)) * w; ax += dx / d * w * .25; } }
    if (Math.abs(p.z) > PITCH.hd - 1.5) az -= Math.sign(p.z) * 1.2;
    const m = Math.hypot(ax, az) || 1; c.mx = ax / m; c.mz = az / m; c.sprint = near.d > 2.6 && p.stamina > 35 && gd > 6;
    if (now < p.ai.next) return c;
    p.ai.next = now + L.react * (.7 + rnd(s) * .8);
    const e = s.teams[p.team].energy, sj = CHARS[p.char].jurus.shoot, kj = CHARS[p.char].jurus.skill, tj = CHARS[p.char].jurus.through;
    const central = Math.abs(p.z) < 6.2, r = rnd(s);
    if (sj && e >= JURUS[sj].cost && gd < 11.5 && gd > 4 && central && near.d > (st.shoot > 90 ? 1.35 : 1.8) && r < L.jurus * (st.shoot > 90 ? .95 : .4)) { plan(p, now, 'shoot', CHARGE_GOLD + .06, { t: 'shoot', mode: 'normal', jurus: true }); return c; }
    if (gd < 5.4 && central ? r < .9 : gd < 9.5 && central && r < .16 + st.shoot / 420) { plan(p, now, 'shoot', (.25 + rnd(s) * .5) * CHARGE_FULL, { t: 'shoot', mode: rnd(s) < st.dribble / 260 ? 'finesse' : 'normal', jurus: false }); return c; }
    if (mate) {
      const mOpen = Math.min(...of.map(o => Math.hypot(o.x - mate.x, o.z - mate.z))), ahead = (mate.x - p.x) * dir;
      const blocked = of.some(o => segDist(p.x, p.z, mate.x, mate.z, o.x, o.z) < .8);
      if ((near.d < 2 && mOpen > 1.8 && !blocked && r < .75) || (ahead > 1.5 && mOpen > 2.6 && !blocked && r < .22 + st.pass / 500)) {
        if (tj && e >= JURUS[tj].cost && ahead > 1 && rnd(s) < L.jurus) plan(p, now, 'through', CHARGE_GOLD + .05, { t: 'through', lob: false, jurus: true });
        else if (ahead > 0 && Math.abs(mate.x) < PITCH.hw - 5 && rnd(s) < .4) plan(p, now, 'through', .12, { t: 'through', lob: false, jurus: false });
        else plan(p, now, 'pass', .08, { t: 'pass', lob: false });
        return c;
      }
    }
    if (near.d < 1.7 && p.stamina > 30 && r < .25 + st.dribble / 220) {
      const sd = (p.z - near.o.z) >= 0 ? 1 : -1; const j = !!kj && e >= JURUS[kj].cost + 15 && rnd(s) < L.jurus * .5;
      c.act = { t: 'skill', dx: dir * .75, dz: sd * .66, jurus: j };
    }
    return c;
  }
  p.ai.plan = null;

  if (owner && owner.team === p.team) { // dukung serangan: isi sisi kosong di depan
    const wob = Math.sin(now * .9 + (p.id % 3) * 2) * 1.1;
    if (owner.role === 'keeper') { go(c, p, -dir * 12 + dir * (p.id % 3) * 7, ((p.id % 3) % 2 ? 1 : -1) * 8.2 + wob, .5, 3); return c; }
    const tz = owner.z > 0 ? -6.5 : 6.5; go(c, p, clamp(owner.x + dir * (6.2 + wob * .6), 4.5 - PITCH.hw, PITCH.hw - 4.5), tz + wob, .5, 3.5); return c;
  }
  const field = [p, ...mates];
  if (!owner) { // bola liar
    if (b.pass?.to === p.id) { const m = meet(s, p); go(c, p, m.x, m.z, .05, 1.2); return c; }
    const mine = meet(s, p); const first = field.every(q => q.id === p.id || meet(s, q).t >= mine.t - .02);
    if (first && !(b.shot && b.shot.team === p.team && Math.abs(b.x) > PITCH.hw - 6)) { go(c, p, mine.x, mine.z, .05, 1); return c; }
    go(c, p, b.x - dir * 4, -Math.sign(b.z || 1) * 2.6, .6, 4); return c;
  }
  // bertahan: satu menekan, satu menutup jalur
  const human = s.ctrl[p.team]; const tgt = owner;
  const dist = (q: Player) => Math.hypot(q.x - tgt.x, q.z - tgt.z) + (q.id === human ? 0.8 : 0) - (q.ai.press ? .7 : 0);
  p.ai.press = field.every(q => q.id === p.id || dist(q) >= dist(p));
  if (tgt.role === 'keeper') { const mk = of[p.ai.press ? 0 : 1] ?? of[0]; go(c, p, mk.x - dir * 1.6, mk.z * .85, .5, 4); return c; }
  if (p.ai.press) {
    const lead = .22, d = Math.hypot(tgt.x - p.x, tgt.z - p.z), goalside = (tgt.x - p.x) * dir > 0;
    const px = tgt.x + tgt.vx * lead - dir * (d > 2.4 ? .9 : .2), pz = tgt.z + tgt.vz * lead;
    go(c, p, px, pz, .1, goalside ? 3.2 : 1.2); c.mx *= L.press; c.mz *= L.press;
    if (tgt.st === 'windup' && tgt.pending?.kind === 'shot' && d < 3.2 && p.st === 'move' && now >= p.ai.next) { p.ai.next = now + .5; if (rnd(s) < L.tackle) c.act = { t: 'block' }; return c; }
    if (now >= p.ai.next && p.st === 'move' && d < 2.1) {
      p.ai.next = now + L.react * (1.1 + rnd(s));
      if (d < 1.35 && rnd(s) < L.tackle * (tgt.iframe > 0 ? .4 : 1)) c.act = { t: 'tackle' };
      else if (d > 1.3 && !goalside && rnd(s) < L.tackle * .35) c.act = { t: 'slide' };
    }
  } else {
    const mk = of.find(o => o.id !== tgt.id) ?? tgt, gz = 0;
    go(c, p, mk.x * .62 + (-gx) * .38 + 0, mk.z * .62 + gz, .4, 3.2);
  }
  return c;
}
function plan(p: Player, now: number, kind: 'shoot' | 'pass' | 'through', dur: number, act: Action) { p.ai.plan = { kind, until: now + dur, act }; }
export function segDist(ax: number, az: number, bx: number, bz: number, px: number, pz: number) {
  const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(ax + dx * t - px, az + dz * t - pz);
}
