// Road generation, terrain height synthesis, clipmap terrain, road surface, water.
import { addMesh, dispose, THREE, U, NOISE, ROADFN, HGTFN, pass, blit, rt, material, scene, renderer, rng, clamp, lerp, smooth } from './core.js';
import { MATFN, LAYERS } from './textures.js';

const M = 8191, DZ = 4;
export const road = { x: new Float32Array(8192), y: new Float32Array(8192), t: new Float32Array(8192), w: new Float32Array(8192), s: new Float64Array(8192), c: new Float32Array(8192), k1: 0 };
const roadTexData = new Float32Array(8192 * 4);
const roadTex = new THREE.DataTexture(roadTexData, 8192, 1, THREE.RGBAFormat, THREE.FloatType); U.uRoad.value = roadTex;
let G, B;   // generator state, biome
function roadStep() {
  const k = G.k++, i = k & M, r = G.r;
  if (k >= G.next) { const L = 14 + r() * 46 * G.stretch; G.next = k + L;
    let t = (r() * 2 - 1) * G.curv; if (Math.abs(t - G.target) < .25) t = -t; G.target = clamp(t - G.x / 620, -.95, .95); if (r() < .16) G.target = -G.x / 900; }
  if (k < 45) G.target = 0;
  const want = clamp((G.target - G.th) * .055, -G.kmax, G.kmax); G.dth += (want - G.dth) * .22; G.th += G.dth;
  const tn = Math.tan(G.th), ds = DZ * Math.sqrt(1 + tn * tn);
  const z = k * DZ, h = B.road.hill ?? 1; let y = 0; for (const q of G.oct) y += q[0] * h * Math.sin(z * q[1] + q[2]);
  if (B.road.flat) y = 0;
  road.x[i] = G.x; road.y[i] = y + (B.road.lift ?? 0); road.t[i] = tn; road.w[i] = B.road.w * (1 + .0 * h); road.s[i] = G.s; road.c[i] = G.dth / ds;
  G.x += tn * DZ; G.s += ds;
  roadTexData.set([road.x[i], road.y[i], tn, road.w[i]], i * 4);
}
export function roadExtend(k) { if (G.k < k) { while (G.k < k) roadStep(); road.k1 = G.k; roadTex.needsUpdate = true; } }
const cr = (a, i, f) => { const p = a[(i - 1) & M], q = a[i & M], r = a[(i + 1) & M], s = a[(i + 2) & M]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); };
export function roadAt(z, o = {}) { const t = z / DZ, i = Math.floor(t), f = t - i; o.x = cr(road.x, i, f); o.y = cr(road.y, i, f); o.t = cr(road.t, i, f); o.w = road.w[i & M]; o.c = lerp(road.c[i & M], road.c[(i + 1) & M], f); o.s = lerp(road.s[i & M], road.s[(i + 1) & M], f); return o; }
export function zAtS(s) { let a = 0, b = G.k - 2; while (b - a > 1) { const m = (a + b) >> 1; road.s[m & M] < s ? a = m : b = m; } return (a + (s - road.s[a & M]) / (road.s[b & M] - road.s[a & M])) * DZ; }

// ---------- height field ----------
export const HU = { uTy: { value: 0 }, uHill: { value: new THREE.Vector4() }, uMtn: { value: new THREE.Vector4() }, uSea: { value: new THREE.Vector4(-1e4, 0, 0, 0) }, uRoad: U.uRoad, uSd2: { value: new THREE.Vector2() } };
export const TERR = `uniform int uTy;uniform vec4 uHill,uMtn,uSea;uniform vec2 uSd2;
// uHill: amp, freq, rough, blend width; uMtn: amp, start, freq, ruggedness; uSea: level, side, shore distance, depth
float terr(vec2 p){vec4 ri=roadInfo(p);float d=max(abs(ri.x)-ri.z,0.);vec2 q=p+uSd2;float g=smoothstep(2.5,uHill.w,d);
 float h=0.;float base=fbm(q*uHill.y,4);h+=base*uHill.x*g;float rough=fbm(q*.045,4)*uHill.z;h+=rough*smoothstep(2.,14.,d);
 float mt=smoothstep(uMtn.y,uMtn.y+1900.,d+fbm(q*.0016,3)*700.);if(uMtn.x>0.&&mt>0.){float r=ridge(q*uMtn.z,6);h+=mt*uMtn.x*(.25+.95*r+.5*fbm(q*uMtn.z*.35,2));}
 if(uTy==1){vec2 w=q+vec2(fbm(q*.006,3),fbm(q*.006+7.,3))*46.;float fl=ridge(q*.021,3)*11.;float n=fbm(w*.00125,3)+.03;float e=(n-.115)*820.+fl;e=min(e,(d-70.)*1.0+fl);float H=46.+90.*h1(ivec2(floor(q*.0006)))+40.*max(n-.2,0.)*3.;
   float tal=smoothstep(-95.,2.,e);h+=tal*tal*H*.36*g;h+=smoothstep(0.,7.,e)*H*.34*g+smoothstep(9.,17.,e+fbm(q*.03,3)*6.)*H*.26*g;h+=smoothstep(26.,31.,e+fbm(q*.02+3.,3)*14.)*H*.14*g;}
 else if(uTy==2){vec2 w=q+vec2(fbm(q*.0022,3),fbm(q*.0022+5.,3))*210.;float s=0.;for(int i=0;i<2;i++){float f=i==0?.0052:.017;float ph=(w.x*.42+w.y*.9)*f+float(i)*2.3;float r=fract(ph);r=r<.72?smoothstep(0.,1.,r/.72)*.55+.45*(r/.72):pow((1.-r)/.28,1.15);float m=.45+.8*smoothstep(-.35,.4,fbm(w*.0017+float(i)*4.,2));s+=r*m*(i==0?1.:.2);}h+=s*34.*smoothstep(3.,95.,d);h+=mt*0.;}
 else if(uTy==3){float s=.0062;vec2 c=(q+vec2(fbm(q*.008,3),fbm(q*.008+3.,3))*42.)*s;ivec2 i=ivec2(floor(c));float t=0.;float bt=.34*fbm(q*.026,4)+.16*(ridge(q*.055,3)-.4);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=i+ivec2(x,y);vec2 o=h22(k)*.8+.1;float e=h1(k+99);if(e<.52)continue;vec2 r=(c-vec2(k)-o)/s;float R=38.+46.*fract(e*17.);float H=(70.+150.*fract(e*31.));float u=length(r)/R*(1.+bt);t=max(t,H*pow(max(1.-pow(u,3.2),0.),.62));}
   h+=t*smoothstep(26.,60.,d)*(1.+.12*ridge(q*.03,3));}
 else if(uTy==4){float sd=ri.x*uSea.y;float k=smoothstep(8.,uSea.z,sd-ri.z+fbm(q*.01,3)*16.);h=mix(h,uSea.x-ri.y-uSea.w*smoothstep(uSea.z*.7,uSea.z*2.6,sd),k);float cl=smoothstep(46.,56.,-sd+fbm(q*.012,4)*40.);h+=cl*(64.+44.*fbm(q*.004,3)+12.*ridge(q*.02,3));}
 else if(uTy==5){vec2 w=q+vec2(fbm(q*.03,3),fbm(q*.03+5.,3))*9.;vec3 v=vor(w*.036),v2=vor(w*.11+3.);float n=fbm(q*.012,4)*18.;float e=d-uHill.w*.8+n+(v.z-.5)*15.+(v2.z-.5)*4.-2.;float H=(30.+26.*fbm(q*.003,2))*(.72+.5*fract(v.z*7.));float ck=smoothstep(.0,.1,v.y-v.x);h+=H*(smoothstep(0.,11.,e)*.62+smoothstep(12.,21.,e+n*.4)*.38)*mix(.78,1.,ck)+(v2.z-.5)*5.*smoothstep(2.,10.,e)+ridge(q*.022,3)*6.*smoothstep(5.,18.,e);h+=2.6*max(fbm(q*.11,3)+.1,0.)*smoothstep(-13.,-1.,e)*smoothstep(4.,-1.,e);}
 else if(uTy==6){float r=ridge(q*.05,5);h+=(r-.35)*4.6*smoothstep(2.,12.,d);vec3 v=vor(q*.0011);float c=max(1.-v.x/.42,0.);h+=step(.4,v.z)*(c*c*230.-smoothstep(.86,1.,c)*50.)*g;}
 if(uTy==7){float sd=ri.x*uSea.y;h=mix(h,uSea.x-ri.y-uSea.w,smoothstep(uSea.z,uSea.z+2.5,sd));}
 return h+ri.y-.32*(1.-smoothstep(-.25,.25,abs(ri.x)-ri.z))-.1;}
`;
const hgtRT = new THREE.WebGLRenderTarget(1536, 4096, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
const nrmRT = new THREE.WebGLRenderTarget(1536, 4096, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapT: THREE.RepeatWrapping, depthBuffer: false });
const farRT = rt(1024, 1024), tshRT = rt(768, 768, { format: THREE.RGFormat });
U.uHgt.value = hgtRT.texture; U.uNrm.value = nrmRT.texture; U.uFarN.value = farRT.texture; U.uTSh.value = tshRT.texture;
const zu = { uZ0: { value: 0 }, uR0: { value: 0 } };
const H0 = NOISE + ROADFN + TERR;
const pH = pass(H0 + `uniform float uZ0,uR0;void main(){vec2 p=vec2(floor(gl_FragCoord.x)-768.,floor(gl_FragCoord.y)-uR0)*2.;p.y+=uZ0;gl_FragColor=vec4(terr(p),0.,0.,1.);}`, { ...HU, ...zu });
const pN = pass(H0 + `uniform float uZ0,uR0;void main(){vec2 p=vec2(gl_FragCoord.x-768.5,gl_FragCoord.y-.5-uR0)*2.;p.y+=uZ0;float e=1.4;float a=terr(p-vec2(e,0)),b=terr(p+vec2(e,0)),c=terr(p-vec2(0,e)),d=terr(p+vec2(0,e)),h=terr(p);
 float k=terr(p+vec2(9,4))+terr(p-vec2(9,4))+terr(p+vec2(-4,9))+terr(p+vec2(4,-9));vec3 n=normalize(vec3(a-b,2.*e,c-d));gl_FragColor=vec4(n.xz*.5+.5,clamp(.5+(h-k*.25)*.12,0.,1.),1.);}`, { ...HU, ...zu });
