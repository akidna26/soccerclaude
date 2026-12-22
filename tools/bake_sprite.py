"""Lembar gambar 2D (assets-src/anime) -> atlas sprite per pemain (src/assets/sprite).
Gerakan aksi hanya digambar untuk Bima; pemain lain memakai tubuh yang sama dengan
warna baju dan kepala masing-masing. Danu diturunkan dari Jabrik."""
import cv2, json, os, sys
from multiprocessing import Pool
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = R + '/assets-src/anime/'; OUT = R + '/src/assets/sprite/'
PXM = 333.0   # piksel lembar per meter
SC = .8       # skala atlas

def matte(im, white=False):
    p = im.astype(np.float32); key = np.median(np.concatenate([p[:6].reshape(-1, 3), p[-6:].reshape(-1, 3)]), 0)
    if white:
        near = (np.abs(p - 255).max(2) < 14).astype(np.uint8); n, lab = cv2.connectedComponents(near, connectivity=4)
        edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}; area = np.bincount(lab.ravel())
        bg = np.isin(lab, list(edge)) | (near.astype(bool) & (area[lab] > 260))
        rim = cv2.dilate(bg.astype(np.uint8), np.ones((3, 3)), iterations=2).astype(bool) & ~bg
        a = np.ones(p.shape[:2], np.float32); a[bg] = 0; a[rim] = np.clip((255 - p.min(2)[rim]) / 150, 0, 1)
        far = cv2.dilate(bg.astype(np.uint8), np.ones((3, 3)), iterations=11).astype(bool) & ~bg; sat = p.max(2) - p.min(2); row = (np.arange(p.shape[0]) % (p.shape[0] // 2) < 210)[:, None]
        hair = far & row & (sat < 46); a[hair] = np.clip((255 - p.max(2)[hair]) / 205, 0, 1) ** 1.15
    else:
        a = np.clip((np.linalg.norm(p - key, axis=2) - 45) / 85, 0, 1)
    # warna latar yang merembes di tepi dibuang
    A = np.maximum(a, .02)[..., None]; c = np.clip((p - key * (1 - A)) / A, 0, 255) if not white else np.clip((p - 255 * (1 - A)) / A, 0, 255)
    if not white:
        k = int(np.argmax(key)); rim = cv2.erode((a > .98).astype(np.uint8), np.ones((3, 3)), iterations=3) == 0
        if key[0] > 180 and key[2] > 180: m = np.minimum(c[..., 0], c[..., 2]); d = np.maximum(m - c[..., 1] * 1.1, 0) * rim; c[..., 0] -= d; c[..., 2] -= d
        else: o = [i for i in range(3) if i != k]; lim = np.maximum(c[..., o[0]], c[..., o[1]]); c[..., k] = np.where(rim, np.minimum(c[..., k], lim), c[..., k])
    return np.dstack([c, a * 255]).astype(np.float32)

def cells(n, white=False):
    im = cv2.imread(SRC + n + '.webp'); m = matte(im, white); h, w = m.shape[:2]; out = [None] * 8
    solid = (m[..., 3] > 60).astype(np.uint8); cnt, lab, st, cen = cv2.connectedComponentsWithStats(solid, connectivity=8)
    big = sorted(range(1, cnt), key=lambda i: -st[i, 4])[:8]
    for i in big:
        c = min(3, int(cen[i][0] // (w / 4))) + 4 * int(cen[i][1] > h / 2); f = m.copy(); keep = cv2.dilate((lab == i).astype(np.uint8), np.ones((5, 5))); f[..., 3] *= keep; out[c] = f
    assert all(o is not None for o in out), n; return out

def lum(c): return c[..., 0] * .114 + c[..., 1] * .587 + c[..., 2] * .299
def tint(f, mask, bgr, ref):
    k = np.clip(lum(f) / ref, 0, 1.45)[..., None]; t = np.array(bgr, np.float32)[None, None] * np.minimum(k, 1) + np.maximum(k - 1, 0) * 110; m = mask[..., None]; f[..., :3] = f[..., :3] * (1 - m) + np.clip(t, 0, 255) * m
def masks(f):
    hsv = cv2.cvtColor(np.clip(f[..., :3], 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.int32); H, S, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]; soft = lambda b: cv2.GaussianBlur(b.astype(np.float32), (3, 3), 0)
    return H, S, V, soft
def hexc(s): return [int(s[i:i + 2], 16) for i in (5, 3, 1)]
def zone(shape, pts, r):
    z = np.zeros(shape, np.float32)
    for q in pts: cv2.circle(z, (int(q[0]), int(q[1])), q[2] if len(q) > 2 else r, 1, -1)
    return cv2.GaussianBlur(z, (7, 7), 0)

# titik telinga, hidung, dagu pada lembar aksi (piksel lembar)
AK = [[(292, 195), (356, 202), (335, 240)], [(796, 182), (855, 198), (838, 226)], [(1200, 207), (1258, 225), (1232, 252)], [(1580, 167), (1640, 165), (1618, 203)],
      [(146, 910), (211, 908), (192, 948)], [(750, 782), (813, 785), (800, 822)], [(1112, 905), (1178, 906), (1160, 940)], [(1678, 785), (1740, 768), (1738, 812)]]
HANDS = [[(112, 355), (365, 385)], [(588, 218), (945, 275)], [(1005, 297), (1352, 282)], [(1478, 342)], [(50, 1102), (375, 912)], [(555, 860), (922, 865)], [(1035, 1120), (1262, 1038, 22)], [(1580, 715), (1800, 692)]]
FEET = [[(60, 560), (358, 560)], [(548, 278), (858, 565)], [(1168, 568), (1385, 520)], [(1645, 565), (1880, 238)], [(498, 1072), (328, 1076, 20)], [(548, 1112), (925, 1110)], [(1418, 1106)], [(1588, 1045), (1658, 1140)]]
ERASE = [(228, 78), (395, 78), (380, 205), (360, 243), (334, 246), (303, 222), (276, 224), (228, 214)]
HEAD = {  # titik dan batas potong kepala pada bingkai lari pertama
 'ucup': ([(310, 158), (383, 168), (365, 208)], [(230, 60), (420, 60), (405, 180), (385, 211), (360, 213), (316, 188), (285, 190), (230, 175)]),
 'adit': ([(312, 155), (376, 163), (356, 196)], [(215, 60), (410, 60), (400, 170), (372, 199), (350, 201), (316, 182), (288, 186), (215, 170)]),
 'rara': ([(307, 168), (370, 182), (350, 213)], [(140, 75), (410, 75), (395, 190), (367, 215), (344, 217), (311, 192), (283, 190), (268, 172), (140, 185)]),
 'jabrik': ([(298, 155), (372, 163), (353, 198)], [(240, 60), (420, 60), (400, 170), (372, 201), (348, 203), (308, 180), (280, 182), (240, 160)]),
}
FIT = {
 'bima': ('#cf8546', '#c93a26', '#f3e2bf', '#22405c', '#efe4c6', None, None),  # kulit, baju, garis baju, celana, garis celana, sepatu, sarung tangan
 'ucup': ('#b9713c', '#f0bd3c', '#f7e7b0', '#1f8468', '#f3ead0', None, None), 'adit': ('#e0a273', '#6db3d6', '#a9d4e8', '#5d7a8c', '#7d97a6', '#d9d2c2', None),
 'rara': ('#cd8449', '#74357c', '#f0b92c', '#2b2742', '#2b2742', '#cf2f34', None), 'jabrik': ('#d98236', '#ee7414', '#33303c', '#3a3547', '#ee7414', None, '#4a9a3c'), 'danu': ('#a9673c', '#3f8f46', '#efe6c8', '#6b5138', '#8a6c4c', '#3f8f46', '#d9c8a0'),
}
def sim(a, b):
    M, _ = cv2.estimateAffinePartial2D(np.float32(a), np.float32(b), method=cv2.LMEDS); return M
def over(d, s):
    a = s[..., 3:] / 255; b = d[..., 3:] / 255; o = a + b * (1 - a); d[..., :3] = np.where(o > 0, (s[..., :3] * a + d[..., :3] * b * (1 - a)) / np.maximum(o, 1e-4), 0); d[..., 3:] = o * 255
def poly(shape, pts): z = np.zeros(shape, np.uint8); cv2.fillPoly(z, [np.int32(pts)], 1); return z.astype(np.float32)

def largest(f):
    n, lab, st, _ = cv2.connectedComponentsWithStats((f[..., 3] > 60).astype(np.uint8)); big = [i for i in range(1, n) if st[i, 4] > 900]; f[..., 3] *= cv2.dilate(np.isin(lab, big).astype(np.uint8), np.ones((3, 3))); return f
def undust(f, b):
    """Debu dan bayangan yang ikut tergambar di bawah kaki dihapus."""
    a = f[..., 3]; o = cv2.dilate(cv2.morphologyEx((a > 90).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))), np.ones((5, 5))); z = np.arange(a.shape[0])[:, None] > b - 46; f = f.copy(); f[..., 3] = np.where(z, a * o, a); return largest(f)
def dress(f, i, fit, head):
    f = f.copy(); sk, sh, tr, so, st, shoe, glove = fit; H, S, V, soft = masks(f); sh2 = f.shape[:2]
    er = cv2.warpAffine(poly(sh2, ERASE), sim(AK[0], AK[i]), sh2[::-1], flags=cv2.INTER_LINEAR)
    red = ((H <= 8) | (H >= 172)) & (S > 130) & (V > 60); skin = (H > 8) & (H < 22) & (S > 90) & (V > 85); blue = (H > 88) & (H < 125) & (S > 60); pale = (S < 120) & (V > 150) & (er < .5)
    low = cv2.dilate(blue.astype(np.uint8), np.ones((13, 13))) > 0
    M = [soft(red), soft(skin), soft(blue), soft(pale & ~low), soft(pale & low)]
    tint(f, M[0], hexc(sh), 96); tint(f, M[1], hexc(sk), 158); tint(f, M[2], hexc(so), 52); tint(f, M[3], hexc(tr), 215); tint(f, M[4], hexc(st), 215)
    if shoe: tint(f, soft(skin) * zone(sh2, FEET[i], 44), hexc(shoe), 172)
    if glove: tint(f, soft(skin) * zone(sh2, HANDS[i], 40), hexc(glove), 150)
    if head is not None: f[..., 3] *= 1 - er * (1 - zone(sh2, HANDS[i], 46)); f = largest(f)
    if head is not None:
        him, pts = head; over(f, cv2.warpAffine(him, sim(pts, AK[i]), sh2[::-1], flags=cv2.INTER_AREA))
    return f

def cuthead(f, n): pts, pl = HEAD[n]; h = f.copy(); h[..., 3] *= cv2.GaussianBlur(poly(f.shape[:2], pl), (3, 3), 0); return h, pts
def buzz(h, pts):
    """Rambut jabrik dipangkas mengikuti bentuk tengkorak."""
    h = h.copy(); e, n, c = map(np.float32, pts); z = np.zeros(h.shape[:2], np.uint8); cv2.ellipse(z, (int(e[0] + 22), int(e[1] - 12)), (46, 50), 0, 0, 360, 1, -1); face = poly(h.shape[:2], [(e[0] - 18, e[1] - 12), (n[0] - 6, n[1] - 27), (n[0] + 12, n[1] - 8), (n[0] + 12, n[1] + 10), (c[0] + 14, c[1] + 6), (c[0] - 10, c[1] + 6), (e[0] - 4, e[1] + 28)])
    keep = np.maximum(z, face).astype(np.float32); inner = np.maximum(cv2.erode(z, np.ones((3, 3)), iterations=2), cv2.erode(face, np.ones((3, 3)))); a = h[..., 3] * cv2.GaussianBlur(keep, (3, 3), 0)
    line = (keep > 0) & (inner == 0) & (z > 0); h[..., 3] = a; h[line, :3] = h[line, :3] * .4 + np.array([18, 16, 22]) * .6; return h

def greenify(f, i=None):
    """Jabrik -> Danu: baju hijau bergaris, celana cokelat, kepala cepak."""
    f = f.copy(); H, S, V, soft = masks(f); sh2 = f.shape[:2]; warm = (S > 150) & (V > 95); shirt = (H >= 9) & (H <= 14) & (S > 215) & (V > 120)
    shirt = cv2.morphologyEx(shirt.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))); shirt = cv2.morphologyEx(shirt, cv2.MORPH_CLOSE, np.ones((5, 5)))
    if i is not None:
        ys, xs = np.where(f[..., 3] > 60); lim = np.zeros(sh2, np.uint8)
        if i == 5: lim[:, int(xs.min() + .33 * np.ptp(xs)):] = 1
        else: lim[:int(ys.min() + (.60 if i == 7 else .54) * np.ptp(ys))] = 1
        shirt = shirt * lim; n, lab, st, _ = cv2.connectedComponentsWithStats(shirt); shirt = np.isin(lab, [q for q in range(1, n) if st[q, 4] > 300]).astype(np.uint8)
    glove = ((H > 35) & (H < 85) & (S > 90)) | (((H <= 6) | (H >= 174)) & (S > 150) & (V > 90)); skin = (H > 6) & (H < 22) & (S > 90) & (V > 85) & (shirt == 0); dark = (H > 105) & (H < 160) & (S > 25) & (V > 35)
    tint(f, soft(skin), hexc('#b06c3e'), 140); tint(f, soft(shirt), hexc('#3f8f46'), 128); tint(f, soft(glove), hexc('#d9c8a0'), 105); tint(f, soft(dark), hexc('#6b5138'), 48)
    return f, shirt

