import * as THREE from 'three';
/** Cel shading sore: terang dari kiri-depan, rim emas dari matahari kiri-belakang. Warna ditulis langsung dalam sRGB. */
export const toonUniforms = { uKey: { value: new THREE.Vector3(-.46, .60, .66).normalize() }, uSun: { value: new THREE.Vector3(-.62, .5, -.6).normalize() } };
const noise = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export const srgb = (h: string) => { const v = parseInt(h.slice(1), 16); return new THREE.Vector3((v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255); };
const skinVert = (extra: string, body: string) => `
  #include <common>
  #include <skinning_pars_vertex>
  attribute float aKind; varying float vK; varying vec3 vN,vB,vV,vR; varying vec2 vU; ${extra}
  void main(){ vK=aKind; vB=position; vU=uv; vR=normal;
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 w=modelMatrix*vec4(transformed,1.); vN=normalize(mat3(modelMatrix)*objectNormal); vV=cameraPosition-w.xyz; ${body} gl_Position=projectionMatrix*viewMatrix*w; }`;
export function toonMaterial(o: { ghost?: string; kind?: 'body' | 'cloth' | 'head'; uniforms?: Record<string, THREE.IUniform> } = {}) {
  const kind = o.kind ?? 'body', cloth = kind === 'cloth';
  if (o.ghost) return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uGhost: { value: srgb(o.ghost) }, uAlpha: { value: 1 } }, vertexShader: skinVert('', ''), fragmentShader: 'uniform vec3 uGhost; uniform float uAlpha; varying vec3 vN,vV; void main(){ float g=pow(1.-abs(dot(normalize(vN),normalize(vV))),1.4); gl_FragColor=vec4(uGhost*(.25+g)*uAlpha,uAlpha); }' });
  return new THREE.ShaderMaterial({
    uniforms: { ...toonUniforms, ...o.uniforms }, side: cloth ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: skinVert(cloth ? 'attribute vec2 aEdge; varying vec2 vE;' : '', cloth ? 'vE=aEdge;' : ''),
    fragmentShader: `
      uniform vec3 uKey,uSun,uGlow,uSkin,uHair,uShirt,uTrim,uShorts,uShortsT,uFoot,uGlove; uniform float uSeed,uHem,uNeck,uShX,uCut,uDesign,uHeadY,uMud,uBuzz,uFringe; uniform sampler2D uFace,uFold,uPrint,uPrintB; uniform vec2 uExpr; uniform vec4 uChest;
      varying float vK; varying vec3 vN,vB,vV,vR; varying vec2 vU; ${cloth ? 'varying vec2 vE;' : ''} ${noise}
      #define IS(k) (abs(vK-k)<.5)
      void main(){
        vec3 n=normalize(vN), v=normalize(vV), c; if(!gl_FrontFacing) n=-n; vec3 gn=n; float line=0., gloss=0., skin=0., hair=0., ao=0.; vec4 ink=vec4(0.);
        float p=n3(vB*vec3(26.,18.,26.)+uSeed)*.6+n3(vB*70.+uSeed)*.4;
        ${cloth ? `
        vec3 f=texture2D(uFold,vU).rgb; vec2 fn=(f.rg-.5)*2.; vec3 T=normalize(cross(vec3(0.,1.,0.),n)+1e-4), Bt=cross(n,T); n=normalize(n+(T*fn.x+Bt*fn.y)*.60); float shirt=step(.5,vK), ax=abs(vB.x), px=fwidth(vB.x)+fwidth(vB.y)+1e-5;
        if(shirt>.5&&uCut<.5){ float s=uShX-.012+max(0.,vB.y-uNeck+.06)*-.25; if(ax>s) discard; if(ax>s-.012) ink=vec4(uTrim,1.); }
        c=mix(uShorts,uShirt,shirt);
        #define BAND(e,a,b) (smoothstep(a-px,a+px,e)*(1.-smoothstep(b-px,b+px,e)))
        if(shirt>.5){
          float sl=smoothstep(uShX-.02,uShX+.02,ax), up=smoothstep(.35,.55,vR.y);
          c=mix(c,uTrim,1.-smoothstep(.016-px,.016+px,vE.x));
          if(uDesign>.5&&uDesign<1.5) c=mix(c,uTrim,max(BAND(abs(vB.z-uChest.z+.004),.006,.013),BAND(abs(vB.z-uChest.z+.004),.020,.027))*step(.05,vE.x)*smoothstep(.0,.2,vR.y+.1)*step(uNeck-.13,vB.y));
          if(uDesign>1.5&&uDesign<2.5) c=mix(c,uTrim,sl*BAND(vE.y,.0,.022));
          if(uDesign>2.5&&uDesign<3.5) c=mix(c,uTrim,smoothstep(uShX-.03-px,uShX-.03+px,ax));
          vec2 q=vec2(vB.x,vB.y-uChest.y)/uChest.w+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.&&ax<uShX-.01){ vec4 t=vR.z>0.?texture2D(uPrint,q):texture2D(uPrintB,vec2(1.-q.x,q.y)); c=mix(c,t.rgb/max(t.a,.01),t.a); }
          c*=1.-.22*(1.-smoothstep(.0,.010+px,abs(vE.x-.018)-.001))*.6;
        } else { c=mix(c,uShortsT,BAND(abs(vB.z+.002),.004,.012)*step(.09,ax)); }
        c*=1.-.25*BAND(vE.y,.010,.0135)*step(.5,1.);
        float d=smoothstep(.62,.73,n3(vB*vec3(15.,13.,15.)+uSeed*7.)*.70+p*.26+uMud*.09*(1.-smoothstep(.72,1.05,vB.y))); c=mix(c,vec3(.45,.29,.17)*(.8+.3*p),d*uMud*.5); c=mix(c,ink.rgb,ink.a);
        c*=1.-.07*smoothstep(.60,.72,f.b);
        if(shirt<.5) ao+=.55*smoothstep(uHem+.10,uHem+.20,vB.y)*step(uHem+.12,vB.y)*.6; if(!gl_FrontFacing) ao=1.;` : `
        if(IS(0.)||IS(4.)){ c=uSkin; skin=1.; }
        else if(IS(1.)){ c=uHair; hair=1.; } else if(IS(2.)){ c=uFoot; if(vB.y<.016) c=vec3(.93,.90,.82); else if(vB.y<.021) c=vec3(.25,.16,.14); } else if(IS(3.)) c=vB.x>0.?uGlove:mix(uGlove,uTrim,.35); else if(IS(7.)) c=uTrim; else c=uTrim;`}
        ${kind === 'body' ? `
        if(skin>.5){ float a=1.-smoothstep(.0,.055,uHem-vB.y); ao=max(ao,step(vB.y,uHem+.04)*a*.9); ao=max(ao,smoothstep(uHeadY-.115,uHeadY-.085,vB.y)*step(abs(vB.x),.09)*.95);
          float m=smoothstep(.46,.62,n3(vB*vec3(24.,11.,24.)+uSeed*5.)*.7+p*.3+.16*(1.-smoothstep(.05,.5,vB.y))); c=mix(c,vec3(.50,.33,.21),m*.55*uMud*smoothstep(.62,.18,vB.y)); c=mix(c,c*vec3(1.05,.86,.78),smoothstep(.55,.9,n3(vB*13.+3.))*.25);
        }` : ''}
        ${kind === 'head' ? `
        if(IS(4.)){ float fr=smoothstep(.02,.12,vR.z)*step(0.,vU.y)*step(vU.y,1.)*step(0.,vU.x)*step(vU.x,1.); ink=texture2D(uFace,(clamp(vU,.002,.998)+uExpr)*vec2(.25,.5)); ink.a*=fr; ao=smoothstep(.62,.80,vU.y)*step(.0,vR.z)*uFringe; }` : ''}
        c*=.965+.07*p;
        float l=mix(dot(gn,uKey),dot(n,uKey),.60)+(p-.5)*.07; float ew=min(fwidth(l)*.7,.06)+.012; float lit=smoothstep(-ew,ew,l-.06), mid=smoothstep(.55,.72,l), deep=1.-smoothstep(-.52,-.40,l);
        lit*=1.-smoothstep(.35,.6,ao);
        vec3 sh=mix(vec3(.68,.60,.74),vec3(.84,.70,.66),skin); if(hair>.5) sh=vec3(.58,.52,.70);
        vec3 o=c*mix(sh,vec3(1.03,1.01,.98),lit); o*=mix(vec3(1.),vec3(.92,.89,.95),deep*(1.-lit)); o=mix(o,min(vec3(1.),o*vec3(1.09,1.05,.96)+vec3(.022,.014,.0)),mid*(1.-hair));
        if(skin>.5) o+=vec3(.10,.018,-.01)*(1.-smoothstep(0.,.12,abs(l-.05)))*.55; // tepi bayangan kulit hangat
        o+=c*vec3(.24,.13,.05)*max(0.,-n.y)*(1.-lit)*.9;
        if(hair>.5){ float bb=dot(n,normalize(v+vec3(-.30,.95,.05))); float st=uBuzz>.5?0.:smoothstep(.80,.865,bb+(n3(vec3(atan(vR.x,vR.z)*13.,vB.y*8.,1.))-.5)*.20)*(1.-smoothstep(.93,.965,bb)); o+=vec3(.20,.17,.19)*st*(.35+.65*lit); if(uBuzz>.5) o=mix(o,uSkin*.62,.32+.2*p); }
        float ndv=max(dot(n,v),0.), rim=pow(1.-max(dot(gn,v),0.),2.6)*smoothstep(-.05,.45,dot(gn,uSun)); o+=vec3(1.,.76,.42)*smoothstep(.24,.38,rim)*(hair>.5?.34:.52);
        o=mix(o,ink.rgb/max(ink.a,.01)*mix(vec3(.82,.76,.84),vec3(1.),lit),${kind === 'head' ? 'ink.a' : '0.'});
        o+=uGlow*(.07+pow(1.-max(dot(gn,v),0.),1.8)*1.1); gl_FragColor=vec4(o,1.); }`,
  });
}
export function outlineMaterial(cloth: boolean, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms,
    vertexShader: skinVert('', 'float d=length(vV); float th=IS(1.)?.45:IS(4.)?.9:1.; w.xyz+=vN*clamp(d*.00020*projectionMatrix[1][1],.0011,.0085)*th;').replace('void main(){', '#define IS(k) (abs(aKind-k)<.5)\n void main(){'),
    fragmentShader: `uniform vec3 uSkin,uHair,uShirt,uShorts,uGlow; uniform float uCut,uShX,uNeck; varying float vK; varying vec3 vB; void main(){ vec3 c=${cloth ? 'vK>.5?uShirt:uShorts' : 'vK<.5||abs(vK-4.)<.5?uSkin:abs(vK-1.)<.5?uHair:vec3(.4)'}; ${cloth ? 'if(vK>.5&&uCut<.5&&abs(vB.x)>uShX-.012+max(0.,vB.y-uNeck+.06)*-.25) discard;' : ''} gl_FragColor=vec4(c*vec3(.24,.15,.16)+vec3(.045,.02,.025)+uGlow*.5,1.); }`,
  });
}
