"""Tekstur arena, seluruhnya dibuat dari kode: rumput, tanah, genteng, plester, daun, pelepah. python3 tools/bake_world.py"""
import os, numpy as np, cv2
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src/assets/world/'); R = np.random.default_rng(7); Q = [cv2.IMWRITE_WEBP_QUALITY, 78]
def noise(S, f, s=0):
    r = np.random.default_rng(s); g = r.random((f, f)); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap'); y, x = np.mgrid[0:S, 0:S] * f / S; i, j = y.astype(int), x.astype(int); u, v = y - i, x - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v)
    return (g[i, j] * (1 - v) + g[i, j + 1] * v) * (1 - u) + (g[i + 1, j] * (1 - v) + g[i + 1, j + 1] * v) * u
fbm = lambda S, f, o=5, s=0: sum(noise(S, f * 2 ** k, s + k) * .5 ** k for k in range(o)) / sum(.5 ** k for k in range(o))
def grass(S=1024):
    im = np.zeros((S, S, 3), np.float32); im[:] = (16, 34, 27); im *= (.7 + .6 * fbm(S, 8))[..., None]
    for k in range(26000):
        d = k / 26000; x, y = R.random(2) * S; L = R.uniform(14, 40); a = -np.pi / 2 + R.normal(0, .75); b = a + R.normal(0, .5); p = np.array([[x, y], [x + np.cos(a) * L * .5, y + np.sin(a) * L * .5], [x + np.cos(a) * L * .5 + np.cos(b) * L * .5, y + np.sin(a) * L * .5 + np.sin(b) * L * .5]]); t = R.random(); c = np.array([30, 88, 62]) * (1 - t) + np.array([52, 132, 112]) * t
        if R.random() < .10: c = np.array([92, 158, 172])
        c = c * (.38 + .72 * d) * R.uniform(.8, 1.15); w = 1 if R.random() < .55 else 2
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                q = p + [ox, oy]
                if q[:, 0].max() < 0 or q[:, 1].max() < 0 or q[:, 0].min() > S or q[:, 1].min() > S: continue
                cv2.polylines(im, [np.round(q * 16).astype(np.int32)], False, (c * .8).tolist(), w, cv2.LINE_AA, 4)
    cv2.imwrite(O + 'rumput.webp', im.clip(0, 255).astype(np.uint8), Q)
def dirt(S=1024):
    h = fbm(S, 6, 7, 20); f = fbm(S, 40, 4, 40); L = .72 + (h - .5) * .5 + (f - .5) * .5; im = np.stack([L * 84, L * 122, L * 158], -1).astype(np.float32)
    for k in range(5200):
        x, y = R.random(2) * S; r = R.gamma(1.3, 1.5) + .6; c = R.uniform(.6, 1.3) * np.array([98, 128, 156])
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                if -20 < x + ox < S + 20 and -20 < y + oy < S + 20: cv2.ellipse(im, (int(x + ox + 1), int(y + oy + 1)), (int(r * 1.3) + 1, int(r) + 1), 20, 0, 360, (c * .45).tolist(), -1, cv2.LINE_AA); cv2.ellipse(im, (int(x + ox), int(y + oy)), (int(r * 1.2), int(r)), 20, 0, 360, c.tolist(), -1, cv2.LINE_AA)
    cv2.imwrite(O + 'tanah.webp', im.clip(0, 255).astype(np.uint8), Q)
def roof(S=512):
    n = 8; y, x = np.mgrid[0:S, 0:S] / S; r = np.floor(y * n); v = y * n - r; u = (x * n + .5 * (r % 2)) % 1; c = np.floor(x * n + .5 * (r % 2)) % n; t = np.random.default_rng(3).random((n, n))[r.astype(int), c.astype(int)]; prof = np.sin(u * np.pi) ** .6
    L = (.42 + .58 * prof) * (.45 + .6 * np.clip(v * 3.2, 0, 1)) * (.72 + .5 * t); g = fbm(S, 8, 5, 60); m = np.clip((g - .55) * 5, 0, 1)[..., None]; im = L[..., None] * np.array([58, 88, 168]); im = im * (1 - m * .55) + L[..., None] * np.array([70, 92, 84]) * m * .55; cv2.imwrite(O + 'genteng.webp', im.clip(0, 255).astype(np.uint8), Q)
def plaster(S=512):
    g = fbm(S, 5, 6, 80); f = noise(S, 200, 90); y = np.linspace(0, 1, S)[:, None]; L = .86 + (g - .5) * .22 + (f - .5) * .07; st = np.clip(fbm(S, 24, 3, 99) * .6 + y * .75 - .92, 0, 1) * 1.3; im = L[..., None] * np.array([236, 242, 246]); im = im * (1 - st[..., None] * [.62, .5, .38]); cv2.imwrite(O + 'tembok.webp', im.clip(0, 255).astype(np.uint8), Q)
def leaves(S=512):
    im = np.zeros((S, S, 4), np.float32)
    for k in range(620):
        d = k / 620; a = R.random() * 6.283; r = np.sqrt(R.random()) * S * .43; x, y = S / 2 + np.cos(a) * r, S / 2 + np.sin(a) * r; L = R.uniform(14, 30); b = R.normal(np.pi / 2, .9); w = L * .36; t = np.linspace(0, 1, 9); s = np.sin(t * np.pi) ** .8 * w * .5; ax = np.array([np.cos(b), np.sin(b)]); n = np.array([-ax[1], ax[0]]); c0 = np.array([x, y]); up = c0 + ax * (t[:, None] * L) + n * s[:, None]; dn = c0 + ax * (t[:, None] * L) - n * s[:, None]; g = R.random(); col = (np.array([28, 78, 44]) * (1 - g) + np.array([54, 134, 104]) * g) * (.42 + .75 * d)
        cv2.fillPoly(im, [np.round(np.vstack([up, dn[::-1]]) * 16).astype(np.int32)], [*col.tolist(), 255], cv2.LINE_AA, 4); cv2.line(im, tuple(np.round(c0).astype(int).tolist()), tuple(np.round(c0 + ax * L).astype(int).tolist()), [*(col * 1.25).tolist(), 255], 1, cv2.LINE_AA)
    m = im[..., 3] > 30; bl = cv2.GaussianBlur(im[..., :3] * m[..., None], (0, 0), 9) / np.maximum(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 9), 1e-3)[..., None]; im[~m, :3] = bl[~m]; cv2.imwrite(O + 'daun.webp', im.clip(0, 255).astype(np.uint8), Q)
def frond(S=512):
    im = np.zeros((S // 2, S, 4), np.float32); h = S // 4
    for k in range(74):
        t = k / 74; x = 10 + t * (S - 40); L = h * .96 * np.sin(np.clip(t * 1.05 + .10, 0, 1) * np.pi) ** .55
        for sd in (-1, 1):
            e = np.array([x + 26 + 10 * R.random(), h + sd * L]); w = 3.6; g = R.random(); col = np.array([36, 92, 58]) * (1 - g) + np.array([58, 142, 112]) * g; cv2.fillPoly(im, [np.round(np.array([[x - w, h], [x + w, h], e]) * 16).astype(np.int32)], [*(col * (.8 if sd < 0 else 1.05)).tolist(), 255], cv2.LINE_AA, 4)
    cv2.line(im, (0, h), (S - 30, h), (86, 150, 150, 255), 4, cv2.LINE_AA); m = im[..., 3] > 30; im[~m, :3] = (44, 110, 80); cv2.imwrite(O + 'pelepah.webp', im.clip(0, 255).astype(np.uint8), Q)
for f in (grass, dirt, roof, plaster, leaves, frond): f()
