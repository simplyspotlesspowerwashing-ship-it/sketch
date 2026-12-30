// Driving model, sun clock, charge, collisions, cameras.
import { THREE, U, scene, clamp, lerp, damp, smooth, rng } from './core.js';
import { roadAt, groundY, road } from './world.js';
import { nearObstacles } from './flora.js';
import { dust, spark } from './fx.js';
import { carU } from './car.js';
import { probe } from './post.js';
import { thump } from './audio.js';
export const RACE_T = 124;     // seconds from green light to the sun touching the horizon
export const S = { mode: 'menu', t: 0, x: 0, z: 0, y: 0, yaw: 0, vx: 0, vz: 0, vy: 0, v: 0, steer: 0, thr: 0, brk: 0, boost: false, charge: .7, sun: 1, off: false, lat: 0, s: 0, slip: 0, air: false, pitch: 0, roll: 0, bp: 0, br: 0, by: 0, bvy: 0, shake: 0, el: 10, len: 6500, hits: 0, stuck: 0, spin: 0, gust: 0, rec: [], inf: false, flash: 0, dirt: 0, cam: 0, best: 0, latv: 0 };
export const input = { l: 0, r: 0, up: 0, dn: 0, b: 0, ax: 0, touch: false };
let B, tw, o = {}, o2 = {}, o3 = {}, o4 = {};
export function resetCar(b, inf, len) { B = b; S.base = 0; tw = b.twist; roadAt(18, o); Object.assign(S, { t: 0, x: o.x - .0, z: 18, y: o.y, yaw: Math.atan(o.t), vx: 0, vz: 0, vy: 0, v: 0, steer: 0, thr: 0, brk: 0, boost: false, charge: .65, off: false, slip: 0, air: false, bp: 0, br: 0, by: 0, bvy: 0, shake: 0, hits: 0, stuck: 0, spin: 0, back: 0, bcd: 0, rec: [], inf, len, s: 18, flash: 0, dirt: 0, day: dawn(b), el: inf ? dayEl(dawn(b), b) : b.sky.el0, best: 0, bpv: 0, brv: 0, ph: 0, rt: 0 }); }
// Infinity is one day: the sun rises, crosses and sets. Speed stretches the day, stopping burns it.
const noon = b => b.sky.el0 * 1.25 + 7;
export const dayEl = (d, b) => -1 + noon(b) * Math.sin(Math.PI * clamp(d, 0, 1)), dawn = b => Math.asin(3 / noon(b)) / Math.PI, DAY = 250;
export function sunAt(t, b) { const u = clamp(t / (RACE_T / (b.twist.sunset ?? 1)), 0, 1.35); return b.sky.el0 - (b.sky.el0 + .55) * Math.pow(u, .9); }
export function surfY(x, z, q = o2) { roadAt(z, q); const lat = -(x - q.x) / Math.sqrt(1 + q.t * q.t), a = Math.abs(lat), ry = q.y + .05 * (1 - (lat / q.w) ** 2); if (a < q.w) return ry; const g = lerp(ry, groundY(x, z), clamp((a - q.w) / .7)), e = B && B.edge; if (!e) return g; const u = (a - q.w - .05) / e.w; if (u < 0 || u > 1) return g; if (e.k === 'curb') { const zc = Math.abs(((z + 64) % 128 + 128) % 128 - 64); return q.y + (b_city(zc) ? e.h * clamp(u * 40) : 0); } return Math.max(g, q.y + e.h * .85 * Math.sin(Math.PI * Math.pow(u, .72))); }
const b_city = zc => B.city !== 'metro' || zc > 8.5;
export function rescue() { roadAt(S.z, o); S.x = o.x; S.yaw = Math.atan(o.t); const v = 14; S.vx = Math.sin(S.yaw) * v; S.vz = Math.cos(S.yaw) * v; S.y = surfY(S.x, S.z); S.vy = 0; S.stuck = 0; S.flash = .0; S.bpv = S.brv = 0; S.cut = true; for (const q of nearObstacles()) if (Math.hypot(q.x - S.x, q.z - S.z) < 9) { S.x += (S.x > q.x ? 1 : -1) * 2.4; } }
export function step(dt, live) {
  let st = clamp(input.r - input.l + input.ax, -1, 1), thr = input.touch ? 1 : input.up, brk = input.dn; if (!live) { thr = 0; brk = 1; st = 0; }
  if (brk && input.touch) thr = 0;
  S.steer = damp(S.steer, st, Math.abs(st) > Math.abs(S.steer) ? 6.5 : 11, dt); S.thr = damp(S.thr, thr, 8, dt); S.brk = damp(S.brk, brk, 12, dt);
  roadAt(S.z, o); const cs = Math.sqrt(1 + o.t * o.t); S.lat = -(S.x - o.x) / cs; S.s = o.s + (S.x - o.x) * o.t / cs; const over = Math.abs(S.lat) - o.w; S.off = over > .35; const curv = o.c;
  let grip = (tw.grip ?? 1) * (S.off ? .62 : 1); if (tw.patchy) grip *= 1 - tw.patchy * smooth(.1, .6, Math.sin(S.s * .021) + Math.sin(S.s * .057 + 1)); if (S.air) grip *= .12; S.grip = grip;
  const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw), rx = -fz, rz = fx; let vf = S.vx * fx + S.vz * fz, vr = S.vx * rx + S.vz * rz;
  // energy
  const lit = S.sun * smooth(-.5, 1.2, S.el) * (tw.charge ?? 1), can = S.charge > .004; S.lit = lit; const wantB = live && input.b && S.charge > (S.boost ? .004 : .06); S.boost = !!wantB && !brk;
  S.charge = clamp(S.charge + (lit * .096 - S.thr * .035 * (tw.drain ?? 1) - (S.boost ? .205 * (tw.drain ?? 1) : 0) + (brk && vf > 12 ? .035 : 0)) * dt); if (!live) S.charge = Math.max(S.charge, .2);
  const vmax = S.boost ? 90 : can ? 66 : 46, soft = S.off ? (tw.soft ?? 1) : 0; let a = S.thr * (S.boost ? 21 : 13.5) * (1 - (vf / vmax) ** 2); if (vf > vmax) a = -7 * (vf - vmax) / 10 - 2; a -= S.brk * (vf > .4 ? 27 * Math.min(grip + .15, 1) : 0) + (S.thr < .1 ? 1.6 * Math.sign(vf) : 0) + vf * .012; if (S.off) a -= vf * .17 * soft + (vf > 34 ? (vf - 34) * .45 * soft : 0); if (over > 6) a -= vf * .35 * smooth(6, 14, over);
  if (live && S.brk > .5 && vf < .5) a = vf > -7 ? -8 : 0;
  if (!live && vf < .6) { vf = 0; a = 0; }
  if (S.air) a *= .2; vf += a * dt; if (vf < 0 && !brk) vf = Math.max(vf, -6);
  // steering: speed-sensitive, limited by grip, with a readable slide past the limit
  const amax = 24 * grip, yk = S.steer * Math.min(vf / 2.75 * Math.tan(.42 / (1 + vf * .035)), amax * 1.22 / Math.max(vf, 4)); S.yr = damp(S.yr ?? 0, -yk, S.air ? 1 : 7.5 * (.55 + .45 * grip), dt); S.yaw += S.yr * dt;
  const lim = amax * (S.brk > .3 ? .8 : 1) * dt; const cor = clamp(-vr * (1 - Math.exp(-9 * dt)), -lim, lim); vr += cor; S.slip = damp(S.slip, smooth(1.4, 7, Math.abs(vr)), 10, dt); vf -= Math.abs(vr) * .10 * dt * 6;
  if (tw.wind) { S.gt = (S.gt ?? 0) + dt; const g = Math.max(0, Math.sin(S.gt * .55) + .5 * Math.sin(S.gt * 1.37 + 1)) * smooth(18, 45, vf); S.gust = g; const w = U.uWind.value; vr += (w.x * rx + w.y * rz) * g * 7.2 * dt; S.yaw += Math.sign(w.x) * g * .018 * dt; } else S.gust = 0;
  const nfx = Math.sin(S.yaw), nfz = Math.cos(S.yaw); S.vx = nfx * vf - nfz * vr; S.vz = nfz * vf + nfx * vr; S.x += S.vx * dt; S.z += S.vz * dt; S.v = Math.hypot(S.vx, S.vz); S.vf = vf;
  // hard verge: hillsides push back
  const vg = B.verge ?? (B.edge ? 8 : 15); if (over > vg) { const sg = Math.sign(S.lat); if (B.verge) { // a wall: slide along it, lose a little speed, nose turned back to the road
    const nx = sg / cs, nz = -sg * o.t / cs, pen = Math.min(over - vg, 3); S.x += nx * pen; S.z += nz * pen; const vn = S.vx * nx + S.vz * nz; if (vn < 0) { S.vx -= nx * vn * 1.15; S.vz -= nz * vn * 1.15; const f = 1 - Math.min(-vn * .012, .2); S.vx *= f; S.vz *= f; if (vn < -3) { S.shake = Math.max(S.shake, Math.min(-vn * .05, .8)); if (live && S.ph - (S.wh ?? -9) > .35) { S.wh = S.ph; thump(Math.min(.2 - vn / 40, .8)); for (let i = 0; i < 10; i++) spark(S.x - nx * .9, S.y + .4, S.z - nz * .9, S.vx, S.vz, 2); } } }
    const want = Math.atan(o.t) + sg * .05, e = Math.atan2(Math.sin(want - S.yaw), Math.cos(want - S.yaw)); S.yaw += e * Math.min(1, 3.5 * dt); } else { const k = (over - vg) * 9 * dt * sg; S.vx += k; S.vz -= k * o.t; if (over > vg + 4) S.stuck += dt * 2; } }
  if (live && Math.cos(S.yaw - Math.atan(o.t)) < -.2 && S.vf > 1) S.stuck += dt * 1.6; if (live && S.v < 4 && S.t > 3) S.stuck += dt * (S.off ? 1 : .55); else S.stuck = Math.max(0, S.stuck - dt * 2); if (S.stuck > 2.2) rescue();
  // ride height, pitch, roll from four contact points
  const L = 1.36, T = .78, y = []; for (const [a_, b_] of [[-T, L], [T, L], [-T, -L], [T, -L]]) y.push(surfY(S.x + nfx * b_ + nfz * a_, S.z + nfz * b_ - nfx * a_)); const gy = (y[0] + y[1] + y[2] + y[3]) / 4; const gp = Math.atan2(y[2] + y[3] - y[0] - y[1], 4 * L), gr = Math.atan2(y[1] + y[3] - y[0] - y[2], 4 * T);
  const gv = (gy - (S.gy ?? gy)) / dt; S.gy = gy; S.vy -= 12.5 * dt; S.y += S.vy * dt; if (S.y <= gy || Math.abs(gv) > 60) { const imp = gv - S.vy; if (S.air && imp > 2.6) { S.bvy -= imp * .16; S.shake = Math.max(S.shake, imp * .05); if (live) thump(Math.min(imp / 16, .6)); } S.y = gy; S.vy = clamp(gv, -14, 9); S.air = false; } else S.air = S.y - gy > .07;
  S.pitch = damp(S.pitch, gp, S.air ? 2 : 22, dt); S.roll = damp(S.roll, gr, S.air ? 2 : 22, dt);
  const ax = vr0(cor / dt), al = clamp(a, -28, 20); S.ph += dt; const rgh = (S.off ? 1 : .12 + (B.road.surf === 'dirt' || B.road.surf === 'ice' || B.road.surf === 'cobble' ? .3 : 0)) * Math.min(S.v / 40, 1); S.bvy += (-S.by * 260 - S.bvy * 17 + rgh * 16 * (Math.sin(S.s * 2.1) + Math.sin(S.s * 5.3 + 1) + Math.sin(S.s * .9))) * dt; S.by += S.bvy * dt; S.bpv += ((-al * .0017 - S.bp) * 120 - S.bpv * 13 + rgh * .5 * Math.sin(S.s * 1.7)) * dt; S.bp += S.bpv * dt; S.brv += ((S.yr * vf * .0024 - S.br) * 110 - S.brv * 12 + rgh * .6 * Math.sin(S.s * 1.3 + 2)) * dt; S.br += S.brv * dt; S.by = clamp(S.by, -.07, .07);
  S.spin += vf / .335 * dt; S.shake *= Math.exp(-5 * dt); S.flash *= Math.exp(-4 * dt); S.dirt = Math.min(1, S.dirt + dt * (S.off ? .05 : .0045));
  if (live) collide(nfx, nfz);
  if (live) { S.t += dt; if (S.inf) { const tot = S.base + S.s, need = lerp(38, 62, smooth(0, 30000, tot)); S.day += dt / DAY * (S.t < 9 ? 1 : clamp(1 - 1.7 * (S.v - need) / need, .14, 3)) * (tw.sunset ?? 1); S.el = dayEl(S.day, B); S.best = Math.max(S.best, tot - 18); } else S.el = sunAt(S.t, B); S.rt -= dt; if (S.rt <= 0) { S.rt += .25; S.rec.push([S.x, S.z, S.yaw]); } }
}
const vr0 = x => x;
function collide(fx, fz) {
  for (const q of nearObstacles()) { if (Math.abs(q.z - S.z) > 9 || Math.abs(q.x - S.x) > 9) continue;
    for (const k of [1.45, 0, -1.45]) { const cx = S.x + fx * k, cz = S.z + fz * k; let px = q.x, pz = q.z; if (q.l) { const ux = Math.cos(q.a), uz = -Math.sin(q.a), t = clamp((cx - q.x) * ux + (cz - q.z) * uz, -q.l, q.l); px += ux * t; pz += uz * t; }
      const dx = cx - px, dz = cz - pz, d = Math.hypot(dx, dz) || 1e-3, R = .84 + q.r * .93; if (d >= R || S.y - q.y > q.h * .8) continue; const nx = dx / d, nz = dz / d, pen = R - d; S.x += nx * pen; S.z += nz * pen; const vn = S.vx * nx + S.vz * nz; if (vn < 0) { const im = -vn; S.vx -= nx * vn * 1.3; S.vz -= nz * vn * 1.3; const f = 1 - .3 * Math.min(im / 25, 1); S.vx *= f; S.vz *= f; S.yr += clamp((nx * -fz + nz * fx) * k * im * .022, -1.6, 1.6);
        if (im > 2.5 && S.ph - q.hit > .3) { q.hit = S.ph; S.hits++; S.charge = Math.max(0, S.charge - Math.min(im * .006, .16)); S.shake = Math.max(S.shake, Math.min(im * .035, 1)); thump(Math.min(.25 + im / 40, 1)); spark(px + nx * q.r, S.y + .5, pz + nz * q.r, S.vx, S.vz, 26); for (let i = 0; i < 10; i++) dust(px + nx * q.r, S.y + .4, pz + nz * q.r, S.vx * .3 + (Math.random() - .5) * 7, 1 + Math.random() * 3, S.vz * .3 + (Math.random() - .5) * 7, .5 + Math.random() * .7, .8 + Math.random(), .5); } } } }
}
let dAcc = 0;
export function trails(dt) { if (S.air || S.v < 9) return; const lo = { asphalt: .05, cobble: .03, dirt: 1, snow: .8, salt: .55, ice: .55 }[B.road.surf], r = (S.off ? 1.3 : lo + S.slip * .8) * Math.min(S.v / 45, 1.3); dAcc += dt * 85 * r; const fx = Math.sin(S.yaw), fz = Math.cos(S.yaw); while (dAcc > 1) { dAcc--; const s = Math.random() < .5 ? -1 : 1, k = -1.5 - Math.random() * .8; dust(S.x + fx * k - fz * s * .74, S.y + .12, S.z + fz * k + fx * s * .74, S.vx * .42 + (Math.random() - .5) * 3 - fz * s * 1.3, .5 + Math.random() * 1.6, S.vz * .42 + (Math.random() - .5) * 3 + fx * s * 1.3, .3 + Math.random() * .4, .7 + Math.random() * 1.3 * Math.min(r, 1), .34 * Math.min(1, .35 + r * .6)); } }
// ---------- visuals ----------
const eu = new THREE.Euler(0, 0, 0, 'YXZ');
export function poseCar(C, dt) {
  C.car.position.set(S.x, S.y, S.z); eu.set(S.pitch, S.yaw, S.roll); C.car.quaternion.setFromEuler(eu); C.body.rotation.set(S.bp, 0, S.br); C.body.position.y = S.by; C.wheels.forEach((w, i) => { w.p.rotation.y = i < 2 ? -S.steer * .32 / (1 + S.v * .02) : 0; w.m.rotation.x = S.spin % (Math.PI * 2); w.p.position.y = .335; });
  U.uCar.value.set(S.x, S.y, S.z, S.air ? .4 : 1); U.uCarF.value.set(Math.sin(S.yaw), Math.cos(S.yaw)); carU.uCharge.value = S.charge; carU.uBrake.value = S.brk > .2 ? 1 : 0; carU.uBoost.value = damp(carU.uBoost.value, S.boost ? 1 : 0, 10, dt); carU.uSun.value = damp(carU.uSun.value, S.sun, 8, dt); carU.uDirt.value = S.dirt; }
