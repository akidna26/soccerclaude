import * as T from './three.module.js';
import{J,B}from'./data.js';
export function wajah(){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');
 // 0.26 m x 0.26 m, pusat (0,1.27)
 const X=x=>(x/.26+.5)*1024,Y=z=>(.5-(z-1.27)/.26)*1024;g.lineCap=g.lineJoin='round';
 for(const s of[-1,1]){g.save();g.translate(X(s*.0425),Y(1.262));g.scale(s*1.1,1);
  g.beginPath();g.moveTo(-62,18);g.bezierCurveTo(-50,-62,30,-82,70,-22);g.bezierCurveTo(74,30,40,62,0,62);g.bezierCurveTo(-38,60,-56,44,-62,18);g.closePath();
  g.fillStyle='#fff6e4';g.fill();g.save();g.clip();
  g.fillStyle='rgba(120,70,40,.35)';g.fillRect(-90,-90,200,48);
  const ix=-2;g.fillStyle='#3a1a0c';g.beginPath();g.ellipse(ix,0,41,54,0,0,7);g.fill();
  g.fillStyle='#8a4a1e';g.beginPath();g.ellipse(ix,14,31,36,0,0,7);g.fill();g.fillStyle='#1c0b06';g.beginPath();g.ellipse(ix,-2,20,28,0,0,7);g.fill();
  g.restore();
  g.strokeStyle='#1d0d08';g.lineWidth=17;g.beginPath();g.moveTo(-62,14);g.bezierCurveTo(-50,-64,30,-84,72,-22);g.stroke();
  
  g.lineWidth=5;g.beginPath();g.moveTo(-26,62);g.quadraticCurveTo(14,70,48,46);g.stroke();
  g.lineWidth=4;g.beginPath();g.moveTo(-36,-76);g.quadraticCurveTo(20,-104,62,-66);g.stroke();
  g.fillStyle='#1d0d08';g.beginPath();g.moveTo(-72,-104);g.quadraticCurveTo(10,-166,104,-108);g.quadraticCurveTo(20,-122,-64,-66);g.closePath();g.fill();g.restore();
  g.fillStyle='#fffdf4';g.beginPath();g.ellipse(X(s*.0425)-14,Y(1.262)-20,11,15,0,0,7);g.fill();
}
 // hidung + senyum
 g.strokeStyle='#5d2a14';g.lineWidth=5;g.beginPath();g.moveTo(X(-.007),Y(1.2285));g.quadraticCurveTo(X(0),Y(1.2255),X(.007),Y(1.2285));g.stroke();
 g.beginPath();g.moveTo(X(-.025),Y(1.2075));g.quadraticCurveTo(X(0),Y(1.2015),X(.027),Y(1.2095));g.quadraticCurveTo(X(.018),Y(1.189),X(0),Y(1.188));g.quadraticCurveTo(X(-.018),Y(1.189),X(-.025),Y(1.2075));g.closePath();
 g.fillStyle='#fff6e6';g.fill();g.save();g.clip();g.fillStyle='#7c2a1c';g.fillRect(0,Y(1.1965),1024,80);g.restore();g.strokeStyle='#30120a';g.lineWidth=7;g.stroke();
 g.lineWidth=5;g.beginPath();g.moveTo(X(-.010),Y(1.1795));g.quadraticCurveTo(X(0),Y(1.1775),X(.010),Y(1.1795));g.strokeStyle='#8a4a28';g.stroke();
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const face=wajah(),grad=new T.DataTexture(new Uint8Array([120,120,255,255]),4,1,T.RedFormat);grad.minFilter=grad.magFilter=T.NearestFilter;grad.needsUpdate=true;
function mat(col,sh,extra='',attrs=[]){const m=new T.MeshBasicMaterial();m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uF:{value:face},uC:{value:new T.Color(col)},uS:{value:new T.Color(sh)},uL:U.L});
 s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute vec3 rn,r0;varying vec3 vO,vN2,vV;${attrs.map(a=>`attribute float ${a};varying float v_${a};`).join('')}`).replace('#include <begin_vertex>',`#include <begin_vertex>\nvO=r0;vN2=normalize(mat3(modelMatrix)*rn);vV=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;${attrs.map(a=>`v_${a}=${a};`).join('')}`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform sampler2D uF;uniform vec3 uC,uS,uL;varying vec3 vO,vN2,vV;${attrs.map(a=>`varying float v_${a};`).join('')}
 float gm(float d){float w=clamp(fwidth(d),1e-5,.01);return 1.-smoothstep(-w,w,d);}`).replace('#include <opaque_fragment>',`vec3 N=normalize(vN2)*(gl_FrontFacing?1.:-1.),V=normalize(vV);vec3 c=uC,sc=uS;float sh=1.,ri=1.;float dl=dot(N,uL);${extra}
 float w=fwidth(dl)*.8+.012;float k=smoothstep(.16-w,.16+w,dl)*sh;vec3 o=mix(sc,c,k);float r=smoothstep(.62,.66,1.-max(dot(N,V),0.))*smoothstep(.15,.3,dot(N,normalize(vec3(-uL.x*1.2,.35,-.8))));o=mix(o,o*1.15+vec3(.30,.17,.04),r*.7*ri);if(!gl_FrontFacing)o=sc*.55;outgoingLight=o;\n#include <opaque_fragment>`)};m.customProgramCacheKey=()=>extra+attrs;return m}
