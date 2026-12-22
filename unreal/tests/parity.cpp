// Tiap tick: muat keadaan versi web, jalankan satu langkah C++, bandingkan hasilnya. parity <berkas...>
#include "rows.h"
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
