/** Kamera maya tempat lukisan arena "difoto". Harus sama dengan tools/bake_arena.py. */
export const PAINT = { f: 1500, cx: 835, cy: 470.5, h: 13.9, z: 26.3, th: 24.1 * Math.PI / 180, w: 1672, stripH: 404 };
/** Titik dunia pada bidang tegak z=pz yang terlihat di piksel (u,v). */
export function unproject(u: number, v: number, pz: number): [number, number, number] {
  const dx = (u - PAINT.cx) / PAINT.f, dy = (v - PAINT.cy) / PAINT.f, c = Math.cos(PAINT.th), s = Math.sin(PAINT.th);
  const wy = -(dy * c + s), wz = -(c - dy * s); const t = (pz - PAINT.z) / wz; return [dx * t, PAINT.h + wy * t, pz];
}
