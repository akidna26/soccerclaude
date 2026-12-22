"""Tubuh dan baju anak kampung untuk gaya anime (kepala, wajah, dan rambut dibuat di src/view/kepala.ts).
   python3 tools/bake_anak.py <folder ara3d-data/assets>
Memakai data MakeHuman CC0 lewat tools/bake_people.py. Hasil: src/assets/people/anak.bin dan *_kain.webp."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
import bake_people as B
from bake_people import *
def smooth(V, T, n, k=.5, lock=None):
    e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); V = V.copy()
    for _ in range(n):
        s = np.zeros_like(V); c = np.zeros(len(V)); np.add.at(s, e[:, 0], V[e[:, 1]]); np.add.at(s, e[:, 1], V[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); d = s / np.maximum(c, 1)[:, None] - V; d = d if lock is None else d * ~lock[:, None]; V += d * k
    return V
def compact(M):
    ids = sorted({v for f in M['F'] for v in f}); mp = {v: i for i, v in enumerate(ids)}; return dict(M, V=M['V'][ids], W=M['W'][ids], F=[[mp[v] for v in f] for f in M['F']])
def tri(F): return np.array([[f[0], f[i], f[i + 1]] for f in F for i in range(1, len(f) - 1)])
def anak(p):
    P = curl(body(p), .45); out = proxy(f"proxies/outfit_{p['outfit']}.pack", P); J_ = lambda n: joint(P, n)
    ank, knee, hipj, wrist = J_('foot.L____head'), J_('lowerleg01.L____head'), J_('upperleg01.L____head'), J_('wrist.L____head'); cut = knee[1] + p.get('hem', .35)
    fv, _ = clean(out['F'], out['U']); comp = components(fv, len(out['V'])); V = out['V']; on = normals(V, tri(fv)); top = np.zeros(len(V), bool)
    for c in np.unique(comp): k = comp == c; top[k] = V[k, 1].max() > J_('spine02____head')[1] + .4
    # kaus kedodoran: makin ke bawah makin menjauh dari badan; lengan melebar di sekeliling tulang
    ch, wa = J_('spine02____head')[1], hipj[1]; sh, el = J_('upperarm01.L____head'), J_('lowerarm01.L____head'); ax = np.abs(V[:, 0]); low = np.clip((ch + .9 - V[:, 1]) / (ch + .9 - wa), 0, 1.4); arm = np.clip((ax - sh[0] + .1) / .4, 0, 1)
    V = V + on * np.where(top, (1 - arm) * (.06 + p['loose'] * low), .05)[:, None]
    for sg in (1, -1):
        s0, s1 = sh * [sg, 1, 1], el * [sg, 1, 1]; d = s1 - s0; L = np.linalg.norm(d); d = d / L; t = (V - s0) @ d; k = top & (V[:, 0] * sg > 0); c = s0 + np.outer(np.clip(t, 0, None), d); g = 1 + arm * .42 * np.clip(t / L + .35, 0, 1); V[k] = (c + (V - c) * g[:, None])[k]
        k = ~top & (V[:, 0] * sg > 0); a, b = hipj * [sg, 1, 1], knee * [sg, 1, 1]; t = np.clip((a[1] - .3 - V[:, 1]) / (a[1] - .3 - cut), 0, 1.3); c = a + (b - a) * ((a[1] - V[:, 1]) / (a[1] - b[1]))[:, None]; g = 1 + .52 * t; V[k, 0] = (c[:, 0] + (V[:, 0] - c[:, 0]) * g)[k]; V[k, 2] = (c[:, 2] + (V[:, 2] - c[:, 2]) * g)[k]
    lo = np.clip((ch - V[:, 1]) / (ch - V[top, 1].min()), 0, 1) * top * (1 - arm); V[:, 1] -= .62 * lo ** 1.6; V[:, 2] += np.sign(V[:, 2] - hipj[2]) * .10 * lo ** 2
    out['V'] = V; shirt = blender(compact(part(out, lambda f: top[f[0]])), 2200); shorts = blender(compact(part(out, lambda f: not top[f[0]])), 1500, cut=cut)
    for M, n in ((shirt, 3), (shorts, 4)):
        q = np.round(M['V'], 3); _, i, r = np.unique(q, axis=0, return_index=True, return_inverse=True); r = r.ravel(); M['V'] = smooth(M['V'][i], r[M['T']], n, .5)[r]; N = normals(M['V'][i], r[M['T']])[r]; M['N'] = N
    cloth = join([shirt, shorts]); kc = np.r_[np.ones(len(shirt['V'])), np.zeros(len(shorts['V']))]
    # kulit: leher, lengan, tungkai, kaki telanjang
    full = dict(V=P, W=W15, F=[list(map(int, f)) for f in BF], U=[list(map(int, u)) for u in BU], uv=BUV); topn = J_('head____head')[1] + .25; headw = W15[:, HEAD] > .85
    ins = (np.abs(P[:, 0]) < sh[0] - .15) & (P[:, 1] < J_('neck01____head')[1] - .35) & (P[:, 1] > hipj[1] - .4); hidden = ins | ((P[:, 1] <= hipj[1] - .3) & (P[:, 1] > cut + .8) & (W15[:, UAL:FAR + 1].sum(1) < .3))
    vis = lambda f: REG[f[0]] != 255 and not all(hidden[v] for v in f) and all(P[v, 1] < topn for v in f) and not all(headw[v] and P[v, 2] > J_('neck02____head')[2] + .75 for v in f)
    foot = (W15[:, FTL] + W15[:, FTR] > .5) & (P[:, 1] < ank[1] + .12); el_ = J_('lowerarm01.L____head'); hd = wrist - el_; hand = np.zeros(NV, bool)
    for sg in (1, -1): Q = P * [sg, 1, 1]; hand |= (((Q - wrist) @ hd) / np.linalg.norm(hd) > -.22) & (W15[:, FAL if sg > 0 else FAR] > .5)
    shoe, glove = p.get('feet') == 'shoe', p.get('keeper'); isf = lambda f: shoe and all(foot[v] for v in f); isg = lambda f: glove and all(hand[v] for v in f); ms, kd = [], []
    a = blender(compact(part(full, lambda f: vis(f) and not isf(f) and not isg(f))), 4200); ms.append(a); kd.append(np.zeros(len(a['V'])))
    for on_, fn, off, sm, tr, k in ((shoe, isf, .10, 14, 700, 2), (glove, isg, .09, 3, 1200, 3)):
        if not on_: continue
        M = compact(part(full, lambda f: REG[f[0]] != 255 and fn(f))); t = tri(M['F']); M['V'] = smooth(M['V'] + normals(M['V'], t) * off, t, sm, .5); M['V'] = M['V'] + normals(M['V'], t) * off * (1.1 if k == 2 else .5); c = blender(M, tr); ms.append(c); kd.append(np.full(len(c['V']), k))
    skin = join(ms); ks = np.concatenate(kd); ft = tri([f for f in full['F'] if REG[f[0]] != 255]); fn = normals(P, ft); sk = ks == 0; skin['N'][sk] = fn[cKDTree(P[:13380]).query(skin['V'][sk])[1]]
    J = {HIPS: hipj * [0, 1, 0] + [0, .35, 0], SPINE: J_('spine04____head'), CHEST: J_('spine02____head'), HEAD: J_('neck02____head'), TAIL: np.array([0, J_('head____head')[1] + 1.35, -.95])}
    for s_, o in (('L', 0), ('R', 1)): J[UAL + 2 * o] = J_(f'upperarm01.{s_}____head'); J[FAL + 2 * o] = J_(f'lowerarm01.{s_}____head'); J[THL + 3 * o] = J_(f'upperleg01.{s_}____head'); J[SHL + 3 * o] = J_(f'lowerleg01.{s_}____head'); J[FTL + 3 * o] = J_(f'foot.{s_}____head')
    rest = np.array([J[i] for i in range(15)]); ends = np.array([wrist, J_('wrist.R____head')]); sole = skin['V'][:, 1].min(); legl = np.linalg.norm(J[THL] - J[SHL]) + np.linalg.norm(J[SHL] - J[FTL]); sc = .688 / legl; org = np.array([0, sole, J[THL][2]]); fix = lambda v: (v - org) * sc
    b = P[:13380]; b = b[(W15[:13380, HEAD] > .9) & (REG[:13380] != 255)] if (REG[:13380] != 255).any() else b; eye = J_('eye.L____head'); hh = (b[:, 1].max() - eye[1]) * 2; head = fix(np.array([0, eye[1], J_('head____head')[2] + .35])); 
    # lipatan kain yang dilukis: punggungan lembut, ditarik ke bawah dan memusat ke ketiak / selangkangan
    pos, nor, mask = raster(cloth, KIT); own = np.zeros((KIT, KIT), np.uint8); nt = len(shirt['T'])
    for i, u in enumerate(cloth['TU']): cv2.fillConvexPoly(own, np.round(np.stack([u[:, 0], 1 - u[:, 1]], 1) * KIT * 16).astype(np.int32), 255 if i < nt else 128, shift=4)
    q = (pos - org) * sc; X, Y, Z = q[..., 0], q[..., 1], q[..., 2]; a = np.arctan2(X, Z + .02); shm = own > 200; aw = vnoise(q, 7., p['num']) - .5; seed = p['num'] * 3
    rid = lambda n: np.clip(1 - np.abs(2 * n - 1) * 1.15, 0, 1) ** 2.4; ab = np.sqrt(X * X + .0016); sg_ = np.tanh(X / .05); s3 = lambda u, v, sd: rid(vnoise(np.stack([u, v, np.full_like(u, sd * 1.7)], -1), 1., seed + sd))
    arc = a * .16 + aw * .05; f1 = s3(arc * 15, Y * 2.0, 1)                                      # lipatan tegak yang jatuh ke bawah kaus
    f2 = s3((Y + ab * .9) * 10 + aw * 1.2, (Y - ab) * 2.4 + sg_ * 1.5, 2)                       # tarikan dari ketiak ke tengah dada
    f3 = s3((Y - ab * .55) * 9 + aw * 1.2, (Y + ab) * 2.4 + sg_ * 2, 3); f4 = s3(arc * 14, Y * 2.4, 4)
    slv = np.clip((ab - (fix(sh)[0] - .01)) / .03, 0, 1); f5 = s3((Y + ab * .2) * 16 + aw, Z * 5 + np.sign(X) * 4, 5)
    wst = (fix(np.array([0, ch, 0]))[1] + .03 - Y) / .28; w1 = np.clip(wst, 0, 1); h = np.where(shm, (f1 * w1 + f2 * (1 - w1 * .75) * .8) * (1 - slv) + f5 * slv * .8, f4 * .8 + f3 * .55); h = cv2.GaussianBlur(dilate(h.astype(np.float32), mask, 10), (0, 0), 6)
    gx = cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=5) * .5; gy = cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=5) * .5; n = np.stack([-gx, gy, np.ones_like(gx)], -1); n /= np.linalg.norm(n, axis=2, keepdims=True); dark = np.clip((cv2.GaussianBlur(h, (0, 0), 14) - h) * 3 + .5, 0, 1)
    im = np.stack([dark * 255, (n[..., 1] * .5 + .5) * 255, (n[..., 0] * .5 + .5) * 255], -1); cv2.imwrite(f"{OUT}{p['id']}_kain.webp", cv2.resize(im.clip(0, 255).astype(np.uint8), (512, 512), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 86])
    def fin(M, k): c = corner(dict(M, V=fix(M['V']), mo=[np.repeat(k[:, None], 3, 1)])); c['t'] = c.pop('mo')[0][:, 0]; return c
    S_, C = fin(skin, ks), fin(cloth, kc); hem = fix(np.array([0, cut, 0]))[1]; print(p['id'], 'segitiga', len(S_['I']) // 3, len(C['I']) // 3, 'mata', head.round(3), 'kepala', round(hh * sc, 3)); return dict(id=p['id'], rest=fix(rest), wrist=fix(ends), meshes=[S_, C], head=[*head, hh * sc], hem=hem)
M4 = 'male_casualsuit04'; K2 = 'male_casualsuit02'
ANAK = [
    dict(id='bima', age=.56, muscle=.62, weight=.46, num=9, outfit=M4, loose=.42),
    dict(id='ucup', age=.40, muscle=.45, weight=.30, num=7, outfit=M4, loose=.34, hem=.55),
    dict(id='adit', age=.52, muscle=.45, weight=.36, num=8, outfit=M4, loose=.50, feet='shoe', hem=.1),
    dict(id='rara', female=True, age=.48, muscle=.5, weight=.38, num=10, outfit=M4, loose=.36, feet='shoe'),
    dict(id='jabrik', age=.58, muscle=.5, weight=.36, num=1, outfit=K2, loose=.34, keeper=True),
    dict(id='danu', age=.62, muscle=.6, weight=.72, num=4, outfit=M4, loose=.38, keeper=True, hem=.3),
]
def simpan(cs):
    B.OUT = OUT; import types; h0 = open
    pack(cs); os.replace(OUT + 'people.bin', OUT + 'anak.bin')
    # sisipkan data kepala ke header
    z = gzip.decompress(open(OUT + 'anak.bin', 'rb').read()); n = struct.unpack('<I', z[:4])[0]; H = json.loads(z[4:4 + n]); [e.update(head=np.round(c['head'], 5).tolist(), hem=round(float(c['hem']), 4)) for e, c in zip(H, cs)]; j = json.dumps(H, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(OUT + 'anak.bin', 'wb').write(gzip.compress(struct.pack('<I', len(j)) + j + z[4 + n:], 9, mtime=0)); print(os.path.getsize(OUT + 'anak.bin'))
if __name__ == '__main__': simpan([anak(p) for p in ANAK])
