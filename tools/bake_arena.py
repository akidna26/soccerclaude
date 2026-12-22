"""Bake the painted arena reference into textures usable by a real 3D scene.

The painting is treated as a photo taken by a virtual camera ("painting camera").
Its ground is un-projected to a top-down albedo, painted lines/sandals are removed and
chalk lines are redrawn at the exact simulation dimensions. The strip above the fence
becomes a backdrop that the engine places on displaced 3D geometry.
Keep CAM in sync with src/view/paintcam.ts.
"""
import cv2, numpy as np, sys, os
rng = np.random.default_rng(7)
root = os.path.join(os.path.dirname(__file__), '..')
im = cv2.imread(f'{root}/assets-src/ref-arena.webp')
H, W = im.shape[:2]
F, CX, CY, CH, CZ, TH = 1500., 835., 470.5, 13.9, 26.3, np.radians(24.1)
HW, HD, GOAL = 29.0, 16.0, 1.8
K = 1.8125                     # lukisan diperbesar supaya garisnya pas dengan lapangan 58 x 32 m
X0, X1, Z0, Z1 = -36., 36., -19.5, 20.5
TW, THH = 4096, 2276

def proj(x, z, y=0.):
    x, z = x/K, z/K
    d, h = CZ - z, CH - y
    zc = d*np.cos(TH) + h*np.sin(TH); yc = h*np.cos(TH) - d*np.sin(TH)
    return CX + F*x/zc, CY + F*yc/zc

# --- 1. remove painted lines + sandals -------------------------------------------------
m = np.zeros((H, W), np.uint8)
L = lambda a, b, w=13: cv2.line(m, a, b, 255, w)
L((190,407),(1482,407),12); L((0,850),(1672,850),20); L((835,400),(835,850),17)
L((202,404),(0,596),13); L((1468,404),(1672,600),13)
L((125,466),(280,466),12); L((278,466),(198,592),13); L((0,590),(202,590),12)
L((1380,468),(1545,468),12); L((1382,468),(1466,594),13); L((1462,592),(1672,593),12)
cv2.ellipse(m,(835,530),(156,58),0,0,360,255,13)
cv2.ellipse(m,(240,533),(50,37),0,-85,125,255,17); cv2.ellipse(m,(1424,533),(51,37),0,60,275,255,17)
cv2.line(m,(262,500),(284,506),255,18); cv2.line(m,(1380,512),(1405,502),255,18); cv2.line(m,(212,566),(250,564),255,14); cv2.line(m,(1405,560),(1450,570),255,16)
cv2.circle(m,(835,525),12,255,-1); cv2.circle(m,(272,508),24,255,-1); cv2.circle(m,(1392,510),26,255,-1)
for c,r in [((107,485),22),((33,559),28),((1565,486),24),((1640,558),32)]: cv2.circle(m,c,r,255,-1)
for q in (np.s_[455:610, 195:310], np.s_[455:610, 1355:1480]): m[q] = cv2.dilate(m[q], np.ones((13, 13), np.uint8))   # sisa garis kotak penalti lama
clean = cv2.inpaint(im, m, 5, cv2.INPAINT_TELEA)
# re-grain the inpainted areas with dirt detail borrowed from a clean patch
patch = im[610:830, 1000:1290].astype(np.float32)
hp = patch - cv2.GaussianBlur(patch, (0,0), 9)
tile = np.tile(np.block([[[hp],[hp[:, ::-1]]],[[hp[::-1]],[hp[::-1, ::-1]]]]) if False else
     np.vstack([np.hstack([hp, hp[:, ::-1]]), np.hstack([hp[::-1], hp[::-1, ::-1]])]), (3,4,1))[:H,:W]
mf = cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),2)[...,None]
clean = np.clip(clean.astype(np.float32) + tile*mf*.9, 0, 255)

# --- 2. un-project to top-down ----------------------------------------------------------
xs = np.linspace(X0, X1, TW, dtype=np.float32); zs = np.linspace(Z0, Z1, THH, dtype=np.float32)
gx, gz = np.meshgrid(xs, zs)
u, v = proj(gx, gz)
# reflect whatever falls outside the painting, and avoid the foreground plants
def refl(a, lo, hi):
    s = hi-lo; t = np.mod(a-lo, 2*s); return lo + np.where(t > s, 2*s-t, t)
