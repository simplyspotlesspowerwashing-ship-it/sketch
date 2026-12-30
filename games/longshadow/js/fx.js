// Dust, sparks and airborne weather.
import { THREE, U, NOISE, material, addMesh, scene, clamp, lerp } from './core.js';
const NP = 320, P = Array.from({ length: NP }, () => ({ life: 0 })); let pi = 0, mesh, arrA, arrB, wx, sparks, sA, SP = Array.from({ length: 90 }, () => ({ life: 0 })), si = 0;
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(12), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export function initFx() {
  const g = quad(); g.setAttribute('iA', arrA = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4)); g.setAttribute('iB', arrB = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4)); g.instanceCount = 0;
  const m = material({ shadow: false, transparent: true, depthWrite: false, uniforms: { uDc: { value: new THREE.Vector3(.4, .25, .15) } }, vhead: 'attribute vec4 iA,iB;varying vec4 vI;',
    vert: `float a=iB.y;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 q=r*position.xy*iA.w;p=iA.xyz+vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*q.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*q.y;vI=iB;vUv=position.xy;`, wvert: '',
    fhead: `varying vec4 vI;uniform vec3 uDc;${NOISE}`, frag: `float r=length(vUv);float n=fbm(vUv*1.6+vI.z*50.,4);alpha=smoothstep(1.,.1,r+n*.75)*vI.x;if(alpha<.003)discard;`,
    post: `{vec3 V=normalize(uCam-vP);float s=terrainSh(vP)*objSh(vP,vec3(0,1,0));float c_=dot(-V,uSunDir);float ph=.35+1.6*pow(max(c_,0.),5.);c=uDc*(irr(vec3(0,1,0))+uSunCol*s*.16*ph);}` });
  mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; scene.add(mesh);
  const g2 = quad(); g2.setAttribute('iA', sA = new THREE.InstancedBufferAttribute(new Float32Array(90 * 8), 4, false)); const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(90 * 8), 8); g2.setAttribute('iA', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g2.setAttribute('iB', new THREE.InterleavedBufferAttribute(buf, 4, 4)); sA = buf; g2.instanceCount = 0;
  sparks = new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCam: U.uCam }, vertexShader: 'attribute vec4 iA,iB;uniform vec3 uCam;varying float k;varying vec2 q;void main(){vec3 d=iB.xyz*.018;vec3 s=normalize(cross(d+1e-4,iA.xyz-uCam))*.008;vec3 p=iA.xyz+d*position.y+s*position.x;k=iA.w;q=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float k;varying vec2 q;void main(){gl_FragColor=vec4(vec3(1.,.45,.1)*k*60.*(1.-abs(q.y)),k);}' })); sparks.frustumCulled = false; sparks.renderOrder = 9; scene.add(sparks);
}
export function weather(b) {
  if (wx) { scene.remove(wx); wx.geometry.dispose(); wx.material.dispose(); wx = null; } mesh.material.uniforms.uDc.value.set(...(b.dust ?? b.ground.avg).map(x => x)); if (!b.air) return;
  const o = b.air, g = quad(); g.instanceCount = o.n; const leaf = o.kind === 'leaf';
  wx = new THREE.Mesh(g, material({ shadow: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uAc: { value: new THREE.Vector3(...o.c) }, uAp: { value: new THREE.Vector4(o.size, o.fall, o.sway ?? 1, o.a ?? 1) }, uVel: { value: new THREE.Vector3() } }, vhead: `${NOISE}uniform vec4 uAp;uniform vec3 uVel;varying float vK;varying float vH;`,
    vert: `ivec2 id=ivec2(gl_InstanceID,7);vec3 h=vec3(h22(id),h1(id+3));vec3 B=vec3(44.,18.,64.);vec3 q=h*B+vec3(uWind.x,0,uWind.y)*uWind.z*uTime*1.4;q.y-=uTime*uAp.y*(.7+.6*h.x);q.xz+=uAp.z*vec2(sin(uTime*1.3+h.x*40.),cos(uTime*1.1+h.y*40.));vec3 c0=uCam+vec3(0,2.,0);q=mod(q-c0+B*.5,B)-B*.5+c0;float a=uTime*(2.+3.*h.z)+h.x*30.;vK=1.-smoothstep(.35,.5,max(abs(q.x-c0.x)/B.x,abs(q.z-c0.z)/B.z));vK*=smoothstep(3.,8.,length(q-uCam));vH=h.y;
     vec3 rx=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),ry=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);${leaf ? 'rx=normalize(vec3(cos(a),sin(a*.7)*.6,sin(a)));ry=normalize(cross(rx,vec3(sin(a*.6),.4,cos(a*.8))));' : ''}
     vec3 rv=uVel*.0065;float s=uAp.x*(.5+h.z);p=q+rx*position.x*s${leaf ? '*.6' : ''}+ry*position.y*s+${leaf ? '0.' : '1.'}*rv*position.y;n=normalize(cross(rx,ry));vUv=position.xy;`,
    fhead: 'uniform vec3 uAc;uniform vec4 uAp;varying float vK,vH;', frag: `float r=length(vUv);alpha=${leaf ? 'step(abs(vUv.x),(1.-vUv.y*vUv.y)*.9)' : 'smoothstep(1.,.2,r)'}*vK*uAp.w;if(alpha<.01)discard;`,
    post: `{float s=terrainSh(vP)*objSh(vP,vec3(0,1,0));float cs=max(dot(normalize(vP-uCam),uSunDir),0.);c=uAc*(.7+.6*vH)*(irr(vec3(0,1,0))+uSunCol*s*(${leaf ? '.3' : '.12+.5*pow(cs,6.)'}))${o.glow ? '+vec3(3.,.7,.12)*step(.82,vH)' : ''};}` }));
  wx.frustumCulled = false; wx.renderOrder = 9; scene.add(wx);
}
export function dust(x, y, z, vx, vy, vz, size, life, a) { const p = P[pi++ % NP]; Object.assign(p, { x, y, z, vx, vy, vz, size, life, t: 0, a, r: Math.random() * 6, s: Math.random() }); }
export function spark(x, y, z, vx, vz, n) { for (let i = 0; i < n; i++) { const p = SP[si++ % 90]; Object.assign(p, { x, y, z, vx: vx * .6 + (Math.random() - .5) * 14, vy: Math.random() * 6, vz: vz * .6 + (Math.random() - .5) * 14, life: .25 + Math.random() * .5, t: 0 }); } }
export function updateFx(dt, vel) {
  let n = 0; const A = arrA.array, B = arrB.array, w = U.uWind.value; for (const p of P) { if (!(p.life > 0) || (p.t += dt) > p.life) continue; const k = p.t / p.life, d = Math.exp(-2.2 * dt); p.vx = lerp(w.x * w.z * 2, p.vx, d); p.vy = lerp(.25, p.vy, d); p.vz = lerp(w.y * w.z * 2, p.vz, d); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const i = n++ * 4; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = p.size * (.35 + 2.2 * Math.sqrt(k)); B[i] = p.a * Math.min(k * 12, 1) * (1 - k) ** 1.5; B[i + 1] = p.r + p.t * .3; B[i + 2] = p.s; }
  mesh.geometry.instanceCount = n; arrA.needsUpdate = arrB.needsUpdate = true;
  n = 0; for (const p of SP) { if (!(p.life > 0) || (p.t += dt) > p.life) continue; p.vy -= 12 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; sA.array.set([p.x, p.y, p.z, 1 - p.t / p.life, p.vx, p.vy, p.vz, 0], n++ * 8); } sparks.geometry.instanceCount = n; sA.needsUpdate = true; if (wx && vel) wx.material.uniforms.uVel.value.copy(vel);
}
export const clearFx = () => { for (const p of P) p.life = 0; for (const p of SP) p.life = 0; };
