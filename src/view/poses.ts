/** Animasi prosedural: tiap fungsi mengembalikan target pose; Character mencampurnya dengan peredaman. */
const KEYS = ['ox', 'oy', 'oz', 'tx', 'tz', 'hx', 'hy', 'hz', 'hrx', 'hry', 'hrz', 'srx', 'sry', 'srz', 'nrx', 'nry', 'nrz', 'lx', 'ly', 'lz', 'rx', 'ry', 'rz', 'el', 'er', 'flx', 'fly', 'flz', 'frx', 'fry', 'frz', 'fpl', 'fpr'] as const;
export type Pose = Record<(typeof KEYS)[number], number>;
export const basePose = (): Pose => ({ ox: 0, oy: 0, oz: 0, tx: 0, tz: 0, hx: 0, hy: .775, hz: 0, hrx: 0, hry: 0, hrz: 0, srx: .06, sry: 0, srz: 0, nrx: 0, nry: 0, nrz: 0, lx: .10, ly: -.42, lz: .06, rx: -.10, ry: -.42, rz: .06, el: 0, er: 0, flx: .10, fly: .075, flz: .02, frx: -.10, fry: .075, frz: -.02, fpl: 0, fpr: 0 });
export function blend(cur: Pose, to: Pose, dt: number, rate: number) { const k = 1 - Math.exp(-dt * rate); for (const q of KEYS) cur[q] += (to[q] - cur[q]) * k; }
/** Kaki mengejar target dengan ketat (tidak meluncur); badan, lengan, dan kepala memakai pegas sehingga ada ayunan susulan. */
const SOFT: Partial<Record<(typeof KEYS)[number], [number, number]>> = { tx: [15, .7], tz: [15, .62], srx: [24, .55], sry: [26, .6], srz: [20, .55], hrz: [22, .65], nrx: [19, .6], nry: [17, .7], nrz: [17, .6], lx: [28, .55], ly: [26, .5], lz: [30, .6], rx: [28, .55], ry: [26, .5], rz: [30, .6] };
export const zeroPose = (): Pose => Object.fromEntries(KEYS.map(k => [k, 0])) as Pose;
export function follow(cur: Pose, vel: Pose, to: Pose, dt: number, rate: number, snap: number) {
  const k = 1 - Math.exp(-dt * rate), n = Math.max(1, Math.ceil(dt / .01)), h = dt / n;
  for (const q of KEYS) { const s = SOFT[q]; if (!s) { cur[q] += (to[q] - cur[q]) * k; continue; } const w = s[0] * snap; for (let i = 0; i < n; i++) { vel[q] += ((to[q] - cur[q]) * w * w - vel[q] * 2 * s[1] * w) * h; cur[q] += vel[q] * h; } }
}
export const mixPose = (a: Pose, b: Pose, t: number): Pose => { const p = { ...a }; for (const q of KEYS) p[q] = a[q] + (b[q] - a[q]) * t; return p; };
/** Langkah mengikuti arah gerak sebenarnya: menyamping dan mundur tidak lagi memakai langkah maju. */
export function steer(p: Pose, dir: number) { const s = Math.sin(dir), c = Math.cos(dir); for (const [x, z] of [['flx', 'flz'], ['frx', 'frz']] as const) { const f = p[z]; p[z] = f * c; p[x] += f * s * .8; } p.hry += Math.max(-.5, Math.min(.5, Math.atan2(s, Math.abs(c)))) * .6; p.sry -= p.hry * .5; if (c < 0) { p.srx *= .3; p.fpl *= .4; p.fpr *= .4; } return p; }
const { sin, cos, max, min, PI } = Math; const ease = (t: number) => t * t * (3 - 2 * t), cl = (t: number) => t < 0 ? 0 : t > 1 ? 1 : t, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const set = (p: Pose, o: Partial<Pose>) => Object.assign(p, o);

