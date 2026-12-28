// Хід бою: рух ракет, радари, наведення, влучання, шкода. Без малювання
import { V3 } from '../view/gfx.js';
import { W } from './world.js';
import { AIR, OBJ, G } from './spec.js';
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const A = new V3(), B = new V3(), C = new V3(), D = new V3(), UP = new V3(0, 1, 0);
let ID = 1;
/** балістична траєкторія: від p0 до p1 під кутом th (градуси) */
export function ballistic(p0, p1, th, tb = 14, tv = 12) { const dx = p1.x - p0.x, dz = p1.z - p0.z, R = Math.hypot(dx, dz), dy = p1.y - p0.y, tan = Math.tan(th * Math.PI / 180), tau = Math.sqrt(2 * Math.max(200, R * tan - dy) / G), vx = R / tau, vy = dy / tau + .5 * G * tau; return { p0: p0.clone(), p1: p1.clone(), ux: dx / R, uz: dz / R, vx, vy, tau, tb, tv, T: tau + tb / 2, R }; }
export function balPos(b, t, o) { const q = t < b.tb ? t * t / (2 * b.tb) : t - b.tb / 2, s = b.vx * q * sm(-b.tv * .15, b.tv, t); return o.set(b.p0.x + b.ux * s, b.p0.y + b.vy * q - .5 * G * q * q, b.p0.z + b.uz * s); }
/** гіперзвуковий політ. Коридор: дуга на карті від p0 до цілі; далі все рахується від пройденої частки дуги u.
 cold: газ виштовхує ракету; tb: розгін; yg: висота планерування; rd: звідки починається кидок. Числа вигадані, під гру */
