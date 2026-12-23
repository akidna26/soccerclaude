import numpy as np, json, sys, time
from skimage.measure import marching_cubes
f4=np.float32
def grid(lo,hi,h):
    ax=[np.arange(a,b+h,h,dtype=f4) for a,b in zip(lo,hi)]
    return np.meshgrid(*ax,indexing='ij'),ax
def ln(*v): return np.sqrt(sum(a*a for a in v))
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cone(P,a,b,ra,rb,sq=None):
    a=np.array(a,f4);b=np.array(b,f4);d=b-a;t=np.clip(sum((P[i]-a[i])*d[i] for i in range(3))/(d@d),0,1)
    return ln(*[P[i]-a[i]-t*d[i] for i in range(3)])-(ra+(rb-ra)*t)
def ell(P,c,r):
    q=[(P[i]-c[i])/r[i] for i in range(3)];k0=ln(*q);k1=ln(*[q[i]/r[i] for i in range(3)])+1e-6
    return k0*(k0-1)/k1
def prof(z,zs,vs): 
    from scipy.interpolate import PchipInterpolator as I
    zs=np.array(zs);return I(zs,vs)(np.clip(z,zs[0],zs[-1])).astype(f4)
def mesh(F,ax,h,attrs={}):
    v,f,n,_=marching_cubes(F,0,spacing=(h,h,h)); v=v+np.array([a[0] for a in ax])
    from scipy.ndimage import map_coordinates
    g=((v-np.array([a[0] for a in ax]))/h).T
    return v,f,{k:map_coordinates(A,g,order=1) for k,A in attrs.items()}
SH=(.128,.005,1.075);EL=(.232,.018,.905);WR=(.312,-.012,.752)
HIP=(.066,.0,.73);KN=(.083,-.006,.405);AN=(.092,.018,.075)
def arah(a,b): d=np.array(b)-np.array(a);return d/np.linalg.norm(d)
def kepala(P):
    ax=np.abs(P[0]);Q=[ax,P[1],P[2]]
    d=ell(P,(0,.008,1.305),(.098,.112,.104))
    d=smin(d,ell(P,(0,-.030,1.232),(.074,.070,.070)),.045)          # wajah bawah
    d=smin(d,ell(P,(0,-.066,1.184),(.030,.026,.022)),.040)          # dagu
    d=smin(d,ell(Q,(.046,-.062,1.232),(.030,.026,.028)),.03)        # pipi
    d=smax(d,-ell(Q,(.042,-.122,1.268),(.030,.022,.018)),.020)      # rongga mata
    d=smin(d,cone(P,(0,-.098,1.268),(0,-.117,1.236),.006,.0100),.022) # hidung
    d=smin(d,ell(Q,(.007,-.107,1.232),(.007,.008,.006)),.008)
    d=smin(d,ell(Q,(.036,-.089,1.290),(.030,.012,.009)),.018)     # tulang alis
    d=smin(d,ell(P,(0,-.086,1.206),(.026,.014,.007)),.012);d=smin(d,ell(P,(0,-.083,1.191),(.020,.014,.006)),.012)   # bibir
    d=smin(d,ell(Q,(.0125,-.103,1.236),(.0065,.009,.0065)),.006)   # cuping hidung
    e=ell(Q,(.103,.020,1.257),(.012,.021,.032)); e=smax(e,-ell(Q,(.116,.012,1.259),(.010,.012,.021)),.006)
    return smin(d,e,.008)
