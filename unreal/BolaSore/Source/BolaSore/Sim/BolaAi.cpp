#include "BolaSimInternal.h"

namespace BolaSim
{
static const FLevel kLevel[3] = { { .42, .72, .30, .55, .25, .25 }, { .26, .9, .55, .8, .55, .55 }, { .15, 1, .85, 1, .85, .85 } };
const FLevel& levelOf(const FState& s, int team) { return kLevel[s.cfg.ctrl[team] ? 1 : s.cfg.difficulty]; }
static constexpr double kInf = std::numeric_limits<double>::infinity();

static void go(FCommand& c, const FPlayer& p, double x, double z, double nearD = .35, double sprintAt = 99)
{
	const double dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d < nearD) return;
	const double k = clampd(d / 1.2, .25, 1); c.mx = dx / d * k; c.mz = dz / d * k; c.sprint = d > sprintAt && p.stamina > 25;
}
double segDist(double ax, double az, double bx, double bz, double px, double pz)
{
	const double dx = bx - ax, dz = bz - az, t = clampd(((px - ax) * dx + (pz - az) * dz) / orv(dx * dx + dz * dz, 1), 0, 1); return hyp(ax + dx * t - px, az + dz * t - pz);
}
FMeet meet(const FState& s, const FPlayer& p)
{
	const FBall& b = s.ball; const double v = 4.2 + stats(p).speed * .033; double x = b.x, z = b.z, vx = b.vx, vz = b.vz;
	for (double t = 0; t < 3.5; t += .1)
	{
		if (hyp(x - p.x, z - p.z) < v * t + .5) return { x, z, t };
		x += vx * .1; z += vz * .1; vx *= .965; vz *= .965; if (std::abs(z) > Pitch.wallZ) vz *= -.55;
	}
	return { clampd(x, -Pitch.hw, Pitch.hw), z, 3.5 + hyp(x - p.x, z - p.z) / v };
}
static double openness(const FState& s, const FPlayer& q, bool fieldOnly)
{
	double m = kInf; for (const FPlayer& o : s.players) if (o.team != q.team && (!fieldOnly || o.role == ERole::Field)) m = std::min(m, hyp(o.x - q.x, o.z - q.z)); return m;
}
static FCommand keeperAi(FState& s, FPlayer& p, FCommand c)
{
	const FBall& b = s.ball; const double dir = DirOf(p.team), gx = -dir * Pitch.hw; const FLevel& L = levelOf(s, p.team);
	if (p.st == ESt::Hold)
	{
		if (p.t > 1.1 + ((p.id % 3) % 2) * .3)
		{
			const FPlayer* best = nullptr; double bo = -1; for (const FPlayer& q : s.players) if (q.team == p.team && q.role == ERole::Field) { const double o = openness(s, q, false); if (o > bo) { bo = o; best = &q; } }
			const double dx = best->x - p.x, dz = best->z - p.z, d = hyp(dx, dz); c.mx = dx / d; c.mz = dz / d; c.act.t = EAct::Pass; c.act.lob = d > 9;
		}
		return c;
	}
	if (b.owner == p.id) { c.mx = dir; c.act.t = EAct::Pass; return c; }
	if (b.shot.on && b.shot.team != p.team && s.ctrl[p.team] < 0 && !p.ai.saveTried)
	{
		const FCross cr = crossing(b, gx);
		if (cr.ok && std::abs(cr.z) < Pitch.goalHalf + .4 && cr.t < .42) { p.ai.saveTried = true; if (rnd(s) < (b.shot.jurus != EJurus::None ? L.save : L.save * .22)) c.act.t = EAct::Save; }
	}
	if (!b.shot.on) p.ai.saveTried = false;
	if (b.owner < 0 && !b.shot.on && std::abs(b.x - gx) < 6 && std::abs(b.z) < 5.4)
	{
		const FMeet m = meet(s, p); double opp = kInf; for (const FPlayer& o : s.players) if (o.team != p.team) opp = std::min(opp, meet(s, o).t);
		if (m.t < opp + .1) { go(c, p, m.x, m.z, .05, .5); return c; }
	}
	const double bd = hyp(b.x - gx, b.z), out = clampd(bd * .13, .5, 1.9), ang = std::atan2(b.z, std::abs(b.x - gx) + .5);
	go(c, p, gx + dir * out * std::cos(ang), clampd(out * std::sin(ang) * 1.25, -1.35, 1.35), .08); return c;
}
static void plan(FPlayer& p, double now, EHold kind, double dur, const FAction& act) { p.ai.plan.on = true; p.ai.plan.kind = kind; p.ai.plan.until = now + dur; p.ai.plan.act = act; }