export const HY = { cold: 1.25, tb: 9.5, vm: 1820, k: .30, pw: 2.2 };
export function corridor(p0, p1, sd = 0) { const dx = p1.x - p0.x, dz = p1.z - p0.z, R = Math.hypot(dx, dz), ux = dx / R, uz = dz / R, m = sd * .40 * R; return { x0: p0.x, z0: p0.z, x1: p1.x, z1: p1.z, cx: p0.x + dx * .5 - uz * m, cz: p0.z + dz * .5 + ux * m, y1: p1.y, y0: p0.y, R, yg: Math.min(10500, R * .40), rd: Math.min(11000, R * .42) }; }
/** точка дуги */
export const bez = (h, u, o) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; o.x = a * h.x0 + b * h.cx + c * h.x1; o.z = a * h.z0 + b * h.cz + c * h.z1; return o; };
const bzt = (h, u, o) => { o.x = 2 * ((1 - u) * (h.cx - h.x0) + u * (h.x1 - h.cx)); o.z = 2 * ((1 - u) * (h.cz - h.z0) + u * (h.z1 - h.cz)); return Math.hypot(o.x, o.z) || 1; };
const TG = { x: 0, z: 0 }, BZ = { x: 0, z: 0 };
/** скільки лишилось летіти дугою, м */
export const remAt = (h, u) => { const d = 1 - u, f = q => bzt(h, u + d * q, TG); return d * (f(.1127) * 5 + f(.5) * 8 + f(.8873) * 5) / 18; };
/** висота на дузі: планерування хвилею, потім кидок */
const hyY = (h, z, rem) => { const t = z.tg, r = (z.r0 + (z.w0 + HY.k * z.r0) * t) * Math.exp(-HY.k * t), y = h.yg + r + z.a + 320 * Math.sin(t * .55) * (1 - Math.exp(-t * .35)), x = rem / h.rd; return x < 1 ? h.y1 + (y - h.y1) * (1 - Math.pow(1 - Math.max(0, x), HY.pw)) : y; };
/** зсув убік: керування й маневр «змійкою», перед ціллю сходить на нуль */
const hyQ = (h, z, rem) => (z.q + (z.man ? z.man * Math.sin(z.tg * .74) * (1 - Math.exp(-z.tg * .4)) : 0)) * sm(0, h.rd * .9, rem);
/** крок польоту: змінює стан z = { t, u, y, v, tg, q, qv, a, ... } */
export function hyStep(h, z, dt) {
  z.t += dt; if (z.t < HY.cold) { z.v = 31 * Math.exp(-z.t * .9); z.y += z.v * dt; z.th = Math.PI / 2; z.ph = 0; return z; }
  const q = (z.t - HY.cold) / HY.tb; if (q < 1) { z.ph = 1; z.v += (HY.vm - 20) / HY.tb * dt; z.th = (90 - 70 * sm(.06, .92, q)) * Math.PI / 180; z.u = Math.min(1, z.u + z.v * Math.cos(z.th) * dt / bzt(h, z.u, TG)); z.y += z.v * Math.sin(z.th) * dt; return z; }
  if (z.ph !== 2) { z.ph = 2; z.tg = 0; z.r0 = z.y - h.yg - z.a; z.w0 = z.v * Math.sin(z.th); } z.tg += dt; const rho = Math.exp(-Math.max(0, z.y) / 8500), rem = remAt(h, z.u); z.v += (-1.2e-5 * rho * z.v * z.v * (z.man ? 1.35 : 1) - G * Math.sin(z.th)) * dt; z.v = Math.max(1450, z.v); const s = z.v * dt, m = (hyY(h, z, Math.max(0, rem - 30)) - hyY(h, z, rem)) / 30, g0 = s / Math.sqrt(1 + m * m), dy = cl(hyY(h, z, Math.max(0, rem - g0)) - z.y, -s * .97, s * .97), g = Math.sqrt(s * s - dy * dy); z.th += (Math.asin(dy / s) - z.th) * Math.min(1, dt * 12); z.y += dy; z.rem = rem - g; z.u += g / bzt(h, z.u, TG); return z;
}
/** місце у світі за станом */
export function hyPos(h, z, o) { const u = Math.min(1, z.u), L = bzt(h, u, TG); bez(h, u, BZ); const q = z.ph === 2 ? hyQ(h, z, Math.max(0, z.rem ?? 1e5)) : 0; return o.set(BZ.x - TG.z / L * q, z.y, BZ.z + TG.x / L * q); }
const ZZ = {};
/** де ракета буде за dt секунд; повертає, скільки з них вона ще летить */
export function hyRun(e, dt, o) { const h = e.hy, z = Object.assign(ZZ, e.z); let t = 0; while (t < dt && !(z.ph === 2 && z.rem <= 1)) { const s = Math.min(dt - t, z.ph === 2 ? (z.rem < h.rd ? .35 : .9) : .3); hyStep(h, z, s); t += s; if (z.u >= 1) break; } hyPos(h, z, o); return t; }
/** коли й де зенітна ракета (зараз у p, швидкість v, ще rb секунд розгону) дістане гіперзвукову ціль; o: точка зустрічі. null: не встигає */
export function hyMeet(e, p, v, rb, ac, o) {
  const h = e.hy, z = Object.assign(ZZ, e.z), kd = 2.7e-5, V = v + ac * rb * .93, s0 = v * rb + .5 * ac * rb * rb * .95; let t = 0, f0 = -1, t0 = 0; for (let i = 0; i < 90; i++) { hyPos(h, z, o); const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z), r = t < rb ? v * t + .5 * ac * t * t * .95 : s0 + Math.log(1 + kd * V * (t - rb)) / kd, f = r - d; if (f >= 0) { const q = i ? cl(-f0 / (f - f0)) : 0, x = o.x, y = o.y, w = o.z; if (i) { o.set(PV.x + (x - PV.x) * q, PV.y + (y - PV.y) * q, PV.z + (w - PV.z) * q); } return t0 + (t - t0) * q; } if (z.ph === 2 && z.rem <= 1 || z.u >= 1) return null; f0 = f; t0 = t; PV.copy(o); const s = z.ph !== 2 ? .4 : d < 9000 ? .25 : .5; hyStep(h, z, s); t += s; } return null; }
