import type { Action, Command, Config, GameEvent, MatchState, Player, PState, Shot, TeamId } from './types';
import { BALL_R, CHARGE_FULL, CHARS, ENERGY_START, JURUS, PITCH, TICK } from './data';
import { angDiff, clamp, dirOf, lerp, rnd } from './util';
import { crossing, launch, newBall, roll, stepBall } from './ball';
import { aiCommand, levelOf, meet, segDist } from './ai';

const st = (p: Player) => CHARS[p.char].stats;
/** Adu badan: striker kokoh lebih sulit digeser daripada dribbler kurus (GDD §13.2). */
const body = (p: Player) => (st(p).shoot + st(p).defend) / 2;
const NONE: Command = { mx: 0, mz: 0, sprint: false, hold: null };

export function createMatch(cfg: Config): MatchState {
  const players: Player[] = [];
  cfg.teams.forEach((list, team) => list.forEach(char => players.push({
    id: players.length, team: team as TeamId, role: CHARS[char].role, char, x: 0, z: 0, vx: 0, vz: 0, face: 0, stamina: 100, tired: false,
    st: 'move', t: 0, dur: 0, charge: 0, holdKind: null, pending: null, hit: false, iframe: 0, boost: 0, touchCd: 0,
    diveZ: 0, diveY: 0, diveDir: 0, react: -1, beton: 0, guard: 0, rush: 0, go: 0, receive: 0, ai: { next: 0, plan: null, tx: 0, tz: 0, press: false, saveTried: false },
  })));
  const T = () => ({ score: 0, energy: ENERGY_START, shots: 0, onTarget: 0, saves: 0, tackles: 0, passes: 0, poss: 0 });
  const s: MatchState = { tick: 0, phase: 'kickoff', phaseT: 0, clock: cfg.duration, golden: false, kickTeam: 0, players, ball: newBall(), teams: [T(), T()], ctrl: [-1, -1], rng: cfg.seed | 0, cfg, scorer: -1 };
  kickoff(s, (rnd(s) < .5 ? 0 : 1) as TeamId); return s;
}
export const snapshot = (s: MatchState): MatchState => JSON.parse(JSON.stringify(s));

function kickoff(s: MatchState, team: TeamId) {
  s.phase = 'kickoff'; s.phaseT = 0; s.kickTeam = team; s.ball = newBall(); s.scorer = -1;
  for (const t of [0, 1] as TeamId[]) {
    const d = dirOf(t); let i = 0;
    for (const p of s.players.filter(q => q.team === t)) {
      const has = t === team;
      if (p.role === 'keeper') { p.x = -d * (PITCH.hw - .9); p.z = 0; }
      else if (i++ === 0) { p.x = has ? -d * .5 : -d * 5.5; p.z = has ? 0 : -1.8; if (has) s.ball.owner = p.id; }
      else { p.x = has ? -d * 3.4 : -d * 9.5; p.z = has ? 4.8 : 3; }
      Object.assign(p, { vx: 0, vz: 0, face: Math.atan2(d, 0), st: 'move', t: 0, charge: 0, holdKind: null, pending: null, iframe: 0, boost: 0, touchCd: 0, react: -1, beton: 0, guard: 0, rush: 0, go: 0, receive: 0 });
      p.stamina = Math.min(100, p.stamina + 30); p.ai.plan = null; p.ai.next = 0;
    }
    if (s.cfg.ctrl[t]) s.ctrl[t] = s.players.find(q => q.team === t && q.role === 'field')!.id;
  }
}
const setSt = (p: Player, k: PState, dur: number) => { p.st = k; p.t = 0; p.dur = dur; p.hit = false; };
const energy = (s: MatchState, team: TeamId, d: number) => { s.teams[team].energy = clamp(s.teams[team].energy + d, 0, 100); };
const mates = (s: MatchState, p: Player) => s.players.filter(q => q.team === p.team && q.id !== p.id);

/** Aksi yang tersedia untuk pemain terkendali — dipakai HUD agar tombol berubah sesuai konteks. */
export function contextOf(s: MatchState, team: TeamId): 'attack' | 'defend' | 'keeper' | 'save' {
  const b = s.ball, me = s.players[s.ctrl[team]]; if (!me) return 'defend';
  if (me.st === 'hold' || (me.role === 'keeper' && b.owner === me.id)) return 'keeper';
  if (threat(s, team)) return 'save';
  if (b.owner >= 0 ? s.players[b.owner].team === team : b.pass?.team === team || b.shot?.team === team) return 'attack';
  return 'defend';
}
/** Arti tombol Blok saat ini: tangkisan kiper, menghalau bola liar, atau memasang badan. */
export function blockMode(s: MatchState, team: TeamId): 'save' | 'clear' | 'block' { if (threat(s, team)) return 'save'; const p = s.players[s.ctrl[team]]; return p && canClear(s, p) ? 'clear' : 'block'; }
const canClear = (s: MatchState, p: Player) => { const b = s.ball; return b.owner < 0 && !b.shot && b.y < 1.7 && !(b.pass && (b.pass.team === p.team || b.pass.ghost > 0)) && Math.hypot(b.x - p.x, b.z - p.z) < 1.7; };
/** Tembakan lawan yang mengancam gawang, termasuk saat ancang-ancang jurus. */
export function threat(s: MatchState, team: TeamId): boolean {
  const b = s.ball; if (s.phase !== 'play') return false;
  if (b.shot && b.shot.team !== team) { const c = crossing(b, -dirOf(team) * PITCH.hw); return !!c && Math.abs(c.z) < PITCH.goalHalf + .9 && c.y < 2.6; }
  const o = b.owner >= 0 ? s.players[b.owner] : null;
  return !!o && o.team !== team && o.st === 'windup' && o.pending?.kind === 'shot' && !!o.pending.jurus;
}

