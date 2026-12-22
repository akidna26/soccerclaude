import * as THREE from 'three';
import type { Look } from './looks';
/** Atlas ekspresi 4x2, seluruhnya digambar kode. */
export const EXPR = { calm: 0, grit: 1, shout: 2, happy: 3, shock: 4, sad: 5, blink: 6, focus: 7 } as const;
export type Expr = keyof typeof EXPR;
export const exprOffset = (e: Expr, v: THREE.Vector2) => { const i = EXPR[e]; v.set((i % 4) * .25, i < 4 ? .5 : 0); };
const S = 256;
const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); return `rgb(${[c.r, c.g, c.b].map((_, i) => { const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16); return Math.round(Math.min(255, v * k)); }).join(',')})`; };
export function faceTexture(L: Look): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S * 2; const g = cv.getContext('2d')!; g.lineCap = g.lineJoin = 'round';
  (Object.keys(EXPR) as Expr[]).forEach(e => { const i = EXPR[e]; g.save(); g.beginPath(); g.rect((i % 4) * S, i < 4 ? 0 : S, S, S); g.clip(); g.translate((i % 4) * S + S / 2, (i < 4 ? 0 : S)); draw(g, L, e); g.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; return t;
}
function draw(g: CanvasRenderingContext2D, L: Look, e: Expr) {
  const ink = '#2a1714', dk = shade(L.skin, .62), ey = 114, ex = 49;
  const open = { calm: 1, grit: .74, shout: 1.02, happy: .0, shock: 1.3, sad: .7, blink: 0, focus: .82 }[e];
  const slant = { calm: 0, grit: 1, shout: .9, happy: -.45, shock: -.7, sad: -1, blink: 0, focus: .8 }[e] * (e === 'calm' ? 1 : .7 + L.brow * .35);
  // rona pipi
  for (const s of [-1, 1]) { const r = g.createRadialGradient(s * 62, 152, 2, s * 62, 152, 30); r.addColorStop(0, 'rgba(214,88,58,.34)'); r.addColorStop(1, 'rgba(214,88,58,0)'); g.fillStyle = r; g.fillRect(s * 62 - 32, 120, 64, 64); }
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * ex, ey); g.scale(s * 1.27, 1.27); // +x = ke luar
    const w = 25, h = 19 * open;
    if (open === 0) { g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); if (e === 'happy') { g.moveTo(-23, 8); g.quadraticCurveTo(0, -17, 24, 7); } else { g.moveTo(-23, 0); g.quadraticCurveTo(0, 10, 24, 0); } g.stroke(); }
    else {
      const inY = slant > 0 ? slant * 6 : 0, outY = slant < 0 ? -slant * 5 : -2;
      const eye = () => { g.beginPath(); g.moveTo(-w + 1, 3 + inY * .5); g.bezierCurveTo(-w + 7, -h * .95 + inY, w - 12, -h * 1.12 + outY * .4, w, -2 + outY); g.bezierCurveTo(w - 3, h * .85, -w + 14, h * 1.0, -w + 1, 3 + inY * .5); g.closePath(); };
      eye(); g.fillStyle = '#fff8ee'; g.fill(); g.save(); eye(); g.clip();
      const ir = e === 'shock' ? 9.5 : 14.5, iy = e === 'sad' ? 3 : 0; const gr = g.createLinearGradient(0, -ir, 0, ir * 1.1); gr.addColorStop(0, '#1f100d'); gr.addColorStop(.55, '#4d281a'); gr.addColorStop(1, '#a2622f'); g.fillStyle = gr; g.beginPath(); g.ellipse(-2, iy, ir * .86, ir * 1.12, 0, 0, 7); g.fill(); g.fillStyle = '#140a09'; g.beginPath(); g.ellipse(-2, iy, ir * .4, ir * .55, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(70,35,35,.33)'; g.fillRect(-w, -h - 6, w * 2, 11); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-2 - s * 5, iy - 6, 4.6, 5.2, 0, 0, 7); g.fill(); g.beginPath(); g.arc(-2 + s * 5, iy + 6, 2.3, 0, 7); g.fill(); g.restore();
      g.strokeStyle = ink; g.lineWidth = L.lash ? 7 : 6; g.beginPath(); g.moveTo(-w, 4 + inY * .5); g.bezierCurveTo(-w + 7, -h * .95 + inY, w - 12, -h * 1.12 + outY * .4, w + 1, -2 + outY); g.stroke(); if (L.lash) { g.lineWidth = 4; g.beginPath(); g.moveTo(w - 1, -3 + outY); g.lineTo(w + 9, -10 + outY); g.moveTo(w - 6, -8 + outY); g.lineTo(w + 2, -16 + outY); g.stroke(); }
      g.lineWidth = 2; g.strokeStyle = 'rgba(70,30,25,.75)'; g.beginPath(); g.moveTo(-w + 14, h * .8); g.quadraticCurveTo(4, h * .95, w - 5, h * .5); g.stroke();
    }
    // alis
    const by = -31 - (e === 'shock' ? 11 : e === 'happy' ? 6 : 0) - open * 2, bt = L.lash ? 5 : 8.5; g.fillStyle = L.hairStyle === 'hijab' || L.hairStyle === 'cap' ? '#2a1c18' : L.hair; g.beginPath(); g.moveTo(-26, by + slant * 11 + 2); g.quadraticCurveTo(0, by - 7 + slant * 1, 30, by - slant * 6 + 3); g.quadraticCurveTo(2, by + bt * .6 - 2 + slant * 2, -25, by + slant * 11 + bt + 1); g.closePath(); g.fill(); g.restore();
  }
  // hidung
  g.strokeStyle = dk; g.lineWidth = 3; g.beginPath(); g.moveTo(5, 134); g.quadraticCurveTo(10, 146, 1, 149); g.stroke(); g.fillStyle = 'rgba(255,240,215,.5)'; g.beginPath(); g.ellipse(-3, 139, 3, 5, 0, 0, 7); g.fill();
  // mulut
  const my = 186; g.strokeStyle = ink; g.lineWidth = 4.2; g.fillStyle = '#6b1f1f';
  const mouth = (w: number, top: number, bot: number, teeth: boolean, tongue: boolean) => { const path = () => { g.beginPath(); g.moveTo(-w, my + top); g.quadraticCurveTo(0, my + top + 5, w, my + top); g.quadraticCurveTo(w * .72, my + bot, 0, my + bot); g.quadraticCurveTo(-w * .72, my + bot, -w, my + top); g.closePath(); }; path(); g.fill(); g.save(); g.clip(); if (tongue) { g.fillStyle = '#d9695c'; g.beginPath(); g.ellipse(0, my + bot, w * .6, (bot - top) * .38, 0, 0, 7); g.fill(); } if (teeth) { g.fillStyle = '#fffaf0'; g.fillRect(-w, my + top - 3, w * 2, 10); } g.restore(); path(); g.stroke(); };
  if (e === 'calm' || e === 'blink') { g.beginPath(); g.moveTo(-17, my); g.quadraticCurveTo(2, my + 8, 19, my - 3); g.stroke(); }
  if (e === 'focus') { g.beginPath(); g.moveTo(-15, my + 2); g.quadraticCurveTo(0, my - 3, 17, my); g.stroke(); }
  if (e === 'grit') { g.beginPath(); g.moveTo(-28, my - 7); g.quadraticCurveTo(0, my - 1, 28, my - 10); g.quadraticCurveTo(25, my + 13, 2, my + 13); g.quadraticCurveTo(-23, my + 13, -28, my - 7); g.closePath(); g.fillStyle = '#fffaf0'; g.fill(); g.stroke(); g.lineWidth = 1.8; g.beginPath(); g.moveTo(-25, my + 3); g.lineTo(25, my + 1); for (const x of [-14, -4, 6, 16]) { g.moveTo(x, my - 3); g.lineTo(x, my + 11); } g.stroke(); }
  if (e === 'shout') mouth(29, -14, 32, true, true); if (e === 'happy') mouth(29, -9, 22, true, true); if (e === 'shock') mouth(12, -8, 20, false, false);
  if (e === 'sad') { g.beginPath(); g.moveTo(-16, my + 7); g.quadraticCurveTo(0, my - 7, 16, my + 7); g.stroke(); }
  if (L.plaster) { g.save(); g.translate(72, 150); g.rotate(-.35); g.fillStyle = '#efd1a4'; g.strokeStyle = '#a97b52'; g.lineWidth = 2; g.beginPath(); g.roundRect(-16, -6, 32, 12, 5); g.fill(); g.stroke(); g.restore(); }
}
/** Motif kaos orisinal: dino, kucing robot, pahlawan bertopeng, lambang klub fiktif. */
export function printTexture(L: Look, back: boolean): THREE.CanvasTexture | null {
  const P = L.print; if (P === 'none' || (back && !['number', 'stripes'].includes(P))) return null;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!; g.lineCap = g.lineJoin = 'round'; g.translate(128, 128); const O = '#3a2a2a'; g.strokeStyle = O; g.lineWidth = 6;
  const E = (x: number, y: number, a: number, b: number, c: string, st = true) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); if (st) g.stroke(); };
  if (P === 'dino') { g.fillStyle = '#3f9c62'; g.beginPath(); g.moveTo(-88, 58); g.quadraticCurveTo(-40, 58, -30, 10); g.quadraticCurveTo(-28, -70, 30, -76); g.quadraticCurveTo(88, -74, 82, -34); g.lineTo(38, -22); g.quadraticCurveTo(56, 40, 34, 78); g.lineTo(-34, 78); g.quadraticCurveTo(-54, 84, -88, 58); g.fill(); g.stroke(); g.fillStyle = '#e8553d'; for (const [x, y] of [[-8, -66], [-30, -36], [-38, 0], [-56, 34]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - 24, y - 12); g.lineTo(x - 9, y + 18); g.fill(); g.stroke(); } E(34, -50, 9, 11, '#fff'); E(36, -49, 3, 5, O, false); }
  if (P === 'robocat') { g.fillStyle = '#e7eef2'; g.beginPath(); g.moveTo(-62, -24); g.lineTo(-56, -84); g.lineTo(-22, -56); g.lineTo(22, -56); g.lineTo(56, -84); g.lineTo(62, -24); g.lineTo(62, 28); g.quadraticCurveTo(0, 62, -62, 28); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#23344a'; g.beginPath(); g.roundRect(-44, -30, 88, 34, 14); g.fill(); g.stroke(); E(-20, -13, 9, 9, '#5ff0d2', false); E(20, -13, 9, 9, '#5ff0d2', false); g.beginPath(); g.moveTo(-14, 22); g.quadraticCurveTo(0, 32, 14, 22); g.stroke(); g.beginPath(); g.moveTo(0, -56); g.lineTo(0, -92); g.stroke(); E(0, -98, 9, 9, '#f2a93b'); g.fillStyle = '#f2a93b'; g.beginPath(); g.roundRect(-34, 58, 68, 34, 8); g.fill(); g.stroke(); }
  if (P === 'hero') { g.fillStyle = '#f7d84b'; g.beginPath(); for (let i = 0; i < 20; i++) { const r = i % 2 ? 78 : 108, a = i / 20 * 6.283; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); E(0, 0, 56, 64, '#2f6d8f'); g.fillStyle = '#f5efe0'; g.beginPath(); g.moveTo(-50, -14); g.quadraticCurveTo(-22, -30, 0, -6); g.quadraticCurveTo(22, -30, 50, -14); g.quadraticCurveTo(38, 18, 0, 8); g.quadraticCurveTo(-38, 18, -50, -14); g.fill(); g.stroke(); g.fillStyle = '#d2382f'; g.beginPath(); g.moveTo(0, -30); g.lineTo(-14, -88); g.lineTo(14, -88); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-18, 36); g.lineTo(18, 36); g.stroke(); }
  if (P === 'number' || P === 'stripes') {
    if (P === 'stripes') { g.fillStyle = L.trim; for (const x of [-84, -28, 28, 84]) g.fillRect(x - 11, -128, 22, 256); }
    g.font = `900 ${back ? 170 : 104}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = P === 'stripes' ? '#1f4a26' : '#3b2358'; g.strokeText(String(L.num), 0, 8); g.fillStyle = L.trim; g.fillText(String(L.num), 0, 8);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; return t;
}
