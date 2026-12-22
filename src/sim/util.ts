import type { MatchState } from './types';
export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const angDiff = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
/** mulberry32; seed lives in the match state so a snapshot replays identically. */
export function rnd(s: MatchState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0; let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** Team 0 menyerang ke +x, team 1 ke -x. */
export const dirOf = (team: number) => team === 0 ? 1 : -1;