// ------------------------------------------------------------------ actions
function shotFrom(s: MatchState, p: Player, a: Extract<Action, { t: 'shoot' }>, c: Command): Shot {
  const dir = dirOf(p.team), gx = dir * PITCH.hw, power = clamp(p.charge / CHARGE_FULL, .12, 1), gd = Math.hypot(gx - p.x, p.z), S = st(p);
  const jid = a.jurus ? CHARS[p.char].jurus.shoot ?? null : null, J = jid ? JURUS[jid] : null;
  // Bidikan berbantuan: stik naik/turun memilih sudut, tanpa arah = sudut terjauh dari kiper.
  const kp = s.players.find(q => q.team !== p.team && q.role === 'keeper')!;
  const aim = Math.abs(c.mz) > .22 ? clamp(c.mz * 1.25, -1, 1) : (kp.z > 0 ? -1 : 1) * .72;
  let tz = aim * (PITCH.goalHalf - .32), ty = a.mode === 'chip' ? 1.45 : .35 + power * 1.15;
  let speed = 13.5 + power * 8.5 + (S.shoot - 60) * .07, curve = 0;
  if (a.mode === 'finesse') { speed *= .86; curve = (tz >= p.z * .4 ? -1 : 1) * dir * 13; ty *= .8; }
  if (a.mode === 'chip') speed = clamp(gd * 1.25, 8, 14);
  if (J) { speed = J.speed; ty = jid === 'pisang' ? .9 : .75; curve = J.curve ? (tz >= 0 ? -1 : 1) * dir * J.curve : 0; }
  const press = Math.min(...s.players.filter(q => q.team !== p.team && q.role === 'field').map(q => Math.hypot(q.x - p.x, q.z - p.z)));
  let err = (1.35 - S.shoot / 100) * 1.0 + (press < 1.2 ? .35 : 0) + Math.max(0, gd - 7) * .08 + (p.tired ? .3 : 0) + (power > .97 && !J ? .45 : 0);
  if (a.mode === 'finesse') err *= .7; if (J) err *= jid === 'roket' ? .95 : .5;
  if (s.ctrl[p.team] !== p.id) err *= 1.5 - levelOf(s, p.team).aim * .6;
  tz += (rnd(s) + rnd(s) - 1) * err * 1.35; ty = Math.max(BALL_R, ty + (rnd(s) + rnd(s) - 1) * err * .8);
  return { kind: 'shot', mode: a.mode, jurus: jid, tx: gx, ty, tz, speed, curve, target: -1 };
}
function passFrom(s: MatchState, p: Player, a: Extract<Action, { t: 'pass' | 'through' }>, c: Command): Shot | null {
  const dir = dirOf(p.team), mag = Math.hypot(c.mx, c.mz), ax = mag > .2 ? c.mx / mag : Math.sin(p.face), az = mag > .2 ? c.mz / mag : Math.cos(p.face), S = st(p);
  let best: Player | null = null, bs = -99;
  for (const q of mates(s, p)) {
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; let sc = (dx * ax + dz * az) / d * 1.6 - d * .02;
    if (q.role === 'keeper') sc -= 1.25; if (q.st === 'fall') sc -= .5; if (sc > bs) { bs = sc; best = q; }
  }
  if (!best) return null;
  const jid = a.t === 'through' && a.jurus ? CHARS[p.char].jurus.through ?? null : null, d = Math.hypot(best.x - p.x, best.z - p.z);
  const power = clamp(p.charge / CHARGE_FULL, 0, 1), err = (1.15 - S.pass / 100) * (.05 + d * .035);
  let tx = best.x + best.vx * .4, tz = best.z + best.vz * .4;
  if (a.t === 'through') { const ahead = 3 + power * 3.4 + (jid ? 1.4 : 0); tx = best.x + dir * ahead + best.vx * .25; tz = lerp(best.z + best.vz * .35, 0, .12); tx = clamp(tx, -PITCH.hw + 2, PITCH.hw - 2); }
  tz = clamp(tz, -PITCH.hd + .4, PITCH.hd - .4);
  if (!jid) { tx += (rnd(s) - .5) * 2 * err; tz += (rnd(s) - .5) * 2 * err; }
  const lob = a.lob && !jid;
  return { kind: 'pass', mode: lob ? 'lob' : a.t === 'through' ? 'through' : 'ground', jurus: jid, tx, ty: lob ? .4 : BALL_R, tz, speed: jid ? JURUS[jid].speed : 6 + power * 3, curve: jid ? (p.z > 0 ? 1 : -1) * dir * JURUS[jid].curve : 0, target: best.id };
}
function release(s: MatchState, p: Player, ev: GameEvent[]) {
  const k = p.pending!, b = s.ball; p.pending = null;
  setSt(p, 'kick', k.jurus ? JURUS[k.jurus].recovery : k.kind === 'shot' ? .3 : .18);
  if (b.owner !== p.id) return;
  b.x = p.x + Math.sin(p.face) * .5; b.z = p.z + Math.cos(p.face) * .5; b.y = Math.max(BALL_R, .2);
  b.last = p.id; b.lastTeam = p.team; b.shot = b.pass = null; p.touchCd = .35;
  if (k.kind === 'shot') {
    s.teams[p.team].shots++; if (!k.jurus) energy(s, p.team, 5);
    const t0 = launch(b, k.tx, k.ty, k.tz, k.speed, k.curve);
    b.shot = { by: p.id, team: p.team, jurus: k.jurus, force: k.jurus ? JURUS[k.jurus].force : 0, age: 0, t0 };
    for (const q of s.players) q.react = -1;
  } else {
    s.teams[p.team].passes++;
    if (k.mode === 'lob') launch(b, k.tx, k.ty, k.tz, clamp(Math.hypot(k.tx - b.x, k.tz - b.z) / .95, 6.5, 14), 0);
    else if (k.jurus) launch(b, k.tx, BALL_R + .1, k.tz, k.speed, k.curve);
    else roll(b, k.tx, k.tz, k.mode === 'through' ? 3 : k.speed);
    const d = Math.hypot(k.tx - b.x, k.tz - b.z);
    b.pass = { by: p.id, to: k.target, team: p.team, ghost: k.jurus ? d / k.speed * .75 : 0 };
    const q = s.players[k.target]; q.receive = 1.6; if (k.jurus) q.boost = 1.4;
    if (s.ctrl[p.team] >= 0 && q.role === 'field') s.ctrl[p.team] = q.id;
  }
  if (k.jurus) ev.push({ e: 'jurus', by: p.id, jurus: k.jurus });
  ev.push({ e: 'kick', by: p.id, power: clamp(k.speed / 24, .2, 1), kind: k.kind === 'shot' ? 'shot' : k.mode === 'lob' ? 'lob' : 'pass' });
}
function begin(s: MatchState, p: Player, k: Shot | null, ev: GameEvent[]) {
  if (!k) return; p.pending = k; p.charge = 0; p.holdKind = null;
  const J = k.jurus ? JURUS[k.jurus] : null; if (J) { energy(s, p.team, -J.cost); ev.push({ e: 'jurusStart', by: p.id, jurus: J.id }); }
  setSt(p, 'windup', J ? J.windup : k.kind === 'shot' ? .11 : .05);
}
function act(s: MatchState, p: Player, a: Action, c: Command, ev: GameEvent[]) {
  const b = s.ball, has = b.owner === p.id, can = (slot: 'shoot' | 'through' | 'skill') => { const j = CHARS[p.char].jurus[slot]; return !!j && s.teams[p.team].energy >= JURUS[j].cost; };
  if (a.t === 'switch') { if (s.ctrl[p.team] === p.id && !has) switchCtrl(s, p.team, ev); return; }
  if (a.t === 'rush') { const k = s.players.find(q => q.team === p.team && q.role === 'keeper')!; if (!has && k.st === 'move') k.rush = 1.8; return; }
  if (a.t === 'save') { keeperJurus(s, p.team, ev); return; }
  if (a.t === 'block') { // satu tombol, tiga arti; kiper dan pemain yang dikendalikan boleh bereaksi bersamaan
    const danger = threat(s, p.team); if (danger) { const k = s.players.find(q => q.team === p.team && q.role === 'keeper')!; keeperJurus(s, p.team, ev); if (k.beton <= 0 && k.guard <= 0) { k.guard = 1.25; ev.push({ e: 'guard', by: k.id }); } }
    if (has || p.role === 'keeper' || p.st !== 'move') return; if (canClear(s, p)) { clearBall(s, p, c, ev); return; } if (danger && Math.hypot(b.x - p.x, b.z - p.z) > 6) return;
    let vx = b.shot ? b.vx : -dirOf(p.team) * PITCH.hw - b.x, vz = b.shot ? b.vz : -b.z; const L = Math.hypot(vx, vz) || 1; vx /= L; vz /= L; const q = clamp((p.x - b.x) * vx + (p.z - b.z) * vz, .7, 6), ex = b.x + vx * q - p.x, ez = b.z + vz * q - p.z, e = Math.hypot(ex, ez), v = Math.min(5.5, e / .16);
    setSt(p, 'block', .55); p.vx = e > .02 ? ex / e * v : 0; p.vz = e > .02 ? ez / e * v : 0; p.face = Math.atan2(b.x - p.x, b.z - p.z); return;
  }
  if (p.st !== 'move' && p.st !== 'hold') return;
  switch (a.t) {
    case 'shoot':
      if (!has) return; if (p.st === 'hold') return act(s, p, { t: 'pass', lob: true }, c, ev);
      begin(s, p, shotFrom(s, p, { ...a, jurus: a.jurus && can('shoot') }, c), ev); break;
    case 'pass': case 'through':
      if (!has) return; if (a.t === 'pass' && a.go) p.go = 1.7; begin(s, p, passFrom(s, p, a.t === 'through' ? { ...a, jurus: a.jurus && can('through') } : a, c), ev); break;
    case 'fake':
      if (!has) return; p.charge = 0; p.iframe = .25; ev.push({ e: 'fake', by: p.id });
      for (const q of s.players) if (q.team !== p.team && q.st === 'move' && Math.hypot(q.x - p.x, q.z - p.z) < (q.role === 'keeper' ? 9 : 2.6) && rnd(s) < .55) { setSt(q, 'stumble', .32); q.vx *= .2; q.vz *= .2; }
      break;
    case 'skill': {
      if (!has || p.st === 'hold') return; const j = a.jurus && can('skill') ? CHARS[p.char].jurus.skill! : null;
      if (!j && p.stamina < 14) return; const m = Math.hypot(a.dx, a.dz) || 1;
      setSt(p, 'skill', .3); p.vx = a.dx / m * 8; p.vz = a.dz / m * 8; p.face = Math.atan2(a.dx, a.dz); p.iframe = j ? .95 : .2 + st(p).dribble / 420;
      if (j) { energy(s, p.team, -JURUS[j].cost); p.boost = 1.9; ev.push({ e: 'jurusStart', by: p.id, jurus: j }, { e: 'jurus', by: p.id, jurus: j }); } else { p.stamina -= 16; ev.push({ e: 'skill', by: p.id }); }
      for (const q of s.players) if (q.team !== p.team && q.role === 'field' && q.st === 'move' && Math.hypot(q.x - p.x, q.z - p.z) < 1.9 && rnd(s) < st(p).dribble / 125 + (j ? .3 : 0)) { setSt(q, 'stumble', j ? .6 : .38); q.vx *= .3; q.vz *= .3; energy(s, p.team, 3); }
      break;
    }
    case 'tackle': case 'slide': {
      if (has || p.role === 'keeper') return; const slide = a.t === 'slide'; if (slide && p.stamina < 12) return;
      let dx = b.x - p.x, dz = b.z - p.z; const d = Math.hypot(dx, dz), stick = Math.hypot(c.mx, c.mz);
      if (d > (slide ? 4.5 : 3) || d < .01) { dx = stick > .2 ? c.mx : Math.sin(p.face); dz = stick > .2 ? c.mz : Math.cos(p.face); }
      const o = b.owner >= 0 ? s.players[b.owner] : null; if (o && d < 4) { dx += o.vx * .16; dz += o.vz * .16; }
      const m = Math.hypot(dx, dz) || 1; setSt(p, a.t, slide ? .52 : .26); const v = slide ? 9 : 7.6; p.vx = dx / m * v; p.vz = dz / m * v; p.face = Math.atan2(dx, dz);
      if (slide) p.stamina -= 12; ev.push({ e: 'tackle', by: p.id }); break;
    }
  }
}
/** Halau: buang bola liar jauh ke depan, menjauhi gawang sendiri. */
function clearBall(s: MatchState, p: Player, c: Command, ev: GameEvent[]) {
  const b = s.ball, dir = dirOf(p.team), stick = Math.hypot(c.mx, c.mz) > .3 && c.mx * dir > -.2; const tx = clamp(p.x + dir * 13, 3 - PITCH.hw, PITCH.hw - 3), tz = clamp(stick ? p.z + c.mz * 8 : p.z + (Math.sign(p.z) || 1) * 3, 1 - PITCH.hd, PITCH.hd - 1);
  b.y = Math.max(b.y, .2); launch(b, tx, .4, tz, clamp(Math.hypot(tx - b.x, tz - b.z) / .95, 9, 15), 0); b.last = p.id; b.lastTeam = p.team; b.pass = b.shot = null; p.touchCd = .5; p.face = Math.atan2(tx - p.x, tz - p.z); setSt(p, 'kick', .25); energy(s, p.team, 3); ev.push({ e: 'kick', by: p.id, power: .7, kind: 'lob' }, { e: 'clear', by: p.id });
}
export function switchCtrl(s: MatchState, team: TeamId, ev: GameEvent[]) {
  const cur = s.ctrl[team], list = s.players.filter(q => q.team === team && q.role === 'field' && q.id !== cur); if (!list.length) return;
  list.sort((a, b) => Math.hypot(a.x - s.ball.x, a.z - s.ball.z) - Math.hypot(b.x - s.ball.x, b.z - s.ball.z)); s.ctrl[team] = list[0].id; ev.push({ e: 'switch', to: list[0].id });
}
/** Titik jaga: di antara pembawa bola dan gawang sendiri. */
function mark(p: Player, o: Player) { const gx = -dirOf(p.team) * PITCH.hw - o.x, gd = Math.hypot(gx, o.z) || 1, tx = o.x + gx / gd * .75 + o.vx * .22 - p.x, tz = o.z - o.z / gd * .75 + o.vz * .22 - p.z, d = Math.hypot(tx, tz) || 1, g = Math.min(1, d / .5); return { x: tx / d * g, z: tz / d * g, d }; }
function rushes(s: MatchState, ev: GameEvent[]) {
  const b = s.ball; if (b.owner < 0) return; const o = s.players[b.owner]; if (o.st === 'hold') return;
  for (const k of s.players) if (k.rush > 0 && k.team !== o.team && k.st === 'move' && Math.hypot(b.x - k.x, b.z - k.z) < .8) { k.rush = 0; if (o.iframe <= 0 && rnd(s) < .75) { ev.push({ e: 'tackleWin', by: k.id, on: o.id, slide: false }); o.pending = null; o.charge = 0; o.holdKind = null; o.touchCd = .7; setSt(o, 'stumble', .5); take(s, k, ev); } else { ev.push({ e: 'tackleMiss', by: k.id }); setSt(k, 'fall', .8); } return; }
}
function keeperJurus(s: MatchState, team: TeamId, ev: GameEvent[]) {
  const k = s.players.find(q => q.team === team && q.role === 'keeper')!, j = CHARS[k.char].jurus.save; if (!j || k.beton > 0 || !threat(s, team) || s.teams[team].energy < JURUS[j].cost) return;
  if (k.st === 'fall' || k.st === 'dive') return;
  energy(s, team, -JURUS[j].cost); k.beton = j === 'benteng' ? 1.15 : .85; k.react = 0; if (k.st !== 'hold') setSt(k, j === 'benteng' ? 'wall' : 'move', k.beton);
  ev.push({ e: 'jurusStart', by: k.id, jurus: j }, { e: 'jurus', by: k.id, jurus: j });
}

