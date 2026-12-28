// Розмітка на картинці оптико-електронної станції: рамка супроводу, марка, дані цілі. Однакова на екрані в кабіні й на весь екран
import { CH, ZN } from '../core/oes.js';
import { km, sp } from './pen.js';
const P2 = Math.PI * 2, n0 = (v, k = 0) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(k).replace('.', ',');
/** c полотно; T(рядок, x, y, розмір, o); x,y,w,h рамка картинки; g місце цілі у кадрі; z розмір тексту */
export function mark(c, T, x, y, w, h, O, g, z, big) {
  const cx = x + w / 2, cy = y + h / 2, I = O.info(), hot = O.m > 0, col = O.m === 2 ? '#0d1410' : hot ? '#f4fff6' : '#c9ffd6', bg = O.m === 2 ? 'rgba(255,255,255,.75)' : 'rgba(0,0,0,.75)', u = Math.min(w, h), tr = I.st === 'СУПРОВІД', bl = Math.sin(O.t * 9) > -.2; c.lineCap = 'butt';
  const ln = (L, k) => { for (const [s, q] of [[bg, k + 1.6], [col, k]]) { c.strokeStyle = s; c.lineWidth = q; c.beginPath(); for (const [a, b, d, e] of L) { c.moveTo(a, b); c.lineTo(d, e); } c.stroke(); } }, tx = (s, a, b, q, o = {}) => T(s, a, b, q, { c: col, bg, ...o }); const gr = g ? Math.min(u * .34, Math.max(u * .045, g[2] * h * .62)) : 0, a = Math.max(u * .035, g && O.e ? gr * 1.18 : 0), b = a + u * .075; ln([[cx - b, cy, cx - a, cy], [cx + a, cy, cx + b, cy], [cx, cy + a, cx, cy + b], [cx, cy - b, cx, cy - a]], z * .10);
  { const e = u * .055, m = u * .30, X0 = x + w / 2 - Math.min(w * .44, u * .60), X1 = x + w / 2 + Math.min(w * .44, u * .60), Y0 = cy - m, Y1 = cy + m; if (big) ln([[X0, Y0, X0 + e, Y0], [X0, Y0, X0, Y0 + e], [X1, Y0, X1 - e, Y0], [X1, Y0, X1, Y0 + e], [X0, Y1, X0 + e, Y1], [X0, Y1, X0, Y1 - e], [X1, Y1, X1 - e, Y1], [X1, Y1, X1, Y1 - e]], z * .08); }
  if (g && O.e && O.los && (tr || bl)) { const gx = cx + g[0] * w / 2, gy = cy - g[1] * h / 2, r = gr, q = r * .45; if (Math.abs(g[0]) < 1.05 && Math.abs(g[1]) < 1.05) ln(tr ? [[gx - r, gy - r, gx + r, gy - r], [gx + r, gy - r, gx + r, gy + r], [gx + r, gy + r, gx - r, gy + r], [gx - r, gy + r, gx - r, gy - r]] : [[gx - r, gy - r, gx - q, gy - r], [gx - r, gy - r, gx - r, gy - q], [gx + r, gy - r, gx + q, gy - r], [gx + r, gy - r, gx + r, gy - q], [gx + r, gy + r, gx + q, gy + r], [gx + r, gy + r, gx + r, gy + q], [gx - r, gy + r, gx - q, gy + r], [gx - r, gy + r, gx - r, gy + q]], z * .11); }
  return { I, col, tx, ln, cx, cy };
}
/** усі написи по краях: для екрана в кабіні */
export function plate(c, T, w, h, O, g) {
  const z = h * .052, { I, tx, col } = mark(c, T, 0, 0, w, h, O, g, z, 0), m = w * .028, r = w - m; tx('ОЕС', m, m + z * .5, z * 1.1, { b: 1 }); tx(CH[O.m], m + z * 2.6, m + z * .5, z, {}); tx(ZN[O.z], m, m + z * 1.8, z); const s = Math.floor(O.t), f = Math.floor(O.t * 25) % 25, p2 = v => String(v).padStart(2, '0'); tx(`${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}:${p2(f)}`, r, m + z * .5, z, { a: 'right' });
  tx(I.st, w / 2, h - m - z * .55, z * 1.08, { a: 'center', b: 1 }); if (O.e) { tx('Д ' + km(I.d) + ' км', m, h - m - z * 1.9, z); tx('V ' + sp(I.v) + ' м/с', m, h - m - z * .55, z); tx('H ' + km(I.h) + ' км', r, h - m - z * 1.9, z, { a: 'right' }); if (I.n) tx(I.cls, r, m + z * 1.8, z * .95, { a: 'right' }); } tx('β ' + n0(I.az, 1) + '°', r, h / 2 - z * .7, z * .95, { a: 'right' }); tx('ε ' + n0(I.el, 1) + '°', r, h / 2 + z * .6, z * .95, { a: 'right' });
  // шкала кута місця ліворуч
  c.strokeStyle = col; c.lineWidth = 1.5; const X = m + 3, H = h * .36, Y = h / 2 + H / 2; c.beginPath(); c.moveTo(X, Y); c.lineTo(X, Y - H); for (let i = 0; i <= 9; i++) { c.moveTo(X, Y - H * i / 9); c.lineTo(X + (i % 3 ? 6 : 12), Y - H * i / 9); } c.stroke(); c.fillStyle = col; const k = Y - H * Math.max(0, Math.min(1, I.el / 90)); c.beginPath(); c.moveTo(X + 14, k); c.lineTo(X + 24, k - 6); c.lineTo(X + 24, k + 6); c.fill();
}
void P2;
