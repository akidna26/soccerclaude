"""20 pose Ahmad (assets-src/ahmad-v2, gambar pemilik gim) -> atlas sprite bima.webp + potret.
Gambarnya tidak digambar ulang: hanya latar putihnya yang dibuang. Jalankan SESUDAH bake_sprite.py."""
import cv2, glob, json, os, sys
import numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = R + '/assets-src/ahmad-v2/'; OUT = R + '/src/assets/sprite/'
PXM = 415.0   # piksel gambar per meter
TANAH = 603   # garis pijak yang sama di semua gambar
# nomor gambar -> (nama bingkai, x pusat badan, garis pijak)
F = {i: (f'l{i - 1}', 312, TANAH) for i in range(1, 9)} | {i: (f'b{i - 9}', 330, TANAH - 3) for i in range(9, 13)} | {
    13: ('siap', 300, 604), 14: ('siapb', 312, 598), 15: ('ancang', 345, 596), 16: ('tendang', 330, 600), 17: ('ayun', 325, 604),
    18: ('sliding', 270, 596), 19: ('sorak', 312, TANAH), 20: ('sorak2', 340, TANAH)}

def potong(a):
    """Latar putih -> transparan. Lubang tertutup (sela lengan, sela rambut) ikut dibuang kalau warnanya persis latar;
    strip, kerah, dan gigi yang putih dibiarkan karena luasnya kecil atau warnanya berbeda."""
    f = a.astype(np.float32); bg = np.median(np.concatenate([f[:6].reshape(-1, 3), f[-6:].reshape(-1, 3), f[:, :6].reshape(-1, 3)]), 0)
    d = np.abs(f - bg).max(2); n, lab, st, _ = cv2.connectedComponentsWithStats((d < 14).astype(np.uint8), connectivity=4); luar = np.zeros(d.shape, bool); tepi = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}; lubang = []
    for i in range(1, n):
        if i in tepi: luar |= lab == i
        elif st[i, 4] >= 6:
            m = lab == i; e = np.abs(np.median(f[m], 0) - bg).max(); lubang.append((i, tuple(int(v) for v in st[i]), round(float(e), 1)))
    return f, bg, d, lab, luar, lubang

def daerah_rambut(d, x, y):
    """Rambut di sekeliling muka, tanpa mata, gigi, dan strip bahu."""
    ys, xs = np.nonzero(d > 60); top = ys.min(); k = xs[ys < top + 60]; return (y < top + 62) | (x < k.min() + 75) & (y < top + 112) | (x > k.max() - 14) & (y < top + 100)

