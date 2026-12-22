#pragma once
#include "BolaSim.h"
#include <algorithm>
#include <cmath>
#include <limits>

namespace BolaSim
{
constexpr double kPi = 3.14159265358979323846;
inline double clampd(double v, double a, double b) { return v < a ? a : v > b ? b : v; }
inline double lerpd(double a, double b, double t) { return a + (b - a) * t; }
inline double sgn(double v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
/** JavaScript `v || d` untuk angka. */
inline double orv(double v, double d) { return v != 0 && !std::isnan(v) ? v : d; }
inline double hyp(double a, double b) { return std::hypot(a, b); }
inline double angDiff(double a, double b) { double d = std::fmod(b - a, kPi * 2); if (d > kPi) d -= kPi * 2; if (d < -kPi) d += kPi * 2; return d; }
/** mulberry32, identik dengan versi TypeScript. */
inline double rnd(FState& s)
{
	const uint32_t r = static_cast<uint32_t>(s.rng) + 0x6d2b79f5u; s.rng = static_cast<int32_t>(r); uint32_t t = r;
	t = (t ^ (t >> 15)) * (t | 1u); t ^= t + (t ^ (t >> 7)) * (t | 61u); return (t ^ (t >> 14)) / 4294967296.0;
}
inline const FStats& stats(const FPlayer& p) { return Char(p.chr).stats; }
inline EJurus slotOf(const FPlayer& p, ESlot k) { return Char(p.chr).jurus[static_cast<int>(k)]; }

struct FCross { bool ok = false; double t = 0, z = 0, y = 0; };
double launch(FBall& b, double tx, double ty, double tz, double speed, double curve);
void roll(FBall& b, double tx, double tz, double arrive);
FCross crossing(const FBall& b, double px, bool knowCurve = true);
void stepBall(FState& s, FEvents& ev);

struct FLevel { double react, press, tackle, aim, jurus, save; };
struct FMeet { double x, z, t; };
const FLevel& levelOf(const FState& s, int team);
FMeet meet(const FState& s, const FPlayer& p);
FCommand aiCommand(FState& s, FPlayer& p);
double segDist(double ax, double az, double bx, double bz, double px, double pz);
}
