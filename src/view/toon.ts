import * as THREE from 'three';
/** Cel shading berarah sore: terang dari kiri-depan, rim emas dari matahari kiri-belakang. Warna ditulis langsung dalam sRGB. */
export const toonUniforms = { uKey: { value: new THREE.Vector3(-.42, .52, .78).normalize() }, uSun: { value: new THREE.Vector3(-.62, .5, -.6).normalize() }, uTime: { value: 0 } };
const noise = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function toonMaterial(o: { map?: THREE.Texture; seed?: number; ghost?: string } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...toonUniforms, uMap: { value: o.map ?? null }, uSeed: { value: o.seed ?? 0 }, uGlow: { value: new THREE.Color(0, 0, 0) }, uOff: { value: new THREE.Vector2(0, 0) }, uRep: { value: new THREE.Vector2(1, 1) }, uShade: { value: 0 }, uAlpha: { value: 1 }, uGhost: { value: new THREE.Color(o.ghost ?? '#fff') } },
    defines: { ...(o.map ? { DMAP: 1 } : {}), ...(o.ghost ? { GHOST: 1 } : {}) },
    transparent: !!o.map || !!o.ghost, depthWrite: !o.ghost, blending: o.ghost ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: !!o.map, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 color,color2; attribute float aMat,aEdge; varying float vE; varying vec3 vC2,vC,vN,vB,vV; varying float vM; varying vec2 vU; uniform vec2 uOff,uRep;
      void main(){ vC=color; vC2=color2; vE=aEdge; vM=aMat; vB=position; vU=uv*uRep+uOff;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=modelMatrix*vec4(transformed,1.); vN=normalize(mat3(modelMatrix)*objectNormal); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `
      uniform vec3 uKey,uSun,uGlow,uGhost; uniform float uSeed,uShade,uAlpha; uniform sampler2D uMap; varying vec3 vC,vC2,vN,vB,vV; varying float vM,vE; varying vec2 vU; ${noise}
      void main(){
        vec3 n=normalize(vN), v=normalize(vV); float ew=fwidth(vE)+1e-5; vec3 c=mix(vC2,vC,smoothstep(-ew*.7,ew*.7,vE)); float a=1.;
        #ifdef GHOST
          float g=pow(1.-abs(dot(n,v)),1.4); gl_FragColor=vec4(uGhost*(.25+g),uAlpha); return;
        #endif
        #ifdef DMAP
          vec4 t=texture2D(uMap,vU); if(t.a<.04) discard; c=t.rgb; a=t.a;
        #endif
        float cloth=step(.5,vM)*step(vM,1.5), hair=step(1.5,vM)*step(vM,2.5), skin=step(vM,.5);
        float p=n3(vB*vec3(26.,18.,26.)+uSeed)*.6+n3(vB*70.+uSeed)*.4;
        // lipatan kain + noda tanah
        if(cloth>.5){ float fold=n3(vec3(vB.x*16.,vB.y*7.+vB.x*9.,vB.z*16.)+uSeed*3.); n=normalize(n+(fold-.5)*vec3(.55,.35,.3)); 
          float d=smoothstep(.60,.72,n3(vB*vec3(11.,9.,11.)+uSeed*7.)*.75+p*.25); c=mix(c,c*vec3(.72,.55,.42)+vec3(.05,.03,.01),d*.30); }
        if(skin>.5&&vB.y<.62){ float d=smoothstep(.52,.75,n3(vB*vec3(30.,14.,30.)+uSeed*5.)); c=mix(c,vec3(.56,.38,.25),d*.38*smoothstep(.62,.2,vB.y)); }
        c*=.95+.1*p;
        float l=dot(n,uKey)+(p-.5)*.10; float lit=smoothstep(-.02,.10,l), mid=smoothstep(.42,.62,l);
        vec3 sh=mix(vec3(.64,.56,.70),vec3(.80,.60,.55),skin); if(hair>.5) sh=vec3(.62,.55,.72);
        vec3 o=c*mix(sh,vec3(1.),lit); o=mix(o,o*vec3(1.10,1.055,.96)+vec3(.02,.012,0.),mid);
        // pantulan tanah hangat dari bawah
        o+=c*vec3(.20,.11,.05)*max(0.,-n.y)*.8;
        if(hair>.5){ float b=dot(n,normalize(v+vec3(-.25,.75,.1))); float s=smoothstep(.80,.86,b+(n3(vec3(vB.x*90.,vB.y*6.,vB.z*90.))-.5)*.16)*(1.-smoothstep(.93,.97,b)); o+=vec3(.15,.12,.12)*s; }
        float rim=pow(1.-max(dot(n,v),0.),2.2)*smoothstep(-.05,.5,dot(n,uSun)); o+=vec3(1.,.74,.40)*smoothstep(.22,.42,rim)*.62;
        o=mix(o,o*vec3(.60,.62,.78),uShade); o+=uGlow*(.25+pow(1.-max(dot(n,v),0.),1.5)*1.2);
        gl_FragColor=vec4(o,a*uAlpha); }`,
  });
}
export function outlineMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: { uW: { value: 1 } },
    vertexShader: `
      #include <common>
      #include <skinning_pars_vertex>
      attribute vec3 color; varying vec3 vC; uniform float uW;
      void main(){ vC=color;
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w=modelMatrix*vec4(transformed,1.); vec3 n=normalize(mat3(modelMatrix)*objectNormal); float d=distance(cameraPosition,w.xyz); w.xyz+=n*clamp(d*.00062*projectionMatrix[1][1]*.36,.0016,.0095)*uW; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vC; void main(){ gl_FragColor=vec4(vC*vec3(.26,.17,.17)+vec3(.05,.025,.03),1.); }`,
  });
}
