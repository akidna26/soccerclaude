import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './ui/style.css';
import art from './assets/keyart.webp';
import type { CharId, MatchState } from './sim/types';
import { createMatch, step } from './sim/match';
import { CHARS, TICK } from './sim/data';
import { Input } from './input/input';
import { Sound } from './view/audio';
import { Stage } from './view/stage';
import { fitView, goLandscape } from './ui/view';
import { $, Hud, banner, cutin, helpScreen, pauseScreen, pickScreen, resultScreen, screen, speedLines, titleButtons, titleScreen, type Setup } from './ui/ui';

const Q = new URLSearchParams(location.search), store = { get: (k: string) => { try { return localStorage.getItem('bola.' + k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem('bola.' + k, v); } catch { /* penyimpanan tidak tersedia */ } } };
const coarse = matchMedia('(pointer:coarse)').matches, app = $('#app'), snd = new Sound(); let s: MatchState | null = null, stage: Stage, hud: Hud, paused = false, acc = 0, last = 0, ended = 0, calm = store.get('calm') === '1' || matchMedia('(prefers-reduced-motion:reduce)').matches; const prev = new Float32Array(3 + 12);
const S: Setup = { team: ['bima', 'rara', 'jabrik'], duration: 180, difficulty: 0 }; try { const o = JSON.parse(store.get('setup') ?? 'null'); if (o?.team?.length === 3 && o.team.every((c: string) => c in CHARS)) Object.assign(S, o); } catch { /* abaikan */ } let focus: CharId = S.team[0];
const input = new Input(() => paused || !s || s.phase === 'end' ? null : s); const lines = speedLines($('#lines') as unknown as HTMLCanvasElement); const flash = $('#flash');

function start() {
  store.set('setup', JSON.stringify(S)); const field = S.team.filter(c => CHARS[c].role === 'field'), kp = S.team.find(c => CHARS[c].role === 'keeper')!, all = Object.keys(CHARS) as CharId[], rest = all.filter(c => !S.team.includes(c)); const mine = [...field, kp], opp = [...rest.filter(c => CHARS[c].role === 'field'), rest.find(c => CHARS[c].role === 'keeper')!];
  s = createMatch({ teams: [mine, opp], duration: +(Q.get('dur') ?? S.duration), difficulty: S.difficulty, seed: Q.has('seed') ? +Q.get('seed')! : (Math.random() * 1e9) | 0, ctrl: [!Q.has('auto'), false] }); screen.innerHTML = ''; paused = false; acc = 0; ended = 0; input.reset(); store_prev(); stage.setup(s); stage.setCalm(calm); hud.show(true); $('#cut').replaceChildren(); $('#banner').replaceChildren();
}
function store_prev() { const b = s!.ball; prev[0] = b.x; prev[1] = b.y; prev[2] = b.z; for (const p of s!.players) { prev[3 + p.id * 2] = p.x; prev[4 + p.id * 2] = p.z; } }
function pause() { if (!s || s.phase === 'end' || paused) return; paused = true; input.reset(); pauseScreen({ muted: snd.muted, music: snd.music, calm }); }
function home() { s = null; hud.show(false); lines(0, 0, 0); titleScreen(art, true); }
input.onPause = () => paused ? act('resume') : pause(); document.addEventListener('visibilitychange', () => { if (document.hidden && !Q.has('auto')) pause(); });
function act(a: string, d: DOMStringMap = {}) {
  snd.unlock(); snd.click(); const img = (c: CharId) => stage.portrait(c);
  if (a === 'pick') { if (s?.phase === 'end') s = null; hud.show(false); pickScreen(S, focus, img); }
  if (a === 'card') { const id = d.id as CharId; const keep = CHARS[id].role === 'keeper'; if (S.team.includes(id)) { if (focus === id && !keep && S.team.length === 3) S.team = S.team.filter(c => c !== id); } else if (keep) S.team = [...S.team.filter(c => CHARS[c].role === 'field'), id]; else { const f = S.team.filter(c => CHARS[c].role === 'field'); if (f.length > 1) f.shift(); S.team = [...f, id, ...S.team.filter(c => CHARS[c].role === 'keeper')]; } focus = id; pickScreen(S, focus, img); }
  if (a === 'dur') { S.duration = +d.v!; pickScreen(S, focus, img); } if (a === 'dif') { S.difficulty = +d.v! as 0; pickScreen(S, focus, img); }
  if (a === 'start' || a === 'rematch') { if (coarse) goLandscape(); start(); } if (a === 'home') home(); if (a === 'help') helpScreen('home'); if (a === 'help2') helpScreen('back'); if (a === 'back') pauseScreen({ muted: snd.muted, music: snd.music, calm }); if (a === 'resume') { paused = false; screen.innerHTML = ''; last = performance.now(); } if (a === 'quit') { paused = false; home(); }
  if (a === 'mute') { snd.setMuted(!snd.muted); store.set('mute', snd.muted ? '1' : '0'); act('back'); } if (a === 'music') { snd.setMusic(!snd.music); store.set('music', snd.music ? '1' : '0'); act('back'); } if (a === 'calm') { calm = !calm; store.set('calm', calm ? '1' : '0'); stage.setCalm(calm); app.classList.toggle('calm', calm); act('back'); } if (a === 'layout') { screen.innerHTML = ''; hud.edit(true); } if (a === 'laydone') { hud.edit(false); act('back'); } if (a === 'layreset') hud.resetLayout(); if (a === 'laysize') hud.cycleSize();
}
app.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b) act(b.dataset.a!, b.dataset); });