def tangan(Q):
    ar=arah(EL,WR);W=np.array(WR);fw=np.array([0,-1,0.]);fw=fw-ar*(fw@ar);fw/=np.linalg.norm(fw);nm=np.cross(ar,fw)
    pt=lambda u,v,w:tuple(W+ar*u+fw*v+nm*w)
    p=smin(cone(Q,pt(.012,.0,0),pt(.062,.017,0),.017,.0125),cone(Q,pt(.012,.0,0),pt(.060,-.017,0),.017,.0115),.02)
    s=np.sign(nm[0]) or 1
    for v,L,sp in ((.024,.050,.006),(.009,.057,.002),(-.007,.053,-.003),(-.021,.042,-.008)):
        a=pt(.060,v,0);b=pt(.060+L*.55,v+sp,-.005*s);c=pt(.060+L*.93,v+sp*1.2,-.030*s)
        p=smin(p,np.minimum(cone(Q,a,b,.0092,.0085),cone(Q,b,c,.0085,.0062)),.0025)
    a=pt(.016,.018,-.004*s);b=pt(.045,.042,-.012*s);c=pt(.072,.047,-.018*s)
    return smin(p,smin(cone(Q,a,b,.012,.0095),cone(Q,b,c,.0095,.0072),.006),.010)
def badan(P):
    Q=[np.abs(P[0]),P[1],P[2]]
    d=smin(cone(P,(0,.016,1.06),(0,.006,1.20),.046,.037),ell(P,(0,.01,1.05),(.13,.07,.06)),.03)
    a=smin(cone(Q,SH,EL,.037,.0245),cone(Q,EL,WR,.0285,.0185),.015)
    m=np.array(EL)*.68+np.array(WR)*.32; a=smin(a,ell(Q,m,(.029,.029,.042)),.02)
    d=smin(d,a,.02)
    l=smin(cone(Q,HIP,KN,.064,.036),cone(Q,KN,AN,.034,.0195),.02)
    l=smin(l,ell(Q,(.088,.018,.300),(.040,.043,.085)),.03)           # betis
    l=smin(l,ell(Q,(.083,-.030,.405),(.026,.018,.032)),.02)          # lutut
    ft=smin(cone(Q,(.092,.040,.030),(.102,-.075,.026),.030,.027),cone(Q,(.092,.010,.07),(.100,-.060,.034),.026,.020),.03)
    ft=smin(ft,ell(Q,(.102,-.085,.022),(.040,.040,.018)),.02)
    for x,y,r in ((.080,-.128,.0135),(.098,-.129,.0100),(.112,-.122,.0092),(.125,-.112,.0086),(.136,-.100,.0082)):
        ft=smin(ft,cone(Q,(x*.75+.026,y+.045,.018),(x,y,r),.012,r),.0028)
    ft=smax(ft,-Q[2]+.002,.006)
    l=smin(l,ell(Q,(.071,.018,.080),(.010,.012,.012)),.012);l=smin(l,ell(Q,(.114,.022,.075),(.010,.012,.012)),.012)
    D=np.minimum(d,smin(l,ft,.025));ar=arah(SH,EL);al=sum((Q[i]-SH[i])*ar[i] for i in range(3))
    D=np.maximum(D,-np.maximum(np.maximum(.53-Q[2],Q[2]-.95),Q[0]-.155))
    return np.maximum(D,-np.maximum(np.maximum(.078-Q[0],al-.085),.93-Q[2]))
def lipat(P,segs,depan):
    x,y,z=P;o=np.zeros_like(x);m=(y<0) if depan else (y>=0)
    for x0,z0,x1,z1,A,wd in segs:
        dx,dz=x1-x0,z1-z0;L2=dx*dx+dz*dz;t=np.clip(((x-x0)*dx+(z-z0)*dz)/L2,0,1);L=L2**.5
        q=((x-x0)*dz-(z-z0)*dx)/L;e=np.maximum(ln(x-x0-t*dx,z-z0-t*dz),0);env=np.sin(np.pi*np.clip(t*.86+.07,0,1))**.7
        k=np.exp(-(e/wd)**2)-.55*np.exp(-((e*np.where(q>0,1,3)-wd*1.7)/(wd*.9))**2)
        o+=A*env*k*m
    return o
