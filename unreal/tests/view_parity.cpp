// Membandingkan pose, kamera, dan tombol C++ dengan rekaman versi web. view_parity <berkas...>
#include "rows.h"
#include "../BolaSore/Source/BolaSore/View/BolaView.h"
using namespace BolaView;
static FV3 rot(FQ4 q, FV3 v) { const double x = 2 * (q.y * v.z - q.z * v.y), y = 2 * (q.z * v.x - q.x * v.z), z = 2 * (q.x * v.y - q.y * v.x); return { v.x + q.w * x + q.y * z - q.z * y, v.y + q.w * y + q.z * x - q.x * z, v.z + q.w * z + q.x * y - q.y * x }; }
int main(int n, char** f)
{
	double wPose = 0, wCam = 0, wCmd = 0; long frames = 0, acts = 0; int bad = 0;
	for (int a = 1; a < n; a++)
	{
		std::ifstream in(f[a]); IO h, o; row(in, h); FConfig g; for (int i = 0; i < 6; i++) { int e; h.f(e); g.teams[i / 3][i % 3] = static_cast<EChar>(e); } h.f(g.duration); h.f(g.difficulty); h.f(g.seed); FState s = CreateMatch(g); FInput I; FCamera C; FActor A[6]; for (int i = 0; i < 6; i++) A[i].Reset(s.players[i]); double time = 0;
		for (long k = 0; row(in, o); k++)
		{
			std::vector<double> ops = o.v, t, c; row(in, o); t = o.v; row(in, o); c = o.v; const double now = t[2];
			for (int i = 0; i < ops[0]; i++) { const double* q = &ops[1 + i * 4]; if (q[0] == 0) I.Press(s, static_cast<EBtn>(q[1]), now); if (q[0] == 1) I.Release(s, static_cast<EBtn>(q[1])); if (q[0] == 2) I.Drag(static_cast<EBtn>(q[1]), q[2], q[3]); if (q[0] == 3) I.Smart(s); }
			const FCommand m = I.Command(s, t[0], t[1], false, now); IO w; w.rd = false; FCommand mm = m; w.f(mm.mx); w.f(mm.mz); w.f(mm.sprint); w.f(mm.hold); w.f(mm.press); w.f(mm.second); act(w, mm.act); acts += m.act.t != EAct::None; for (size_t i = 0; i < c.size(); i++) { const double e = std::abs(w.v[i] - c[i]); if (e > 1e-9 && bad++ < 5) printf("%s frame %ld: tombol kolom %zu beda (%g, web %g)\n", f[a], k, i, w.v[i], c[i]); wCmd = std::fmax(wCmd, e); }
			row(in, o); io(o, s); IO kk; row(in, kk); for (int i = 0; i < kk.v[0]; i++) { const double* q = &kk.v[1 + i * 4]; A[static_cast<int>(q[0])].Kick(q[1] > 0, q[2] > 0, q[3]); }
			for (int i = 0; i < ops[0]; i++) { const double* q = &ops[1 + i * 4]; if (q[0] == 4) C.Set(static_cast<ECam>(q[1]), { q[2], 0, q[3] }, q[5]); }
			time += 1. / 60; IO b; row(in, b); size_t at = 0; for (int i = 0; i < 6; i++) { const FPlayer& p = s.players[i]; A[i].Update(s, p, p.x, p.z, 1. / 60, time); double e = std::abs(A[i].RootYaw - b.v[at++]); const long bn[3] = { k % 15, (k * 7 + 3) % 15, 14 }; for (long q : bn) for (FV3 v : { FV3{ 0, 0, 0 }, FV3{ 1, 0, 0 }, FV3{ 0, 1, 0 } }) { const FV3 r = rot(A[i].Bones.q[q], v), z = A[i].Bones.p[q]; for (double d : { r.x + z.x, r.y + z.y, r.z + z.z }) e = std::fmax(e, std::abs(d - b.v[at++])); } if (!(e < 1e-4) && bad++ < 9) printf("%s frame %ld pemain %d status %d: pose beda %g\n", f[a], k, i, static_cast<int>(p.st), e); wPose = std::fmax(wPose, e); }
			C.Update(1. / 60, { s.ball.x, s.ball.y, s.ball.z }, s.ball.vx, true, s.players[s.ctrl[0]].x, t[3]); IO e; row(in, e); const double cv[7] = { C.Pos.x, C.Pos.y, C.Pos.z, C.Look.x, C.Look.y, C.Look.z, C.Fov }; for (int i = 0; i < 7; i++) { const double d = std::abs(cv[i] - e.v[i]); if (d > 1e-6 && bad++ < 14) printf("%s frame %ld: kamera kolom %d beda %g\n", f[a], k, i, d); wCam = std::fmax(wCam, d); } frames++;
		}
	}
	printf("%ld frame: selisih terbesar pose %g m, kamera %g, tombol %g (%ld aksi)\n", frames, wPose, wCam, wCmd, acts);
	// laga utuh lewat FShow: tidak boleh macet, NaN, atau berhenti sebelum selesai
	FShow q; FConfig g; g.duration = 60; g.ctrl[0] = false; q.Start(g); double now = 0; long i = 0; for (; i < 60000 && q.S.phase != EPhase::End; i++) { now += 16.7; q.Advance(.0167, now, 0, 0, false, 2.1); if (!std::isfinite(q.Cam.Pos.x + q.Ball.x + q.BallRot.w + q.Actors[i % 6].Bones.p[i % 15].y)) { printf("NaN di frame %ld\n", i); bad++; break; } } printf("FShow: laga selesai dalam %ld frame, skor %g-%g\n", i, q.S.teams[0].score, q.S.teams[1].score); if (q.S.phase != EPhase::End) bad++;
	return bad ? 1 : 0;
}
