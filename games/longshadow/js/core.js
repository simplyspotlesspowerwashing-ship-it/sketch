// Shared renderer state, uniforms, GLSL library and material factory.
import * as THREE from 'three';
export { THREE };

// ---------- seeded randomness ----------
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

// ---------- uniforms shared by every material (same object references) ----------
const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
export const U = {
  uTime: { value: 0 }, uCam: v3(), uSunDir: v3(0, .3, 1), uSunCol: v3(10, 9, 8), uSeed: { value: 1 },
  uSkyLut: { value: null }, uSkyEnv: { value: null }, uIrr: { value: null },
  uShCmp: { value: null }, uShRaw: { value: null }, uShM: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) },
  uShR: { value: new THREE.Vector4(12, 40, 130, 420) }, uShOn: { value: 1 },
  uFog: { value: new THREE.Vector4(1e-4, 200, 0, 1) }, uFogTint: v3(1, 1, 1),
  uRoad: { value: null }, uHgt: { value: null }, uNrm: { value: null }, uFarN: { value: null }, uFarO: { value: new THREE.Vector4() },
  uTSh: { value: null }, uTShO: { value: new THREE.Vector4() },
  uMatA: { value: null }, uMatB: { value: null }, uNz: { value: null },
  uCar: { value: new THREE.Vector4() }, uCarF: { value: new THREE.Vector2(0, 1) },
  uCloudSh: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: new THREE.Vector3(.7, .3, 1) },
  uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 }, uClip: { value: -1e5 },
  uRes: { value: new THREE.Vector2(1, 1) }, uHead: { value: 0 },
};