export function idle(t: number, ready = false): Pose {
  const p = basePose(), b = sin(t * 2.2); set(p, { hx: sin(t * .9) * .022, hrz: sin(t * .9) * .05, srz: -sin(t * .9) * .05, hy: .765 + b * .008, srx: .07 + b * .015, ly: -.40, ry: -.40, lz: .10, rz: .10, nry: sin(t * .6) * .18 });
  if (ready) set(p, { hy: .68 + sin(t * 7) * .012, hrx: .22, srx: .16, nrx: -.28, flx: .19, frx: -.19, lx: .22, rx: -.22, ly: -.27 + b * .02, ry: -.27 - b * .02, lz: .20, rz: .20 }); return p;
}
export function run(ph: number, v: number, turn: number, sprint: boolean): Pose {
  const p = basePose(), k = cl(v / 7), A = mix(.10, .43, k), H = mix(.05, .36, k * k * .7 + k * .3), a = ph, b = ph + PI;
  const foot = (q: number) => ({ z: A * sin(q) - .04 * k, y: .075 + H * max(0, cos(q + .75)) ** 1.3 + .10 * k * max(0, sin(q)) * max(0, cos(q)), p: 1.15 * k * max(0, -sin(q - .35)) - .35 * k * max(0, sin(q)) }); const L = foot(a), R = foot(b);
  set(p, { flx: .075, fly: L.y, flz: L.z, fpl: L.p, frx: -.075, fry: R.y, frz: R.z, fpr: R.p, hy: .765 - .035 * k + .045 * k * cos(2 * ph + .5), hrx: .10 * k, hry: -.20 * k * sin(a), srx: mix(.05, sprint ? .30 : .17, k), sry: .26 * k * sin(a), nrx: -.24 * k, nry: -.12 * k * sin(a), hrz: -turn * .16 * k, srz: -turn * .12 * k });
  const arm = (q: number, s: number) => ({ x: s * mix(.09, .13 - .10 * max(0, sin(q)), k), y: mix(-.41, -.27 + .16 * max(0, sin(q)), k), z: mix(.05, .06 + .29 * sin(q), k) }); const l = arm(b, 1), r = arm(a, -1); set(p, { lx: l.x, ly: l.y, lz: l.z, rx: r.x, ry: r.y, rz: r.z, el: .15 * k, er: .15 * k }); return p;
}
/** w: ancang-ancang 0→1, s: ayunan 0→1. Lengan terbuka lebar menyeimbangkan badan. */
/** Siaga saat bola hidup: lutut ditekuk, tumpuan pindah-pindah, tumit terangkat. */
export function alert(t: number): Pose { const p = basePose(), s = sin(t * 5.2), u = Math.abs(s); set(p, { hx: s * .03, hy: .725 + u * .018, hrx: .14, srx: .16, nrx: -.18, hrz: s * .04, srz: -s * .05, flx: .15, frx: -.15, flz: .05, frz: -.05, fpl: .35 * max(0, -s), fpr: .35 * max(0, s), fly: .075 + .03 * max(0, -s), fry: .075 + .03 * max(0, s), lx: .19, rx: -.19, ly: -.29 + s * .02, ry: -.29 - s * .02, lz: .15, rz: .13, el: .15, er: .15 }); return p; }
export function kick(w: number, s: number, big: number): Pose {
  const p = basePose(), W = ease(cl(w)), K = cl(s); const q = K < .28 ? ease(K / .28) : 1, f = K < .28 ? 0 : ease(cl((K - .28) / .5)), out = ease(cl((K - .72) / .28));
  const z = mix(mix(-.12 - .34 * W * (.6 + big * .5), .34, q), .56, f), y = mix(mix(.10 + .30 * W * (.5 + big * .6), .085, q), .22 + .24 * big, f);
  set(p, { hy: .715 - .03 * W * big, hx: .03, hz: .03, hrx: mix(-.10 * W, .08, q), hry: mix(-.50 * W, .55, q) * (.6 + .4 * big), srx: mix(-.16 * W * big, .28 - .30 * f * big, q), sry: mix(.35 * W, -.45, q), srz: .14 * W, nrx: .18 - .10 * f, nry: mix(.25 * W, -.15, q), flx: .13, flz: .10, fly: .075, frx: mix(-.10, .02, q), fry: y, frz: z, fpr: mix(.9 * W, .55, q) - .2 * f, lx: mix(.26, .40, W), ly: mix(-.24, -.02, W * (1 - .4 * f)), lz: mix(.10, .16, W) - .30 * q, rx: mix(-.22, -.40, W), ry: mix(-.24, -.06, W), rz: -.18 * W + .26 * q });
  if (out > 0) { const i = idle(0); for (const n of KEYS) p[n] = mix(p[n], i[n], out); } return p;
}
export function charge(t: number, c: number): Pose { const p = kick(1, 0, .55 + c * .5), j = sin(t * 38) * .006 * c; p.hx += j; p.hy -= .03 * c; p.srx -= .06 * c; p.ly += j * 2; return p; }
export function lunge(t: number): Pose { const p = basePose(), k = ease(cl(t * 2.4)); set(p, { hy: .77 - .16 * k, hrx: .18, srx: .20, frx: -.05, frz: .12 + .42 * k, fry: .09, fpr: -.35 * k, flz: -.30 * k, flx: .13, fpl: .7 * k, lx: .30, ly: -.18, lz: .16, rx: -.26, ry: -.22, rz: -.18, nrx: .05 }); return p; }
export function slide(t: number): Pose { const p = basePose(), k = ease(cl(t * 4)); set(p, { oy: -.31 * k, tx: -.98 * k, hrx: .25 * k, srx: .42 * k, nrx: .38 * k, frx: -.05, fry: .10 + .02, frz: .22 * k, fpr: -.35, flx: .17, fly: .34 * k + .075, flz: .02, fpl: .2, rx: -.28, ry: -.20, rz: -.30 * k, lx: .30, ly: .10 * k - .2, lz: .1 }); return p; }
export function stumble(t: number): Pose { const p = basePose(), w = sin(t * 22) * cl(1 - t); set(p, { hy: .70, hrx: .22 + w * .08, srx: .32, srz: w * .3, hrz: w * .16, flz: .16, frz: -.20, fpr: .6, lx: .36, ly: -.10 + w * .16, lz: .12, rx: -.36, ry: -.10 - w * .16, rz: .12, nrx: -.05 }); return p; }
export function fall(t: number): Pose { const p = basePose(), k = ease(cl(t * 4)), up = ease(cl((t - .55) * 3.2)), q = k * (1 - up); set(p, { oy: -.62 * q, tx: -1.32 * q, hy: .76, srx: .30 * q, nrx: .50 * q, flz: .20 * q, fly: .075 + .18 * q, frz: .05, fry: .075 + .04 * q, lx: .30, ly: -.16, lz: -.18 * q, rx: -.30, ry: -.16, rz: -.18 * q }); return p; }
/** side: +1 terkam ke kiri badan (+x). high: tinggi bola relatif. */
export function dive(t: number, side: number, high: number, down: boolean): Pose {
  const p = basePose(), k = down ? 1 : ease(cl(t * 5.2)), air = down ? 0 : sin(cl(t * 2.1) * PI); const lift = air * (.10 + .26 * high);
  set(p, { tz: -side * 1.38 * k, oy: .10 * k + lift, ox: side * .30 * k, hy: .74, srz: -side * .12 * k, nrz: side * .30 * k, nrx: -.10, srx: .04 });
  const top = { x: side * .10, y: .40, z: .14 }; set(p, side > 0 ? { lx: top.x, ly: top.y, lz: top.z, rx: .16, ry: .37, rz: .18 } : { rx: top.x, ry: top.y, rz: top.z, lx: -.16, ly: .37, lz: .18 });
  const bend = .20 * k; set(p, side > 0 ? { flx: .06, fly: .10 + .06 * k, frx: -.14, fry: .075 + bend, frz: .10 * k, fpl: .8 * k, fpr: .6 * k } : { frx: -.06, fry: .10 + .06 * k, flx: .14, fly: .075 + bend, flz: .10 * k, fpl: .6 * k, fpr: .8 * k }); return p;
}
export function wall(t: number): Pose { const p = basePose(), k = ease(cl(t * 7)), b = sin(t * 40) * .004; set(p, { hy: .77 - .10 * k + b, hrx: .10, srx: -.04, flx: .30 * k + .08, frx: -.30 * k - .08, lx: .40, ly: .16 * k, lz: .14, rx: -.40, ry: .16 * k, rz: .14, nrx: -.05 }); return p; }
export function hold(t: number, v: number, ph: number): Pose { const p = v > .4 ? run(ph, v, 0, false) : idle(t); set(p, { lx: -.08, ly: -.22, lz: .27, rx: .08, ry: -.22, rz: .27, el: .5, er: .5 }); return p; }
export function cheer(t: number, kind: number): Pose {
  const p = basePose(); const j = max(0, sin(t * 7.2 + kind)), s = sin(t * 7.2 + kind);
  if (kind % 3 === 0) set(p, { oy: j * .24, hy: .75 - (1 - j) * .05, lx: .20, ly: .40, lz: .06, rx: -.20, ry: .40, rz: .06, flz: -.12 * j, fly: .075 + .14 * j, fpl: .7 * j, fry: .075 + .06 * j, fpr: .5 * j, nrx: -.22 });
  else if (kind % 3 === 1) set(p, { lx: .42, ly: .10 + s * .06, lz: .02, rx: -.42, ry: .10 - s * .06, rz: .02, srz: s * .16, hrz: -s * .12, hy: .73, hrx: .1, flz: .12 * s, frz: -.12 * s, nrx: -.12 });
  else set(p, { oy: j * .10, rx: -.10, ry: .44, rz: .12 + s * .06, lx: .16, ly: -.18, lz: .12, sry: s * .2, hy: .74, nrx: -.15 }); return p;
}
export function mourn(t: number): Pose { const p = basePose(); set(p, { hy: .72, hrx: .30, srx: .42, nrx: .40, lx: .02, ly: -.34, lz: .22, rx: -.02, ry: -.34, rz: .22, flx: .15, frx: -.15, srz: sin(t * 2) * .03 }); return p; }
export function hero(t: number, k: number): Pose { const p = idle(t); if (k % 3 === 0) set(p, { lx: .03, ly: -.33, lz: .05, el: 1.6, rx: -.03, ry: -.33, rz: .05, er: 1.6, flx: .17, frx: -.17 }); else if (k % 3 === 1) set(p, { rx: -.12, ry: .16, rz: .22, hrz: .06, srz: -.06, flx: .12, frz: .10 }); else set(p, { lx: -.04, ly: -.20, lz: .20, rx: .04, ry: -.17, rz: .23, el: .6, er: .6, flx: .14, frx: -.14 }); return p; }
/** Memasang badan: kuda-kuda lebar, badan condong ke bola, tangan ditahan di belakang. */
export function block(t: number): Pose { const p = basePose(), k = ease(cl(t * 9)); set(p, { hy: .775 - .15 * k, hrx: .12 * k, srx: .16 * k, flx: .10 + .22 * k, frx: -.10 - .22 * k, flz: .06 * k, frz: .04, lx: .17, ly: -.33, lz: -.15 * k, rx: -.17, ry: -.33, rz: -.15 * k, nrx: -.10 }); return p; }
