// HDR frame: MSAA scene -> mirror -> light shafts, AO, motion blur -> bloom, exposure, film.
import { THREE, U, LIT, NOISE, pass, blit, rt, renderer, scene, shadowScene, syncTwins, clamp } from './core.js';
import { skyU } from './sky.js';
let W = 1, H = 1, main, ao, vol, comb, blooms = [], lum = [], li = 0, mirrorT, shA;
export const P = { uTx: { value: null }, uDp: { value: null }, uAo: { value: null }, uVol: { value: null }, uBl: { value: null }, uLum: { value: null }, uIP: { value: new THREE.Matrix4() }, uPV: { value: new THREE.Matrix4() }, uPrev: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() }, uMb: { value: .5 }, uShaft: { value: 1 }, uSunP: { value: new THREE.Vector4() }, uExp: { value: 1 }, uFlash: { value: 0 }, uSpeed: { value: 0 }, uDt: { value: .016 }, uFrame: { value: 0 }, uThin: { value: 0 }, uFade: { value: 1 }, uClouds: skyU.uClouds, uWarm: { value: new THREE.Vector3(1, 1, 1) } };
const DEP = `uniform sampler2D uDp;uniform mat4 uIP;vec3 wp(vec2 uv){float z=texture(uDp,uv).r;vec4 p=uIP*vec4(vec3(uv,z)*2.-1.,1.);return p.xyz/p.w;}`;
const A = { ...U, ...P };
const pAo = pass(DEP + `uniform vec3 uCam;uniform vec2 uPx;float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float z=texture(uDp,vUv).r;if(z>=1.){gl_FragColor=vec4(1);return;}vec3 p=wp(vUv);float d=length(p-uCam);if(d>90.){gl_FragColor=vec4(1);return;}vec2 e=uPx*2.;vec3 a=wp(vUv+vec2(e.x,0))-p,a2=p-wp(vUv-vec2(e.x,0)),b=wp(vUv+vec2(0,e.y))-p,b2=p-wp(vUv-vec2(0,e.y));vec3 n=normalize(cross(dot(a,a)<dot(a2,a2)?a:a2,dot(b,b)<dot(b2,b2)?b:b2));
 float s=0.,R=.7;float an=ig(gl_FragCoord.xy)*6.283;float rp=clamp(R/d*.75,.004,.12);for(int i=0;i<10;i++){float r=(float(i)+.6)/10.;float t=float(i)*2.4+an;vec3 q=wp(vUv+vec2(cos(t)*uPx.x/uPx.y,sin(t))*r*rp)-p;float l=length(q);s+=max(dot(n,q/max(l,1e-4))-.12,0.)*(1.-smoothstep(R*.6,R*1.8,l));}
 gl_FragColor=vec4(mix(clamp(1.-s*.19,0.,1.),1.,smoothstep(50.,90.,d)));}`, A);
const pVol = pass(LIT + DEP + `uniform float uShaft;void main(){vec3 p=wp(vUv);vec3 v=p-uCam;float d=length(v);v/=d;d=min(d,190.);float n=12.;float dt=d/n;float t=dt*fract(ign(gl_FragCoord.xy));float s=0.;
 for(int i=0;i<12;i++){vec3 q=uCam+v*t;float a=terrainSh(q)*cloudSh(q.xz);if(a>.0){for(int c=1;c<4;c++){vec3 u=(uShM[c]*vec4(q,1.)).xyz;vec2 e=abs(u.xy);if(max(e.x,e.y)<.97){vec2 b=(u.xy*.5+.5)*.5+vec2(c&1,c>>1)*.5;a*=texture(uShCmp,vec3(b,min(u.z,1.)-.0004));break;}}}s+=a*exp(-max(q.y-uFog.z,0.)/40.);t+=dt;}
 float c=dot(v,uSunDir);float g=.72;float ph=.0796*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)+.02;gl_FragColor=vec4(uSunCol*s*dt*ph*uShaft*uFog.x*9.,1.);}`, A);