def pack(name, frames):
    fr = []
    for key, f, base, air in frames:
        a = f[..., 3]; ys, xs = np.where(a > 20); x0, x1, y0, y1 = xs.min() - 2, xs.max() + 3, ys.min() - 2, ys.max() + 3
        x0, y0 = max(0, x0), max(0, y0); d = cv2.distanceTransform((a > 128).astype(np.uint8), cv2.DIST_L2, 5) ** 3; cx = (d.sum(0) * np.arange(a.shape[1])).sum() / d.sum()
        if key[:2] == 'p_': cx = 0; base = 0
        c = f[y0:y1, x0:x1].copy(); c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, None, fx=SC, fy=SC, interpolation=cv2.INTER_AREA); fr.append((key, c, (cx - x0) / PXM, (base - y0) / PXM, (x1 - x0) / PXM, (y1 - y0) / PXM))
    fr2 = sorted(fr, key=lambda q: -q[1].shape[0]); W = 1536; x = y = rh = 0; pos = {}
    for q in fr2:
        h, w = q[1].shape[:2]
        if x + w + 4 > W: x = 0; y += rh + 4; rh = 0
        pos[q[0]] = (x, y); x += w + 4; rh = max(rh, h)
    Hh = int(np.ceil((y + rh) / 64) * 64); at = np.zeros((Hh, W, 4), np.float32); meta = {}
    for k, c, cx, by, w, h in fr:
        px, py = pos[k]; at[py:py + c.shape[0], px:px + c.shape[1]] = c; meta[k] = [round(v, 5) for v in (px / W, py / Hh, c.shape[1] / W, c.shape[0] / Hh, cx, by, w, h)]
    # simpan tanpa pra-kali; warna dilebarkan ke luar tepi supaya tidak ada garis gelap
    A = at[..., 3:] / 255; rgb = np.where(A > .02, at[..., :3] / np.maximum(A, .02), 0); m = (A[..., 0] > .5).astype(np.float32); col = rgb * m[..., None]
    for _ in range(6): b = cv2.blur(col, (3, 3)); bm = cv2.blur(m, (3, 3)); fill = (m == 0) & (bm > 0); col[fill] = b[fill] / bm[fill][:, None]; m[fill] = 1
    rgb = np.where(A > .5, rgb, col); cv2.imwrite(OUT + name + '.webp', np.clip(np.dstack([rgb, at[..., 3]]), 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(name, W, Hh, os.path.getsize(OUT + name + '.webp') // 1024, 'KB'); return {'h': Hh, 'w': W, 'f': meta, **({'j': [[round(v / PXM, 4) for v in p] for p in SENDI[name]]} if name in SENDI else {})}

# ---- boneka bersendi: tubuh, lengan, kaki, dan pinggul dipotong dari satu gambar lari -----------
# panggul, lutut, mata kaki, tumit, ujung kaki, bahu, siku, pergelangan, leher (piksel lembar)
SENDI = {
 'bima': [(238, 350), (346, 416), (404, 540), (414, 576), (456, 562), (234, 212), (168, 216), (118, 268), (306, 196)],
 'ucup': [(238, 352), (344, 420), (410, 528), (416, 580), (470, 536), (240, 212), (168, 222), (122, 272), (308, 206)],
 'adit': [(238, 350), (346, 418), (398, 518), (402, 575), (462, 548), (234, 212), (162, 214), (118, 268), (306, 194)],
 'rara': [(238, 356), (344, 426), (394, 524), (402, 582), (462, 552), (232, 220), (166, 222), (116, 276), (304, 206)],
 'jabrik': [(238, 348), (346, 416), (412, 540), (418, 576), (458, 562), (234, 210), (176, 222), (132, 262), (306, 196)],
}
SENDI['danu'] = SENDI['jabrik']
HEM = {'bima': [(165, 352), (200, 355), (240, 347), (268, 334), (305, 328)], 'ucup': [(165, 344), (190, 352), (220, 357), (270, 353), (305, 340)], 'adit': [(165, 347), (200, 351), (240, 348), (280, 342), (305, 340)],
       'rara': [(165, 355), (200, 354), (240, 344), (280, 341), (305, 344)], 'jabrik': [(170, 340), (195, 339), (228, 325), (258, 334), (305, 341)]}
HEM['danu'] = HEM['jabrik']
def boneka(n, f):
    """Kembalikan bagian boneka: (nama, gambar) pada koordinat lembar yang sama."""
    J = SENDI[n]; dy = J[0][1] - 350; hem = HEM[n]; h, w = f.shape[:2]; al = f[..., 3] / 255; sh = lambda pts: [(x, y + dy) for x, y in pts]; tank = n == 'ucup'; tall = n in ('jabrik', 'danu')
    def cut(m, fill=None, ink=True):
        q = f.copy(); a = np.maximum(al * (m > .5), 0 if fill is None else fill[0] * 1.)
        if fill is not None: k = fill[1][..., None]; q[..., :3] = q[..., :3] * (1 - k) + fill[2] * k
        a = cv2.GaussianBlur(a.astype(np.float32), (3, 3), 0) if fill is not None else np.minimum(a, cv2.GaussianBlur(m.astype(np.float32), (3, 3), 0))
        if ink: # garis tinta di sepanjang potongan, supaya bagian yang menumpuk tetap terbaca
            inside = (a > .5).astype(np.uint8); edge = inside & (cv2.erode(inside, np.ones((3, 3)), iterations=2) == 0); e = edge * (cv2.erode((al > .5).astype(np.uint8), np.ones((3, 3)), iterations=3) if fill is None else 1); e = cv2.GaussianBlur(e.astype(np.float32), (3, 3), 0)[..., None] * .8; q[..., :3] = q[..., :3] * (1 - e) + np.array([22, 18, 26]) * e
        q[..., 3] = a * 255; return q
    hx, hy = J[0]; yy, xx = np.mgrid[:h, :w]; hemy = np.interp(xx[0], [p[0] for p in hem], [p[1] for p in hem]); atas = (yy < hemy[None] + 5)
    sr = f[hy + 18:hy + 42, 225:275, :3].reshape(-1, 3); col = np.median(sr[lum(sr) > np.percentile(lum(sr), 30)], 0)
    cap = np.zeros((h, w), np.uint8); cv2.circle(cap, (hx, hy + 2), 47, 1, -1)
    # kaki depan
    pl = poly((h, w), sh([(238, 304), (285, 322), (362, 384), (400, 450), (432, 508), (505, 495), (505, 600), (385, 600), (376, 545), (328, 446), (290, 456), (244, 402), (205, 385)])); m = np.maximum(pl, cap)
    if n == 'bima': m[575:] = 0
    q = ((cap > 0) | (pl > 0) & atas); kaki = cut(m, (cap, (q & (atas | (al < .5))).astype(np.float32), col)); pg = cut(cap, (cap, np.ones((h, w), np.float32), col * .86), False)
    # lengan
    if tall: ap = [(262, 172), (268, 200), (252, 236), (225, 240), (196, 240), (150, 268), (140, 325), (80, 325), (85, 260), (135, 205), (180, 180)]
    elif tank: ap = [(262, 180), (272, 205), (258, 226), (236, 230), (182, 232), (130, 290), (128, 325), (75, 325), (75, 270), (158, 195), (200, 190)]
    else: ap = [(256, 168), (267, 200), (254, 236), (214, 246), (190, 251), (132, 300), (126, 325), (72, 325), (72, 268), (150, 190), (186, 172)]
    bx, by = J[5]; r = 21 if tank else 28 if tall else 31; by -= 2; bulat = (xx < bx) | ((xx - bx) ** 2 + (yy - by) ** 2 < r * r)   # bahu dibulatkan supaya tidak mencuat saat lengan turun
    lengan = cut(poly((h, w), sh(ap) if not (tank or tall) else ap) * bulat)
    # badan dan kepala
    b = (yy < hemy[None] + 5).astype(np.uint8); back = [(0, 0), (150, 0), (150, 172), (258, 172), (238, 196), (222, 226), (214, 250), (150, 300), (0, 340)]; front = [(338, 214), (328, 246), (312, 280), (322, 345), (520, 345), (520, 214)]
    if tank: back = [(0, 0), (150, 0), (150, 180), (262, 180), (248, 204), (238, 232), (222, 262), (150, 300), (0, 340)]; front = [(326, 214), (322, 262), (312, 290), (322, 345), (520, 345), (520, 214)]
    for g in (back, front): b[poly((h, w), sh(g) if not tank else g) > 0] = 0
    if n == 'rara': b[(yy < 178) & (xx < 300) & (al > 0)] = 1
    bd = largest(cut(b.astype(np.float32)))
    return [('p_badan', bd), ('p_lengan', lengan), ('p_kaki', kaki), ('p_pinggul', pg)]

def bottom(fs): return max(np.where(f[..., 3] > 60)[0].max() for f in fs)
def cutin(name, f):
    """Potongan besar untuk adegan jurus: badan atas pose tendang, resolusi penuh."""
    (e, n, c) = AK[2]; x, y = e[0] - 215, e[1] - 150; q = f[y:y + 400, x:x + 440].copy(); q[..., :3] *= q[..., 3:] / 255; q = cv2.resize(q, None, fx=1.6, fy=1.6, interpolation=cv2.INTER_CUBIC); b = cv2.GaussianBlur(q, (0, 0), 1.6); q = np.clip(q * 1.6 - b * .6, 0, 255); A = np.maximum(q[..., 3:] / 255, .02); q[..., :3] = np.clip(q[..., :3] / A, 0, 255)
    cv2.imwrite(OUT + name + '_jurus.webp', q.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
    g = f[y + 40:y + 250, x + 130:x + 340].copy(); cv2.imwrite(OUT + name + '_muka.webp', np.clip(g, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
ACT = ['siap', 'ancang', 'tendang', 'ayun', 'sliding', 'hadang', 'jatuh', 'sorak']
def main():
    os.makedirs(OUT, exist_ok=True); NM = ('bima', 'ucup', 'adit', 'rara', 'jabrik')
    with Pool(3) as pool: sheets = pool.starmap(cells, [('aksi', False)] + [(n, n == 'rara') for n in NM])
    aksi = sheets[0]; f = aksi[6]; hs = masks(f); f[..., 3] *= 1 - ((hs[0] > 24) & (hs[0] < 80) & (hs[1] > 80)) * zone(f.shape[:2], [(1285, 1038)], 36); base = [bottom(aksi[:3]) - 4] * 4 + [bottom([f]) - 4 for f in aksi[4:7]] + [bottom([aksi[5]]) + 30]; meta = {}
    base[3] = base[0]
    run = dict(zip(NM, sheets[1:]))
    for k in 'bima',: run[k] = [undust(f, bottom([f])) for f in run[k]]
    for f in run['bima']: f[..., :3] = np.clip(f[..., :3] * np.array([1.05, 1.1, 1.14]), 0, 255)
    def runs(n, fs): return [(k, f, 0, 0) for k, f in boneka(n, fs[0])]
    def acts(n, head, idx=range(1, 8)): return [(ACT[i], dress(aksi[i], i, FIT[n], None) if n == 'bima' else dress(aksi[i], i, FIT[n], head), base[i], 0) for i in idx]
    meta['bima'] = pack('bima', runs('bima', run['bima']) + acts('bima', None))
    for n in ('ucup', 'adit', 'rara'): meta[n] = pack(n, runs(n, run[n]) + acts(n, cuthead(run[n][0], n)))
    J = run['jabrik']; jh = cuthead(J[0], 'jabrik'); keep = [('terbang', J[5], bottom([J[5]]) + 6, 0), ('peluk', J[6], bottom([J[6]]) - 4, 0), ('sorak', J[7], bottom([J[7]]) + 30, 0)]
    meta['jabrik'] = pack('jabrik', runs('jabrik', J) + keep + acts('jabrik', jh, [1, 2, 3, 4, 5, 6]))
    LOOKH = {'bima': None, 'jabrik': jh, **{n: cuthead(run[n][0], n) for n in ('ucup', 'adit', 'rara')}}
    # Danu
    dh0, dp = jh; dh, _ = greenify(buzz(dh0, dp)); g = cv2.cvtColor(J[0][150:205, 290:372, :3].clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY); D = []; LOOKH['danu'] = (dh, dp)
    for i, f in enumerate(J):
        im = np.where(f[..., 3:] > 128, f[..., :3], 0).clip(0, 255).astype(np.uint8); r = cv2.matchTemplate(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), g, cv2.TM_CCOEFF_NORMED); _, v, _, (mx, my) = cv2.minMaxLoc(r); off = np.float32([mx - 290, my - 150]); print('danu', i, round(v, 2), off)
        pts = [tuple(np.float32(p) + off) for p in dp]
        if i == 7: pts = [(1694, 748), (1768, 738), (1752, 790)]
        b, shirt = greenify(f, i); M = sim(dp, pts); er = cv2.warpAffine(poly(f.shape[:2], [(222, 55), (425, 55), (405, 165), (374, 201), (350, 203), (308, 181), (278, 183), (222, 165)]), M, f.shape[1::-1]); b[..., 3] *= 1 - er; b[..., :3] = b[..., :3]
        yy = np.arange(f.shape[0])[:, None] - (np.where(shirt)[0].min() if shirt.any() else 0); xx = np.arange(f.shape[1])[None]; sl = -.42 if i == 5 else .22 if i < 5 else 0; band = (((yy - sl * (xx - pts[0][0])) % 42) < 11) & (shirt > 0); tint(b, cv2.GaussianBlur(band.astype(np.float32), (3, 3), 0), hexc('#efe6c8'), 90)
        over(b, cv2.warpAffine(dh, M, f.shape[1::-1], flags=cv2.INTER_AREA)); D.append(b)
    dk = [('terbang', D[5], bottom([D[5]]) + 6, 0), ('peluk', D[6], bottom([D[6]]) - 4, 0), ('sorak', D[7], bottom([D[7]]) + 30, 0)]
    meta['danu'] = pack('danu', runs('danu', D) + dk + acts('danu', (dh, dp), [1, 2, 3, 4, 5, 6]))
    for n in LOOKH: cutin(n, dress(aksi[2], 2, FIT[n], LOOKH[n]))
    json.dump(meta, open(OUT + 'sprite.json', 'w'), separators=(',', ':'))
if __name__ == '__main__': main()