def alfa(f, bg, luar):
    """Tepi lembut: warna campuran tinta+latar diurai lagi menjadi tinta dan kepekatan."""
    dekat = cv2.distanceTransform((~luar).astype(np.uint8), cv2.DIST_L2, 5); inti = dekat > 2.6; al = np.where(luar, 0., 1.).astype(np.float32); c = f.copy()
    # warna acuan tiap piksel tepi: piksel paling jauh dari latar di sekitarnya
    D = np.abs(f - bg).max(2); K = cv2.dilate(D, np.ones((5, 5), np.uint8)); t = (~luar) & ~inti
    # di daerah rambut, putih pucat di sela helai juga latar meski tidak pernah seputih latar aslinya
    Y, X = np.indices(D.shape); t |= (~luar) & (D < 75) & (f.max(2) - f.min(2) < 60) & daerah_rambut(D, X, Y)
    N = np.maximum(K * .92, 24)
    pekat = cv2.GaussianBlur(f, (0, 0), .6); N = np.where(pekat.max(2) - pekat.min(2) > 42, np.minimum(N, 80), N)   # helai pirang dan kulit memang terang: jangan dianggap campuran latar
    al[t] = np.clip(D[t] / N[t], 0, 1)
    k = np.maximum(al, .12)[..., None]; c = np.where(t[..., None], np.clip((f - bg * (1 - k)) / k, 0, 255), c)
    # warna di luar siluet diisi dari tepi terdekat supaya tidak ada pinggiran putih saat gambar diperkecil
    _, L = cv2.distanceTransformWithLabels((al < .5).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.nonzero(al >= .5); peta = np.zeros((L.max() + 1, 3), np.float32); peta[L[ys, xs]] = c[ys, xs]; c = np.where((al < .5)[..., None], peta[L], c)
    return np.dstack([c, al * 255]).clip(0, 255).astype(np.uint8)

def main():
    G = {}
    for i in range(1, 21):
        a = cv2.imread(glob.glob(SRC + f'{i:02d}-*.webp')[0]); f, bg, d, lab, luar, lub = potong(a)
        for j, s, e in lub:
            buang = latar(d, s, e)
            if '-v' in sys.argv: print(i, s, e, 'buang' if buang else 'simpan')
            if buang: luar |= lab == j
        G[i] = alfa(f, bg, luar)
    # atlas: rak sederhana
    P = 3; W = 2048; x = y = h = 0; at = {}; K = {}
    for i in sorted(G, key=lambda i: -int(np.ptp(np.nonzero(G[i][..., 3] > 8)[0]))):
        ys, xs = np.nonzero(G[i][..., 3] > 8); b = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; w, t = b[2] - b[0], b[3] - b[1]
        if x + w + P > W: x = 0; y += h + P; h = 0
        at[i] = (x, y, w, t, b); x += w + P; h = max(h, t)
    H = (y + h + 63) // 64 * 64; A = np.zeros((H, W, 4), np.uint8)
    for i, (x, y, w, t, b) in at.items():
        A[y:y + t, x:x + w] = G[i][b[1]:b[3], b[0]:b[2]]; n, cx, gy = F[i]; K[n] = [round(float(v), 5) for v in (x / W, y / H, w / W, t / H, (cx - b[0]) / PXM, (gy - b[1]) / PXM, w / PXM, t / PXM)]
    K['hadang'] = K['siap']; K['jatuh'] = K['sliding']   # belum ada gambarnya: pinjam pose terdekat
    cv2.imwrite(OUT + 'bima.webp', A, [cv2.IMWRITE_WEBP_QUALITY, 88])
    M = json.load(open(OUT + 'sprite.json')); M['bima'] = {'w': W, 'h': int(H), 'f': K}; T = json.dumps(M, separators=(',', ':')); open(OUT + 'sprite.json', 'w').write(T)
    if '-v' in sys.argv: print(W, H, os.path.getsize(OUT + 'bima.webp'))
    potret(G)

def latar(d, s, e):
    """Sela rambut dan sela antara lengan/kaki dan badan = latar. Strip, kerah, mata, dan gigi yang putih = bukan."""
    top = np.nonzero(d > 60)[0].min(); cx, cy = s[0] + s[2] / 2, s[1] + s[3] / 2
    return daerah_rambut(d, cx, cy) and s[4] >= 6 or cy > top + 195 and s[4] >= 40 and e < 4

def potret(G):
    """Muka untuk menu dan papan skor, dan potongan besar untuk adegan jurus."""
    def kotak(g, x, y, w, h, W):
        q = np.zeros((h, w, 4), np.float32); y0 = max(0, -y); src = g[max(0, y):y + h, x:x + w]; q[y0:y0 + src.shape[0], :src.shape[1]] = src; q[..., :3] *= q[..., 3:] / 255
        q = cv2.resize(q, (W, round(h * W / w)), interpolation=cv2.INTER_CUBIC if W > w else cv2.INTER_AREA).clip(0, 255); q[..., :3] /= np.maximum(q[..., 3:] / 255, .02); return q.clip(0, 255).astype(np.uint8)
    cv2.imwrite(OUT + 'bima_muka.webp', kotak(G[13], 272, -48, 215, 215, 210), [cv2.IMWRITE_WEBP_QUALITY, 90])
    cv2.imwrite(OUT + 'bima_jurus.webp', kotak(G[16], 68, -42, 528, 480, 704), [cv2.IMWRITE_WEBP_QUALITY, 86])

if __name__ == '__main__': main()