const pBlur = pass(`uniform sampler2D uTx;uniform vec2 uPx;uniform float uFrame;void main(){vec4 s=vec4(0);for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++)s+=texture(uTx,vUv+(vec2(x,y)+.5)*uPx);gl_FragColor=s/16.;}`, { uTx: P.uTx, uPx: { value: new THREE.Vector2() } });
const pComb = pass(DEP + `uniform sampler2D uTx,uAo,uVol;uniform mat4 uPrev;uniform vec3 uCam;uniform vec2 uPx;uniform float uMb,uFrame;float ig(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
 vec3 S(vec2 u){vec3 c=min(texture(uTx,u).rgb,vec3(400.));return c;}
 void main(){vec4 c0=texture(uTx,vUv);vec3 c=min(c0.rgb,vec3(900.));float z=texture(uDp,vUv).r;float car=c0.a;vec3 p=wp(vUv);vec4 q=uPrev*vec4(p,1.);vec2 v=(vUv-(q.xy/q.w*.5+.5))*uMb;float l=length(v/uPx);
  if(car>.5&&l>.7){v*=min(1.,54./l);float n=ig(gl_FragCoord.xy)-.5;float w=1.;int N=l<6.?6:12;for(int i=0;i<N;i++){float t=(float(i)+.5+n)/float(N)-.5;vec2 u=vUv+v*t;vec4 s=texture(uTx,u);float k=s.a>.5?1.:0.;c+=min(s.rgb,vec3(400.))*k;w+=k;}c/=w;}
  c*=mix(1.,texture(uAo,vUv).r,.9);c+=texture(uVol,vUv).rgb;gl_FragColor=vec4(c,1.);}`, A);
const pDown = pass(`uniform sampler2D uTx;uniform vec2 uPx;uniform float uThin;vec3 T(float x,float y){vec3 c=texture(uTx,vUv+vec2(x,y)*uPx).rgb;if(uThin>0.)c/=1.+max(c.r,max(c.g,c.b))*uThin;return c;}
 void main(){vec3 c=T(0.,0.)*.125+(T(-2.,-2.)+T(2.,-2.)+T(-2.,2.)+T(2.,2.))*.03125+(T(-2.,0.)+T(2.,0.)+T(0.,2.)+T(0.,-2.))*.0625+(T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))*.125;gl_FragColor=vec4(min(c,vec3(120.)),1.);}`, { uTx: P.uTx, uPx: { value: new THREE.Vector2() }, uThin: P.uThin });