KD=((-.118,.985,-.045,.915,.0085,.010),(-.110,.950,-.060,.850,.007,.009),(.120,.990,.035,.930,.0085,.010),(.112,.955,.070,.865,.007,.009),(-.135,.800,-.050,.765,.008,.010),(.140,.830,.055,.775,.0085,.011),(.130,.765,.075,.738,.006,.008),(-.020,.800,.030,.735,.006,.010),(-.165,1.02,-.120,.985,.006,.008),(.165,1.02,.120,.985,.006,.008))
KB=((-.115,.985,-.030,.900,.0085,.011),(.118,.985,.040,.890,.0085,.011),(-.130,.820,-.040,.770,.008,.011),(.135,.805,.050,.752,.008,.010),(0.0,1.03,.012,.930,.005,.010))
SD=((-.030,.655,-.095,.600,.007,.010),(.030,.655,.100,.595,.007,.010),(-.120,.560,-.060,.505,.006,.009),(.060,.560,.120,.500,.006,.009),(.045,.690,.085,.640,.006,.009))
def kaos(P):
    x,y,z=P;Q=[np.abs(x),y,z]
    w=prof(z,[.70,.80,.90,1.0,1.06,1.105,1.13],[.156,.143,.134,.138,.134,.095,.05])
    t=prof(z,[.70,.80,.90,1.0,1.06,1.105,1.13],[.114,.102,.093,.093,.082,.062,.04])
    q=ln(x/w,(y-.004)/t); d=(q-1)*np.minimum(w,t)*.95
    d=smax(d,z-1.128,.02)
    ar=arah(SH,EL);E=np.array(SH)+ar*.128
    s=cone(Q,(.100,.004,1.072),tuple(E+ar*.02),.049,.056)
    al=sum((Q[i]-E[i])*ar[i] for i in range(3))
    t0=d;d=smin(t0,s,.022);dc=smin(t0,np.maximum(s,al),.022)
    an=np.arctan2(y,x)
    lp=.0062*np.sin(an*5+z*38+1.2*np.sin(z*21))*np.exp(-((z-.79)/.085)**2)+.0060*np.sin((Q[0]*.8+z)*95+y*16)*np.exp(-(((Q[0]-.115)/.05)**2+((z-.985)/.06)**2))
    lp=lp*.55+lipat(P,KD,True)+lipat(P,KB,False);d=d+lp;dc=dc+lp
    inn=d+.0075
    hem=.722+.008*np.sin(an*2+.6)-z
    d=np.maximum(dc,hem)
    nk=ln(x*1.0,(y-.012)*1.02)-(.060+.35*np.maximum(z-1.10,0)); 
    v=np.maximum((np.abs(x)-(z-1.025)*.62)*.85,y)        # leher V di depan
    v=np.maximum(v,1.0-z)
    N=np.minimum(np.maximum(nk,1.075-z),v)
    d=np.maximum(d,-N)
    hollow=np.where((z<.80)|((al>-.05)&(Q[0]>.15)&(z>.86))|(z>1.02),-inn,-1)
    d=np.maximum(d,hollow)
    st=np.minimum(np.minimum(np.abs(y-.002),np.abs(y+.022)),np.abs(y-.026))-.0048
    nz=(al-(-.012)); st=np.maximum(st,1.055-z-(Q[0]-.10)*1.15*-1*-1)
    st=np.maximum(np.minimum(np.minimum(np.abs(y-.002),np.abs(y+.022)),np.abs(y-.026))-.0048, (1.088-(Q[0]-.09)*1.35)-z)
    return d,dict(trim=N-(-.0) - 0.0,strip=st,)
