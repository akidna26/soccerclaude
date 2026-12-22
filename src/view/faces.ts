import * as THREE from 'three';
import type { Look } from './looks';
/** Atlas ekspresi 4x2, seluruhnya digambar kode. Latar bening: warna kulit datang dari shader. */
export const EXPR = { calm: 0, grit: 1, shout: 2, happy: 3, shock: 4, sad: 5, blink: 6, focus: 7 } as const;
export type Expr = keyof typeof EXPR;
export const exprOffset = (e: Expr, v: THREE.Vector2) => { const i = EXPR[e]; v.set(i % 4, i < 4 ? 1 : 0); };
const shade = (hex: string, k: number, a = 1) => `rgba(${[0, 1, 2].map(i => Math.round(Math.min(255, parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) * k))).join(',')},${a})`;
export function faceTexture(L: Look, low: boolean): THREE.CanvasTexture {
  const S = low ? 256 : 512, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2; const g = cv.getContext('2d')!; g.lineCap = g.lineJoin = 'round';
  (Object.keys(EXPR) as Expr[]).forEach(e => { const i = EXPR[e]; g.save(); g.beginPath(); g.rect((i % 4) * S, i < 4 ? 0 : S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, (i < 4 ? 0 : S)); g.scale(S / 256, S / 256); draw(g, L, e); g.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; return t;
}
/** Satuan 256 = 0,8 tinggi kepala; y = 0 di dahi, 256 di dagu. Mata di x = 48, y = 108. */
function draw(g: CanvasRenderingContext2D, L: Look, e: Expr) {
  const ink = '#1c0f10', dk = shade(L.skin, .56), hairc = ['hijab', 'cap'].includes(L.hairStyle) ? '#241614' : shade(L.hair, .85), f = !!L.lash;
  const open = { calm: 1, grit: .74, shout: 1.0, happy: .92, shock: 1.22, sad: .72, blink: 0, focus: .80 }[e] * (L.brow < .2 ? .94 : 1);
  const slant = { calm: .12, grit: 1, shout: .85, happy: -.35, shock: -.6, sad: -.95, blink: .1, focus: .8 }[e] * (.72 + L.brow * .28);
  for (const s of [-1, 1]) { const r = g.createRadialGradient(s * 60, 148, 2, s * 60, 148, 30); r.addColorStop(0, 'rgba(205,74,48,.30)'); r.addColorStop(1, 'rgba(205,74,48,0)'); g.fillStyle = r; g.fillRect(s * 60 - 32, 116, 64, 64); }
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 49, 108); g.scale(s * 1.12, 1.12); // +x = ke luar
    const w = 25, h = 21 * open, iy = Math.max(0, slant) * 6, oy = -3 + Math.max(0, -slant) * 5;
    if (!open) { g.fillStyle = ink; g.beginPath(); g.moveTo(-w, 3); g.quadraticCurveTo(0, 14, w + 4, 1); g.quadraticCurveTo(0, 20, -w, 3); g.fill(); }
    else {
      const top = () => { g.bezierCurveTo(-w + 6, -h * .92 + iy, w - 15, -h * 1.12 + oy * .3, w, oy); };
      const eye = () => { g.beginPath(); g.moveTo(-w, 6 + iy * .5); top(); g.bezierCurveTo(w - 3, h * .72, w - 14, h * .82, 2, h * .80); g.bezierCurveTo(-12, h * .80, -w + 5, h * .55, -w, 6 + iy * .5); g.closePath(); };
      eye(); g.fillStyle = '#fffaf2'; g.fill(); g.save(); eye(); g.clip();
      const ir = e === 'shock' ? 10.5 : 14.5, cx = -1.5, cy = e === 'sad' ? 1 : -1, gr = g.createLinearGradient(0, cy - ir * 1.2, 0, cy + ir * 1.25); gr.addColorStop(0, '#170b0b'); gr.addColorStop(.5, '#47220f'); gr.addColorStop(.8, '#8a4a1e'); gr.addColorStop(1, '#c27a35');
      g.fillStyle = ink; g.beginPath(); g.ellipse(cx, cy, ir * .94, ir * 1.22, 0, 0, 7); g.fill(); g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, ir * .82, ir * 1.10, 0, 0, 7); g.fill(); g.fillStyle = '#100707'; g.beginPath(); g.ellipse(cx, cy - 1, ir * .42, ir * .58, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(66,36,52,.36)'; g.beginPath(); g.moveTo(-w - 2, 10 + iy * .5); g.bezierCurveTo(-w + 6, -h * .52 + iy, w - 15, -h * .70, w + 2, oy + 7); g.lineTo(w + 4, -40); g.lineTo(-w - 4, -40); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx - s * 5, cy - 7.5, 4.6, 5.4, 0, 0, 7); g.fill(); g.beginPath(); g.arc(cx + s * 5, cy + 7, 2.3, 0, 7); g.fill(); g.restore();
      g.fillStyle = ink; g.beginPath(); g.moveTo(-w - 1, 8 + iy * .5); top(); g.lineTo(w + (f ? 9 : 5), oy - (f ? 5 : 1)); g.quadraticCurveTo(w + 1, oy - 6, w - 4, oy - 7 - h * .18); g.bezierCurveTo(w - 16, -h * 1.12 - 8 + oy * .3, -w + 6, -h * .95 - 4 + iy, -w - 1, 8 + iy * .5); g.closePath(); g.fill();
      if (f) { g.beginPath(); g.moveTo(w - 5, oy - 6); g.lineTo(w + 7, oy - 14); g.lineTo(w - 1, oy - 2); g.fill(); }
      g.lineWidth = 2.1; g.strokeStyle = shade(L.skin, .38); g.beginPath(); g.moveTo(-6, h * .83 + .5); g.quadraticCurveTo(w - 12, h * .84, w - 3, h * .30); g.stroke(); g.lineWidth = 1.7; g.strokeStyle = dk; g.beginPath(); g.moveTo(-w + 9, -h * .80 - 5 + iy); g.quadraticCurveTo(3, -h * 1.05 - 9 + iy * .3, w - 3, -h * .62 - 5 + oy * .3); g.stroke();
    }
    const by = -33 - (e === 'shock' ? 9 : e === 'happy' ? 5 : 0) - (open - .8) * 6 + Math.max(0, slant) * 5, bt = f ? 5 : 6.5 + L.brow * 2.2; g.fillStyle = hairc; g.beginPath(); g.moveTo(-24, by + slant * 11 + 1); g.quadraticCurveTo(4, by - 6 - bt * .35, 32, by - slant * 5 + 4); g.quadraticCurveTo(6, by - 4 + bt * .7, -23, by + slant * 11 + bt + 1); g.quadraticCurveTo(-26, by + slant * 11 + bt * .5, -24, by + slant * 11 + 1); g.closePath(); g.fill(); g.restore();
  }
  // hidung: bayangan kecil di satu sisi, lubang hidung
  g.fillStyle = shade(L.skin, .66, .85); g.beginPath(); g.moveTo(3, 128); g.quadraticCurveTo(15, 146, 12, 152); g.quadraticCurveTo(4, 158, -3, 154); g.quadraticCurveTo(7, 148, 3, 128); g.fill(); g.strokeStyle = shade(L.skin, .36); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, 153.5); g.quadraticCurveTo(-3, 156, 0, 154.5); g.moveTo(6, 154.5); g.quadraticCurveTo(9, 155.5, 11, 152); g.stroke(); g.fillStyle = 'rgba(255,238,212,.6)'; g.beginPath(); g.ellipse(-2, 143, 2.6, 5, 0, 0, 7); g.fill();
  const my = 190; g.strokeStyle = ink; g.lineWidth = 3.4;
  const shape = (l: number, r: number, tl: number, tr: number, bot: number) => { g.beginPath(); g.moveTo(-l, my + tl); g.quadraticCurveTo(0, my + (tl + tr) / 2 + 5, r, my + tr); g.bezierCurveTo(r * .86, my + bot * .8, r * .4, my + bot, 0, my + bot); g.bezierCurveTo(-l * .5, my + bot, -l * .9, my + bot * .7, -l, my + tl); g.closePath(); };
  const mouth = (l: number, r: number, tl: number, tr: number, bot: number, tongue: boolean, teeth = 9) => { shape(l, r, tl, tr, bot); g.fillStyle = '#54161a'; g.fill(); g.save(); g.clip(); if (tongue) { g.fillStyle = '#d4635a'; g.beginPath(); g.ellipse(0, my + bot + 2, l * .62, (bot - tl) * .40, 0, 0, 7); g.fill(); } if (teeth) { g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(-l, my + tl - 4); g.lineTo(r, my + tr - 4); g.lineTo(r, my + tr + teeth - 3); g.quadraticCurveTo(0, my + (tl + tr) / 2 + teeth + 5, -l, my + tl + teeth - 3); g.fill(); } g.restore(); shape(l, r, tl, tr, bot); g.stroke(); };
  const lip = () => { g.strokeStyle = shade(L.skin, .55, .8); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-7, my + 13); g.quadraticCurveTo(0, my + 15.5, 8, my + 13); g.stroke(); };
  if (e === 'calm' || e === 'blink') { g.beginPath(); g.moveTo(-19, my - 1); g.quadraticCurveTo(-2, my + 7, 21, my - 5); g.stroke(); lip(); }
  if (e === 'focus') { g.beginPath(); g.moveTo(-17, my + 3); g.quadraticCurveTo(0, my - 3, 18, my + 1); g.stroke(); lip(); }
  if (e === 'grit') { shape(26, 33, -6, -13, 15); g.fillStyle = '#fffaf0'; g.fill(); g.stroke(); g.lineWidth = 1.7; g.strokeStyle = 'rgba(60,25,25,.65)'; g.beginPath(); g.moveTo(-23, my + 3); g.quadraticCurveTo(2, my + 6, 29, my - 2); for (const x of [-13, -4, 5, 14, 22]) { g.moveTo(x, my - 3); g.lineTo(x, my + 11); } g.stroke(); }
  if (e === 'shout') mouth(27, 30, -14, -16, 32, true, 10); if (e === 'happy') mouth(29, 32, -9, -12, 23, true, 11); if (e === 'shock') mouth(13, 13, -7, -7, 21, false, 0);
  if (e === 'sad') { g.beginPath(); g.moveTo(-17, my + 7); g.quadraticCurveTo(0, my - 6, 17, my + 7); g.stroke(); }
  if (L.plaster) { g.save(); g.translate(68, 148); g.rotate(-.35); g.fillStyle = '#f0d6ab'; g.strokeStyle = '#8f6440'; g.lineWidth = 2; g.beginPath(); g.roundRect(-16, -6, 32, 12, 5); g.fill(); g.stroke(); g.restore(); }
}
/** Motif kaos orisinal: dino, kucing robot, pahlawan bertopeng, lambang klub fiktif. */
export function printTexture(L: Look, back: boolean): THREE.CanvasTexture | null {
  const P = L.print; if (P === 'none' || P === 'crest' || (back && !['number', 'stripes'].includes(P))) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!; g.lineCap = g.lineJoin = 'round'; g.translate(128, 128); const O = '#3a2a2a'; g.strokeStyle = O; g.lineWidth = 6;
  const E = (x: number, y: number, a: number, b: number, c: string, st = true) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); if (st) g.stroke(); };
  if (P === 'dino') { g.fillStyle = '#3f9c62'; g.beginPath(); g.moveTo(-88, 58); g.quadraticCurveTo(-40, 58, -30, 10); g.quadraticCurveTo(-28, -70, 30, -76); g.quadraticCurveTo(88, -74, 82, -34); g.lineTo(38, -22); g.quadraticCurveTo(56, 40, 34, 78); g.lineTo(-34, 78); g.quadraticCurveTo(-54, 84, -88, 58); g.fill(); g.stroke(); g.fillStyle = '#e8553d'; for (const [x, y] of [[-8, -66], [-30, -36], [-38, 0], [-56, 34]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 24, y - 12); g.lineTo(x - 9, y + 18); g.fill(); g.stroke(); } E(34, -50, 9, 11, '#fff'); E(36, -49, 3, 5, O, false); }
  if (P === 'robocat') { g.fillStyle = '#e7eef2'; g.beginPath(); g.moveTo(-62, -24); g.lineTo(-56, -84); g.lineTo(-22, -56); g.lineTo(22, -56); g.lineTo(56, -84); g.lineTo(62, -24); g.lineTo(62, 28); g.quadraticCurveTo(0, 62, -62, 28); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#23344a'; g.beginPath(); g.roundRect(-44, -30, 88, 34, 14); g.fill(); g.stroke(); E(-20, -13, 9, 9, '#5ff0d2', false); E(20, -13, 9, 9, '#5ff0d2', false); g.beginPath(); g.moveTo(-14, 22); g.quadraticCurveTo(0, 32, 14, 22); g.stroke(); g.beginPath(); g.moveTo(0, -56); g.lineTo(0, -92); g.stroke(); E(0, -98, 9, 9, '#f2a93b'); g.fillStyle = '#f2a93b'; g.beginPath(); g.roundRect(-34, 58, 68, 34, 8); g.fill(); g.stroke(); }
  if (P === 'hero') { g.fillStyle = '#f7d84b'; g.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 78 : 108, a = i / 20 * 6.283; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); E(0, 0, 56, 64, '#2f6d8f'); g.fillStyle = '#f5efe0'; g.beginPath(); g.moveTo(-50, -14); g.quadraticCurveTo(-22, -30, 0, -6); g.quadraticCurveTo(22, -30, 50, -14); g.quadraticCurveTo(38, 18, 0, 8); g.quadraticCurveTo(-38, 18, -50, -14); g.fill(); g.stroke(); g.fillStyle = '#d2382f'; g.beginPath(); g.moveTo(0, -30); g.lineTo(-14, -88); g.lineTo(14, -88); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-18, 36); g.lineTo(18, 36); g.stroke(); }
  if (P === 'number' || P === 'stripes') {
    if (P === 'stripes') { g.fillStyle = L.trim; for (const x of [-84, -28, 28, 84]) g.fillRect(x - 11, -128, 22, 256); }
    g.font = `900 ${back ? 170 : 104}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = P === 'stripes' ? '#1f4a26' : '#3b2358'; g.strokeText(String(L.num), 0, 8); g.fillStyle = L.trim; g.fillText(String(L.num), 0, 8);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 4; return t;
}
