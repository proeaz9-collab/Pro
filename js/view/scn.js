// Спільне світло сцени: сонце, небо, імла, тіні від гір, хмар і техніки. Усі поверхні беруть звідси
import { THREE, V2, V3, V4, M4, val, blank, raw, WHITE, BLACK, GN, clamp, smooth, lerp } from './gfx.js';
import { Air, ATMO } from './atmo.js';
import { W } from '../core/world.js';
export const EW = 64, EH = 32, RE = 6371;
const toH = THREE.DataUtils.toHalfFloat;
/** спільні величини всіх шейдерів сцени */
export const U = val({
  uCam: new V3(), uSun: new V3(0, 1, 0), uSunC: new V3(10, 10, 10), uSH: Array.from({ length: 9 }, () => new V3()), tEnv: null, tSky: null, tTer: null, tHt: null, tDt: null, tAm: null, tLand: null, tBig: null, tTe2: null, tH2: null, tIx: null, tSg: null, tTx: null, tTw: null, tDn: null, uBig: new V4(-160000, -224000, 512000, 2048), uHq: new V4(.2, -200, 1, -300), uLk: Array.from({ length: 6 }, () => new V4()), uSt: Array.from({ length: 12 }, () => new V4()), tN3: null, tCol: null, tNrm: null, tWv: null, tSh: WHITE, uShM: new M4(), uShR: 0, tSh2: WHITE, uShM2: new M4(), uShR2: 0,
  uTime: 0, uWind: new V2(4, 2), uCl: new V4(1500, 3300, .45, 7), uFogR: new V3(5.8e-6, 13.56e-6, 33.1e-6), uFogM: 4.9e-6, uFogH: new V2(8000, 1250), uPl: Array.from({ length: 4 }, () => new V4()), uPlC: Array.from({ length: 4 }, () => new V3()), uNight: 0, uWet: 0, uHot: 0, uTanPx: .001, uMap: new V2(64000, 2048), uScorch: Array.from({ length: 10 }, () => new V4(0, 0, 0, 0))
});
export const SCN = `
uniform vec3 uCam, uSun, uSunC, uSH[9], uFogR; uniform sampler2D tEnv, tSky, tTer, tSh, tSh2; uniform sampler3D tN3; uniform mat4 uShM, uShM2; uniform float uTime, uFogM, uShR, uShR2, uNight, uWet, uHot; uniform vec2 uWind, uFogH, uMap; uniform vec4 uBig; uniform sampler2D tTe2; uniform vec4 uCl, uPl[4]; uniform vec3 uPlC[4];
${GN}
vec2 dirUv(vec3 d){ float el = asin(clamp(d.y, -1.0, 1.0)); return vec2(atan(d.z, d.x) * 0.15915494, 0.5 + 0.5 * sign(el) * sqrt(abs(el) * 0.63661977)); }
vec3 skyAt(vec3 d){ return textureLod(tSky, dirUv(d), 0.0).rgb; }
vec3 env(vec3 d, float r){ return textureLod(tEnv, dirUv(d), r * 4.6).rgb; }
vec3 irr(vec3 q){ float x = q.x, y = q.y, z = q.z; vec3 e = uSH[0] * 0.282095 + uSH[1] * 0.488603 * y + uSH[2] * 0.488603 * z + uSH[3] * 0.488603 * x + uSH[4] * 1.092548 * x * y + uSH[5] * 1.092548 * y * z + uSH[6] * 0.315392 * (3.0 * z * z - 1.0) + uSH[7] * 1.092548 * x * z + uSH[8] * 0.546274 * (x * x - y * y); return max(e, vec3(0.0)); }
/** покриття хмарами над точкою (м) */
float cloudCov(vec2 p, float lod){ vec2 q = (p + uWind * uTime) * 1e-3; float a = textureLod(tN3, vec3(q / 43.0, 0.31), lod).r, b = textureLod(tN3, vec3(q / 11.0, 0.77), lod + 1.5).r; float v = a * 0.62 + b * 0.38; return smoothstep(0.0, 0.34, v - mix(0.72, 0.24, uCl.z)); }
float cloudSh(vec3 w){ if (uCl.z < 0.02 || uSun.y < 0.03) return 1.0; float t = (uCl.x + 500.0 - w.y) / uSun.y; if (t < 0.0) return 1.0; float c = cloudCov(w.xz + uSun.xz * t, 0.0); return 1.0 - 0.82 * smoothstep(0.10, 0.75, c); }
/** повітря між оком і точкою: rel від ока, м */
void airT(vec3 rel, out vec3 T){ float d = length(rel), y0 = uCam.y, y1 = uCam.y + rel.y; vec2 H = uFogH; float e0 = exp(-max(y0, 0.0) / H.x), e1 = exp(-max(y1, 0.0) / H.x), m0 = exp(-max(y0, 0.0) / H.y), m1 = exp(-max(y1, 0.0) / H.y); float dy = y1 - y0; float r = abs(dy) < 1.0 ? e0 : H.x * (e0 - e1) / dy, m = abs(dy) < 1.0 ? m0 : H.y * (m0 - m1) / dy; T = exp(-(uFogR * r + uFogM * m) * d); }
vec3 aerial(vec3 c, vec3 rel){ if (uHot > 0.5) return mix(vec3(0.17), c, exp(-length(rel) * 2.6e-5)); vec3 T; airT(rel, T); vec3 d = normalize(rel); float dn = smoothstep(0.02, 0.45, -d.y); d.y = max(d.y, 0.006); vec3 L = skyAt(normalize(d)); return c * T + L * mix(vec3(1.0), vec3(0.62, 0.60, 0.52), dn) * (1.0 - T); }
float shTap(sampler2D t, mat4 M, vec3 w, float n, float bias){ vec4 q = M * vec4(w, 1.0); vec3 c = q.xyz; if (any(lessThan(c, vec3(0.002))) || any(greaterThan(c, vec3(0.998)))) return -1.0; vec2 px = 1.0 / vec2(textureSize(t, 0)); float s = 0.0, a = ign(gl_FragCoord.xy) * 6.2832; for (float i = 0.0; i < n; i++) { float r = sqrt((i + 0.5) / n) * 2.0, k = a + i * 2.39996; s += step(c.z - bias - r * bias * 0.25, texture(t, c.xy + vec2(cos(k), sin(k)) * r * px).r); } return s / n; }
/** тінь від техніки поруч; w від ока */
float nearSh(vec3 w, vec3 n){ if (uShR > 0.0) { float s = shTap(tSh, uShM, w + n * uShR * 0.0016, 9.0, 0.0008); if (s >= 0.0) return s; } if (uShR2 > 0.0) { float s = shTap(tSh2, uShM2, w + n * uShR2 * 0.0022, 6.0, 0.0010); if (s >= 0.0) return s; } return 1.0; }
bool inMap(vec2 p){ return max(abs(p.x), abs(p.y)) < 31999.0; }
/** нормаль xz, тінь гір, відкритість неба */
vec4 terAt(vec2 p){ vec4 t; if (inMap(p)) t = texture(tTer, p / uMap.x + 0.5); else { vec2 f = mod((p - uBig.xy) / uBig.z, 2.0); t = texture(tTe2, 1.0 - abs(f - 1.0)); t.xy = mix(t.xy, 1.0 - t.xy, step(1.0, f)); } t.xy = t.xy * 2.0 - 1.0; t.xy *= abs(t.xy); return t; }
/** тінь від гір і хмар, для речей над землею слабшає */
float farSh(vec3 w, float up){ vec4 t = terAt(w.xz); return mix(t.b, 1.0, clamp(up / 60.0, 0.0, 1.0)) * cloudSh(w); }
vec3 points(vec3 rel, vec3 n, float wrap){ vec3 s = vec3(0.0); for (int i = 0; i < 4; i++) { if (uPl[i].w <= 0.0) continue; vec3 l = uPl[i].xyz - rel; float q = dot(l, l); s += uPlC[i] * uPl[i].w / (q + 6.0) * (wrap + (1.0 - wrap) * max(dot(n, l) * inversesqrt(q + 0.01), 0.0)); } return s; }
float dGGX(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d + 1e-7); }
float visG(float nl, float nv, float a){ float k = a * 0.5 + 0.02; return 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)); }`;
/** небо довкола для відбиттів і розсіяного світла; рахується на процесорі по кілька рядків */
export class Env {
  constructor() { this.d = new Uint16Array(EW * EH * 4); this.f = new Float32Array(EW * EH * 3); const t = this.t = new THREE.DataTexture(this.d, EW, EH, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; this.row = 0; this.sh = U.uSH.value; this.sn = Array.from({ length: 9 }, () => new V3()); this.cold = 1; U.tEnv.value = t; }
  /** air: повітря, L: напрям світила, E: колір і сила, h: висота км, o: { base, cover, gnd } */
  update(air, L, E, h, o) {
    const l = [L.x, L.y, L.z], c = [0, 0, 0], s = [0, 0, 0], w = [0, 0, 0], rows = this.cold ? EH : 1, cov = o.cover * smooth(9, 3, h); air.sun(.05, l[1], s); air.irrAt(l[1], w); const G = [0, 1, 2].map(k => (s[k] * Math.max(0, l[1]) * (1 - cov * .55) + w[k]) * o.gnd[k] * .318), lumC = [0, 1, 2].map(k => (s[k] * Math.max(.02, l[1]) * .30 + w[k] * .32));
    for (let q = 0; q < rows; q++) {
      const j = this.row; this.row = (this.row + 1) % EH; const v = (j + .5) / EH, el = (v > .5 ? 1 : -1) * ((v - .5) * 2) ** 2 * Math.PI / 2, ce = Math.cos(el), se = Math.sin(el); for (let i = 0; i < EW; i++) {
        const a = (i + .5) / EW * 2 * Math.PI, d = [Math.cos(a) * ce, Math.max(se, .012), Math.sin(a) * ce]; air.sky(Math.max(.01, h), d, l, c, 7); const n = j * EW + i; let K = [0, 0, 0]; if (se < 0) { const f = smooth(0, .22, -se); for (let k = 0; k < 3; k++) K[k] = c[k] * (1 - f) + G[k] * f; } else { const m = cov * (.35 + .55 * smooth(.02, .3, se)); for (let k = 0; k < 3; k++) K[k] = c[k] * (1 - m) + lumC[k] * m; }
        const B = o.base; for (let k = 0; k < 3; k++) { const e = K[k] * (k === 0 ? E.x : k === 1 ? E.y : E.z) + B[k] * (se < 0 ? .35 : 1); this.f[n * 3 + k] = e; this.d[n * 4 + k] = toH(Math.min(900, e)); } this.d[n * 4 + 3] = 15360;
      }
      if (this.row === 0) { this.t.needsUpdate = true; this.proj(); if (this.cold) for (let k = 0; k < 9; k++) this.sh[k].copy(this.sn[k]); this.cold = 0; }
    } for (let k = 0; k < 9; k++) this.sh[k].lerp(this.sn[k], .1);
  }
  proj() { const S = this.sn; for (const q of S) q.set(0, 0, 0); const A = [Math.PI, 2.094395, 2.094395, 2.094395, .785398, .785398, .785398, .785398, .785398]; for (let j = 0; j < EH; j++) { const v0 = j / EH, v1 = (j + 1) / EH, E = v => (v > .5 ? 1 : -1) * ((v - .5) * 2) ** 2 * Math.PI / 2, el = E((v0 + v1) / 2), dA = (Math.sin(E(v1)) - Math.sin(E(v0))) * 2 * Math.PI / EW, y = Math.sin(el), c = Math.cos(el); for (let i = 0; i < EW; i++) { const a = (i + .5) / EW * 2 * Math.PI, x = Math.cos(a) * c, z = Math.sin(a) * c, n = (j * EW + i) * 3, r = Math.min(this.f[n], 40), g = Math.min(this.f[n + 1], 40), b = Math.min(this.f[n + 2], 40), Y = [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)]; for (let k = 0; k < 9; k++) { const w = Y[k] * dA * A[k]; S[k].x += r * w; S[k].y += g * w; S[k].z += b * w; } } } }
}
/** карта глибини від сонця */
export class Shadow {
  constructor(n) { this.n = n; this.make(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100); this.m = new M4(); this.v = new V3(); }
  make() { this.t?.dispose(); const d = new THREE.DepthTexture(this.n, this.n, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; this.t = new THREE.WebGLRenderTarget(this.n, this.n, { depthTexture: d, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.d = d; }
  /** центр c від ока, радіус R, f(cam): що малювати */
  draw(r, sun, c, R, f) { const k = this.cam; k.left = k.bottom = -R; k.right = k.top = R; k.near = 1; k.far = R * 8; k.up.copy(Math.abs(sun.y) > .95 ? this.v.set(1, 0, 0) : this.v.set(0, 1, 0)); k.position.copy(c).addScaledVector(sun, R * 4); k.lookAt(c); k.updateMatrixWorld(true); k.updateProjectionMatrix(); this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse); r.setRenderTarget(this.t); r.clear(true, true, false); f(k); }
}
void raw; void blank; void BLACK; void clamp; void lerp; void W; void ATMO; void Air;
