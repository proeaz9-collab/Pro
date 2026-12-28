// Оптико-електронна станція: друга вузька камера, картинка з неї йде на екран у кабіні
import { THREE, V3, Q4, M4, pass, val, target, clamp, GN } from './gfx.js';
import { U } from './scn.js';
export const EW = 448, EH = 336;
/** режими: 0 телекамера, 1 тепловізор білий, 2 тепловізор чорний */
const FS = GN + `uniform sampler2D t; uniform float mode, time, gain, warp; uniform vec2 px;
void main(){ vec2 uv = vUv; float ln = floor(uv.y / px.y); uv.x += (h21(vec2(ln, floor(time * 25.0))) - 0.5) * px.x * 0.9 + warp * 0.05 * (h21(vec2(floor(ln / 7.0), floor(time * 13.0))) - 0.5); vec3 c = texture(t, uv).rgb; if (any(isnan(c))) c = vec3(0.0);
 vec3 e = (texture(t, uv + vec2(px.x, 0.0)).rgb + texture(t, uv - vec2(px.x, 0.0)).rgb + texture(t, uv + vec2(0.0, px.y)).rgb + texture(t, uv - vec2(0.0, px.y)).rgb) * 0.25; const vec3 Y = vec3(0.30, 0.59, 0.11); float n = h21(gl_FragCoord.xy + floor(time * 25.0) * 17.0) - 0.5; vec3 k;
 if (mode < 0.5) { c = max(c + (c - e) * 0.7, 0.0) * gain; c = 1.0 - exp(-c * 1.55); float y = dot(c, Y); k = mix(vec3(y), c, 0.42) * vec3(0.95, 1.02, 0.98); k = pow(max(k, 0.0), vec3(0.4545)); k += n * 0.045; }
 else { float y = dot(c, Y), q = dot(e, Y); y = max(mix(y, q, 0.35), 0.0) * gain; y = y / (y + 0.42) * 1.18; y = clamp(pow(y, 1.25), 0.0, 1.0); y += n * 0.050 + (h21(vec2(gl_FragCoord.x, 3.0)) - 0.5) * 0.022; if (mode > 1.5) y = 0.93 - y; k = vec3(y) * vec3(0.95, 1.0, 0.98); }
 vec2 d = vUv - 0.5; k *= 1.0 - 0.32 * smoothstep(0.16, 0.5, dot(d, d)); k += n * warp * 0.4; oC = vec4(clamp(k, 0.0, 1.0), 1.0); }`;
const NONE = { intersectsBox: () => false, intersectsSphere: () => false }, M = new M4(), V = new V3(), Qa = new Q4();
export class Eye {
  constructor(st) { this.st = st; this.A = target(EW, EH, { depthBuffer: true, samples: 4 }); this.B = target(EW, EH); this.o = target(EW, EH, { type: THREE.UnsignedByteType }); this.cam = new THREE.PerspectiveCamera(10, EW / EH, 24, 1.1e6); this.f = new THREE.Frustum(); this.m = pass(FS, val({ t: null, mode: 0, time: 0, gain: 1, warp: 0, px: new THREE.Vector2(1 / EW, 1 / EH) })); this.none = NONE; }
  /** намалювати кадр: q напрям, fov поле, mode канал; око там само, де головна камера */
  draw(q, fov, mode, t, o = {}) {
    const st = this.st, r = st.r, gl = st.gl, c = this.cam, cp = st.cam.p, T = st.ter, F = st.flora; c.fov = fov; c.position.set(0, 0, 0); c.quaternion.copy(q); c.updateProjectionMatrix(); c.updateMatrixWorld(true); this.f.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const tan = Math.tan(fov * Math.PI / 360), hot = U.uHot.value, px = U.uTanPx.value, sh = U.uShR.value, sh2 = U.uShR2.value; U.uHot.value = mode ? 1 : 0; U.uTanPx.value = 2 * tan / EH; U.uShR.value = U.uShR2.value = 0; U.uCam.value.copy(cp);
    st.sky.setRay(c); T.select(cp, NONE, this.f, 0, clamp(.55 / tan * EH / 1500, .5, 4.5)); const vis = [...F.nm, ...F.gm, st.solid, ...(o.hide || [])].map(m => [m, m.visible]); for (const [m] of vis) m.visible = false; st.hooks.eye?.(this.f, clamp(.55 / tan, 1, 12)); gl.depthRange(0, 1); r.setRenderTarget(this.A); r.setClearColor(0, 0); r.clear(true, true, false); r.render(st.S, c); r.setRenderTarget(this.A); r.render(st.sky.scene, c); st.mix.uniforms.t.value = this.A.texture; st.mix.uniforms.on.value = 0; st.quad.draw(st.mix, this.B); const f = st.fxu, k = [f.tD.value, f.uClOn.value]; f.tD.value = this.A.texture; f.uRes.value.set(EW, EH); f.uClOn.value = 0; st.hooks.fxq?.(q); r.setRenderTarget(this.B); r.render(st.F, c); f.tD.value = k[0]; f.uClOn.value = k[1]; f.uRes.value.set(st.w, st.h);
    const u = this.m.uniforms; u.t.value = this.B.texture; u.mode.value = mode; u.time.value = t % 50; u.gain.value = o.gain ?? 1; u.warp.value = o.warp || 0; st.quad.draw(this.m, this.o); for (const [m, v] of vis) m.visible = v; U.uHot.value = hot; U.uTanPx.value = px; U.uShR.value = sh; U.uShR2.value = sh2; void V; void Qa;
  }
}
