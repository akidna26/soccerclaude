"""Memotong satu gambar Ahmad (15-lari-9) menjadi bagian tubuh, lalu menghitung jala dan bobot tulangnya.
Dipakai bake_ahmad.py untuk gim (fungsi untuk_gim). Dijalankan langsung, berkas ini juga menghitung kunci gerak
untuk rive/ahmad/scene.rml. Hasil hitungan disisipkan hanya di antara penanda <!-- isi:NAMA --> ... <!-- /isi:NAMA -->."""
import base64, math, os, re, sys
import cv2, numpy as np
from scipy.spatial import Delaunay
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, R + '/tools')
import bake_ahmad as B
P = R + '/rive/ahmad/'; OX, OY = 90, 60   # geser gambar di dalam artboard
rad = math.radians; ASLI = B.daerah_rambut

def sumber(rim=0):
    a = cv2.imread(R + '/assets-src/ahmad-v2/15-lari-9.webp'); f, bg, d, lab, luar, lub = B.potong(a)
    asli = ASLI; B.daerah_rambut = lambda D, X, Y: asli(D, X, Y) & (X > 308) & np.logical_not((Y > 117) & (X < 348))   # bahu dan lengan setinggi rambut di pose ini
    for j, s, e in lub:
        if B.latar(d, s, e): luar |= lab == j
    return B.sore(B.alfa(f, bg, luar), rim)   # tanpa rim: cahaya tepi yang ikut berputar bersama lengan akan salah arah

# sendi pada gambar asli
S = dict(panggul=(348, 322), leher=(372, 168), bahuD=(303, 153), sikuD=(233, 141), tanganD=(181, 160), bahuB=(418, 186), sikuB=(444, 266), tanganB=(497, 314), pinggul=(386, 338), lutut=(461, 402), kaki=(424, 560), jari=(497, 588))
POLI = dict(
    badan=[(300, 0), (480, 0), (480, 150), (404, 156), (420, 168), (425, 190), (413, 225), (403, 246), (420, 330), (405, 352), (375, 366), (330, 362), (296, 345), (250, 318), (250, 280), (290, 240), (297, 186), (298, 150), (305, 132), (320, 120), (300, 115)],
    lenganD=[(120, 100), (300, 100), (312, 122), (321, 138), (323, 156), (317, 172), (304, 186), (290, 190), (250, 210), (120, 215)],
    lenganB=[(396, 150), (425, 150), (470, 215), (560, 290), (560, 365), (480, 345), (404, 262), (398, 242), (392, 190)],
    celana=[(276, 284), (392, 284), (402, 318), (400, 338), (384, 354), (312, 354), (290, 344), (279, 322)],
    kaki=[(352, 312), (400, 314), (470, 350), (520, 420), (520, 615), (390, 615), (400, 470), (425, 432), (376, 432), (345, 395), (330, 372), (338, 335)])
LEMBUT = dict(badan=2, celana=2, lenganD=2, lenganB=2, kaki=4)

