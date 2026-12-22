/** Pure data shared by the simulation and everything that observes it. No DOM, no Three.js. */
export type TeamId = 0 | 1;
export type Role = 'field' | 'keeper';
export type CharId = 'bima' | 'ucup' | 'adit' | 'rara' | 'jabrik' | 'danu';
export type JurusId = 'halilintar' | 'pisang' | 'roket' | 'siluman' | 'bayangan' | 'beton' | 'benteng';
export type JurusSlot = 'shoot' | 'through' | 'skill' | 'save';
export type HoldKind = 'shoot' | 'pass' | 'through';

export interface Stats { speed: number; dribble: number; shoot: number; pass: number; defend: number; save: number; stamina: number }
export interface CharDef { id: CharId; name: string; archetype: string; weak: string; role: Role; stats: Stats; jurus: Partial<Record<JurusSlot, JurusId>>; signature: JurusId }

export type Action =
  | { t: 'shoot'; mode: 'normal' | 'finesse' | 'chip'; jurus: boolean }
  | { t: 'fake' }
  | { t: 'pass'; lob: boolean; go?: boolean }
  | { t: 'through'; lob: boolean; jurus: boolean }
  | { t: 'skill'; dx: number; dz: number; jurus: boolean }
  | { t: 'tackle' } | { t: 'block' } | { t: 'slide' } | { t: 'switch' } | { t: 'rush' } | { t: 'save' };

/** One tick of intent. Keyboard, touch, gamepad, AI and (later) the network all produce this. */
export interface Command { mx: number; mz: number; sprint: boolean; hold: HoldKind | null; act?: Action; /** Tahan Rebut: mengejar bola dan merebut otomatis begitu terjangkau. */ press?: boolean; /** Rekan ikut menekan pembawa bola (keyboard F). */ second?: boolean }

export type PState = 'move' | 'windup' | 'kick' | 'tackle' | 'slide' | 'skill' | 'stumble' | 'fall' | 'dive' | 'wall' | 'block' | 'hold';

export interface Player {
  id: number; team: TeamId; role: Role; char: CharId;
  x: number; z: number; vx: number; vz: number; face: number;
  stamina: number; tired: boolean;
  st: PState; t: number; dur: number;
  charge: number; holdKind: HoldKind | null;
  pending: Shot | null;
  hit: boolean;            // tackle already resolved
  iframe: number; boost: number; touchCd: number;
  diveZ: number; diveY: number; diveDir: number; react: number;
  beton: number;           // remaining window of a keeper jurus
  guard: number;           // tangkisan manual kiper: > .7 = sedang siaga, sisanya jeda
  rush: number;            // kiper maju menyongsong bola
  go: number;              // lari ke depan setelah mengumpan
  receive: number;         // seconds of "running onto a pass" assist
  ai: AiMemory;
}
export interface AiMemory { next: number; plan: null | { kind: HoldKind; until: number; act: Action }; tx: number; tz: number; press: boolean; saveTried: boolean }

export interface Shot { kind: 'shot' | 'pass'; mode: 'normal' | 'finesse' | 'chip' | 'lob' | 'ground' | 'through'; jurus: JurusId | null; tx: number; ty: number; tz: number; speed: number; curve: number; target: number }

export interface Ball {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  ax: number; az: number; aT: number;           // curve acceleration and time left
  owner: number; last: number; lastTeam: TeamId | -1;
  shot: null | { by: number; team: TeamId; jurus: JurusId | null; force: number; age: number; t0: number };
  pass: null | { by: number; to: number; team: TeamId; ghost: number };
}
export type Phase = 'kickoff' | 'play' | 'out' | 'goal' | 'end';
export interface TeamState { score: number; energy: number; shots: number; onTarget: number; saves: number; tackles: number; passes: number; poss: number }
export interface Config { teams: [CharId[], CharId[]]; duration: number; difficulty: 0 | 1 | 2; seed: number; ctrl: [boolean, boolean] }
export interface MatchState {
  tick: number; phase: Phase; phaseT: number; clock: number; golden: boolean; kickTeam: TeamId;
  players: Player[]; ball: Ball; teams: [TeamState, TeamState];
  ctrl: [number, number]; // controlled player per team, -1 = full AI
  rng: number; cfg: Config; scorer: number;
}
export type GameEvent =
  | { e: 'kickoff' } | { e: 'whistle' } | { e: 'end' } | { e: 'golden' }
  | { e: 'kick'; by: number; power: number; kind: 'shot' | 'pass' | 'lob' }
  | { e: 'jurusStart'; by: number; jurus: JurusId }
  | { e: 'jurus'; by: number; jurus: JurusId }
  | { e: 'trap'; by: number } | { e: 'intercept'; by: number }
  | { e: 'bounce'; v: number } | { e: 'post'; x: number; z: number } | { e: 'wall' }
  | { e: 'block'; by: number; jurus: boolean } | { e: 'clear'; by: number } | { e: 'guard'; by: number }
  | { e: 'dive'; by: number } | { e: 'catch'; by: number; jurus: JurusId | null } | { e: 'deflect'; by: number; jurus: JurusId | null } | { e: 'burst'; by: number }
  | { e: 'tackle'; by: number } | { e: 'tackleWin'; by: number; on: number; slide: boolean } | { e: 'tackleMiss'; by: number }
  | { e: 'skill'; by: number } | { e: 'fake'; by: number } | { e: 'switch'; to: number }
  | { e: 'goal'; by: number; team: TeamId; own: boolean; jurus: JurusId | null; z: number; y: number } | { e: 'out'; team: TeamId; near: boolean };
