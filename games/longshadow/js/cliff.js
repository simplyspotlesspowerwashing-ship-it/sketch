// Columnar basalt: real hexagonal columns for the Black Coast's cliffs, the rubble at their feet and the stacks out at sea.
import { THREE, U, NOISE, material, rng, clamp, lerp } from './core.js';
import { roadAt, groundY, hasBand } from './world.js';
import { Geo, V } from './flora.js';
const TAU = Math.PI * 2, H = 50;
// one hexagonal column. aC = (metres below its top, ao, tone, id); uv.x runs across a face
function column(g, x, z, R, y0, y1, r, ao = 1, lean = [0, 0]) {
  const id = r(), tone = r(), sk = (r() - .5) * .1, tx = (r() - .5) * .16, tz = (r() - .5) * .16, a0 = Math.PI / 6 + (r() - .5) * .08, h = y1 - y0, P = [];
  for (let k = 0; k < 6; k++) { const a = a0 + k / 6 * TAU, q = R * (1 + (r() - .5) * .07); P.push([Math.cos(a) * q, Math.sin(a) * q]); }
  const top = p => V(x + p[0] * .97 + lean[0] * h, y1 + p[0] * tx + p[1] * tz + sk, z + p[1] * .97 + lean[1] * h), bot = p => V(x + p[0], y0, z + p[1]);
  for (let k = 0; k < 6; k++) { const a = P[k], b = P[(k + 1) % 6], n = V((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2).normalize(); g.quad(g.v(bot(b), n, 1, 0, [h, ao * .55, tone, id]), g.v(bot(a), n, 0, 0, [h, ao * .55, tone, id]), g.v(top(a), n, 0, 1, [0, ao, tone, id]), g.v(top(b), n, 1, 1, [0, ao, tone, id])); }
  const u = V(-tx, 1, -tz).normalize(), c = g.v(V(x + lean[0] * h, y1 + sk, z + lean[1] * h), u, .5, .5, [0, 1, tone, id]), ring = P.map(p => g.v(top(p), u, 0, 0, [0, 1, tone, id])); for (let k = 0; k < 6; k++) g.i.push(c, ring[(k + 1) % 6], ring[k]);
}
function face(seed) { // a six-metre slice of cliff: column rows that step up and back. Local +z looks out of the cliff.
  const g = new Geo(), r = rng(seed * 97 + 3), R = .62, dx = R * 1.732, dz = R * 1.5, fan = (r() - .5) * .09, bow = (r() - .5) * .06, ph = r() * 6;
  for (let j = 0; j < 4; j++) for (let i = -4; i <= 4; i++) { const x = (i + (j & 1) * .5) * dx + (r() - .5) * .16, w = Math.sin(x * .7 + ph) + .6 * Math.sin(x * 1.9 + ph * 2 + j); let y = [H - 12, H - 5.5, H - 2.2, H - .5][j] + w * [3.4, 2, .9, .5][j] + (r() - .5) * .7; if (r() < .09) y -= 2 + 5 * r(); column(g, x, 1.5 - j * dz + (r() - .5) * .2 + .25 * w, R * (.86 + r() * .34), 0, y, r, .66 + .11 * j, [fan * x * .1 + bow, bow * .4]); }
  return g.build();
}
const wob = (a, s) => Math.sin(a * 2 + s) * .5 + Math.sin(a * 3 + s * 2.3) * .3 + Math.sin(a * 7 + s * 5.1) * .2;
function stack(seed) { // a sea stack: sheer, notched walls of columns with a broken crown
  const g = new Geo(), r = rng(seed * 131 + 9), R = .52, n = 15, ex = .78 + r() * .5, ln = [(r() - .5) * .09, (r() - .5) * .07], pk = Array.from({ length: 3 }, (_, i) => [(r() - .5) * (i ? 9 : 3), (r() - .5) * (i ? 8 : 3), i ? .4 + r() * .42 : 1, 2.4 + r() * 2.2]);
  for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = (i + (j & 1) * .5) * R * 1.732 + (r() - .5) * .14, z = j * R * 1.5 + (r() - .5) * .14, a = Math.atan2(z, x), d = Math.hypot(x / ex, z * ex), lim = 7.8 + 2.4 * wob(a, seed); if (d > lim) continue; let h = 0; for (const [px, pz, s, w] of pk) { const q = Math.hypot(x - px, z - pz) + 1.1 * wob(Math.atan2(z - pz, x - px), seed + s * 9); h = Math.max(h, s * 27 * (q < w ? 1 - .1 * (q / w) ** 2 : .9 * Math.exp(-(((q - w) / (w * .62)) ** 1.25)))); } h = Math.max(h, (3.4 + 1.6 * wob(a * 2, seed)) * (1 - (d / lim) ** 4)) + (r() - .5) * .9 - (r() < .1 ? 2.5 * r() : 0); column(g, x, z, R * (.95 + r() * .2), -7, Math.max(h, .5), r, .8, ln); }
  return g.build();
}
function rubble(seed) { // fallen, snapped columns
  const g = new Geo(), r = rng(seed * 53 + 1); for (let i = 0; i < 15; i++) { const q = new Geo(), R = .34 + r() * .3; column(q, 0, 0, R, -(.5 + r() * 1.1), .5 + r() * 1.1, r, .8); const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(1.57 * (r() < .75 ? 1 : .2) + (r() - .5) * .7, r() * TAU, (r() - .5) * .9)), d = Math.sqrt(r()) * 3.6, a = r() * TAU; m.setPosition(Math.cos(a) * d * 1.3, .1 + (1 - d / 3.6) * 1.1 * r(), Math.sin(a) * d); const p = V(), base = g.p.length / 3; for (let k = 0; k < q.p.length; k += 3) { p.set(q.p[k], q.p[k + 1], q.p[k + 2]).applyMatrix4(m); g.p.push(p.x, p.y, p.z); p.set(q.n[k], q.n[k + 1], q.n[k + 2]).transformDirection(m); g.n.push(p.x, p.y, p.z); } g.u.push(...q.u); g.c.push(...q.c); g.i.push(...q.i.map(v => v + base)); }
  return g.build();
}
const mat = (sea, crown) => material({
  uniforms: { uSeaY: { value: sea } }, fhead: `${NOISE}uniform float uSeaY;`,
  frag: `float dist=length(vP-uCam),up=N.y,nr=1.-smoothstep(12.,60.,dist);float q=dot(vP.xz,vec2(.71,.7));float n1=fbm(vP.xz*.06+vP.y*.03,3),n2=fbm(vec2(q*1.7,vP.y*.9)+vC.w*31.,4);
   alb=mix(vec3(.021,.023,.027),vec3(.074,.076,.080),clamp(.38+.9*n2+.4*n1,0.,1.))*(.62+.75*vC.z);
   // cooling joints: every column is a pile of shallow drums
   float sp=.9+1.5*vC.w*vC.w,j=vP.y/sp+vC.z*7.;float jd=abs(fract(j)-.5),fw=fwidth(j);float jn=smoothstep(.40-fw,.5,jd)*(1.-smoothstep(.25,.9,fw))*step(up,.6);float dr=h1(ivec2(floor(j),int(vC.w*997.)));alb*=(.9+.2*dr)*(1.-.4*jn*smoothstep(-.3,.2,n2));
   float eg=abs(vUv.x-.5)*2.;if(up<.6){float w=smoothstep(.86,.99,eg);alb*=1.+w*.45*(.4+n2);N=normalize(N+(vUv.x-.5)*.35*normalize(cross(vec3(0,1,0),N))+vec3(0,.35*(fract(j)-.5)*jn,0));}
   N=normalize(N+nr*.35*vec3(gn(vP.zy*7.),gn(vP.xz*7.),gn(vP.xy*7.+3.)));rough=.74-.15*n2;
   // rain-washed streaks, gull-white ledges, orange lichen
   float st=fbm(vec2(q*1.1,vP.y*.05)+5.,4);alb=mix(alb,vec3(.26,.25,.22),smoothstep(.22,.5,st)*smoothstep(9.,.5,vC.x)*.45);alb=mix(alb,vec3(.22,.12,.03),smoothstep(.26,.42,fbm(vec2(q,vP.y)*.55+17.,4))*.38);
   ${crown ? `float gr=smoothstep(.75,.92,up)*smoothstep(-.1,.2,n1+.35*n2)+smoothstep(.9,.0,vC.x+n2*1.5)*step(up,.6)*.7*step(.05,n1);alb=mix(alb,mix(vec3(.05,.07,.016),vec3(.13,.16,.035),clamp(.5+n2,0.,1.)),clamp(gr,0.,1.)*.92);rough=mix(rough,.9,gr);` : `alb=mix(alb,vec3(.3,.29,.26),smoothstep(.6,.85,up)*smoothstep(-.15,.3,n2)*.6);`}
   float wl=vP.y-uSeaY;float wet=smoothstep(5.,.4,wl+n2*3.);alb*=1.-.55*wet;rough=mix(rough,.22,wet);float fo=smoothstep(1.1,.1,wl-.6*sin(uTime*.8+q*.4)-1.1*fbm(vec2(q*.9,uTime*.35),3));alb=mix(alb,vec3(.72,.76,.78),fo*.85);rough=mix(rough,.6,fo);ao=vC.y;` });