def potong(g, n):
    m = np.zeros(g.shape[:2], np.uint8); cv2.fillPoly(m, [np.array(POLI[n])], 255); k = LEMBUT[n]; m = cv2.GaussianBlur(cv2.erode(m, np.ones((k, k), np.uint8)), (0, 0), k / 2)
    o = g.copy(); o[..., 3] = (g[..., 3].astype(float) * m / 255).astype(np.uint8)
    Y, X = np.indices(m.shape); b_, g_, r_ = (o[..., k].astype(int) for k in range(3)); merah = cv2.morphologyEx(((r_ - b_ > 70) & (r_ - g_ > 55)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    def tinta(titik, lebar=2):
        t = np.zeros(m.shape, np.uint8); cv2.polylines(t, [np.array(titik)], False, 255, lebar, cv2.LINE_AA); warnai(t)
    def warnai(t): t = (t / 255. * .85)[..., None]; o[..., :3] = (o[..., :3] * (1 - t) + np.array([22, 18, 40]) * t).astype(np.uint8)
    if n == 'badan':   # badan tanpa celana; celana menjadi lapisan sendiri di belakang kedua kaki
        boleh = cv2.GaussianBlur(((Y < 288) | (cv2.dilate(merah, np.ones((6, 6), np.uint8)) > 0) & (Y < 328)).astype(np.float32), (0, 0), .9); o[..., 3] = (o[..., 3] * np.clip(boleh * 2 - .5, 0, 1)).astype(np.uint8)
    if n == 'celana': tinta(POLI[n][-4:] + POLI[n][:1], 3)
    if n in ('kaki', 'celana'):   # sisa kain baju di pinggang diganti kain celana
        sisa = (cv2.dilate(merah, np.ones((9, 9), np.uint8)) > 0) & (Y < 345); o[..., :3] = cv2.inpaint(o[..., :3].copy(), sisa.astype(np.uint8), 4, cv2.INPAINT_TELEA)
    if n == 'lenganD':   # garis jahitan lengan menutup potongan di bahu
        t = np.zeros(m.shape, np.uint8); cv2.polylines(t, [np.array(POLI[n][1:8]) - [2, 0]], False, 255, 2, cv2.LINE_AA); t = (t / 255. * .85)[..., None]; o[..., :3] = (o[..., :3] * (1 - t) + np.array([18, 20, 70]) * t).astype(np.uint8)
    n_, lab, st, _ = cv2.connectedComponentsWithStats((o[..., 3] > 20).astype(np.uint8)); o[..., 3][lab != 1 + np.argmax(st[1:, 4])] = 0
    if n == 'kaki':   # tepi potongan celana diberi garis tinta seperti tepi aslinya
        d = cv2.distanceTransform((o[..., 3] > 90).astype(np.uint8), cv2.DIST_L2, 5); warnai((np.clip((4 - d) / 1.5, 0, 1) * ((X < 352) & (Y > 322) & (Y < 410)) * 255).astype(np.uint8))
    return o

def jala(o, jarak):
    m = cv2.dilate((o[..., 3] > 8).astype(np.uint8), np.ones((7, 7), np.uint8)); c = max(cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); t = cv2.approxPolyDP(c, 1.6, True)[:, 0].astype(float)
    tepi = []
    for a, b in zip(t, np.roll(t, -1, 0)):
        k = max(1, round(np.hypot(*(b - a)) / jarak)); tepi += [a + (b - a) * i / k for i in range(k)]
    d = cv2.distanceTransform(m, cv2.DIST_L2, 5); dalam = []
    for r, y in enumerate(np.arange(0, m.shape[0], jarak * .87)):
        for x in np.arange((r % 2) * jarak / 2, m.shape[1], jarak):
            if d[int(y), int(x)] > jarak * .55: dalam.append((x, y))
    v = np.array(tepi + dalam); q = [s for s in Delaunay(v).simplices if m[tuple(np.clip(v[s].mean(0)[::-1].astype(int), 0, 626))]]
    return v, len(tepi), q

halus = lambda x: x * x * (3 - 2 * x)
def rantai(v, sendi, lebar):
    """Bobot sepanjang rantai: berpindah dari tulang i ke i+1 di sekitar tiap sendi, menurut garis bagi sudutnya."""
    w = np.zeros((len(v), len(sendi) - 1)); w[:, 0] = 1
    for i in range(1, len(sendi) - 1):
        a, b, c = (np.array(sendi[j], float) for j in (i - 1, i, i + 1)); n = (b - a) / np.hypot(*(b - a)) + (c - b) / np.hypot(*(c - b)); n /= np.hypot(*n); s = halus(np.clip(((v - b) @ n) / lebar[i - 1] + .5, 0, 1))
        w[:, i] = w[:, i - 1] * s; w[:, i - 1] *= 1 - s
    return w

def sisip(teks, nama, isi):
    a, b = f'<!-- isi:{nama} -->', f'<!-- /isi:{nama} -->'; assert a in teks, nama; i, j = teks.index(a) + len(a), teks.index(b); return teks[:i] + '\n' + isi + '\n' + teks[j:]

A = lambda p: (p[0] + OX, p[1] + OY)
sudut = lambda a, b: math.atan2(b[1] - a[1], b[0] - a[0])
ID = dict(panggul='1:1', badan='1:2', kepala='1:3', atasD='1:10', bawahD='1:11', tanganD='1:12', atasB='1:20', bawahB='1:21', tanganB='1:22', pahaD='1:30', betisD='1:31', kakiD='1:32', pahaB='1:40', betisB='1:41', kakiB='1:42')
PB = 1.22   # lengan dekat digambar memendek ke arah pandang; dipanjangkan supaya sama dengan lengan jauh
HD, HB = (336, 334), (368, 336)   # sendi pinggul dekat dan jauh; kedua kaki memakai gambar yang sama
def pindah(p, asal, ke, k=1): return (ke[0] + (p[0] - asal[0]) * k, ke[1] + (p[1] - asal[1]) * k)
LD = [pindah(S[n], S['bahuD'], S['bahuD'], PB) for n in ('bahuD', 'sikuD', 'tanganD')] + [pindah((150, 186), S['bahuD'], S['bahuD'], PB)]
LB = [S['bahuB'], S['sikuB'], S['tanganB'], (531, 333)]
KD = [pindah(S[n], S['pinggul'], HD) for n in ('pinggul', 'lutut', 'kaki', 'jari')]; KB = [pindah(S[n], S['pinggul'], HB) for n in ('pinggul', 'lutut', 'kaki', 'jari')]
IKAT = {}   # tulang -> (pangkal, sudut) saat diikat
for n, (a, b) in dict(badan=(S['panggul'], S['leher']), kepala=(S['leher'], (398, 80)), atasD=LD[:2], bawahD=LD[1:3], tanganD=LD[2:], atasB=LB[:2], bawahB=LB[1:3], tanganB=LB[2:], pahaD=KD[:2], betisD=KD[1:3], kakiD=KD[2:], pahaB=KB[:2], betisB=KB[1:3], kakiB=KB[2:]).items(): IKAT[n] = (a, sudut(a, b), math.dist(a, b))
IKAT['panggul'] = (S['panggul'], 0, 0)
INDUK = dict(badan='panggul', kepala='badan', atasD='badan', bawahD='atasD', tanganD='bawahD', atasB='badan', bawahB='atasB', tanganB='bawahB', pahaD='panggul', betisD='pahaD', kakiD='betisD', pahaB='panggul', betisB='pahaB', kakiB='betisB')

def tulang(n, dalam=1):
    p, t, l = IKAT[n]; anak = [k for k, v in INDUK.items() if v == n]; ind = '    ' * dalam
    if n == 'panggul': kepala = f'<RootBone x="{A(p)[0]:.2f}" y="{A(p)[1]:.2f}" name="{n}" id="{ID[n]}">'
    else:
        q, tq, lq = IKAT[INDUK[n]]; dx, dy = p[0] - q[0], p[1] - q[1]; lx, ly = dx * math.cos(tq) + dy * math.sin(tq), -dx * math.sin(tq) + dy * math.cos(tq)
        kepala = f'<RootBone x="{lx:.3f}" y="{ly:.3f}" rotation="{t - tq:.5f}" length="{l:.2f}" name="{n}" id="{ID[n]}">'
    return ind + kepala + '\n' + ''.join(tulang(k, dalam + 1) for k in anak) + ind + '</RootBone>\n'

def varu(x):
    o = b''
    while True:
        b, x = x & 127, x >> 7; o += bytes([b | (128 if x else 0)])
        if not x: return o

def tulis_jala(v, uv, nt, tri, w, nama):
    b = []
    for i, (p, t, r) in enumerate(zip(v, uv, w)):
        k = np.argsort(-r)[:4]; k = [j for j in k if r[j] > .004]; q = [round(255 * r[j] / sum(r[k])) for j in k]; q[0] += 255 - sum(q); idx = sum((int(j) + 1) << (8 * z) for z, j in enumerate(k)); val = sum(int(x) << (8 * z) for z, x in enumerate(q)); T = 'ContourMeshVertex' if i < nt else 'MeshVertex'
        b.append(f'<{T} x="{p[0] + OX:.1f}" y="{p[1] + OY:.1f}" u="{t[0]:.4f}" v="{t[1]:.4f}"><Weight values="{val}" indices="{idx}"/></{T}>')
    b.append('<Skin tx="0" ty="0" name="Skin">')
    for n in nama:
        p, t, _ = IKAT[n]; x, y = A(p); b.append(f'    <Tendon boneId="{ID[n]}" xx="{math.cos(t):.6f}" xy="{math.sin(t):.6f}" yx="{-math.sin(t):.6f}" yy="{math.cos(t):.6f}" tx="{x:.3f}" ty="{y:.3f}" name="{n}"/>')
    b.append('</Skin>'); return f'<Mesh triangleIndexBytes="{base64.b64encode(b"".join(varu(int(i)) for s in tri for i in s)).decode()}" name="Jala">\n' + '\n'.join(b) + '\n</Mesh>'

# ---------- gerak: sudut mutlak dalam derajat dari arah bawah, positif = ke depan (kanan) ----------
def putar(kunci, n):
    """Kunci berjarak sama -> n contoh halus yang bersambung (Catmull-Rom melingkar)."""
    k = np.array(kunci, float); m = len(k); o = []
    for i in range(n):
        x = i / n * m; j = int(x); t = x - j; a, b, c, d = (k[(j + z) % m] for z in (-1, 0, 1, 2)); o.append(b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))))
    return np.array(o)
