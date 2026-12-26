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
  const P = g.getAttribute('position');
  for (let i = 0; i < P.count; i++) P.setY(i, landHeight(P.getX(i), P.getZ(i)));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vNo;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW = (modelMatrix*vec4(transformed,1.)).xyz; vNo = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vNo; uniform float uTime; ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { // Everything is decided per pixel from height and slope, so edges stay as crisp as the brickwork beside them.
        // Mid detail is sampled from three sides, so it does not smear down the banks.
        float e = vW.y - (${WATER_Y.toFixed(2)}); vec2 q = vW.xz; vec3 N = normalize(vNo), tw = pow(abs(N), vec3(4.)); tw /= tw.x+tw.y+tw.z;
        float n = fbm2(q*1.5+3.), mid = fbm2(q*6.)*tw.y + (tw.y < .97 ? fbm2(vW.zy*6.+4.)*tw.x + fbm2(vW.xy*6.+9.)*tw.z : 0.), fine = vnoise(q*44.), grit = vnoise(q*95.), up = N.y;
        vec3 sand = mix(vec3(0.7157,0.5457,0.2831), vec3(0.8632,0.7157,0.4233), mid) * (.86+.16*fine+.1*grit);
        sand *= 1. - .30*smoothstep(.76,.86, vnoise(q*27.)*.7+fine*.3);           // pebbles
        sand *= 1. - .34*smoothstep(.035,.0, abs(e-.075-(n-.5)*.06))*smoothstep(.42,.6,mid); // strand line
        vec3 bed = vec3(0.5841,0.4851,0.2542) * (.8+.3*mid);
        vec3 col = mix(bed, vec3(0.3864,0.2623,0.1170)*(.85+.25*mid), smoothstep(-.12,-.01,e));
        col = mix(col, sand, smoothstep(.015,.05, e+(mid-.5)*.05));
        float strata = fbm2(vec2(q.x*1.3+q.y, vW.y*15.)), crack = smoothstep(.0,.10,abs(fbm2(q*3.3+8.)-.5));
        vec3 stone = mix(vec3(0.1529,0.1301,0.1046), vec3(0.4020,0.3467,0.2705), strata) * (.62+.38*crack) * (.84+.3*mid+.12*grit);
        float g = smoothstep(-.012,.03, e-.2+(n-.5)*.2+(mid-.5)*.13+(fine-.5)*.06);
        vec3 turf = mix(vec3(0.2270,0.3968,0.0723), vec3(0.0931,0.2122,0.0452), smoothstep(.35,.7,fbm2(vW.xz*.8+4.))) * (.62+.4*mid+.36*fine);
        col = mix(col, turf, g);
        col = mix(col, stone, smoothstep(.0,.10, .80-up+(mid-.5)*.16)*smoothstep(.02,.12,e));
        // Weed and stones on the shallow floor.
        col *= 1. - .62*smoothstep(.50,.60, fbm2(vW.xz*1.55+21.)*.75+mid*.25)*smoothstep(-.07,-.2,e);
        diffuseColor.rgb *= col;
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
  // Doubled in size with every rock pressed in, so surf breaks around the rocks too.
  const T = S * 2, D = new Float32Array(T * T), at = (i: number, j: number) => d[Math.min(S - 1, Math.max(0, j)) * S + Math.min(S - 1, Math.max(0, i))];
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const u = (i - 0.5) / 2, v = (j - 0.5) / 2, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b; D[j * T + i] = (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g; }
  for (const [x, z, s] of rockSpots()) {
    const R = s * 1.15, c = (v: number) => ((v / HALF + 1) / 2) * T, w = Math.ceil((R / HALF / 2) * T) + 1;
    for (let j = Math.floor(c(z)) - w; j <= c(z) + w; j++) for (let i = Math.floor(c(x)) - w; i <= c(x) + w; i++) if (i >= 0 && j >= 0 && i < T && j < T) { const X = ((i + 0.5) / T * 2 - 1) * HALF - x, Z = ((j + 0.5) / T * 2 - 1) * HALF - z, q = Math.hypot(X, Z) / R; if (q < 1.25) D[j * T + i] = Math.max(D[j * T + i], WATER_Y + (0.92 - q) * 0.4); }
  }
  // Half floats so linear filtering works everywhere, phones included.
  const half = new Uint16Array(T * T); for (let i = 0; i < D.length; i++) half[i] = THREE.DataUtils.toHalfFloat(D[i]);
  const bed = new THREE.DataTexture(half, T, T, THREE.RedFormat, THREE.HalfFloatType);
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
      // The drop-off is broken by bars and pools at two scales, or the shallows look airbrushed.
      float n1 = fbm2(p*.95+7.), n2 = fbm2(p*3.6+1.7);
      float dc = max(0., dep*2.1 + ((n1-.5)*1.5 + (n2-.5)*.7)*smoothstep(.05,.45,dep));
      float absorb = 1.-exp(-dc*1.7);
      vec3 body = mix(uShallow, uWater, smoothstep(.25, 1.35, dc + (c.w-.5)*.3 + (a.w-.5)*.25));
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

/** Where the shoreline rocks stand: x, z, size, height above the water, number. None sit wholly under the surface. */
function rockSpots(): [number, number, number, number, number][] {
  const out: [number, number, number, number, number][] = [];
  for (let i = 0; i < 1100 && out.length < 70; i++) {
    const a = noise2(i * 3.7, 1.3) * 6.283 * 3, r = 4.6 + noise2(i * 1.9, 8.1) * 5.4, x = Math.cos(a) * r, z = Math.sin(a) * r, h = landHeight(x, z) - WATER_Y, s = 0.06 + 0.2 * noise2(i * 7.7, 2) ** 2;
    if (h < Math.max(-0.2, -s * 0.55) || h > 0.12 || (Math.abs(x + 5.5) < 1.6 && Math.abs(z - 1.1) < 1)) continue;
    out.push([x, z, s, h, out.length]);
  }
  // A few stones give the bare islets a broken outline.
  for (const [x, z, s] of [[-3.75, -9.65, 0.3], [-3.4, -9.5, 0.2], [-4.1, -9.45, 0.17], [-3.95, -9.95, 0.22], [8.6, 4.45, 0.26], [8.9, 4.7, 0.16], [-7.55, 7.55, 0.28], [-7.25, 7.75, 0.18]]) out.push([x, z, s, Math.max(-0.05, landHeight(x, z) - WATER_Y), out.length]);
  return out;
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
  for (const [x, z, s, h, i] of rockSpots()) {
    k.pushM(new THREE.Matrix4().compose(new THREE.Vector3(x, h + WATER_Y + s * 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, i, 0.15)), new THREE.Vector3(s * 1.2, s, s)));
    k.add(rockG[i % 3], { c: ['#8d857a', '#a1968a', '#7b746c'][i % 3], rough: 0.9 }); k.pop();
  }
  const works = kitMesh(k), pm = kitMesh(posts); pm.castShadow = false; works.add(pm); return works;
}