export const U={L:{value:new T.Vector3(-.62,.58,.56).normalize()}};
const krem='vec3(.86,.72,.48)',kremS='vec3(.55,.36,.22)';
const M={
 badan:mat('#c9793f','#8a4726',`if(abs(vO.x)<.06)sh=step(vO.y,1.135+abs(vO.x)*.35);if(vO.y<.6)sh*=step(vO.y,.437+.01*sin(vO.x*70.));if(vO.y>.8&&abs(vO.x)>.12)sh*=step(vO.y+abs(vO.x)*-.6,.835);`),
 kepala:mat('#c9793f','#8a4726',`if(vO.z>.0&&N.z>-9.){vec2 u=vec2(vO.x/.26+.5,(vO.y-1.27)/.26+.5);vec4 t=texture2D(uF,u);float a=t.a*smoothstep(.02,.05,vO.z);c=mix(c,t.rgb,a);sc=mix(sc,t.rgb*.62,a);}sh=step(vO.y,1.293+.005*sin(vO.x*150.+1.)+.25*max(0.,-vO.z+.05));`),
 kaos:mat('#c93a22','#7f1f16',`float x=abs(vO.x),y=-vO.z,z=vO.y;float nk=length(vec2(vO.x,(y-.012)*1.02))-(.060+.35*max(z-1.10,0.));float vv=max(max((x-(z-1.025)*.62)*.85,y),1.-z);float N0=min(max(nk,1.075-z),vv);
 float st=max(min(min(abs(y-.002),abs(y+.022)),abs(y-.026))-.0048,1.088-(x-.09)*1.35-z);float t=max(gm(abs(N0)-.0135),gm(st));c=mix(c,${krem},t);sc=mix(sc,${kremS},t);float dd=smoothstep(.1,.3,sin(vO.x*53.+3.*sin(vO.y*41.))*sin(vO.y*67.+vO.x*37.+vO.z*30.)-.45-(vO.y-.73)*5.);c=mix(c,vec3(.42,.13,.05),dd*.8);`),
 celana:mat('#23466a','#122538',`float y=-vO.z;float t=gm(min(abs(y-.012),abs(y+.014))-.0062)*step(.09,abs(vO.x));c=mix(c,${krem},t);sc=mix(sc,${kremS},t);sh=step(vO.y,.700+.007*sin(vO.x*50.));float dd=smoothstep(.1,.3,sin(vO.x*61.+3.*sin(vO.y*43.))*sin(vO.y*71.+vO.x*29.)-.55-(vO.y-.47)*4.);c=mix(c,vec3(.30,.17,.08),dd*.8);`),
 rambut:mat('#3a1c14','#1b0c0a',`ri=0.;float g=smoothstep(.80,.82,dl+.03*sin(vO.x*140.+vO.z*90.));c=mix(c,vec3(.082,.030,.017),g);`)};
M.tanganL=M.tanganR=M.badan;
const ink=new T.MeshBasicMaterial({color:'#1a0b08',side:T.BackSide,polygonOffset:true,polygonOffsetFactor:1.5,polygonOffsetUnits:4});ink.onBeforeCompile=s=>{s.uniforms.uW=U.W;s.vertexShader='uniform float uW;attribute vec3 rn;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position+rn*uW;')};U.W={value:.0027};
export const bima=new T.Group();
for(const n in J){const e=J[n],F=k=>new Float32Array(B,e[k][0],e[k][1]),p0=F('p'),p=new Float32Array(p0.length);for(let i=0;i<p.length;i+=3){p[i]=p0[i];p[i+1]=p0[i+2];p[i+2]=-p0[i+1]}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const ix=new Uint32Array(B,e.i[0],e.i[1]).slice();g.setIndex(new T.BufferAttribute(ix,1));const n0=new Int8Array(B,e.n[0],e.n[1]),N=new Float32Array(p.length);for(let i=0;i<p.length;i+=3){N[i]=n0[i]/127;N[i+1]=n0[i+2]/127;N[i+2]=-n0[i+1]/127}g.setAttribute('normal',new T.BufferAttribute(N,3));
 {const a=F('r'),b=new Float32Array(a.length);for(let i=0;i<b.length;i+=3){b[i]=a[i];b[i+1]=a[i+2];b[i+2]=-a[i+1]}g.setAttribute('r0',new T.BufferAttribute(b,3))}
 g.setAttribute('rn',g.attributes.normal);const m=new T.Mesh(g,M[n]),o=new T.Mesh(g,ink);if(n=='kaos'||n=='celana')M[n].side=T.DoubleSide;m.name=n;bima.add(m,o)}
export const scene=new T.Scene();scene.background=new T.Color('#e9dcc0');scene.add(bima);
const bl=new T.Mesh(new T.CircleGeometry(.3,48),new T.MeshBasicMaterial({color:'#b79a6c'}));bl.rotation.x=-Math.PI/2;bl.scale.y=.7;scene.add(bl);
export{T};
