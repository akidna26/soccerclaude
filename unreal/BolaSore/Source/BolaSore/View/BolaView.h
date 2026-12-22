#pragma once
// Tampilan tanpa mesin gim: pose dan kerangka pemain, kamera siaran, serta pemetaan tombol. Port dari src/view dan src/input.
// Ruang koordinat sama dengan simulasi (meter, y ke atas). Pengubahan ke koordinat Unreal ada di BolaStage.cpp.
#include "../Sim/BolaSim.h"
#include <deque>

namespace BolaView
{
struct FV3 { double x = 0, y = 0, z = 0; };
struct FQ4 { double x = 0, y = 0, z = 0, w = 1; };
constexpr int NumBones = 15;
extern const char* const BoneNames[NumBones];
extern const int BoneParent[NumBones];
struct FRigData { const char* id; double height; FV3 rest[NumBones]; FV3 wrist[2]; };
const FRigData& Rig(BolaSim::EChar c);

struct FPose
{
	double ox = 0, oy = 0, oz = 0, tx = 0, tz = 0, hx = 0, hy = 0, hz = 0, hrx = 0, hry = 0, hrz = 0, srx = 0, sry = 0, srz = 0, nrx = 0, nry = 0, nrz = 0,
		lx = 0, ly = 0, lz = 0, rx = 0, ry = 0, rz = 0, el = 0, er = 0, flx = 0, fly = 0, flz = 0, frx = 0, fry = 0, frz = 0, fpl = 0, fpr = 0;
};
/** Posisi dan putaran tulang relatif terhadap titik pijak pemain (belum dikali tinggi badan). */
struct FBones { FV3 p[NumBones]; FQ4 q[NumBones]; };

/** Satu pemain di layar: menggabungkan keadaan simulasi menjadi pose yang halus. */
class FActor
{
public:
	void Reset(const BolaSim::FPlayer& p);
	void Kick(bool isShot, bool lob, double power);
	void Update(const BolaSim::FState& s, const BolaSim::FPlayer& p, double x, double z, double sdt, double time);
	double X = 0, Z = 0, Yaw = 0, RootYaw = 0, Phase = 0; FBones Bones;
private:
	void Apply(double dt);
	const FRigData* R = nullptr; FPose Pose, Vel; double Svx = 0, Svz = 0, Kt = 9, Kd = 0, Kb = 0, Px = 0, Pz = 0, TailX = .15, TailZ = 0, TailVx = 0, TailVz = 0;
};

enum class ECam : uint8_t { Match, Windup, Track, Goal, Intro };
class FCamera
{
public:
	void Set(ECam m, FV3 subject = {}, double dir = 1);
	void Update(double dt, FV3 ball, double ballVx, bool hasMe, double meX, double aspect);
	ECam Mode = ECam::Match; double T = 0, Fov = 30, Dir = 1; FV3 Pos{ 0, 9.6, 21 }, Look, Subject; bool Calm = false;
private:
	bool Snap = false; double Fx = 0;
};

enum class EBtn : uint8_t { Pass, Through, Shoot, Sprint, Skill, Count };
/** Lima tombol, satu fungsi per tombol; namanya mengikuti situasi. Waktu dalam milidetik. */
class FInput
{
public:
	void Reset();
	void Press(const BolaSim::FState& s, EBtn b, double now);
	void Drag(EBtn b, double dx, double dy);
	void Release(const BolaSim::FState& s, EBtn b, bool cancel = false);
	void Queue(BolaSim::EAct t);
	void Smart(const BolaSim::FState& s);
	BolaSim::FCommand Command(const BolaSim::FState& s, double x, double z, bool second, double now);
	bool IsDown(EBtn b) const { return Btn[static_cast<int>(b)].on; }
	double Mx = 0, Mz = 0;
private:
	struct FPress { bool on = false, atk = false, dead = false; double dx = 0, dy = 0, at = 0; };
	enum class EGest : uint8_t { None, Up, Down, Side };
	EGest Gesture(const FPress& p) const;
	void Fire(const BolaSim::FState& s, EBtn b, EGest g);
	void Dodge(const BolaSim::FState& s, bool jurus);
	bool Ready(const BolaSim::FState& s, BolaSim::ESlot k) const;
	const BolaSim::FPlayer* Me(const BolaSim::FState& s) const { return s.ctrl[0] >= 0 ? &s.players[s.ctrl[0]] : nullptr; }
	FPress Btn[static_cast<int>(EBtn::Count)]; std::deque<BolaSim::FAction> Q; BolaSim::EHold SmartKind = BolaSim::EHold::None; double Chase = 0; int Now = 0, Flip = -99; int Was = -1;
};

/** Menjalankan laga: tick tetap 60 Hz, gerak lambat jurus, sorotan kamera, dan tulisan di layar. */
class FShow
{
public:
	void Start(const BolaSim::FConfig& cfg);
	/** now = jam nyata dalam milidetik. */
	void Advance(double dt, double now, double stickX, double stickZ, bool second, double aspect);
	BolaSim::FState S; FInput Input; FCamera Cam; FActor Actors[6]; FV3 Ball; FQ4 BallRot; double Time = 0; bool Active = false, Paused = false;
	const char* Banner = ""; const char* BannerSub = ""; double BannerT = 0; BolaSim::EJurus TrailJurus = BolaSim::EJurus::None; BolaSim::EJurus CutJurus = BolaSim::EJurus::None; int CutBy = -1; double CutT = 0;
	bool CanGold(const BolaSim::FPlayer& p) const;
private:
	void Handle(const BolaSim::FEvents& ev);
	void ToMatch(double delay);
	double Slow = 1, SlowT = 0, Acc = 0, GoalCam = -1, EndCine = -1; double PrevBall[3] = {}, PrevP[6][2] = {};
};
}