const pUp = pass(`uniform sampler2D uTx;uniform vec2 uPx;uniform float uK;void main(){vec3 c=texture(uTx,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.);c+=texture(uTx,vUv+o*uPx).rgb*1.+texture(uTx,vUv+vec2(o.x,0)*uPx*(i&1)==vec2(9)?vUv:vUv+(i<2?vec2(o.y,0):vec2(0,o.y))*uPx).rgb*2.;}gl_FragColor=vec4(c/16.*uK,1.);}`, { uTx: P.uTx, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
pUp.fragmentShader = `varying vec2 vUv;uniform sampler2D uTx;uniform vec2 uPx;uniform float uK;void main(){vec3 c=texture(uTx,vUv).rgb*4.;c+=(texture(uTx,vUv+vec2(uPx.x,0)).rgb+texture(uTx,vUv-vec2(uPx.x,0)).rgb+texture(uTx,vUv+vec2(0,uPx.y)).rgb+texture(uTx,vUv-vec2(0,uPx.y)).rgb)*2.;c+=texture(uTx,vUv+uPx).rgb+texture(uTx,vUv-uPx).rgb+texture(uTx,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uTx,vUv+vec2(-uPx.x,uPx.y)).rgb;gl_FragColor=vec4(c/16.*uK,1.);}`;
const pLum = pass(`uniform sampler2D uTx,uLum;uniform float uDt;void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<14;x++){vec2 u=(vec2(x,y)+.5)/vec2(14.,8.);float k=.35+exp(-6.*dot((u-vec2(.5,.42))*vec2(1.,1.3),(u-vec2(.5,.42))*vec2(1.,1.3)));vec3 c=min(textureLod(uTx,u,0.).rgb,vec3(14.));s+=log(max(dot(c,vec3(.2126,.7152,.0722)),1e-4))*k;w+=k;}float l=exp(s/w);float p=texture(uLum,vec2(.5)).r;gl_FragColor=vec4(p<=0.||uDt>.5?l:mix(p,l,1.-exp(-uDt*1.1)));}`, { uTx: P.uTx, uLum: P.uLum, uDt: P.uDt });
const pFin = pass(NOISE + `uniform sampler2D uTx,uBl,uLum;uniform vec2 uPx;uniform float uExp,uFlash,uSpeed,uTime,uFade,uFrame;uniform vec4 uSunP;uniform vec3 uSunCol,uWarm;
 vec3 agx(vec3 v){const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=m*max(v,0.);v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.5;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  float l=dot(v,vec3(.2126,.7152,.0722));v=pow(max(v,0.),vec3(1.2))*1.04;l=dot(v,vec3(.2126,.7152,.0722));v=l+1.12*(v-l);
  const mat3 n=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return n*v;}
 void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);vec2 ca=c*r2*(.0016+.004*uSpeed);vec3 k=vec3(texture(uTx,u-ca).r,texture(uTx,u).g,texture(uTx,u+ca).b);
  vec3 b=(texture(uTx,u+vec2(uPx.x,0)).rgb+texture(uTx,u-vec2(uPx.x,0)).rgb+texture(uTx,u+vec2(0,uPx.y)).rgb+texture(uTx,u-vec2(0,uPx.y)).rgb)*.25;vec3 sh=k-b;k+=clamp(sh*.45,-.2*k,.25*k);
  vec3 bl=texture(uBl,u).rgb;k=mix(k,bl,.055)+bl*.012;
  float asp=uPx.y/uPx.x;if(uSunP.z>0.){vec2 s=uSunP.xy;vec2 d=(u-s)*vec2(asp,1.);float vis=uSunP.w;vec3 g=uSunCol*vis;float r=length(d);k+=g*(.034*exp(-r*7.)+.008*exp(-r*2.2));float an=atan(d.y,d.x);float st=pow(abs(sin(an*4.+.4)),90.)+.5*pow(abs(sin(an*4.+.4+.785)),140.);k+=g*st*.016*exp(-r*11.);
   vec2 ax=.5-s;for(int i=0;i<4;i++){float f=i==0?1.45:i==1?1.9:i==2?.62:2.35;float R=i==0?.045:i==1?.10:i==2?.022:.17;vec2 q=(u-s-ax*f)*vec2(asp,1.);float l=length(q);float h=smoothstep(R,R*.88,l)*(.35+.65*l/R);k+=g*h*vec3(i==1?.4:.9,.8,i==0?.5:1.)*.0011*float(i==3?.5:1.);}}
  float L=texture(uLum,vec2(.5)).r;float ev=.17/clamp(L,.006,3.2);ev=pow(ev,.82)*1.22;k*=ev*uExp;k*=1.-.62*smoothstep(.12,.62,r2*1.15);k*=uWarm;
  k=agx(k);k=clamp(k,0.,1.);float gr=(h1(ivec2(gl_FragCoord.xy)+ivec2(int(uFrame)*37,int(uFrame)*91))-.5);k+=gr*.022*(1.-.6*dot(k,vec3(.333)));k=mix(k,vec3(1.,.93,.82),uFlash);gl_FragColor=vec4(k*uFade,1.);}`, { ...A });

// ---------- targets ----------
export let quality = { ms: 4, sh: 4096, vol: true, mirror: .5 };
export function setupPost(w, h, q) {
  quality = q; W = Math.max(64, w | 0); H = Math.max(64, h | 0); for (const t of [main, ao, vol, comb, mirrorT, blooms, lum].flat()) t && t.dispose(); if (main) main.depthTexture.dispose();
  const D = () => { const d = new THREE.DepthTexture(W, H, THREE.FloatType); d.format = THREE.DepthFormat; return d; };
  main = rt(W, H, { depthBuffer: true, samples: q.ms, depthTexture: D() }); ao = [rt(W >> 1, H >> 1), rt(W >> 1, H >> 1)]; vol = [rt(W >> 1, H >> 1), rt(W >> 1, H >> 1)]; comb = rt(W, H);
  blooms = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < 7 && Math.min(a, b) > 3; i++) { blooms.push(rt(a, b)); a >>= 1; b >>= 1; }
  lum = [0, 1].map(() => rt(1, 1, { type: THREE.HalfFloatType })); mirrorT = rt(Math.max(2, W * q.mirror | 0), Math.max(2, H * q.mirror | 0), { depthBuffer: true }); U.uMirror.value = mirrorT.texture;
  if (!shA || shA.width !== q.sh) { shA && shA.dispose(); shA = new THREE.WebGLRenderTarget(q.sh, q.sh, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(q.sh, q.sh, THREE.UnsignedIntType) }); shA.depthTexture.compareFunction = THREE.LessEqualCompare; shA.depthTexture.minFilter = shA.depthTexture.magFilter = THREE.LinearFilter; U.uShCmp.value = shA.depthTexture; U.uShRaw.value = shA.texture; }
  first = true;
}
let first = true, frame = 0;
const shC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1600), q3 = new THREE.Vector3(), q4 = new THREE.Vector3(), bias = new THREE.Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, .5, .5, 0, 0, 0, 1);
// compile everything the new place needs without blocking the frame that is on screen
export async function warm(cam) {
  for (const [S, T, C] of [[scene, main, cam], [shadowScene, shA, shC]]) { const seen = new Set(), L = []; S.traverse(m => { if (m.isMesh && !seen.has(m.material)) { seen.add(m.material); L.push(m); } });
    for (const m of L) { const h = new THREE.Object3D(); h.children = [m]; renderer.setRenderTarget(T); const t = performance.now(); await renderer.compileAsync(h, C, S); if (performance.now() - t > 4) await new Promise(r => { requestAnimationFrame(r); setTimeout(r, 40); }); } }
}
export function shadows(cam, fwd) {
  syncTwins(); renderer.setRenderTarget(shA); renderer.setClearColor(0xffffff, 1);
  shA.scissorTest = true; const s = shA.width / 2, L = U.uSunDir.value;
  for (let c = 0; c < 4; c++) { if (!first && (c === 1 ? frame & 1 : c === 2 ? (frame & 3) !== 1 : c === 3 ? (frame & 3) !== 3 : 0)) continue; // near shadows every frame, far ones in turn
    const R = U.uShR.value.getComponent(c), ct = q3.copy(cam).addScaledVector(fwd, R * .72); ct.y = cam.y - 1; shC.left = shC.bottom = -R; shC.right = shC.top = R; shC.updateProjectionMatrix(); shC.up.set(0, 1, 0);
    shC.position.set(0, 0, 0); shC.lookAt(q4.copy(L).negate()); shC.updateMatrixWorld(); // snap to texels in light space
    const inv = shC.quaternion.clone().invert(); ct.applyQuaternion(inv); const t = 2 * R / s; ct.x = Math.round(ct.x / t) * t; ct.y = Math.round(ct.y / t) * t; ct.applyQuaternion(shC.quaternion); shC.position.copy(ct).addScaledVector(L, 1100); shC.updateMatrixWorld(); shC.matrixWorldInverse.copy(shC.matrixWorld).invert();
    U.uShM.value[c].multiplyMatrices(bias, shC.projectionMatrix).multiply(shC.matrixWorldInverse);
    shA.viewport.set((c & 1) * s, (c >> 1) * s, s, s); shA.scissor.copy(shA.viewport); renderer.setRenderTarget(shA); renderer.clear(); for (const t of shadowScene.children) { const u = t.userData; t.visible = !!u.v && c >= (u.cMin ?? 0) && c <= (u.cMax ?? 3); } if (U.uShOn.value > .5) renderer.render(shadowScene, shC); }
}
const mcam = new THREE.PerspectiveCamera(), rq = new THREE.Vector3();
export function mirror(cam, y, hide) {
  mcam.fov = cam.fov; mcam.aspect = cam.aspect; mcam.near = cam.near; mcam.far = cam.far; mcam.updateProjectionMatrix();
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); mcam.position.copy(cam.position); mcam.position.y = 2 * y - cam.position.y; f.y *= -1; u.y *= -1; mcam.up.copy(u); mcam.lookAt(rq.copy(mcam.position).add(f)); mcam.updateMatrixWorld();
  const on = U.uMirrorOn.value; U.uMirrorOn.value = 0; U.uMirror.value = null; U.uClip.value = y + .04; const vis = hide.map(h => h.visible); hide.forEach(h => h.visible = false);
  const rx = U.uRes.value.clone(); renderer.setRenderTarget(mirrorT); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, mcam); hide.forEach((h, i) => h.visible = vis[i]); U.uClip.value = -1e5; U.uMirrorOn.value = on; U.uMirror.value = mirrorT.texture; U.uRes.value.copy(rx);
}
const sun4 = new THREE.Vector4(), pv = new THREE.Matrix4();
export function frameRender(cam, dt, opt = {}) {
  frame++; U.uRes.value.set(W, H); cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert());
  if (first || opt.cut) P.uPrev.value.copy(pv); P.uIP.value.copy(pv).invert(); P.uPx.value.set(1 / W, 1 / H); P.uDt.value = first || opt.cut ? 9 : dt; P.uFrame.value = frame % 997;
  renderer.setRenderTarget(main); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam);
  P.uDp.value = main.depthTexture; const b2 = (t, k) => { P.uTx.value = t[0].texture; pBlur.uniforms.uPx.value.set(1 / t[0].width, 1 / t[0].height); blit(pBlur, t[1]); };
  blit(pAo, ao[0]); b2(ao); P.uAo.value = ao[1].texture; if (quality.vol) { blit(pVol, vol[0]); b2(vol); } else { renderer.setRenderTarget(vol[1]); renderer.setClearColor(0, 1); renderer.clear(); } P.uVol.value = vol[1].texture;
  P.uTx.value = main.texture; blit(pComb, comb);
  let src = comb; for (let i = 0; i < blooms.length; i++) { P.uTx.value = src.texture; pDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height); P.uThin.value = i ? 0 : .012; blit(pDown, blooms[i]); src = blooms[i]; }
  const li2 = li ^ 1; P.uTx.value = blooms[Math.min(3, blooms.length - 1)].texture; P.uLum.value = lum[li].texture; if (first) { renderer.setRenderTarget(lum[li]); renderer.setClearColor(0, 0); renderer.clear(); } blit(pLum, lum[li2]); li = li2; P.uLum.value = lum[li].texture;
  for (let i = blooms.length - 1; i > 0; i--) { P.uTx.value = blooms[i].texture; pUp.uniforms.uPx.value.set(1 / blooms[i].width, 1 / blooms[i].height); pUp.uniforms.uK.value = .62; blit(pUp, blooms[i - 1]); }
  P.uBl.value = blooms[0].texture; P.uTx.value = comb.texture;
  sun4.set(U.uSunDir.value.x * 5000 + cam.position.x, U.uSunDir.value.y * 5000 + cam.position.y, U.uSunDir.value.z * 5000 + cam.position.z, 1).applyMatrix4(pv); P.uSunP.value.set(sun4.x / sun4.w * .5 + .5, sun4.y / sun4.w * .5 + .5, sun4.w > 0 ? 1 : 0, opt.sunVis ?? 1);
  blit(pFin, null); P.uPrev.value.copy(pv); first = false;
}
export const resetHistory = () => { first = true; };

