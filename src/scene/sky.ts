import * as THREE from 'three';
import { NOISE_GLSL } from './noise.ts';
import { shared } from './kit.ts';

interface Key { t: number; top: string; mid: string; low: string; sun: string; sunI: number; amb: string; ground: string; ambI: number; exp: number; night: number; water: string; shallow: string }
/** One day, dawn to midnight. t is the fraction of the game elapsed. */
const KEYS: Key[] = [
  { t: 0.00, top: '#5a8ccc', mid: '#efc9b4', low: '#ffdcae', sun: '#ffc48e', sunI: 3.7, amb: '#d3daf4', ground: '#a89680', ambI: 1.25, exp: 1.1, night: 0.12, water: '#1c5a78', shallow: '#58b0ae' },
  { t: 0.14, top: '#3f82cc', mid: '#a9d0e8', low: '#fbe6c6', sun: '#ffe0b0', sunI: 3.5, amb: '#c4dcf6', ground: '#a09070', ambI: 0.8, exp: 1.0, night: 0, water: '#12608a', shallow: '#4fc0bd' },
  { t: 0.38, top: '#2f7fd4', mid: '#8cc6ee', low: '#dff0f4', sun: '#fff1d6', sunI: 3.9, amb: '#c8e2fa', ground: '#a89a78', ambI: 0.85, exp: 0.98, night: 0, water: '#0f6796', shallow: '#4ccac4' },
  { t: 0.58, top: '#3a7cc4', mid: '#b6cfe0', low: '#ffe2b0', sun: '#ffd592', sunI: 3.7, amb: '#c6d6ee', ground: '#a88a66', ambI: 0.78, exp: 1.0, night: 0, water: '#14608a', shallow: '#50bdb6' },
  { t: 0.70, top: '#46609e', mid: '#e59a80', low: '#ffb35e', sun: '#ff9348', sunI: 3.2, amb: '#b4b6dc', ground: '#8c6654', ambI: 0.7, exp: 1.05, night: 0.32, water: '#23507a', shallow: '#5e9fa6' },
  { t: 0.78, top: '#2f3f7c', mid: '#8a5f92', low: '#e8806a', sun: '#ff7a4e', sunI: 0.9, amb: '#94a0dc', ground: '#5c4a5a', ambI: 0.8, exp: 1.15, night: 0.75, water: '#1c3a66', shallow: '#3f7890' },
  { t: 0.86, top: '#131f4c', mid: '#33427e', low: '#5c5a90', sun: '#9fb8ff', sunI: 1.5, amb: '#8c9fe6', ground: '#444a70', ambI: 1.15, exp: 1.25, night: 1, water: '#10264c', shallow: '#2a5674' },
  { t: 1.00, top: '#0b1434', mid: '#1f2f62', low: '#3a4a80', sun: '#a9c2ff', sunI: 1.95, amb: '#8298e8', ground: '#40486c', ambI: 1.15, exp: 1.3, night: 1, water: '#0b1f42', shallow: '#234c6c' },
];
const C = (s: string) => new THREE.Color(s);

export interface DayState { sunDir: THREE.Vector3; sun: THREE.Color; sunI: number; amb: THREE.Color; ground: THREE.Color; ambI: number; exp: number; night: number }

export const skyUniforms = {
  uTop: { value: C('#fff') }, uMid: { value: C('#fff') }, uLow: { value: C('#fff') }, uSunCol: { value: C('#fff') },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uWater: { value: C('#fff') }, uShallow: { value: C('#fff') }, uStars: { value: 0 }, uSunI: { value: 1 },
};
export const SKY_GLSL = /* glsl */ `
uniform vec3 uTop, uMid, uLow, uSunCol, uSunDir; uniform float uStars, uSunI;
vec3 skyBase(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 c = mix(uLow, uMid, smoothstep(0., .22, h)); c = mix(c, uTop, smoothstep(.12, .85, h));
  float s = max(dot(d, uSunDir), 0.);
  c += uSunCol * (pow(s, 8.)*.18 + pow(s, 64.)*.35) * min(uSunI*.4, 1.2);
  return c;
}`;