// ------------------------------------------------------------------ movement
function movePlayer(s: MatchState, p: Player, c: Command) {
  const S = st(p), dt = TICK, has = s.ball.owner === p.id; p.t += dt;
  p.iframe = Math.max(0, p.iframe - dt); p.boost = Math.max(0, p.boost - dt); p.touchCd = Math.max(0, p.touchCd - dt); p.receive = Math.max(0, p.receive - dt); p.rush = Math.max(0, p.rush - dt); p.guard = Math.max(0, p.guard - dt); p.go = Math.max(0, p.go - dt); if (p.beton > 0) p.beton = Math.max(0, p.beton - dt);
  let mx = c.mx, mz = c.mz; const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
  const mag = Math.min(1, m); let v = 0, acc = 26;
  switch (p.st) {
    case 'move': {
      const spr = c.sprint && !p.tired && mag > .3 && !p.charge;
      v = spr ? 6.2 + S.speed * .013 : 3.7 + S.speed * .011; if (has) v *= .82 + S.dribble * .0010; if (p.charge > 0) v *= .62; if (p.boost > 0) v *= 1.17; if (p.tired) v *= .86;
      acc = spr ? 18 + S.dribble * .12 : 20 + S.dribble * .14; // ngebut punya momentum: belok melengkung, tidak patah
      p.stamina = clamp(p.stamina + (spr ? -(19 - S.stamina * .1) : 7 + S.stamina * .05) * dt, 0, 100);
      if (p.stamina <= 1) p.tired = true; if (p.stamina > 28) p.tired = false; break;
    }
    case 'windup': v = p.pending?.jurus ? .6 : 2.6; break;
    case 'kick': v = 2.2; break;
    case 'hold': v = 1.6; break;
    case 'stumble': v = .6; break;
    case 'tackle': v = -1; if (p.t > .2) acc = 40, v = 1; break;
    case 'slide': v = -1; { const k = 1 - 1.7 * dt; p.vx *= k; p.vz *= k; } break;
    case 'skill': v = -1; break;
    case 'dive': v = -1; break;
    case 'wall': v = 1.2; mx = 0; break;
    case 'block': v = p.t > .16 ? .8 : -1; acc = 40; break;
    default: v = 0;
  }
  if (v >= 0) { const tx = mx * v, tz = mz * v, ex = tx - p.vx, ez = tz - p.vz, e = Math.hypot(ex, ez), k = e > 0 ? Math.min(1, acc * dt / e) : 0; p.vx += ex * k; p.vz += ez * k; }
  p.x += p.vx * dt; p.z += p.vz * dt;
  if (p.role === 'keeper') { const d = dirOf(p.team), lim = PITCH.hw; const rel = (p.x + d * lim) * d; if (rel > 6.6) p.x = -d * lim + d * 6.6; if (rel < -.2) p.x = -d * (lim + .2); p.z = clamp(p.z, -5.8, 5.8); if (p.st === 'hold') { const r2 = (p.x + d * lim) * d; if (r2 > PITCH.boxD - .4) p.x = -d * lim + d * (PITCH.boxD - .4); p.z = clamp(p.z, -PITCH.boxHalf + .4, PITCH.boxHalf - .4); } }
  p.x = clamp(p.x, -PITCH.hw - .9, PITCH.hw + .9); p.z = clamp(p.z, -PITCH.hd - .4, PITCH.hd + .4);
  // hadap
  if (p.st === 'move' || p.st === 'hold' || p.st === 'windup') {
    let want = p.face; const sp = Math.hypot(p.vx, p.vz);
    if (p.st === 'windup' && p.pending) want = Math.atan2(p.pending.tx - p.x, p.pending.tz - p.z);
    else if (p.st === 'hold') want = mag > .2 ? Math.atan2(mx, mz) : Math.atan2(dirOf(p.team), 0);
    else if (p.role === 'keeper' && !has && sp < 4.2) want = Math.atan2(s.ball.x - p.x, s.ball.z - p.z);
    else if (p.charge > 0 && p.holdKind === 'shoot') want = Math.atan2(dirOf(p.team) * PITCH.hw - p.x, -p.z * .7);
    else if (!has && sp < 4.6 && s.ball.owner >= 0 && s.players[s.ball.owner].team !== p.team && Math.hypot(s.ball.x - p.x, s.ball.z - p.z) < 3) want = Math.atan2(s.ball.x - p.x, s.ball.z - p.z);
    else if (sp > .5) want = Math.atan2(p.vx, p.vz); else if (!has) want = Math.atan2(s.ball.x - p.x, s.ball.z - p.z);
    const rate = (8 + S.dribble * .08) * dt * (p.st === 'windup' ? 2 : 1); p.face += clamp(angDiff(p.face, want), -rate, rate);
  }
  if (p.st !== 'move' && p.st !== 'hold' && p.t >= p.dur) {
    if (p.st === 'windup') return;
    if (p.st === 'tackle' && !p.hit) setSt(p, 'stumble', .3); else if (p.st === 'slide') setSt(p, 'stumble', p.hit ? .2 : .5); else if (p.st === 'dive') { p.vx = p.vz = 0; setSt(p, 'fall', .55); } else setSt(p, 'move', 0);
  }
}
function tackles(s: MatchState, ev: GameEvent[]) {
  const b = s.ball;
  for (const p of s.tick & 1 ? s.players : [...s.players].reverse()) {
    if ((p.st !== 'tackle' && p.st !== 'slide') || p.hit) continue; const slide = p.st === 'slide', reach = slide ? 1.0 : .92;
    if (b.owner < 0) { if (b.y < .7 && !b.shot && Math.hypot(b.x - p.x, b.z - p.z) < reach && !(b.pass && b.pass.ghost > 0 && b.pass.team !== p.team)) { p.hit = true; take(s, p, ev); setSt(p, 'move', 0); } continue; }
    const o = s.players[b.owner]; if (o.team === p.team || o.st === 'hold') continue;
    if (Math.min(Math.hypot(b.x - p.x, b.z - p.z), Math.hypot(o.x - p.x, o.z - p.z)) > reach) continue;
    p.hit = true;
    if (o.iframe > 0) { ev.push({ e: 'tackleMiss', by: p.id }); setSt(p, 'stumble', .5); energy(s, o.team, 4); continue; }
    const charging = o.charge > .3 || (o.st === 'windup' && !!o.pending?.jurus);
    const pr = .52 + (st(p).defend - st(o).dribble) / 340 + (slide ? .18 : 0) + (charging ? .3 : 0) + (s.ctrl[p.team] === p.id ? .1 : 0) + (o.tired ? .1 : 0) + (body(p) - body(o)) / 120;
    if (rnd(s) < pr) {
      s.teams[p.team].tackles++; energy(s, p.team, 9); ev.push({ e: 'tackleWin', by: p.id, on: o.id, slide }); o.pending = null; o.charge = 0; o.holdKind = null; o.touchCd = .7; setSt(o, slide ? 'fall' : 'stumble', slide ? .85 : .5); o.vx *= .3; o.vz *= .3;
      if (slide) { b.owner = -1; b.vx = p.vx * .75; b.vz = p.vz * .75; b.vy = 1.5; b.last = p.id; b.lastTeam = p.team; p.touchCd = .1; } else { take(s, p, ev); setSt(p, 'move', 0); }
    } else { ev.push({ e: 'tackleMiss', by: p.id }); setSt(p, 'stumble', slide ? .7 : .42); }
  }
}
function take(s: MatchState, p: Player, ev: GameEvent[]) {
  const b = s.ball, was = b.pass; b.owner = p.id; b.aT = 0; b.vx = b.vy = b.vz = 0; b.shot = null; b.pass = null;
  if (was && was.team !== p.team) { ev.push({ e: 'intercept', by: p.id }); energy(s, p.team, 6); } else { ev.push({ e: 'trap', by: p.id }); if (was && was.by !== p.id) energy(s, p.team, 5); }
  b.last = p.id; b.lastTeam = p.team; p.charge = 0; p.receive = 0; p.ai.next = s.tick / 60 + .22;
  if (p.role === 'keeper') { setSt(p, 'hold', 99); }
  for (const t of [0, 1] as TeamId[]) if (s.ctrl[t] >= 0) { if (t === p.team) s.ctrl[t] = p.id; else if (s.players[s.ctrl[t]].role === 'keeper') switchCtrl(s, t, ev); }
}
function possession(s: MatchState, ev: GameEvent[]) {
  const b = s.ball; if (b.owner >= 0) {
    const p = s.players[b.owner]; const f = p.st === 'hold' ? .34 : .56, k = p.st === 'hold' ? .5 : .32;
    b.x += (p.x + Math.sin(p.face) * f + p.vx * TICK - b.x) * k; b.z += (p.z + Math.cos(p.face) * f + p.vz * TICK - b.z) * k; b.y += ((p.st === 'hold' ? .95 : BALL_R) - b.y) * .3; b.vx = p.vx; b.vz = p.vz; b.vy = 0;
    s.teams[p.team].poss += TICK; if (p.st === 'hold' && p.t > 5) act(s, p, { t: 'pass', lob: true }, { ...NONE, mx: dirOf(p.team) }, ev); return;
  }
  const v = Math.hypot(b.vx, b.vz); let best: Player | null = null, bd = 9;
  for (const p of s.tick & 1 ? s.players : [...s.players].reverse()) {
    if (p.touchCd > 0 || p.st === 'fall' || p.st === 'stumble' || p.st === 'dive' || p.st === 'wall' || p.role === 'keeper' && b.shot && b.shot.team !== p.team) continue;
    if (b.pass && b.pass.ghost > 0 && p.team !== b.pass.team) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (b.shot) { // blok badan
      if (d < (p.st === 'block' ? 1 : .5) && b.y < (p.st === 'block' ? 1.9 : 1.5) && !(p.team === b.shot.team && p.id === b.shot.by)) {
        const j = b.shot.jurus; p.touchCd = .5; ev.push({ e: 'block', by: p.id, jurus: !!j });
        if (j && b.shot.force > .3) { b.vx *= .72; b.vz *= .72; b.shot.force -= .4; b.shot.t0 *= 1.3; setSt(p, 'fall', .9); p.vx = b.vx * .25; p.vz = b.vz * .25; }
        else { b.vx *= -.25 + rnd(s) * .2; b.vz = b.vz * .3 + (rnd(s) - .5) * 6; b.vy = 2 + rnd(s) * 2; b.aT = 0; b.shot = null; b.last = p.id; b.lastTeam = p.team; energy(s, p.team, 5); }
        return;
      }
      continue;
    }
    if (p.st === 'block' && !b.pass && d < 1.05 && b.y < 1.7) { clearBall(s, p, NONE, ev); return; }
    const reach = b.pass?.to === p.id ? .95 : p.st === 'block' ? 1 : p.role === 'keeper' ? .9 : .62 + (v < 9 ? .12 : 0), hy = p.role === 'keeper' ? 2 : 1.15;
    if (d < reach && b.y < hy && d < bd) { bd = d; best = p; }
  }
  if (best) take(s, best, ev);
}
function keepers(s: MatchState, ev: GameEvent[]) {
  const b = s.ball, sh = b.shot;
  for (const k of s.players) {
    if (k.role !== 'keeper') continue; const dir = dirOf(k.team);
    if (!sh || sh.team === k.team || b.owner >= 0) { continue; }
    const j = k.beton > 0 ? CHARS[k.char].jurus.save! : null, S = st(k);
    if (k.react < 0) k.react = .222 - S.save * .0008 + rnd(s) * .1 + (sh.jurus === 'roket' ? .02 : 0);
    if (k.guard > .7) k.react = Math.min(k.react, .1);
    const cr = crossing(b, k.x + dir * .15, !(b.aT > 0 && sh.age < sh.t0 * (sh.jurus === 'pisang' ? .55 : .3)) || !!j);
    if (cr && k.st === 'move' && sh.age > k.react && cr.t < (j ? .5 : .62)) {
      const dz = cr.z - k.z; const goalBound = Math.abs((crossing(b, -dir * PITCH.hw) ?? cr).z) < PITCH.goalHalf + .5;
      if (goalBound && (Math.abs(dz) > .45 || cr.y > 1.2)) {
        setSt(k, 'dive', .5); k.diveDir = Math.sign(dz) || 1; k.diveZ = cr.z; k.diveY = clamp(cr.y, .2, 2.1); const mv = (j ? 8.5 : 5.2 + S.save * .0105); const need = Math.max(0, Math.abs(dz) - .62); k.vz = k.diveDir * Math.min(mv, need / Math.max(.07, cr.t)); k.vx = 0; k.face = Math.atan2(dir, 0); ev.push({ e: 'dive', by: k.id });
      }
    }
    // kontak: tangan (saat terkam) atau badan
    const px = b.x - b.vx * TICK, pz = b.z - b.vz * TICK; const wall = j === 'benteng';
    const hz = k.z + (k.st === 'dive' ? k.diveDir * Math.min(.72, k.t * 4.5) : 0), hy = k.st === 'dive' ? k.diveY : .9;
    const near = Math.min(segDist(px, pz, b.x, b.z, k.x, k.z) - (wall ? 1.0 : .08), segDist(px, pz, b.x, b.z, k.x, hz) - (j ? .16 : 0)); const vy = Math.abs(b.y - hy);
    if (near > .36 || (vy > (wall ? 1.3 : k.st === 'dive' ? .62 : 1.05)) || k.touchCd > 0 || k.st === 'fall') continue;
    k.touchCd = .6; const f = sh.force, speed = Math.hypot(b.vx, b.vz);
    let pSave = .85 + S.save * .0016 - Math.max(0, speed - 15) * .016; if (f > 0) pSave = .73 - f * .42 + S.save * .001; if (j) pSave = (f > 0 ? .86 : .99); else if (k.guard > .7) pSave = Math.min(.96, pSave + .14);
    if (rnd(s) > pSave) { // tembus
      ev.push({ e: 'burst', by: k.id }); b.vx *= .8; b.vz = b.vz * .8; b.aT = 0; if (k.st !== 'dive') setSt(k, 'fall', .9); k.vx = -dir * 3; continue;
    }
    const T = s.teams[k.team]; T.saves++; s.teams[sh.team].onTarget++; energy(s, k.team, j ? 6 : 10);
    const pCatch = j ? .72 : f > 0 ? 0 : .78 - Math.max(0, speed - 12) * .055;
    if (rnd(s) < pCatch) { ev.push({ e: 'catch', by: k.id, jurus: j }); const dv = k.st === 'dive'; take(s, k, ev); k.vx = k.vz = 0; if (dv) k.t = -.35; }
    else { ev.push({ e: 'deflect', by: k.id, jurus: j }); b.vx = dir * (3 + rnd(s) * 4.5); b.vz = (Math.sign(b.z - k.z) || 1) * (4 + rnd(s) * 4); b.vy = 2.5 + rnd(s) * 3; b.aT = 0; b.shot = null; b.last = k.id; b.lastTeam = k.team; }
    k.beton = Math.min(k.beton, .2); return;
  }
}
function goalLine(s: MatchState, px: number, py: number, pz: number, ev: GameEvent[]) {
  const b = s.ball; if (b.owner >= 0) { return; } const side = Math.sign(b.x), hw = PITCH.hw;
  if (Math.abs(b.x) < hw) return;
  if (Math.abs(px) >= hw) { // bola lepas saat sudah di belakang garis (direbut di sana): tetap keluar, jangan sampai laga macet
    if (Math.abs(b.x) > hw + .4) { s.phase = 'out'; s.phaseT = 0; s.kickTeam = side > 0 ? 1 : 0; ev.push({ e: 'out', team: side > 0 ? 0 : 1, near: false }); b.shot = null; b.pass = null; } return;
  }
  const t = (hw - Math.abs(px)) / (Math.abs(b.x) - Math.abs(px) || 1), z = lerp(pz, b.z, t), y = lerp(py, b.y, t), team = (side > 0 ? 0 : 1) as TeamId;
  if (Math.abs(Math.abs(z) - PITCH.goalHalf) < .17 && y < .34 && !(b.shot && b.shot.force > .5)) { // kena sandal
    ev.push({ e: 'post', x: side * hw, z: Math.sign(z) * PITCH.goalHalf }); b.x = side * (hw - .05); b.vx *= -.45; b.vz += (rnd(s) - .5) * 4; b.vy = 1.5 + rnd(s) * 2; b.aT = 0; b.shot = null; return;
  }
  if (Math.abs(z) < PITCH.goalHalf && y < PITCH.goalH) {
    const by = b.shot ? b.shot.by : b.last; const own = by >= 0 && s.players[by].team !== team; s.teams[team].score++; if (b.shot) s.teams[team].onTarget++;
    s.phase = 'goal'; s.phaseT = 0; s.scorer = by; energy(s, (1 - team) as TeamId, 15); ev.push({ e: 'goal', by, team, own, jurus: b.shot?.jurus ?? null, z, y }); b.shot = null; b.pass = null; return;
  }
  s.phase = 'out'; s.phaseT = 0; s.kickTeam = (1 - team) as TeamId; ev.push({ e: 'out', team, near: Math.abs(z) < PITCH.goalHalf + .9 && y < PITCH.goalH + .8 }); b.shot = null; b.pass = null;
}