def celana(P):
    x,y,z=P;Q=[np.abs(x),y,z]
    w=prof(z,[.62,.70,.78,.86],[.125,.128,.122,.115]);t=prof(z,[.62,.70,.78,.86],[.088,.094,.088,.080])
    d=(ln(x/w,(y-.006)/t)-1)*t; d=smax(smax(d,z-.86,.01),.655-z,.02)
    l=cone(Q,(.062,.004,.72),(.090,-.002,.40),.078,.089)
    l=np.maximum(l,.0025-Q[0]+.0)
    d=smin(d,l,.03)
    an=np.arctan2(y,Q[0]-.08)
    d=d+.0045*np.sin(an*4+z*24)*np.exp(-((z-.52)/.09)**2)+.004*np.sin(z*90+Q[0]*45)*np.exp(-(((Q[0]-.03)/.05)**2+((z-.65)/.05)**2))*(y<0)
    d=d+lipat(P,SD,True)+lipat(P,SD,False)
    hem=.462+.10*(Q[0]-.09)*-.4-z
    F=np.maximum(np.maximum(d,hem),-np.where(z<.56,d+.0075,1))
    st=np.minimum(np.abs(y-.012),np.abs(y+.014))-.0062; st=np.where(Q[0]>.09,st,.02)
    return F,dict(strip=st,trim=np.full_like(z,.05))
def rambut(P,ax,h):
    x,y,z=P
    cap=ell(P,(0,.014,1.312),(.108,.119,.108))
    # garis rambut: depan tinggi, samping sampai telinga, belakang sampai tengkuk
    line=prof(y,[-.12,-.085,-.045,-.02,.02,.05,.09,.13],[1.335,1.325,1.300,1.262,1.285,1.235,1.215,1.21])
    F=smax(cap,line-z,.012)
    rng=np.random.default_rng(7);C=np.array([0,.012,1.300])
    def clump(p0,p1,p2,r):
        nonlocal F
        n=14;ts=np.linspace(0,1,n+1);pts=[(1-t)**2*p0+2*t*(1-t)*p1+t*t*p2 for t in ts];rs=[r*(1-t**1.7)*.98+.0012 for t in ts]
        lo=np.min(pts,0)-r-.012;hi=np.max(pts,0)+r+.012
        s=tuple(slice(max(0,int((lo[i]-ax[i][0])/h)),max(1,int((hi[i]-ax[i][0])/h)+2)) for i in range(3))
        L=[A[s] for A in P];d=None
        for i in range(n):
            c=cone(L,pts[i],pts[i+1],rs[i],rs[i+1]); d=c if d is None else np.minimum(d,c)
        F[s]=smin(F[s],d,.007)
    def pada(az,el,k=1.0): # az 0=depan, 180=belakang
        a,e=np.radians(az),np.radians(el); return C+k*np.array([np.sin(a)*np.cos(e)*.103,-np.cos(a)*np.cos(e)*.114,np.sin(e)*.104])
    def alir(p,b,L,lift,rr,naik=0.):
        o=(p-C)/np.linalg.norm(p-C);b=np.array(b,float);t=b-o*(b@o);t/=np.linalg.norm(t)
        clump(p,p+t*L*.50+o*L*.20,p+t*L+o*L*lift+np.array([0,0,naik*L]),rr)
    for el,n,L,off in ((80,5,.110,20),(58,10,.118,0),(36,13,.112,12),(16,12,.100,0),(-4,11,.088,14),(-22,9,.070,0)):
        for i in range(n):
            az=(off+360*i/n+rng.uniform(-8,8)+180)%360-180
            if abs(az)<40 and el<50: continue
            if abs(az)<78 and el<28: continue
            if abs(az)<104 and el<8: continue
            back=max(0,-np.cos(np.radians(az)))
            b=[.35*np.sin(np.radians(az))+rng.uniform(-.22,.22),1.0-.55*back*(el<30),(.35 if el>30 else .05)-(.95*back if el<30 else .15*back)]
            sm=np.exp(-((abs(az)-100)/32)**2)*(el<40)
            alir(pada(az,el,.88-.05*sm),b,L*rng.uniform(.82,1.18),rng.uniform(.16,.42)*(1-.75*sm)*(.6 if el>70 else 1),(.031 if el>0 else .024)*rng.uniform(.85,1.12)*(1-.22*sm),.10 if 70>el>30 else 0)
    # garis depan: helai besar tersapu ke atas-belakang
    for X,L,rr in ((-.066,.085,.022),(-.034,.105,.026),(.004,.118,.027),(.040,.100,.025),(.070,.080,.021)):
        y0=-.108*np.sqrt(max(0,1-(X/.112)**2));p=np.array([X,y0*.80,1.358])
        clump(p,p+np.array([X*.18+.004,-.026,.052]),p+np.array([X*.55+.018,.030+.25*abs(X),L*.92]),rr)
    # poni pendek, tidak seragam, menyamping
    for X,dx,ZL,rr in ((-.078,-.010,1.268,.015),(-.056,-.020,1.297,.017),(-.030,-.030,1.281,.020),(.004,-.026,1.304,.016),(.028,.022,1.291,.019),(.054,.026,1.303,.016),(.080,.012,1.270,.014)):
        yb=-.105*np.sqrt(max(0,1-(X/.114)**2));clump(np.array([X*.8,yb*.80,1.372]),np.array([X-dx*.35,yb-.020,1.345]),np.array([X+dx,yb-.013,ZL]),rr)
    for s in (-1,1): # cambang
        clump(np.array([s*.096,-.018,1.31]),np.array([s*.106,-.026,1.275]),np.array([s*.099,-.030,1.232]),.0125)
        clump(np.array([s*.098,.050,1.28]),np.array([s*.116,.072,1.25]),np.array([s*.110,.098,1.215]),.021)
    return F
