// Boot, menus, race flow and the frame loop.
import { THREE, U, scene, initRenderer, renderer, clamp, lerp, damp, smooth, hashStr } from './core.js';
import { setupSky, bakeClouds, setSun, skyU, dome } from './sky.js';
import { makeTextures } from './textures.js';
import { detail, buildWorld, buildMeshes, updateMeshes, streamWorld, terrainShadow, setFinish, worldParts, roadAt, resetFar, groundY } from './world.js';
import { aimGrass, buildFlora, updateFlora, Q, setSpan, nearObstacles } from './flora.js';
import { buildCar, disposeCar, carU } from './car.js';
import { CARS, BASE, carOf } from './cars.js';
import { initFx, weather, updateFx, clearFx } from './fx.js';
import { setupPost, shadows, mirror, frameRender, runProbe, probe, P, resetHistory, warm } from './post.js';
import { S, input, resetCar, step, poseCar, chase, trails, autopilot, sunAt, dayEl, rescue, surfY } from './game.js';
import { BIOMES, dayIndex, dayDate, dayKey, biomeOf } from './biomes.js';
import { setPortal, openTunnel, drawTunnel } from './tunnel.js';
import * as A from './audio.js';
import * as Bd from './board.js';
import { G, initGarage, equipped, numOf, menuBits, lead, close as closeGarage, unlockAll } from './garage.js';

