// Доступ до файлів і полотен. У перевірках поза браузером ці функції підміняє globalThis.__env
const X = globalThis.__env || {};
export const ROOT = new URL('../', import.meta.url).href;
export const makeCanvas = X.makeCanvas || ((w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; });
export const loadJSON = X.loadJSON || (async u => { const r = await fetch(u); if (!r.ok) throw new Error('Немає файлу ' + u); return r.json(); });
/** двійкові дані лежать у json як base64: такі файли відкриваються в усіх, хто має посилання */
export const loadBin = X.loadBin || (async u => { const { b64 } = await loadJSON(u.replace(/\.bin$/, '.b64.json')); const s = atob(b64), n = s.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = s.charCodeAt(i); return a.buffer; });
const viaImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => { }) : Promise.resolve()).then(() => ok(i)); i.onerror = () => no(new Error('Картинка не відкрилась: ' + src)); i.src = src; });
export const loadImage = X.loadImage || (u => viaImg(u).catch(async () => { const r = await fetch(u); if (!r.ok) throw new Error('Немає файлу ' + u); return viaImg(URL.createObjectURL(await r.blob())); }));
export function pixels(im) { const w = im.width, h = im.height, c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); return x.getImageData(0, 0, w, h).data; }
export const newWorker = X.newWorker !== undefined ? X.newWorker : (u => { try { return new Worker(u, { type: 'module' }); } catch (e) { return null; } });
export const store = { get(k, d) { try { const v = localStorage.getItem('nebokrai.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nebokrai.' + k, JSON.stringify(v)); } catch (e) { /* без збереження */ } } };
export const inflated = async (u, n) => { const { inflate } = await import('./view/inflate.js'); return inflate(new Uint8Array(await loadBin(u)), n); };