// ------------------------------------------------------------------ main step
/** Advance exactly one 60 Hz tick. `cmds` holds only the human/remote commands, keyed by team. */
export function step(s: MatchState, cmds: Partial<Record<TeamId, Command>>): GameEvent[] {
  const ev: GameEvent[] = []; s.tick++; s.phaseT += TICK;
  if (s.phase === 'end') return ev;
  if (s.phase === 'kickoff') { if (s.tick === 1 || s.phaseT <= TICK * 1.5) ev.push({ e: 'kickoff' }); for (const p of s.players) movePlayer(s, p, NONE); possession(s, ev); if (s.phaseT > 1.5) { s.phase = 'play'; s.phaseT = 0; ev.push({ e: 'whistle' }); } return ev; }
  const live = s.phase === 'play';
  if (live) { s.clock -= TICK; energy(s, 0, 1.5 * TICK); energy(s, 1, 1.5 * TICK); }
  const all: Command[] = s.players.map(p => {
    if (!live) return NONE; const h = cmds[p.team];
    if (h && s.ctrl[p.team] === p.id) {
      const c = { ...h };
      if (Math.hypot(c.mx, c.mz) < .15 && s.ball.owner < 0 && p.receive > 0) { const m = meet(s, p), d = Math.hypot(m.x - p.x, m.z - p.z) || 1; if (d > .15) { c.mx = (m.x - p.x) / d; c.mz = (m.z - p.z) / d; c.sprint = d > 1.5; } }
      const o = s.ball.owner >= 0 ? s.players[s.ball.owner] : null;
      if (c.press && o && o.team !== p.team && o.st !== 'hold') { // tahan Rebut: kejar pembawa bola, tekel berdiri begitu terjangkau
        const near = Math.hypot(s.ball.x - p.x, s.ball.z - p.z), dx = o.x + o.vx * .2 - p.x, dz = o.z + o.vz * .2 - p.z, d = Math.hypot(dx, dz) || 1, m = mark(p, o), k = near < 2 ? 0 : clamp((near - 2) / 3, 0, .8); c.mx = lerp(dx / d, m.x, k); c.mz = lerp(dz / d, m.z, k); c.sprint = near > .9;
        if (!c.act && near < 1.25 && p.st === 'move' && o.iframe <= 0 && s.tick / 60 >= p.ai.next) { p.ai.next = s.tick / 60 + .75; c.act = { t: 'tackle' }; }
      } else if (c.press && s.ball.owner < 0 && !s.ball.shot) { const m = meet(s, p), dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz) || 1; c.mx = dx / d; c.mz = dz / d; c.sprint = d > .8; }
      return c;
    }
    if (h) { // perintah untuk rekan yang tidak dikendalikan
      const b = s.ball, o = b.owner >= 0 ? s.players[b.owner] : null;
      if (h.second && p.role === 'field' && o && o.team !== p.team && o.st !== 'hold') { const m = mark(p, o); return { mx: m.x, mz: m.z, sprint: m.d > .9, hold: null, act: Math.hypot(b.x - p.x, b.z - p.z) < 1.2 && p.st === 'move' && rnd(s) < .02 ? { t: 'tackle' } : undefined }; }
      if (p.rush > 0 && p.role === 'keeper' && !b.shot && b.owner !== p.id && o?.team !== p.team) { const dx = b.x + b.vx * .1 - p.x, dz = b.z + b.vz * .1 - p.z, d = Math.hypot(dx, dz) || 1; return { mx: dx / d, mz: dz / d, sprint: true, hold: null }; }
      if (p.go > 0 && p.role === 'field' && b.owner !== p.id && p.receive <= 0 && o?.team === p.team && Math.abs(p.x) < PITCH.hw - 2.5) return { mx: dirOf(p.team), mz: clamp(-p.z * .05, -.3, .3), sprint: true, hold: null };
    }
    return aiCommand(s, p);
  });
  if (live) for (const p of s.players) {
    const c = all[p.id];
    if (c.hold && s.ball.owner === p.id && (p.st === 'move' || p.st === 'hold')) { p.holdKind = c.hold; p.charge = Math.min(2, p.charge + TICK); } else if (!c.act) { p.charge = 0; p.holdKind = null; }
    if (c.act) act(s, p, c.act, c, ev); if (p.st === 'move' && s.ball.owner !== p.id) { p.charge = 0; p.holdKind = null; }
  }
  for (const p of s.players) { movePlayer(s, p, all[p.id]); if (p.st === 'windup' && p.t >= p.dur) { if (live && p.pending) release(s, p, ev); else { p.pending = null; setSt(p, 'move', 0); } } }
  for (let i = 0; i < s.players.length; i++) for (let j = i + 1; j < s.players.length; j++) {
    const a = s.players[i], c = s.players[j]; const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .62) { const wa = st(c).defend + 30, wc = st(a).defend + 30, q = (.62 - d) / d / (wa + wc); a.x -= dx * q * wa; a.z -= dz * q * wa; c.x += dx * q * wc; c.z += dz * q * wc; }
  }
  const b = s.ball, px = b.x, py = b.y, pz = b.z; stepBall(s, ev);
  if (live) { tackles(s, ev); rushes(s, ev); keepers(s, ev); possession(s, ev); goalLine(s, px, py, pz, ev);
    if (b.shot && (b.shot.age > 2.2 || Math.hypot(b.vx, b.vz) < 5)) b.shot = null;
    if (b.owner >= 0 && s.phase === 'play' && Math.abs(b.x) > PITCH.hw + .3 && s.players[b.owner].st !== 'hold') { s.phase = 'out'; s.phaseT = 0; s.kickTeam = b.x > 0 ? 1 : 0; b.owner = -1; ev.push({ e: 'out', team: b.x > 0 ? 0 : 1, near: false }); }
  } else if (b.owner >= 0) possession(s, ev);
  if (s.phase === 'goal' && s.phaseT > 3.4) { const t = (b.x > 0 ? 1 : 0) as TeamId; if (s.golden || s.clock <= 0 && s.teams[0].score !== s.teams[1].score) finish(s, ev); else kickoff(s, t); }
  else if (s.phase === 'out' && s.phaseT > .85) { const k = s.players.find(q => q.team === s.kickTeam && q.role === 'keeper')!; b.shot = b.pass = null; s.phase = 'play'; s.phaseT = 0; for (const q of s.players) q.beton = 0; take(s, k, []); b.x = k.x; b.z = k.z; }
  else if (s.phase === 'play' && s.clock <= 0 && !b.shot && !s.players.some(p => p.pending?.kind === 'shot')) {
    if (s.teams[0].score !== s.teams[1].score) finish(s, ev);
    else if (!s.golden) { s.golden = true; s.clock = 60; ev.push({ e: 'golden' }); } else finish(s, ev);
  }
  return ev;
}
function finish(s: MatchState, ev: GameEvent[]) { s.phase = 'end'; s.phaseT = 0; s.clock = 0; ev.push({ e: 'end' }); }
