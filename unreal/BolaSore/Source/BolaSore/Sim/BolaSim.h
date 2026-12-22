#pragma once
// Otak gim Bola Sore: port C++ dari src/sim (TypeScript). Tidak memakai Unreal sama sekali, supaya bisa
// diuji di luar editor: lihat unreal/tests. Satuan meter; x = panjang lapangan, z = lebar, y = tinggi.
#include <cstdint>
#include <vector>

namespace BolaSim
{
constexpr double Tick = 1.0 / 60, BallR = .15, Grav = 14, ChargeFull = .62, ChargeGold = .95, ChargeAuto = 1.7, EnergyStart = 35;
struct FPitch { double hw = 22, hd = 12, goalHalf = 1.8, goalH = 2, wallZ = 13, wallX = 24.4, boxD = 5, boxHalf = 4.6; };
constexpr FPitch Pitch{};

enum class ERole : uint8_t { Field, Keeper };
enum class EChar : uint8_t { Bima, Ucup, Adit, Rara, Jabrik, Danu, Count };
enum class EJurus : uint8_t { None, Halilintar, Pisang, Roket, Siluman, Bayangan, Beton, Benteng, Count };
enum class ESlot : uint8_t { Shoot, Through, Skill, Save };
enum class EHold : uint8_t { None, Shoot, Pass, Through };
enum class ESt : uint8_t { Move, Windup, Kick, Tackle, Slide, Skill, Stumble, Fall, Dive, Wall, Block, Hold };
enum class EMode : uint8_t { Normal, Finesse, Chip, Lob, Ground, Through };
enum class EAct : uint8_t { None, Shoot, Fake, Pass, Through, Skill, Tackle, Block, Slide, Switch, Rush, Save };
enum class EPhase : uint8_t { Kickoff, Play, Out, Goal, End };
enum class EEv : uint8_t { Kickoff, Whistle, End, Golden, Kick, JurusStart, Jurus, Trap, Intercept, Bounce, Post, Wall, Block, Clear, Guard, Dive, Catch, Deflect, Burst, Tackle, TackleWin, TackleMiss, Skill, Fake, Switch, Goal, Out };
enum class ECtx : uint8_t { Attack, Defend, Keeper, Save };
enum class EBlock : uint8_t { Save, Clear, Block };

struct FStats { double speed, dribble, shoot, pass, defend, save, stamina; };
struct FCharDef { const char* name; ERole role; FStats stats; EJurus jurus[4]; };
struct FJurusDef { const char* name; double cost, windup, speed, curve, force, recovery; };
const FCharDef& Char(EChar c);
const FJurusDef& Jurus(EJurus j);

struct FAction { EAct t = EAct::None; EMode mode = EMode::Normal; bool jurus = false, lob = false, go = false; double dx = 0, dz = 0; };
struct FCommand { double mx = 0, mz = 0; bool sprint = false; EHold hold = EHold::None; FAction act; bool press = false, second = false; };
struct FShot { bool on = false, isShot = false; EMode mode = EMode::Normal; EJurus jurus = EJurus::None; double tx = 0, ty = 0, tz = 0, speed = 0, curve = 0; int target = -1; };
struct FPlan { bool on = false; EHold kind = EHold::None; double until = 0; FAction act; };
struct FAi { double next = 0; FPlan plan; bool press = false, saveTried = false; };
struct FPlayer
{
	int id = 0, team = 0; ERole role = ERole::Field; EChar chr = EChar::Bima;
	double x = 0, z = 0, vx = 0, vz = 0, face = 0, stamina = 100; bool tired = false;
	ESt st = ESt::Move; double t = 0, dur = 0, charge = 0; EHold holdKind = EHold::None; FShot pending; bool hit = false;
	double iframe = 0, boost = 0, touchCd = 0, diveZ = 0, diveY = 0, diveDir = 0, react = -1, beton = 0, guard = 0, rush = 0, go = 0, receive = 0; FAi ai;
};
struct FBallShot { bool on = false; int by = -1, team = 0; EJurus jurus = EJurus::None; double force = 0, age = 0, t0 = 0; };
struct FBallPass { bool on = false; int by = -1, to = -1, team = 0; double ghost = 0; };
struct FBall { double x = 0, y = BallR, z = 0, vx = 0, vy = 0, vz = 0, ax = 0, az = 0, aT = 0; int owner = -1, last = -1, lastTeam = -1; FBallShot shot; FBallPass pass; };
struct FTeam { double score = 0, energy = EnergyStart, shots = 0, onTarget = 0, saves = 0, tackles = 0, passes = 0, poss = 0; };
struct FConfig { EChar teams[2][3] = { { EChar::Bima, EChar::Rara, EChar::Jabrik }, { EChar::Ucup, EChar::Adit, EChar::Danu } }; double duration = 180; int difficulty = 0; int32_t seed = 1; bool ctrl[2] = { true, false }; };
struct FState
{
	int tick = 0; EPhase phase = EPhase::Kickoff; double phaseT = 0, clock = 180; bool golden = false; int kickTeam = 0;
	FPlayer players[6]; FBall ball; FTeam teams[2]; int ctrl[2] = { -1, -1 }; int32_t rng = 0; FConfig cfg; int scorer = -1;
};
struct FEvent { EEv e; int by = -1, on = -1, team = -1; EJurus jurus = EJurus::None; double x = 0, y = 0, z = 0, power = 0; bool flag = false; bool isShot = false; };
using FEvents = std::vector<FEvent>;

FState CreateMatch(const FConfig& cfg);
/** Maju tepat satu tick 60 Hz. Perintah null = tim itu dimainkan AI. */
FEvents Step(FState& s, const FCommand* cmd0, const FCommand* cmd1 = nullptr);
ECtx ContextOf(const FState& s, int team);
EBlock BlockMode(const FState& s, int team);
bool Threat(const FState& s, int team);
/** Team 0 menyerang ke +x. */
inline double DirOf(int team) { return team == 0 ? 1 : -1; }
}
