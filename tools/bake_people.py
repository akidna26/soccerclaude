"""Merakit pemain realistis dari data MakeHuman CC0 (paket npm `ara3d-data`).
   python3 tools/bake_people.py <folder ara3d-data/assets>
Butuh numpy, scipy, opencv-python, dan bpy (Blender sebagai modul). Hasil: src/assets/people/*.webp dan people.bin (gzip)."""
import sys, gzip, struct, json, os, zlib
import numpy as np, cv2, bpy, bmesh
from scipy.spatial import cKDTree
D = sys.argv[1].rstrip('/') + '/'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/assets/people/'); os.makedirs(OUT, exist_ok=True)
DT = {'Uint32Array': '<u4', 'Uint16Array': '<u2', 'Uint8Array': 'u1', 'Float32Array': '<f4', 'Int16Array': '<i2'}
def load(f):
    b = open(D + f, 'rb').read(); b = gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b
    n = struct.unpack('<I', b[4:8])[0]; j = json.loads(b[8:8 + n]); o = (8 + n + 3) // 4 * 4
    return j['meta'], {a['name']: np.frombuffer(b, DT[a['type']], a['length'], o + a['offset']) for a in j['arrays']}
BM, BA = load('base.pack'); TM, TA = load('targets.pack')
BASE = BA['positions'].reshape(-1, 3).astype(float); REG = BA['regions']
# weight per vertex -> 15 tulang gim
HIPS, SPINE, CHEST, HEAD, UAL, FAL, UAR, FAR, THL, SHL, FTL, THR, SHR, FTR, TAIL = range(15)
def bonemap(n):
    s = 0 if n.endswith('.L') else 2 if n.endswith('.R') else None; leg = 0 if n.endswith('.L') else 3
    if n.startswith('upperarm'): return UAL + s
    if n.startswith(('lowerarm', 'wrist', 'finger', 'metacarpal')): return FAL + s
    if n.startswith('upperleg'): return THL + leg
    if n.startswith('lowerleg'): return SHL + leg
    if n.startswith(('foot', 'toe')): return FTL + leg
    if n in ('root', 'spine05') or n.startswith('pelvis'): return HIPS
    if n in ('spine04', 'spine03'): return SPINE
    if n in ('spine02', 'spine01') or n.startswith(('clavicle', 'shoulder', 'breast')): return CHEST
    return HEAD
names = [b['name'] for b in BM['bones']]; NV = len(BASE)
VW = np.zeros((NV, len(names)))
for v in range(NV):
    a, b = BA['wOff'][v], BA['wOff'][v + 1]; VW[v, BA['wBone'][a:b]] = BA['wVal'][a:b]
W15 = np.zeros((NV, 15))
for i, n in enumerate(names):
    if n == 'neck01': W15[:, CHEST] += VW[:, i] * .5; W15[:, HEAD] += VW[:, i] * .5
    else: W15[:, bonemap(n)] += VW[:, i]
W15 /= np.maximum(W15.sum(1, keepdims=True), 1e-9)
def target(n):
    e = TM['targets'].get(n)
    if e is None: print('  target tidak ada', n); return None
    o, c, q = e; out = []
    for a in 'xyz':
        r = (TA[a + 'lo'][o:o + c].astype(np.uint16) | TA[a + 'hi'][o:o + c].astype(np.uint16) << 8).view(np.int16).astype(np.int64)
        out.append(np.cumsum(r).astype(np.int16) * q if DELTA else r * q)
    ix = TA['idx'][o:o + c].astype(np.int64)
    if DELTA: ix = np.cumsum(ix) & 0xffff
    return ix, np.stack(out, 1)
# tentukan cara penyandian selisih dari kewajaran hasil
DELTA = False
o, c, q = TM['targets']['head/head-oval']; ix = TA['idx'][o:o + c]; DELTA = not bool(np.all(np.diff(ix.astype(int)) > 0)); print('delta', DELTA, ix[:8])
def morph(P, n, w):
    if abs(w) < 1e-4: return
    t = target(n)
    if t: P[t[0]] += t[1] * w
