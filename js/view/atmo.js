// Атмосфера: розсіювання Релея й Мі, озон, таблиці прозорості та багаторазового розсіювання, та сама модель на процесорі
import { THREE, V3, pass, target, val, smooth } from './gfx.js';
const e3 = a => a.map(v => v * 1e-3);
// довжини в км гри; bR, bM: розсіювання на км біля поверхні, aM: поглинання пилом
export const AIR = {
  // справжні довжини: стовп повітря 80 км, імла вище чи нижче залежно від погоди
  land: { top: 80, HR: 8, HM: 1.25, bR: e3([5.8, 13.56, 33.1]), bM: e3([4.4, 4.4, 4.4]), aM: e3([.5, .5, .5]), g: .78, oz: e3([.65, 1.88, .085]), ozh: 25, ozw: 15, alb: .18 }
};
export const ATMO = `
uniform float aR, aTop, aHR, aHM, aG, aOzH, aOzW, aAlb; uniform vec3 aBR, aBM, aAM, aOz; uniform vec4 aHz; uniform sampler2D aTr, aMs;
void med(float h, out vec3 sR, out float sMk, out vec3 sM, out vec3 ext){ h = max(h, 0.0); float dR = exp(-h / aHR), dM = exp(-h / aHM) + aHz.z * exp(-(h - aHz.x) * (h - aHz.x) / (aHz.y * aHz.y)); sR = aBR * dR; sM = aBM * dM; sMk = dM; ext = sR + sM + aAM * dM + aOz * max(0.0, 1.0 - abs(h - aOzH) / aOzW); }
vec2 trUv(float r, float mu){ float H = sqrt(aTop * (2.0 * aR + aTop)), rho = sqrt(max(0.0, (r - aR) * (r + aR))); float d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + (aR + aTop) * (aR + aTop)))); float a = aR + aTop - r, b = rho + H; return vec2((d - a) / max(b - a, 1e-5), rho / H); }
vec3 sunT(float r, float mu){ r = clamp(r, aR + 0.001, aR + aTop); vec2 u = trUv(r, mu); vec3 t = texture(aTr, vec2(0.5 / 256.0 + u.x * 255.0 / 256.0, 0.5 / 64.0 + u.y * 63.0 / 64.0)).rgb; float sh = aR / r, ch = -sqrt(max(0.0, 1.0 - sh * sh)); return t * smoothstep(ch - 0.0045 , ch + 0.0045, mu); }
vec3 msT(float r, float mu){ return texture(aMs, vec2(0.5 + 0.5 * mu, clamp((r - aR) / aTop, 0.0, 1.0)) * (31.0 / 32.0) + 0.5 / 32.0).rgb; }
vec2 hitS(vec3 o, vec3 d, float R){ float b = dot(o, d); vec3 q = o - d * b; float h = R * R - dot(q, q); if (h < 0.0) return vec2(-1.0); h = sqrt(h); return vec2(-b - h, -b + h); }
float phR(float c){ return 0.0596831 * (1.0 + c * c); } float phM(float c, float g){ float g2 = g * g; return 0.1193662 * (1.0 - g2) * (1.0 + c * c) / ((2.0 + g2) * pow(max(1.0 + g2 - 2.0 * g * c, 1e-3), 1.5)); }`;
const FT = ATMO.replace('uniform sampler2D aTr, aMs;', '').replace(/vec3 sunT[^\n]*\n/, '').replace(/vec3 msT[^\n]*\n/, '') + `
void main(){ vec2 uv = (vUv * vec2(256.0, 64.0) - 0.5) / vec2(255.0, 63.0); float H = sqrt(aTop * (2.0 * aR + aTop)), rho = H * uv.y, r = sqrt(rho * rho + aR * aR), a = aR + aTop - r, b = rho + H, d = a + uv.x * (b - a); float mu = d < 1e-4 ? 1.0 : clamp((H * H - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0);
 vec3 t = vec3(0.0); const float N = 48.0; for (float i = 0.0; i < N; i++) { float x = (i + 0.5) / N * d, h = sqrt(r * r + x * x + 2.0 * r * mu * x) - aR; vec3 sR, sM, ext; float k; med(h, sR, k, sM, ext); t += ext * d / N; } oC = vec4(exp(-t), 1.0); }`;