// ---------- GLSL ----------
export const NOISE = /* glsl */`
uint uh(ivec2 p){uint x=uint(p.x)*0x9E3779B9u^(uint(p.y)*0x85EBCA6Bu+0x1234567u);x^=x>>15;x*=0x2C1B3C6Du;x^=x>>12;x*=0x297A2D39u;x^=x>>15;return x;}
float h1(ivec2 p){return float(uh(p)>>8)/16777216.;}
vec2 h22(ivec2 p){uint x=uh(p);return vec2(x&0xffffu,x>>16)/65536.;}
float gn(vec2 p){vec2 i=floor(p),f=p-i;ivec2 q=ivec2(i);vec2 u=f*f*f*(f*(f*6.-15.)+10.);
 vec2 a=h22(q)*2.-1.,b=h22(q+ivec2(1,0))*2.-1.,c=h22(q+ivec2(0,1))*2.-1.,d=h22(q+ivec2(1,1))*2.-1.;
 return mix(mix(dot(a,f),dot(b,f-vec2(1,0)),u.x),mix(dot(c,f-vec2(0,1)),dot(d,f-vec2(1,1)),u.x),u.y)*1.1;}
const mat2 R2=mat2(.8,.6,-.6,.8);
float fbm(vec2 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*gn(p);p=R2*p*2.03+17.3;a*=.5;}return s;}
float ridge(vec2 p,int o){float s=0.,a=.5,w=1.;for(int i=0;i<o;i++){float n=1.-abs(gn(p))*1.6;n=max(n,0.);n*=n*w;w=clamp(n*1.6,0.,1.);s+=a*n;p=R2*p*2.07+9.1;a*=.5;}return s;}
vec3 vor(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 g=ivec2(x,y);vec2 r=vec2(g)+h22(i+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;id=h1(i+g+77);}else if(d<b)b=d;}return vec3(sqrt(a),sqrt(b),id);}
`;
export const SKYUV = /* glsl */`
vec2 skyUv(vec3 d){float e=asin(clamp(d.y,-1.,1.))/1.5707963;return vec2(atan(d.x,d.z)/6.2831853+.5,.5+.5*sign(e)*sqrt(abs(e)));}
vec3 skyDir(vec2 uv){float t=uv.y*2.-1.;float e=sign(t)*t*t*1.5707963;float a=(uv.x-.5)*6.2831853;return vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));}
`;
export const ROADFN = /* glsl */`
uniform sampler2D uRoad;
vec4 roadAt(float z){float t=z*.25;float i=floor(t);float f=t-i;int k=int(i);
 vec4 a=texelFetch(uRoad,ivec2((k-1)&8191,0),0),b=texelFetch(uRoad,ivec2(k&8191,0),0),c=texelFetch(uRoad,ivec2((k+1)&8191,0),0),d=texelFetch(uRoad,ivec2((k+2)&8191,0),0);
 return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}
// signed lateral offset (positive = driver's right, i.e. -x), road y, half width, tan heading
vec4 roadInfo(vec2 p){vec4 r=roadAt(p.y);return vec4(-(p.x-r.x)/sqrt(1.+r.z*r.z),r.y,r.w,r.z);}
`;
export const HGTFN = /* glsl */`
uniform sampler2D uHgt;
float hTex(vec2 p){vec2 t=p*.5;vec2 i=floor(t),f=t-i;ivec2 k=ivec2(i);
 #define HT(a,b) texelFetch(uHgt,ivec2(clamp(k.x+a+768,0,1535),(k.y+b)&4095),0).r
 return mix(mix(HT(0,0),HT(1,0),f.x),mix(HT(0,1),HT(1,1),f.x),f.y);}
`;
// Lighting shared by all lit surfaces
export const LIT = /* glsl */`
uniform float uTime,uShOn,uClip,uMirrorOn,uHead;uniform vec3 uCam,uSunDir,uSunCol,uFogTint,uWind;
uniform sampler2D uSkyLut,uSkyEnv,uIrr,uShRaw,uTSh;uniform highp sampler2DShadow uShCmp;
uniform mat4 uShM[4];uniform vec4 uShR,uFog,uTShO,uCloudSh,uCar;uniform vec2 uRes,uCarF;
${SKYUV}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float sq(float x){return x*x;}
float terrainSh(vec3 p){vec2 uv=(p.xz-uTShO.xy)*uTShO.zw;vec2 e=abs(uv-.5);float k=1.-smoothstep(.46,.5,max(e.x,e.y));
 vec2 h=texture(uTSh,uv).rg;float s=smoothstep(h.r-h.g-.15,h.r+h.g+.25,p.y);return mix(1.,s,k);}
float cloudSh(vec2 p){if(uCloudSh.x<=0.)return 1.;vec2 q=p*uCloudSh.w+uCloudSh.yz*uTime;
 float n=sin(q.x+1.7*sin(q.y*.63))*sin(q.y*1.13+1.3*sin(q.x*.47))+.35*sin(q.x*2.3+q.y*1.9);return 1.-uCloudSh.x*smoothstep(.1,.5,n);}
float objSh(vec3 p,vec3 N){
 if(uShOn<.5)return 1.;
 float d=length(p-uCam);
 for(int c=0;c<4;c++){
  float R=uShR[c];
  float nb=.35*R/1024.*2.;
  vec3 q=p+N*nb*(1.+1.5*float(c==0));
  vec3 u=(uShM[c]*vec4(q,1.)).xyz;vec2 e=abs(u.xy);
  if(max(e.x,e.y)<.97&&u.z<1.){
   vec2 o=vec2(c&1,c>>1)*.5;vec2 b=(u.xy*.5+.5)*.5+o;
   float a=ign(gl_FragCoord.xy)*6.2831853;mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
   float texel=1./4096.,bl=0.,bn=0.;float sr=clamp(1.2/R,.001,.03)*.25;
   for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.);float t=float(i)*2.3999632;vec2 k=rot*vec2(cos(t),sin(t))*r*sr;
     float z=texture(uShRaw,b+k).r;if(z<u.z-.0006){bl+=z;bn+=1.;}}
   if(bn<.5)return 1.;
   float dist=(u.z-bl/bn)*1600.; // metres to blocker
   float pen=clamp(dist*.0052/R*.25,texel*.9,.012);
   float s=0.;
   for(int i=0;i<10;i++){float r=sqrt((float(i)+.5)/10.);float t=float(i)*2.3999632;vec2 k=rot*vec2(cos(t),sin(t))*r*pen;s+=texture(uShCmp,vec3(b+k,u.z-.0002));}
   s*=.1;
   if(c==3)s=mix(1.,s,1.-smoothstep(.75,.97,max(e.x,e.y)));
   return s;
  }}
 return 1.;}
vec3 fogCol(vec3 dir){vec3 d=dir;d.y=max(d.y,.0)*.6+.012;d=normalize(d);return textureLod(uSkyLut,skyUv(d),0.).rgb*uFogTint;}
vec3 applyFog(vec3 c,vec3 p){vec3 r=p-uCam;float d=length(r);vec3 dir=r/max(d,.001);
 float a=(p.y-uFog.z)/uFog.y,b=(uCam.y-uFog.z)/uFog.y;float k=abs(a-b)<.001?exp(-b):(exp(-b)-exp(-a))/(a-b);
 float od=uFog.x*d*clamp(k,0.,3.);vec3 T=exp(-od*vec3(.75,.95,1.25));return c*T+fogCol(dir)*(1.-T);}
vec3 envSpec(vec3 R,float rough){float l=rough*(2.-rough)*6.5;return textureLod(uSkyEnv,skyUv(R),l).rgb;}
vec3 irr(vec3 N){return textureLod(uIrr,skyUv(N),0.).rgb;}
vec2 envB(float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04);vec4 q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
float ggx(vec3 N,vec3 V,vec3 L,float r,float nl,float nv){vec3 H=normalize(V+L);float a=max(r*r,.002),a2=a*a;float nh=max(dot(N,H),0.);float D=a2/(3.14159*sq(nh*nh*(a2-1.)+1.));float k=a*.5;return D/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}
// headlights fade in at dusk
vec3 headl(vec3 p,vec3 N,vec3 V,vec3 alb,float rough){if(uHead<.01)return vec3(0);vec3 f=vec3(uCarF.x,-.045,uCarF.y);vec3 o=uCar.xyz+vec3(0,.55,0)+f*1.9;vec3 l=o-p;float d2=dot(l,l);l*=inversesqrt(d2);
 float c=dot(-l,normalize(f));float cone=smoothstep(.86,.985,c)+.35*smoothstep(.6,.95,c);return alb*max(dot(N,l),.12)*cone*uHead*vec3(1.,.93,.82)*7./(8.+d2*.55);}
vec3 lit(vec3 p,vec3 N,vec3 alb,float rough,float metal,float ao,float tr){
 vec3 V=normalize(uCam-p);vec3 L=uSunDir;float nl=dot(N,L),nv=abs(dot(N,V))+1e-3;
 float s=terrainSh(p)*cloudSh(p.xz);if(s>.01&&(nl>-.2||tr>0.))s*=objSh(p,N);
 vec3 E=uSunCol*s;vec3 F0=mix(vec3(.04),alb,metal);
 vec3 dif=alb*(1.-metal)*(E*max(nl,0.)*.3183+irr(N)*ao);
 if(tr>0.){float vl=max(dot(V,-L),0.);dif+=alb*alb*2.2*tr*E*.3183*(max(-nl,0.)*.6+.35+1.3*pow(vl,6.));dif+=alb*tr*irr(-N)*.35*ao;}
 float nlp=max(nl,0.);vec3 H=normalize(V+L);vec3 F=F0+(1.-F0)*pow(1.-max(dot(H,V),0.),5.);
 vec3 spec=min(ggx(N,V,L,rough,nlp,nv)*nlp,40.)*F*E;
 vec3 R=reflect(-V,N);float ho=clamp(1.+1.6*R.y,0.,1.);vec2 eb=envB(rough,nv);
 spec+=envSpec(vec3(R.x,max(R.y,-.2),R.z),rough)*(F0*eb.x+eb.y)*mix(ao,1.,.2)*ho;
 return dif+spec+headl(p,N,V,alb,rough);}
vec3 bump(vec3 N,vec3 T,vec2 n,float k){vec3 B=normalize(cross(N,T));T=cross(B,N);return normalize(N+(T*n.x+B*n.y)*k);}
`;

