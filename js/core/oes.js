// Оптико-електронна станція «Стожара»: голова на даху стежить за вибраною ціллю, оператор бачить її на екрані
import { V3, Q4, M4 } from '../view/gfx.js';
import { W } from './world.js';
const A = new V3(), B = new V3(), Q = new Q4(), M = new M4(), UP = new V3(0, 1, 0), cl = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - Math.round(a / 6.283185) * 6.283185;
/** поля зору, градуси */
export const FOV = [24, 8, 2.6, .8, .28, .15], ZN = ['×2', '×6', '×20', '×60', '×180', '×340'], CH = ['ТВ', 'ТПВ БІЛЕ', 'ТПВ ЧОРНЕ'];
export class Oes {
  constructor(P, s) { this.P = P; this.s = s; this.q = new Q4(); this.d = new V3(0, 0, 1); this.p = new V3(); this.az = P.own.a; this.el = .06; this.z = 1; this.auto = 1; this.m = 0; this.man = 0; this.fov = 9; this.e = null; this.hold = 0; this.lock = 0; this.los = 1; this.t = 0; this.w = 0; this.sw = 0; this.rec = 0; }
  get on() { return this.P.pow; }
  pos(o) { return o.set(.08, 3.62, 3.92).applyMatrix4(this.P.own.M); }
  /** оператор веде камеру пальцем */
  drag(dx, dy) { this.man = 1; this.az = wrap(this.az - dx); this.el = cl(this.el + dy, -.12, 1.5); }
  zoom(k) { this.auto = 0; this.z = cl(this.z + k, 0, 5); this.w = .5; }
  chan() { this.m = (this.m + 1) % 3; this.w = 1; }
  step(dt) {
    if (!(dt > 0)) return; const P = this.P, p = this.pos(this.p); this.t += dt; this.w *= Math.exp(-dt * 5); if (!this.on) { this.lock = 0; return; } const c = P.sel?.e?.live ? P.sel.e : null; if (c && c !== this.e) { this.e = c; this.zw = this.t + 1.1; this.hold = 0; this.lock = 0; this.man = 0; this.w = Math.max(this.w, .25); } if (this.e && !this.e.live) { this.hold += dt; if (this.hold > (this.e.wk ? 9 : 3.5)) { this.e = null; this.auto = 1; } } else if (this.e && !c) { this.hold += dt * .4; if (this.hold > 4.5) this.e = null; }
    let az = this.az, el = this.el, d = 0; if (this.e) { const e = this.e; B.set(e.p.x, e.p.y, e.p.z); if (!e.live && e.wk) B.copy(e.wk); d = this.dist = B.distanceTo(p); A.copy(B).sub(p).normalize(); az = Math.atan2(A.x, A.z); el = Math.asin(cl(A.y, -1, 1)); if (this.t > this.lt || !this.lt) { this.lt = this.t + .3; this.los = W.los([p.x, p.y, p.z], [B.x, B.y + 2, B.z], 2) ? 1 : 0; } } else { this.lock = 0; this.dist = 0; if (!this.man) { az = P.own.a; el = .05; } }
    if (!this.man || this.e) { if (!this.man) { if (this.e && this.te === this.e && this.err < .03) { this.az = wrap(this.az + wrap(az - this.ta)); this.el += el - this.tl; } this.te = this.e; this.ta = az; this.tl = el; const da = wrap(az - this.az), de = el - this.el, r = Math.hypot(da, de), v = r > .02 ? Math.min(r, dt * 1.5) : r * (1 - Math.exp(-dt * 14)); if (r > 1e-7) { this.az = wrap(this.az + da / r * v); this.el += de / r * v; } this.err = r; this.lock = this.e && this.los ? r < .004 ? Math.min(1, this.lock + dt * 2.5) : Math.max(0, this.lock - dt * 3) : 0; } else this.lock = 0; }
    const a = this.az, E = this.el; this.d.set(Math.sin(a) * Math.cos(E), Math.sin(E), Math.cos(a) * Math.cos(E)); this.q.setFromRotationMatrix(M.lookAt(A.set(0, 0, 0), this.d, UP)); if (this.auto) { const len = this.e?.S?.len || 6, w = d ? Math.atan(len * 5 / d) * 57.3 : 24, z = !this.e || !this.los || this.t < this.zw ? 1 : w > 14 ? 0 : w > 4.6 ? 1 : w > 1.45 ? 2 : w > .42 ? 3 : w > .19 ? 4 : 5; if (z !== this.z && this.t > (this.zt || 0)) { this.z = z; this.zt = this.t + 1.6; this.w = .4; } } this.fov += (FOV[this.z] - this.fov) * (1 - Math.exp(-dt * 7)); Q.copy(P.own.q).invert(); A.copy(this.d).applyQuaternion(Q); P.eoa = Math.atan2(A.x, A.z); P.eoe = Math.asin(cl(A.y, -1, 1)); this.rec += dt;
  }
  /** де ціль у кадрі: [-1..1, -1..1, розмір] для поля fov і співвідношення asp */
  at(fov, asp, eye = this.p, q = this.q) { const e = this.e; if (!e) return null; A.copy(!e.live && e.wk ? e.wk : e.p).sub(eye); const d = A.length(); A.applyQuaternion(Q.copy(q).invert()); if (A.z > -1) return null; const t = Math.tan(fov * Math.PI / 360); return [A.x / -A.z / t / asp, A.y / -A.z / t, (e.S?.len || 5) / d / t * .62]; }
  info() { const e = this.e, o = this.p; return { d: this.dist, az: (Math.atan2(this.d.x, -this.d.z) * 57.29578 + 360) % 360, el: this.el * 57.29578, v: e?.live ? e.v.length() : 0, h: e ? Math.max(0, (e.live || !e.wk ? e.p : e.wk).y - W.top(e.p.x, e.p.z)) : 0, n: e?.S?.n, cls: e?.S?.cls, st: !e ? (this.man ? 'РУЧНЕ' : 'ОЧІКУВАННЯ') : !e.live ? 'ЦІЛЬ УРАЖЕНО' : !this.los ? 'ЗАКРИТО РЕЛЬЄФОМ' : this.man ? 'РУЧНЕ' : this.lock >= 1 ? 'СУПРОВІД' : 'НАВЕДЕННЯ', o }; }
}