const PV = new V3();
export class Sim {
  constructor() { this.t = 0; this.ev = []; this.air = []; this.g = []; this.sh = []; this.bat = []; this.own = null; this.stat = { shots: 0, kills: 0, shells: 0, leaks: 0, hits: 0, pts: 0, lost: 0 }; this.sc = []; this.rnd = Math.random; }
  emit(k, o) { this.ev.push({ k, ...o }); }
  // ------------------------------------------------------------ створення
  obj(type, x, z, a = 0, o = {}) { const d = OBJ[type]; const q = { id: ID++, type, x, y: W.h(x, z), z, a, hp: d.hp, max: d.hp, r: d.r, h: d.h, side: o.side ?? 0, site: o.site, n: o.n || d.n, val: o.val ?? 1, ...o }; this.g.push(q); return q; }
  add(k, o) { const S = AIR[k], e = { id: ID++, k, S, side: 1, p: new V3(), v: new V3(), d: new V3(0, 0, 1), t: 0, hp: S.hp, live: 1, roll: 0, ...o }; this.air.push(e); return e; }
  /** ворожа або наша балістична */
  spawnBal(k, p0, p1, th, side, o = {}) { const e = this.add(k, { side, bp: ballistic(p0, p1, th, k === 'bal' ? 15 : 12, k === 'bal' ? 14 : 8), tp: p1.clone(), ...o }); e.p.copy(p0); e.d.set(0, 1, 0); e.t = o.age || 0; this.emit('launch', { e }); return e; }
  /** крилата, дрон, літак: маршрут [[x, z], ...] і ціль */
  spawnCru(k, pts, tp, side, o = {}) { const [x, z] = pts[0], e = this.add(k, { side, wp: pts.slice(1).map(q => [...q]), tp: tp.clone(), agl: k === 'ged' ? 170 : k === 'kru' ? 3800 : 70, sp: k === 'ged' ? 78 : k === 'kru' ? 250 : 235, tr: k === 'ged' ? .30 : k === 'kru' ? .10 : .22, ...o }); e.p.set(x, o.y ?? W.top(x, z) + e.agl, z); const n = e.wp[0] || [tp.x, tp.z]; e.d.set(n[0] - x, 0, n[1] - z).normalize(); if (o.dir) e.d.copy(o.dir); e.v.copy(e.d).multiplyScalar(o.v0 ?? e.sp); this.emit('launch', { e }); return e; }
  /** гіперзвукова: коридор sd, маневр man; спершу вертикально з контейнера */
  spawnHyp(k, p0, p1, sd, side, o = {}) { const hy = corridor(p0, p1, sd), e = this.add(k, { side, hy, tp: p1.clone(), man: 0, heat: 0, sx: 0, sy: 0, ...o }); e.z = { t: o.age || 0, u: 0, y: p0.y, v: 31, tg: 0, q: 0, qv: 0, a: 0, r0: 0, w0: 0, th: Math.PI / 2, ph: 0, man: e.man * 230, rem: hy.R }; e.p.copy(p0); e.d.set(0, 1, 0); e.v.set(0, 31, 0); this.emit('launch', { e }); return e; }
  /** секунд до удару для ракет, що падають на землю */
  left(e) { if (e.bp) return e.bp.T - e.t; if (!e.hy) return 1e3; if (e.lf === undefined || this.t - e.lt > .4) { e.lf = hyRun(e, 120, D); e.lt = this.t; } return Math.max(0, e.lf - (this.t - e.lt)); }
  /** чи цілить ця ракета в точку (x, z) з похибкою r */
  aims(e, x, z, r) { const q = e.bp ? e.bp.p1 : e.hy ? e.tp : null; return !!q && Math.hypot(q.x - x, q.z - z) < r; }
  /** керована ракета до рухомої цілі */
  fire(k, p, d, tgt, side, o = {}) { const e = this.add(k, { side, tgt, ...(k === 'rak' ? { tb: 2.6, ac: 330, amax: 420, drag: 1.3e-4, life: 17, cold: .15 } : { tb: 7, ac: 172, amax: 380, drag: 5.2e-5, life: 78, cold: 1.0 }), ...o }); e.p.copy(p); e.d.copy(d); e.v.copy(d).multiplyScalar(k === 'rak' ? 40 : 28); this.emit('launch', { e }); return e; }
  shell(p, d, v, tof) { this.sh.push({ x: p.x, y: p.y, z: p.z, vx: d.x * v, vy: d.y * v, vz: d.z * v, t: 0, f: tof, i: this.sh.n = (this.sh.n || 0) + 1 }); }
  // ------------------------------------------------------------ передбачення
  posAt(e, dt, o) { if (e.hy) { hyRun(e, dt, o); return o; } if (e.bp) return balPos(e.bp, Math.min(e.t + dt, e.bp.T), o); return o.copy(e.p).addScaledVector(e.v, dt); }
  /** точка й час зустрічі для ракети зі стартом у p */
  meet(p, e, sp = 880, t0 = 2.6) { if (e.hy) { const q = hyMeet(e, p, 20, 8, 168, A); return q === null ? { t: this.left(e), d: A.distanceTo(p), p: A.clone(), in: 0 } : { t: q, d: A.distanceTo(p), p: A.clone(), in: q < this.left(e) - 1 ? 1 : 0 }; } let t = 8; for (let i = 0; i < 9; i++) { this.posAt(e, t, A); const d = A.distanceTo(p); t = t * .35 + (t0 + d / (sp * (1 - .22 * sm(16000, 42000, d)))) * .65; } this.posAt(e, t, A); return { t, d: A.distanceTo(p), p: A.clone(), in: e.bp ? e.t + t < e.bp.T - 1.5 : e.hy ? t < this.left(e) - 1.2 : 1 }; }
  // ------------------------------------------------------------ крок
  step(dt) {
    this.t += dt; for (let i = 0; i < this.sc.length; i++) if (this.sc[i].t <= this.t) { const s = this.sc.splice(i--, 1)[0]; s.f(this); }
    for (const e of this.air) if (e.live) this.move(e, dt); this.shells(dt); for (const b of this.bat) this.battery(b, dt); if (this.air.some(e => !e.live)) this.air = this.air.filter(e => e.live);
  }
  at(t, f) { this.sc.push({ t: this.t + t, f }); }
  move(e, dt) {
    e.t += dt; const S = e.S; if (e.bp) { const b = e.bp; balPos(b, e.t + .05, B); balPos(b, e.t, A); e.v.copy(B).sub(A).multiplyScalar(20); e.p.copy(A); if (e.v.lengthSq() > 1) e.d.copy(e.v).normalize(); e.burn = e.t < b.tb ? 1 : 0; if (e.t >= b.T || (e.t > b.tb && e.p.y <= W.top(e.p.x, e.p.z) + 1)) { if (e.t >= b.T) e.p.copy(b.p1); this.impact(e); } return; }
    if (e.hy) return this.hyper(e, dt); if (e.k === 'int' || e.k === 'rak') return this.guided(e, dt); if (e.k === 'shy') return this.antirad(e, dt); this.cruise(e, dt);
  }
  turn(e, want, rate) { const c = cl(e.d.dot(want), -1, 1), a = Math.acos(c); if (a < 1e-4) return; const k = Math.min(1, rate / a); C.crossVectors(e.d, want); if (C.lengthSq() < 1e-9) C.set(1, 0, 0); C.normalize(); const ox = e.d.x; e.d.applyAxisAngle(C, a * k); void ox; }
  guided(e, dt) {
    const T = e.tgt; let v = e.v.length(); const on = e.t > e.cold && e.t < e.cold + e.tb; e.burn = on ? 1 : 0; const rho = Math.exp(-Math.max(0, e.p.y) / 8500); if (on) v += e.ac * dt; v -= e.drag * rho * v * v * dt; v -= G * e.d.y * dt * (e.t > e.cold ? 1 : .2);
    if (T && T.live) { this.posAt(T, 0, A); const d = A.distanceTo(e.p), cs = Math.max(150, v * .94 + (on ? e.ac * (e.cold + e.tb - e.t) * .55 : 0)); let tg = d / (cs + 60); const hm = T.hy ? hyMeet(T, e.p, v, Math.max(0, e.cold + e.tb - e.t), e.ac, B) : 0; if (hm) tg = hm; else if (hm === null) tg = this.left(T); else for (let i = 0; i < 3; i++) { this.posAt(T, tg, B); tg = B.distanceTo(e.p) / cs; } if (d < 4500 && !(T.hy && d > 900)) { const r = D.copy(A).sub(e.p), vt = T.v, c2 = v * v * .985 - vt.lengthSq(), bb = r.dot(vt), dd = bb * bb + c2 * d * d; if (c2 > 1 && dd > 0) tg = (bb + Math.sqrt(dd)) / c2; tg = cl(tg, 0, 12); this.posAt(T, tg, B); } if (tg > 5) B.y += tg * tg * .9; if (!T.bp && e.k === 'int') { B.y = Math.max(B.y, W.top(B.x, B.z) + 22); if (T.p.y - W.top(T.p.x, T.p.z) < 500 && d > 1500) B.y += Math.min(800, (d - 1500) * .22); } D.copy(B).sub(e.p).normalize(); if (d > 1400 && e.k === 'int') { let up = 0; for (let i = 1; i < 5; i++) { const q = Math.min(d - 600, v * i * .8), h = W.top(e.p.x + D.x * q, e.p.z + D.z * q) + 70, y = e.p.y + D.y * q; if (y < h) up = Math.max(up, (h - y) / q); } if (up) { D.y += up * 1.2; D.normalize(); } } const am = e.amax * cl(v / 420) * (.4 + .6 * rho); if (e.t > e.cold * .9) this.turn(e, D, Math.max(e.t < 3 ? 1.5 : 0, am / Math.max(v, 60)) * dt);
      e.v.copy(e.d).multiplyScalar(v); A.copy(T.p).sub(e.p); B.copy(T.v).sub(e.v); const tc = cl(-A.dot(B) / Math.max(1, B.lengthSq()), 0, dt), m = A.addScaledVector(B, tc).length(), F = e.k === 'rak' ? 9 : T.hy ? 28 : 15; if (m < F && (tc < dt || m > (e.lm ?? 1e9))) { e.p.addScaledVector(e.v, tc); return this.burst(e, T, m); } e.lm = m; } else e.v.copy(e.d).multiplyScalar(v);
    e.p.addScaledVector(e.v, dt); if (e.t > e.life || (v < 170 && !on && e.t > e.cold + e.tb) || (T && !T.live && e.t > 4 && (e.sd = (e.sd || 0) + dt) > .7)) { e.live = 0; this.emit('boom', { x: e.p.x, y: e.p.y, z: e.p.z, s: 4, air: 1 }); this.emit('miss', { e }); return; } if (e.p.y < W.top(e.p.x, e.p.z)) { e.live = 0; this.emit('boom', { x: e.p.x, y: e.p.y, z: e.p.z, s: 9 }); this.emit('miss', { e }); }
  }
  /** гіперзвуковий планер: розгін, коридор, нагрів, кидок */
  hyper(e, dt) {
    const h = e.hy, z = e.z, x0 = e.p.x, y0 = e.p.y, z0 = e.p.z; h.x1 = e.tp.x; h.z1 = e.tp.z; h.y1 = e.tp.y;
    if (z.ph === 2 && e.own) { const far = sm(h.rd * .5, h.rd * 1.1, z.rem), ac = e.sx ? e.sx * 330 : cl(-z.q * .10 - z.qv * .62, -240, 240); z.qv += (ac - (e.sx ? z.qv * .16 : 0)) * dt; z.q = cl(z.q + z.qv * dt, -9000, 9000); if (Math.abs(z.q) >= 9000) z.qv = 0; if (e.sy && far > .2) z.a = cl(z.a + e.sy * 520 * dt, Math.max(-5600, 2600 - h.yg), 4200); e.lat = Math.abs(ac) / 330; }
    hyStep(h, z, dt); hyPos(h, z, e.p); e.sv = z.v; if (z.ph === 1 && !e.ign) { e.ign = 1; this.emit('ignite', { e }); } if (z.ph === 2 && !e.sep) { e.sep = 1; this.emit('sep', { e }); } e.burn = z.ph === 1 ? 1 : 0; e.term = z.ph === 2 && z.rem < h.rd * .62 ? 1 : 0; A.set(e.p.x - x0, e.p.y - y0, e.p.z - z0); if (z.ph === 1) { const L = bzt(h, z.u, TG), c = Math.cos(z.th); e.d.set(TG.x / L * c, Math.sin(z.th), TG.z / L * c); e.v.copy(e.d).multiplyScalar(z.v); } else if (dt > 1e-6) { e.v.copy(A).multiplyScalar(1 / dt); if (A.lengthSq() > 1e-6) { B.copy(A).normalize(); if (z.ph === 0) e.d.copy(B); else { const yw = Math.atan2(e.d.x, e.d.z); let w = Math.atan2(B.x, B.z) - yw; w -= Math.round(w / 6.283185) * 6.283185; e.roll += (cl(-w / dt * 7, -1.15, 1.15) - e.roll) * Math.min(1, dt * 3.5); e.d.copy(B); } } }
    if (z.ph === 2) { const rho = Math.exp(-Math.max(0, z.y) / 8500), q = Math.pow(rho, .55) * (z.v / 1800) ** 3 * 1.30 + (e.lat || 0) * .30 + (z.man ? .10 : 0); e.heat += (q - e.heat) * Math.min(1, dt * .24); if (e.own && e.heat >= 1 && z.rem > h.rd * .25) { e.live = 0; this.emit('boom', { x: e.p.x, y: e.p.y, z: e.p.z, s: 13, air: 1, v: e.v.clone() }); this.emit('burnup', { e }); return; } } else if (z.ph === 1) e.heat = Math.min(.5, e.heat + dt * .05);
    if (z.ph === 2 && (z.rem <= Math.max(3, z.v * dt * .4) || z.u >= 1)) { e.p.copy(e.tp); this.impact(e); } else if (z.ph === 2 && e.p.y < W.top(e.p.x, e.p.z)) { if (z.rem < 260) e.p.copy(e.tp); else e.p.y = W.top(e.p.x, e.p.z); this.impact(e); }
  }
  /** підрив зенітної ракети поруч із ціллю */
  burst(e, T, m) { e.live = 0; const s = e.k === 'rak' ? 5 : 9; this.emit('boom', { x: e.p.x, y: e.p.y, z: e.p.z, s, air: 1 }); const pk = (e.pk ?? T.S.pk ?? .5) * (T.hy && T.own ? (T.man ? .32 : .8) * (1 - .5 * (T.lat || 0)) : 1) * (e.k === 'rak' ? (T.bp ? .45 : .92) : 1) * (1 - .35 * sm(5, 15, m)); if (this.rnd() < pk) this.kill(T, e); else { T.hp -= .5; if (T.hp <= 0) this.kill(T, e); else this.emit('miss', { e, near: 1, T }); } }
  kill(T, by) { if (!T.live) return; T.live = 0; const own = by && by.own; this.emit('boom', { x: T.p.x, y: T.p.y, z: T.p.z, s: T.k === 'kru' ? 17 : T.bp || T.hy ? 16 : T.k === 'ged' ? 7 : 12, air: 1, v: T.v.clone() }); this.emit('kill', { T, by, own }); if (T.side === 1) { if (own) { this.stat.kills++; this.stat.pts += T.S.pts || 0; } } else this.stat.lost++; }
  /** дрони, крилаті ракети й літаки */
  cruise(e, dt) {
    const last = !e.wp.length, tx = last ? e.tp.x : e.wp[0][0], tz = last ? e.tp.z : e.wp[0][1], dx = tx - e.p.x, dz = tz - e.p.z, L = Math.hypot(dx, dz); e.sv = e.sv === undefined ? e.v.length() : e.sv; e.burn = e.boost > 0 ? 1 : 0; if (e.boost > 0) { e.boost -= dt; e.sv += 70 * dt; } else e.sv += cl(e.sp - e.sv, -30 * dt, 30 * dt); const lk = Math.max(e.sv * 1.0, e.k === 'kru' ? 900 : 180);
    if (!last && (L < lk || (e.pl !== undefined && L > e.pl && L < lk * 3))) { const w = e.wp.shift(); e.pl = undefined; if (w[2]) w[2](e, this); if (!e.wp.length && e.gone) { e.live = 0; this.emit('gone', { e }); return; } return; } e.pl = L;
    const hd = Math.atan2(dx, dz), ch = Math.atan2(e.d.x, e.d.z); let da = hd - ch; da -= Math.round(da / 6.283185) * 6.283185; const rt = e.tr * (e.sv > 60 ? 1 : .4), w = cl(da * 1.4, -rt, rt); e.roll += (cl(-w / rt, -1, 1) * (e.k === 'cru' || e.k === 'vuz' ? .75 : 1.0) - e.roll) * Math.min(1, dt * 3); const nh = ch + w * dt;
    // висота: дивимось уперед, щоб перелетіти горб
    const term = last && e.k !== 'kru' && L < (e.k === 'ged' ? 900 : 1500) && !e.gone; let vy; if (term) { const ty = e.tp.y; if (e.steer) { e.tp.x += e.steer[0] * dt; e.tp.z += e.steer[1] * dt; } vy = (ty - e.p.y) / Math.max(L / e.sv, .15); vy = cl(vy, -e.sv * .8, e.sv * .5); e.term = 1; } else { let hm = -1e9; const sx = Math.sin(nh), sz = Math.cos(nh); for (let i = 0; i < 6; i++) { const q = e.sv * i * .9, h = W.top(e.p.x + sx * q, e.p.z + sz * q) - i * 6; if (h > hm) hm = h; } const wy = (e.k === 'kru' && !e.low ? e.agl + 350 : hm + e.agl); vy = cl((wy - e.p.y) * .8, -e.sv * .32, e.sv * .55); }
    e.vy = (e.vy ?? e.v.y) + cl(vy - (e.vy ?? e.v.y), -70 * dt, 70 * dt) * (e.k === 'ged' ? .5 : 1) * (term ? 3 : 1); const hv = Math.sqrt(Math.max(100, e.sv * e.sv - e.vy * e.vy)); e.v.set(Math.sin(nh) * hv, e.vy, Math.cos(nh) * hv); e.d.copy(e.v).normalize(); e.p.addScaledVector(e.v, dt);
    const gy = W.top(e.p.x, e.p.z); if (last && L < Math.max(e.sv * dt * 1.6, 5) + 3 && e.p.y < e.tp.y + 14) { e.p.set(e.tp.x, e.tp.y, e.tp.z); this.impact(e); } else if (e.p.y < gy + .5) { e.p.y = gy; this.impact(e); }
  }
  antirad(e, dt) { const r = e.src; let v = e.v.length(); const on = e.t < 4; e.burn = on ? 1 : 0; if (on) v += 130 * dt; v -= 9e-5 * Math.exp(-e.p.y / 8500) * v * v * dt; v = Math.max(v, 300); if (r && r.on && r.hp > 0) { e.tp.set(r.x, r.y + 3, r.z); e.seen = this.t; e.err = 0; } else if (e.seen !== undefined && !e.err) { e.err = 1; const q = cl((e.p.distanceTo(e.tp) - 1500) / 9000) * 260 + 40, a = this.rnd() * 6.28; e.tp.x += Math.cos(a) * q; e.tp.z += Math.sin(a) * q; e.tp.y = W.top(e.tp.x, e.tp.z); this.emit('blind', { e }); } A.copy(e.tp).sub(e.p); const L = A.length(); if (L > 9000) A.y += L * .18; A.normalize(); this.turn(e, A, .35 * dt); e.v.copy(e.d).multiplyScalar(v); e.p.addScaledVector(e.v, dt); if (L < v * dt * 1.5 + 4 || e.p.y < W.top(e.p.x, e.p.z)) { if (L < 60) e.p.copy(e.tp); this.impact(e); } }
  /** вибух бойової частини на землі */
  impact(e) { e.live = 0; const S = e.S, k = e.pen ? .8 : 1; this.emit('boom', { x: e.p.x, y: e.p.y, z: e.p.z, s: S.boom * (e.pen ? .85 : 1), big: 1, e }); const n = this.blast(e.p.x, e.p.y, e.p.z, S.rad * k, S.dmg * (e.pen ? 1.5 : 1), e); this.emit('impact', { e, n }); if (e.side === 0) { if (n) this.stat.hits++; } else if (n) this.stat.leaks++; }
  blast(x, y, z, R, dmg, e) { let n = 0; const side = e ? e.side : -1; for (const g of this.g) { if (g.hp <= 0) continue; const d = Math.max(0, Math.hypot(g.x - x, g.z - z) - g.r); if (d > R) continue; const f = 1 - d / R; let q = dmg * (.25 + .75 * f) * f; if (OBJ[g.type].hard && !(e && e.pen)) q *= e && e.k === 'cru' ? .75 : .42; g.hp -= q; if (g.side !== side && q > 4 && g.val) n++; if (g.hp <= 0) this.destroy(g, e); }
    const o = this.own; if (o && o.hp > 0) { const d = Math.hypot(o.x - x, o.z - z); if (d < R * 1.15) { const q = dmg * (1 - d / (R * 1.15)) ** 1.2; o.hp -= q; this.emit('ownhit', { q, d }); if (o.hp <= 0) this.emit('dead', {}); } else if (d < 900) this.emit('near', { d }); } return n; }
  destroy(g, e) { g.hp = 0; g.dead = this.t; const d = OBJ[g.type]; this.emit('destroy', { g, e }); if (d.big) { this.emit('boom', { x: g.x, y: g.y + 1, z: g.z, s: d.big }); this.at(.3 + this.rnd() * .7, s => s.blast(g.x, g.y, g.z, d.big * 1.2, 30, null)); } }
  // ------------------------------------------------------------ снаряди гармат
  shells(dt) {
    const S = this.sh; if (!S.length) return; const T = this.air.filter(e => e.live && e.side === 1); for (let i = S.length - 1; i >= 0; i--) {
      const q = S[i]; q.t += dt; const v = Math.hypot(q.vx, q.vy, q.vz), k = 1 - 1.75e-4 * v * dt; q.vx *= k; q.vy = q.vy * k - G * dt; q.vz *= k; const px = q.x, py = q.y, pz = q.z; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; let end = q.t > q.f ? 1 : 0;
      for (const e of T) { if (!e.live) continue; const ax = e.p.x - px, ay = e.p.y - py, az = e.p.z - pz; if (ax * ax + ay * ay + az * az > 4e4) continue; const bx = q.vx - e.v.x, by = q.vy - e.v.y, bz = q.vz - e.v.z, bb = bx * bx + by * by + bz * bz, tc = cl((ax * bx + ay * by + az * bz) / bb, 0, dt), mx = ax - bx * tc, my = ay - by * tc, mz = az - bz * tc, m = Math.sqrt(mx * mx + my * my + mz * mz), R = 5.5 + e.S.len * .3; if (m < R) { e.hp -= (e.S.hp > 3 ? .5 : .34) * (1 - m / R * .6); this.stat.gun = (this.stat.gun || 0) + 1; end = 2; this.emit('spark', { x: e.p.x, y: e.p.y, z: e.p.z }); if (e.hp <= 0) this.kill(e, { own: 1, k: 'gun' }); break; } }
      if (!end && q.y < W.top(q.x, q.z)) { end = 3; this.emit('dirt', { x: q.x, y: W.top(q.x, q.z), z: q.z }); } if (end === 1 || end === 2) this.emit('flak', { x: q.x, y: q.y, z: q.z }); if (end) { S[i] = S[S.length - 1]; S.pop(); }
    }
  }
  // ------------------------------------------------------------ зенітні батареї, якими керує комп'ютер
  /** b: { p, side, R, n (ракет), cd, rate, pk, src (радар на землі) } */
  battery(b, dt) { b.cd = Math.max(0, (b.cd || 0) - dt); if (b.n <= 0 || b.off || (b.src && b.src.hp <= 0) || (b.lau && b.lau.hp <= 0)) { b.on = 0; return; } b.on = 1; b.tk = (b.tk || 0) + dt; if (b.tk < .5) return; b.tk = 0; let T = null, bd = 1e9; const q = [b.p.x, b.p.y + 6, b.p.z]; b.see = b.see || new Map(); for (const e of this.air) { if (!e.live || e.side === b.side || e.k === 'int' || e.k === 'rak') continue; const d = Math.hypot(e.p.x - b.p.x, e.p.y - b.p.y, e.p.z - b.p.z); if (d > b.R || (e.bp && e.v.y > 60) || (e.hy && !e.sep)) { b.see.delete(e.id); continue; } if (!W.los(q, [e.p.x, e.p.y, e.p.z], 4)) { b.see.set(e.id, Math.max(0, (b.see.get(e.id) || 0) - .5)); continue; } const s = (b.see.get(e.id) || 0) + .5; b.see.set(e.id, s); if (s === .5) this.emit('seen', { e, b }); if (s < (b.lag ?? 3.5) || (e.eng || 0) >= (b.max ?? 2)) continue; if (d < bd) { bd = d; T = e; } } if (T && b.cd <= 0) { b.cd = b.rate ?? 7; b.n--; T.eng = (T.eng || 0) + 1; A.set(b.p.x, b.p.y + 4, b.p.z); D.copy(T.p).sub(A).normalize(); D.y = Math.max(D.y, .75); this.fire('int', A.clone(), D.clone().normalize(), T, b.side, { pk: b.pk ?? .5, ai: 1, amax: 260, ...b.fo }); this.emit('samfire', { b, T }); } }
}
/** оглядовий радар установки: оберт, відмітки, супровід */
export class Radar {
  constructor(sim, R, per = 3.6) { this.s = sim; this.R = R; this.per = per; this.az = 0; this.on = 0; this.c = new Map(); this.h = 6; }
  /** кут огляду, рад; викликає оновлення для тих, кого промінь щойно пройшов */
  step(dt, p, k = 1) {
    if (!this.on) { for (const c of this.c.values()) if (this.s.t - c.t > 5) this.c.delete(c.id); return; } const a0 = this.az; this.az = (a0 + dt * 6.283185 / this.per) % 6.283185; const w = (this.az - a0 + 6.283185) % 6.283185, q = [p.x, p.y + this.h, p.z]; for (const e of this.s.air) { if (!e.live || e.side !== 1 || e.k === 'int') continue; const dx = e.p.x - p.x, dz = e.p.z - p.z, d = Math.hypot(dx, e.p.y - p.y, dz), a = (Math.atan2(dx, dz) + 6.283185) % 6.283185; const c = this.c.get(e.id); if (c && c.lock) { if (d < this.R * 1.05 && W.los(q, [e.p.x, e.p.y, e.p.z], 2)) this.see(e, c, d); continue; } if (((a - a0 + 6.283185) % 6.283185) > w) continue; if (d > Math.min(this.R, (e.S.det || 3e4) * k) || !W.los(q, [e.p.x, e.p.y, e.p.z], 2)) continue; this.see(e, c, d); }
    for (const c of this.c.values()) if (!c.e.live || this.s.t - c.t > (c.lock ? 3 : this.per * 2.4)) { this.c.delete(c.id); if (c.e.live) this.s.emit('drop', { c }); }
  }
  see(e, c, d) { if (!c) { c = { id: e.id, e, n: 0, x: 0, y: 0, z: 0, tr: [] }; this.c.set(e.id, c); this.s.emit('contact', { c }); } c.t = this.s.t; c.n++; c.x = e.p.x; c.y = e.p.y; c.z = e.p.z; c.d = d; c.v = e.v.length(); if (!c.lt || c.t - c.lt > .9) { c.lt = c.t; c.tr.push([c.x, c.z]); if (c.tr.length > 7) c.tr.shift(); } }
  list() { return [...this.c.values()].sort((a, b) => a.d - b.d); }
}
void UP;