// ---------- material factory ----------
export const scene = new THREE.Scene(), shadowScene = new THREE.Scene();
scene.matrixWorldAutoUpdate = true;
const VHEAD = `varying vec3 vP,vN;varying vec2 vUv;varying vec4 vC;uniform float uTime;uniform vec3 uCam,uWind,uSunDir;uniform vec4 uCar;\n`;
export function material(o) {
  const vert = (depth) => `${VHEAD}${o.vhead || ''}
  attribute vec4 aC;
  void main(){mat4 M=modelMatrix;
  #ifdef USE_INSTANCING
  M=M*instanceMatrix;
  #endif
  vec3 p=position,n=normal;vUv=uv;vC=aC;${o.vert || ''}
  vec4 w=M*vec4(p,1.);${o.wvert || ''}
  vP=w.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*w;${o.vend || ''}}`;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms || {}) }, defines: o.defines || {}, side: o.side ?? THREE.FrontSide,
    alphaToCoverage: !!o.a2c, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, blending: o.blending ?? THREE.NormalBlending,
    vertexShader: vert(false),
    fragmentShader: `varying vec3 vP,vN;varying vec2 vUv;varying vec4 vC;${LIT}${o.fhead || ''}
    void main(){if(vP.y<uClip)discard;vec3 N=normalize(vN);${o.side === THREE.DoubleSide ? 'if(!gl_FrontFacing)N=-N;' : ''}
    vec3 alb=vec3(.5);float rough=.8,metal=0.,ao=1.,tr=0.,alpha=1.;vec3 emis=vec3(0);
    ${o.frag || ''}
    vec3 c=lit(vP,N,alb,rough,metal,ao,tr)+emis;${o.post || ''}
    c=applyFog(c,vP);gl_FragColor=vec4(c,${o.a2c || o.transparent ? 'alpha' : (o.mask ?? '1.')});}`
  });
  if (o.shadow !== false) {
    m.userData.depth = new THREE.ShaderMaterial({
      uniforms: { ...U, ...(o.uniforms || {}) }, defines: { ...(o.defines || {}), DEPTH: 1 }, side: THREE.DoubleSide,
      vertexShader: vert(true),
      fragmentShader: `varying vec3 vP,vN;varying vec2 vUv;varying vec4 vC;uniform float uTime;${o.dhead || ''}void main(){${o.dfrag || ''}gl_FragColor=vec4(gl_FragCoord.z,0.,0.,1.);}`
    });
  }
  return m;
}
// Adds a mesh to the main scene plus a twin that renders into the shadow maps.
export function addMesh(mesh, parent = scene, shadowGeo) {
  parent.add(mesh); mesh.frustumCulled = false;
  const d = mesh.material.userData.depth;
  if (d) {
    const g = shadowGeo || mesh.geometry;
    const t = mesh.isInstancedMesh ? new THREE.InstancedMesh(g, d, 1) : new THREE.Mesh(g, d);
    if (mesh.isInstancedMesh) t.instanceMatrix = mesh.instanceMatrix;
    t.frustumCulled = false; t.matrixAutoUpdate = t.matrixWorldAutoUpdate = false; t.userData.src = mesh; mesh.userData.twin = t; shadowScene.add(t);
  }
  return mesh;
}
export function syncTwins() {
  scene.updateMatrixWorld();
  for (const t of shadowScene.children) { const s = t.userData.src; if (!s) continue; t.matrixWorld.copy(s.matrixWorld); t.userData.v = t.visible = s.visible && s.castS !== false; if (s.isInstancedMesh) t.count = s.userData.all ?? s.count; }
}
export function dispose(mesh) {
  for (const t of [mesh.userData.twin, mesh.userData.twin2]) if (t) { shadowScene.remove(t); if (t === mesh.userData.twin) t.material.dispose(); }
  mesh.parent && mesh.parent.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose();
}

// ---------- full-screen passes ----------
export let renderer;
export function initRenderer(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
  renderer.info.autoReset = false;
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('This browser cannot render to floating-point textures.');
  renderer.extensions.get('OES_texture_float_linear');
  return renderer;
}
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsMesh = new THREE.Mesh(tri); fsMesh.frustumCulled = false;
export function pass(frag, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, ...extra,
    vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;\n' + frag });
}
export function blit(mat, target, layer = 0) {
  fsMesh.material = mat; renderer.setRenderTarget(target, layer); renderer.render(fsMesh, fsCam);
}
export function rt(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
}