// ---------- how much sun reaches the car: sampled from the same shadows the player sees ----------
const prT = new THREE.WebGLRenderTarget(4, 1, { type: THREE.UnsignedByteType, depthBuffer: false }), pPr = pass(LIT + `uniform vec3 uSunS;void main(){float i=floor(gl_FragCoord.x);vec2 f=uCarF,r=vec2(f.y,-f.x);vec3 p=uCar.xyz+vec3(0,1.22,0);p.xz+=i<1.?f*1.3:i<2.?-f*1.4:i<3.?r*.6:-r*.6;float s=terrainSh(p)*cloudSh(p.xz)*objSh(p,vec3(0,1,0));vec3 q=uCam+uSunDir*2.;float e=terrainSh(uCam)*objSh(uCam,vec3(0));gl_FragColor=vec4(s,e,0.,1.);}`, { ...U, uSunS: { value: new THREE.Vector3() } });
let pq = []; const pbuf = new Uint8Array(16); export const probe = { sun: 1, eye: 1 };
export function runProbe(sync) {
  const gl = renderer.getContext(); const take = () => { probe.sun = (pbuf[0] + pbuf[4] + pbuf[8] + pbuf[12]) / 1020; probe.eye = pbuf[1] / 255; };
  while (pq.length) { const [b, s] = pq[0]; if (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) break; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pbuf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(b); gl.deleteSync(s); pq.shift(); take(); }
  if (pq.length > 3 && !sync) return; blit(pPr, prT); if (sync) { gl.readPixels(0, 0, 4, 1, gl.RGBA, gl.UNSIGNED_BYTE, pbuf); take(); return; }
  const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, 16, gl.STREAM_READ); gl.readPixels(0, 0, 4, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); pq.push([b, gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)]); gl.flush();
}
