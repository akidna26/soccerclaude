#include "BolaView.h"
#include <algorithm>
#include <cmath>

namespace BolaView
{
using namespace BolaSim;
static double clampv(double v, double a, double b) { return v < a ? a : v > b ? b : v; }

// ------------------------------------------------------------------ kamera
void FCamera::Set(ECam m, FV3 subject, double dir) { Mode = m; T = 0; Dir = dir; Subject = subject; if (m != ECam::Match && m != ECam::Goal) Snap = m == ECam::Windup || m == ECam::Intro; }
void FCamera::Update(double dt, FV3 ball, double bvx, bool hasMe, double meX, double aspect)
{
	T += dt; double rate = 5, f = 30; const double wide = clampv((aspect - 1.6) / .6, 0, 1), base = aspect < 1 ? 42 : aspect < 1.45 ? 34 : 28 - wide * 4, half = std::tan(base * 3.14159265358979323846 / 360) * aspect * 21, lim = std::max(3., Pitch.hw + 3 - half);
	const double fx = ball.x * .86 + std::max(0., ball.x - 7) * .55 + (hasMe ? meX * .14 : 0) + clampv(bvx * .16, -1.8, 1.8); Fx += (fx - Fx) * std::min(1., dt * 3.2); const double cx = clampv(Fx, -lim, lim + half * .5), bz = clampv(ball.z, -10, 10); FV3 mp = Pos, ml = Look; const FV3& s = Subject;
	if (Mode == ECam::Match || (Calm && Mode != ECam::Intro)) { double q = (bz + 1) / 9; q = q < 0 ? 0 : q > 1 ? 1 : q; const double far = 1 - q * q * (3 - 2 * q); mp = { cx * .95, 8.3 - far * .8, 19.4 + bz * .5 }; ml = { cx, .45, -1.1 + bz * .66 - far * 1.9 }; f = base; }
	else if (Mode == ECam::Windup) { const double k = std::min(1., T / .8); mp = { s.x + Dir * (3.3 - k * .3), .72 + k * .08, s.z + 1.9 - k * .25 }; ml = { s.x + Dir * .1, .72, s.z - .1 }; f = 36 - k * 3; rate = 60; }
	else if (Mode == ECam::Track) { mp = { ball.x - Dir * 4.6, 2.5, ball.z + 5.4 }; ml = { ball.x + Dir * 2.6, .85, ball.z * .7 }; f = 38; rate = 7; }
	else if (Mode == ECam::Goal) { const double a = .35 + T * .16; mp = { s.x - Dir * std::sin(a) * 3.6, 1.35, s.z + std::cos(a) * 4.4 }; ml = { s.x, 1.05, s.z }; f = 32; rate = 4.5; }
	else { const double k = std::min(1., T / 1.5), e = 1 - std::pow(1 - k, 3); mp = { -7 + 7 * e, 3.2 + 5.1 * e, 15.5 + 3.9 * e }; ml = { 1 - e, 2.3 - 1.85 * e, -3 + 2.05 * e }; f = 38 + (base - 38) * e; rate = 60; if (k >= 1) Mode = ECam::Match; }
	mp.x = clampv(mp.x, -25, 25); mp.z = std::min(mp.z, 25.); const double q = Snap ? 1 : 1 - std::exp(-dt * rate); Snap = false;
	Pos = { Pos.x + (mp.x - Pos.x) * q, Pos.y + (mp.y - Pos.y) * q, Pos.z + (mp.z - Pos.z) * q }; Look = { Look.x + (ml.x - Look.x) * q, Look.y + (ml.y - Look.y) * q, Look.z + (ml.z - Look.z) * q }; Fov += (f - Fov) * q;
}

// ------------------------------------------------------------------ tombol
static constexpr double kFlick = 26, kSkillHold = 320;
static bool atkCtx(const FState& s) { const ECtx c = ContextOf(s, 0); return c == ECtx::Attack || c == ECtx::Keeper; }
void FInput::Reset() { for (FPress& p : Btn) p = FPress(); Q.clear(); SmartKind = EHold::None; Chase = 0; }
bool FInput::Ready(const FState& s, ESlot k) const
{
	const FPlayer* p = Me(s); if (k == ESlot::Save) for (const FPlayer& q : s.players) if (q.team == 0 && q.role == ERole::Keeper) p = &q;
	if (!p) return false; const EJurus j = Char(p->chr).jurus[static_cast<int>(k)]; return j != EJurus::None && s.teams[0].energy >= Jurus(j).cost;
}
void FInput::Queue(EAct t) { FAction a; a.t = t; Q.push_back(a); }
void FInput::Press(const FState& s, EBtn b, double now)
{
	FPress& d = Btn[static_cast<int>(b)]; if (d.on) return; const bool atk = atkCtx(s); d = FPress(); d.on = true; d.atk = atk; d.at = now; if (b == EBtn::Sprint) return;
	if (atk && b != EBtn::Pass && Now - Flip < 14) { d.dead = true; return; } // bola baru direbut: ketukan yang terlambat jangan jadi tembakan
	if (atk) { if (b == EBtn::Skill && !Ready(s, ESlot::Skill)) { d.dead = true; Dodge(s, false); } return; }
	d.dead = true; if (b == EBtn::Pass) Queue(EAct::Switch); if (b == EBtn::Through) Queue(EAct::Slide); if (b == EBtn::Skill) Queue(EAct::Block);
	if (b == EBtn::Shoot) { const FPlayer* me = Me(s); Chase = now + 450; if (me && std::hypot(s.ball.x - me->x, s.ball.z - me->z) < 1.9) Queue(EAct::Tackle); }
}
void FInput::Drag(EBtn b, double dx, double dy) { FPress& p = Btn[static_cast<int>(b)]; if (p.on) { p.dx = dx; p.dy = dy; } }
void FInput::Dodge(const FState& s, bool jurus) { const FPlayer* me = Me(s); if (!me) return; const bool m = std::hypot(Mx, Mz) > .2; FAction a; a.t = EAct::Skill; a.dx = m ? Mx : std::sin(me->face); a.dz = m ? Mz : std::cos(me->face); a.jurus = jurus; Q.push_back(a); }
FInput::EGest FInput::Gesture(const FPress& p) const { if (std::hypot(p.dx, p.dy) < kFlick) return EGest::None; return std::abs(p.dy) > std::abs(p.dx) * .8 ? p.dy < 0 ? EGest::Up : EGest::Down : EGest::Side; }
void FInput::Release(const FState& s, EBtn b, bool cancel)
{
	FPress& d = Btn[static_cast<int>(b)]; if (!d.on) return; const FPress p = d; const EGest g = Gesture(p); d.on = false;
	if (p.dead || cancel || b == EBtn::Sprint) return; if (b == EBtn::Skill) Dodge(s, false); else Fire(s, b, g);
}
void FInput::Fire(const FState& s, EBtn b, EGest g)
{
	const FPlayer* me = Me(s); if (!me) return; const EHold kind = b == EBtn::Shoot ? EHold::Shoot : b == EBtn::Pass ? EHold::Pass : EHold::Through; const bool gold = me->charge >= ChargeGold && me->holdKind == kind; FAction a;
	if (b == EBtn::Shoot) { if (g == EGest::Side) a.t = EAct::Fake; else { a.t = EAct::Shoot; a.mode = g == EGest::Up ? EMode::Chip : g == EGest::Down ? EMode::Finesse : EMode::Normal; a.jurus = gold && g == EGest::None; } }
	if (b == EBtn::Pass) { a.t = EAct::Pass; a.lob = g == EGest::Up; a.go = g == EGest::Down; }
	if (b == EBtn::Through) { a.t = EAct::Through; a.lob = g == EGest::Up; a.jurus = gold && g == EGest::None; }
	Q.push_back(a);
}
void FInput::Smart(const FState& s)
{
	const FPlayer* me = Me(s); if (!me) return; if (ContextOf(s, 0) == ECtx::Save) { if (Ready(s, ESlot::Save)) Queue(EAct::Save); return; } if (s.ball.owner != me->id || me->st == ESt::Hold) return;
	const bool far = std::hypot(Pitch.hw - me->x, me->z) > 11.5; const ESlot order[2][3] = { { ESlot::Shoot, ESlot::Through, ESlot::Skill }, { ESlot::Skill, ESlot::Through, ESlot::Shoot } };
	for (const ESlot k : order[far ? 1 : 0]) if (Ready(s, k)) { if (k == ESlot::Skill) Dodge(s, true); else SmartKind = k == ESlot::Shoot ? EHold::Shoot : EHold::Through; return; }
}
FCommand FInput::Command(const FState& s, double x, double z, bool second, double now)
{
	const double m = std::hypot(x, z); if (m > 1) { x /= m; z /= m; } Mx = x; Mz = z; const int cx = static_cast<int>(ContextOf(s, 0)); Now++;
	if (cx != Was) { if (Was == static_cast<int>(ECtx::Defend) || Was == static_cast<int>(ECtx::Save)) Flip = Now; Was = cx; }
	const FPlayer* me = Me(s); const bool own = me && s.ball.owner == me->id; EHold hold = EHold::None;
	const EBtn holds[] = { EBtn::Shoot, EBtn::Through, EBtn::Pass }; const EHold kinds[] = { EHold::Shoot, EHold::Through, EHold::Pass };
	for (int i = 0; i < 3; i++) { FPress& p = Btn[static_cast<int>(holds[i])]; if (!p.on || p.dead) continue; if (!own) { if (s.phase == EPhase::Play && s.ball.owner >= 0) p.dead = true; continue; } hold = kinds[i]; if (me->charge >= ChargeAuto) { p.dead = true; Fire(s, holds[i], Gesture(p)); } }
	{ FPress& p = Btn[static_cast<int>(EBtn::Skill)]; if (p.on && !p.dead && now - p.at > kSkillHold) { p.dead = true; if (own) Dodge(s, Ready(s, ESlot::Skill)); } }
	if (SmartKind != EHold::None) { if (!own) SmartKind = EHold::None; else { hold = SmartKind; if (me->charge >= ChargeGold + .03 && me->holdKind == hold) { FAction a; a.t = hold == EHold::Shoot ? EAct::Shoot : EAct::Through; a.jurus = true; Q.push_back(a); SmartKind = EHold::None; } } }
	FCommand c; if (!Q.empty()) { c.act = Q.front(); Q.pop_front(); } const FPress& sh = Btn[static_cast<int>(EBtn::Shoot)]; c.mx = x; c.mz = z; c.sprint = IsDown(EBtn::Sprint); c.hold = c.act.t != EAct::None ? EHold::None : hold; c.press = !own && ((sh.on && !sh.atk) || now < Chase); c.second = second; return c;
}

// ------------------------------------------------------------------ jalannya laga
void FShow::Start(const FConfig& cfg)
{
	S = CreateMatch(cfg); Input.Reset(); Active = true; Paused = false; Acc = 0; Slow = 1; SlowT = 0; GoalCam = EndCine = -1; BannerT = CutT = 0; TrailJurus = EJurus::None;
	for (int i = 0; i < 6; i++) { Actors[i].Reset(S.players[i]); PrevP[i][0] = S.players[i].x; PrevP[i][1] = S.players[i].z; } PrevBall[0] = S.ball.x; PrevBall[1] = S.ball.y; PrevBall[2] = S.ball.z; Ball = { S.ball.x, S.ball.y, S.ball.z }; Cam.Set(ECam::Intro);
}
bool FShow::CanGold(const FPlayer& p) const { if (p.holdKind != EHold::Shoot && p.holdKind != EHold::Through) return false; const EJurus j = Char(p.chr).jurus[p.holdKind == EHold::Shoot ? 0 : 1]; return j != EJurus::None && S.teams[p.team].energy >= Jurus(j).cost; }
void FShow::ToMatch(double delay) { if (delay > 0) { EndCine = delay; return; } EndCine = -1; if (Cam.Mode == ECam::Track || Cam.Mode == ECam::Windup) Cam.Set(ECam::Match); Slow = 1; SlowT = 0; }
void FShow::Handle(const FEvents& ev)
{
	const auto say = [&](const char* a, const char* b, double t) { Banner = a; BannerSub = b; BannerT = t; };
	for (const FEvent& e : ev)
	{
		const FPlayer* p = e.by >= 0 ? &S.players[e.by] : nullptr; const auto at = [&](const FPlayer& q) { return FV3{ q.x, 0, q.z }; }; const auto dir = [](const FPlayer& q) { return DirOf(q.team); };
		const bool shootJ = e.jurus == EJurus::Halilintar || e.jurus == EJurus::Pisang || e.jurus == EJurus::Roket;
		switch (e.e)
		{
		case EEv::Kickoff: TrailJurus = EJurus::None; Slow = 1; SlowT = 0; GoalCam = EndCine = -1; if (Cam.Mode != ECam::Intro) Cam.Set(ECam::Match); break;
		case EEv::Kick: if (p) Actors[e.by].Kick(e.isShot, e.flag, e.power); break;
		case EEv::JurusStart: CutJurus = e.jurus; CutBy = e.by; CutT = 1.1; if (shootJ && p) { Cam.Set(ECam::Windup, at(*p), dir(*p)); Slow = .42; SlowT = 1.1; } break;
		case EEv::Jurus: if (shootJ && p) { TrailJurus = e.jurus; Cam.Set(ECam::Track, at(*p), dir(*p)); Slow = p->team == 0 ? .5 : .36; SlowT = 1.6; } else if (e.jurus == EJurus::Siluman) TrailJurus = e.jurus; break;
		case EEv::Trap: case EEv::Intercept: TrailJurus = EJurus::None; break;
		case EEv::Catch: case EEv::Deflect: TrailJurus = EJurus::None; ToMatch(.35); break;
		case EEv::TackleWin: ToMatch(0); break;
		case EEv::Golden: say("GOL EMAS!", "Seri. Siapa cetak gol duluan, menang.", 2.4); break;
		case EEv::Goal: say("GOOOL!", p ? Char(p->chr).name : "", 2.6); Slow = .35; SlowT = .35; GoalCam = .75; break;
		case EEv::Out: TrailJurus = EJurus::None; ToMatch(.3); break;
		case EEv::End: TrailJurus = EJurus::None; Slow = 1; SlowT = 0; GoalCam = EndCine = -1; Cam.Set(ECam::Match); break;
		default: break;
		}
	}
}
void FShow::Advance(double dt, double now, double stickX, double stickZ, bool second, double aspect)
{
	if (!Active) return; dt = clampv(dt, 0, .1); const double rdt = Paused ? 0 : dt, sdt = rdt * Slow;
	if (!Paused)
	{
		Acc += sdt; while (Acc >= Tick) { Acc -= Tick; PrevBall[0] = S.ball.x; PrevBall[1] = S.ball.y; PrevBall[2] = S.ball.z; for (int i = 0; i < 6; i++) { PrevP[i][0] = S.players[i].x; PrevP[i][1] = S.players[i].z; } if (S.ctrl[0] >= 0) { const FCommand c = Input.Command(S, stickX, stickZ, second, now); Handle(Step(S, &c)); } else Handle(Step(S, nullptr)); }
		if (SlowT > 0) { SlowT -= dt; if (SlowT <= 0) { Slow = 1; if (Cam.Mode == ECam::Track) Cam.Set(ECam::Match); } }
		if (EndCine > 0) { EndCine -= dt; if (EndCine <= 0) ToMatch(0); } BannerT = std::max(0., BannerT - dt); CutT = std::max(0., CutT - dt);
		if (GoalCam > 0) { GoalCam -= dt; if (GoalCam <= 0 && S.phase == EPhase::Goal && !Cam.Calm) { const int team = S.ball.x > 0 ? 0 : 1; int h = S.scorer; if (h < 0 || S.players[h].team != team) for (const FPlayer& q : S.players) if (q.team == team && q.role == ERole::Field) { h = q.id; break; } Cam.Set(ECam::Goal, { S.players[h].x, 0, S.players[h].z }, DirOf(team)); } }
	}
	const double a = Acc / Tick; Time += sdt; const auto lerp = [&](double p, double q) { return p + (q - p) * a; }; for (int i = 0; i < 6; i++) Actors[i].Update(S, S.players[i], lerp(PrevP[i][0], S.players[i].x), lerp(PrevP[i][1], S.players[i].z), sdt, Time);
	const FBall& b = S.ball; const FPlayer* o = b.owner >= 0 ? &S.players[b.owner] : nullptr; double push = 0; if (o && o->st == ESt::Move) { const double ph = Actors[o->id].Phase / 6.28318530717958648; push = (std::sin(3.14159265358979 * std::pow(ph - std::floor(ph), .6)) - .3) * std::min(.5, .075 * std::hypot(o->vx, o->vz)); }
	const FV3 nb{ lerp(PrevBall[0], b.x) + (o ? std::sin(o->face) * push : 0), lerp(PrevBall[1], b.y) + .02, lerp(PrevBall[2], b.z) + (o ? std::cos(o->face) * push : 0) };
	const double dx = nb.x - Ball.x, dz = nb.z - Ball.z, dd = std::hypot(dx, dz); if (dd > .0005 && dd < 2 && !(o && o->st == ESt::Hold))
	{
		const double h = dd / .34, sn = std::sin(h); const FQ4 r{ dz / dd * sn, 0, -dx / dd * sn, std::cos(h) }, q = BallRot; FQ4 n{ r.x * q.w + r.w * q.x + r.y * q.z - r.z * q.y, r.y * q.w + r.w * q.y + r.z * q.x - r.x * q.z, r.z * q.w + r.w * q.z + r.x * q.y - r.y * q.x, r.w * q.w - r.x * q.x - r.y * q.y - r.z * q.z };
		const double k = 1 / std::sqrt(n.x * n.x + n.y * n.y + n.z * n.z + n.w * n.w); BallRot = { n.x * k, n.y * k, n.z * k, n.w * k };
	}
	Ball = nb; if (Cam.Mode == ECam::Windup && o) Cam.Subject = { o->x, 0, o->z }; const bool me = S.ctrl[0] >= 0; Cam.Update(rdt, nb, b.vx, me, me ? Actors[S.ctrl[0]].X : 0, aspect);
}
}