const FM = ATMO + `
void main(){ vec2 uv = clamp((vUv * 32.0 - 0.5) / 31.0, 0.0, 1.0); float mu = uv.x * 2.0 - 1.0, r = aR + 0.01 + uv.y * (aTop - 0.02); vec3 L = vec3(sqrt(max(0.0, 1.0 - mu * mu)), mu, 0.0), o = vec3(0.0, r, 0.0), S = vec3(0.0), F = vec3(0.0);
 for (int i = 0; i < 8; i++) for (int j = 0; j < 8; j++) { float a = 6.28318 * (float(i) + 0.5) / 8.0, c = 1.0 - 2.0 * (float(j) + 0.5) / 8.0, s = sqrt(1.0 - c * c); vec3 d = vec3(cos(a) * s, c, sin(a) * s); vec2 g = hitS(o, d, aR), t = hitS(o, d, aR + aTop); float te = g.x > 0.0 ? g.x : t.y; vec3 T = vec3(1.0), l = vec3(0.0), f = vec3(0.0); const float N = 18.0; for (float k = 0.0; k < N; k++) { float x = (k + 0.4) / N * te; vec3 p = o + d * x; float q = length(p); vec3 sR, sM, ext; float m; med(q - aR, sR, m, sM, ext); vec3 sc = sR + sM, e = exp(-ext * te / N), w = (1.0 - e) / max(ext, 1e-7) * T; l += w * sc * sunT(q, dot(p, L) / q) * 0.0795775; f += w * sc; T *= e; } if (g.x > 0.0) { vec3 p = normalize(o + d * te); l += T * aAlb * max(dot(p, L), 0.0) * sunT(aR + 0.002, dot(p, L)) * 0.31831; } S += l / 64.0; F += f / 64.0; }
 oC = vec4(S / (1.0 - min(F, vec3(0.94))), 1.0); }`;