function frame(now: number) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; if (!s) return; if (!paused && !document.hidden) stage.tune(dt); if (!paused) input.poll(); const k = paused ? 0 : stage.timeScale(), sdt = dt * k; stage.aimZ = input.mz;
  if (!paused) { acc += sdt; while (acc >= TICK) { acc -= TICK; store_prev(); const ev = step(s, s.ctrl[0] >= 0 ? { 0: input.command() } : {}); if (ev.length) stage.handle(ev, s); } }
  const cine = stage.dir.mode === 'windup' || stage.dir.mode === 'track' || stage.dir.mode === 'goal'; $('#bars').classList.toggle('on', cine && !calm); stage.render(s, prev, acc / TICK, paused ? 0 : dt, sdt); if (!paused) hud.update(s, dt, cine && !calm);
  if (s.phase === 'end') { ended += dt; if (ended > 1 && !screen.firstChild) { hud.show(false); resultScreen(s); } }
}
async function boot() {
  fitView();   titleScreen(art, false); app.classList.toggle('calm', calm); snd.muted = store.get('mute') === '1'; snd.music = store.get('music') !== '0';
  try { await document.fonts.load('40px "Lilita One"'); } catch { /* font cadangan */ }
  try {
    stage = new Stage($('#gl') as unknown as HTMLCanvasElement, coarse, snd, { call: (w, t) => hud.call(w, t), cutin: (id, j) => { if (!calm || true) cutin(id, j, !!s && s.players.find(p => p.char === id)?.team === 1, stage.portrait(id, 'jurus')); }, banner, flash: v => { if (calm) return; flash.animate([{ opacity: v }, { opacity: 0 }], { duration: 220, easing: 'ease-out' }); }, lines, hint: () => { } });
    await stage.init(v => { const i = $('.load i'); if (i) i.style.transform = `scaleX(${v})`; });
  } catch (e) { console.error(e); $('#ta').innerHTML = '<p class="tag">Perangkat ini tidak bisa menjalankan grafis 3D (WebGL). Coba browser lain.</p>'; return; }
  hud = new Hud(input, c => stage.portrait(c), pause, store); const rs = () => { fitView(); stage.resize(); }; rs(); addEventListener('resize', rs); $('#ta').innerHTML = titleButtons;
  (window as unknown as { bola: unknown }).bola = { get state() { return s; }, get stage() { return stage; }, input, act, S, ff(n: number) { for (let i = 0; i < n && s; i++) { store_prev(); stage.handle(step(s, s.ctrl[0] >= 0 ? { 0: input.command() } : {}), s); } } }; if (Q.has('auto') || Q.has('go')) start(); requestAnimationFrame(frame); document.documentElement.dataset.ready = '1';
}
boot();