const pF = pass(H0 + `uniform vec4 uFarO;void main(){vec2 p=(vUv-.5)/uFarO.z+uFarO.xy;float e=9.;float h=terr(p);vec3 n=normalize(vec3(terr(p-vec2(e,0))-terr(p+vec2(e,0)),2.*e,terr(p-vec2(0,e))-terr(p+vec2(0,e))));gl_FragColor=vec4(n.xz,h,1.);}`, { ...HU, uFarO: U.uFarO });
const pS = pass(HGTFN + `uniform sampler2D uFarN;uniform vec4 uFarO,uTShO;uniform vec3 uSunDir;void main(){vec2 p=uTShO.xy+vUv/uTShO.zw;float el=max(uSunDir.y,.004)/length(uSunDir.xz);vec2 l=normalize(uSunDir.xz);float H=-1e4,s=0.;float t=5.;
 for(int i=0;i<44;i++){vec2 q=p+l*t;float h;if(t<620.&&abs(q.x)<1500.)h=texelFetch(uHgt,ivec2(clamp(int(floor(q.x*.5+.5))+768,0,1535),int(floor(q.y*.5+.5))&4095),0).r;else h=texture(uFarN,(q-uFarO.xy)*uFarO.z+.5).b;
  float v=h-t*el;if(v>H){H=v;s=t*.006+.1;}t*=1.17;t+=1.;}gl_FragColor=vec4(H,s,0.,1.);}`, { uHgt: U.uHgt, uFarN: U.uFarN, uFarO: U.uFarO, uTShO: U.uTShO, uSunDir: U.uSunDir });

const heights = new Map();     // band -> Float32Array(512*64), x in [-512,512)
let bandLo, bandHi, pending = [];
const BW = 512;
function drawBand(b) {
  const r0 = ((b * 64) % 4096 + 4096) % 4096; zu.uZ0.value = b * 128; zu.uR0.value = r0;
  for (const [t, m] of [[hgtRT, pH], [nrmRT, pN]]) { t.scissorTest = true; t.scissor.set(0, r0, 1536, 64); blit(m, t); }
  return r0;
}
function takeBand(b, sync) {
  const r0 = drawBand(b), gl = renderer.getContext(); renderer.setRenderTarget(hgtRT);
  const done = raw => { const h = new Float32Array(BW * 64); for (let i = 0; i < h.length; i++) h[i] = raw[i * 4]; heights.set(b, h); };
  if (sync) { const raw = new Float32Array(BW * 64 * 4); gl.readPixels(768 - BW / 2, r0, BW, 64, gl.RGBA, gl.FLOAT, raw); done(raw); }
  else { const buf = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.bufferData(gl.PIXEL_PACK_BUFFER, BW * 64 * 16, gl.STREAM_READ); gl.readPixels(768 - BW / 2, r0, BW, 64, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sy = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); pending.push(() => { const st = gl.clientWaitSync(sy, 0, 0); if (st === gl.TIMEOUT_EXPIRED) return false; const raw = new Float32Array(BW * 64 * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, raw); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(buf); gl.deleteSync(sy); done(raw); return true; }); }
}
export const hasBand = b => heights.has(b);
export function groundY(x, z) {
  const u = x / 2, v = z / 2, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const at = (a, c) => { const h = heights.get(c >> 6); return h ? h[clamp(a + BW / 2, 0, BW - 1) + (c & 63) * BW] : 0; };
  return lerp(lerp(at(i, j), at(i + 1, j), f), lerp(at(i, j + 1), at(i + 1, j + 1), f), g);
}
function farMap(z) { U.uFarO.value.set(0, z, 1 / 26000, 0); blit(pF, farRT); }

