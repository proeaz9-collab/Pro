// Спільне для малювання: проходи на весь екран, цілі, завантаження текстур
import * as THREE from '../../lib/three.min.js';
import { ROOT, loadImage, pixels } from '../env.js';
export { THREE, ROOT };
export const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, M3 = THREE.Matrix3, M4 = THREE.Matrix4, Q4 = THREE.Quaternion, C3 = THREE.Color;
export const val = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
export const FS_HEAD = 'precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; in vec2 vUv; layout(location=0) out vec4 oC;\n';
const VS = 'in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export const pass = (fs, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS_HEAD + fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...o });
export const raw = (vs, fs, u, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'precision highp float; precision highp int;\n' + vs, fragmentShader: 'precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DArray; layout(location=0) out vec4 oC;\n' + fs, uniforms: u, ...o });
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
export class Quad { constructor(r) { this.r = r; this.m = new THREE.Mesh(tri, null); this.m.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.m); this.s.matrixWorldAutoUpdate = false; this.c = new THREE.Camera(); } draw(mat, rt) { this.m.material = mat; this.r.setRenderTarget(rt); this.r.render(this.s, this.c); } }
export const HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
export const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { ...HF, ...o });
export const blank = (r = 0, g = 0, b = 0, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
export const BLACK = blank(), GREY = blank(128, 128, 128), WHITE = blank(255, 255, 255);
export async function tex(url, o = {}) { const t = new THREE.Texture(await loadImage(ROOT + url)); t.flipY = false; if (o.srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = o.an || 4; t.wrapS = o.wrap === 0 ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.wrapT = o.rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; if (o.near) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; } t.needsUpdate = true; return t; }
/** один канал картинки окремою текстурою: вчетверо менше пам'яті */
export async function texR(url, o = {}) { const im = await loadImage(ROOT + url), p = pixels(im), n = im.width * im.height, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = p[i * 4]; const t = new THREE.DataTexture(a, im.width, im.height, THREE.RedFormat, THREE.UnsignedByteType); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.wrapT = o.rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = o.an || 4; t.needsUpdate = true; t.userData.a = a; return t; }
export const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const GN = `float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float h31(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`;

/** геометрія без відсікання: рушій не рахує її межі */
export const BIG = g => { g.boundingSphere = new THREE.Sphere(new V3(), 1e9); return g; };
