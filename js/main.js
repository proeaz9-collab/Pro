// Запуск у браузері: полотна, шрифти, дотики, клавіші, кадри
import { Game } from './game.js';
const $ = id => document.getElementById(id), cv = $('gl'), ui = $('ui'), box = $('msg'), sf = $('safe');
const fail = t => { box.textContent = t; box.classList.add('on'); };
const safe = () => { const s = getComputedStyle(sf), n = k => parseFloat(s[k]) || 0; return { l: n('paddingLeft'), r: n('paddingRight'), t: n('paddingTop'), b: n('paddingBottom') }; };
const size = () => [Math.max(240, Math.round(innerWidth)), Math.max(240, Math.round(innerHeight))], dev = () => Math.min(3, globalThis.devicePixelRatio || 1);
const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
async function fonts() { if (!document.fonts || !document.fonts.load) return; const w = Promise.all(['700 40px NebHead', '500 16px NebText', '700 16px NebText', '500 16px NebMono', '700 16px NebMono'].map(f => document.fonts.load(f, 'Небокрай їєґ 0123'))).catch(() => { }); await Promise.race([w, new Promise(r => setTimeout(r, 4000))]); }
async function start() {
  await fonts(); const ctx = cv.getContext('webgl2', { alpha: false, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!ctx) { fail('Цей браузер не показує 3D. Онови його або відкрий гру в Safari чи Chrome.'); return; }
  let [w, h] = size(); const g = new Game({ gl: cv, ctx, ui, w, h, dev: dev(), safe: safe(), touch }); globalThis.neb = g;
  // розмір змінюється із затримкою, бо iPhone після повороту спершу повідомляє старі числа
  let rt = 0; const fit = () => { const [a, b] = size(), s = safe(), q = g.safe; if (a === g.w && b === g.h && dev() === g.dev && s.l === q.l && s.r === q.r && s.t === q.t && s.b === q.b) return; g.resize(a, b, dev(), s); }, later = () => { fit(); clearTimeout(rt); rt = setTimeout(() => { fit(); setTimeout(fit, 350); }, 120); };
  addEventListener('resize', later); addEventListener('orientationchange', later); globalThis.visualViewport?.addEventListener('resize', later);
  const pos = e => [e.clientX, e.clientY], on = (n, f) => ui.addEventListener(n, f, { passive: false });
  on('pointerdown', e => { e.preventDefault(); ui.focus({ preventScroll: true }); if (e.pointerType === 'mouse' && e.button) return; try { ui.setPointerCapture(e.pointerId); } catch (_) { /* не всі браузери вміють */ } g.pointer('down', e.pointerId, ...pos(e)); });
  on('pointermove', e => { e.preventDefault(); g.pointer('move', e.pointerId, ...pos(e)); }); on('pointerup', e => { e.preventDefault(); g.pointer('up', e.pointerId, ...pos(e)); }); on('pointercancel', e => g.pointer('cancel', e.pointerId, ...pos(e)));
  // Safari вмикає звук саме з цих подій
  for (const n of ['touchend', 'click']) on(n, e => { if (n === 'touchend') e.preventDefault(); g.au.unlock(); });
  for (const n of ['touchstart', 'touchmove']) on(n, e => e.preventDefault()); for (const n of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
  on('wheel', e => { e.preventDefault(); g.wheel(e.deltaY * (e.deltaMode ? 24 : 1)); });
  const GK = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Backspace', 'Enter', 'Escape', 'Tab']); addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (GK.has(e.code)) e.preventDefault(); if (!e.repeat) g.key(e.code, true); }); addEventListener('keyup', e => g.key(e.code, false));
  const away = () => { g.keys.clear(); g.drop(); }; addEventListener('blur', away);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { away(); g.hidden(); g.au.c?.suspend?.().catch(() => { }); } else if (g.au.on) g.au.c.resume().catch(() => { }); });
  let last = 0, lost = false, bad = 0; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; g.hidden(); fail('Телефон забрав пам\'ять у гри. Онови сторінку: виконані завдання збережено.'); });
  const loop = t => { if (lost) return; requestAnimationFrame(loop); const dt = last ? (t - last) / 1000 : 1 / 60; last = t; if (dt <= 0) return; try { g.tick(dt); bad = 0; } catch (e) { console.error(e); if (++bad > 20) { lost = true; fail('Щось зламалось. Онови сторінку, і гра почнеться знову.'); } } }; requestAnimationFrame(loop);
  await g.boot();
}
start().catch(e => { console.error(e); fail('Гра не завантажилась. Перевір інтернет і онови сторінку.'); });
