// Збирання кадру: кабіна, близький і далекий світ, небо, хмари, прозоре, готова картинка
import { THREE, V2, V3, V4, M4, Q4, Quad, target, pass, val, clamp, smooth } from './gfx.js';
import { U, Env, Shadow } from './scn.js';
import { Sky } from './sky.js';
import { Terrain } from './terrain.js';
import { Flora } from './flora.js';
import { Towns } from './town.js';
import { Post } from './post.js';
import { Eye } from './eye.js';
import { W } from '../core/world.js';
export const QUAL = {
  ultra: { dpr: 2.4, msaa: 4, K: 2.9, tree: 3000, cN: 30, cs: .5, sh: 2048, grass: 1, fx: 1 }, high: { dpr: 2, msaa: 4, K: 2.6, tree: 2500, cN: 22, cs: .45, sh: 2048, grass: 1, fx: .8 },
  mid: { dpr: 1.6, msaa: 4, K: 2.3, tree: 1900, cN: 16, cs: .38, sh: 1024, grass: 1, fx: .55 }, low: { dpr: 1.15, msaa: 2, K: 1.9, tree: 1300, cN: 11, cs: .32, sh: 1024, grass: 0, fx: .35 }
};
const SPL = 2400;
const MIX = 'uniform sampler2D t, c, z; uniform float on; void main(){ vec4 a = texture(t, vUv); if (on > 0.5) { vec2 px = 1.0 / vec2(textureSize(c, 0)); vec4 q = vec4(0.0); for (int i = 0; i < 9; i++) q += texture(c, vUv + (vec2(i % 3, i / 3) - 1.0) * px * 0.75); q /= 9.0; a.rgb = a.rgb * q.a + q.rgb; } oC = a; }';
export class Stage {
  constructor(canvas, ctx) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: false, powerPreference: 'high-performance' }); r.setPixelRatio(1); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.info.autoReset = false; const gl = this.gl = r.getContext(); gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
    this.quad = new Quad(r); this.sky = new Sky(this.quad); this.env = new Env(); this.ter = new Terrain(this.quad); this.flora = new Flora(); this.town = new Towns(); this.post = new Post(r, this.quad); this.S = new THREE.Scene(); this.C = new THREE.Scene(); this.F = new THREE.Scene(); this.S.matrixWorldAutoUpdate = true; this.solid = new THREE.Group(); this.S.add(this.solid);
    this.cam = { p: new V3(0, 200, 0), q: new Q4(), fov: 55 }; this.cN = new THREE.PerspectiveCamera(55, 1, .4, SPL * 1.15); this.cF = new THREE.PerspectiveCamera(55, 1, SPL, 1.1e6); this.cC = new THREE.PerspectiveCamera(55, 1, .03, 14); this.fN = new THREE.Frustum(); this.fF = new THREE.Frustum(); this.t = 0; this.mix = pass(MIX, val({ t: null, c: null, z: null, on: 0 })); this.rs = 1; this.sunP = new V4(); this.vel = 0; this.lp = new V3(); this.fxu = val({ tD: null, tCl: null, tCz: null, uRes: new V2(), uClOn: 0 }); this.shOn = 1; this.hooks = {};
  }
  async load(on = () => { }) { let n = 0; const k = p => p.then(v => { on(++n / 4); return v; }); await k(W.load()); await Promise.all([k(this.sky.load()), k(this.ter.load()), k(this.flora.load())]); this.S.add(this.ter.near, this.ter.far, this.ter.sea, this.flora.g, this.town.m); this.quality('high'); }
  quality(q) { this.qn = q; const Q = this.Q = QUAL[q]; this.ter.K = Q.K; this.flora.tree = Q.tree; this.ter.u.uTree.value = Q.tree; this.sky.cN = Q.cN; this.sky.cs = Q.cs; this.flora.grassOn = !!Q.grass; if (!this.sh || this.sh.n !== Q.sh) { this.sh?.t.dispose(); this.sh2?.t.dispose(); this.sh = new Shadow(Q.sh); this.sh2 = new Shadow(Math.min(2048, Q.sh)); this.s2p = null; } if (this.W) this.size(this.W, this.H, this.dev, 1); }
  /** W, H у точках екрана; rs додаткове зменшення */
  size(W_, H_, dev, force) { this.W = W_; this.H = H_; this.dev = dev; const k = Math.min(dev, this.Q.dpr) * this.rs, w = Math.round(W_ * k), h = Math.round(H_ * k); if (!force && w === this.w && h === this.h) return; this.w = w; this.h = h; this.r.setSize(w, h, false); this.A?.dispose(); this.B?.dispose(); this.A = target(w, h, { depthBuffer: true, samples: this.Q.msaa }); this.B = target(w, h); this.sky.size(w, h); this.post.size(w, h); }
  /** час і погода місії */
  weather(o) { this.sky.set(o); this.ter.light(this.sky.L); this.ter.u.uSnow.value = o.snow || 0; U.uWet.value = o.wet || 0; this.env.cold = 1; this.post.cold = 3; this.wx = o; this.s2p = null; }
  setCam(p, q, fov) { this.cam.p.copy(p); this.cam.q.copy(q); this.cam.fov = fov; }
  cams(asp) { const c = this.cam; for (const k of [this.cN, this.cF, this.cC]) { k.fov = c.fov; k.aspect = asp; k.quaternion.copy(c.q); k.position.set(0, 0, 0); k.updateProjectionMatrix(); k.updateMatrixWorld(true); } this.fN.setFromProjectionMatrix(M0.multiplyMatrices(this.cN.projectionMatrix, this.cN.matrixWorldInverse)); this.fF.setFromProjectionMatrix(M0.multiplyMatrices(this.cF.projectionMatrix, this.cF.matrixWorldInverse)); }
  /** картинка оптичної станції: малюється перед головним кадром */
  look(q, fov, mode, t, o) { (this.ey ||= new Eye(this)).draw(q, fov, mode, t, o); return this.ey.o.texture; }
  /** o: { cab, post, near } */
  frame(dt, o = {}) {
    this.t += dt; const r = this.r, gl = this.gl, c = this.cam, Q = this.Q; r.info.reset(); U.uTime.value = this.t % 7200; U.uCam.value.copy(c.p); this.vel = this.lp.distanceTo(c.p) / Math.max(dt, 1e-3); this.lp.copy(c.p); this.cN.near = o.nn || .4; this.cams(this.W / this.H); const gh = W.top(c.p.x, c.p.z), agl = c.p.y - gh; this.agl = agl; U.uTanPx.value = 2 * Math.tan(c.fov * Math.PI / 360) / this.h;
    this.sky.setRay(this.cN); this.sky.update(c.p, this.t, this.env); this.ter.select(c.p, this.fN, this.fF, SPL, o.kz || 1); this.flora.update(c.p, [this.fN, this.fF], dt, o.budget ?? (dt > .03 ? 1 : 2), agl, this.vel); this.town.update(c.p, agl, (o.budget ?? 2) * 2); this.hooks.pre?.(dt, this);
    this.shadows(o); gl.depthRange(0, 1); r.setRenderTarget(this.A); r.setClearColor(0, 0); r.clear(true, true, false); const T = this.ter;
    if (o.cab) { gl.depthRange(0, .1); r.setRenderTarget(this.A); r.render(this.C, this.cC); }
    const nv = T.near.visible, fv = T.far.visible, tn = this.flora.nm.map(m => m.visible), gn = this.flora.gm.map(m => m.visible); gl.depthRange(.1, .55); T.far.visible = false; r.setRenderTarget(this.A); this.hooks.pass?.(0); r.render(this.S, this.cN); gl.depthRange(.55, 1); T.far.visible = fv; T.near.visible = false; for (const m of this.flora.nm) m.visible = false; for (const m of this.flora.gm) m.visible = false; this.hooks.pass?.(1); r.setRenderTarget(this.A); r.render(this.S, this.cF); T.near.visible = nv; this.flora.nm.forEach((m, i) => { m.visible = tn[i]; }); this.flora.gm.forEach((m, i) => { m.visible = gn[i]; }); gl.depthRange(0, 1); r.setRenderTarget(this.A); r.render(this.sky.scene, this.cN);
    const cl = o.noCloud ? null : this.sky.clouds(this.A), m = this.mix.uniforms; m.t.value = this.A.texture; m.on.value = cl ? 1 : 0; m.c.value = cl ? cl.textures[0] : null; this.quad.draw(this.mix, this.B); const f = this.fxu; f.tD.value = this.A.texture; f.uRes.value.set(this.w, this.h); f.uClOn.value = cl ? 1 : 0; f.tCl.value = cl ? cl.textures[0] : null; f.tCz.value = cl ? cl.textures[1] : null; this.cF.near = .2; this.cF.updateProjectionMatrix(); this.hooks.fx?.(this); r.setRenderTarget(this.B); r.render(this.F, this.cF); this.cF.near = SPL;
    const s = this.sky, sp = V.copy(s.L).applyQuaternion(Qi.copy(c.q).invert()), tn2 = Math.tan(c.fov * Math.PI / 360); this.sunP.set(sp.x / -sp.z / (tn2 * this.W / this.H) * .5 + .5, sp.y / -sp.z / tn2 * .5 + .5, sp.z < 0 && U.uNight.value < .5 ? 1 : 0, .0047 / tn2 * .5); const n = U.uNight.value; this.post.draw(this.B, o.dst || null, dt, { sun: this.sunP, key: .30 - .13 * n, hi: 3.2 + n * 14, lo: .035, lift: 0, ...o.post });
  }
  /** тіні: техніка поруч (щокадру) і дерева з будівлями (коли око зрушило) */
  shadows(o) {
    const L = this.sky.L, r = this.r, c = this.cam.p; if (!this.shOn || L.y < .02) { U.uShR.value = U.uShR2.value = 0; return; } const s = o.shadow; if (s && s.R > 0) { V.copy(s.p).sub(c); this.sh.draw(r, L, V, s.R, k => { r.render(s.scene, k); }); U.tSh.value = this.sh.d; U.uShM.value.copy(this.sh.m); U.uShR.value = s.R; } else U.uShR.value = 0;
    const near = this.agl < 160 && this.vel < 120; if (!near) { U.uShR2.value = 0; this.s2p = null; return; } const R = 150; if (!this.s2p || this.s2p.distanceTo(c) > 14 || (this.s2f = (this.s2f || 0) + 1) > 240) { this.s2f = 0; const f = V2_.set(0, 0, -1).applyQuaternion(this.cam.q); f.y = 0; f.normalize(); const o2 = V3_.copy(c).addScaledVector(f, 60); o2.y = W.top(o2.x, o2.z); this.s2c = o2.clone(); this.s2p = c.clone(); this.s2o = c.clone(); V.copy(o2).sub(c); this.sh2.draw(r, L, V, R, k => { this.flora.shadow(r, k, L); this.hooks.shadow2?.(k); }); this.s2m = this.sh2.m.clone(); }
    U.tSh2.value = this.sh2.d; U.uShR2.value = R; U.uShM2.value.copy(this.s2m).multiply(M0.makeTranslation(c.x - this.s2o.x, c.y - this.s2o.y, c.z - this.s2o.z));
  }
}
const M0 = new M4(), V = new V3(), V2_ = new V3(), V3_ = new V3(), Qi = new Q4(); void clamp; void smooth;
