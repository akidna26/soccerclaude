#include "BolaView.h"
#include <algorithm>
#include <cmath>

namespace BolaView
{
using namespace BolaSim;
static constexpr double kPi = 3.14159265358979323846;
enum { Hips, Spine, Chest, Head, UaL, FaL, UaR, FaR, ThL, ShL, FtL, ThR, ShR, FtR, Tail };
const char* const BoneNames[NumBones] = { "hips", "spine", "chest", "head", "uaL", "faL", "uaR", "faR", "thL", "shL", "ftL", "thR", "shR", "ftR", "tail" };
const int BoneParent[NumBones] = { -1, 0, 1, 2, 2, 4, 2, 6, 0, 8, 9, 0, 11, 12, 3 };
static const FRigData kRigs[] = {
#include "BolaRigData.inl"
};
const FRigData& Rig(EChar c) { return kRigs[static_cast<int>(c)]; }

// ------------------------------------------------------------------ pose
static double ease(double t) { return t * t * (3 - 2 * t); }
static double cl(double t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
static double clampv(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
static double mix(double a, double b, double t) { return a + (b - a) * t; }
static double angd(double a, double b) { double d = std::fmod(b - a, kPi * 2); if (d > kPi) d -= kPi * 2; if (d < -kPi) d += kPi * 2; return d; }
struct FFoot { double z, y, p; };
static constexpr int kNum = sizeof(FPose) / sizeof(double);
static double* raw(FPose& p) { return &p.ox; }
static const double* raw(const FPose& p) { return &p.ox; }
static FPose basePose() { FPose p; p.hy = .775; p.srx = .06; p.lx = .10; p.ly = -.42; p.lz = .06; p.rx = -.10; p.ry = -.42; p.rz = .06; p.flx = .10; p.fly = .075; p.flz = .02; p.frx = -.10; p.fry = .075; p.frz = -.02; return p; }
static FPose mixPose(const FPose& a, const FPose& b, double t) { FPose p; for (int i = 0; i < kNum; i++) raw(p)[i] = mix(raw(a)[i], raw(b)[i], t); return p; }
#include "BolaPoses.inl"
/** Langkah mengikuti arah gerak sebenarnya: menyamping dan mundur tidak memakai langkah maju. */
static FPose steer(FPose p, double dir)
{
	const double s = std::sin(dir), c = std::cos(dir); double f = p.flz; p.flz = f * c; p.flx += f * s * .8; f = p.frz; p.frz = f * c; p.frx += f * s * .8;
	p.hry += clampv(std::atan2(s, std::abs(c)), -.5, .5) * .6; p.sry -= p.hry * .5; if (c < 0) { p.srx *= .3; p.fpl *= .4; p.fpr *= .4; } return p;
}
/** Kaki mengejar target dengan ketat; badan, lengan, dan kepala memakai pegas sehingga ada ayunan susulan. */
static void follow(FPose& cur, FPose& vel, const FPose& to, double dt, double rate, double snap)
{
	struct FSoft { double FPose::* m; double w, d; };
	static const FSoft soft[] = { { &FPose::tx, 15, .7 }, { &FPose::tz, 15, .62 }, { &FPose::srx, 24, .55 }, { &FPose::sry, 26, .6 }, { &FPose::srz, 20, .55 }, { &FPose::hrz, 22, .65 }, { &FPose::nrx, 19, .6 }, { &FPose::nry, 17, .7 }, { &FPose::nrz, 17, .6 }, { &FPose::lx, 28, .55 }, { &FPose::ly, 26, .5 }, { &FPose::lz, 30, .6 }, { &FPose::rx, 28, .55 }, { &FPose::ry, 26, .5 }, { &FPose::rz, 30, .6 } };
	const double k = 1 - std::exp(-dt * rate); const int n = std::max(1, static_cast<int>(std::ceil(dt / .01))); const double h = dt / n; const FPose old = cur;
	for (int i = 0; i < kNum; i++) raw(cur)[i] += (raw(to)[i] - raw(cur)[i]) * k;
	for (const FSoft& s : soft) { double c = old.*(s.m), v = vel.*(s.m); const double w = s.w * snap; for (int i = 0; i < n; i++) { v += ((to.*(s.m) - c) * w * w - v * 2 * s.d * w) * h; c += v * h; } cur.*(s.m) = c; vel.*(s.m) = v; }
}

// ------------------------------------------------------------------ kerangka
static FV3 operator+(FV3 a, FV3 b) { return { a.x + b.x, a.y + b.y, a.z + b.z }; }
static FV3 operator-(FV3 a, FV3 b) { return { a.x - b.x, a.y - b.y, a.z - b.z }; }
static FV3 operator*(FV3 a, double k) { return { a.x * k, a.y * k, a.z * k }; }
static double dot(FV3 a, FV3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static FV3 cross(FV3 a, FV3 b) { return { a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x }; }
static double len(FV3 a) { return std::sqrt(dot(a, a)); }
static FV3 norm(FV3 a) { const double l = len(a); return l > 0 ? a * (1 / l) : a; }
static FQ4 operator*(FQ4 a, FQ4 b) { return { a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }; }
static FQ4 inv(FQ4 q) { return { -q.x, -q.y, -q.z, q.w }; }
static FV3 rot(FQ4 q, FV3 v) { const FV3 u{ q.x, q.y, q.z }, t = cross(u, v) * 2; return v + t * q.w + cross(u, t); }
static FQ4 qx(double a) { return { std::sin(a / 2), 0, 0, std::cos(a / 2) }; }
static FQ4 qy(double a) { return { 0, std::sin(a / 2), 0, std::cos(a / 2) }; }
static FQ4 qz(double a) { return { 0, 0, std::sin(a / 2), std::cos(a / 2) }; }
static FQ4 yxz(double x, double y, double z) { return qy(y) * qx(x) * qz(z); }
static FQ4 basis(FV3 a, FV3 b, FV3 c)
{
	const double t = a.x + b.y + c.z; FQ4 q;
	if (t > 0) { const double s = .5 / std::sqrt(t + 1); q = { (b.z - c.y) * s, (c.x - a.z) * s, (a.y - b.x) * s, .25 / s }; }
	else if (a.x > b.y && a.x > c.z) { const double s = 2 * std::sqrt(1 + a.x - b.y - c.z); q = { .25 * s, (b.x + a.y) / s, (c.x + a.z) / s, (b.z - c.y) / s }; }
	else if (b.y > c.z) { const double s = 2 * std::sqrt(1 + b.y - a.x - c.z); q = { (b.x + a.y) / s, .25 * s, (c.y + b.z) / s, (c.x - a.z) / s }; }
	else { const double s = 2 * std::sqrt(1 + c.z - a.x - b.y); q = { (c.x + a.z) / s, (c.y + b.z) / s, .25 * s, (a.y - b.x) / s }; }
	return q;
}
static FQ4 frame(FV3 dir, FV3 bend) { FV3 t = bend - dir * dot(bend, dir); if (dot(t, t) < 1e-6) t = FV3{ .01, 0, 1 } - dir * dir.z; t = norm(t); return basis(dir, t, cross(dir, t)); }
/** IK dua ruas: tulang a dan f mengarah supaya ujungnya sampai ke target. */
static void ik(const FRigData& R, FBones& B, int a, int f, FV3 end, FV3 restBend, FV3 target, FV3 pole)
{
	const FV3 A = R.rest[a], K = R.rest[f]; const double l1 = len(K - A), l2 = len(end - K); FV3 D = target - B.p[a]; double d = len(D); if (d < .06) { D = { 0, -.06, 0 }; d = .06; } D = D * (1 / d); d = std::min(d, (l1 + l2) * .998);
	const double c = clampv((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = std::sqrt(1 - c * c); const FV3 bend = norm(pole - D * dot(pole, D)), u = D * c + bend * s, knee = u * l1, v = norm(D * d - knee);
	B.q[a] = frame(u, bend) * inv(frame(norm(K - A), restBend)); B.q[f] = frame(v, bend) * inv(frame(norm(end - K), restBend)); B.p[f] = B.p[a] + rot(B.q[a], K - A);
}
void FActor::Reset(const FPlayer& p) { *this = FActor(); R = &Rig(p.chr); Pose = basePose(); X = Px = p.x; Z = Pz = p.z; Yaw = RootYaw = p.face; Phase = p.id * 1.3; Apply(1. / 60); }
void FActor::Kick(bool isShot, bool lob, double power) { Kt = 0; Kb = isShot ? .65 + .35 * power : lob ? .5 : .22; Kd = isShot ? .66 : .46; }
void FActor::Apply(double dt)
{
	const FPose& p = Pose; FBones& B = Bones; const FV3* r = R->rest; const auto child = [&](int b, FQ4 local) { const int q = BoneParent[b]; B.p[b] = B.p[q] + rot(B.q[q], r[b] - r[q]); B.q[b] = B.q[q] * local; };
	B.p[Hips] = { p.hx, p.hy, p.hz }; B.q[Hips] = yxz(p.hrx, p.hry, p.hrz); child(Spine, yxz(p.srx, p.sry, p.srz)); child(Chest, yxz(p.srx * .7, p.sry * 1.1, p.srz * .8)); child(Head, yxz(p.nrx, p.nry, p.nrz));
	const FQ4 cq = B.q[Chest], hq = B.q[Hips]; const FV3 back{ 0, 0, -1 }, fwd{ 0, 0, 1 };
	const auto arm = [&](int a, int f, FV3 wrist, FV3 t, double side, double el) { child(a, FQ4()); ik(*R, B, a, f, wrist, back, B.p[a] + rot(cq, t), rot(cq, { side * (.35 + el), -.25 + el * .4, -1 })); };
	arm(UaL, FaL, R->wrist[0], { p.lx, p.ly, p.lz }, 1, p.el); arm(UaR, FaR, R->wrist[1], { p.rx, p.ry, p.rz }, -1, p.er);
	const auto leg = [&](int a, int f, int ft, FV3 t, double side, double pitch) { child(a, FQ4()); ik(*R, B, a, f, r[ft], fwd, t, { side * .18 + std::sin(p.hry) * .6, .15, 1 }); B.p[ft] = B.p[f] + rot(B.q[f], r[ft] - r[f]); B.q[ft] = yxz(pitch, p.hry * .6 + side * .12, 0); };
	leg(ThL, ShL, FtL, { p.flx, p.fly, p.flz }, 1, p.fpl); leg(ThR, ShR, FtR, { p.frx, p.fry, p.frz }, -1, p.fpr); (void)hq;
	// kuncir berayun
	const double cy = std::cos(RootYaw), sy = std::sin(RootYaw), mx = X - Px, mz = Z - Pz, keep = mx * mx + mz * mz > .5 ? 0. : 1., vx = (mx * cy - mz * sy) * keep, vz = (mx * sy + mz * cy) * keep, d = dt > 0 ? std::min(dt, .033) : .016; Px = X; Pz = Z;
	const double want = std::min(1.2, .1 + vz / d * .11 + std::max(0., -p.hy + .78) * 2); TailVx += ((want - TailX) * 90 - TailVx * 9) * d; TailX += TailVx * d; TailVz += ((-vx / d * .12 + p.hry * .4 - TailZ) * 90 - TailVz * 8) * d; TailZ += TailVz * d; child(Tail, qx(clampv(TailX, -.4, 1.5)) * qz(clampv(TailZ, -.9, .9)));
	const FV3 o{ p.ox, p.oy, p.oz }; const FQ4 tilt = qx(p.tx) * qz(p.tz); for (int i = 0; i < NumBones; i++) { B.p[i] = o + rot(tilt, B.p[i]); B.q[i] = tilt * B.q[i]; }
}
void FActor::Update(const FState& s, const FPlayer& p, double x, double z, double sdt, double time)
{
	const double H = R->height, d = hypot(x - X, z - Z), v = sdt > 0 ? std::min(12., d / sdt) : 0; X = x; Z = z; if (d < 1) Phase += d * (v > 5 ? 1.95 : 2.5) / H;
	const double turn = angd(Yaw, p.face); Yaw += turn * (1 - std::exp(-sdt * 20)); RootYaw = Yaw; FPose P; double rate = 22, snap = 1; const double t = time + p.id * 1.7, u = p.dur > 0 ? p.t / p.dur : 0;
	const double rk = 1 - std::exp(-sdt * 6.5); Svx += (p.vx - Svx) * rk; Svz += (p.vz - Svz) * rk; const double sy = std::sin(Yaw), cy = std::cos(Yaw), dvx = p.vx - Svx, dvz = p.vz - Svz, af = dvx * sy + dvz * cy, as = dvx * cy - dvz * sy, vf = p.vx * sy + p.vz * cy, vs = p.vx * cy - p.vz * sy;
	const auto loco = [&] { return v > .5 ? steer(run(Phase, v, turn * 2.2, v > 5.6), std::atan2(vs, vf)) : p.role == ERole::Keeper && std::abs(s.ball.x - p.x) < 15 ? idle(t, true) : s.phase == EPhase::Play ? alert(t) : idle(t); };
	if (Kt < Kd) Kt += sdt; bool free = false; const double side = p.diveDir * (p.team == 0 ? -1 : 1); const int win = s.scorer >= 0 && s.phase == EPhase::Goal ? (s.ball.x > 0 ? 0 : 1) : -1; const bool jur = p.pending.on && p.pending.jurus != EJurus::None;
	if (s.phase == EPhase::Goal && s.phaseT > .5) { P = p.team == win ? cheer(t, p.id) : mourn(t); rate = 12; if (p.team == win) RootYaw = .3 * (p.id % 3 - 1); }
	else switch (p.st)
	{
	case ESt::Windup: P = jur ? charge(t, std::min(1., u + .3)) : kick(1, 0, p.pending.on && p.pending.isShot ? .6 : .15); rate = jur ? 18 : 34; break;
	case ESt::Kick: P = loco(); free = true; break;
	case ESt::Tackle: P = lunge(u); break;
	case ESt::Slide: P = slide(p.t); break;
	case ESt::Stumble: P = stumble(u); break;
	case ESt::Fall: P = p.role == ERole::Keeper && p.diveDir != 0 && p.dur < .6 ? dive(1, side, 0, true) : fall(p.t); rate = p.t > .3 ? 10 : 20; break;
	case ESt::Dive: P = dive(p.t, side, std::min(1., p.diveY / 1.6), false); rate = 30; break;
	case ESt::Wall: P = wall(p.t); break;
	case ESt::Block: P = block(p.t); rate = 30; break;
	case ESt::Hold: P = p.t < 0 ? dive(1, side, 0, true) : hold(t, v, Phase); rate = 14; break;
	case ESt::Skill: P = run(Phase, 7, std::sin(p.t * 20) * 2, true); P.hrz = .22; P.srz = -.3; break;
	default:
		if (p.charge > .12 && p.holdKind == EHold::Shoot) { P = run(Phase, v, 0, false); const FPose w = charge(t, std::min(1., p.charge)); const double k = std::min(.75, p.charge); for (double FPose::* m : { &FPose::lx, &FPose::ly, &FPose::lz, &FPose::rx, &FPose::ry, &FPose::rz, &FPose::srx, &FPose::sry }) P.*m = mix(P.*m, w.*m, k); }
		else P = loco();
		rate = v > 1 ? 34 : 12; free = true;
	}
	if (free)
	{
		if (Kt < Kd) { const double u2 = Kt / Kd, w = u2 < .32 ? 1 : 1 - (u2 - .32) / .68; P = mixPose(P, kick(1, .30 + .42 * std::min(1., u2 / .24), Kb), w * w * (3 - 2 * w)); rate = 46; snap = 1.5; }
		P.tx += clampv(af * .062, -.30, .26); P.tz += clampv(-as * .070, -.30, .30); P.hy -= std::min(.09, hypot(af, as) * .020);
		if (af < -1.4 && v < 4) { const double b = std::min(1., (-af - 1.4) / 2); P.flz += .16 * b; P.frz -= .08 * b; P.lx += .10 * b; P.rx -= .10 * b; P.ly += .10 * b; P.ry += .10 * b; }
		if (s.phase != EPhase::Goal) { const double look = clampv(angd(Yaw, std::atan2(s.ball.x - x, s.ball.z - z)), -1, 1); if (hypot(s.ball.x - x, s.ball.z - z) > .8) { P.nry += look * .62; P.sry += look * .16; } else P.nrx += .22; }
	}
	else { snap = 1.5; if (p.st != ESt::Windup) Kt = Kd; }
	follow(Pose, Vel, P, sdt, rate, snap); Apply(sdt > 0 ? sdt : .001);
}
}