export function cliffKinds(b) {
  const sea = b.water.y, a = mat(sea - 40, true), s = mat(sea, false), k = [];
  for (let i = 0; i < 4; i++) k.push({ name: 'face' + i, geos: [face(i + 1)], mat: a, far: 1050 }); for (let i = 0; i < 3; i++) k.push({ name: 'stack' + i, geos: [stack(i + 1)], mat: s, far: 1500 }); for (let i = 0; i < 2; i++) k.push({ name: 'rubble' + i, geos: [rubble(i + 1)], mat: a, far: 420 }); return k;
}
export function cliffBand(B, b, z0, r, put) {
  const o = {}, side = -b.terr.sea[1], at = (z, lat) => { roadAt(z, o); const c = Math.sqrt(1 + o.t * o.t); return [o.x - lat / c, z + lat * o.t / c, o.y]; };
  const wall = (z, h, from = 16) => { for (let l = from; l < 130; l += 1.4) { const [x, zz, y] = at(z, side * l); if (Math.abs(x) > 506 || !hasBand(Math.floor(zz / 128))) return null; if (groundY(x, zz) > y + h) return { x, z: zz, y, l }; } return null; };
  for (const [h, topJ, inset] of [[9, 9, .6], [36, 8, .2], [62, 8, 0]]) { let p = null; for (let z = z0 - 6; z < z0 + 134; z += 5.1) { const q = wall(z, h); if (p && q && z >= z0 && z < z0 + 128) { const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz), n = Math.min(4, Math.max(1, Math.round(L / 5.1))); let yaw = Math.atan2(dx, dz) + Math.PI / 2; roadAt(z, o); if (Math.sin(yaw) * (o.x - q.x) < 0) yaw += Math.PI;
      for (let i = 0; i < n; i++) { const f = (i + .5) / n, x = lerp(p.x, q.x, f), zz = lerp(p.z, q.z, f), bt = inset + 1.5 * Math.sin(zz * .083 + h) + 1.1 * Math.sin(zz * .19 + h * 3), ox = Math.sin(yaw) * bt, oz = Math.cos(yaw) * bt, sw = Math.sin(zz * .021 + h) * .6 + Math.sin(zz * .057 + h * 2) * .4; put(B, 'face' + (Math.floor(r() * 4)), x + ox, p.y + h + 14 + sw * topJ + (r() - .5) * 2.4 - H, zz + oz, 1, yaw + (r() - .5) * .1, 0);
        if (h < 10 && r() < .55) { const d = 3.4 + r() * 5, tx = x + Math.sin(yaw) * d, tz = zz + Math.cos(yaw) * d; if (hasBand(Math.floor(tz / 128))) put(B, 'rubble' + (r() < .5 ? 0 : 1), tx, groundY(tx, tz) - .2, tz, .7 + r() * r() * 1.5, r() * TAU, 0); } } } p = q; } }
  const sk = b.terr.sea[0]; for (let i = 0; i < 2; i++) { const near = r() < .35, z = z0 + r() * 128, l = near ? 62 + r() * 60 : 130 + r() * r() * 520, [x, zz] = at(z, -side * l); const s = near ? .55 + r() * .6 : .8 + r() * 1.5; put(B, 'stack' + Math.floor(r() * 3), x, sk - .4, zz, s, r() * TAU, 0); if (r() < .5) put(B, 'stack' + Math.floor(r() * 3), x + (r() - .5) * 34 * s, sk - .4, zz + 12 * s + r() * 14, s * (.3 + r() * .35), r() * TAU, 0); }
}
