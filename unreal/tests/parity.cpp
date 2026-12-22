// Tiap tick: muat keadaan versi web, jalankan satu langkah C++, bandingkan hasilnya. parity <berkas...>
#include "../BolaSore/Source/BolaSore/Sim/BolaSim.h"
#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>
using namespace BolaSim;
struct IO { std::vector<double> v; size_t i = 0; bool rd = true; template <class T> void f(T& x) { if (rd) x = static_cast<T>(v[i++]); else v.push_back(static_cast<double>(x)); } };
static void act(IO& o, FAction& a) { o.f(a.t); o.f(a.mode); o.f(a.jurus); o.f(a.lob); o.f(a.go); o.f(a.dx); o.f(a.dz); }
/** Nilai cabang yang tidak aktif diabaikan (di versi web nilainya null). */
template <class F> static void opt(IO& o, bool& on, size_t n, F body) { o.f(on); if (on) body(); else if (o.rd) o.i += n; else o.v.insert(o.v.end(), n, 0.); }
static void io(IO& o, FState& s)
{
	o.f(s.tick); o.f(s.phase); o.f(s.phaseT); o.f(s.clock); o.f(s.golden); o.f(s.kickTeam); o.f(s.ctrl[0]); o.f(s.ctrl[1]); o.f(s.rng); o.f(s.scorer);
	for (FPlayer& p : s.players)
	{
		o.f(p.x); o.f(p.z); o.f(p.vx); o.f(p.vz); o.f(p.face); o.f(p.stamina); o.f(p.tired); o.f(p.st); o.f(p.t); o.f(p.dur); o.f(p.charge); o.f(p.holdKind); o.f(p.hit); o.f(p.iframe); o.f(p.boost); o.f(p.touchCd); o.f(p.diveZ); o.f(p.diveY); o.f(p.diveDir); o.f(p.react); o.f(p.beton); o.f(p.guard); o.f(p.rush); o.f(p.go); o.f(p.receive); o.f(p.ai.next); o.f(p.ai.press); o.f(p.ai.saveTried);
		FShot& k = p.pending; opt(o, k.on, 9, [&] { o.f(k.isShot); o.f(k.mode); o.f(k.jurus); o.f(k.tx); o.f(k.ty); o.f(k.tz); o.f(k.speed); o.f(k.curve); o.f(k.target); }); FPlan& l = p.ai.plan; opt(o, l.on, 9, [&] { o.f(l.kind); o.f(l.until); act(o, l.act); });
	}
	FBall& b = s.ball; o.f(b.x); o.f(b.y); o.f(b.z); o.f(b.vx); o.f(b.vy); o.f(b.vz); o.f(b.ax); o.f(b.az); o.f(b.aT); o.f(b.owner); o.f(b.last); o.f(b.lastTeam);
	FBallShot& h = b.shot; opt(o, h.on, 6, [&] { o.f(h.by); o.f(h.team); o.f(h.jurus); o.f(h.force); o.f(h.age); o.f(h.t0); }); FBallPass& q = b.pass; opt(o, q.on, 4, [&] { o.f(q.by); o.f(q.to); o.f(q.team); o.f(q.ghost); });
	for (FTeam& t : s.teams) { o.f(t.score); o.f(t.energy); o.f(t.shots); o.f(t.onTarget); o.f(t.saves); o.f(t.tackles); o.f(t.passes); o.f(t.poss); }
}
static bool row(std::ifstream& in, IO& o) { std::string l; o.v.clear(); o.i = 0; o.rd = true; if (!std::getline(in, l)) return false; std::istringstream q(l); double d; while (q >> d) o.v.push_back(d); return true; }
static double diff(FState& s, const std::vector<double>& want, size_t& at) { IO o; o.rd = false; io(o, s); double m = o.v.size() == want.size() ? 0 : 1e9; for (size_t i = 0; i < o.v.size() && i < want.size(); i++) { const double e = std::abs(o.v[i] - want[i]); if (!(e <= m)) { m = e; at = i; } } return m; }
int main(int n, char** f)
{
	long ticks = 0, bad = 0, freeOk = 0; double worst = 0;
	for (int a = 1; a < n; a++)
	{
		std::ifstream in(f[a]); IO h, w, c; row(in, h); FConfig g; for (int i = 0; i < 6; i++) { int e; h.f(e); g.teams[i / 3][i % 3] = static_cast<EChar>(e); } h.f(g.duration); h.f(g.difficulty); h.f(g.seed); h.f(g.ctrl[0]);
		FState s = CreateMatch(g), run = s; row(in, w); size_t at = 0; if (diff(s, w.v, at) > 1e-9) { printf("%s: awal laga beda di kolom %zu\n", f[a], at); bad++; } long k = 0; bool same = true;
		while (row(in, c)) { bool human; c.f(human); FCommand m; c.f(m.mx); c.f(m.mz); c.f(m.sprint); c.f(m.hold); c.f(m.press); c.f(m.second); act(c, m.act); w.i = 0; w.rd = true; io(w, s); row(in, w); Step(s, human ? &m : nullptr); Step(run, human ? &m : nullptr); const double d = diff(s, w.v, at); ticks++; k++; if (d > worst) worst = d; if (d > 1e-7 && bad++ < 8) printf("%s tick %ld: kolom %zu beda %g (web %.12g)\n", f[a], k, at, d, w.v[at]); if (same && diff(run, w.v, at) > 1e-3) same = false; }
		if (same) freeOk++;
	}
	printf("%ld tick, %ld beda, selisih terbesar %g; laga utuh identik %ld dari %d\n", ticks, bad, worst, freeOk, n - 1); return bad ? 1 : 0;
}