export class Air {
  constructor(id, R, haze = 1) {
    const a = this.a = { ...AIR[id] }; a.bM = a.bM.map(v => v * haze); a.aM = a.aM.map(v => v * haze); this.id = id; this.R = R / 1000; this.top = a.top;
    this.u = val({ aR: this.R, aTop: a.top, aHR: a.HR, aHM: a.HM, aG: a.g, aOzH: a.ozh, aOzW: a.ozw, aAlb: a.alb, aBR: new V3(...a.bR), aBM: new V3(...a.bM), aAM: new V3(...a.aM), aOz: new V3(...a.oz), aHz: new THREE.Vector4(...(a.haze ? [a.haze[0], a.haze[1], a.haze[4] / (a.bM[0] + a.aM[0]) * .05, 0] : [0, 1, 0, 0])), aTr: null, aMs: null });
  }
  bake(q) { if (this.t1) return; this.t1 = target(256, 64); this.t2 = target(32, 32); const a = pass(FT, this.u), b = pass(FM, this.u); q.draw(a, this.t1); this.u.aTr.value = this.t1.texture; q.draw(b, this.t2); this.u.aMs.value = this.t2.texture; a.dispose(); b.dispose(); this.tables(); }
  drop() { this.t1?.dispose(); this.t2?.dispose(); this.t1 = null; this.u.aTr.value = this.u.aMs.value = null; }
  // ---- на процесорі: колір сонця, освітленість неба, кольори зеніту й обрію
  ext(h, o) { const a = this.a, dR = Math.exp(-h / a.HR), dM = Math.exp(-h / a.HM), z = Math.max(0, 1 - Math.abs(h - a.ozh) / a.ozw); for (let i = 0; i < 3; i++) o[i] = a.bR[i] * dR + (a.bM[i] + a.aM[i]) * dM + a.oz[i] * z; return o; }
  /** прозорість до сонця з висоти h км, mu: косинус від зеніту */
  sun(h, mu, o = [1, 1, 1]) { const R = this.R, r = R + Math.max(.001, h), sh = R / r, ch = -Math.sqrt(Math.max(0, 1 - sh * sh)); if (h >= this.top && mu > 0) { o[0] = o[1] = o[2] = 1; return o; } const vis = smooth(ch - .0045, ch + .0045, mu); const T2 = R + this.top, D = r * r * (mu * mu - 1) + T2 * T2; if (D < 0) { o[0] = o[1] = o[2] = 1; return o; } const te = -r * mu + Math.sqrt(D), t0 = Math.max(0, r > T2 ? -r * mu - Math.sqrt(D) : 0), N = 24, x = [0, 0, 0], s = [0, 0, 0]; for (let i = 0; i < N; i++) { const t = t0 + (i + .5) / N * (te - t0); this.ext(Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - R), x); for (let k = 0; k < 3; k++) s[k] += x[k] * (te - t0) / N; } for (let k = 0; k < 3; k++) o[k] = Math.exp(-s[k]) * vis; return o; }
  /** яскравість неба в напрямі d (1 - яскравість сонця), із висоти h */
  sky(h, d, L, o = [0, 0, 0], N = 14) {
    const a = this.a, R = this.R, r = R + h, mu = d[1], T2 = R + this.top, D = r * r * (mu * mu - 1) + T2 * T2; o[0] = o[1] = o[2] = 0; if (D < 0) return o; let te = -r * mu + Math.sqrt(D), t0 = r > T2 ? -r * mu - Math.sqrt(D) : 0; if (te < 0) return o; t0 = Math.max(0, t0); const g = r * r * (mu * mu - 1) + R * R; if (g > 0 && mu < 0) te = Math.min(te, -r * mu - Math.sqrt(g)); const c = d[0] * L[0] + d[1] * L[1] + d[2] * L[2], pr = .0596831 * (1 + c * c), g1 = a.g, pm = .1193662 * (1 - g1 * g1) * (1 + c * c) / ((2 + g1 * g1) * Math.pow(1 + g1 * g1 - 2 * g1 * c, 1.5)), T = [1, 1, 1], s = [0, 0, 0], x = [0, 0, 0];
    for (let i = 0; i < N; i++) { const q0 = i / N, q1 = (i + 1) / N, t = t0 + (te - t0) * ((i + .5) / N) ** 2, dt = (te - t0) * (q1 * q1 - q0 * q0), px = d[0] * t, py = r + d[1] * t, pz = d[2] * t, l = Math.hypot(px, py, pz), hh = l - R, ms = (px * L[0] + py * L[1] + pz * L[2]) / l; this.sun(hh, ms, s); this.ext(Math.max(0, hh), x); const dR = Math.exp(-hh / a.HR), dM = Math.exp(-hh / a.HM); const amb = smooth(-.16, .30, ms); for (let k = 0; k < 3; k++) { const e = Math.exp(-x[k] * dt), sc = a.bR[k] * dR * pr + a.bM[k] * dM * pm, m = (a.bR[k] * dR + a.bM[k] * dM) * .085 * amb * (.35 + .65 * Math.min(1, a.bR[k] * a.HR * 1.6 + a.bM[k] * a.HM)); o[k] += T[k] * (1 - e) / Math.max(1e-9, x[k]) * (sc * s[k] + m); T[k] *= e; } } return o;
  }
  tables() { // освітленість від неба на рівні поверхні залежно від висоти сонця
    this.irr = []; for (let i = 0; i < 24; i++) { const mu = -.35 + 1.35 * i / 23, L = [Math.sqrt(Math.max(0, 1 - mu * mu)), mu, 0], E = [0, 0, 0], o = [0, 0, 0]; for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) { const c = Math.sqrt((b + .5) / 4), s = Math.sqrt(1 - c * c), p = (a + .5) / 6 * Math.PI; this.sky(.02, [Math.cos(p) * s, c, Math.sin(p) * s], L, o, 10); for (let k = 0; k < 3; k++) E[k] += o[k] * Math.PI / 24; } this.irr.push(E); }
    const t = new Float32Array(24 * 4); this.irr.forEach((E, i) => { t.set(E, i * 4); t[i * 4 + 3] = 1; }); const h = new Uint16Array(t.length); for (let i = 0; i < t.length; i++) h[i] = THREE.DataUtils.toHalfFloat(t[i]); const x = new THREE.DataTexture(h, 24, 1, THREE.RGBAFormat, THREE.HalfFloatType); x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; this.irrT = x;
  }
  irrAt(mu, o) { const x = Math.min(22.999, Math.max(0, (mu + .35) / 1.35 * 23)), i = Math.floor(x), f = x - i, a = this.irr[i], b = this.irr[i + 1]; for (let k = 0; k < 3; k++) o[k] = a[k] + (b[k] - a[k]) * f; return o; }
}
