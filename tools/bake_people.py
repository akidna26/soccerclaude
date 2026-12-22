"""Alat bersama untuk membaca dan mengolah data MakeHuman CC0 (paket npm `ara3d-data`). Dipakai oleh tools/bake_anak.py.
Butuh numpy, scipy, opencv-python, dan bpy (Blender sebagai modul). """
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