def antar(kunci, n):
    """[(waktu 0..1, nilai...)] -> n+1 contoh, tiap ruas melambat di ujungnya."""
    T = [k[0] for k in kunci]; V = np.array([k[1:] for k in kunci], float); o = []
    for i in range(n + 1):
        t = i / n; j = min(max(np.searchsorted(T, t, 'right') - 1, 0), len(T) - 2); o.append(V[j] + (V[j + 1] - V[j]) * halus((t - T[j]) / (T[j + 1] - T[j])))
    return np.array(o)
arah = lambda d: rad(90 - d)
TANAH = 597
def telapak(paha, betis, kaki, pinggul):
    """Titik terendah telapak untuk satu kaki."""
    p = np.array(pinggul, float)
    for n, d in (('pahaD', paha), ('betisD', betis)): p = p + IKAT[n][2] * np.array([math.cos(arah(d)), math.sin(arah(d))])
    t = arah(kaki); u = np.array([math.cos(t), math.sin(t)]); v = np.array([-u[1], u[0]]); r0 = IKAT['kakiD'][1]
    ikat = lambda q: (np.array(pindah(q, S['pinggul'], HD)) - IKAT['kakiD'][0]); lo = lambda q: np.array([q[0] * math.cos(r0) + q[1] * math.sin(r0), -q[0] * math.sin(r0) + q[1] * math.cos(r0)])
    return max((p + lo(ikat(q)) @ np.array([u, v]))[1] for q in ((405, 592), (440, 594), (480, 598), (503, 594)))
