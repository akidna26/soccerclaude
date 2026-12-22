/** Gim selalu mendatar di HP. Bila layar terkunci tegak (misalnya di dalam aplikasi), #app diputar 90° dan koordinat sentuh ikut dikonversi. */
export const view = { rotated: false };
export function fitView() {
  const a = document.getElementById('app')!, w = innerWidth, h = innerHeight; view.rotated = matchMedia('(pointer:coarse)').matches && h > w; a.classList.toggle('rot', view.rotated);
  a.style.cssText = view.rotated ? `width:${h}px;height:${w}px;right:auto;bottom:auto;transform-origin:0 0;transform:translateX(${w}px) rotate(90deg)` : '';
}
/** Titik sentuh dalam koordinat #app. */
export const pt = (e: { clientX: number; clientY: number }) => view.rotated ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
/** Coba layar penuh + kunci mendatar; kalau browser menolak, rotasi di atas tetap berlaku. */
export async function goLandscape() {
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape'); } catch { /* tidak didukung */ }
}