out={}
TGT=dict(kepala=14000,badan=22000,tanganL=5000,tanganR=5000,kaos=34000,celana=18000,rambut=34000)
def Rm(ax,g,c):
    a=np.radians(g);k,s_=np.cos(a),np.sin(a);R=np.eye(4)
    i,j={'x':(1,2),'y':(2,0),'z':(0,1)}[ax];R[i,i]=R[j,j]=k;R[i,j]=-s_;R[j,i]=s_
    A=np.eye(4);A[:3,3]=c;B_=np.eye(4);B_[:3,3]=-np.array(c);return A@R@B_
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def pose(n,v,N):
    M=np.tile(np.eye(4),(len(v),1,1));I=np.eye(4)
    mir=lambda p,s:np.array(p)*[s,1,1]
    if n in('kepala','rambut'):
        M[:]=Rm('z',9,(0,.01,1.14))@Rm('y',-3,(0,.01,1.14))
    x,y,z=v.T;ar=arah(SH,EL)
    if n in('badan','kaos','tanganL','tanganR'):
        for s,turun,maju,siku in ((1,17,-6,-24),(-1,15,7,-14)):
            q=v*[s,1,1]-SH;a=q@ar;pp=np.linalg.norm(q-a[:,None]*ar,axis=1)
            w=ss(-.03,.055,a)*(1-ss(.058,.088,pp) if n=='kaos' else 1.)*(s*x>.05)
            if n=='badan': w=w*(z>.62)*(1-(np.abs(x)<.155)*(z<.9))
            if n[:6]=='tangan': w=1.*(s*x>0)
            q2=v*[s,1,1]-EL;fa=arah(EL,WR);w2=w*ss(-.035,.035,q2@((ar+fa)/np.linalg.norm(ar+fa)))
            S_=Rm('x',maju,mir(SH,s))@Rm('y',s*turun,mir(SH,s));E_=S_@Rm('x',siku,mir(EL,s))
            M+=(w-w2)[:,None,None]*(S_-I)+w2[:,None,None]*(E_-I)
    if n in('badan','celana'):
        for s,pg,lt in ((1,-11,12),(-1,2,6)):
            side=ss(-.018,.018,s*x) if n=='celana' else 1.*(s*x>0);w=side*(1-ss(.60,.74,z))*(np.abs(x)<.19 if n=='celana' else (z<.58))
            k=w*(1-ss(.365,.445,z));f=w*(1-ss(.055,.105,z))
            H_=Rm('x',pg,mir(HIP,s))@Rm('y',-s*1.5,mir(HIP,s));K_=H_@Rm('x',lt,mir(KN,s));F_=K_@Rm('x',-(pg+lt),mir(AN,s))
            M+=(w-k)[:,None,None]*(H_-I)+(k-f)[:,None,None]*(K_-I)+f[:,None,None]*(F_-I)
    p=np.einsum('nij,nj->ni',M[:,:3,:3],v)+M[:,:3,3]-[0,0,.0105];m=np.einsum('nij,nj->ni',M[:,:3,:3],N);return p,m/(np.linalg.norm(m,axis=1,keepdims=True)+1e-9)
