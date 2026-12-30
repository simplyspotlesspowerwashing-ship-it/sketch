// Infinity's link between places: a road tunnel. The next world is built while you drive through it.
import { THREE, U, NOISE, material, addMesh, dispose, scene, clamp, lerp } from './core.js';
import { roadAt, zAtS } from './world.js';
import { frameRender, P } from './post.js';
const SEC = W => [[-W, 0], [W, 0], [W, 3.5], [W - 1.3, 5.2], [-W + 1.3, 5.2], [-W, 3.5]];
// sweep a cross-section along the road (or a straight line when map is null)
function sweep(sec, z0, z1, st, map, out) {
  const p = [], n = [], l = [], t = [], ix = []; const N = Math.round((z1 - z0) / st), o = {};
  for (let e = 0; e < sec.length; e++) { const a = sec[e], b = sec[(e + 1) % sec.length]; if (out && e === 0) continue; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = (out ? 1 : -1) * dy / L, ny = (out ? -1 : 1) * dx / L;
    for (let i = 0; i <= N; i++) { const z = z0 + i * st; let x = 0, y = 0, tn = 0; if (map) { roadAt(z, o); x = o.x; y = o.y + .06; tn = o.t; } const c = Math.sqrt(1 + tn * tn); for (const q of [a, b]) { p.push(x - q[0] / c, y + q[1] - (out && !q[1] ? 2 : 0), z + q[0] * tn / c); n.push(-nx / c, ny, nx * tn / c); l.push(q[0], q[1], z - z0); t.push(nx, ny, tn); }
      if (i) { const k = p.length / 3; out ? ix.push(k - 4, k - 3, k - 2, k - 3, k - 1, k - 2) : ix.push(k - 4, k - 2, k - 3, k - 3, k - 2, k - 1); } } }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', p, 3], ['normal', n, 3], ['aL', l, 3], ['aN', t, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); return g;
}
const inner = () => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, uOff: { value: 0 }, uDay: { value: 0 }, uTw: { value: 7 } },
  vertexShader: 'attribute vec3 aL,aN;varying vec3 vP,vL,vN2;void main(){vL=aL;vN2=aN;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `varying vec3 vP,vL,vN2;uniform vec3 uCam,uSunCol;uniform vec4 uCar;uniform vec2 uCarF;uniform float uOff,uDay,uTw;${NOISE}
  void main(){vec3 l=vL;l.z+=uOff;vec3 n=normalize(vec3(vN2.xy,0.));float tn=vN2.z,c=sqrt(1.+tn*tn);vec3 V=normalize(uCam-vP);vec3 v=vec3((-V.x+V.z*tn)/c,V.y,(V.x*tn+V.z)/c);
   bool fl=n.y>.9,cl=n.y<-.9;float g=fbm(fl?l.xz*vec2(3.,.8):vec2(l.z*.9,l.y*1.3+l.x),5),g2=fbm(vec2(l.z*.16,l.x*.4+l.y*.3),3);
   vec3 alb=vec3(.3,.29,.275)*(1.+.5*g+.5*g2);float gl=.05;
   if(fl){alb=vec3(.045)*(1.+.8*g+g2);gl=.22+.35*smoothstep(-.05,.3,g2);float ln=smoothstep(.09,.07,abs(abs(l.x)-uTw+1.5))+smoothstep(.09,.07,abs(l.x))*step(.5,fract(l.z/12.));alb=mix(alb,vec3(.55),ln*.8);}
   else if(!cl){float j=smoothstep(.0,.03,abs(fract(l.z/3.)-.5)*3.-.02);alb*=mix(.45,1.,j);if(l.y<2.9){alb=mix(alb,vec3(.5,.49,.46)*(1.+.25*g),.8);float ty=min(abs(fract(l.y/.6)-.5),abs(fract(l.z/.6)-.5));gl=.16;}alb*=1.-.6*smoothstep(1.2,.0,l.y+.8*g);alb*=1.-.35*smoothstep(.1,.5,fbm(vec2(l.z*1.7,l.y*.2),4));}
   vec3 E=vec3(.012);vec3 LC=vec3(1.,.8,.55);float k0=floor(l.z/9.);for(int k=-2;k<=2;k++)for(int s=0;s<2;s++){vec3 q=vec3(s==0?-1.9:1.9,5.1,(k0+.5+float(k))*9.)-l;q.z=sign(q.z)*max(abs(q.z)-1.5,0.);float d2=dot(q,q)+.35;E+=LC*max(dot(n,q)/sqrt(d2)*.9+.1,0.)*2.1/d2;}
   E+=uDay*vec3(.9,.95,1.)*exp(-vL.z*.16)*3.;vec3 col=alb*E;
   vec3 R=reflect(-v,n);if(R.y>.02){float t=(5.1-l.y)/R.y;vec3 h=l+R*t;float s=smoothstep(1.1,.1,abs(abs(h.x)-1.9))*smoothstep(3.4,1.2,abs(fract(h.z/9.)-.5)*9.);float f=gl*(.15+.85*pow(1.-max(dot(n,v),0.),4.));col+=LC*s*f*3.2*(.6+.8*g+.4)*exp(-t*.012);}
   if(cl){float s=smoothstep(.17,.14,abs(abs(l.x)-1.9))*smoothstep(1.7,1.66,abs(fract(l.z/9.)-.5)*9.);col+=vec3(1.,.86,.66)*s*9.;}
   if(!fl&&!cl){float s=smoothstep(.035,.02,abs(l.y-1.12));col+=vec3(1.,.42,.1)*s*4.;col+=vec3(1.,.42,.1)*.05*exp(-abs(l.y-1.12)*3.);}
   if(fl)col+=vec3(1.,.42,.1)*.03*exp(-(uTw-abs(l.x))*1.2);
   if(fl){vec2 r=vP.xz-uCar.xz;vec2 q=abs(vec2(dot(r,vec2(uCarF.y,-uCarF.x)),dot(r,uCarF)))-vec2(.78,2.12);float s=length(max(q,0.))+min(max(q.x,q.y),0.);col*=1.-.9*(1.-smoothstep(-.55,.45,s));float a=dot(r,uCarF);col+=alb*vec3(1.,.93,.82)*5.*smoothstep(1.8,6.,a)*exp(-a*.07)*exp(-sq2(dot(r,vec2(uCarF.y,-uCarF.x))/(1.+a*.22)));}
   gl_FragColor=vec4(col*exp(-length(vP-uCam)*.004),1.);}`.replace('void main(){vec3 l', 'float sq2(float x){return x*x;}void main(){vec3 l') });

let portal = [];
export function setPortal(s, w) { // the mouth in the current world, with 150 m of tunnel behind it
  for (const m of portal) { if (m.userData.twin) dispose(m); else { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } } portal = []; if (!s) return 0; const z0 = zAtS(s), W = w + 1.2, o = roadAt(z0);
  const im = inner(); im.uniforms.uDay.value = 1; im.uniforms.uTw.value = W; const a = new THREE.Mesh(sweep(SEC(W), z0, z0 + 156, 3, true), im); a.frustumCulled = false; scene.add(a); portal.push(a);
  const mat = () => material({ side: THREE.DoubleSide, fhead: NOISE, frag: `float g=fbm(vec2(vP.x+vP.z,vP.y)*.8,5),s=fbm(vec2((vP.x+vP.z)*1.3,vP.y*.12),4);alb=vec3(.36,.345,.32)*(1.+.45*g)*(1.-.45*smoothstep(.05,.45,s));rough=.85;if(vC.w>.5){alb=vec3(.02);emis=vec3(1.,.5,.16)*8.;}` });
  const h = new THREE.Mesh(sweep([[-W - .9, 0], [W + .9, 0], [W + .9, 5], [W - .8, 6.6], [-W + .8, 6.6], [-W - .9, 5]], z0, z0 + 156, 3, true, true), mat()); addMesh(h); portal.push(h);
  // face: a thick frame around the opening
  const p = [], n = [], c = [], ix = []; const bx = (x, y, z, a, b, d, e = 0) => { for (const [N, A, B] of [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) { const k = p.length / 3, s = [a, b, d]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...[x, y, z].map((q, h) => q + s[h] * (N[h] + A[h] * i + B[h] * j))); n.push(...N); c.push(0, 1, .5, e); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } };
  for (const s of [-1, 1]) { bx(s * (W + 1.1), 2.9, 0, 1.1, 5, .8); bx(s * (W + .04), 1.9, -.82, .045, 1.95, .03, 1); } bx(0, 6.55, 0, W + 2.2, 1.35, .8); bx(0, 5.32, -.82, W + .08, .045, .03, 1);
  for (const s of [-1, 1]) { const k = p.length / 3; p.push(s * W, 3.5, -.4, s * W, 5.25, -.4, s * (W - 1.35), 5.25, -.4); n.push(0, 0, -1, 0, 0, -1, 0, 0, -1); c.push(0, 1, .5, 0, 0, 1, .5, 0, 0, 1, .5, 0); ix.push(k, k + 1, k + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix);
  const f = addMesh(new THREE.Mesh(g, mat())); f.position.set(o.x, o.y, z0); f.rotation.y = Math.atan(o.t); portal.push(f); return z0;
}

// ---------- inside ----------
let tube, exit, env; const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export function openTunnel(w) {
  if (tube) { scene.remove(tube); tube.geometry.dispose(); tube.material.dispose(); } const m = inner(); m.uniforms.uTw.value = w + 1.2; tube = new THREE.Mesh(sweep(SEC(w + 1.2), -27, 360, 9, null), m); tube.frustumCulled = false; tube.visible = false; scene.add(tube);
  if (!exit) { exit = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fragmentShader: 'void main(){gl_FragColor=vec4(vec3(1.,.93,.82)*22.,1.);}' })); exit.visible = false; exit.frustumCulled = false; scene.add(exit); }
  if (!env) { const W = 64, H = 32, mk = k => { const d = new Float32Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = ((i + .5) / W - .5) * Math.PI * 2, t = (j + .5) / H * 2 - 1, e = Math.sign(t) * t * t * Math.PI / 2, x = Math.sin(a) * Math.cos(e), y = Math.sin(e); const s = y > .05 ? Math.exp(-((Math.abs(x / y) - .37) ** 2) * 60) : 0, l = k ? .1 + .22 * Math.max(y, 0) : .035 + s * 1.9; d.set([l, l * .82, l * .6, 1], (j * W + i) * 4); } const q = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); q.minFilter = q.magFilter = THREE.LinearFilter; q.wrapS = THREE.RepeatWrapping; q.needsUpdate = true; return q; }; env = [mk(0), mk(1)]; }
}
// Renders only the tube and the car, with the outside world's light switched off for this frame.
export function drawTunnel(cam, dt, car, S, exitAt, cut) {
  const sv = scene.children.map(c => c.visible); for (const c of scene.children) c.visible = c === car || c === tube || (c === exit && exitAt < 340);
  const z = Math.floor(S.z / 9) * 9; tube.position.z = z; tube.material.uniforms.uOff.value = z - 27; tube.updateMatrixWorld(); if (exitAt < 340) { exit.position.set(0, 2.6, S.z + exitAt); exit.scale.set(18, 5.4, 1); exit.updateMatrixWorld(); }
  const back = [], ov = (u, v) => { const o = u.value; u.value = v; back.push(() => u.value = o); }; const ph = (S.z / 9 - .5) % 1, pu = .25 + .75 * Math.exp(-(((ph - Math.round(ph)) * 9 / 2.6) ** 2));
  ov(U.uSkyEnv, env[0]); ov(U.uIrr, env[1]); ov(U.uSunDir, V3(.12, .99, .05).normalize()); ov(U.uSunCol, V3(1.5, 1.15, .75).multiplyScalar(pu)); ov(U.uShOn, 0); ov(U.uFog, new THREE.Vector4(0, 100, 0, 1)); ov(U.uTShO, new THREE.Vector4(1e7, 1e7, 1e-3, 1e-3)); ov(U.uCloudSh, new THREE.Vector4()); ov(U.uHead, 1); ov(U.uMirrorOn, 0); const mb = U.uCam.value.clone(); U.uCam.value.copy(cam.position);
  try { frameRender(cam, dt, { sunVis: 0, cut }); } finally { back.forEach(f => f()); U.uCam.value.copy(mb); scene.children.forEach((c, i) => { if (i < sv.length) c.visible = sv[i]; }); tube.visible = exit.visible = false; }
}