def body(p):
    P = BASE.copy(); g = 'female' if p.get('female') else 'male'; y = p['age']; ages = {'child': 1 - y, 'young': y} if y <= 1 else {'young': 2 - y, 'old': y - 1}
    mu = p.get('muscle', .5); mus = {'minmuscle': max(0, 1 - 2 * mu), 'averagemuscle': 1 - abs(2 * mu - 1), 'maxmuscle': max(0, 2 * mu - 1)}
    we = p.get('weight', .5); wei = {'minweight': max(0, 1 - 2 * we), 'averageweight': 1 - abs(2 * we - 1), 'maxweight': max(0, 2 * we - 1)}
    for a, wa in ages.items():
        for r, wr in p.get('race', {'asian': 1}).items(): morph(P, f'macrodetails/{r}-{g}-{a}', wa * wr)
        for m, wm in mus.items():
            for k, wk in wei.items():
                w = wa * wm * wk; morph(P, f'macrodetails/universal-{g}-{a}-{m}-{k}', w); morph(P, f'macrodetails/proportions/{g}-{a}-{m}-{k}-idealproportions', w * p.get('ideal', .6))
    for n, w in p.get('mod', {}).items():
        for q in (['l-', 'r-'] if '@' in n else ['']): morph(P, n.replace('@', q), w)
    return P
def joint(P, n): return P[BM['joints'][n]].mean(0)
def quads(sizes, *arr):
    o = np.concatenate([[0], np.cumsum(sizes.astype(int))]); return [[a[o[i]:o[i + 1]] for i in range(len(sizes))] for a in arr]
BF = BA['faceVerts'].reshape(-1, 4); BU = BA['faceUVs'].reshape(-1, 4); BUV = BA['uvs'].reshape(-1, 2)
def proxy(f, P):
    m, a = load(f); R = a['refs'].reshape(-1, 3); w = a['weights'].reshape(-1, 3); of = a['offsets'].reshape(-1, 3).astype(float); sc = np.ones(3)
    for i, s in enumerate(m['scale']):
        if s: sc[i] = abs(P[s[0], i] - P[s[1], i]) / s[2]
    V = (P[R] * w[..., None]).sum(1) + of * sc; W = (W15[R] * np.maximum(w, 0)[..., None]).sum(1); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    if 'faceSizes' in a and len(a['faceSizes']): F, U = quads(a['faceSizes'], a['faceVerts'], a['faceUVs'])
    else: F, U = list(a['faceVerts'].reshape(-1, 4)), list(a['faceUVs'].reshape(-1, 4))
    F = [list(dict.fromkeys(map(int, f))) and list(map(int, f)) for f in F]; return dict(V=V, W=W, F=F, U=[list(map(int, u)) for u in U], uv=a['uvs'].reshape(-1, 2), hide=set(map(int, a.get('deleteVerts', []))))
def clean(F, U):
    f2, u2 = [], []
    for f, u in zip(F, U):
        ff, uu = [], []
        for a, b in zip(f, u):
            if a not in ff: ff.append(a); uu.append(b)
        if len(ff) > 2: f2.append(ff); u2.append(uu)
    return f2, u2
def blender(M, tris=None, cut=None, keep=True):
    """Potong/sederhanakan mesh. Atribut (bobot, morf) disalin dari titik terdekat pada mesh asal."""
    F, U = clean(M['F'], M['U']); me = bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in M['V']], [], F); lay = me.uv_layers.new(name='u'); fl = [M['uv'][i] for u in U for i in u]
    lay.data.foreach_set('uv', np.array(fl, np.float32).ravel()); ob = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(ob)
    if cut is not None:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, cut, 0), plane_no=(0, 1, 0), clear_inner=True); bm.to_mesh(me); bm.free()
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces[:]); n = len(bm.faces); bm.to_mesh(me); bm.free()
    if tris and n > tris:
        md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = tris / n; md.use_symmetry = False; dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); me = me2
    me.calc_loop_triangles(); V = np.array([v.co[:] for v in me.vertices]); lv = np.array([l.vertex_index for l in me.loops]); luv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get('uv', luv); luv = luv.reshape(-1, 2)
    T = np.array([t.loops[:] for t in me.loop_triangles]); bpy.data.objects.remove(ob); d, i = cKDTree(M['V']).query(V, k=3); w = 1 / (d + 1e-5); w /= w.sum(1, keepdims=True)
    r = dict(V=V, T=lv[T], TU=luv[T], W=(M['W'][i] * w[..., None]).sum(1))
    if 'mo' in M: r['mo'] = [(m[i] * w[..., None]).sum(1) for m in M['mo']]
    return r
def normals(V, T):
    n = np.zeros_like(V); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    for k in range(3): np.add.at(n, T[:, k], f)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