static FCommand fieldAi(FState& s, FPlayer& p, FCommand c)
{
	const FBall& b = s.ball; const double dir = DirOf(p.team), gx = dir * Pitch.hw, now = s.tick / 60.0; const FLevel& L = levelOf(s, p.team); const FStats& S = stats(p);
	const FPlayer* mate = nullptr; const FPlayer* of[2] = {}; const FPlayer* kp = nullptr; int n = 0;
	for (const FPlayer& q : s.players) { if (q.team == p.team) { if (q.id != p.id && q.role == ERole::Field && !mate) mate = &q; } else if (q.role == ERole::Keeper) kp = &q; else if (n < 2) of[n++] = &q; }
	const FPlayer* owner = b.owner >= 0 ? &s.players[b.owner] : nullptr;

	if (owner && owner->id == p.id)
	{
		const FPlayer* no = nullptr; double nd = kInf; for (const FPlayer* o : of) { const double d = hyp(o->x - p.x, o->z - p.z); if (d < nd) { nd = d; no = o; } }
		const double gd = hyp(gx - p.x, p.z);
		if (p.ai.plan.on)
		{
			const FPlan pl = p.ai.plan; const double side = kp->z > p.z * .15 ? -1 : 1, tz = side * (.35 + L.aim * .55), dx = gx - p.x, dz = side * 1.4 - p.z, d = hyp(dx, dz);
			if (pl.kind == EHold::Shoot) { c.mx = dx / d * .6; c.mz = clampd(dz / d * .4 + tz * .8, -1, 1); }
			else if (mate) { const double ex = mate->x - p.x, ez = mate->z - p.z, e = orv(hyp(ex, ez), 1); c.mx = ex / e; c.mz = ez / e; }
			if (now >= pl.until) { c.act = pl.act; p.ai.plan.on = false; p.ai.next = now + .3; } else c.hold = pl.kind;
			return c;
		}
		double ax = (gx - dir * 3) - p.x, az = -p.z * .5; const double al = orv(hyp(ax, az), 1); ax /= al; az /= al;
		for (const FPlayer* o : of) { const double dx = p.x - o->x, dz = p.z - o->z, d = hyp(dx, dz); if (d < 4 && (o->x - p.x) * dir > -1) { const double w = (4 - d) / 4 * 1.5; az += (std::abs(dz) < .3 ? ((p.id % 3) % 2 ? 1. : -1.) : sgn(dz)) * w; ax += dx / d * w * .25; } }
		if (std::abs(p.z) > Pitch.hd - 1.5) az -= sgn(p.z) * 1.2;
		const double m = orv(hyp(ax, az), 1); c.mx = ax / m; c.mz = az / m; c.sprint = nd > 2.6 && p.stamina > 35 && gd > 6;
		if (now < p.ai.next) return c;
		p.ai.next = now + L.react * (.7 + rnd(s) * .8);
		const double e = s.teams[p.team].energy; const EJurus sj = slotOf(p, ESlot::Shoot), kj = slotOf(p, ESlot::Skill), tj = slotOf(p, ESlot::Through); const bool central = std::abs(p.z) < 6.2; const double r = rnd(s); FAction a;
		if (sj != EJurus::None && e >= Jurus(sj).cost && gd < 11.5 && gd > 4 && central && nd > (S.shoot > 90 ? 1.35 : 1.8) && r < L.jurus * (S.shoot > 90 ? .95 : .4)) { a.t = EAct::Shoot; a.jurus = true; plan(p, now, EHold::Shoot, ChargeGold + .06, a); return c; }
		if (gd < 5.4 && central ? r < .9 : gd < 9.5 && central && r < .16 + S.shoot / 420) { const double dur = (.25 + rnd(s) * .5) * ChargeFull; a.t = EAct::Shoot; a.mode = rnd(s) < S.dribble / 260 ? EMode::Finesse : EMode::Normal; plan(p, now, EHold::Shoot, dur, a); return c; }
		if (mate)
		{
			const double mOpen = openness(s, *mate, true), ahead = (mate->x - p.x) * dir; bool blocked = false; for (const FPlayer* o : of) if (segDist(p.x, p.z, mate->x, mate->z, o->x, o->z) < .8) blocked = true;
			if ((nd < 2 && mOpen > 1.8 && !blocked && r < .75) || (ahead > 1.5 && mOpen > 2.6 && !blocked && r < .22 + S.pass / 500))
			{
				if (tj != EJurus::None && e >= Jurus(tj).cost && ahead > 1 && rnd(s) < L.jurus) { a.t = EAct::Through; a.jurus = true; plan(p, now, EHold::Through, ChargeGold + .05, a); }
				else if (ahead > 0 && std::abs(mate->x) < Pitch.hw - 5 && rnd(s) < .4) { a.t = EAct::Through; plan(p, now, EHold::Through, .12, a); }
				else { a.t = EAct::Pass; plan(p, now, EHold::Pass, .08, a); }
				return c;
			}
		}
		if (nd < 1.7 && p.stamina > 30 && r < .25 + S.dribble / 220)
		{
			const double sd = (p.z - no->z) >= 0 ? 1 : -1; const bool j = kj != EJurus::None && e >= Jurus(kj).cost + 15 && rnd(s) < L.jurus * .5; c.act.t = EAct::Skill; c.act.dx = dir * .75; c.act.dz = sd * .66; c.act.jurus = j;
		}
		return c;
	}
	p.ai.plan.on = false; const double odd = (p.id % 3) % 2 ? 1 : -1;
	if (owner && owner->team == p.team)
	{
		const double wob = std::sin(now * .9 + (p.id % 3) * 2) * 1.1;
		if (owner->role == ERole::Keeper) { go(c, p, -dir * 12 + dir * (p.id % 3) * 7, odd * 8.2 + wob, .5, 3); return c; }
		const double tz = owner->z > 0 ? -6.5 : 6.5; go(c, p, clampd(owner->x + dir * (6.2 + wob * .6), 4.5 - Pitch.hw, Pitch.hw - 4.5), tz + wob, .5, 3.5); return c;
	}
	if (!owner)
	{
		if (b.pass.on && b.pass.to == p.id) { const FMeet m = meet(s, p); go(c, p, m.x, m.z, .05, 1.2); return c; }
		const FMeet mine = meet(s, p); const bool first = !mate || meet(s, *mate).t >= mine.t - .02;
		if (first && !(b.shot.on && b.shot.team == p.team && std::abs(b.x) > Pitch.hw - 6)) { go(c, p, mine.x, mine.z, .05, 1); return c; }
		go(c, p, b.x - dir * 4, -sgn(orv(b.z, 1)) * 2.6, .6, 4); return c;
	}
	const int human = s.ctrl[p.team]; const FPlayer& tgt = *owner;
	const auto dist = [&](const FPlayer& q) { return hyp(q.x - tgt.x, q.z - tgt.z) + (q.id == human ? .8 : 0) - (q.ai.press ? .7 : 0); };
	p.ai.press = !mate || dist(*mate) >= dist(p);
	if (tgt.role == ERole::Keeper) { const FPlayer& mk = *of[p.ai.press ? 0 : 1]; go(c, p, mk.x - dir * 1.6, mk.z * .85, .5, 4); return c; }
	if (p.ai.press)
	{
		const double lead = .22, d = hyp(tgt.x - p.x, tgt.z - p.z); const bool goalside = (tgt.x - p.x) * dir > 0;
		go(c, p, tgt.x + tgt.vx * lead - dir * (d > 2.4 ? .9 : .2), tgt.z + tgt.vz * lead, .1, goalside ? 3.2 : 1.2); c.mx *= L.press; c.mz *= L.press;
		if (tgt.st == ESt::Windup && tgt.pending.on && tgt.pending.isShot && d < 3.2 && p.st == ESt::Move && now >= p.ai.next) { p.ai.next = now + .5; if (rnd(s) < L.tackle) c.act.t = EAct::Block; return c; }
		if (now >= p.ai.next && p.st == ESt::Move && d < 2.1)
		{
			p.ai.next = now + L.react * (1.1 + rnd(s));
			if (d < 1.35 && rnd(s) < L.tackle * (tgt.iframe > 0 ? .4 : 1)) c.act.t = EAct::Tackle; else if (d > 1.3 && !goalside && rnd(s) < L.tackle * .35) c.act.t = EAct::Slide;
		}
	}
	else { const FPlayer& mk = of[0]->id != tgt.id ? *of[0] : *of[1]; go(c, p, mk.x * .62 + (-gx) * .38, mk.z * .62, .4, 3.2); }
	return c;
}
FCommand aiCommand(FState& s, FPlayer& p) { const FCommand c; if (s.phase != EPhase::Play) return c; return p.role == ERole::Keeper ? keeperAi(s, p, c) : fieldAi(s, p, c); }
}