"""Kolom pose: badan, kepala, pahaD, betisD, kakiD, pahaB, betisB, kakiB, atasD, bawahD, tanganD, atasB, bawahB, tanganB"""
KOL = ['badan', 'kepala', 'pahaD', 'betisD', 'kakiD', 'pahaB', 'betisB', 'kakiB', 'atasD', 'bawahD', 'tanganD', 'atasB', 'bawahB', 'tanganB']

def lari():
    n = 24; paha = [42, 30, 4, -26, -36, -8, 42, 63]; betis = [12, -8, -28, -48, -82, -104, -72, -6]; kaki = [100, 82, 68, 32, -4, -22, 22, 90]
    L = [putar(k, n) for k in (paha, betis, kaki)]; ay = putar([-42, -34, -8, 20, 34, 26, 4, -26], n); si = putar([38, 40, 62, 96, 112, 104, 80, 54], n); o = []; g = []
    for i in range(n):
        j = (i + n // 2) % n; f = i / n * 2 * math.pi; p = [159 - 3 * math.cos(2 * f), 162 + 1.5 * math.cos(2 * f - .6)] + [x[i] for x in L] + [x[j] for x in L] + [ay[i], si[i], si[i] + 8, ay[j], si[j], si[j] + 8]
        o.append(p); g.append(TANAH - max(telapak(*p[2:5], HD), telapak(*p[5:8], HB)))
    g = np.array(g); lompat = np.array([14 * max(0, -math.cos(4 * math.pi * (i / n - .19))) ** 1.5 for i in range(n)]); y = g - lompat; y = (np.roll(y, 1) + 2 * y + np.roll(y, -1)) / 4
    o = [p + [0, y[i]] for i, p in enumerate(o)]; return np.array(o + [o[0]]), 44, True

def diam():
    n = 12; o = []
    for i in range(n + 1):
        s = math.sin(2 * math.pi * i / n); c = math.cos(2 * math.pi * i / n); p = [168 - 1.2 * s, 166 + 1.5 * c, -6 + 1.5 * s, -20 - 1 * s, 82, 34 + 1.5 * s, 2 - 2 * s, 88, -20 + 3 * s, 34 + 4 * s, 40 + 4 * s, 8 - 3 * s, 62 - 4 * s, 66 - 4 * s]
        o.append(p + [0, TANAH - max(telapak(*p[2:5], HD), telapak(*p[5:8], HB))])
    return np.array(o), 96, True

def tendang():
    #      t    badan kep  pD   bD   kD   pB  bB   kB   aD  bD   tD   aB   bB  tB
    K = [(0, 168, 166, -6, -20, 82, 34, 2, 88, -20, 34, 40, 8, 62, 66), (.22, 158, 160, -46, -118, -40, 24, 2, 88, 18, 70, 76, 50, 92, 96), (.36, 164, 156, 4, -72, 0, 10, -12, 80, -26, 20, 26, 62, 96, 98), (.47, 176, 160, 46, 40, 70, 4, -12, 80, -66, -34, -30, 58, 84, 84), (.62, 184, 168, 78, 74, 112, 2, -10, 82, -84, -62, -58, 46, 70, 70), (1, 168, 166, -6, -20, 82, 34, 2, 88, -20, 34, 40, 8, 62, 66)]
    o = [list(p) + [0, TANAH - telapak(*p[5:8], HB)] for p in antar(K, 28)]; return np.array(o), 42, False

KUNCI = dict(x=90, y=91, rotation=15)
def animasi(nama, id_, data):
    o, dur, ulang = data; n = len(o) - 1; b = [f'<LinearAnimation loopValue="{"loop" if ulang else "oneShot"}" duration="{dur}" name="{nama}" id="{id_}">']
    def jejak(tl, kv):
        b.append(f'    <KeyedObject objectId="{ID[tl]}">')
        for k, v in kv.items(): b.append(f'        <KeyedProperty propertyKey="{KUNCI[k]}">' + ''.join(f'<KeyFrameDouble frame="{round(i * dur / n)}" value="{x:.4f}" interpolationType="linear"/>' for i, x in enumerate(v)) + '</KeyedProperty>')
        b.append('    </KeyedObject>')
    x0, y0 = A(S['panggul']); jejak('panggul', dict(x=x0 + o[:, 14], y=y0 + o[:, 15])); M = {k: np.radians(90 - o[:, i]) for i, k in enumerate(KOL)}
    for k in KOL: jejak(k, dict(rotation=np.unwrap(M[k] - (M[INDUK[k]] if INDUK[k] != 'panggul' else 0))))
    b.append('</LinearAnimation>'); return '\n'.join(b)

def badan_bobot(v):
    t = halus(np.clip((172 - v[:, 1] + (v[:, 0] - 372) * .25) / 34 + .5, 0, 1)); s = halus(np.clip((330 - v[:, 1]) / 46, 0, 1)); return np.stack([1 - s, s * (1 - t), s * t], 1)

def untuk_gim(pxm):
    """Potongan gambar + rangka untuk src/view/rangka.ts. Satuan meter, y ke bawah, titik nol di panggul."""
    g0, g1 = sumber(), sumber(.78); m = lambda p: [round((p[0] - S['panggul'][0]) / pxm, 4), round((p[1] - S['panggul'][1]) / pxm, 4)]; gambar = {}; bagian = []; J = {}
    for n in ('lenganB', 'celana', 'kaki', 'badan', 'lenganD'):   # dari belakang ke depan
        o = potong(g1 if n == 'badan' else g0, n); v, nt, tri = jala(o, dict(badan=20, celana=20, lenganD=13, lenganB=13, kaki=15)[n]); ys, xs = np.nonzero(o[..., 3] > 4); x0, x1, y0, y1 = xs.min() - 6, xs.max() + 7, max(ys.min() - 6, 0), min(ys.max() + 7, 627); gambar['r_' + n] = o[y0:y1, x0:x1]; uv = (v - [x0, y0]) / [x1 - x0, y1 - y0]
        def tambah(v, w, tulang, z, teduh):
            bagian.append(dict(f='r_' + n, b=tulang, z=z, s=teduh, v=[round(float(k), 4) for p, t, q in zip(v, uv, w) for k in (*m(p), *t, *q)], t=[int(i) for q in tri for i in q]))
        if n == 'lenganB': tambah(v, rantai(v, LB, (34, 14)), ['atasB', 'bawahB', 'tanganB'], -3, .84)
        elif n == 'celana': tambah(v, np.ones((len(v), 1)), ['panggul'], -2, .88)
        elif n == 'kaki':
            w = rantai(v, [S[k] for k in ('pinggul', 'lutut', 'kaki', 'jari')], (46, 26))
            for k, h, z, e in (('B', HB, -1, .82), ('D', HD, 0, 1)): tambah(v + np.array(h) - S['pinggul'], w, ['paha' + k, 'betis' + k, 'kaki' + k], z, e)
        elif n == 'badan':
            w = badan_bobot(v); r = halus(np.clip((368 - v[:, 0]) / 55, 0, 1)) * halus(np.clip((128 - v[:, 1]) / 20, 0, 1)) * w[:, 2]; w = np.column_stack([w[:, :2], w[:, 2] - r, r]); tambah(v, w, ['panggul', 'badan', 'kepala', 'rambut'], 1, 1)
        else: tambah((v - S['bahuD']) * PB + S['bahuD'], rantai(v, [S['bahuD'], S['sikuD'], S['tanganD'], (150, 186)], (34, 14)), ['atasD', 'bawahD', 'tanganD'], 2, 1)
    for n, (p, t, l) in IKAT.items(): J[n] = m(p) + [round(90 - math.degrees(t), 2)]   # pangkal, lalu sudut dari arah bawah
    J['rambut'] = m((372, 92)) + [0]; tapak = [m(pindah(q, S['pinggul'], HD)) for q in ((405, 592), (440, 594), (480, 598), (503, 594))]
    return gambar, dict(J=J, tapak=tapak, p=bagian)

def main():
    g = sumber(); os.makedirs(P + 'gambar', exist_ok=True); teks = open(P + 'scene.rml').read(); teks = sisip(teks, 'tulang', tulang('panggul'))
    for n, jarak in dict(badan=20, celana=20, lenganD=13, lenganB=13, kaki=15).items():
        o = potong(g, n); v, nt, tri = jala(o, jarak); ys, xs = np.nonzero(o[..., 3] > 4); x0, x1, y0, y1 = xs.min() - 6, xs.max() + 7, max(ys.min() - 6, 0), min(ys.max() + 7, 627); c = o[y0:y1, x0:x1]
        cv2.imwrite(P + f'gambar/{n}.png', c); uv = (v - [x0, y0]) / [x1 - x0, y1 - y0]
        if n == 'badan':
            w = badan_bobot(v); teks = sisip(teks, 'badan', tulis_jala(v, uv, nt, tri, w, ['panggul', 'badan', 'kepala']))
        elif n == 'celana': teks = sisip(teks, n, tulis_jala(v, uv, nt, tri, np.ones((len(v), 1)), ['panggul']))
        elif n == 'lenganD': q = [S['bahuD'], S['sikuD'], S['tanganD'], (150, 186)]; w = rantai(v, q, (34, 14)); teks = sisip(teks, n, tulis_jala((v - S['bahuD']) * PB + S['bahuD'], uv, nt, tri, w, ['atasD', 'bawahD', 'tanganD']))
        elif n == 'lenganB': teks = sisip(teks, n, tulis_jala(v, uv, nt, tri, rantai(v, LB, (34, 14)), ['atasB', 'bawahB', 'tanganB']))
        else:
            w = rantai(v, [S[k] for k in ('pinggul', 'lutut', 'kaki', 'jari')], (46, 26))
            for s, h in (('D', HD), ('B', HB)): teks = sisip(teks, 'kaki' + s, tulis_jala(v + np.array(h) - S['pinggul'], uv, nt, tri, w, ['paha' + s, 'betis' + s, 'kaki' + s]))
        print(n, c.shape, len(v), len(tri))
    for n, i, d in (('diam', '2:1', diam()), ('lari', '2:2', lari()), ('tendang', '2:3', tendang())): teks = sisip(teks, 'gerak-' + n, animasi(n, i, d))
    open(P + 'scene.rml', 'w').write(teks)
if __name__ == '__main__': main()