export function dayAt(t: number): DayState {
  t = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1], raw = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))), k = raw * raw * (3 - 2 * raw);
  const mix = (x: string, y: string) => C(x).lerp(C(y), k), num = (x: number, y: number) => x + (y - x) * k;
  const u = skyUniforms;
  u.uTop.value.copy(mix(a.top, b.top)); u.uMid.value.copy(mix(a.mid, b.mid)); u.uLow.value.copy(mix(a.low, b.low));
  u.uWater.value.copy(mix(a.water, b.water)); u.uShallow.value.copy(mix(a.shallow, b.shallow));
  // The sun crosses from east to west; after dusk the same light becomes the moon, swapping while it is dim.
  const SWAP = 0.815, dir = new THREE.Vector3();
  if (t < SWAP) {
    const f = t / 0.8, az = -0.25 + f * Math.PI * 0.98, el = 0.46 + Math.sin(Math.min(1, f) * Math.PI) * 0.56;
    dir.set(Math.cos(az) * Math.cos(el), Math.sin(el), -0.35 * Math.cos(el) + 0.62 * Math.sin(Math.min(1, f) * Math.PI) * Math.cos(el));
  } else {
    const f = (t - SWAP) / (1 - SWAP);
    dir.set(0.75 - 0.35 * f, 0.75 + 0.25 * f, -0.42);
  }
  dir.normalize();
  const dip = 1 - Math.exp(-(((t - SWAP) / 0.018) ** 2));
  const sun = mix(a.sun, b.sun), sunI = num(a.sunI, b.sunI) * dip;
  u.uSunDir.value.copy(dir); u.uSunCol.value.copy(sun); u.uSunI.value = sunI;
  const night = num(a.night, b.night);
  u.uStars.value = Math.max(0, (night - 0.7) / 0.3);
  shared.uNight.value = night;
  return { sunDir: dir, sun, sunI, amb: mix(a.amb, b.amb), ground: mix(a.ground, b.ground), ambI: num(a.ambI, b.ambI), exp: num(a.exp, b.exp), night };
}

export function makeSky(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...skyUniforms, uTime: shared.uTime },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uTime; ${NOISE_GLSL} ${SKY_GLSL}
    void main(){
      vec3 d = normalize(vD); vec3 c = skyBase(d);
      if (d.y > 0.) {
        // Clouds on a flat layer, lit from the sun side.
        vec2 p = d.xz/(d.y+.12)*1.1 + uTime*.004;
        float n = fbm2(p*1.3), n2 = fbm2(p*1.3 + uSunDir.xz*.18);
        float dens = smoothstep(.52, .78, n) * smoothstep(.0, .12, d.y);
        vec3 lit = mix(mix(uMid, uTop, .35), uSunCol*1.05 + uLow*.15, clamp(.55+(n-n2)*4., 0., 1.));
        lit = mix(lit*(.5+.5*min(uSunI*.4,1.)), uMid*1.15, uStars*.85);
        c = mix(c, lit, dens*.8);
        vec2 g = d.xz/(1.+d.y)*90.; vec2 id = floor(g); float r = h21(id);
        float st = smoothstep(.12, .0, length(fract(g)-.5-.3*(vec2(h21(id+1.),h21(id+2.))-.5))) * step(.955, r);
        c += st * uStars * (1.-dens) * (.5+.5*sin(uTime*2.+r*600.)) * vec3(.9,.95,1.2) * 1.4;
      }
      float s = dot(d, uSunDir);
      c += uSunCol * smoothstep(.9988, .9993, s) * mix(9., 2.2, uStars);
      gl_FragColor = vec4(c, 1.);
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 32), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
