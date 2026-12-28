// Положення рухомих частин установок. s: стан механізмів 0..1
import { smooth, clamp } from './gfx.js';
export const pose = (g, id, s) => {
  if (typeof s === 'number') s = { jack: s, erect: s, mast: s, yaw: s * 2, cov: s, lid: [s, s, s, s], az: s * .5, el: s * .5, rad: s };
  const e = smooth(0, 1, s.erect || 0); for (const n of ['jk0L', 'jk0R', 'jk1L', 'jk1R']) g.move(n, 0, -.46 * smooth(0, 1, s.jack || 0), 0); const st = s.steer || 0, ro = s.roll || 0; for (let i = 0; i < 4; i++) for (const k of ['L', 'R']) g.rot(`w${i}${k}`, ro, i === 0 ? st : i === 1 ? st * .7 : 0, 0);
  if (id === 'stozhar') { g.rot('erect', -e * Math.PI / 2, 0, 0); const m = clamp((s.mast || 0) * 1.5), a = smooth(.66, 1, s.mast || 0), q = smooth(0, 1, m); g.move('mast', 0, .95 * q, 0); g.move('mast2', 0, .95 * q, 0); g.rot('yaw', 0, s.yaw || 0, 0); g.rot('ant', a * (Math.PI / 2 - .30), 0, 0); g.rot('eoy', 0, s.eoa || 0, 0); g.rot('eop', -(s.eoe || 0), 0, 0); }
  if (id === 'beskyd') { const c = smooth(0, 1, s.cov || 0); g.rot('covL', 0, 0, -c * 1.75); g.rot('covR', 0, 0, c * 1.75); g.rot('erect', -e * Math.PI / 2, 0, 0); }
  if (id === 'kulyk') { g.rot('erect', -e * .62, 0, 0); for (let i = 0; i < 4; i++) g.rot('lid' + i, -smooth(0, 1, s.lid?.[i] || 0) * 1.9, 0, 0); }
  if (id === 'strizh') { g.rot('erect', -e * Math.PI / 2, 0, 0); for (let i = 0; i < 2; i++) g.rot('lid' + i, -smooth(0, 1, s.lid?.[i] || 0) * 2.1, 0, 0); }
  if (id === 'yizhak') { g.rot('turret', 0, s.az || 0, 0); g.rot('gun', -(s.el || 0), 0, 0); g.rot('opt', -(s.el || 0), 0, 0); g.rot('rad', 0, s.rad || 0, 0); g.move('brL', 0, 0, -.12 * (s.rcl || 0)); g.move('brR', 0, 0, -.12 * (s.rcr || 0)); }
};