def corner(M):
    """Pecah titik per (titik, uv) supaya siap untuk GPU."""
    n = normals(M['V'], M['T']) if 'N' not in M else M['N']; key = {}; idx = []; vi = []; uv = []
    for t, u in zip(M['T'], M['TU']):
        for a, b in zip(t, u):
            k = (int(a), round(float(b[0]) * 8192), round(float(b[1]) * 8192))
            if k not in key: key[k] = len(vi); vi.append(a); uv.append(b)
            idx.append(key[k])
    vi = np.array(vi); r = dict(V=M['V'][vi], N=n[vi], uv=np.array(uv), W=M['W'][vi], I=np.array(idx))
    if 'mo' in M: r['mo'] = [m[vi] for m in M['mo']]
    return r
def join(ms):
    o = 0; T = []
    for m in ms: T.append(m['T'] + o); o += len(m['V'])
    N = [m.get('N', None) if m.get('N', None) is not None else normals(m['V'], m['T']) for m in ms]
    return dict(V=np.concatenate([m['V'] for m in ms]), N=np.concatenate(N), T=np.concatenate(T), TU=np.concatenate([m['TU'] for m in ms]), W=np.concatenate([m['W'] for m in ms]))
def tex(f): return cv2.imread(D + 'textures/' + f, cv2.IMREAD_UNCHANGED)
def curl(P, amt):
    """Lemaskan jari: tekuk tiap ruas sebelum mesh diikat ke kerangka."""
    Q = P.copy()
    for s in 'LR':
        sg = 1 if s == 'L' else -1; pal = np.cross(joint(P, f'finger2-1.{s}____head') - joint(P, f'wrist.{s}____head'), joint(P, f'finger5-1.{s}____head') - joint(P, f'finger2-1.{s}____head')) * sg; pal /= np.linalg.norm(pal)
        for f in range(2, 6):
            for k in (3, 2, 1):
                n = f'finger{f}-{k}.{s}'; h = joint(P, n + '____head'); d = joint(P, n + '____tail') - h; ax = np.cross(d, pal); ax /= np.linalg.norm(ax); a = amt * (1.1 if k > 1 else .8)
                w = sum(VW[:, names.index(f'finger{f}-{j}.{s}')] for j in range(k, 4)); r = Q - h; c, si = np.cos(a), np.sin(a); rot = r * c + np.cross(ax, r) * si + ax * (r @ ax)[:, None] * (1 - c); Q = Q + (rot - r) * w[:, None]
    return Q
UNITS = {'blink': ['eye-left-closure', 'eye-right-closure'], 'open': ['mouth-open'], 'smile': ['mouth-corner-puller', 'mouth-part-later'], 'brow': ['eyebrows-left-down', 'eyebrows-right-down']}
def expr(P, k, race='asian'):
    Q = np.zeros_like(P)
    for n in UNITS[k]:
        t = target(f'expression/units/{race}/{n}') if n[-1] != '/' else None
        if t: Q[t[0]] += t[1]
    return Q
def raster(M, S):
    """Posisi istirahat dan normal untuk setiap texel."""
    pos = np.zeros((S, S, 3), np.float32); nor = np.zeros((S, S, 3), np.float32); mask = np.zeros((S, S), bool); N = normals(M['V'], M['T'])
    for t, u in zip(M['T'], M['TU']):
        p = np.stack([u[:, 0] * S, (1 - u[:, 1]) * S], 1); x0, y0 = np.floor(p.min(0) - 1).astype(int).clip(0, S - 1); x1, y1 = np.ceil(p.max(0) + 1).astype(int).clip(0, S - 1)
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
        if abs(d) < 1e-9: continue
        a = ((p[1, 1] - p[2, 1]) * (gx - p[2, 0]) + (p[2, 0] - p[1, 0]) * (gy - p[2, 1])) / d; b = ((p[2, 1] - p[0, 1]) * (gx - p[2, 0]) + (p[0, 0] - p[2, 0]) * (gy - p[2, 1])) / d; c = 1 - a - b; e = .6 / max(1, np.ptp(p, 0).max()) + .02
        k = (a > -e) & (b > -e) & (c > -e); yy, xx = np.nonzero(k); B = np.stack([a[k], b[k], c[k]], 1); pos[yy + y0, xx + x0] = B @ M['V'][t]; nor[yy + y0, xx + x0] = B @ N[t]; mask[yy + y0, xx + x0] = True
    return pos, nor, mask
def vnoise(p, f, seed=0):
    q = p * f + seed * 17.3; i = np.floor(q).astype(int); f_ = q - i; f_ = f_ * f_ * (3 - 2 * f_); r = 0
    for k in range(8):
        o = np.array([k & 1, k >> 1 & 1, k >> 2]); h = ((i + o) @ np.array([127, 311, 74])); h = (np.sin(h * 1.37 + seed) * 43758.5453) % 1; r = r + h * np.prod(np.where(o, f_, 1 - f_), -1)
    return r