vmax = np.full_like(v, 905.)
edge = np.clip((np.abs(gx)/K-2)/13, 0, 1); edge = edge*edge*(3-2*edge)      # plants grow toward both corners
vmax = 905 - edge*190
v2 = np.where(v > vmax, 2*vmax - v, v); v2 = np.maximum(v2, 396)
u2 = refl(u, 22, W-22)
top = cv2.remap(clean, u2.astype(np.float32), v2.astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
top = top.astype(np.float32)
# soften mirror seams a touch & add even grain so stretched far rows keep texture
g = cv2.resize(tile[:440,:580], (TW//4, THH//4)); g = np.tile(g,(4,4,1))
g = cv2.resize(g, (TW, THH)) if g.shape[:2] != (THH,TW) else g
far = np.clip((-gz/K+2)/10, 0, 1)[...,None]
top = np.clip(top + g*(.25+.45*far), 0, 255)
# grass fringe outside the lines
n = np.zeros((THH,TW),np.float32)
for s,a in ((90,1.),(34,.7),(12,.45),(4,.3)):
    q = cv2.GaussianBlur(rng.standard_normal((THH//2,TW//2)).astype(np.float32),(0,0),s/2); q/=q.std(); n += a*cv2.resize(q,(TW,THH))
n /= n.std()
out = np.maximum(np.abs(gx)-HW-.9, np.abs(gz)-HD-.75)
gm = np.clip((out*1.1 + n*.42)*1.6, 0, 1); gm = cv2.GaussianBlur(gm,(0,0),1.5)[...,None]
lum = cv2.cvtColor(top.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)[...,None]/150
strk = cv2.GaussianBlur(rng.standard_normal((THH,TW)).astype(np.float32),(0,0),sigmaX=1.2,sigmaY=5); strk/=strk.std()
grass = np.array([40,104,98],np.float32)*np.clip(lum,.5,1.3)*(1+.17*strk[...,None])*(1+.1*n[...,None])
top = top*(1-gm*.88) + np.clip(grass,0,255)*gm*.88

# --- 3. chalk lines at exact sim dimensions ----------------------------------------------
ss=TW/(X1-X0); P=lambda x,z:(int(round((x-X0)*ss)),int(round((z-Z0)*ss)))
c = np.zeros((THH,TW),np.float32); w=8
def ln(a,b): cv2.line(c,P(*a),P(*b),1.,w,cv2.LINE_AA)
for s in (-1,1):
    ln((-HW,s*HD),(HW,s*HD)); ln((s*HW,-HD),(s*HW,HD))
    ln((s*HW,-5.4),(s*(HW-6),-5.4)); ln((s*HW,5.4),(s*(HW-6),5.4)); ln((s*(HW-6),-5.4),(s*(HW-6),5.4))
    cv2.ellipse(c,P(s*(HW-6),0),(int(1.6*ss),int(2.0*ss)),0,90 if s>0 else -90,270 if s>0 else 90,1.,w,cv2.LINE_AA)
ln((0,-HD),(0,HD)); cv2.circle(c,P(0,0),int(3.6*ss),1.,w,cv2.LINE_AA); cv2.circle(c,P(0,0),11,1.,-1,cv2.LINE_AA)
fine = cv2.GaussianBlur(rng.standard_normal((THH,TW)).astype(np.float32),(0,0),1.6); fine/=fine.std()
c = cv2.GaussianBlur(c,(0,0),1.6)*np.clip(.72+.3*fine+.16*n,0,1)*.9
c = c[...,None]
top = top*(1-c)+np.array([214,232,242],np.float32)*np.clip(lum+.12,.45,1.06)*c
os.makedirs(f'{root}/src/assets',exist_ok=True)
cv2.imwrite(f'{root}/src/assets/ground.webp', np.clip(top,0,255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY,74])

# --- 4. backdrop ---------------------------------------------------------------------------
b = cv2.resize(im[:404], (2508, 606), interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
b = np.clip(b + .45*(b-cv2.GaussianBlur(b,(0,0),1.6)),0,255)
cv2.imwrite(f'{root}/src/assets/backdrop.webp', b.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY,84])
if '--preview' in sys.argv: cv2.imwrite(sys.argv[-1], cv2.resize(top.astype(np.uint8),(1536,841)))