export async function buildWorld(b, seed, tick) {
  B = b; const r = rng(seed); G = { r, k: -2000, x: 0, th: 0, dth: 0, target: 0, next: 45, s: -2000 * DZ, curv: b.road.curv ?? .7, stretch: b.road.stretch ?? 1, kmax: b.road.kmax ?? .027, oct: [[7, .0023, r() * 9], [3.2, .0061, r() * 9], [1.1, .0137, r() * 9]] };
  while (G.k < 0) { G.x = 0; G.th = G.dth = 0; roadStep(); } G.x = 0; G.s = 0; roadExtend(5200);
  U.uSeed.value = seed % 1000; HU.uSd2.value.set((seed % 4099) * 7.3, (seed % 3571) * 5.1);
  const t = b.terr; HU.uTy.value = t.type; HU.uHill.value.fromArray(t.hill); HU.uMtn.value.fromArray(t.mtn); HU.uSea.value.fromArray(t.sea ?? [-1e4, 0, 1, 0]);
  heights.clear(); pending = []; bandLo = -8; bandHi = bandLo;
  farMap(3000);
  for (let i = -8; i < 48; i++) { takeBand(i, true); bandHi = i + 1; if (i % 4 === 0) await tick((i + 8) / 56); }
}
let lastFar = 3000;
export function resetFar() { lastFar = 3000; }
// Keeps the ring buffers ahead of the car (endless mode never stops generating)
export function streamWorld(z) {
  pending = pending.filter(f => !f());
  const b = Math.floor(z / 128); roadExtend(Math.floor(z / DZ) + 4200);
  if (bandHi < b + 52) { takeBand(bandHi++, false); for (const k of heights.keys()) if (k < b - 9) heights.delete(k); }
  if (z + 3000 > lastFar + 4000) { lastFar = z + 5000; farMap(lastFar); }
}
export function terrainShadow() {
  U.uTShO.value.set(Math.round(U.uCam.value.x / 4) * 4 - 1536, Math.round((U.uCam.value.z + 700) / 4) * 4 - 1536, 1 / 3072, 1 / 3072); blit(pS, tshRT);
}