const $ = i => document.getElementById(i), qs = new URLSearchParams(location.search), DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const cam = new THREE.PerspectiveCamera(56, 1, .28, 26000), vel = new THREE.Vector3(), fwd = new THREE.Vector3();
let biome, day, C, state = 'load', last = 0, acc = 0, cd = 0, infinite = false, key = '', auto = false, ghost = null, ghostMesh, menuT = 0, endT = 0, sunFrame = 0, manual = false, playing = 0;
const TARGET = { mesa: 5300, boreal: 5750, salar: 5700, basalt: 5750, dunes: 5450, taiga: 4950, maple: 5250, lava: 5450, savanna: 5850, karst: 5150, moor: 5850, glacier: 5000, sonora: 5500, turbines: 5750, metro: 6000, port: 5700, old: 4900 }, LEG = 1750;
let leg = null, bag = [], tun = null; // Infinity: { base, n }; tunnel run
const fmt = ms => { ms = Math.round(ms); const m = Math.floor(ms / 6e4), s = Math.floor(ms / 1000) % 60; return `${m}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };
const dist = m => m >= 1e4 ? (m / 1000).toFixed(1) + ' km' : Math.round(m).toLocaleString('en') + ' m';
function setCar(id, num) { const D = carOf(id), n = D === BASE ? '14' : String(num ?? 1); if (C && C.key === D.id + n) return; if (C) disposeCar(C); C = buildCar(D === BASE ? undefined : D, n); C.key = D.id + n; }
const show = (i, v) => $(i).hidden = !v;

// ---------- quality ----------
const TIERS = [{ px: .8e6, ms: 2, sh: 2048, vol: false, mirror: .35, dens: .55 }, { px: 1.35e6, ms: 4, sh: 2048, vol: true, mirror: .45, dens: .8 }, { px: 2.3e6, ms: 4, sh: 4096, vol: true, mirror: .55, dens: 1 }, { px: 5.5e6, ms: 4, sh: 4096, vol: true, mirror: .7, dens: 1.1 }];
const QN = ['low', 'medium', 'high', 'ultra']; let qset = Bd.LS.get('q', 'auto'), tier = qset === 'auto' ? (matchMedia('(pointer:coarse)').matches ? 1 : 2) : +qset;
function size() { const w = innerWidth, h = innerHeight, t = TIERS[tier]; const r = Math.min(devicePixelRatio || 1, 2, Math.sqrt(t.px * res / (w * h))); renderer.setPixelRatio(1); renderer.setSize(Math.round(w * r), Math.round(h * r), false); cam.aspect = w / h; cam.updateProjectionMatrix(); setupPost(w * r, h * r, t); Q.dens = t.dens; detail(tier > 1 ? 192 : 128); }
const tick = (() => { let t = 0; return async () => { if (performance.now() - t > 24) { await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); t = performance.now(); } }; })();
const prog = (a, b, m) => async k => { $('loadbar').style.width = (a + (b - a) * k) * 100 + '%'; if (m) $('loadmsg').textContent = m; await tick(); };

async function loadPlace(b, seed, first, hold) {
  biome = b; if (!hold) { state = 'load'; $('load').classList.remove('out'); $('load').classList.toggle('soft', !first); } setPortal(0); clearFx(); const o = first ? .25 : 0, sp = 1 - o, p = (a, z, m) => prog(o + a * sp, o + z * sp, m);
  U.uFog.value.set(b.sky.fog[0], b.sky.fog[1], 0, 1); U.uFogTint.value.fromArray(b.sky.tint ?? [1, 1, 1]); U.uWind.value.fromArray(b.wind); U.uMirrorOn.value = b.mirror ? 1 : 0; const t = b.twist.clouds; U.uCloudSh.value.set(t ?? 0, .26, .2, .0135);
  setupSky(b, seed); await p(0, .02, 'Shaping the land')(1); await buildWorld(b, seed, p(.02, .4, 'Shaping the land')); resetFar(); buildMeshes(b); await p(.4, .42, 'Gathering clouds')(1); await bakeClouds(p(.42, .7, 'Gathering clouds'));
  setSpan(0, infinite ? LEG : TARGET[b.id], leg ? leg.base : 0); await p(.7, .72, 'Planting')(1); await buildFlora(b, seed, tick); weather(b); A.setKey(b.key); carU.uDustC.value.set(...(b.dust ?? b.ground.avg)).multiplyScalar(.7); if (hold) { await tick(); await warm(cam); await hold(); } toStart(); setFinish(infinite ? -1e6 : TARGET[b.id]); if (infinite) setPortal(LEG, b.road.w);
  updateFlora(cam.position, true); await p(.72, .9, 'Waiting for the sun')(1); resetHistory(); for (let i = 0; i < 3; i++) { frame(1 / 60, true); await tick(); } $('loadbar').style.width = '100%';
}
function toStart() { resetCar(biome, infinite, TARGET[biome.id]); S.mode = 'menu'; for (let i = 0; i < 60; i++) step(1 / 120, false); S.charge = .65; clearFx(); chase(cam, .016, true); sunFrame = 0; ghost = null; if (ghostMesh) ghostMesh.visible = false; }

// ---------- frame ----------
function garCam(dt) { menuT += dt; if (!G.drag && G.spin) G.yaw += dt * .16; const nar = innerWidth / innerHeight < 1.1, a = S.yaw + G.yaw, ar = innerWidth / innerHeight, r = nar ? 7.6 : lerp(6.9, 5.5, clamp((ar - 1.1) / .7)), cp = Math.cos(G.pitch), rx = Math.cos(a), rz = -Math.sin(a), k = nar ? 0 : lerp(.5, .85, clamp((ar - 1.1) / .7)); cam.position.set(S.x + Math.sin(a) * r * cp, S.y + .5 + Math.sin(G.pitch) * r, S.z + Math.cos(a) * r * cp); const g = surfY(cam.position.x, cam.position.z) + .35; if (cam.position.y < g) cam.position.y = g; cam.up.set(0, 1, 0); cam.lookAt(S.x - rx * k, S.y + (nar ? .1 : .36), S.z - rz * k); cam.fov = 44; cam.updateProjectionMatrix(); }
function menuCam(dt) { if (G.open) return garCam(dt); menuT += dt; const w = innerWidth / innerHeight, a = S.yaw + 2.62 + .32 * Math.sin(menuT * .07 + .4), r = 5.6 + .35 * Math.sin(menuT * .11), k = w > 1.2 ? 1 : .0; cam.position.set(S.x + Math.sin(a) * r, S.y + 1.02 + .1 * Math.sin(menuT * .09), S.z + Math.cos(a) * r); const g = surfY(cam.position.x, cam.position.z) + .5; if (cam.position.y < g) cam.position.y = g; const rx = Math.cos(a), rz = -Math.sin(a); cam.up.set(0, 1, 0); cam.lookAt(S.x - rx * .85 * k, S.y + (k ? .62 : 1.0), S.z - rz * -1 * 0 - rz * .85 * k); cam.fov = k ? 48 : 60; cam.updateProjectionMatrix(); }
let fc = 0;
export function frame(dt, force) {
  fc++; if (state === 'menu' || state === 'load') { S.el = biome.sky.el0 * .55; if (!auto) menuCam(dt); } poseCar(C, dt); U.uTime.value += dt; U.uCam.value.copy(cam.position); cam.getWorldDirection(fwd);
  U.uFog.value.z = lerp(U.uFog.value.z, S.y - 2, force ? 1 : .01); renderer.info.reset();
  setSun(S.el); U.uHead.value = smooth(1.6, -.6, S.el); P.uShaft.value = biome.sky.shaft ?? 1; P.uSpeed.value = damp(P.uSpeed.value, S.boost ? 1 : clamp(S.v / 90) * .4, 5, dt); P.uExp.value = lerp(1, .82, smooth(2, -1, S.el)) * (biome.exp ?? 1);
  if ((fc & 1) || force) terrainShadow(); streamWorld(S.z); updateFlora(cam.position, force, fwd); updateMeshes(cam.position); fwd.y = 0; fwd.normalize(); aimGrass(fwd.z, fwd.x); shadows(cam.position, fwd); runProbe(force || manual); S.sun = probe.sun; if (biome.mirror) { const w = worldParts(); mirror(cam, biome.my, [w.water, w.road, dome.nope].filter(Boolean)); }
  updateFx(dt, vel.set(S.vx, 0, S.vz)); eye = damp(eye, probe.eye, 14, dt); frameRender(cam, dt, { sunVis: eye * smooth(-.4, .3, S.el), cut: force });
}
let eye = 1, res = 1, slow = 0, fn = 0, ft = 0;
function loop(t) {
  requestAnimationFrame(loop); if (manual || state === 'load' || state === 'pause') { last = t; return; } let dt = Math.min((t - last) / 1000, .1); last = t; if (dt <= 0) return; tickGame(dt);
  if (qset === 'auto' && state !== 'load' && dt < .09) { ft += dt; if (++fn === 45) { const a = ft / 45; if (a > 1 / 54 && (tier > 0 || res > .8)) { if (++slow > 1) { if (res > .7) res *= .82; else { tier--; res = 1; } size(); slow = 0; } } else slow = 0; fn = ft = 0; } }
}
// One endless drive: a shuffled run through every place, joined by tunnels.
const nextPlace = () => { if (!bag.length) { bag = [...BIOMES]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag.at(-1) === biome) bag.unshift(bag.pop()); } return bag.pop(); };
function enterTunnel() {
  const keep = { v: Math.max(S.v, 30), ch: S.charge, day: S.day, hits: S.hits, best: S.best, t: S.t, cam: S.cam, ph: S.ph, dirt: S.dirt }; leg.base += S.s - 18; leg.n++; state = 'tunnel'; openTunnel(biome.road.w); clearFx();
  tun = { t: 0, exit: 1e9, v: keep.v, first: true, w: biome.road.w }; Object.assign(S, { x: clamp(-S.lat, -4, 4), z: 0, y: 0, yaw: 0, pitch: 0, roll: 0, vx: 0, vz: keep.v, boost: false, brk: 0, off: false, slip: 0, air: false }); const T = tun, b = nextPlace();
  loadPlace(b, Math.random() * 2 ** 32 >>> 0, false, () => new Promise(r => { T.go = r; T.ready = true; })).then(() => {
    Object.assign(S, { charge: keep.ch, hits: keep.hits, best: keep.best, t: keep.t, cam: keep.cam, ph: keep.ph, dirt: keep.dirt, base: leg.base, day: keep.day, el: dayEl(keep.day, b), vx: Math.sin(S.yaw) * keep.v, vz: Math.cos(S.yaw) * keep.v, v: keep.v, mode: 'race' }); tun = null; P.uFlash.value = 1; chase(cam, .016, true); state = 'race'; last = performance.now(); acc = 0; flash(b.name, b.twist.name + ': ' + b.twist.text); if (document.hidden && !manual) pause(true);
  }).catch(e => { console.error(e); tun = null; toMenu(); });
}
function tunnelTick(dt) {
  const T = tun; if (!T || T.over) return; T.t += dt; if (T.ready && T.t > 2.6 && T.exit > 1e8) T.exit = Math.max(T.v * 1.5, 70); if (T.exit < 1e8) { T.exit -= T.v * dt; if (T.exit < 4) { T.over = true; P.uFlash.value = 1; T.go(); return; } }
  T.v = damp(T.v, 62, .5, dt); const st = clamp(input.r - input.l + input.ax, -1, 1); S.steer = damp(S.steer, auto ? 0 : st, 6, dt); S.x = clamp(S.x - S.steer * 9 * dt, -T.w + 1.2, T.w - 1.2); S.yaw = damp(S.yaw, -S.steer * .09, 8, dt); S.z += T.v * dt; S.v = T.v; S.spin += T.v / .335 * dt; S.ph += dt; S.by = .006 * Math.sin(S.ph * 31); S.br = damp(S.br, -S.steer * .02, 8, dt); S.bp = 0; poseCar(C, dt); carU.uSun.value = 0; U.uTime.value += dt;
  const ck = S.cam === 1; cam.up.set(0, 1, 0); cam.position.set(S.x * (ck ? 1 : .94), ck ? 1.16 : 1.68, S.z + (ck ? .55 : -6.1)); cam.lookAt(S.x * (ck ? 1 : .9) + Math.sin(S.yaw) * 4, ck ? 1.1 : 1.0, S.z + 7); cam.fov = damp(cam.fov, 71, 3, dt); cam.updateProjectionMatrix();
  P.uSpeed.value = .5; P.uExp.value = 1; P.uFlash.value = Math.max(P.uFlash.value * Math.exp(-6 * dt), T.exit < 1e8 ? smooth(60, 4, T.exit) * .85 : 0); drawTunnel(cam, dt, C.car, S, T.exit, T.first); T.first = false; A.audioFrame({ v: S.v, throttle: .8, active: true, off: false, slip: 0, boost: false, air: false, menu: false, dusk: .8 });
  setT('kmh', String(Math.round(S.v * 3.6))); setT('chl', 'Tunnel: the sun waits'); $('hud').classList.remove('lit', 'low', 'boost');
}
function tickGame(dt) {
  if (state === 'tunnel') { pads(); tunnelTick(dt); return; } if (P.uFlash.value > .002) P.uFlash.value *= Math.exp(-2.6 * dt); else P.uFlash.value = 0;
  pads(); acc += dt; const live = state === 'race'; if (state === 'race' || state === 'end') { let n = 0; while (acc >= 1 / 120 && n++ < 14) { if (auto && n % 3 === 1) autopilot(); step(1 / 120, live); acc -= 1 / 120; if (live && S.inf && S.s > LEG + 34) { enterTunnel(); return; } if (live && (S.inf ? S.day > .9 && S.el < -.9 : S.s >= S.len)) { finish(); break; } } trails(dt); } else acc = 0;
  if (state === 'count') { cd -= dt; const n = Math.ceil(cd); if (n !== cdn) { cdn = n; if (n > 0) { flash(String(n)); A.beep(440); } else { flash('Go'); A.beep(880, .4); state = 'race'; S.mode = 'race'; } } chase(cam, dt); } else if (state === 'race') chase(cam, dt); else if (state === 'end') endCam(dt);
  drawGhost(); A.audioFrame({ v: S.v, throttle: S.thr, active: state === 'race' || state === 'count' || (state === 'end' && S.v > 1), off: S.off, slip: S.slip, boost: S.boost, air: S.air, menu: state === 'menu', dusk: smooth(5, 0, S.el) }); frame(dt); if (state === 'race' || state === 'count') hud(dt);
}
let cdn = 9; function endCam(dt) { endT += dt; const a = S.yaw + Math.PI + .5 + endT * .16, r = 6.2; const k = Math.min(1, dt * 2.5); const x = S.x + Math.sin(a) * r, z = S.z + Math.cos(a) * r; cam.position.lerp(vel.set(x, Math.max(surfY(x, z) + .7, S.y + 1.25), z), k); cam.lookAt(S.x, S.y + .7, S.z); cam.fov = damp(cam.fov, 50, 2, dt); cam.updateProjectionMatrix(); }

// ---------- HUD ----------
let msgT; function flash(m, sub) { const e = $('msg'); e.textContent = m; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => e.classList.remove('on'), sub ? 2200 : 700); }
let hc = {}; const setT = (i, v) => { if (hc[i] !== v) { hc[i] = v; $(i).textContent = v; } };
function hud() {
  setT('kmh', String(Math.round(S.v * 3.6))); const h = $('hud'); $('chf').style.transform = `scaleX(${S.charge.toFixed(3)})`; h.classList.toggle('lit', S.lit > .5); h.classList.toggle('low', S.charge < .15); h.classList.toggle('boost', S.boost); setT('chl', S.boost ? 'Boosting' : S.charge < .01 ? 'Empty: find sun' : S.gust > .5 ? 'Crosswind' : S.lit > .5 ? 'Charging' : S.lit > .08 ? 'Patchy light' : 'In shadow');
  setT('clock', S.inf ? dist(S.best) : fmt(S.t * 1000).slice(0, -2)); const u = clamp(1 - (S.el + .5) / (biome.sky.el0 + .5), 0, 1.04), q = S.inf ? S.day : .5 + .5 * u, x = (1 - q) ** 2 * 10 + 2 * q * (1 - q) * 150 + q * q * 290, y = (1 - q) ** 2 * 54 - 2 * q * (1 - q) * 26 + q * q * 54; $('sundot').setAttribute('cx', x.toFixed(1)); $('sundot').setAttribute('cy', y.toFixed(1)); $('pf').style.bottom = S.inf ? '0' : clamp(S.s / S.len) * 100 + '%';
}
function drawGhost() { if (!ghost || !ghostMesh) return; const f = S.t * 4, i = Math.floor(f), a = ghost[i], b = ghost[i + 1]; const on = state === 'race' && a && b; ghostMesh.visible = !!on; $('gp').hidden = !on; if (!on) return; const k = f - i, x = lerp(a[0], b[0], k), z = lerp(a[1], b[1], k), y = a[2] + Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2])) * k; ghostMesh.position.set(x, surfY(x, z), z); ghostMesh.rotation.y = y; ghostMesh.visible = Math.hypot(x - S.x, z - S.z) > 4; $('gp').style.bottom = clamp(roadAt(z).s / S.len) * 100 + '%'; }
function makeGhost() { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCam: U.uCam }, vertexShader: 'varying vec3 n,p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'varying vec3 n,p;uniform vec3 uCam;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(uCam-p))),2.2);gl_FragColor=vec4(vec3(.25,.6,1.)*(f*2.2+.05)*smoothstep(4.,14.,distance(uCam,p)),1.);}' }); ghostMesh = new THREE.Group(); for (const c of C.body.children.slice(0, 1).concat(C.body.children[4])) { const q = new THREE.Mesh(c.geometry.clone(), m); q.renderOrder = 7; q.frustumCulled = false; ghostMesh.add(q); } ghostMesh.visible = false; scene.add(ghostMesh); }

// ---------- flow ----------
async function start(inf, b) {
  A.startAudio(); infinite = inf; leg = inf ? { base: 0, n: 0 } : null; if (inf) { bag = []; b = nextPlace(); } key = inf ? 'inf_all' : dayKey(day); show('menu', 0); show('pick', 0); show('end', 0); document.body.classList.remove('menu');
  if (biome !== b || inf || loadedKey !== key || S.z > 400) { await new Promise(r => setTimeout(r, 30)); await loadPlace(b, inf ? Math.random() * 2 ** 32 >>> 0 : seedOf(key)); loadedKey = key; $('load').classList.add('out'); } else toStart();
  chase(cam, .016, true); resetHistory(); hc = {}; show('hud', 1); $('hud').classList.toggle('inf', inf); $('gp').hidden = true; state = 'count'; cd = 3.4; cdn = 9; S.mode = 'race'; last = performance.now(); setTimeout(() => state === 'race' && flash(inf ? biome.name : biome.twist.name, inf ? biome.twist.name + ': ' + biome.twist.text : biome.twist.text), 5000);
  if (!inf) { const top = rows0[0]; Bd.ghostOf(top && !top.me ? top.id : null, key).then(g => { ghost = g ? Bd.unpackGhost(g.g) : null; }); }
}
let loadedKey = '', rows0 = []; const seedOf = k => hashStr('longshadow/' + k);
function finish() {
  state = 'end'; endT = 0; const v = S.inf ? S.best : S.t * 1000, r = Math.round(v); show('hud', 0); $('eTop').textContent = S.inf ? `The sun went down in ${biome.name}, place ${leg.n + 1} of the run` : `${biome.name}, day ${day + 1}`; $('eTime').textContent = S.inf ? dist(r) : fmt(r); $('eSub').textContent = S.inf ? 'Saving your distance' : 'Saving your time'; $('eRows').replaceChildren(); setTimeout(() => show('end', 1), 900); A.beep(660, .3); setTimeout(() => A.beep(990, .5), 160);
  $('ePrize').textContent = ''; if (auto) return; if (!S.inf) Bd.LS.set('inf', 1); watch(key, $('eRows')); Bd.submit(key, r, S.inf ? null : Bd.packGhost(S.rec)).then(o => { $('eSub').textContent = (o.best ? 'Your best so far. ' : `Your best is ${S.inf ? dist(Bd.localBest(key)) : fmt(Bd.localBest(key))}. `) + (o.saved ? 'It’s on the leaderboard.' : o.error ? 'The leaderboard didn’t answer, so it’s saved on this device only.' : Bd.mode === 'readonly' ? 'Saved on this device. To post times, ask the game’s owner to add you as an Editor.' : 'Saved on this device.') + (S.hits ? ` Hits: ${S.hits}.` : ' No contact.'); });
}
function menu() { state = 'menu'; S.mode = 'menu'; show('menu', 1); show('hud', 0); show('end', 0); show('pause', 0); document.body.classList.add('menu'); drawMenu(); }
async function toMenu() { infinite = false; leg = null; const b = biomeOf(day); show('pause', 0); show('end', 0); show('hud', 0); if (biome !== b || S.inf || S.z > 400) { await loadPlace(b, seedOf(dayKey(day))); loadedKey = dayKey(day); $('load').classList.add('out'); } else toStart(); menu(); }
function pause(v) { if (v && (state === 'race' || state === 'count')) { prev = state; state = 'pause'; show('pause', 1); A.pauseAudio(true); $('pGo').focus(); } else if (!v && state === 'pause') { state = prev; show('pause', 0); A.pauseAudio(false); last = performance.now(); } } let prev;

function watch(k, el) { Bd.watch(k, (rows, m) => { if (k === dayKey(day)) rows0 = rows || []; if (el.id === 'eRows') $('ePrize').textContent = lead(rows, k); const li = (c, ...t) => { const e = document.createElement('li'); if (c) e.className = c; if (t.length === 1) e.textContent = t[0]; else t.forEach(([n, x]) => { const q = document.createElement(n); q.textContent = x; e.append(q); }); return e; };
  if (!rows) { el.replaceChildren(li('e', m === 'slow' ? 'The leaderboard is taking a while. Your times are kept on this device meanwhile.' : 'The leaderboard didn’t answer. Your times are kept on this device.')); return; } if (!rows.length) { el.replaceChildren(li('e', k === 'inf_all' ? 'No runs yet. The top spot is open.' : 'No times yet. The top spot is open.')); return; }
  const f = v => k[0] === 'd' ? fmt(v) : dist(v), mi = rows.findIndex(r => r.me), out = rows.slice(0, 50).map((r, i) => li(r.me ? 'me' : '', ['i', i + 1], ['span', r.name], ['b', f(r.v)])); if (mi >= 50) out.push(li('me', ['i', mi + 1], ['span', rows[mi].name], ['b', f(rows[mi].v)])); el.replaceChildren(...out); }); }
let viewDay; const css = c => `rgb(${c.map(v => Math.round(v * 255)).join()})`;
const art = b => { const g = b.ground, s = b.sky.mieCol ?? [1, 1, 1]; return `linear-gradient(180deg,${css([.30 * s[2], .33 * s[2], .5 * s[2]])},${css([.95 * s[0], .6 * s[1], .38 * s[2]])} 56%,${css(g.R[1])} 57%,${css(g.A[2])} 74%,${css(g.A[1])})`; };
const DF = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }), DS = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
function drawMenu() {
  const b = biomeOf(day); viewDay ??= day; $('mDay').textContent = `Day ${day + 1}, ${DF.format(dayDate(day))}. ${b.place}`; $('mName').textContent = b.name; $('mTwist').replaceChildren(Object.assign(document.createElement('b'), { textContent: b.twist.name + '. ' }), b.twist.text); const pb = Bd.localBest(dayKey(day)), un = Bd.LS.get('inf', 0); $('bRace').textContent = pb ? 'Race again' : 'Race today’s track'; $('mNote').textContent = pb ? `Your best today: ${fmt(pb)}` : un ? '' : 'Finish today’s race to unlock Infinity.'; menuBits(); $('bInf').disabled = !un && !DEV; $('bInf').style.opacity = un || DEV ? 1 : .45;
  const s0 = Math.floor(day / 14) * 14; $('cal').replaceChildren(...Array.from({ length: 14 }, (_, i) => { const d = s0 + i, q = biomeOf(d), e = document.createElement('button'); e.style.background = art(q); e.className = (d > day ? 'lock ' : '') + (d === day ? 'on ' : '') + (d === viewDay && d !== day ? 'sel' : ''); const n = document.createElement('b'); n.textContent = q.name; e.append(d === day ? 'Today' : DS.format(dayDate(d)), n); e.setAttribute('aria-label', `${DS.format(dayDate(d))}, ${q.name}${d > day ? ', not open yet' : ''}`); e.onclick = () => { if (d > day) { $('mNote').textContent = `${q.name} opens ${DF.format(dayDate(d))}.`; return; } viewDay = d; drawMenu(); }; return e; }));
  $('bTitle').textContent = viewDay === day ? 'Today’s times' : `${biomeOf(viewDay).name} times`; watch(dayKey(viewDay), $('rows'));
}
Bd.onMode(m => { $('bMode').textContent = { connecting: 'Connecting', online: 'Live', readonly: 'View only', local: 'This device only' }[m]; $('bHow').hidden = m !== 'readonly'; });
function grid() { $('grid').replaceChildren(...BIOMES.map(b => { const e = document.createElement('i'); e.style.background = art(b); e.title = b.name; return e; })); watch('inf_all', $('iRows')); }
$('bRace').onclick = () => start(false, biomeOf(day)); $('bInf').onclick = () => { grid(); show('pick', 1); }; $('iGo').onclick = () => start(true); $('bHelp').onclick = () => show('help', 1); document.querySelectorAll('[data-close]').forEach(e => e.onclick = () => { e.closest('.sheet').hidden = true; if (state === 'menu') watch(dayKey(viewDay), $('rows')); });
$('eRe').onclick = () => start(S.inf, biome); $('eMenu').onclick = toMenu; $('pGo').onclick = () => pause(false); $('pRe').onclick = () => { A.pauseAudio(false); show('pause', 0); start(S.inf, biome); }; $('pMenu').onclick = () => { A.pauseAudio(false); toMenu(); }; $('bPause').onclick = () => pause(true);
let snd = Bd.LS.get('snd', true); const drawS = () => { $('bSound').textContent = snd ? 'Sound on' : 'Sound off'; $('bSound').setAttribute('aria-pressed', snd); A.setSound(snd); }; $('bSound').onclick = () => { snd = !snd; Bd.LS.set('snd', snd); A.startAudio(); drawS(); }; drawS();
const drawQ = () => $('bQual').textContent = 'Quality: ' + (qset === 'auto' ? 'auto' : QN[qset]); $('bQual').onclick = () => { qset = qset === 'auto' ? 0 : +qset === 3 ? 'auto' : +qset + 1; Bd.LS.set('q', qset); res = 1; if (qset !== 'auto') tier = qset; else tier = 2; size(); updateFlora(cam.position, true); drawQ(); }; drawQ();
$('name').value = Bd.getName(); $('name').onchange = () => { Bd.setName($('name').value.trim().slice(0, 16)); Bd.rename(); };
// ---------- input ----------
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'dn', KeyS: 'dn', Space: 'b', ShiftLeft: 'b', ShiftRight: 'b' };
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; const k = KEYS[e.code]; if (k && state !== 'menu') { input[k] = 1; e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyC') S.cam = S.cam ? 0 : 1; if (e.code === 'KeyR' && state === 'race') rescue(); if (e.code === 'Escape' || e.code === 'KeyP') { if (G.open) return closeGarage(); const o = [...document.querySelectorAll('.sheet:not([hidden])')].find(x => x.id !== 'pause'); o ? o.hidden = true : pause(state !== 'pause'); } });
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) input[k] = 0; }); addEventListener('blur', () => { for (const k of ['l', 'r', 'up', 'dn', 'b']) input[k] = 0; if (!DEV) pause(true); }); document.addEventListener('visibilitychange', () => document.hidden && !manual && pause(true));
const touches = new Map(), tset = () => { input.l = input.r = 0; for (const x of touches.values()) x < innerWidth / 2 ? input.l = 1 : input.r = 1; };
$('view').addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; input.touch = true; document.body.classList.add('touch'); touches.set(e.pointerId, e.clientX); tset(); }); addEventListener('pointermove', e => { if (touches.has(e.pointerId)) { touches.set(e.pointerId, e.clientX); tset(); } }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { touches.delete(e.pointerId); tset(); });
if (matchMedia('(pointer:coarse)').matches) { document.body.classList.add('touch'); input.touch = true; } for (const [i, k] of [['tBrake', 'dn'], ['tBoost', 'b']]) { $(i).onpointerdown = e => { input[k] = 1; e.stopPropagation(); }; for (const n of ['onpointerup', 'onpointercancel', 'onpointerleave']) $(i)[n] = () => input[k] = 0; }
let padOn = false; function pads() { const g = navigator.getGamepads && [...navigator.getGamepads()].find(Boolean); if (!g || auto) return; const x = Math.abs(g.axes[0]) > .12 ? g.axes[0] : 0, any = x || g.buttons.some(b => b.pressed); if (any) padOn = true; if (!padOn) return; input.ax = Math.sign(x) * Math.abs(x) ** 1.4; input.up = g.buttons[7]?.value || 0; input.dn = g.buttons[6]?.value || 0; input.b = g.buttons[0]?.pressed || g.buttons[5]?.pressed ? 1 : 0; if (!any) padOn = false; }
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { size(); if (state === 'pause' || manual) frame(.016, true); }, 160); });

// ---------- boot ----------
(async () => {
  try {
    initRenderer($('view')); size(); await prog(0, .02)(1); await makeTextures(prog(.02, .2, 'Reading today’s light')); initFx(); setCar('base'); makeGhost();
    day = Math.max(0, dayIndex()); if (DEV && qs.has('day')) day = +qs.get('day'); if (DEV && qs.has('all')) unlockAll(); initGarage({ day, setCar, fmt }); setCar(equipped(), numOf(equipped())); await prog(.2, .25)(1); await loadPlace(biomeOf(day), seedOf(dayKey(day)), true); loadedKey = dayKey(day); menu(); requestAnimationFrame(t => { last = t; loop(t); }); $('load').classList.add('out'); window.__ready = true;
  } catch (e) { console.error(e); $('loadmsg').textContent = /WebGL|context|float/i.test(e.message) ? 'This browser or device can’t run the game’s graphics. Try a recent Chrome, Edge or Safari on a computer.' : 'Something failed while loading: ' + e.message; window.__err = e.stack; }
})();
if (DEV) window.__ls = { setCar, CARS, S, U, P, cam, scene, input, probe, THREE, renderer: () => renderer, frame, step, chase, autopilot, tickGame, resize: size, BIOMES, nearObstacles, groundY, roadAt, get state() { return state; }, set state(v) { state = v; }, set auto(v) { auto = v; }, set manual(v) { manual = v; },
  async place(id, inf = false) { manual = true; const i = BIOMES.findIndex(b => b.id === id); infinite = inf; leg = inf ? { base: 0, n: 0 } : null; await loadPlace(BIOMES[i], seedOf(inf ? 'inf_' + id : dayKey([...Array(17).keys()].find(d => biomeOf(d).id === id)))); loadedKey = ''; for (const s of ['menu', 'load', 'end']) show(s, 0); document.body.classList.remove('menu'); state = 'race'; auto = true; },
  // run the autopilot for n seconds of game time, rendering every `every` seconds so streaming and shadows keep up
  async run(n, every = .1) { const N = Math.round(n / every); for (let i = 0; i < N; i++) { if (state !== 'race') break; tickGame(every); if (i % 6 === 0) await tick(); } return { t: +S.t.toFixed(2), s: Math.round(S.s), v: +S.v.toFixed(1), ch: +S.charge.toFixed(2), el: +S.el.toFixed(1), hits: S.hits, sun: S.sun, state }; },
  size(w, h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); setupPost(w, h, TIERS[2]); }, 
  async shot(name, q = .92) { if (state === 'tunnel') tickGame(1 / 60); else frame(1 / 60); const b = await new Promise(r => $('view').toBlob(r, 'image/jpeg', q)); await fetch('/__shot?' + name, { method: 'POST', body: b }); return b.size; } };