def simpan(n,r):
    import fast_simplification as fs
    from scipy.spatial import cKDTree
    v,f,a=r;v=v.astype(f4);fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);N=np.zeros_like(v)
    for i in range(3): np.add.at(N,f[:,i],fn)
    c=(v.max(0)+v.min(0))/2
    if ((v-c)*N).sum()<0: f=f[:,::-1];N=-N
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    v2,f=fs.simplify(v,f.astype(np.int64),target_count=min(TGT[n],len(f)-1));w,j=cKDTree(v).query(v2,k=4);w=1/(w+1e-5);w/=w.sum(1,keepdims=True)
    N=(N[j]*w[...,None]).sum(1);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    v2=v2.astype(float);v0=v2;v2,N=pose(n,v2,N)
    if n=='badan': print('tapak kiri/kanan (m):',*[round(float(v2[(v0[:,2]<.1)&(k*v0[:,0]>0)][:,2].min()),4) for k in(1,-1)])
    a={'r':v0.astype(f4)};a['n']=np.round(N*127).astype(np.int8)
    v=v2; out[n]=(v.astype(f4),f.astype(np.uint32),{k:q if k=='n' else q.astype(f4) for k,q in a.items()}); print(n,len(v),len(f),round(time.time()-T,1),flush=True)
T=time.time()
if __name__=='__main__':
    h=.0022;P,ax=grid((-.14,-.15,1.13),(.14,.15,1.44),h);simpan('kepala',mesh(kepala(P),ax,h))
    h=.0036;P,ax=grid((-.36,-.16,-.01),(.36,.12,1.24),h);simpan('badan',mesh(badan(P),ax,h))
    h=.0017;P,ax=grid((.28,-.10,.60),(.42,.06,.80),h);d=np.maximum(tangan(P),-(sum((P[i]-WR[i])*arah(EL,WR)[i] for i in range(3))+.012));v,f,a=mesh(d,ax,h)
    simpan('tanganL',(v,f,a));simpan('tanganR',(v*[-1,1,1],f[:,::-1],a))
    h=.003;P,ax=grid((-.27,-.13,.69),(.27,.14,1.15),h);d,a=kaos(P);simpan('kaos',mesh(d,ax,h,a))
    P,ax=grid((-.20,-.12,.44),(.20,.13,.88),h);d,a=celana(P);simpan('celana',mesh(d,ax,h,a))
    h=.0022;P,ax=grid((-.21,-.20,1.12),(.21,.28,1.53),h);simpan('rambut',mesh(rambut(P,ax,h),ax,h))
    B=bytearray();J={}
    for n,(v,f,a) in out.items():
        e={}
        for k,q in dict(p=v,i=f,**a).items(): e[k]=[len(B),q.size]; B+=q.tobytes();B+=bytes(-len(B)%4)
        J[n]=e
    open('bima.bin','wb').write(B);json.dump(J,open('bima.json','w'));print(len(B)//1024,'KB')