// ---------- meshes ----------
let group;
let NG = 128; export const detail = n => { NG = n; };
function ringGeo(hole) {
  const h = NG / 2, idx = [], pos = []; for (let j = 0; j <= NG; j++) for (let i = 0; i <= NG; i++) pos.push(i - h, 0, j - h);
  const q = h / 2 - 1; for (let j = 0; j < NG; j++) for (let i = 0; i < NG; i++) { const x = i - h, z = j - h; if (hole && x >= -q && x < q && z >= -q && z < q) continue; const a = j * (NG + 1) + i; idx.push(a, a + NG + 1, a + 1, a + 1, a + NG + 1, a + NG + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const col = a => new THREE.Vector3(...a.map(c => Math.pow(c, 2.2)));   // authored in sRGB
const L = n => LAYERS.indexOf(n) + '.';
const GROUND = `${NOISE}${ROADFN}${MATFN}uniform sampler2D uNrm,uFarN;uniform vec4 uFarO;
uniform vec3 cA0,cA1,cB0,cB1,cR0,cR1,cC0,cC1;uniform vec4 uGa,uGb;uniform float uWet;
// uGa: scaleA, scaleB, scaleRock, patch freq; uGb: rock slope, cover amount, bump, stripes
float gH;
#if defined(COLS)||defined(CVEG)
vec4 colm(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float a=9.,b=9.;vec2 r0=vec2(0);float id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 g=ivec2(x,y);vec2 r=vec2(g)+h22(i+g)*.6+.2-f;float d=dot(r,r);if(d<a){b=a;a=d;r0=r;id=h1(i+g+9);}else if(d<b)b=d;}return vec4(-r0,sqrt(b)-sqrt(a),id);}
#endif
#ifdef LEAF
// single fallen leaves: three layers of rotated, curled, five-pointed shapes
void leaves(vec2 p,float cov,float dist,inout vec3 alb,inout vec3 N,inout float rough){for(int k=0;k<3;k++){float s=k==0?.21:k==1?.15:.12;vec2 q=p/s+float(k)*17.3;ivec2 i=ivec2(floor(q));vec2 h=h22(i+k*31);float id=h1(i+k*57);if(id>cov)continue;vec2 f=fract(q)-.5-(h-.5)*.35;float a=h.x*6.28;f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;float t=atan(f.y,f.x),r=length(f);float R=.2+.17*pow(abs(cos(t*2.5)),.8)+.05*cos(t*12.);float w=max(fwidth(q.x)+fwidth(q.y),.02);float m=smoothstep(R+w*.5,R-w*.5,r)*(1.-smoothstep(.5,1.4,w));if(m<.01)continue;float g=h1(i+k*91);vec3 c=g<.3?vec3(.5,.09,.015):g<.55?vec3(.62,.24,.03):g<.75?vec3(.68,.42,.06):g<.9?vec3(.24,.1,.035):vec3(.13,.07,.035);c*=.65+.5*h.y;c*=1.-.35*smoothstep(.03,.0,abs(f.y));alb=mix(alb,c,m);N=normalize(mix(N,normalize(vec3(0,1,0)+vec3((h.x-.5)*.9+f.x*1.2,0.,(h.y-.5)*.9+f.y*1.2)),m*.85));rough=mix(rough,.45+.3*g,m);}}
#endif
void ground(vec3 P,vec3 Ng,float dist,vec4 ri,out vec3 alb,out vec3 N,out float rough,out float ao,out float wet){
 float d=abs(ri.x)-ri.z;vec2 p=P.xz;float n1=fbq(p*.02,3)*.5+.5,n2=fbq(p*.13+3.,3)*.5+.5;float mac=fbq(p*.0045,4);
 float far=smoothstep(35.,240.,dist);float gul=1.;{float mh=smoothstep(14.,70.,P.y-ri.y)*smoothstep(150.,600.,dist);if(mh>.01){vec2 q=p*.017;float e=.09;float h0=rdq(q)+.5*rdq(q*2.9+3.),hx=rdq(q+vec2(e,0))+.5*rdq(q*2.9+3.+vec2(e*2.9,0)),hz=rdq(q+vec2(0,e))+.5*rdq(q*2.9+3.+vec2(0,e*2.9));Ng=normalize(Ng+vec3(h0-hx,0,h0-hz)*2.6*mh);gul=mix(1.,.62+.62*h0,mh);}}float up=Ng.y;
 Mt a=mt2(LA,p/uGa.x,n2);Mt a2=mt(LA,p/(uGa.x*7.3)+.3);a=mmix(a,a2,far*.7);vec3 ca=mix(cA0,cA1,clamp(a.t.r+mac*.5+(n1-.5)*.4,0.,1.));
 float kb=smoothstep(.42,.66,fbq(p*uGa.w,4)*.75+.5+mac*.5);
#ifdef SHB
 kb=max(kb,1.-smoothstep(1.,7.+6.*n1,d));
#endif
 Mt b=mt2(LB,p/uGa.y,n1);vec3 cb=mix(cB0,cB1,clamp(b.t.r+mac*.5,0.,1.));kb=hb(a.h,b.h,kb);
 Mt m=mmix(a,b,kb);vec3 c=mix(ca,cb,kb);vec3 T=vec3(1,0,0);
 float sl=1.-up;float kr=smoothstep(uGb.x,uGb.x+.16,sl+(n2-.5)*.12);
#ifdef HIGH
 kr=max(kr,smoothstep(HIGH,HIGH*3.,P.y+n1*4.));
#endif

 if(kr>.001){vec2 uv=abs(Ng.x)>abs(Ng.z)?P.zy:P.xy;Mt r=mt2(LR,uv/uGa.z,n2);Mt r2=mt(LR,uv/(uGa.z*5.7)+.2);r=mmix(r,r2,.3+far*.45);Mt rt_=mt2(LR,p/uGa.z,n1);r=mmix(r,rt_,smoothstep(.55,.85,up));
  float st=0.;vec3 cr=mix(cR0,cR1,clamp(r.t.r*.8+.1+mac*.5,0.,1.));
  if(uGb.w>0.){float y=P.y+fbq(p*.014,3)*7.;float s=gq(vec2(y*.17,1.))+.7*gq(vec2(y*.52,5.))+.5*gq(vec2(y*1.6,9.));cr*=1.+uGb.w*.75*s;cr=mix(cr,cr*vec3(1.25,1.12,1.),smoothstep(.35,.9,s)*uGb.w);r.h+=s*.3;float vs=fbq(vec2((abs(Ng.x)>abs(Ng.z)?P.z:P.x)*.33,P.y*.03),4);cr*=1.-.42*uGb.w*smoothstep(.05,.45,vs);}
  kr=hb(m.h,r.h,kr);m=mmix(m,r,kr);c=mix(c,cr,kr);
#ifdef COLS
  {float al=smoothstep(.3,.75,abs(Ng.x)/(length(Ng.xz)+1e-3));float tier=floor((P.y+4.*gq(vec2(P.z*.012,3.)))/17.);float t0=P.z*.5+tier*3.37+2.6*gq(vec2(P.z*.045,tier*1.7))+.5*gq(vec2(P.z*.19,tier+4.));float fw=fwidth(P.z*.62);float cf=kr*al*(1.-smoothstep(.2,.7,fw))*(.35+.65*smoothstep(-.25,.35,gq(P.zy*vec2(.021,.034)+7.)))*smoothstep(.8,.5,up);
   float ci=floor(t0),cu=fract(t0);float cw=.18*(h1(ivec2(int(ci),int(tier)))-.5);cu=clamp((cu-.5)*(1.+cw)+.5,0.,1.);float ch=h1(ivec2(int(ci)+77,int(tier)+5));float e=min(cu,1.-cu);float gr=smoothstep(0.,.13+fw,e);float fac=cu<.33?-.75:cu>.67?.75:0.;vec3 kn=normalize(vec3(sign(Ng.x)*1.,.02,fac+(ch-.5)*.35));
   float jy=P.y*.42+ch*9.;float jn=(1.-smoothstep(.0,.05+fwidth(jy),abs(fract(jy)-.5)))*step(.55,h1(ivec2(int(floor(jy)),int(ci))));float tb=fract((P.y+4.*gq(vec2(P.z*.012,3.)))/17.);float ledge=smoothstep(.0,.05,tb)*smoothstep(1.,.93,tb);
   c*=mix(1.,mix(.28,1.,gr)*(.7+.6*ch)*(1.-.4*jn)*mix(.5,1.,ledge),cf);Ng=normalize(mix(Ng,kn,cf*.8));m.n*=1.-.5*cf;}
#endif
 }
#ifdef LC
 {float kc=smoothstep(1.-uGb.y,1.-uGb.y*.5,up*(.8+.35*n1)+mac*.18);
#ifdef CVEG
 {float q=abs(Ng.x)>abs(Ng.z)?P.z:P.x;float v=fbq(vec2(q*.055,P.y*.04)+9.,5)+.3*(up-.35);float vb=v+.22*fbq(vec2(q*.5,P.y*.4),4);kc=max(kc,smoothstep(-.15,.03,vb)*.94);}
#endif
 Mt s=mt2(LC,p/3.1,n2);kc=hb(m.h,s.h+.2,kc);m=mmix(m,s,kc);vec3 cc=mix(cC0,cC1,s.t.r);
#ifdef CVEG
 {float wl=smoothstep(.8,.5,up);bool sx=abs(Ng.x)>abs(Ng.z);vec2 q=vec2(sx?P.z:P.x,P.y);vec2 qw=q+vec2(fbq(q*.5,3),fbq(q*.5+4.,3))*1.8;vec4 k1=colm(qw*.34),k2=colm(qw*1.1+3.);k1.z=mix(k1.z,.3,.5);vec2 kk=(k1.xy*.7+k2.xy*.4)*wl*kc;Ng=normalize(Ng*.8+(sx?vec3(0,kk.y,kk.x):vec3(kk.x,kk.y,0))*1.5+vec3(0,.25*wl*kc,0));float cn=fbq(qw*.9,4)+.6*fbq(qw*3.1,3);cc*=mix(1.,(.75+.35*k1.w)*(.65+.55*smoothstep(0.,.5,k1.z))*(.85+.25*k2.w)*(1.+1.1*cn),wl);m.n*=1.-.6*wl*kc;}
#endif
 c=mix(c,cc,kc);}
#endif
 float sh=(1.-smoothstep(.1,2.4+n2*1.6,d));
#ifndef NOSH
 if(sh>0.){Mt g=mt(${L('gravel')},p/1.7);float k=hb(m.h,g.h,sh*.75);m=mmix(m,g,k);c=mix(c,mix(cR0,cR1,.42)*mix(.6,1.25,g.t.r),k);}
#endif
 gH=m.h;wet=0.;
#ifdef WET
 {float w=fbq(p*.021+40.,4)*.8+.5+mac*.35;float lv=smoothstep(.24+uWet*.5,.12+uWet*.5,w*.6+m.h*.55)*smoothstep(.93,.985,up);wet=lv;}
#endif
 alb=c*mix(1.,.55,wet*.8);float bk=.5*uGb.z*(1.-.65*far);N=bump(Ng,T,m.n,bk);rough=mix(m.r,.035,wet);N=normalize(mix(N,Ng,wet*.985));ao=mix(m.ao,1.,far*.5);ao=mix(ao,1.,wet);alb*=mix(1.,ao,.5)*gul;
#ifdef LEAF
 if(dist<130.&&up>.7)leaves(p,.55+.4*n1,dist,alb,N,rough);
#endif
}
`;
export function buildMeshes(b) {
  if (group) { group.traverse(o => { o.geometry && o.geometry.dispose(); o.material && o.material.dispose(); }); scene.remove(group); }
  group = new THREE.Group(); scene.add(group);
  const g = b.ground, gu = { cA0: { value: col(g.A[1]) }, cA1: { value: col(g.A[2]) }, cB0: { value: col(g.B[1]) }, cB1: { value: col(g.B[2]) }, cR0: { value: col(g.R[1]) }, cR1: { value: col(g.R[2]) }, cC0: { value: col(g.C ? g.C[1] : [1, 1, 1]) }, cC1: { value: col(g.C ? g.C[2] : [1, 1, 1]) },
    uGa: { value: new THREE.Vector4(g.A[3] ?? 2.4, g.B[3] ?? 2.6, g.R[3] ?? 7, g.patch ?? .03) }, uGb: { value: new THREE.Vector4(g.rock ?? .16, g.cover ?? 0, g.bump ?? 1, g.stripe ?? 0) }, uWet: { value: g.wet ?? 0 } };
  const defs = { LA: L(g.A[0]), LB: L(g.B[0]), LR: L(g.R[0]) }; if (g.C) defs.LC = L(g.C[0]); if (g.wet) defs.WET = 1; if (g.shoulder) defs.SHB = 1; if (['salt', 'snow', 'ice'].includes(b.road.surf) || b.id === 'dunes' || b.city) defs.NOSH = 1; if (g.high) defs.HIGH = g.high.toFixed(1); if (g.cliffVeg) defs.CVEG = 1; if (g.A[0] === 'litter' && b.id === 'maple') defs.LEAF = 1; if (g.cols) defs.COLS = 1;
  const nearUv = `texture(uNrm,vec2((P.x+1537.)/3072.,(P.z+1.)/8192.))`;
  const NRM = `vec3 geoN(vec3 P,float dist){vec4 a=${nearUv};vec2 f=texture(uFarN,(P.xz-uFarO.xy)*uFarO.z+.5).rg;vec2 n=a.rg*2.-1.;n*=step(.004,abs(n));gCav=a.b;float k=smoothstep(700.,1100.,dist)+step(1500.,abs(P.x));n=mix(n,f,clamp(k,0.,1.));gCav=mix(gCav,.5,clamp(k,0.,1.));return normalize(vec3(n.x,sqrt(max(1.-dot(n,n),.02)),n.y));}`;
  const terrMat = material({ shadow: false, defines: defs, uniforms: { ...HU, ...gu }, vhead: NOISE + ROADFN + HGTFN + TERR + 'uniform sampler2D uFarN;uniform vec4 uFarO;',
    wvert: `float cell=modelMatrix[0][0];vec2 dl=abs(w.xz-uCam.xz)/(cell*${NG / 2}.);float mf=clamp((max(dl.x,dl.y)-.72)/.2,0.,1.);vec2 gp=position.xz;w.xz-=mod(gp,2.)*cell*mf;w.y=(cell<17.&&abs(w.x)<1500.)?hTex(w.xz):cell<17.?terr(w.xz):texture(uFarN,(w.xz-uFarO.xy)*uFarO.z+.5).b;`,
    fhead: (g.wet ? MIRR : "") + GROUND + `float gCav;` + NRM,
    frag: `float dist=length(vP-uCam);vec4 ri=roadInfo(vP.xz);vec3 Ng=geoN(vP,dist);float wet;ground(vP,Ng,dist,ri,alb,N,rough,ao,wet);ao*=mix(.45,1.15,smoothstep(.2,.62,gCav));alb*=mix(.8,1.1,smoothstep(.25,.75,gCav));ao=min(ao,1.);
      ${g.glow ? `{float w=fbm(vP.xz*.013+3.,3);float gk=smoothstep(.03,.004,abs(fbm(vP.xz*.16+.35*vec2(gH),5)))*smoothstep(.06,.24,w)*smoothstep(3.,9.,abs(ri.x)-ri.z)*(1.-smoothstep(160.,420.,dist));emis=vec3(6.,.95,.08)*gk*(.75+.25*sin(uTime*.7+vP.x*.2));}` : ''}${g.trans ? `tr=${g.trans}*(1.-wet);` : ''}`,
    post: `${g.wet ? `if(wet>.01){float fr=.03+.97*pow(1.-max(dot(normalize(uCam-vP),vec3(0,1,0)),0.),5.);c=mix(c,mix(c*.8,mirr(N,.02),clamp(fr*1.3,0.,1.)),wet*uMirrorOn);}` : ''}${g.sparkle ? `{vec2 q=vP.xz*160.;float s=step(.992,h1(ivec2(floor(q))+ivec2(floor(normalize(uCam-vP).xy*70.))));c+=uSunCol*s*.4*smoothstep(.5,.8,dot(c,vec3(.333))/max(uSunCol.g*.3183*max(dot(N,uSunDir),.04),.001))*terrainSh(vP)*(1.-smoothstep(4.,16.,dist))*max(dot(N,uSunDir),0.);}` : ''}` });
  terrMat.uniforms.uMirror = U.uMirror;
  const G0 = ringGeo(false), G1 = ringGeo(true); group.userData.rings = [];
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(i ? G1 : G0, terrMat); m.userData.cell = 2 << i; m.frustumCulled = false; m.renderOrder = 3 + i * .1; group.add(m); group.userData.rings.push(m); }

  // road ribbon
  const rows = [], idx = [], ac = 14; let z = -60; const zs = []; while (z < 2600) { zs.push(z); z += z < 140 ? 1.5 : z < 500 ? 3 : 8; }
  zs.forEach((z, j) => { for (let i = 0; i <= ac; i++) rows.push(i / ac * 2 - 1, 0, z); if (j) for (let i = 0; i < ac; i++) { const a = (j - 1) * (ac + 1) + i, c = a + ac + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } });
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rows, 3)); rg.setIndex(idx);
  const R = b.road, surf = { asphalt: 0, dirt: 1, snow: 2, salt: 3, ice: 4, cobble: 5 }[R.surf], CT = { metro: 1, old: 2, port: 3 }[b.city] ?? 0;
  const rmat = material({ shadow: false, defines: { ...defs, SURF: surf, NOSH: 1, CT }, uniforms: { ...gu, uRc0: { value: col(R.c0 ?? [.2, .2, .2]) }, uRc1: { value: col(R.c1 ?? [.36, .35, .34]) }, uLine: { value: new THREE.Vector4(...(R.line ?? [.9, .88, .82]).map(c => Math.pow(c, 2.2)), R.lines ?? 1) }, uDrift: { value: R.drift ?? .4 }, uRwet: { value: R.wet ?? 0 }, uStart: { value: new THREE.Vector2(30, -1e6) } },
    vhead: ROADFN + `varying vec3 vR;`,
    wvert: `float z=floor(uCam.z/6.)*6.+position.z;vec4 r=roadAt(z);float lat=position.x*(r.w+.45);vec2 rt=vec2(-1.,r.z)/sqrt(1.+r.z*r.z);w=vec4(r.x,r.y,z,1.);w.xz+=rt*lat;vec4 r2=roadAt(w.z);w.y=r2.y+.05*(1.-sq(lat/r.w))-.16*smoothstep(r.w-.05,r.w+.45,abs(lat));vR=vec3(lat,r.w,z);`.replace('sq(lat/r.w)', '(lat/r.w)*(lat/r.w)'),
    fhead: GROUND + `float cs_=1.;varying vec3 vR;uniform vec3 uRc0,uRc1;uniform vec4 uLine;uniform float uDrift,uRwet;uniform vec2 uStart;` + (R.wet ? MIRR : ''),
    frag: `float dist=length(vP-uCam);vec4 ri=roadInfo(vP.xz);float lat=ri.x,W=ri.z;float e=2.;vec3 Ng=normalize(vec3(0.,1.,0.)+vec3(0,0,-(roadAt(vP.z+e).y-roadAt(vP.z-e).y)/(2.*e))+vec3(-1.,0,ri.w)*lat*.0028);
      vec2 p=vP.xz;float al=vP.z*sqrt(1.+ri.w*ri.w);float n1=fbq(p*.05,4),n2=fbq(p*.37+5.,4),n3=fbq(vec2(lat*1.6,al*.02),4);float far=smoothstep(30.,160.,dist);
      vec3 ga,gN;float gr,go,gw;ground(vP,Ng,dist,vec4(W+4.,ri.yzw),ga,gN,gr,go,gw);float gh0=gH;float wt=abs(abs(lat)-W*.5);float tk=exp(-sq((wt-.95)/.42));
      float wet=0.;
     #if SURF==0
      Mt m=mt(0.,p/1.15);Mt m2=mt(0.,p/11.+.4);m.t=mix(m.t,m2.t,.3+.5*far);alb=mix(uRc0,uRc1,clamp(m.t.r*.75+.15+n1*.5+n3*.3,0.,1.));
      alb*=1.-.2*tk*(.6+n3);
      vec3 v=vor(vec2(lat*.33,al*.12)+.25*vec2(fbq(p*.5,3),fbq(p*.5+8.,3)));float crk=smoothstep(.016,.0,abs(v.y-v.x))*smoothstep(.12,.4,n1)*smoothstep(-.1,.2,n2)*(1.-far);
      float cx=abs(fract(al/13.7+.04*n2)-.5)*13.7;crk=max(crk,smoothstep(.05,.0,cx-.012+.02*n2)*step(.25,h1(ivec2(floor(al/13.7+.5),3)))*(1.-far));alb*=1.-.5*crk;m.h-=crk*.4;
      vec2 pc=vec2(floor((lat+W)/(W*.98)),floor(al/9.));float ph=h1(ivec2(pc)+5);vec2 pf=vec2(fract((lat+W)/(W*.98)),fract(al/9.));if(ph>.86){float in_=step(.06,pf.x)*step(pf.x,.9)*step(.1,pf.y)*step(pf.y,.5+.45*fract(ph*37.));alb=mix(alb,uRc0*.72*(.8+.5*m.t.r),in_*.85);}
      rough=m.r+.06-.07*tk;N=bump(Ng,vec3(1,0,0),m.n,.2*(1.-far));ao=m.ao;
      float ln=0.,we=.075;float aw=fwidth(lat);
      ln=smoothstep(we+aw,we-aw*.2,abs(abs(lat)-W+.38));if(uLine.w>1.5){float dash=smoothstep(.0,.02,.36-abs(fract(al/12.)-.5));ln=max(ln,smoothstep(we+aw,we-aw*.2,abs(lat))*dash);}else if(uLine.w>.5)ln=max(ln,smoothstep(we+aw,we-aw*.2,abs(abs(lat)-.17))*.95);else ln=0.;
     #if CT==1
      {float a=abs(lat);float dash=smoothstep(0.,.02,.3-abs(fract(al/9.)-.5));ln=smoothstep(we+aw,we-aw*.2,abs(a-.17));ln=max(ln,smoothstep(we+aw,we-aw*.2,abs(a-3.2))*dash);ln=max(ln,smoothstep(we+aw,we-aw*.2,abs(a-W+2.3))*.9);
       float zc=abs(mod(vP.z+64.,128.)-64.);float zb=smoothstep(.03,.0,abs(zc-11.)-1.5)*smoothstep(.04,.0,abs(fract(lat/1.1)-.5)-.24);float sl=smoothstep(.03,0.,abs(zc-13.8)-.2)*step((vP.z>0.?1.:1.)*(mod(vP.z+64.,128.)-64.)*lat,0.);ln*=step(13.9,zc);ln=max(ln,max(zb,sl));}
     #endif
      ln*=.88*smoothstep(-.48,.05,n2+m.t.r*.5-.1);alb=mix(alb,uLine.rgb*(.8+.3*m.t.r),ln);rough=mix(rough,.6,ln);
     #elif SURF==1
      Mt m=mt2(${L('dirt')},p/2.3,n2+.5);Mt g=mt(${L('gravel')},p/1.5);float k=hb(m.h,g.h,.12+.45*smoothstep(.3,.9,wt/W*2.)-.3*tk+n1*.5);m=mmix(m,g,k);alb=mix(uRc0,uRc1,clamp(m.t.r+n1*.5,0.,1.));float wash=sin(al*7.)*.5+.5;alb*=1.-.16*tk;N=bump(Ng,vec3(1,0,0),m.n+vec2(0.,cos(al*7.)*.05*tk),.45*(1.-far*.6));rough=.95-.1*tk;ao=m.ao;
     #elif SURF==2
      Mt m=mt2(${L('snow')},p/2.6,n2+.5);Mt a=mt(0.,p/2.);float bare=smoothstep(.3,.75,tk*.9+n1*.8+n3*.5-.05);alb=mix(mix(uRc0,uRc1,m.t.r*.7+.3+n1*.4),vec3(.035,.038,.042)*(.6+a.t.r),bare);float ice=smoothstep(.1,.5,n3+n1)*(1.-bare);alb*=mix(vec3(1),vec3(.62,.72,.8),ice*.7);rough=mix(mix(m.r,.75,bare),.18,ice*.8);N=bump(Ng,vec3(1,0,0),mix(m.n+vec2(sin(lat*9.+n2*3.)*.08,0.),a.n*.5,bare),.7*(1.-far*.6)*(1.-ice*.7));ao=m.ao;
     #elif SURF==3
      Mt m=mt2(${L('dirt')},p/2.8,n2+.5);float eg=smoothstep(W+.2,W-1.1-.8*n2,abs(lat));vec3 pk=mix(uRc0,uRc1,clamp(m.t.r*.7+.15+n1*.5,0.,1.));float cr=smoothstep(.1,.5,n3+n2*.5+.1);pk=mix(pk,ga,cr*.35*(1.-tk));pk*=1.-.3*tk;alb=mix(ga,pk,eg*.94);N=normalize(mix(gN,bump(Ng,vec3(1,0,0),m.n,.5*(1.-far*.6)),eg));rough=mix(gr,.8-.2*tk,eg);ao=mix(go,m.ao,eg);wet=gw*(1.-eg)+eg*.92*smoothstep(.18,.42,n1*.9+n3*.5-.05+.12*tk);alb*=mix(1.,.6,wet*eg);rough=mix(rough,.04,wet);N=normalize(mix(N,Ng,wet*.98));
     #elif SURF==5
      vec2 q=vec2(lat/.13,al/.19);q.x+=.8*sin(al*.09)+.35*n2;q.y+=.5*mod(floor(q.x),2.)+.7*abs(fract(lat/1.9)-.5);vec2 qi=floor(q),qf=fract(q)-.5;float hs=h1(ivec2(qi));float fw=max(fwidth(q.x),fwidth(q.y));float cf=1.-smoothstep(.25,.8,fw);float ed=max(abs(qf.x),abs(qf.y));float jt=smoothstep(.5,.36,ed);Mt m=mt(0.,p/.9);
      alb=mix(uRc0,uRc1,clamp(hs*.8+n1*.6+m.t.r*.3-.05,0.,1.));alb*=mix(1.,.35+.65*jt,cf)*(1.-.16*tk);if(cf<1.)alb*=mix(.82,1.,cf);N=normalize(Ng+vec3(-qf.x,0.,qf.y)*1.5*cf*smoothstep(.2,.5,ed)+vec3(hs-.5,0,fract(hs*7.)-.5)*.1*cf);rough=mix(.62,.4+.2*hs,cf)-.1*tk;ao=mix(1.,.45+.55*jt,cf);
     #else
      Mt m=mt2(${L('ice')},p/5.,n2+.5);Mt s=mt(${L('snow')},p/2.4);float k=smoothstep(.0,.5,n1*1.1+n3*.6+.12-tk*.35);alb=mix(mix(uRc0,uRc1,m.t.r),vec3(.78,.83,.88),k);rough=mix(.1+.2*m.t.g,.7,k);N=bump(Ng,vec3(1,0,0),mix(m.n*.5,s.n,k),.8*(1.-far*.7));ao=1.;
     #endif
     float dr=0.;
     #if SURF!=3&&CT==0
      dr=smoothstep(1.-uDrift*1.25,1.12-uDrift*.6,abs(lat)/W+n1*.75+n2*.28+(gh0-.5)*.25);alb=mix(alb,ga,dr);N=normalize(mix(N,mix(gN,Ng,.45),dr));rough=mix(rough,gr,dr);
     #endif
     #ifdef LEAF
      if(dist<130.){float cv=.05+.75*smoothstep(.35,1.05,abs(lat)/W+n1*.5+n2*.2)*(1.-.7*tk)+.25*smoothstep(.25,.5,n2);leaves(p,cv,dist,alb,N,rough);}
     #endif
      ${R.wet ? `float pd_=n1*.9+n2*.35+uRwet-.42-abs(lat)/W*.1+.2*tk;float pud=smoothstep(.12,.2,pd_)*(1.-dr);float damp_=smoothstep(-.12,.14,pd_)*(1.-dr);alb*=1.-.42*damp_;rough*=1.-.3*damp_;wet=max(wet,pud);alb*=mix(1.,.45,clamp(uRwet+pud,0.,1.)*.8);rough=mix(rough*mix(1.,.5,uRwet),.05,pud);N=normalize(mix(N,Ng,pud*.96));` : ''}
      float chk=0.;for(int i=0;i<2;i++){float q=(al-(i==0?uStart.x:uStart.y));if(abs(q)<.9){ivec2 c=ivec2(floor(vec2(lat/.45,q/.45)));chk=1.;alb=mix(alb,((c.x+c.y)&1)==0?vec3(.72):vec3(.03),.85*smoothstep(-.6,.1,n2+.3));}}
      {vec2 r=vP.xz-uCar.xz;vec2 fw=uCarF;vec2 q=abs(vec2(dot(r,vec2(fw.y,-fw.x)),dot(r,fw)))-vec2(.78,2.12);float s=length(max(q,0.))+min(max(q.x,q.y),0.);float k=cs_=1.-.9*(1.-smoothstep(-.55,.38,s))*step(.5,uCar.w);ao*=k;alb*=mix(1.,k,.55);}
      alb*=mix(1.,ao,.4);`,
    post: `c*=mix(1.,cs_,.8);${R.wet || g.wet ? `{float fr=.02+.98*pow(1.-max(dot(normalize(uCam-vP),N),0.),5.);${R.wet ? '' : ''}if(wet>.01&&uMirrorOn>.5){c=mix(c,mirr(N,.03),wet*clamp(fr*1.15,0.,1.));}}` : ''}` });
  if (g.wet && !R.wet) rmat.fragmentShader = rmat.fragmentShader.replace('float cs_=1.;', MIRR + 'float cs_=1.;');
  const rm = new THREE.Mesh(rg, rmat); rm.frustumCulled = false; rm.renderOrder = 1; group.add(rm); group.userData.road = rm;

  if (b.edge) edgeMesh(b, gu);
  if (b.water) {
    const w = b.water, wg = new THREE.PlaneGeometry(1, 1, 180, 180); wg.rotateX(-Math.PI / 2); const pa = wg.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) * 2, z = pa.getZ(i) * 2; pa.setXYZ(i, Math.sign(x) * Math.pow(Math.abs(x), 3) * 14000, 0, Math.sign(z) * Math.pow(Math.abs(z), 3) * 14000); }
    const wm = material({ shadow: false, uniforms: { cW0: { value: col(w.deep) }, cW1: { value: col(w.shallow) }, uWv: { value: new THREE.Vector4(w.y, w.wave ?? .3, w.foam ?? 1, w.chop ?? 1) } },
      vhead: `uniform vec4 uWv;`, wvert: `w=vec4(position.x+floor(uCam.x),uWv.x,position.z+floor(uCam.z),1.);`,
      fhead: NOISE + HGTFN + MIRR + `uniform vec3 cW0,cW1;uniform vec4 uWv;uniform sampler2D uFarN;uniform vec4 uFarO;
       vec2 wv(vec2 p,float dist){vec2 g=vec2(0);float a=1.,t=uTime;float q=1.;for(int i=0;i<6;i++){float an=float(i)*1.9+.4;vec2 d=vec2(cos(an),sin(an));float lod=1.-smoothstep(90.,700.,dist*q*.35);if(lod<=0.)break;vec2 k=p*.11*q+d*t*(.16+.05*float(i))*sqrt(q);float e=.06;float n=gn(k);g+=a*lod*vec2(gn(k+vec2(e,0))-n,gn(k+vec2(0,e))-n)/e;q*=1.93;a*=.74;p=R2*p;}return g;}`,
      frag: `float dist=length(vP-uCam);float bed=(abs(vP.x)<1500.&&dist<2500.)?hTex(vP.xz):texture(uFarN,(vP.xz-uFarO.xy)*uFarO.z+.5).b;float dep=max(uWv.x-bed,0.);vec2 g=wv(vP.xz,dist)*uWv.y;N=normalize(vec3(-g.x,1.,-g.y));
       alb=vec3(0);rough=.04+.16*smoothstep(60.,1200.,dist)*uWv.w;metal=0.;ao=0.;`,
      post: `vec3 V=normalize(uCam-vP);float nv=max(dot(N,V),0.02);float fr=.02+.98*pow(1.-nv,5.);fr=mix(fr,fr*.72,uWv.w*smoothstep(100.,900.,dist));vec3 body=mix(cW1,cW0,1.-exp(-dep*.45));float s=terrainSh(vP+vec3(0,.5,0));vec3 E=irr(vec3(0,1,0))+uSunCol*s*max(uSunDir.y,0.)*.3;float sss=pow(max(dot(-V,uSunDir),0.),3.)*max(g.x*.5+.5,0.)*.25;vec3 rf;
       if(uMirrorOn>.5)rf=mirr(N,.05);else{vec3 R=reflect(-V,N);R.y=abs(R.y);rf=envSpec(R,rough*.6);}
       c=c*fr*6.+body*(E+uSunCol*s*sss)*(1.-fr)+rf*fr;
       float sw=sin(dep*2.4-uTime*.8+gn(vP.xz*.07)*5.)*.5+.5;float fm=smoothstep(1.6,.0,dep)*smoothstep(.35,.95,sw+gn(vP.xz*.6+uTime*.2)*.7)+smoothstep(.45,.0,dep);float br=smoothstep(.2,.55,fbm(vP.xz*.9+uTime*.12,4)+.3*fm+.15);
       fm=clamp(fm*br,0.,1.)*uWv.z;fm=max(fm,uWv.z*uWv.w*.5*smoothstep(.62,.78,fbm(vP.xz*vec2(.05,.09)+uTime*.05,4)+.35+.1*length(g))*(1.-smoothstep(80.,900.,dist)));c=mix(c,vec3(.8)*(irr(vec3(0,1,0))+uSunCol*s*max(dot(N,uSunDir),.05)*.3183),clamp(fm,0.,.92));
       if(dep<=.0)c=mix(c,c,1.);` });
    const m = new THREE.Mesh(wg, wm); m.frustumCulled = false; m.renderOrder = 4.5; group.add(m); group.userData.water = m;
  }
}
// kerbs, pavements and ploughed or graded banks: a ribbon on each side of the road
function edgeMesh(b, gu) {
  const e = b.edge, curb = e.k === 'curb', n = 12, rows = [], idx = [], zs = []; let z = -60; while (z < 1500) { zs.push(z); z += z < 140 ? 1.5 : z < 500 ? 3 : 8; }
  for (const s of [-1, 1]) { const o0 = rows.length / 3; zs.forEach((z, j) => { for (let i = 0; i <= n; i++) rows.push(s, curb ? [0, .004, .03, .045, .1, .3, .5, .7, .9, .97, .985, .99, 1][i] : i / n, z); if (j) for (let i = 0; i < n; i++) { const a = o0 + (j - 1) * (n + 1) + i, c = a + n + 1; s > 0 ? idx.push(a, a + 1, c, a + 1, c + 1, c) : idx.push(a, c, a + 1, a + 1, c, c + 1); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rows, 3)); g.setIndex(idx);
  const HB = `uniform vec4 uEd;float eh(float u,float z){\n#if CURB==1\n float k=smoothstep(-.02,.02,u)*(1.-smoothstep(.985,1.,u)*2.);\n#if CT==1\n k*=smoothstep(8.,9.,abs(mod(z+64.,128.)-64.));\n#endif\n return uEd.x*k;\n#else\n float q=clamp(u+.16*gn(vec2(z*.37,2.))*(1.-u),0.,1.);float b=.62+.62*gn(vec2(z*.055,1.))+.42*gn(vec2(z*.23,u*2.+3.))+.4*gn(vec2(z*.8,u*4.))+.22*gn(vec2(z*2.3,u*8.));return uEd.x*pow(sin(3.14159*pow(q,.66)),1.35)*max(b,.1)-.07*smoothstep(.93,1.,u);\n#endif\n}`;
  const m = material({ shadow: false, defines: { CURB: curb ? 1 : 0, CT: { metro: 1, old: 2, port: 3 }[b.city] ?? 0 }, uniforms: { uEd: { value: new THREE.Vector4(e.h, e.w, 0, 0) }, cE0: { value: col(e.c0) }, cE1: { value: col(e.c1) } }, vhead: NOISE + ROADFN + HB + 'varying vec3 vE;',
    wvert: `float z=floor(uCam.z/6.)*6.+position.z;vec4 r=roadAt(z);float lat=position.x*(r.w+.05+position.y*uEd.y);w=vec4(r.x,r.y,z,1.);w.xz+=vec2(-1.,r.z)/sqrt(1.+r.z*r.z)*lat;vec4 r2=roadAt(w.z);w.y=r2.y+eh(position.y,w.z)-.02*(1.-float(CURB));vE=vec3(position.x,position.y,w.z);`,
    fhead: NOISE + ROADFN + MATFN + HB + 'uniform vec3 cE0,cE1;varying vec3 vE;',
    frag: `float dist=length(vP-uCam);vec4 ri=roadInfo(vP.xz);float u=(abs(ri.x)-ri.z-.05)/uEd.y,z=vP.z,al=z*sqrt(1.+ri.w*ri.w);vec2 rt=vec2(-1.,ri.w)/sqrt(1.+ri.w*ri.w)*vE.x;float far=smoothstep(30.,160.,dist);
     #if CURB==1
      float m_=u*uEd.y;bool face=m_<.09&&dist<120.;N=vec3(0,1,0);Mt t=mt(0.,vP.xz/1.3);float mac=fbq(vP.xz*.09,4);if(m_<.3){alb=mix(cE1*1.05,cE1*1.25,t.t.r)*(.85+mac*.3);float j=smoothstep(.0,.012,abs(fract(al/1.2)-.5)*1.2-.006);alb*=mix(.6,1.,max(j,far));if(m_<.05){N=normalize(vec3(-rt.x,.35,-rt.y));alb*=.8;}
       #if CT==3
        alb=mix(alb,step(.5,fract(al/2.4))>.5?vec3(.62,.42,.03):vec3(.03),.8*smoothstep(-.4,.1,mac+t.t.r*.4-.1));
       #endif
      }else{vec2 q=vec2(m_-.3,al)/vec2(CT==2?.42:.9,CT==2?.6:.9);if(CT==2)q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5);float fw=max(fwidth(q.x),fwidth(q.y));float jt=smoothstep(.5,.485-fw,max(f.x,f.y));float h=h1(ivec2(floor(q)));alb=mix(cE0,cE1,clamp(.35+.5*h+mac*.5+.3*(t.t.r-.5),0.,1.))*mix(mix(.55,1.,jt),.96,smoothstep(.2,.6,fw));float st=smoothstep(.2,.4,fbq(vP.xz*.7+9.,4));alb*=1.-.3*st;N=normalize(vec3(t.n.x,9.,t.n.y));}
      rough=.8;ao=t.ao*mix(.7,1.,smoothstep(.0,.25,1.-u+.1));
     #else
      Mt t=mt2(${L(e.tex)},vP.xz/${(e.s ?? 2.2).toFixed(2)},.5+.5*gn(vP.xz*.3));float e_=.05;float hx=(eh(u+e_,z)-eh(u-e_,z))/(2.*e_*uEd.y),hz=(eh(u,z+.12)-eh(u,z-.12))/.24;N=normalize(vec3(-hx*rt.x,1.,-hx*rt.y-hz));N=bump(N,vec3(1,0,0),t.n,.75*(1.-far*.7));alb=mix(cE0,cE1,clamp(t.t.r+.4*gn(vP.xz*.5),0.,1.));alb*=.72+.28*smoothstep(0.,.3,eh(u,z)/uEd.x);rough=t.r;ao=t.ao*(.7+.3*smoothstep(0.,.5,eh(u,z)/uEd.x));tr=${(e.tr ?? 0).toFixed(2)};alb*=1.-.35*smoothstep(.16,.0,u);
     #endif` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 1.5; group.add(me);
}
const MIRR = `uniform sampler2D uMirror;vec3 mirr(vec3 N,float k){vec2 uv=gl_FragCoord.xy/uRes;uv.x=1.-uv.x;uv+=vec2(-N.x,N.z*.6)*k*4.;return textureLod(uMirror,clamp(uv,.002,.998),0.).rgb;}`;
export function updateMeshes(cam) {
  for (const m of group.userData.rings) { const c = m.userData.cell, s = c * 2; m.scale.set(c, 1, c); m.position.set(Math.round(cam.x / s) * s, 0, Math.round(cam.z / s) * s); m.updateMatrixWorld(); }
}
export const worldParts = () => group.userData;
// start and finish gantries: a thin line of light over the road
let gates = [];
function gate(w) {
  const p = [], n = [], u = [], c = [], ix = []; const box = (x, y, z, a, b, d, e) => { for (const [N, U_, V_] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) { const k = p.length / 3, s = [a, b, d]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...[x, y, z].map((q, h) => q + s[h] * (N[h] + U_[h] * i + V_[h] * j))); n.push(...N); u.push(i, j); c.push(0, 1, .5, e); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
  const W = w + 1.9, H = 5.6; for (const s of [-1, 1]) { for (const z of [-.28, .28]) box(s * W, H / 2 - .5, z, .055, H / 2 + .5, .055, 0); for (let y = .4; y < H; y += .62) box(s * W, y, 0, .03, .03, .28, 0); box(s * W, .06, 0, .42, .09, .6, 0); }
  for (const z of [-.28, .28]) for (const y of [H, H + .5]) box(0, y, z, W + .06, .05, .05, 0); for (let x = -W; x <= W; x += .7) { box(x, H + .25, -.28, .022, .25, .022, 0); box(x, H + .25, .28, .022, .25, .022, 0); box(x, H + .5, 0, .022, .022, .28, 0); }
  box(0, H + .25, -.36, W * .82, .19, .025, 0); box(0, H + .25, -.39, W * .8, .035, .012, 1); box(0, H + .25, .36, W * .8, .035, .012, 1);
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['uv', u, 2], ['aC', c, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g;
}
const gateMat = () => material({ frag: `alb=vec3(.05);metal=.6;rough=.45;if(vC.w>.5){alb=vec3(.02);emis=vec3(1.,.5,.16)*9.;}` });
export function setFinish(s) { group.userData.road.material.uniforms.uStart.value.set(30, s); gates.forEach(dispose); gates = []; for (const q of [30, s]) if (q > 0) { const z = zAtS(q), r = roadAt(z), m = addMesh(new THREE.Mesh(gate(r.w), gateMat())); m.position.set(r.x, r.y, z); m.rotation.y = Math.atan(r.t); gates.push(m); } }