const cp = new THREE.Vector3(), ct = new THREE.Vector3(), cv = new THREE.Vector3(); let camYaw = 0, camV = 0, camH = 0, camY = 0;
export function chase(cam, dt, snap) {
  const k = clamp(S.v / 80), va = S.v > 6 ? Math.atan2(S.vx, S.vz) : S.yaw; let d = Math.atan2(Math.sin(va - S.yaw), Math.cos(va - S.yaw)); const ty = S.yaw + d * .45; if (snap || S.cut) { camYaw = ty; camV = S.v; camY = S.y; S.cut = false; } let e = Math.atan2(Math.sin(ty - camYaw), Math.cos(ty - camYaw)); camYaw += e * (1 - Math.exp(-7 * dt)); camV = damp(camV, S.v, 2.4, dt); camY = damp(camY, S.y, 14, dt); const acc = clamp((S.v - camV) * .06, -.9, 1.3);
  const t = performance.now() * .001 * 0 + S.ph, n = f => Math.sin(t * f) + Math.sin(t * f * 1.71 + 1.3); const j = S.shake * .16 + k * k * (S.off ? .02 : .0045) + (S.boost ? .006 : 0);
  if (S.cam === 1) { const f = [Math.sin(S.yaw), Math.cos(S.yaw)]; cp.set(S.x + f[0] * .55, S.y + 1.16 + S.by, S.z + f[1] * .55); cam.position.copy(cp).add(cv.set(n(31) * j, n(37) * j, n(29) * j)); eu.set(S.pitch + S.bp + .035, S.yaw + Math.PI, 0); cam.quaternion.setFromEuler(eu.set(-(S.pitch + S.bp) - .05, S.yaw + Math.PI, -S.roll - S.br * .6 + S.yr * -.03)); cam.fov = 66 + 14 * k; cam.updateProjectionMatrix(); return; }
  const D = 5.7 + acc + k * .5, H = 1.72 - k * .12, fx = Math.sin(camYaw), fz = Math.cos(camYaw); cp.set(S.x - fx * D, camY + H, S.z - fz * D); const g = surfY(cp.x, cp.z, o3) + .55; if (cp.y < g) cp.y = g; cam.position.copy(cp).add(cv.set(n(33) * j, n(39) * j, n(27) * j));
  roadAt(S.z + 26 + 30 * k, o4); ct.set(S.x + fx * 7, camY + .98 + clamp((o4.y - S.y) * .16, -.9, 1.1), S.z + fz * 7); cam.up.set(0, 1, 0); cam.lookAt(ct); cam.rotateZ(clamp(S.yr * S.v * .0016, -.06, .06)); cam.fov = damp(cam.fov, 55 + 17 * k + (S.boost ? 7 : 0), 5, dt); cam.updateProjectionMatrix();
}
// Self-driving, used behind the menu and for timing the tracks
let apLat = 0; export function autopilot(skill = 1) {
  const look = 14 + S.v * .62, fx = Math.sin(S.yaw), fz = Math.cos(S.yaw); let best = 0, bc = 1e9, blk = 0; const obs = nearObstacles().filter(q => q.z > S.z - 2 && q.z < S.z + 26 + S.v * 1.5); roadAt(S.z, o3); const w = o3.w; for (let c = -w + 1.1; c <= w - 1.1; c += .45) { let hit = 0, cost = Math.abs(c) * .1 + Math.abs(c - S.lat) * .22 + Math.abs(c - apLat) * .25; for (const q of obs) { roadAt(q.z, o4); const ql = -(q.x - o4.x) / Math.sqrt(1 + o4.t * o4.t), pr = q.r + (q.l || 0) * Math.abs(Math.cos(q.a - Math.atan(o4.t))) + 1.35, dd = Math.abs(ql - c); if (dd < pr) cost += (pr - dd) * 60 / (1 + Math.max(0, q.z - S.z) * .03) + 6, hit = 1; } if (cost < bc) { bc = cost; best = c; blk = hit; } } apLat = best;
  roadAt(S.z + look, o4); const cs = Math.sqrt(1 + o4.t * o4.t), near = roadAt(S.z + Math.max(10, S.v * .42), o3), cn = Math.sqrt(1 + near.t * near.t), tx = near.x - best / cn, tz = S.z + Math.max(10, S.v * .42), want = Math.atan2(tx - S.x, tz - S.z); const e = Math.atan2(Math.sin(want - S.yaw), Math.cos(want - S.yaw)); input.ax = clamp(-(e * 5.5 - (S.yr || 0) * .12), -1, 1); input.l = input.r = 0; let mc = 0; for (let d = 0; d < 70; d += 10) { roadAt(S.z + 6 + d, o3); mc = Math.max(mc, Math.abs(o3.c)); } const vs = Math.sqrt(24 * (S.grip || 1) * .86 / Math.max(mc, .001)) * skill; const vq = blk ? Math.min(vs, 26) : vs; S.bcd = (S.bcd ?? 0) - 1; if (S.v < 3 && S.t > 4 && S.bcd < 0) { S.back = .9; S.bcd = 200; } if (S.back > 0) { S.back -= .06; input.up = 0; input.dn = 1; input.ax *= -1; input.b = 0; return; } input.up = S.v < vq ? 1 : 0; input.dn = S.v > vq + 4 ? 1 : 0; input.b = S.charge > (S.boost ? .3 : .6) && S.v < vs - 8 && !blk ? 1 : 0; }
