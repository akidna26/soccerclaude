import type { Action, Command, HoldKind, MatchState } from '../sim/types';
import { CHARGE_AUTO, CHARGE_GOLD, CHARS, JURUS } from '../sim/data';
import { contextOf } from '../sim/match';
/**
 * Pemetaan aksi terpisah dari perangkat. Empat tombol konteks ala game bola mobile:
 *   menyerang : Umpan, Terobosan, Tembak, Lari & Skill (tahan = lari, geser = skill)
 *   bertahan  : Ganti (letak Umpan), Sliding (letak Tembak), Lari & Tekel (ketuk = tekel, tahan = lari + press)
 *               Bek ke-2 (letak Terobosan: tahan = rekan ikut menekan, geser bawah = kiper maju)
 *   terancam  : Sliding menjadi Tangkis
 * Jurus TIDAK punya tombol tersendiri: jurus adalah versi "tahan sampai emas" dari tombol yang sama.
 * `smart` (L / medali tenaga) adalah jalan pintas yang memilih jurus sesuai situasi.
 */
export type Btn = 'pass' | 'through' | 'shoot' | 'sprint';
export const FLICK = 26, TAP = 240;
interface Press { ctx: string; dx: number; dy: number; dead: boolean; at: number }
export class Input {
  mx = 0; mz = 0; keys = new Set<string>(); private down: Partial<Record<Btn, Press>> = {}; private queue: Action[] = []; smart: null | { kind: HoldKind } = null; private padPrev: boolean[] = []; private padStick = false; device: 'touch' | 'keyboard' | 'gamepad' = matchMedia('(pointer:coarse)').matches ? 'touch' : 'keyboard'; onPause = () => { }; onHold = (_b: Btn, _on: boolean) => { }; stickX = 0; stickZ = 0; lastFlick = 0;
  constructor(private state: () => MatchState | null) {
    addEventListener('keydown', e => { if (e.repeat || (e.target as HTMLElement)?.tagName === 'INPUT') return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.state()) e.preventDefault(); this.keys.add(k); this.device = 'keyboard'; this.key(k, true); });
    addEventListener('keyup', e => { const k = e.key.toLowerCase(); this.keys.delete(k); this.key(k, false); }); addEventListener('blur', () => this.reset());
  }
  reset() { this.keys.clear(); this.down = {}; this.queue = []; this.smart = null; this.stickX = this.stickZ = 0; }
  private key(k: string, on: boolean) {
    const m: Record<string, Btn> = { j: 'pass', e: 'through', k: 'shoot', shift: 'sprint' }; if (m[k]) { on ? this.press(m[k]) : this.release(m[k]); return; } if (!on) return;
    if (k === 'escape' || k === 'p') this.onPause(); if (k === 'q') this.queue.push({ t: 'switch' }); if (k === ' ') this.defend(); if (k === 'r') this.queue.push({ t: 'rush' }); if (k === 'g') this.queue.push({ t: 'pass', lob: false, go: true }); if (k === 'c') this.queue.push({ t: 'slide' }); if (k === 'l') this.useSmart(); if (k === 'i') this.quick('up'); if (k === 'o') this.quick('down'); if (k === 'h') this.flickSkill(0, 0);
  }
  private ctx() { const s = this.state(); return s ? contextOf(s, 0) : 'attack'; }
  private me() { const s = this.state(); return s ? s.players[s.ctrl[0]] : null; }
  private ready(slot: 'shoot' | 'through' | 'skill' | 'save') { const s = this.state(), p = slot === 'save' ? s?.players.find(q => q.team === 0 && q.role === 'keeper') : this.me(); const j = p && CHARS[p.char].jurus[slot]; return !!j && s!.teams[0].energy >= JURUS[j].cost; }
  private defend() { if (this.ctx() === 'save' && this.ready('save')) this.queue.push({ t: 'save' }); else this.queue.push({ t: 'tackle' }); }
  press(b: Btn, at = performance.now()) {
    if (this.down[b]) return; const c = this.ctx(); this.down[b] = { ctx: c, dx: 0, dy: 0, dead: false, at }; this.onHold(b, true); const atk = c === 'attack' || c === 'keeper'; if (atk || b === 'sprint') return;
    this.down[b]!.dead = true; if (b === 'pass') this.queue.push({ t: 'switch' });  if (b === 'shoot') this.queue.push(c === 'save' && this.ready('save') ? { t: 'save' } : { t: 'slide' });
  }
  drag(b: Btn, dx: number, dy: number) { const p = this.down[b]; if (!p) return; p.dx = dx; p.dy = dy; if (b === 'sprint' && !p.dead && Math.hypot(dx, dy) > FLICK) { p.dead = true; this.flickSkill(dx, dy); } }
  gesture(b: Btn): 'up' | 'down' | 'side' | null { const p = this.down[b]; if (!p || Math.hypot(p.dx, p.dy) < FLICK) return null; return Math.abs(p.dy) > Math.abs(p.dx) * .8 ? p.dy < 0 ? 'up' : 'down' : 'side'; }
  release(b: Btn, cancel = false, now = performance.now()) { const p = this.down[b]; if (!p) return; const g = this.gesture(b); if (b === 'through' && g === 'down' && !cancel && p.ctx !== 'attack' && p.ctx !== 'keeper') this.queue.push({ t: 'rush' }); delete this.down[b]; this.onHold(b, false); if (b === 'sprint' && !p.dead && !cancel && p.ctx !== 'attack' && p.ctx !== 'keeper' && now - p.at < TAP) this.queue.push({ t: 'tackle' }); if (p.dead || cancel || b === 'sprint') return; this.fire(b, g); }
  private fire(b: Btn, g: 'up' | 'down' | 'side' | null) {
    const me = this.me(); if (!me) return; const gold = me.charge >= CHARGE_GOLD && me.holdKind === b;
    if (b === 'shoot') this.queue.push(g === 'side' ? { t: 'fake' } : { t: 'shoot', mode: g === 'up' ? 'chip' : g === 'down' ? 'finesse' : 'normal', jurus: gold && !g });
    if (b === 'pass') this.queue.push({ t: 'pass', lob: g === 'up', go: g === 'down' }); if (b === 'through') this.queue.push({ t: 'through', lob: g === 'up', jurus: gold && !g });
  }
  private flickSkill(dx: number, dy: number) { const me = this.me(); if (!me) return; const m = Math.hypot(this.mx, this.mz); let x = dx, z = dy; const up = dy < -FLICK * .7 && Math.abs(dy) > Math.abs(dx); if (!dx && !dy) { x = m > .2 ? this.mx : Math.sin(me.face); z = m > .2 ? this.mz : Math.cos(me.face); } if (Math.hypot(me.vx, me.vz) > 1 && (dx || dy)) { const q = Math.hypot(x, z); x = x / q * .75 + Math.sin(me.face) * .5; z = z / q * .75 + Math.cos(me.face) * .5; } this.lastFlick = performance.now(); this.queue.push({ t: 'skill', dx: x, dz: z, jurus: up && this.ready('skill') }); }
  private quick(g: 'up' | 'down') { const me = this.me(); if (!me) return; const near = me.x > 5; this.queue.push(g === 'up' ? near ? { t: 'shoot', mode: 'chip', jurus: false } : { t: 'pass', lob: true } : { t: 'shoot', mode: 'finesse', jurus: false }); }
  /** Jurus pintar: tangkis bila gawang terancam, gocek/umpan bila jauh, tembak bila dekat. */
  smartSlot(): 'shoot' | 'through' | 'skill' | 'save' | null {
    const s = this.state(), me = this.me(); if (!s || !me) return null; if (this.ctx() === 'save') return this.ready('save') ? 'save' : null; if (s.ball.owner !== me.id || me.st === 'hold') return null; const J = CHARS[me.char].jurus, far = Math.hypot(16 - me.x, me.z) > 11.5;
    if (far) { if (J.skill && this.ready('skill')) return 'skill'; if (J.through && this.ready('through')) return 'through'; } if (J.shoot && this.ready('shoot')) return 'shoot'; if (J.through && this.ready('through')) return 'through'; if (J.skill && this.ready('skill')) return 'skill'; return null;
  }
  useSmart() { const k = this.smartSlot(); if (!k) return; if (k === 'save') this.queue.push({ t: 'save' }); else if (k === 'skill') { const me = this.me()!, m = Math.hypot(this.mx, this.mz); this.queue.push({ t: 'skill', dx: m > .2 ? this.mx : Math.sin(me.face), dz: m > .2 ? this.mz : Math.cos(me.face), jurus: true }); } else this.smart = { kind: k }; }
  private pad() {
    const g = navigator.getGamepads?.().find(q => q && q.connected); if (!g) return; const b = g.buttons.map(q => q.pressed), P = this.padPrev; const edge = (i: number, f: () => void, u?: () => void) => { if (b[i] && !P[i]) { this.device = 'gamepad'; f(); } if (!b[i] && P[i]) u?.(); };
    // Tata letak standar game bola konsol: A oper, B tembak, Y terobos, X lambung, RT lari, LB ganti, RB finesse, LT jurus, stik kanan gocek
    edge(0, () => this.press('pass'), () => this.release('pass')); edge(1, () => this.press('shoot'), () => { if (b[5]) this.drag('shoot', 0, 99); this.release('shoot'); }); edge(3, () => this.press('through'), () => this.release('through')); edge(2, () => this.ctx() === 'attack' ? this.quick('up') : this.queue.push({ t: 'slide' })); edge(7, () => this.press('sprint'), () => this.release('sprint')); edge(4, () => this.queue.push({ t: 'switch' })); edge(6, () => this.useSmart()); edge(9, () => this.onPause());
    const rx = g.axes[2] ?? 0, ry = g.axes[3] ?? 0, on = Math.hypot(rx, ry) > .7; if (on && !this.padStick) this.flickSkill(rx * 60, ry * 60); this.padStick = on; const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0; if (Math.hypot(x, y) > .2) { this.stickX = x; this.stickZ = y; this.device = 'gamepad'; } else if (this.device === 'gamepad') this.stickX = this.stickZ = 0; this.padPrev = b;
  }
  poll() { this.pad(); }
  /** Dipanggil sekali per tick simulasi. */
  command(): Command {
    const K = this.keys, h = (...k: string[]) => k.some(q => K.has(q)) ? 1 : 0; let x = h('d', 'arrowright') - h('a', 'arrowleft'), z = h('s', 'arrowdown') - h('w', 'arrowup'); if (!x && !z) { x = this.stickX; z = this.stickZ; } const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; } this.mx = x; this.mz = z;
    const me = this.me(), s = this.state(); let hold: HoldKind | null = null; const own = me && s!.ball.owner === me.id;
    for (const b of ['shoot', 'through', 'pass'] as const) { const p = this.down[b]; if (p && !p.dead) { if (!own) { if (s!.phase === 'play' && s!.ball.owner >= 0) p.dead = true; continue; } hold = b; if (me!.charge >= CHARGE_AUTO) { p.dead = true; this.fire(b, this.gesture(b)); } } }
    if (this.smart) { if (!own) this.smart = null; else { hold = this.smart.kind; if (me!.charge >= CHARGE_GOLD + .03 && me!.holdKind === hold) { this.queue.push(hold === 'shoot' ? { t: 'shoot', mode: 'normal', jurus: true } : { t: 'through', lob: false, jurus: true }); this.smart = null; } } }
    const act = this.queue.shift(); return { mx: x, mz: z, sprint: !!this.down.sprint, hold: act ? null : hold, act, press: !!this.down.sprint && !own, second: !!this.down.through && this.down.through.ctx !== 'attack' && this.down.through.ctx !== 'keeper' };
  }
  isDown(b: Btn) { return !!this.down[b]; }
}
