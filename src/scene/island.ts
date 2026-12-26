import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm, noise2, smooth, lerp, NOISE_GLSL, detail } from './noise.ts';
import { SKY_GLSL, skyUniforms } from './sky.ts';
import { Kit, kitMesh, shared, BLOCKS, PLANKS } from './kit.ts';

export const WATER_Y = -0.5;
const HALF = 14;

const bump = (x: number, z: number, cx: number, cz: number, r: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

/** Height of the land and sea bed. The board sits on the flat middle. */
export function landHeight(x: number, z: number): number {
  const qx = Math.max(0, Math.abs(x) - 3.4), qz = Math.max(0, Math.abs(z) - 3.4);
  let d = Math.hypot(qx, qz) - 1.35;
  d -= (fbm(x * 0.42 + 11, z * 0.42 + 5) - 0.5) * 2.3 + (noise2(x * 1.7, z * 1.7) - 0.5) * 0.22;
  d -= 1.5 * bump(x, z, 5.4, -3.6, 1.9) + 1.1 * bump(x, z, -5.2, -4.6, 1.6) + 0.7 * bump(x, z, -5, 3.4, 1.4) - 0.7 * bump(x, z, 4.9, 3.6, 1.5);
  const t = -d;
  let h = lerp(-2.6, -0.12, smooth(-2.4, 0.5, t));
  const away = smooth(3.75, 4.7, Math.max(Math.abs(x), Math.abs(z)));
  h += away * smooth(0.2, 1.3, t) * (0.12 + 1.1 * bump(x, z, 5.5, -4.1, 1.35) + 0.65 * bump(x, z, -5.3, -4.9, 1.1) + 0.3 * (fbm(x * 0.9, z * 0.9 + 9) - 0.4));
  // Broken rock on the two hills.
  const hill = away * Math.min(1, 1.3 * bump(x, z, 5.5, -4.1, 1.5) + 1.1 * bump(x, z, -5.3, -4.9, 1.2));
  if (hill > 0.02) h += hill * ((1 - Math.abs(2 * fbm(x * 1.25 + 3, z * 1.25 + 8, 3) - 1)) * 0.5 - 0.3 + (Math.abs(noise2(x * 4.1, z * 4.1) - 0.5) - 0.25) * 0.16);
  // Islets.
  for (const [cx, cz, r, a] of [[-9.6, -1.2, 1.0, 2.8], [9.2, 3.4, 0.8, 2.6], [8.6, 4.5, 0.45, 2.3], [-7.6, 7.6, 0.7, 2.45], [3.5, -10.5, 1.4, 3.0], [-3.8, -9.6, 0.6, 2.5]]) {
    h = Math.max(h, -2.6 + a * Math.min(1, 1.25 * bump(x, z, cx, cz, r * (1 + 0.9 * (noise2(x * 1.3 + cx, z * 1.3) - 0.4)))) * 0.9 + 0.55 * (fbm(x * 1.9, z * 1.9) - 0.5) * bump(x, z, cx, cz, r * 1.6));
  }
  if (Math.max(Math.abs(x), Math.abs(z)) < 3.8) h = Math.min(h, -0.1);
  return h;
}

export function makeTerrain(): THREE.Mesh {
  const seg = Math.round(230 * (0.4 + 0.6 * detail.k)), g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, seg, seg).rotateX(-Math.PI / 2);
  const P = g.getAttribute('position'), col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) P.setY(i, landHeight(P.getX(i), P.getZ(i)));
  g.computeVertexNormals();
  const N = g.getAttribute('normal');
  const sand = new THREE.Color('#e6cf9c'), wet = new THREE.Color('#b59a6c'), grass = new THREE.Color('#7ea24a'), dark = new THREE.Color('#5a8540'), rock = new THREE.Color('#94897a'), bed = new THREE.Color('#c9b98a'), c = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), e = y - WATER_Y, n = fbm(x * 1.4, z * 1.4);
    c.copy(bed).lerp(wet, smooth(-0.3, 0, e)).lerp(sand, smooth(0.02, 0.1, e));
    const g2 = smooth(0.15, 0.27, e + (n - 0.5) * 0.18);
    c.lerp(grass.clone().lerp(dark, smooth(0.35, 0.7, fbm(x * 0.8 + 4, z * 0.8))), g2);
    c.lerp(rock, smooth(0.86, 0.7, N.getY(i)) * smooth(0.0, 0.12, e));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uTime; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float fine = vnoise(vW.xz*48.), mid = fbm2(vW.xz*6.), strata = fbm2(vec2(vW.x*1.7+vW.z*1.3, vW.y*17.)); float green = smoothstep(.0,.06, diffuseColor.g-diffuseColor.r);
        diffuseColor.rgb *= mix(.70+.16*fine+.22*mid+.26*strata, .66+.36*mid+.36*fine, green);
        float dep = ${WATER_Y.toFixed(2)} - vW.y;
        if (dep > 0.) { // caustics on the shallow bed
          vec2 p = vW.xz*5.; float a = vnoise(p+uTime*.5), b = vnoise(p*1.3-uTime*.4+9.);
          diffuseColor.rgb *= 1. + .55*pow(1.-abs(a-b)*1.6, 6.)*exp(-dep*2.5)*smoothstep(0.,.08,dep);
        } }`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true; mesh.castShadow = true;
  return mesh;
}

/** Tileable ripple normals: a sum of waves whose vectors are whole numbers, so the edges always meet. */
function rippleTexture(): THREE.DataTexture {
  const S = 512, h = new Float32Array(S * S), waves: number[][] = [];
  let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 64; i++) {
    const k = 3 + Math.pow(r(), 1.35) * 34, a = (r() + r() + r() - 1.5) * 1.25; // most waves run with the wind (+x)
    const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), m = Math.hypot(kx, ky) || 1;
    waves.push([kx, ky, r() * 6.283, 1.25 / Math.pow(m, 1.12)]);
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const [kx, ky, p, a] of waves) { const q = ((kx * x + ky * y) / S) * 6.283185 + p; v += a * Math.sin(q); }
    h[y * S + x] = v;
  }
  const d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4, k = 4.4;
    const dx = (h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)]) * k, dy = (h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]) * k;
    const l = Math.hypot(dx, dy, 1);
    d[o] = (-dx / l * 0.5 + 0.5) * 255; d[o + 1] = (-dy / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = Math.max(0, Math.min(255, 128 + h[y * S + x] * 60));
  }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export function makeWater(): THREE.Mesh {
  const S = 256, d = new Float32Array(S * S);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) d[j * S + i] = landHeight(((i + 0.5) / S * 2 - 1) * HALF, ((j + 0.5) / S * 2 - 1) * HALF);
  // Half floats so linear filtering works everywhere, phones included.
  const half = new Uint16Array(S * S); for (let i = 0; i < d.length; i++) half[i] = THREE.DataUtils.toHalfFloat(d[i]);
  const bed = new THREE.DataTexture(half, S, S, THREE.RedFormat, THREE.HalfFloatType);
  bed.magFilter = bed.minFilter = THREE.LinearFilter; bed.needsUpdate = true;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...skyUniforms, uTime: shared.uTime, uBed: { value: bed }, uRip: { value: rippleTexture() } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime; uniform sampler2D uBed, uRip; uniform vec3 uWater, uShallow;
    ${NOISE_GLSL} ${SKY_GLSL}
    void main(){
      vec2 p = vW.xz; float dist = length(cameraPosition - vW);
      vec2 buv = p/${(HALF * 2).toFixed(1)}+.5;
      float inside = step(0.,buv.x)*step(buv.x,1.)*step(0.,buv.y)*step(buv.y,1.);
      float bed = mix(-2.6, texture2D(uBed, buv).r, inside);
      float dep = max(${WATER_Y.toFixed(2)} - bed, 0.);
      // One wind. Every layer runs within a few degrees of it and is stretched along its crests, so ripples line up
      // like a sea instead of crossing like cloth. Gusts roughen some patches and leave others slick.
      vec2 wd = vec2(.83,.56), wp = vec2(dot(p,wd), dot(p,vec2(-wd.y,wd.x))*.62);
      float gust = smoothstep(.25,.75, fbm2(p*.34 - wd*uTime*.05)), near = 1.-smoothstep(9., 24., dist);
      vec4 a = texture2D(uRip, wp*.125 - uTime*vec2(.0062,.0006)), b = texture2D(uRip, mat2(.97,-.24,.24,.97)*wp*.31 - uTime*vec2(.012,-.002)), c = texture2D(uRip, mat2(.93,.36,-.36,.93)*wp*.052 - uTime*vec2(.0028,.0004)), e = texture2D(uRip, mat2(.95,.31,-.31,.95)*wp*.77 - uTime*vec2(.024,.003));
      vec2 nw = ((a.xy-.5)*.85 + (b.xy-.5)*.7*mix(.45,1.,near) + (c.xy-.5)*.5 + (e.xy-.5)*.55*near)*vec2(1.,.62)*mix(.5,1.2,gust);
      vec2 nn = wd*nw.x + vec2(-wd.y,wd.x)*nw.y;
      float calm = mix(.35, 1., smoothstep(.0, .7, dep));
      float far = 1./(1.+dist*dist*.0016);
      vec3 n = normalize(vec3(nn.x*.34*calm*far, 1., nn.y*.34*calm*far));
      vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n); r.y = abs(r.y)*.72 + .19; // rough water never mirrors the very bright horizon
      r = normalize(r);
      float fres = .025 + .975*pow(1.-max(dot(n,v),0.), 5.);
      // Light dies with depth: green-blue over sand, then deep blue.
      float absorb = 1.-exp(-dep*1.55);
      vec3 body = mix(uShallow, uWater, smoothstep(.12, 1.5, dep + (c.w-.5)*.35));
      float lum = .35 + .65*max(uSunDir.y,0.)*min(uSunI*.3,1.) ;
      body *= lum * (.90 + .09*gust + .20*(a.w-.5) + .13*(b.w-.5)*mix(.4,1.,near) + .16*(c.w-.5) + .08*(e.w-.5)*near);
      vec3 col = mix(body, skyBase(r)*.95, clamp(fres*1.15 + .05, 0., 1.));
      vec3 hv = normalize(uSunDir + v);
      vec4 g1 = texture2D(uRip, wp*1.1 - uTime*vec2(.027,.004)), g2 = texture2D(uRip, mat2(.9,.44,-.44,.9)*wp*1.7 - uTime*vec2(.034,-.006));
      vec2 gn = nn*.6 + ((g1.xy-.5) + (g2.xy-.5))*mix(.5, .3, uStars);
      vec3 ng = normalize(vec3(gn.x*calm, 1., gn.y*calm));
      // Moonlight is broader and dimmer than sun glitter, or it reads as snow.
      float sp = pow(max(dot(ng,hv),0.), mix(340., 90., uStars)) * smoothstep(.45, .75, vnoise(p*1.7 + uTime*.12)*.6 + g1.w*.5) * mix(1., .13, uStars);
      col += uSunCol * min(uSunI*sp*.9, 1.5);
      // Surf: a ragged edge where the sea meets land, plus thin lines rolling in.
      float ns = fbm2(p*2.6 + uTime*.05), fine = vnoise(p*17. + uTime*.25);
      float edge = smoothstep(.085+.05*sin(uTime*.7+ns*7.), .0, dep - (ns-.5)*.09);
      float phase = dep*9. - uTime*.55 + ns*2.6;
      float roll = smoothstep(.80, .99, sin(phase)) * smoothstep(.62, .08, dep) * smoothstep(.38,.62, fbm2(p*3.7+3.+uTime*.03));
      float foam = clamp(edge*(.45+.75*fine) + roll*(.18+.55*fine), 0., 1.) * inside;
      vec3 fcol = (uLow*.35 + vec3(.65)) * mix(.32, 1., clamp(uSunI*.3,0.,1.));
      col = mix(col, fcol, foam*.88);
      float alpha = clamp(max(absorb*.96 + .1, fres), 0., 1.) * smoothstep(0., .02, dep + foam*.02);
      alpha = max(alpha, foam*.9);
      // Melt into the sky at the horizon.
      float haze = 1.-exp(-pow(max(dist-16.,0.)*.021, 1.6));
      col = mix(col, skyBase(normalize(vec3(-v.x,.02,-v.z))), haze); alpha = max(alpha, haze);
      gl_FragColor = vec4(col, alpha);
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(78, 64).rotateX(-Math.PI / 2), m);
  mesh.position.y = WATER_Y; mesh.renderOrder = 2;
  return mesh;
}

/** Stone footing under the board, the pier, and shoreline rocks. */
export function makeWorks(): THREE.Mesh {
  const k = new Kit();
  const stone = { c: '#b3a68f', kind: BLOCKS, ao: 0.55 };
  k.box(7.5, 0.6, 7.5, 0, -0.62, 0, stone, 0.03);
  // Pier on the west side.
  const wood = { c: '#9a7a55', kind: PLANKS, ao: 0.8 };
  k.box(2.5, 0.05, 0.42, -5.55, -0.33, 1.1, wood, 0.008); k.box(0.42, 0.05, 1.3, -6.6, -0.33, 1.1, wood, 0.008);
  const posts = new Kit();
  // Posts stop just under the surface: drawn to the seabed, they and their shadows make a lattice in the clear water.
  const post = (x: number, z: number, top: number) => { const y = Math.max(landHeight(x, z) - 0.1, WATER_Y - 0.22); posts.cyl(0.032, 0.03, top - y, x, y, z, { c: '#6f5539' }, 7); };
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) post(-4.6 - i * 0.42, 1.1 + s * 0.22, -0.2);
  for (const z of [0.5, 1.7]) for (const x of [-6.78, -6.42]) post(x, z, -0.15);
  const rockG = [0, 1, 2].map((s) => {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, detail.k < 1 ? 3 : 5).deleteAttribute('normal').deleteAttribute('uv')), P = g.getAttribute('position');
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const f = 0.62 + 0.75 * fbm(x * 1.3 + s * 9 + z, y * 1.3 + z * 0.8 + s * 3, 3);
      const c = 1 - 0.13 * Math.abs(Math.sin((x * 1.3 + y * 2.1 + z + s) * 4.2)) - 0.1 * noise2(x * 6 + s, y * 6 + z * 5); P.setXYZ(i, x * f * c, y * f * c * 0.82, z * f * c);
    }
    g.computeVertexNormals(); return g;
  });
  let n = 0;
  for (let i = 0; i < 900 && n < 74; i++) {
    const a = noise2(i * 3.7, 1.3) * 6.283 * 3, r = 4.6 + noise2(i * 1.9, 8.1) * 5.4, x = Math.cos(a) * r, z = Math.sin(a) * r, h = landHeight(x, z) - WATER_Y;
    if (h < -0.22 || h > 0.12 || (Math.abs(x + 5.5) < 1.6 && Math.abs(z - 1.1) < 1)) continue;
    n++;
    const s = 0.06 + 0.2 * noise2(i * 7.7, 2) ** 2;
    k.pushM(new THREE.Matrix4().compose(new THREE.Vector3(x, h + WATER_Y + s * 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, i, 0.15)), new THREE.Vector3(s * 1.2, s, s)));
    k.add(rockG[n % 3], { c: ['#8d857a', '#a1968a', '#7b746c'][n % 3], rough: 0.9 }); k.pop();
  }
  const works = kitMesh(k), pm = kitMesh(posts); pm.castShadow = false; works.add(pm); return works;
}