def dilate(im, mask, n=6):
    im = im.astype(np.float32); m = mask.astype(np.float32)
    for _ in range(n):
        k = np.ones((3, 3), np.float32); s = cv2.filter2D(m, -1, k); v = cv2.filter2D(im * (m[..., None] if im.ndim == 3 else m), -1, k); g = (m == 0) & (s > 0); im[g] = v[g] / (s[g][:, None] if im.ndim == 3 else s[g]); m[g] = 1
    return im

# ---------------------------------------------------------------- pemain
KIT = 1024
def part(M, keepf):
    ks = [i for i, f in enumerate(M['F']) if keepf(f)]; return dict(M, F=[M['F'][i] for i in ks], U=[M['U'][i] for i in ks])
def components(F, n):
    p = list(range(n))
    def r(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for f in F:
        for k in f[1:]: p[r(k)] = r(f[0])
    return np.array([r(i) for i in range(n)])
def player(p):
    P = curl(body(p), .38); keeper = p.get('keeper'); race = 'asian'
    out = proxy(f"proxies/outfit_{p['outfit']}.pack", P); shoes = proxy('proxies/shoes_shoes06.pack', P); hair = proxy(f"proxies/hair_{p['hair']}.pack", P); eyes = proxy('proxies/eyes_low-poly.pack', P); brow = proxy(f"proxies/eyebrows_{p.get('brow', 'eyebrow001')}.pack", P)
    knee = joint(P, 'lowerleg01.L____head')[1]; hipj = joint(P, 'upperleg01.L____head'); ank = joint(P, 'foot.L____head'); wrist = joint(P, 'wrist.L____head'); cut = knee + .75
    legy = P[:, 1] < cut + .55; out['hide'] = {v for v in out['hide'] if not (legy[v] and W15[v, UAL:FAR + 1].sum() < .3)}
    # kelonggaran kain: kaus menjauh dari badan, celana melebar ke bawah
    fv, fu = clean(out['F'], out['U']); tri = np.array([[f[0], f[i], f[i + 1]] for f in fv for i in range(1, len(f) - 1)]); on = normals(out['V'], tri); comp = components(fv, len(out['V'])); V = out['V']
    top = np.zeros(len(V), bool)
    for c in np.unique(comp):
        k = comp == c; top[k] = V[k, 1].max() > joint(P, 'spine02____head')[1] + .4
    loose = p.get('loose', .10); sx = abs(joint(P, 'upperarm01.L____head')[0]); V = V + on * np.where(top, np.where(np.abs(V[:, 0]) > sx - .25, .02, loose), .05)[:, None]
    for sg, jn in ((1, 'L'), (-1, 'R')):
        k = ~top & (V[:, 0] * sg > 0); ax = joint(P, f'upperleg01.{jn}____head'); bx = joint(P, f'lowerleg01.{jn}____head'); t = np.clip((ax[1] - .3 - V[:, 1]) / (ax[1] - .3 - cut), 0, 1.3); c = ax + (bx - ax) * ((ax[1] - V[:, 1]) / (ax[1] - bx[1]))[:, None]; s = 1 + .30 * t; V[k, 0] = (c[:, 0] + (V[:, 0] - c[:, 0]) * s)[k]; V[k, 2] = (c[:, 2] + (V[:, 2] - c[:, 2]) * s)[k]
    out['V'] = V; tk = part(out, lambda f: top[f[0]]); bk = part(out, lambda f: not top[f[0]])
    used = lambda M: M
    def compact(M):
        ids = sorted({v for f in M['F'] for v in f}); mp = {v: i for i, v in enumerate(ids)}; r = dict(M, V=M['V'][ids], W=M['W'][ids], F=[[mp[v] for v in f] for f in M['F']])
        if 'mo' in M: r['mo'] = [m[ids] for m in M['mo']]
        return r
    shirt = blender(compact(tk), 1700); shorts = blender(compact(bk), 1100, cut=cut)
    cloth = join([shirt, shorts]); cloth['kind'] = np.r_[np.ones(len(shirt['V'])), np.zeros(len(shorts['V']))]
    # kulit: hanya bagian yang tampak
    hide = out['hide'] | shoes['hide']; sock = p.get('sock', .62) * (knee - ank[1]) + ank[1]
    vis = lambda f: not all(v in hide for v in f) and REG[f[0]] != 255
    leg = W15[:, SHL] + W15[:, SHR] + W15[:, FTL] + W15[:, FTR] > .5; hand = np.zeros(NV, bool); ha = joint(P, 'lowerarm01.L____head'); hd = wrist - ha
    for sg in (1, -1): Q = P * [sg, 1, 1]; hand |= (((Q - wrist) @ hd) / np.linalg.norm(hd) > -.15) & (W15[:, FAL if sg > 0 else FAR] > .5)
    full = dict(V=P, W=W15, F=[list(map(int, f)) for f in BF], U=[list(map(int, u)) for u in BU], uv=BUV)
    isock = lambda f: leg[f[0]] and all(P[v, 1] < sock for v in f); iglove = lambda f: keeper and all(hand[v] for v in f)
    headv = W15[:, HEAD] > .5; mo = [expr(P, k) for k in ('blink', 'open', 'smile', 'brow')]
    face = compact(part(dict(full, mo=mo), lambda f: vis(f) and headv[f[0]] and headv[f[1]])); limb = compact(part(dict(full, mo=mo), lambda f: vis(f) and not (headv[f[0]] and headv[f[1]]) and not isock(f) and not iglove(f)))
    fc = blender(face, 2600); lb = blender(limb, 1700); skin = join([fc, lb]); skin['mo'] = [np.concatenate([a, b]) for a, b in zip(fc['mo'], lb['mo'])]
    # sambungan kepala dan badan: samakan normal dari mesh penuh
    ft = np.concatenate([BF[:, [0, 1, 2]], BF[:, [0, 2, 3]]]); fn = normals(P, ft[(REG[ft[:, 0]] != 255)]); skin['N'] = fn[cKDTree(P[:13380]).query(skin['V'])[1]]
    # perlengkapan: sepatu, kaus kaki, sarung tangan, mata, alis, rambut -> satu atlas 1024 beralfa
    A = np.zeros((KIT, KIT, 4), np.uint8); boxes = {'hair': (0, 0, 512), 'shoe': (512, 0, 512), 'eye': (0, 512, 256), 'brow': (256, 512, 256), 'sock': (512, 512, 256), 'glove': (768, 512, 256)}
    def place(n, im):
        x, y, s = boxes[n]; im = im if im.shape[2] == 4 else np.dstack([im, np.full(im.shape[:2], 255, np.uint8)]); A[y:y + s, x:x + s] = cv2.resize(im, (s, s), interpolation=cv2.INTER_AREA)
    def remap(M, n): x, y, s = boxes[n]; u = np.clip(M['TU'], .004, .996); M['TU'] = np.stack([(x + u[..., 0] * s) / KIT, 1 - (y + (1 - u[..., 1]) * s) / KIT], -1); return M
    h = tex(f"hair_{p['hair']}.png").astype(np.float32); al = h[..., 3:]; g = h[..., :3].mean(2, keepdims=True); g = g / max(1, np.percentile(g[al[..., 0] > 128], 92)); h[..., :3] = np.clip(g * np.array(p.get('hairc', (26, 28, 34)))[None, None], 0, 255); hb = dilate(h[..., :3], al[..., 0] > 60, 10); place('hair', np.dstack([hb, al]).clip(0, 255).astype(np.uint8))
    s = tex('outfit_shoes06.jpg'); s = cv2.inpaint(s, cv2.dilate(np.uint8(np.where(np.hypot(*np.meshgrid(np.arange(1024) - 1000, np.arange(1024) - 1040)) < 0, 1, 0)), None), 3, cv2.INPAINT_TELEA)
    k = s.shape[0] / 480; x0, x1, y0, y1 = [int(q * k) for q in (222, 262, 398, 432)]; mk = np.zeros(s.shape[:2], np.uint8); mk[y0:y1, x0:x1] = 255; s = cv2.inpaint(s, mk, 5, cv2.INPAINT_TELEA)
    hsv = cv2.cvtColor(s, cv2.COLOR_BGR2HSV).astype(np.float32); blue = np.clip((hsv[..., 1] - 60) / 80, 0, 1) * (np.abs(hsv[..., 0] - 110) < 20); lum = s.astype(np.float32).max(2) / 150; col = np.array(p['shoe'][::-1], np.float32); s = s * (1 - blue[..., None]) + np.clip(lum[..., None] * col, 0, 255) * blue[..., None]; place('shoe', np.clip(s, 0, 255).astype(np.uint8))
    e = tex('eyes_darkbrown.png'); place('eye', e); b = tex(f"eyebrows_{p.get('brow', 'eyebrow001')}.png"); b[..., :3] = (b[..., :3] * .35).astype(np.uint8); place('brow', b)
    yy, xx = np.mgrid[0:256, 0:256]; kn = 226 + 12 * np.sin(xx * 1.6) + 6 * np.sin(yy * .9); place('sock', np.repeat(kn[..., None], 3, 2).astype(np.uint8)); gl = 214 + 16 * ((xx // 10 + yy // 10) % 2); place('glove', np.repeat(gl[..., None], 3, 2).astype(np.uint8))
    parts = []; tint = []
    def shell(fn, off, n, tr):
        M = compact(part(full, lambda f: REG[f[0]] != 255 and fn(f) and not (n == 'sock' and all(v in shoes['hide'] for v in f)))); t = np.array([[f[0], f[i], f[i + 1]] for f in M['F'] for i in (1, 2)]); M['V'] = M['V'] + normals(M['V'], t) * off; c = blender(M, tr)
        v = c['V']; ang = np.arctan2(v[:, 0] - np.sign(v[:, 0]) * abs(ank[0]), v[:, 2]) / 6.2832 + .5; c['TU'] = np.stack([ang[c['T']] % 1, ((v[:, 1] * .5) % 1)[c['T']]], -1); sp = np.ptp(c['TU'][..., 0], axis=1) > .5; q = c['TU'][sp]; q[..., 0] = np.where(q[..., 0] < .5, .99, q[..., 0]); c['TU'][sp] = q
        if n == 'sock': vv = c['TU'][..., 1]; c['TU'][..., 1] = np.where(np.ptp(vv, axis=1)[:, None] > .5, .5, vv)
        return remap(c, n)
    def add(M, tn): parts.append(M); tint.append(np.full(len(M['V']), tn))
    add(remap(blender(compact(shoes), 1300), 'shoe'), 0); add(shell(isock, .06, 'sock', 420), 1)
    if keeper: add(shell(iglove, .07, 'glove', 900), 2)
    add(remap(blender(compact(eyes)), 'eye'), 0); add(remap(blender(compact(brow)), 'brow'), 0)
    hc = compact(hair); hm = blender(hc, p.get('hairt', 2300)); 
    if p['hair'].startswith('pony'): # kuncir ikut tulang ekor
        hy = joint(P, 'head____head')[1]; hv = hm['V']; bk_ = np.clip((-.55 - hv[:, 2]) / .5, 0, 1) * np.clip((hy + 1.4 - hv[:, 1]) / .9, 0, 1); hm['W'][:, :] *= (1 - bk_)[:, None]; hm['W'][:, TAIL] = bk_
    ct = hm['V'].mean(0) * [1, 1, .6]; add(remap(hm, 'hair'), 3); gear = join(parts); tn = np.concatenate(tint); hn = hm['V'] - ct; k = tn == 3; gear['N'] = gear['N'].copy(); q = gear['V'][k] - ct; q /= np.linalg.norm(q, axis=1, keepdims=True); g_ = gear['N'][k]; g_ = np.where((g_ * q).sum(1, keepdims=True) < 0, -g_, g_) + q * 1.2; gear['N'][k] = g_ / np.linalg.norm(g_, axis=1, keepdims=True)
    gear['tint'] = tn
    # kerangka
    J = {HIPS: hipj * [0, 1, 0] + [0, .35, 0], SPINE: joint(P, 'spine04____head'), CHEST: joint(P, 'spine02____head'), HEAD: joint(P, 'neck02____head'), TAIL: np.array([0, joint(P, 'head____head')[1] + 1.15, -.75])}
    for sg, s_, o in ((1, 'L', 0), (-1, 'R', 1)): J[UAL + 2 * o] = joint(P, f'upperarm01.{s_}____head'); J[FAL + 2 * o] = joint(P, f'lowerarm01.{s_}____head'); J[THL + 3 * o] = joint(P, f'upperleg01.{s_}____head'); J[SHL + 3 * o] = joint(P, f'lowerleg01.{s_}____head'); J[FTL + 3 * o] = joint(P, f'foot.{s_}____head')
    rest = np.array([J[i] for i in range(15)]); ends = np.array([joint(P, 'wrist.L____head'), joint(P, 'wrist.R____head')]); sole = shoes['V'][:, 1].min(); legl = np.linalg.norm(J[THL] - J[SHL]) + np.linalg.norm(J[SHL] - J[FTL]); sc = .688 / legl; org = np.array([0, sole, J[THL][2]])
    fix = lambda v: (v - org) * sc
    # tekstur kain: R = terang-gelap, G = warna tim, B = aksen putih
    pos, nor, mask = raster(cloth, KIT); src = cv2.resize(tex(f"outfit_{p['outfit']}.jpg"), (KIT, KIT), interpolation=cv2.INTER_AREA); hs = cv2.cvtColor(src, cv2.COLOR_BGR2HSV); org_ = ((hs[..., 0] > 5) & (hs[..., 0] < 22) & (hs[..., 1] > 140))
    # segitiga kaus / celana
    own = np.zeros((KIT, KIT), np.uint8); nt = len(shirt['T'])
    for i, u in enumerate(cloth['TU']): cv2.fillConvexPoly(own, np.round(np.stack([u[:, 0], 1 - u[:, 1]], 1) * KIT * 16).astype(np.int32), 255 if i < nt else 128, shift=4)
    own = np.where(mask & (own == 0), cv2.dilate(own, np.ones((5, 5))), own); sh = own > 200; q = (pos - org) * sc; X, Y, Z = q[..., 0], q[..., 1], q[..., 2]; back = nor[..., 2] < 0; cy = (J[CHEST][1] - org[1]) * sc
    logo = (np.hypot(X, Y - (cy + .11)) < .14) & sh & ~back; trim = org_ & ~logo & sh; trim = cv2.morphologyEx(trim.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) > 0; arm = np.abs(X) > .19
    # nomor punggung dan dada
    def number(cx, cy_, h, sel, flip):
        S = 256; im = np.zeros((S, S), np.uint8); t = str(p['num']); (w, hh), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_DUPLEX, 7, 26); f = 7 * min(1, 236 / w) ; (w, hh), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_DUPLEX, f, 26); cv2.putText(im, t, ((S - w) // 2, (S + hh) // 2), cv2.FONT_HERSHEY_DUPLEX, f, 255, 26, cv2.LINE_AA); u = ((X - cx) * (-1 if flip else 1) / h * .62 + .5) * S; v = (.5 - (Y - cy_) / h * .62) * S; r = cv2.remap(im, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR).astype(np.float32) / 255; return r * sel
    trim = np.maximum(trim.astype(np.float32), number(0, cy + .055, .20, sh & back & ~arm, True)); trim = np.maximum(trim, number(.052, cy + .13, .062, sh & ~back & ~arm, False))
    if p.get('design') == 'stripes': trim = np.maximum(trim, (sh & ~arm & ~back & (np.abs((X / .062) % 1 - .5) < .20) & (np.hypot(X - .052, Y - cy - .13) > .055)).astype(np.float32))
    if p.get('design') == 'sash': trim = np.maximum(trim, (sh & ~arm & ~back & (np.abs(Y - cy - .02 - X * .9) < .035)).astype(np.float32))
    if p.get('design') == 'hoop': trim = np.maximum(trim, (sh & ~arm & ~back & (np.abs(Y - cy + .02) < .032)).astype(np.float32))
    if p.get('design') == 'shoulder': trim = np.maximum(trim, (sh & (nor[..., 1] > .62)).astype(np.float32))
    pant = mask & ~sh; trim = np.maximum(trim, (pant & (np.abs(Z) < .022) & (np.abs(X) > .09)).astype(np.float32))
    wr = vnoise(np.stack([X * 1.6, Y * .7 + np.abs(X) * .9, Z * 1.6], -1), 17., p['num']) * .6 + vnoise(np.stack([X * 1.5 + Y * .8, Y, Z * 1.5], -1), 31., p['num'] + 3) * .4; hgt = cv2.GaussianBlur(dilate(wr, mask, 8).astype(np.float32), (0, 0), 3)
    L = .83 + (wr - .5) * .07 + (vnoise(q, 420., 1) - .5) * .04; L *= .82 + .18 * np.clip(nor[..., 1] * .5 + .75, 0, 1); L *= np.where(sh & (np.abs(X) > .1) & (nor[..., 1] < -.2), .82, 1); rgb = np.stack([np.where(sh, 0, 0) + trim, sh.astype(np.float32), L], -1); rgb = dilate(rgb, mask, 8); rgb = cv2.GaussianBlur(rgb, (0, 0), .6)
    cv2.imwrite(f"{OUT}{p['id']}_kit.webp", (rgb.clip(0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82]); cv2.imwrite(f"{OUT}{p['id']}_gear.webp", A, [cv2.IMWRITE_WEBP_QUALITY, 84])
    gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0) * 9; gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1) * 9; n = np.stack([np.ones_like(gx), gy, -gx], -1); n /= np.linalg.norm(n, axis=2, keepdims=True); hn = cv2.resize(((n * .5 + .5) * 255).astype(np.uint8), (512, 512), interpolation=cv2.INTER_AREA); cv2.imwrite(f"{OUT}{p['id']}_n.webp", hn, [cv2.IMWRITE_WEBP_QUALITY, 80])
    def fin(M, extra=None):
        cc = corner(dict(M, V=fix(M['V']))); cc['mo'] = [m * sc for m in cc.get('mo', [])]
        return cc
    S_ = fin(skin); C = fin(cloth); gear['mo'] = [np.repeat(tn[:, None].astype(float), 3, 1)]; G = corner(dict(gear, V=fix(gear['V']))); G['t'] = G.pop('mo')[0][:, 0]
    print(p['id'], 'segitiga', len(S_['I']) // 3, len(C['I']) // 3, len(G['I']) // 3, 'tinggi', round(fix(P[P[:, 1].argmax()])[1], 3)); return dict(id=p['id'], rest=fix(rest), wrist=fix(ends), meshes=[S_, C, G])
def pack(chars):
    head = []; blob = b''
    def put(a):
        nonlocal blob
        while len(blob) % 4: blob += b'\0'
        o = len(blob); blob += a.tobytes(); return [o, int(a.size)]
    for c in chars:
        ms = []
        for M in c['meshes']:
            W = M['W'].copy(); ix = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, ix, 1); w /= w.sum(1, keepdims=True); w8 = np.floor(w * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
            e = dict(p=put(np.round(M['V'] * 16000).astype('<i2')), n=put(np.round(M['N'] * 127).astype('i1')), u=put(np.round(np.clip(M['uv'], 0, 1) * 65535).astype('<u2')), j=put(ix.astype('u1')), w=put(w8.astype('u1')), i=put(M['I'].astype('<u2')))
            if M.get('mo'): e['m'] = [put(np.round(m * 16000).clip(-32000, 32000).astype('<i2')) for m in M['mo']]
            if 't' in M: e['t'] = put(np.round(M['t']).astype('u1'))
            ms.append(e)
        head.append(dict(id=c['id'], rest=np.round(c['rest'], 5).tolist(), wrist=np.round(c['wrist'], 5).tolist(), m=ms))
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); d = struct.pack('<I', len(h)) + h + blob; z = gzip.compress(d, 9, mtime=0); open(OUT + 'people.bin', 'wb').write(z); print('people.bin', len(d), '->', len(z))
def skins():
    for g in ('male', 'female'):
        im = tex(f'skin_young_asian_{g}.jpg').astype(np.float32); S = im.shape[0]; yy, xx = np.mgrid[0:S, 0:S] / S; flat = im[int(.3 * S):int(.35 * S), int(.36 * S):int(.4 * S)].mean((0, 1)); tor = (xx < .62) & (xx > .17) & (yy > .10) & (yy < .60); m = cv2.GaussianBlur(tor.astype(np.float32), (0, 0), 24)[..., None]; im = im * (1 - m) + flat * m; im[(xx > .955) & (yy > .74)] = flat
        cv2.imwrite(f'{OUT}skin_{g}.webp', im.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
M_, F_ = 'male_casualsuit04', 'female_casualsuit02'
TEAM = [
    dict(id='bima', age=.72, muscle=.78, weight=.55, num=9, outfit=M_, hair='short02', shoe=(200, 40, 34), design='hoop', mod={'head/head-square': .6, 'chin/chin-width-incr': .4, 'nose/nose-scale-horiz-incr': .35}),
    dict(id='ucup', age=.52, muscle=.5, weight=.34, num=7, outfit=M_, hair='short04', shoe=(240, 170, 30), design='sash', mod={'head/head-oval': .7, 'ears/@ear-scale-incr': .4, 'nose/nose-scale-horiz-incr': .3}),
    dict(id='adit', age=.62, muscle=.52, weight=.42, num=8, outfit=M_, hair='culturalibre_hair_02', shoe=(236, 236, 236), design='stripes', mod={'head/head-oval': .5, 'chin/chin-height-incr': .3}),
    dict(id='rara', female=True, age=.68, muscle=.58, weight=.4, num=10, outfit=M_, hair='ponytail01', shoe=(150, 70, 210), design='shoulder', brow='eyebrow008', mod={'head/head-oval': .6}),
    dict(id='jabrik', age=.72, muscle=.6, weight=.42, num=1, outfit='male_casualsuit02', hair='short01', shoe=(240, 110, 30), keeper=True, design='shoulder', mod={'head/head-diamond': .5, 'chin/chin-height-incr': .4}),
    dict(id='danu', age=.78, muscle=.75, weight=.72, num=12, outfit='male_casualsuit02', hair='short04', shoe=(60, 150, 70), keeper=True, design='hoop', mod={'head/head-round': .8, 'nose/nose-scale-horiz-incr': .4}),
]
if __name__ == '__main__' or os.environ.get('ALL'): skins(); pack([player(p) for p in TEAM])
