#include "BolaSimInternal.h"

namespace BolaSim
{
using J = EJurus;
static const FCharDef kChars[] = {
	{ "Bima", ERole::Field, { 65, 55, 95, 70, 40, 30, 75 }, { J::Halilintar, J::None, J::None, J::None } },
	{ "Ucup", ERole::Field, { 95, 90, 55, 65, 35, 30, 65 }, { J::Roket, J::None, J::Bayangan, J::None } },
	{ "Adit", ERole::Field, { 70, 80, 65, 95, 45, 30, 75 }, { J::Pisang, J::Siluman, J::None, J::None } },
	{ "Rara", ERole::Field, { 85, 90, 75, 80, 40, 30, 60 }, { J::Pisang, J::None, J::None, J::None } },
	{ "Jabrik", ERole::Keeper, { 60, 45, 45, 65, 50, 95, 70 }, { J::None, J::None, J::None, J::Beton } },
	{ "Danu", ERole::Keeper, { 55, 50, 75, 65, 95, 80, 85 }, { J::None, J::None, J::None, J::Benteng } },
};
static const FJurusDef kJurus[] = {
	{ "", 0, 0, 0, 0, 0, 0 }, { "Tendangan Halilintar", 50, .42, 28, 0, 1, .6 }, { "Tendangan Pisang", 45, .34, 20, 26, .62, .45 }, { "Roket Gang", 45, .22, 29, 0, .6, .55 },
	{ "Umpan Siluman", 30, .2, 17, 9, 0, .25 }, { "Bayangan Gang", 40, 0, 0, 0, 0, 0 }, { "Tangan Beton", 40, 0, 0, 0, 1, .5 }, { "Benteng Gang", 40, 0, 0, 0, .85, .6 },
};
const FCharDef& Char(EChar c) { return kChars[static_cast<int>(c)]; }
const FJurusDef& Jurus(EJurus j) { return kJurus[static_cast<int>(j)]; }

static double body(const FPlayer& p) { return (stats(p).shoot + stats(p).defend) / 2; }
static void setSt(FPlayer& p, ESt k, double dur) { p.st = k; p.t = 0; p.dur = dur; p.hit = false; }
static void energy(FState& s, int team, double d) { s.teams[team].energy = clampd(s.teams[team].energy + d, 0, 100); }
static FPlayer& keeperOf(FState& s, int team) { for (FPlayer& q : s.players) if (q.team == team && q.role == ERole::Keeper) return q; return s.players[0]; }
static FEvent mk(EEv e, int by = -1, EJurus j = J::None) { FEvent v{ e }; v.by = by; v.jurus = j; return v; }
static void endCharge(FPlayer& p) { p.charge = 0; p.holdKind = EHold::None; }
static void take(FState& s, FPlayer& p, FEvents& ev);
static void act(FState& s, FPlayer& p, const FAction& a, const FCommand& c, FEvents& ev);

static void kickoff(FState& s, int team)
{
	s.phase = EPhase::Kickoff; s.phaseT = 0; s.kickTeam = team; s.ball = FBall(); s.scorer = -1;
	for (int t = 0; t < 2; t++)
	{
		const double d = DirOf(t); int i = 0; int firstField = -1; const bool has = t == team;
		for (FPlayer& p : s.players)
		{
			if (p.team != t) continue;
			if (p.role == ERole::Keeper) { p.x = -d * (Pitch.hw - .9); p.z = 0; }
			else if (i++ == 0) { firstField = p.id; p.x = has ? -d * .5 : -d * 5.5; p.z = has ? 0 : -1.8; if (has) s.ball.owner = p.id; }
			else { p.x = has ? -d * 3.4 : -d * 9.5; p.z = has ? 4.8 : 3; }
			p.vx = p.vz = 0; p.face = std::atan2(d, 0.); p.st = ESt::Move; p.t = 0; endCharge(p); p.pending.on = false; p.iframe = p.boost = p.touchCd = 0; p.react = -1; p.beton = p.guard = p.rush = p.go = p.receive = 0;
			p.stamina = std::min(100., p.stamina + 30); p.ai.plan.on = false; p.ai.next = 0;
		}
		if (s.cfg.ctrl[t]) s.ctrl[t] = firstField;
	}
}
FState CreateMatch(const FConfig& cfg)
{
	FState s; s.cfg = cfg; s.clock = cfg.duration; s.rng = cfg.seed; int n = 0;
	for (int t = 0; t < 2; t++) for (int i = 0; i < 3; i++) { FPlayer& p = s.players[n]; p.id = n++; p.team = t; p.chr = cfg.teams[t][i]; p.role = Char(p.chr).role; }
	kickoff(s, rnd(s) < .5 ? 0 : 1); return s;
}
bool Threat(const FState& s, int team)
{
	const FBall& b = s.ball; if (s.phase != EPhase::Play) return false;
	if (b.shot.on && b.shot.team != team) { const FCross c = crossing(b, -DirOf(team) * Pitch.hw); return c.ok && std::abs(c.z) < Pitch.goalHalf + .9 && c.y < 2.6; }
	if (b.owner < 0) return false; const FPlayer& o = s.players[b.owner]; return o.team != team && o.st == ESt::Windup && o.pending.on && o.pending.isShot && o.pending.jurus != J::None;
}
ECtx ContextOf(const FState& s, int team)
{
	if (s.ctrl[team] < 0) return ECtx::Defend; const FBall& b = s.ball; const FPlayer& me = s.players[s.ctrl[team]];
	if (me.st == ESt::Hold || (me.role == ERole::Keeper && b.owner == me.id)) return ECtx::Keeper;
	if (Threat(s, team)) return ECtx::Save;
	if (b.owner >= 0 ? s.players[b.owner].team == team : (b.pass.on && b.pass.team == team) || (b.shot.on && b.shot.team == team)) return ECtx::Attack;
	return ECtx::Defend;
}
static bool canClear(const FState& s, const FPlayer& p) { const FBall& b = s.ball; return b.owner < 0 && !b.shot.on && b.y < 1.7 && !(b.pass.on && (b.pass.team == p.team || b.pass.ghost > 0)) && hyp(b.x - p.x, b.z - p.z) < 1.7; }
EBlock BlockMode(const FState& s, int team) { if (Threat(s, team)) return EBlock::Save; return s.ctrl[team] >= 0 && canClear(s, s.players[s.ctrl[team]]) ? EBlock::Clear : EBlock::Block; }

// ------------------------------------------------------------------ aksi
static FShot shotFrom(FState& s, const FPlayer& p, const FAction& a, const FCommand& c)
{
	const double dir = DirOf(p.team), gx = dir * Pitch.hw, power = clampd(p.charge / ChargeFull, .12, 1), gd = hyp(gx - p.x, p.z); const FStats& S = stats(p);
	const EJurus jid = a.jurus ? slotOf(p, ESlot::Shoot) : J::None; const bool j = jid != J::None; const FPlayer& kp = keeperOf(s, 1 - p.team);
	const double aim = std::abs(c.mz) > .22 ? clampd(c.mz * 1.25, -1, 1) : (kp.z > 0 ? -1 : 1) * .72;
	double tz = aim * (Pitch.goalHalf - .32), ty = a.mode == EMode::Chip ? 1.45 : .35 + power * 1.15, speed = 13.5 + power * 8.5 + (S.shoot - 60) * .07, curve = 0;
	if (a.mode == EMode::Finesse) { speed *= .86; curve = (tz >= p.z * .4 ? -1 : 1) * dir * 13; ty *= .8; }
	if (a.mode == EMode::Chip) speed = clampd(gd * 1.25, 8, 14);
	if (j) { const FJurusDef& D = Jurus(jid); speed = D.speed; ty = jid == J::Pisang ? .9 : .75; curve = D.curve != 0 ? (tz >= 0 ? -1 : 1) * dir * D.curve : 0; }
	double press = 1e9; for (const FPlayer& q : s.players) if (q.team != p.team && q.role == ERole::Field) press = std::min(press, hyp(q.x - p.x, q.z - p.z));
	double err = (1.35 - S.shoot / 100) * 1.0 + (press < 1.2 ? .35 : 0) + std::max(0., gd - 7) * .08 + (p.tired ? .3 : 0) + (power > .97 && !j ? .45 : 0);
	if (a.mode == EMode::Finesse) err *= .7; if (j) err *= jid == J::Roket ? .95 : .5;
	if (s.ctrl[p.team] != p.id) err *= 1.5 - levelOf(s, p.team).aim * .6;
	const double r1 = rnd(s), r2 = rnd(s), r3 = rnd(s), r4 = rnd(s); tz += (r1 + r2 - 1) * err * 1.35; ty = std::max(BallR, ty + (r3 + r4 - 1) * err * .8);
	FShot k; k.on = k.isShot = true; k.mode = a.mode; k.jurus = jid; k.tx = gx; k.ty = ty; k.tz = tz; k.speed = speed; k.curve = curve; return k;
}
static FShot passFrom(FState& s, const FPlayer& p, const FAction& a, const FCommand& c)
{
	const double dir = DirOf(p.team), mag = hyp(c.mx, c.mz), ax = mag > .2 ? c.mx / mag : std::sin(p.face), az = mag > .2 ? c.mz / mag : std::cos(p.face); const FStats& S = stats(p); const FPlayer* best = nullptr; double bs = -99;
	for (const FPlayer& q : s.players)
	{
		if (q.team != p.team || q.id == p.id) continue; const double dx = q.x - p.x, dz = q.z - p.z, d = orv(hyp(dx, dz), 1); double sc = (dx * ax + dz * az) / d * 1.6 - d * .02;
		if (q.role == ERole::Keeper) sc -= 1.25; if (q.st == ESt::Fall) sc -= .5; if (sc > bs) { bs = sc; best = &q; }
	}
	FShot k; if (!best) return k; const bool th = a.t == EAct::Through; const EJurus jid = th && a.jurus ? slotOf(p, ESlot::Through) : J::None; const bool j = jid != J::None;
	const double d = hyp(best->x - p.x, best->z - p.z), power = clampd(p.charge / ChargeFull, 0, 1), err = (1.15 - S.pass / 100) * (.05 + d * .035); double tx = best->x + best->vx * .4, tz = best->z + best->vz * .4;
	if (th) { const double ahead = 3 + power * 3.4 + (j ? 1.4 : 0); tx = clampd(best->x + dir * ahead + best->vx * .25, -Pitch.hw + 2, Pitch.hw - 2); tz = lerpd(best->z + best->vz * .35, 0, .12); }
	tz = clampd(tz, -Pitch.hd + .4, Pitch.hd - .4);
	if (!j) { tx += (rnd(s) - .5) * 2 * err; tz += (rnd(s) - .5) * 2 * err; }
	const bool lob = a.lob && !j; k.on = true; k.mode = lob ? EMode::Lob : th ? EMode::Through : EMode::Ground; k.jurus = jid; k.tx = tx; k.ty = lob ? .4 : BallR; k.tz = tz; k.speed = j ? Jurus(jid).speed : 6 + power * 3; k.curve = j ? (p.z > 0 ? 1 : -1) * dir * Jurus(jid).curve : 0; k.target = best->id; return k;
}
static void release(FState& s, FPlayer& p, FEvents& ev)
{
	const FShot k = p.pending; const bool j = k.jurus != J::None; FBall& b = s.ball; p.pending.on = false; setSt(p, ESt::Kick, j ? Jurus(k.jurus).recovery : k.isShot ? .3 : .18);
	if (b.owner != p.id) return;
	b.x = p.x + std::sin(p.face) * .5; b.z = p.z + std::cos(p.face) * .5; b.y = std::max(BallR, .2); b.last = p.id; b.lastTeam = p.team; b.shot.on = b.pass.on = false; p.touchCd = .35;
	if (k.isShot)
	{
		s.teams[p.team].shots++; if (!j) energy(s, p.team, 5); const double t0 = launch(b, k.tx, k.ty, k.tz, k.speed, k.curve);
		b.shot = FBallShot{ true, p.id, p.team, k.jurus, j ? Jurus(k.jurus).force : 0, 0, t0 }; for (FPlayer& q : s.players) q.react = -1;
	}
	else
	{
		s.teams[p.team].passes++;
		if (k.mode == EMode::Lob) launch(b, k.tx, k.ty, k.tz, clampd(hyp(k.tx - b.x, k.tz - b.z) / .95, 6.5, 14), 0); else if (j) launch(b, k.tx, BallR + .1, k.tz, k.speed, k.curve); else roll(b, k.tx, k.tz, k.mode == EMode::Through ? 3 : k.speed);
		const double d = hyp(k.tx - b.x, k.tz - b.z); b.pass = FBallPass{ true, p.id, k.target, p.team, j ? d / k.speed * .75 : 0 };
		FPlayer& q = s.players[k.target]; q.receive = 1.6; if (j) q.boost = 1.4; if (s.ctrl[p.team] >= 0 && q.role == ERole::Field) s.ctrl[p.team] = q.id;
	}
	if (j) ev.push_back(mk(EEv::Jurus, p.id, k.jurus));
	FEvent e = mk(EEv::Kick, p.id); e.power = clampd(k.speed / 24, .2, 1); e.isShot = k.isShot; e.flag = k.mode == EMode::Lob; ev.push_back(e);
}
static void begin(FState& s, FPlayer& p, const FShot& k, FEvents& ev)
{
	if (!k.on) return; p.pending = k; endCharge(p); const bool j = k.jurus != J::None;
	if (j) { energy(s, p.team, -Jurus(k.jurus).cost); ev.push_back(mk(EEv::JurusStart, p.id, k.jurus)); } setSt(p, ESt::Windup, j ? Jurus(k.jurus).windup : k.isShot ? .11 : .05);
}
static void switchCtrl(FState& s, int team, FEvents& ev)
{
	const FPlayer* best = nullptr; double bd = 1e9; for (const FPlayer& q : s.players) if (q.team == team && q.role == ERole::Field && q.id != s.ctrl[team]) { const double d = hyp(q.x - s.ball.x, q.z - s.ball.z); if (d < bd) { bd = d; best = &q; } }
	if (best) { s.ctrl[team] = best->id; ev.push_back(mk(EEv::Switch, best->id)); }
}
static void clearBall(FState& s, FPlayer& p, const FCommand& c, FEvents& ev)
{
	FBall& b = s.ball; const double dir = DirOf(p.team); const bool stick = hyp(c.mx, c.mz) > .3 && c.mx * dir > -.2;
	const double tx = clampd(p.x + dir * 13, 3 - Pitch.hw, Pitch.hw - 3), tz = clampd(stick ? p.z + c.mz * 8 : p.z + orv(sgn(p.z), 1) * 3, 1 - Pitch.hd, Pitch.hd - 1);
	b.y = std::max(b.y, .2); launch(b, tx, .4, tz, clampd(hyp(tx - b.x, tz - b.z) / .95, 9, 15), 0); b.last = p.id; b.lastTeam = p.team; b.pass.on = b.shot.on = false; p.touchCd = .5; p.face = std::atan2(tx - p.x, tz - p.z); setSt(p, ESt::Kick, .25); energy(s, p.team, 3);
	FEvent e = mk(EEv::Kick, p.id); e.power = .7; e.flag = true; ev.push_back(e); ev.push_back(mk(EEv::Clear, p.id));
}
static void keeperJurus(FState& s, int team, FEvents& ev)
{
	FPlayer& k = keeperOf(s, team); const EJurus j = slotOf(k, ESlot::Save); if (j == J::None || k.beton > 0 || !Threat(s, team) || s.teams[team].energy < Jurus(j).cost) return;
	if (k.st == ESt::Fall || k.st == ESt::Dive) return;
	energy(s, team, -Jurus(j).cost); k.beton = j == J::Benteng ? 1.15 : .85; k.react = 0; if (k.st != ESt::Hold) setSt(k, j == J::Benteng ? ESt::Wall : ESt::Move, k.beton);
	ev.push_back(mk(EEv::JurusStart, k.id, j)); ev.push_back(mk(EEv::Jurus, k.id, j));
}
static void blockAct(FState& s, FPlayer& p, const FCommand& c, bool has, FEvents& ev)
{
	const FBall& b = s.ball; const bool danger = Threat(s, p.team);
	if (danger) { FPlayer& k = keeperOf(s, p.team); keeperJurus(s, p.team, ev); if (k.beton <= 0 && k.guard <= 0) { k.guard = 1.25; ev.push_back(mk(EEv::Guard, k.id)); } }
	if (has || p.role == ERole::Keeper || p.st != ESt::Move) return; if (canClear(s, p)) { clearBall(s, p, c, ev); return; } if (danger && hyp(b.x - p.x, b.z - p.z) > 6) return;
	double vx = b.shot.on ? b.vx : -DirOf(p.team) * Pitch.hw - b.x, vz = b.shot.on ? b.vz : -b.z; const double L = orv(hyp(vx, vz), 1); vx /= L; vz /= L;
	const double q = clampd((p.x - b.x) * vx + (p.z - b.z) * vz, .7, 6), ex = b.x + vx * q - p.x, ez = b.z + vz * q - p.z, e = hyp(ex, ez), v = std::min(5.5, e / .16);
	setSt(p, ESt::Block, .55); p.vx = e > .02 ? ex / e * v : 0; p.vz = e > .02 ? ez / e * v : 0; p.face = std::atan2(b.x - p.x, b.z - p.z);
}
static void act(FState& s, FPlayer& p, const FAction& a, const FCommand& c, FEvents& ev)
{
	const FBall& b = s.ball; const bool has = b.owner == p.id; const auto can = [&](ESlot k) { const EJurus j = slotOf(p, k); return j != J::None && s.teams[p.team].energy >= Jurus(j).cost; };
	if (a.t == EAct::Switch) { if (s.ctrl[p.team] == p.id && !has) switchCtrl(s, p.team, ev); return; }
	if (a.t == EAct::Rush) { FPlayer& k = keeperOf(s, p.team); if (!has && k.st == ESt::Move) k.rush = 1.8; return; }
	if (a.t == EAct::Save) { keeperJurus(s, p.team, ev); return; }
	if (a.t == EAct::Block) { blockAct(s, p, c, has, ev); return; }
	if (p.st != ESt::Move && p.st != ESt::Hold) return;
	FAction q = a;
	switch (a.t)
	{
	case EAct::Shoot:
		if (!has) return; if (p.st == ESt::Hold) { FAction l; l.t = EAct::Pass; l.lob = true; act(s, p, l, c, ev); return; }
		q.jurus = a.jurus && can(ESlot::Shoot); begin(s, p, shotFrom(s, p, q, c), ev); break;
	case EAct::Pass: case EAct::Through:
		if (!has) return; if (a.t == EAct::Pass && a.go) p.go = 1.7; if (a.t == EAct::Through) q.jurus = a.jurus && can(ESlot::Through); begin(s, p, passFrom(s, p, q, c), ev); break;
	case EAct::Fake:
		if (!has) return; p.charge = 0; p.iframe = .25; ev.push_back(mk(EEv::Fake, p.id));
		for (FPlayer& o : s.players) if (o.team != p.team && o.st == ESt::Move && hyp(o.x - p.x, o.z - p.z) < (o.role == ERole::Keeper ? 9 : 2.6) && rnd(s) < .55) { setSt(o, ESt::Stumble, .32); o.vx *= .2; o.vz *= .2; }
		break;
	case EAct::Skill:
	{
		if (!has || p.st == ESt::Hold) return; const bool j = a.jurus && can(ESlot::Skill); if (!j && p.stamina < 14) return; const double m = orv(hyp(a.dx, a.dz), 1);
		setSt(p, ESt::Skill, .3); p.vx = a.dx / m * 8; p.vz = a.dz / m * 8; p.face = std::atan2(a.dx, a.dz); p.iframe = j ? .95 : .2 + stats(p).dribble / 420;
		if (j) { const EJurus id = slotOf(p, ESlot::Skill); energy(s, p.team, -Jurus(id).cost); p.boost = 1.9; ev.push_back(mk(EEv::JurusStart, p.id, id)); ev.push_back(mk(EEv::Jurus, p.id, id)); } else { p.stamina -= 16; ev.push_back(mk(EEv::Skill, p.id)); }
		for (FPlayer& o : s.players) if (o.team != p.team && o.role == ERole::Field && o.st == ESt::Move && hyp(o.x - p.x, o.z - p.z) < 1.9 && rnd(s) < stats(p).dribble / 125 + (j ? .3 : 0)) { setSt(o, ESt::Stumble, j ? .6 : .38); o.vx *= .3; o.vz *= .3; energy(s, p.team, 3); }
		break;
	}
	case EAct::Tackle: case EAct::Slide:
	{
		if (has || p.role == ERole::Keeper) return; const bool slide = a.t == EAct::Slide; if (slide && p.stamina < 12) return;
		double dx = b.x - p.x, dz = b.z - p.z; const double d = hyp(dx, dz), stick = hyp(c.mx, c.mz);
		if (d > (slide ? 4.5 : 3) || d < .01) { dx = stick > .2 ? c.mx : std::sin(p.face); dz = stick > .2 ? c.mz : std::cos(p.face); }
		if (b.owner >= 0 && d < 4) { dx += s.players[b.owner].vx * .16; dz += s.players[b.owner].vz * .16; }
		const double m = orv(hyp(dx, dz), 1), v = slide ? 9 : 7.6; setSt(p, slide ? ESt::Slide : ESt::Tackle, slide ? .52 : .26); p.vx = dx / m * v; p.vz = dz / m * v; p.face = std::atan2(dx, dz); if (slide) p.stamina -= 12; ev.push_back(mk(EEv::Tackle, p.id)); break;
	}
	default: break;
	}
}
struct FMark { double x, z, d; };
static FMark markOf(const FPlayer& p, const FPlayer& o)
{
	const double gx = -DirOf(p.team) * Pitch.hw - o.x, gd = orv(hyp(gx, o.z), 1), tx = o.x + gx / gd * .75 + o.vx * .22 - p.x, tz = o.z - o.z / gd * .75 + o.vz * .22 - p.z, d = orv(hyp(tx, tz), 1), g = std::min(1., d / .5); return { tx / d * g, tz / d * g, d };
}
static void rushes(FState& s, FEvents& ev)
{
	const FBall& b = s.ball; if (b.owner < 0) return; FPlayer& o = s.players[b.owner]; if (o.st == ESt::Hold) return;
	for (FPlayer& k : s.players) if (k.rush > 0 && k.team != o.team && k.st == ESt::Move && hyp(b.x - k.x, b.z - k.z) < .8)
	{
		k.rush = 0; if (o.iframe <= 0 && rnd(s) < .75) { FEvent e = mk(EEv::TackleWin, k.id); e.on = o.id; ev.push_back(e); o.pending.on = false; endCharge(o); o.touchCd = .7; setSt(o, ESt::Stumble, .5); take(s, k, ev); } else { ev.push_back(mk(EEv::TackleMiss, k.id)); setSt(k, ESt::Fall, .8); } return;
	}
}

// ------------------------------------------------------------------ gerak
static void movePlayer(FState& s, FPlayer& p, const FCommand& c)
{
	const FStats& S = stats(p); const double dt = Tick; const bool has = s.ball.owner == p.id; p.t += dt;
	for (double* q : { &p.iframe, &p.boost, &p.touchCd, &p.receive, &p.rush, &p.guard, &p.go, &p.beton }) *q = std::max(0., *q - dt);
	double mx = c.mx, mz = c.mz; const double m = hyp(mx, mz); if (m > 1) { mx /= m; mz /= m; } const double mag = std::min(1., m); double v = 0, acc = 26;
	switch (p.st)
	{
	case ESt::Move:
	{
		const bool spr = c.sprint && !p.tired && mag > .3 && !(p.charge != 0);
		v = spr ? 6.2 + S.speed * .013 : 3.7 + S.speed * .011; if (has) v *= .82 + S.dribble * .0010; if (p.charge > 0) v *= .62; if (p.boost > 0) v *= 1.17; if (p.tired) v *= .86;
		acc = spr ? 18 + S.dribble * .12 : 20 + S.dribble * .14; p.stamina = clampd(p.stamina + (spr ? -(19 - S.stamina * .1) : 7 + S.stamina * .05) * dt, 0, 100); if (p.stamina <= 1) p.tired = true; if (p.stamina > 28) p.tired = false; break;
	}
	case ESt::Windup: v = p.pending.on && p.pending.jurus != J::None ? .6 : 2.6; break;
	case ESt::Kick: v = 2.2; break;
	case ESt::Hold: v = 1.6; break;
	case ESt::Stumble: v = .6; break;
	case ESt::Tackle: v = -1; if (p.t > .2) { acc = 40; v = 1; } break;
	case ESt::Slide: { v = -1; const double k = 1 - 1.7 * dt; p.vx *= k; p.vz *= k; break; }
	case ESt::Skill: case ESt::Dive: v = -1; break;
	case ESt::Wall: v = 1.2; mx = 0; break;
	case ESt::Block: v = p.t > .16 ? .8 : -1; acc = 40; break;
	default: v = 0;
	}
	if (v >= 0) { const double ex = mx * v - p.vx, ez = mz * v - p.vz, e = hyp(ex, ez), k = e > 0 ? std::min(1., acc * dt / e) : 0; p.vx += ex * k; p.vz += ez * k; }
	p.x += p.vx * dt; p.z += p.vz * dt;
	if (p.role == ERole::Keeper)
	{
		const double d = DirOf(p.team), lim = Pitch.hw, rel = (p.x + d * lim) * d; if (rel > 6.6) p.x = -d * lim + d * 6.6; if (rel < -.2) p.x = -d * (lim + .2); p.z = clampd(p.z, -5.8, 5.8);
		if (p.st == ESt::Hold) { if ((p.x + d * lim) * d > Pitch.boxD - .4) p.x = -d * lim + d * (Pitch.boxD - .4); p.z = clampd(p.z, -Pitch.boxHalf + .4, Pitch.boxHalf - .4); }
	}
	p.x = clampd(p.x, -Pitch.hw - .9, Pitch.hw + .9); p.z = clampd(p.z, -Pitch.hd - .4, Pitch.hd + .4);
	if (p.st == ESt::Move || p.st == ESt::Hold || p.st == ESt::Windup)
	{
		double want = p.face; const double sp = hyp(p.vx, p.vz), bx = s.ball.x - p.x, bz = s.ball.z - p.z;
		if (p.st == ESt::Windup && p.pending.on) want = std::atan2(p.pending.tx - p.x, p.pending.tz - p.z);
		else if (p.st == ESt::Hold) want = mag > .2 ? std::atan2(mx, mz) : std::atan2(DirOf(p.team), 0.);
		else if (p.role == ERole::Keeper && !has && sp < 4.2) want = std::atan2(bx, bz);
		else if (p.charge > 0 && p.holdKind == EHold::Shoot) want = std::atan2(DirOf(p.team) * Pitch.hw - p.x, -p.z * .7);
		else if (!has && sp < 4.6 && s.ball.owner >= 0 && s.players[s.ball.owner].team != p.team && hyp(bx, bz) < 3) want = std::atan2(bx, bz);
		else if (sp > .5) want = std::atan2(p.vx, p.vz); else if (!has) want = std::atan2(bx, bz);
		const double rate = (8 + S.dribble * .08) * dt * (p.st == ESt::Windup ? 2 : 1); p.face += clampd(angDiff(p.face, want), -rate, rate);
	}
	if (p.st != ESt::Move && p.st != ESt::Hold && p.t >= p.dur)
	{
		if (p.st == ESt::Windup) return;
		if (p.st == ESt::Tackle && !p.hit) setSt(p, ESt::Stumble, .3); else if (p.st == ESt::Slide) setSt(p, ESt::Stumble, p.hit ? .2 : .5); else if (p.st == ESt::Dive) { p.vx = p.vz = 0; setSt(p, ESt::Fall, .55); } else setSt(p, ESt::Move, 0);
	}
}
/** Urutan pemain dibalik tiap tick supaya tidak ada tim yang selalu didahulukan. */
static FPlayer& ordered(FState& s, int i) { return s.players[(s.tick & 1) ? i : 5 - i]; }
static void tackles(FState& s, FEvents& ev)
{
	FBall& b = s.ball;
	for (int i = 0; i < 6; i++)
	{
		FPlayer& p = ordered(s, i); if ((p.st != ESt::Tackle && p.st != ESt::Slide) || p.hit) continue; const bool slide = p.st == ESt::Slide; const double reach = slide ? 1.0 : .92;
		if (b.owner < 0) { if (b.y < .7 && !b.shot.on && hyp(b.x - p.x, b.z - p.z) < reach && !(b.pass.on && b.pass.ghost > 0 && b.pass.team != p.team)) { p.hit = true; take(s, p, ev); setSt(p, ESt::Move, 0); } continue; }
		FPlayer& o = s.players[b.owner]; if (o.team == p.team || o.st == ESt::Hold) continue; if (std::min(hyp(b.x - p.x, b.z - p.z), hyp(o.x - p.x, o.z - p.z)) > reach) continue;
		p.hit = true; if (o.iframe > 0) { ev.push_back(mk(EEv::TackleMiss, p.id)); setSt(p, ESt::Stumble, .5); energy(s, o.team, 4); continue; }
		const bool charging = o.charge > .3 || (o.st == ESt::Windup && o.pending.on && o.pending.jurus != J::None);
		const double pr = .52 + (stats(p).defend - stats(o).dribble) / 340 + (slide ? .18 : 0) + (charging ? .3 : 0) + (s.ctrl[p.team] == p.id ? .1 : 0) + (o.tired ? .1 : 0) + (body(p) - body(o)) / 120;
		if (rnd(s) < pr)
		{
			s.teams[p.team].tackles++; energy(s, p.team, 9); FEvent e = mk(EEv::TackleWin, p.id); e.on = o.id; e.flag = slide; ev.push_back(e); o.pending.on = false; endCharge(o); o.touchCd = .7; setSt(o, slide ? ESt::Fall : ESt::Stumble, slide ? .85 : .5); o.vx *= .3; o.vz *= .3;
			if (slide) { b.owner = -1; b.vx = p.vx * .75; b.vz = p.vz * .75; b.vy = 1.5; b.last = p.id; b.lastTeam = p.team; p.touchCd = .1; } else { take(s, p, ev); setSt(p, ESt::Move, 0); }
		}
		else { ev.push_back(mk(EEv::TackleMiss, p.id)); setSt(p, ESt::Stumble, slide ? .7 : .42); }
	}
}
static void take(FState& s, FPlayer& p, FEvents& ev)
{
	FBall& b = s.ball; const FBallPass was = b.pass; b.owner = p.id; b.aT = 0; b.vx = b.vy = b.vz = 0; b.shot.on = b.pass.on = false;
	if (was.on && was.team != p.team) { ev.push_back(mk(EEv::Intercept, p.id)); energy(s, p.team, 6); } else { ev.push_back(mk(EEv::Trap, p.id)); if (was.on && was.by != p.id) energy(s, p.team, 5); }
	b.last = p.id; b.lastTeam = p.team; p.charge = 0; p.receive = 0; p.ai.next = s.tick / 60.0 + .22; if (p.role == ERole::Keeper) setSt(p, ESt::Hold, 99);
	for (int t = 0; t < 2; t++) if (s.ctrl[t] >= 0) { if (t == p.team) s.ctrl[t] = p.id; else if (s.players[s.ctrl[t]].role == ERole::Keeper) switchCtrl(s, t, ev); }
}
static void possession(FState& s, FEvents& ev)
{
	FBall& b = s.ball;
	if (b.owner >= 0)
	{
		FPlayer& p = s.players[b.owner]; const bool hold = p.st == ESt::Hold; const double f = hold ? .34 : .56, k = hold ? .5 : .32;
		b.x += (p.x + std::sin(p.face) * f + p.vx * Tick - b.x) * k; b.z += (p.z + std::cos(p.face) * f + p.vz * Tick - b.z) * k; b.y += ((hold ? .95 : BallR) - b.y) * .3; b.vx = p.vx; b.vz = p.vz; b.vy = 0; s.teams[p.team].poss += Tick;
		if (hold && p.t > 5) { FAction a; a.t = EAct::Pass; a.lob = true; FCommand c; c.mx = DirOf(p.team); act(s, p, a, c, ev); } return;
	}
	const double v = hyp(b.vx, b.vz); FPlayer* best = nullptr; double bd = 9;
	for (int i = 0; i < 6; i++)
	{
		FPlayer& p = ordered(s, i); if (p.touchCd > 0 || p.st == ESt::Fall || p.st == ESt::Stumble || p.st == ESt::Dive || p.st == ESt::Wall || (p.role == ERole::Keeper && b.shot.on && b.shot.team != p.team)) continue;
		if (b.pass.on && b.pass.ghost > 0 && p.team != b.pass.team) continue; const double d = hyp(b.x - p.x, b.z - p.z); const bool bl = p.st == ESt::Block;
		if (b.shot.on)
		{
			if (d < (bl ? 1 : .5) && b.y < (bl ? 1.9 : 1.5) && !(p.team == b.shot.team && p.id == b.shot.by))
			{
				const bool j = b.shot.jurus != J::None; p.touchCd = .5; FEvent e = mk(EEv::Block, p.id); e.flag = j; ev.push_back(e);
				if (j && b.shot.force > .3) { b.vx *= .72; b.vz *= .72; b.shot.force -= .4; b.shot.t0 *= 1.3; setSt(p, ESt::Fall, .9); p.vx = b.vx * .25; p.vz = b.vz * .25; }
				else { b.vx *= -.25 + rnd(s) * .2; b.vz = b.vz * .3 + (rnd(s) - .5) * 6; b.vy = 2 + rnd(s) * 2; b.aT = 0; b.shot.on = false; b.last = p.id; b.lastTeam = p.team; energy(s, p.team, 5); }
				return;
			}
			continue;
		}
		if (bl && !b.pass.on && d < 1.05 && b.y < 1.7) { clearBall(s, p, FCommand(), ev); return; }
		const double reach = b.pass.on && b.pass.to == p.id ? .95 : bl ? 1 : p.role == ERole::Keeper ? .9 : .62 + (v < 9 ? .12 : 0), hy = p.role == ERole::Keeper ? 2 : 1.15; if (d < reach && b.y < hy && d < bd) { bd = d; best = &p; }
	}
	if (best) take(s, *best, ev);
}
static void keepers(FState& s, FEvents& ev)
{
	FBall& b = s.ball;
	for (FPlayer& k : s.players)
	{
		if (k.role != ERole::Keeper) continue; const double dir = DirOf(k.team); FBallShot& sh = b.shot; if (!sh.on || sh.team == k.team || b.owner >= 0) continue;
		const EJurus jid = k.beton > 0 ? slotOf(k, ESlot::Save) : J::None; const bool j = jid != J::None; const FStats& S = stats(k);
		if (k.react < 0) k.react = .222 - S.save * .0008 + rnd(s) * .1 + (sh.jurus == J::Roket ? .02 : 0); if (k.guard > .7) k.react = std::min(k.react, .1);
		const FCross cr = crossing(b, k.x + dir * .15, !(b.aT > 0 && sh.age < sh.t0 * (sh.jurus == J::Pisang ? .55 : .3)) || j);
		if (cr.ok && k.st == ESt::Move && sh.age > k.react && cr.t < (j ? .5 : .62))
		{
			const double dz = cr.z - k.z; const FCross g = crossing(b, -dir * Pitch.hw); const bool goalBound = std::abs(g.ok ? g.z : cr.z) < Pitch.goalHalf + .5;
			if (goalBound && (std::abs(dz) > .45 || cr.y > 1.2)) { setSt(k, ESt::Dive, .5); k.diveDir = orv(sgn(dz), 1); k.diveZ = cr.z; k.diveY = clampd(cr.y, .2, 2.1); const double mv = j ? 8.5 : 5.2 + S.save * .0105, need = std::max(0., std::abs(dz) - .62); k.vz = k.diveDir * std::min(mv, need / std::max(.07, cr.t)); k.vx = 0; k.face = std::atan2(dir, 0.); ev.push_back(mk(EEv::Dive, k.id)); }
		}
		const double px = b.x - b.vx * Tick, pz = b.z - b.vz * Tick; const bool wall = jid == J::Benteng, dv = k.st == ESt::Dive; const double hz = k.z + (dv ? k.diveDir * std::min(.72, k.t * 4.5) : 0), hy = dv ? k.diveY : .9;
		const double nearD = std::min(segDist(px, pz, b.x, b.z, k.x, k.z) - (wall ? 1.0 : .08), segDist(px, pz, b.x, b.z, k.x, hz) - (j ? .16 : 0)), vy = std::abs(b.y - hy);
		if (nearD > .36 || vy > (wall ? 1.3 : dv ? .62 : 1.05) || k.touchCd > 0 || k.st == ESt::Fall) continue;
		k.touchCd = .6; const double f = sh.force, speed = hyp(b.vx, b.vz); double pSave = .85 + S.save * .0016 - std::max(0., speed - 15) * .016; if (f > 0) pSave = .73 - f * .42 + S.save * .001; if (j) pSave = f > 0 ? .86 : .99; else if (k.guard > .7) pSave = std::min(.96, pSave + .14);
		if (rnd(s) > pSave) { ev.push_back(mk(EEv::Burst, k.id)); b.vx *= .8; b.vz *= .8; b.aT = 0; if (!dv) setSt(k, ESt::Fall, .9); k.vx = -dir * 3; continue; }
		s.teams[k.team].saves++; s.teams[sh.team].onTarget++; energy(s, k.team, j ? 6 : 10); const double pCatch = j ? .72 : f > 0 ? 0 : .78 - std::max(0., speed - 12) * .055;
		if (rnd(s) < pCatch) { ev.push_back(mk(EEv::Catch, k.id, jid)); take(s, k, ev); k.vx = k.vz = 0; if (dv) k.t = -.35; }
		else { ev.push_back(mk(EEv::Deflect, k.id, jid)); b.vx = dir * (3 + rnd(s) * 4.5); b.vz = orv(sgn(b.z - k.z), 1) * (4 + rnd(s) * 4); b.vy = 2.5 + rnd(s) * 3; b.aT = 0; b.shot.on = false; b.last = k.id; b.lastTeam = k.team; }
		k.beton = std::min(k.beton, .2); return;
	}
}
static void out(FState& s, double side, bool close, FEvents& ev) { s.phase = EPhase::Out; s.phaseT = 0; s.kickTeam = side > 0 ? 1 : 0; FEvent e{ EEv::Out }; e.team = side > 0 ? 0 : 1; e.flag = close; ev.push_back(e); }
static void goalLine(FState& s, double px, double py, double pz, FEvents& ev)
{
	FBall& b = s.ball; if (b.owner >= 0) return; const double side = sgn(b.x), hw = Pitch.hw; if (std::abs(b.x) < hw) return;
	if (std::abs(px) >= hw) { if (std::abs(b.x) > hw + .4) { out(s, side, false, ev); b.shot.on = b.pass.on = false; } return; }
	const double t = (hw - std::abs(px)) / orv(std::abs(b.x) - std::abs(px), 1), z = lerpd(pz, b.z, t), y = lerpd(py, b.y, t); const int team = side > 0 ? 0 : 1;
	if (std::abs(std::abs(z) - Pitch.goalHalf) < .17 && y < .34 && !(b.shot.on && b.shot.force > .5)) { FEvent e{ EEv::Post }; e.x = side * hw; e.z = sgn(z) * Pitch.goalHalf; ev.push_back(e); b.x = side * (hw - .05); b.vx *= -.45; b.vz += (rnd(s) - .5) * 4; b.vy = 1.5 + rnd(s) * 2; b.aT = 0; b.shot.on = false; return; }
	if (std::abs(z) < Pitch.goalHalf && y < Pitch.goalH)
	{
		const int by = b.shot.on ? b.shot.by : b.last; s.teams[team].score++; if (b.shot.on) s.teams[team].onTarget++; s.phase = EPhase::Goal; s.phaseT = 0; s.scorer = by; energy(s, 1 - team, 15);
		FEvent e = mk(EEv::Goal, by, b.shot.on ? b.shot.jurus : J::None); e.team = team; e.flag = by >= 0 && s.players[by].team != team; e.z = z; e.y = y; ev.push_back(e); b.shot.on = b.pass.on = false; return;
	}
	out(s, side, std::abs(z) < Pitch.goalHalf + .9 && y < Pitch.goalH + .8, ev); b.shot.on = b.pass.on = false;
}

// ------------------------------------------------------------------ langkah utama
static FCommand humanCmd(FState& s, FPlayer& p, const FCommand& h)
{
	FCommand c = h; const double now = s.tick / 60.0; const FBall& b = s.ball;
	if (hyp(c.mx, c.mz) < .15 && b.owner < 0 && p.receive > 0) { const FMeet m = meet(s, p); const double d = orv(hyp(m.x - p.x, m.z - p.z), 1); if (d > .15) { c.mx = (m.x - p.x) / d; c.mz = (m.z - p.z) / d; c.sprint = d > 1.5; } }
	const FPlayer* o = b.owner >= 0 ? &s.players[b.owner] : nullptr;
	if (c.press && o && o->team != p.team && o->st != ESt::Hold)
	{
		const double nd = hyp(b.x - p.x, b.z - p.z), dx = o->x + o->vx * .2 - p.x, dz = o->z + o->vz * .2 - p.z, d = orv(hyp(dx, dz), 1), k = nd < 2 ? 0 : clampd((nd - 2) / 3, 0, .8); const FMark m = markOf(p, *o); c.mx = lerpd(dx / d, m.x, k); c.mz = lerpd(dz / d, m.z, k); c.sprint = nd > .9;
		if (c.act.t == EAct::None && nd < 1.25 && p.st == ESt::Move && o->iframe <= 0 && now >= p.ai.next) { p.ai.next = now + .75; c.act.t = EAct::Tackle; }
	}
	else if (c.press && b.owner < 0 && !b.shot.on) { const FMeet m = meet(s, p); const double dx = m.x - p.x, dz = m.z - p.z, d = orv(hyp(dx, dz), 1); c.mx = dx / d; c.mz = dz / d; c.sprint = d > .8; }
	return c;
}
static FCommand commandFor(FState& s, FPlayer& p, const FCommand* h)
{
	if (h && s.ctrl[p.team] == p.id) return humanCmd(s, p, *h);
	if (h)
	{
		const FBall& b = s.ball; const FPlayer* o = b.owner >= 0 ? &s.players[b.owner] : nullptr; FCommand c;
		if (h->second && p.role == ERole::Field && o && o->team != p.team && o->st != ESt::Hold) { const FMark m = markOf(p, *o); c.mx = m.x; c.mz = m.z; c.sprint = m.d > .9; if (hyp(b.x - p.x, b.z - p.z) < 1.2 && p.st == ESt::Move && rnd(s) < .02) c.act.t = EAct::Tackle; return c; }
		if (p.rush > 0 && p.role == ERole::Keeper && !b.shot.on && b.owner != p.id && (!o || o->team != p.team)) { const double dx = b.x + b.vx * .1 - p.x, dz = b.z + b.vz * .1 - p.z, d = orv(hyp(dx, dz), 1); c.mx = dx / d; c.mz = dz / d; c.sprint = true; return c; }
		if (p.go > 0 && p.role == ERole::Field && b.owner != p.id && p.receive <= 0 && o && o->team == p.team && std::abs(p.x) < Pitch.hw - 2.5) { c.mx = DirOf(p.team); c.mz = clampd(-p.z * .05, -.3, .3); c.sprint = true; return c; }
	}
	return aiCommand(s, p);
}
static void finish(FState& s, FEvents& ev) { s.phase = EPhase::End; s.phaseT = 0; s.clock = 0; ev.push_back(FEvent{ EEv::End }); }

FEvents Step(FState& s, const FCommand* cmd0, const FCommand* cmd1)
{
	FEvents ev; s.tick++; s.phaseT += Tick; if (s.phase == EPhase::End) return ev; const FCommand none; FBall& b = s.ball;
	if (s.phase == EPhase::Kickoff) { if (s.tick == 1 || s.phaseT <= Tick * 1.5) ev.push_back(FEvent{ EEv::Kickoff }); for (FPlayer& p : s.players) movePlayer(s, p, none); possession(s, ev); if (s.phaseT > 1.5) { s.phase = EPhase::Play; s.phaseT = 0; ev.push_back(FEvent{ EEv::Whistle }); } return ev; }
	const bool live = s.phase == EPhase::Play; if (live) { s.clock -= Tick; energy(s, 0, 1.5 * Tick); energy(s, 1, 1.5 * Tick); }
	FCommand all[6]; if (live) for (FPlayer& p : s.players) all[p.id] = commandFor(s, p, p.team == 0 ? cmd0 : cmd1);
	if (live) for (FPlayer& p : s.players)
	{
		const FCommand& c = all[p.id]; const bool a = c.act.t != EAct::None;
		if (c.hold != EHold::None && b.owner == p.id && (p.st == ESt::Move || p.st == ESt::Hold)) { p.holdKind = c.hold; p.charge = std::min(2., p.charge + Tick); } else if (!a) endCharge(p);
		if (a) act(s, p, c.act, c, ev); if (p.st == ESt::Move && b.owner != p.id) endCharge(p);
	}
	for (FPlayer& p : s.players) { movePlayer(s, p, all[p.id]); if (p.st == ESt::Windup && p.t >= p.dur) { if (live && p.pending.on) release(s, p, ev); else { p.pending.on = false; setSt(p, ESt::Move, 0); } } }
	for (int i = 0; i < 6; i++) for (int k = i + 1; k < 6; k++)
	{
		FPlayer& a = s.players[i]; FPlayer& c = s.players[k]; const double dx = c.x - a.x, dz = c.z - a.z, d = orv(hyp(dx, dz), .01);
		if (d < .62) { const double wa = stats(c).defend + 30, wc = stats(a).defend + 30, q = (.62 - d) / d / (wa + wc); a.x -= dx * q * wa; a.z -= dz * q * wa; c.x += dx * q * wc; c.z += dz * q * wc; }
	}
	const double px = b.x, py = b.y, pz = b.z; stepBall(s, ev);
	if (live)
	{
		tackles(s, ev); rushes(s, ev); keepers(s, ev); possession(s, ev); goalLine(s, px, py, pz, ev); if (b.shot.on && (b.shot.age > 2.2 || hyp(b.vx, b.vz) < 5)) b.shot.on = false;
		if (b.owner >= 0 && s.phase == EPhase::Play && std::abs(b.x) > Pitch.hw + .3 && s.players[b.owner].st != ESt::Hold) { const double side = b.x; b.owner = -1; out(s, side, false, ev); }
	}
	else if (b.owner >= 0) possession(s, ev);
	if (s.phase == EPhase::Goal && s.phaseT > 3.4) { if (s.golden || (s.clock <= 0 && s.teams[0].score != s.teams[1].score)) finish(s, ev); else kickoff(s, b.x > 0 ? 1 : 0); }
	else if (s.phase == EPhase::Out && s.phaseT > .85) { FPlayer& k = keeperOf(s, s.kickTeam); b.shot.on = b.pass.on = false; s.phase = EPhase::Play; s.phaseT = 0; for (FPlayer& q : s.players) q.beton = 0; FEvents mute; take(s, k, mute); b.x = k.x; b.z = k.z; }
	else if (s.phase == EPhase::Play && s.clock <= 0 && !b.shot.on)
	{
		bool pend = false; for (const FPlayer& p : s.players) pend |= p.pending.on && p.pending.isShot;
		if (!pend) { if (s.teams[0].score != s.teams[1].score) finish(s, ev); else if (!s.golden) { s.golden = true; s.clock = 60; ev.push_back(FEvent{ EEv::Golden }); } else finish(s, ev); }
	}
	return ev;
}
}
