#include "BolaSimInternal.h"

namespace BolaSim
{
static constexpr double kRoll = 2.6;
double launch(FBall& b, double tx, double ty, double tz, double speed, double curve)
{
	const double dx = tx - b.x, dz = tz - b.z, d = std::max(.01, hyp(dx, dz)), t = d / speed, ux = dx / d, uz = dz / d;
	b.ax = -uz * curve; b.az = ux * curve; b.aT = curve != 0 ? t : 0;
	b.vx = ux * speed - b.ax * t / 2; b.vz = uz * speed - b.az * t / 2; b.vy = (ty - b.y + .5 * Grav * t * t) / t; b.owner = -1; return t;
}
void roll(FBall& b, double tx, double tz, double arrive)
{
	const double dx = tx - b.x, dz = tz - b.z, d = std::max(.01, hyp(dx, dz)), v = clampd(std::sqrt(arrive * arrive + 2 * kRoll * d), 7, 19);
	b.vx = dx / d * v; b.vz = dz / d * v; b.vy = 0; b.y = BallR; b.ax = b.az = b.aT = 0; b.owner = -1;
}
FCross crossing(const FBall& b, double px, bool knowCurve)
{
	FCross r; if (std::abs(b.vx) < .5) return r;
	double t = (px - b.x) / b.vx; if (t < 0) return r;
	if (b.aT > 0 && b.ax != 0) { const double q = b.vx * b.vx + 2 * b.ax * (px - b.x); if (q > 0) { const double k = (-b.vx + sgn(b.vx) * std::sqrt(q)) / b.ax; if (k > 0) t = k; } }
	if (t > 2.2) return r;
	r.z = b.z + b.vz * t + (knowCurve && b.aT > 0 ? .5 * b.az * t * t : 0);
	double y = b.y + b.vy * t - .5 * Grav * t * t; if (b.y < .3 && std::abs(b.vy) < 1) y = BallR;
	r.ok = true; r.t = t; r.y = std::max(BallR, y); return r;
}
void stepBall(FState& s, FEvents& ev)
{
	FBall& b = s.ball; const double dt = Tick;
	if (b.shot.on) b.shot.age += dt;
	if (b.pass.on) b.pass.ghost = std::max(0., b.pass.ghost - dt);
	if (b.owner >= 0) return;
	if (b.aT > 0) { b.vx += b.ax * dt; b.vz += b.az * dt; b.aT -= dt; }
	b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - .5 * Grav * dt * dt;
	if (b.y > BallR + .001 || b.vy > 0) b.vy -= Grav * dt;
	if (b.y <= BallR)
	{
		b.y = BallR;
		if (b.vy < -1.6) { FEvent e{ EEv::Bounce }; e.power = -b.vy; ev.push_back(e); b.vy *= -.52; const double k = b.shot.on ? .86 : .70; b.vx *= k; b.vz *= k; b.aT = 0; }
		else { b.vy = 0; const double v = hyp(b.vx, b.vz); if (v > 0 && b.aT <= 0) { const double k = std::max(0., v - (kRoll + v * .05) * dt) / v; b.vx *= k; b.vz *= k; } }
	}
	if (std::abs(b.z) > Pitch.wallZ && sgn(b.vz) == sgn(b.z)) { b.z = sgn(b.z) * Pitch.wallZ; if (std::abs(b.vz) > 2) ev.push_back(FEvent{ EEv::Wall }); b.vz *= -.55; b.vx *= .8; b.aT = 0; b.shot.on = false; }
	if (std::abs(b.x) > Pitch.wallX + 1.6) { b.vx *= -.2; b.x = sgn(b.x) * (Pitch.wallX + 1.6); b.vz *= .4; }
}
}
