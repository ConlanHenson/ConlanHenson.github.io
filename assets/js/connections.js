/* How It All Connects: four simulations on top of the lab kit (lab.js).
   1 a step response pulled apart into its forced and natural parts, with draggable poles
   2 dot versus cross product, with draggable arrows
   3 a mass-spring-damper and a series RLC circuit, pushed at once, plotted on one graph
   4 a person reaching for a target: sensors, brain, spinal reflexes and muscles, with nerve delays */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('why')) return;
  const C = () => L.col();
  const TAU = 2 * Math.PI;
  let dyes = null;
  const dye = n => {
    if (!dyes) { const cs = getComputedStyle(document.documentElement); dyes = [1, 2, 3, 4, 5, 6].map(i => cs.getPropertyValue('--dye-' + i).trim() || '#888888'); }
    return dyes[n - 1];
  };
  const num = (x, d = 2) => (+x.toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d }).replace(/-/g, '−');
  const canvases = [];
  const track = c => (canvases.push(c), c);
  const line = (ctx, pts, color, width, dash) => { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore(); };
  const dot = (ctx, x, y, r, fill) => { const K = C(); ctx.fillStyle = K.panel; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const arrowC = (ctx, x1, y1, x2, y2, color, width, head) => { ctx.save(); ctx.strokeStyle = ctx.fillStyle = color; L.arrow(ctx, x1, y1, x2, y2, head || 11, width || 3); ctx.restore(); };

  // ------------------------------------------------------------------ 1 step response, pulled apart
  (function stepTool() {
    const cp = $('sr-plot'); if (!cp) return;
    const P = track(L.canvas(cp)), S = track(L.canvas($('sr-s')));
    const TMAX = 8;
    let s = null;
    const sz = L.slider('sr-z', v => v.toFixed(2), () => update());
    const sw = L.slider('sr-w', v => L.fmt(v, 1) + ' rad/s', () => update());
    const resp = (z, w, t) => {
      if (z < 0.999) { const r = Math.sqrt(1 - z * z), wd = w * r; return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z / r * Math.sin(wd * t)); }
      if (z <= 1.001) return 1 - (1 + w * t) * Math.exp(-w * t);
      const q = w * Math.sqrt(z * z - 1), s1 = -z * w + q, s2 = -z * w - q;
      return 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
    };
    function settle(z, w) {
      if (z < 1e-3) return Infinity;
      const T = Math.min(400, Math.max(TMAX, 14 / (z * w))), n = 40000;
      let last = 0;
      for (let i = 0; i <= n; i++) { const t = T * i / n; if (Math.abs(resp(z, w, t) - 1) > 0.02) last = t; }
      return last;
    }
    function update() {
      const z = sz.v, w = sw.v;
      s = { z, w, ts: settle(z, w) };
      const a = z * w;
      if (z < 0.999) {
        s.wd = w * Math.sqrt(1 - z * z); s.tp = Math.PI / s.wd; s.os = Math.exp(-Math.PI * z / Math.sqrt(1 - z * z));
        $('sr-poles').textContent = `${num(-a)} ± j${num(s.wd)}`;
        $('sr-wd').textContent = `${num(s.wd)} rad/s`;
        $('sr-os').textContent = `${num(s.os * 100, 1)}%`;
        $('sr-tp').textContent = `${num(s.tp)} s`;
      } else {
        s.wd = 0; s.tp = null; s.os = 0;
        const q = w * Math.sqrt(Math.max(0, z * z - 1));
        $('sr-poles').textContent = z <= 1.001 ? `${num(-w)}, twice` : `${num(-a + q)} and ${num(-a - q)}`;
        $('sr-wd').textContent = "doesn't ring";
        $('sr-os').textContent = 'none';
        $('sr-tp').textContent = 'no peak';
      }
      $('sr-ts').textContent = isFinite(s.ts) ? `${num(s.ts, 1)} s` : 'never';
      const v = $('sr-verdict');
      if (z < 1e-3) v.innerHTML = `<b>Undamped.</b> With no loss at all, the natural response never fades, so the output rings around the forced value forever. The poles sit right on the imaginary axis.`;
      else if (z < 0.999) v.innerHTML = `<b>Underdamped.</b> The natural response is a fading ring, so the total overshoots by ${num(s.os * 100, 1)}% before it settles. The ring fades at the rate <var>ζω</var><sub><var>n</var></sub> = ${num(a)} per second, which is how far the poles sit left of the imaginary axis.`;
      else if (z <= 1.001) v.innerHTML = `<b>Critically damped.</b> The fastest response that never overshoots. The two poles have met on the real axis.`;
      else v.innerHTML = `<b>Overdamped.</b> Two real poles and no ringing, but sluggish: the slower pole, the one nearer the axis, sets how long it takes.`;
      P.draw(); S.draw();
    }
    P.draw = () => {
      const ctx = P.ctx, K = C(); ctx.clearRect(0, 0, P.w, P.h);
      if (!s) return;
      const F = L.frame(P, [0, TMAX], [-1.25, 2.05], { l: 38, r: 14, t: 40, b: 28 });
      L.grid(ctx, F, 1, 0.5);
      ctx.fillStyle = L.alpha(K.s3, 0.16); ctx.fillRect(F.L, F.Y(1.02), F.R - F.L, F.Y(0.98) - F.Y(1.02));
      line(ctx, [[F.L, F.Y(0)], [F.R, F.Y(0)]], K.axis, 1.2);
      L.ticks(ctx, F, { dx: 1, dy: 0.5, fy: v => num(v, 1) });
      const N = Math.max(400, Math.round(P.w * 1.5)), tot = [], nat = [], env1 = [], env2 = [];
      const r = s.z < 0.999 ? 1 / Math.sqrt(1 - s.z * s.z) : 0;
      for (let i = 0; i <= N; i++) {
        const t = TMAX * i / N;
        const yt = resp(s.z, s.w, t);
        tot.push([F.X(t), F.Y(yt)]); nat.push([F.X(t), F.Y(yt - 1)]);
        if (r) { const e = r * Math.exp(-s.z * s.w * t); env1.push([F.X(t), F.Y(Math.min(e, 1.25))]); env2.push([F.X(t), F.Y(Math.max(-e, -1.25))]); }
      }
      if (r && s.z > 0.02) { line(ctx, env1, L.alpha(K.s1, 0.55), 1, [2, 4]); line(ctx, env2, L.alpha(K.s1, 0.55), 1, [2, 4]); }
      line(ctx, [[F.X(0), F.Y(1)], [F.R, F.Y(1)]], K.s2, 2.2, [8, 6]);
      line(ctx, nat, K.s1, 2.2);
      line(ctx, tot, K.ink, 2.6);
      L.label(ctx, 'forced', F.R - 4, F.Y(1) - 12, { align: 'right', size: 12 });
      L.label(ctx, 'natural', F.X(0.12), F.Y(-1) + 2, { size: 12 });
      if (s.tp != null && s.tp < TMAX - 0.2) {
        const yp = 1 + s.os; dot(ctx, F.X(s.tp), F.Y(yp), 5, K.ink);
        L.label(ctx, `overshoot ${num(s.os * 100, 1)}%`, F.X(s.tp) + 9, Math.max(F.T + 8, F.Y(yp) - 12), { size: 12.5, weight: 600 });
      }
      if (isFinite(s.ts) && s.ts <= TMAX) {
        line(ctx, [[F.X(s.ts), F.Y(1.6)], [F.X(s.ts), F.Y(-1.0)]], K.mute, 1.2, [4, 4]);
        L.label(ctx, `settled ${num(s.ts, 1)} s`, Math.min(F.X(s.ts) + 6, F.R - 84), F.Y(-0.8), { size: 12, color: K.mute });
      }
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('seconds', F.R, F.B + 14);
    };
    S.draw = () => {
      const ctx = S.ctx, K = C(); ctx.clearRect(0, 0, S.w, S.h);
      if (!s) return;
      const F = L.frame(S, [-12, 3], [-9, 9], { l: 10, r: 10, t: 36, b: 12 }, true);
      S.F = F;
      ctx.fillStyle = L.alpha(K.stable, 0.08); ctx.fillRect(F.L, F.T, F.X(0) - F.L, F.B - F.T);
      L.grid(ctx, F, 5, 5);
      line(ctx, [[F.L, F.Y(0)], [F.R, F.Y(0)]], K.axis, 1.2);
      line(ctx, [[F.X(0), F.T], [F.X(0), F.B]], K.axis, 1.2);
      L.label(ctx, 'stable side', F.L + 10, F.B - 14, { size: 11.5, color: K.mute });
      L.label(ctx, 'real', F.R - 4, F.Y(0) + 12, { align: 'right', size: 11, color: K.mute });
      L.label(ctx, 'imaginary', F.X(0) + 6, F.T + 8, { size: 11, color: K.mute });
      const a = s.z * s.w;
      let poles;
      if (s.z < 0.999) {
        poles = [[-a, s.wd], [-a, -s.wd]];
        ctx.strokeStyle = L.alpha(K.mute, 0.6); ctx.setLineDash([2, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(F.X(0), F.Y(0), F.X(s.w) - F.X(0), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        line(ctx, [[F.X(0), F.Y(0)], [F.X(-a), F.Y(s.wd)]], L.alpha(K.mute, 0.7), 1, [3, 3]);
        line(ctx, [[F.X(-a), F.Y(0)], [F.X(-a), F.Y(s.wd)]], L.alpha(K.s1, 0.7), 1.2, [3, 3]);
        L.label(ctx, `fades at ${num(a, 1)}`, F.X(-a), F.Y(0) + 13, { align: 'center', size: 11.5 });
        L.label(ctx, `rings at ${num(s.wd, 1)}`, F.X(-a) + 10, F.Y(s.wd) - 14, { size: 11.5 });
      } else {
        const q = s.w * Math.sqrt(Math.max(0, s.z * s.z - 1));
        poles = [[-a + q, 0], [-a - q, 0]];
      }
      poles.forEach(([x, y]) => {
        const px = L.clamp(F.X(x), F.L + 8, F.R - 8), py = F.Y(y), r = 7;
        ctx.strokeStyle = K.panel; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r); ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r); ctx.stroke();
        ctx.strokeStyle = K.s1; ctx.lineWidth = 3; ctx.stroke();
        if (F.X(x) < F.L + 8) L.label(ctx, `← ${num(x, 1)}`, px + 10, py - 12, { size: 11 });
      });
    };
    L.drag(S, {
      pick: p => { if (!s || !S.F || s.z >= 0.999) return null; const F = S.F, a = s.z * s.w; return [[-a, s.wd], [-a, -s.wd]].some(([x, y]) => Math.hypot(p.x - F.X(x), p.y - F.Y(y)) < 26) ? 'pole' : null; },
      move: (h, p) => {
        const F = S.F, x = Math.min(F.ix(p.x), -0.02), y = Math.abs(F.iy(p.y)), wn = L.clamp(Math.hypot(x, y), 1, 8), z = L.clamp(-x / Math.hypot(x, Math.max(y, 0.05)), 0, 0.99);
        sz.set(Math.round(z * 100) / 100); sw.set(Math.round(wn * 10) / 10); update();
      },
    });
    update();
  })();

  // ------------------------------------------------------------------------- 2 dot versus cross
  (function vectorTool() {
    const cv = $('vx-plot'); if (!cv) return;
    const c = track(L.canvas(cv));
    const R = 4.4;
    let A = [3, 1], B = [1.2, 3];
    const len = v => Math.hypot(v[0], v[1]);
    const rot = (v, deg, l) => { const a = Math.atan2(v[1], v[0]) + deg * Math.PI / 180; return [l * Math.cos(a), l * Math.sin(a)]; };
    const z0 = x => (Math.abs(x) < 0.05 ? 0 : x);
    function update() {
      const d = A[0] * B[0] + A[1] * B[1], x = A[0] * B[1] - A[1] * B[0], th = Math.acos(L.clamp(d / (len(A) * len(B)), -1, 1)) * 180 / Math.PI;
      $('vx-th').textContent = `${num(th, 0)}°`;
      $('vx-dot').textContent = `${num(A[0])} · ${num(B[0])} + ${num(A[1])} · ${num(B[1])} = ${num(z0(d), 1)}`;
      $('vx-cross').textContent = Math.abs(x) < 0.05 ? '0, so no direction' : `${num(Math.abs(x), 1)}, ${x > 0 ? 'out of the screen' : 'into the screen'}`;
      const v = $('vx-verdict');
      if (Math.abs(th - 90) < 3) v.innerHTML = '<b>Square to each other.</b> <b>A</b> casts no shadow on <b>B</b>, so the dot product is 0, while the parallelogram is as big as it can get. A push at right angles to the motion does no work, but a push at right angles to a wrench gives the most twist.';
      else if (th < 3 || th > 177) v.innerHTML = `<b>Lined up.</b> The parallelogram flattens to nothing, so the cross product is 0, while the dot product is as big as it gets${th > 90 ? ', and negative, because they point opposite ways' : ''}. Pushing a wrench along its handle doesn't turn it.`;
      else v.innerHTML = `<b>In between.</b> The dot product keeps the part of <b>A</b> that runs along <b>B</b> (cos ${num(th, 0)}° = ${num(Math.cos(th * Math.PI / 180))}); the cross product keeps the part that runs across it (sin ${num(th, 0)}° = ${num(Math.sin(th * Math.PI / 180))}).`;
      c.draw();
    }
    c.draw = () => {
      const ctx = c.ctx, K = C(); ctx.clearRect(0, 0, c.w, c.h);
      const F = L.frame(c, [-R, R], [-R, R], { l: 12, r: 12, t: 12, b: 12 }, true);
      c.F = F;
      L.grid(ctx, F, 1, 1);
      line(ctx, [[F.L, F.Y(0)], [F.R, F.Y(0)]], K.axis, 1.2); line(ctx, [[F.X(0), F.T], [F.X(0), F.B]], K.axis, 1.2);
      const O = [F.X(0), F.Y(0)], pa = [F.X(A[0]), F.Y(A[1])], pb = [F.X(B[0]), F.Y(B[1])], ps = [F.X(A[0] + B[0]), F.Y(A[1] + B[1])];
      ctx.fillStyle = L.alpha(dye(6), 0.16); ctx.beginPath(); ctx.moveTo(O[0], O[1]); ctx.lineTo(pa[0], pa[1]); ctx.lineTo(ps[0], ps[1]); ctx.lineTo(pb[0], pb[1]); ctx.closePath(); ctx.fill();
      line(ctx, [pa, ps, pb], L.alpha(dye(6), 0.8), 1.5, [5, 4]);
      const lb = len(B), u = [B[0] / lb, B[1] / lb], d = A[0] * u[0] + A[1] * u[1], foot = [d * u[0], d * u[1]], pf = [F.X(foot[0]), F.Y(foot[1])];
      line(ctx, [[F.X(-u[0] * 9), F.Y(-u[1] * 9)], [F.X(u[0] * 9), F.Y(u[1] * 9)]], L.alpha(K.mute, 0.35), 1, [2, 5]);
      line(ctx, [pa, pf], K.mute, 1.3, [4, 4]);
      if (Math.abs(d) > 0.15) {
        const n = [-u[1], u[0]], s = 0.28, sg = Math.sign(d);
        const q1 = [foot[0] - sg * u[0] * s, foot[1] - sg * u[1] * s], side = Math.sign(n[0] * (A[0] - foot[0]) + n[1] * (A[1] - foot[1])) || 1;
        const q2 = [q1[0] + side * n[0] * s, q1[1] + side * n[1] * s], q3 = [foot[0] + side * n[0] * s, foot[1] + side * n[1] * s];
        line(ctx, [[F.X(q1[0]), F.Y(q1[1])], [F.X(q2[0]), F.Y(q2[1])], [F.X(q3[0]), F.Y(q3[1])]], K.mute, 1);
      }
      { const off = 9, nx = -u[1], ny = u[0], sideA = Math.sign(nx * A[0] + ny * A[1]) || 1, ox = -sideA * nx * off, oy = sideA * ny * off;
        line(ctx, [[O[0] + ox, O[1] + oy], [pf[0] + ox, pf[1] + oy]], K.ink, 5);
        line(ctx, [[pf[0] + ox * 0.4, pf[1] + oy * 0.4], [pf[0] + ox * 1.6, pf[1] + oy * 1.6]], K.ink, 1.5); c.sh = [ox, oy]; }
      const ang1 = Math.atan2(A[1], A[0]), ang2 = Math.atan2(B[1], B[0]);
      let da = ang2 - ang1; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
      ctx.strokeStyle = K.mute; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(O[0], O[1], 26, -ang1, -(ang1 + da), da > 0); ctx.stroke();
      const mid = ang1 + da / 2; L.label(ctx, 'θ', O[0] + 38 * Math.cos(mid), O[1] - 38 * Math.sin(mid), { align: 'center', size: 15, font: L.mathFont(16) });
      arrowC(ctx, O[0], O[1], pb[0], pb[1], K.s2, 3.2);
      arrowC(ctx, O[0], O[1], pa[0], pa[1], K.s1, 3.2);
      dot(ctx, pa[0], pa[1], 6, K.s1); dot(ctx, pb[0], pb[1], 6, K.s2);
      const tag = (p, t) => { const dx = p[0] - O[0], dy = p[1] - O[1], l = Math.hypot(dx, dy) || 1; L.label(ctx, t, p[0] + dx / l * 18, p[1] + dy / l * 18, { align: 'center', size: 16, weight: 700 }); };
      tag(pa, 'A'); tag(pb, 'B');
      if (Math.abs(d) > 0.4) L.label(ctx, 'shadow', (O[0] + pf[0]) / 2 + c.sh[0] * 2.6, (O[1] + pf[1]) / 2 + c.sh[1] * 2.6, { align: 'center', size: 12, weight: 600 });
      const cross = Math.abs(A[0] * B[1] - A[1] * B[0]);
      if (cross > 1.5) L.label(ctx, 'area = |A × B|', (O[0] + ps[0]) / 2, (O[1] + ps[1]) / 2, { align: 'center', size: 12.5, weight: 600 });
    };
    L.drag(c, {
      pick: p => {
        if (!c.F) return null;
        const da = Math.hypot(p.x - c.F.X(A[0]), p.y - c.F.Y(A[1])), db = Math.hypot(p.x - c.F.X(B[0]), p.y - c.F.Y(B[1]));
        if (Math.min(da, db) > 30) return null;
        return da <= db ? 'A' : 'B';
      },
      move: (h, p) => {
        let v = [Math.round(c.F.ix(p.x) * 10) / 10, Math.round(c.F.iy(p.y) * 10) / 10];
        const l = len(v); if (l > R - 0.3) v = v.map(x => x * (R - 0.3) / l); if (l < 0.5) v = l ? v.map(x => x * 0.5 / l) : [0.5, 0];
        if (h === 'A') A = v; else B = v;
        update();
      },
    });
    document.querySelectorAll('[data-vx]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.vx;
      B = rot(A, k === 'perp' ? 90 : k === 'along' ? 0 : k === 'opp' ? 180 : 60, k === 'opp' ? 2.6 : 3.4, true);
      update();
    }));
    update();
  })();

  // ---------------------------------------------------------------- 3 two machines, one equation
  (function analogyTool() {
    const cm = $('an-mech'); if (!cm) return;
    const M = track(L.canvas(cm)), E = track(L.canvas($('an-elec'))), P = track(L.canvas($('an-plot')));
    const TEND = 10, DT = 0.002;
    let tr = null, t = 0, phase = 0;
    const sm = L.slider('an-m', v => `${num(v)} kg ↔ ${num(v)} H`, () => restart());
    const sc = L.slider('an-c', v => `${num(v, 1)} N·s/m ↔ ${num(v, 1)} Ω`, () => restart());
    const sk = L.slider('an-k', v => `${num(v, 1)} N/m ↔ C = ${num(1 / v, 3)} F`, () => restart());
    // Each machine gets its own integration, so the match on the plot comes from the physics, not a copy.
    function run(inertia, loss, stiff, push) {
      const f = s => [s[1], (push - loss * s[1] - stiff * s[0]) / inertia];
      const out = []; let s = [0, 0];
      for (let i = 0; i * DT <= TEND + 1e-9; i++) { out.push(s); s = L.rk4(f, s, DT); }
      return out;
    }
    function restart() {
      const m = sm.v, cc = sc.v, k = sk.v, Lh = m, Ro = cc, Cf = 1 / k;
      tr = { mech: run(m, cc, k, 1), elec: run(Lh, Ro, 1 / Cf, 1) };
      tr.max = Math.max(...tr.mech.map(s => s[0]), 1e-6);
      tr.imax = Math.max(...tr.elec.map(s => Math.abs(s[1])), 1e-6);
      $('an-map').textContent = `L = ${num(Lh)} H, R = ${num(Ro, 1)} Ω, C = ${num(Cf, 3)} F`;
      $('an-wn').textContent = `${num(Math.sqrt(k / m))} rad/s`;
      $('an-z').textContent = num(cc / (2 * Math.sqrt(k * m)));
      $('an-ss').textContent = `x = ${num(1 / k, 3)} m, q = ${num(Cf, 3)} C`;
      t = 0; phase = 0; anim.start(); drawAll();
    }
    const at = () => Math.min(tr.mech.length - 1, Math.round(t / DT));
    function drawAll() { M.draw(); E.draw(); P.draw(); }
    M.draw = () => {
      const ctx = M.ctx, K = C(), w = M.w, h = M.h; ctx.clearRect(0, 0, w, h);
      if (!tr) return;
      const [x] = tr.mech[at()], wallX = w * 0.08, X0 = w * 0.42, bw = Math.min(w * 0.2, h * 0.36), bh = bw * 0.78, room = w * 0.94 - bw - X0;
      const bx = X0 + room * x / tr.max, cy = h * 0.6, top = cy - bh / 2;
      line(ctx, [[wallX, h * 0.22], [wallX, h * 0.86]], K.ink, 3);
      for (let y = h * 0.24; y < h * 0.86; y += 10) line(ctx, [[wallX, y], [wallX - 8, y + 8]], K.mute, 1);
      line(ctx, [[wallX, cy + bh / 2 + 2], [w * 0.97, cy + bh / 2 + 2]], K.ink, 1.5);
      const sy = top + bh * 0.28, n = 9, seg = (bx - wallX - 20) / n, zz = [[wallX, sy], [wallX + 10, sy]];
      for (let i = 0; i < n; i++) zz.push([wallX + 10 + seg * (i + 0.5), sy + (i % 2 ? 9 : -9)]);
      zz.push([bx - 10, sy], [bx, sy]); line(ctx, zz, dye(6), 2.5);
      const dy = top + bh * 0.74, cylL = wallX + (bx - wallX) * 0.3, cylR = cylL + Math.min(60, (bx - wallX) * 0.32);
      line(ctx, [[wallX, dy], [cylL, dy]], dye(5), 2.5);
      line(ctx, [[cylR, dy - 11], [cylL, dy - 11], [cylL, dy + 11], [cylR, dy + 11]], dye(5), 2.5);
      const pist = cylL + (cylR - cylL) * 0.55; line(ctx, [[pist, dy - 8], [pist, dy + 8]], dye(5), 3); line(ctx, [[pist, dy], [bx, dy]], dye(5), 2.5);
      ctx.fillStyle = K.panel; ctx.strokeStyle = dye(1); ctx.lineWidth = 3; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, top, bw, bh, 8); else ctx.rect(bx, top, bw, bh); ctx.fill(); ctx.stroke();
      L.label(ctx, 'm', bx + bw / 2, cy, { align: 'center', size: 18, font: L.mathFont(19) });
      arrowC(ctx, bx + bw + 4, cy - bh * 0.15, Math.min(w - 6, bx + bw + 44), cy - bh * 0.15, dye(2), 3, 10);
      L.label(ctx, 'F = 1 N', Math.min(w - 8, bx + bw + 44), cy - bh * 0.15 - 16, { align: 'right', size: 12 });
      L.label(ctx, `x = ${num(x, 3)} m`, bx + bw / 2, cy + bh / 2 + 18, { align: 'center', size: 12.5, weight: 600 });
      L.label(ctx, 'spring', wallX + 14, sy - 18, { size: 11.5, color: K.mute });
      L.label(ctx, 'damper', wallX + 14, dy + 22, { size: 11.5, color: K.mute });
    };
    E.draw = () => {
      const ctx = E.ctx, K = C(), w = E.w, h = E.h; ctx.clearRect(0, 0, w, h);
      if (!tr) return;
      const [q, i] = tr.elec[at()], l = w * 0.16, r = w * 0.84, tp = h * 0.3, bt = h * 0.84, cx = (l + r) / 2, cyv = (tp + bt) / 2;
      // wires, leaving gaps for the parts
      const rw = Math.min(90, (r - l) * 0.34), lh = Math.min(80, (bt - tp) * 0.55), gap = 9, sr = Math.min(22, (bt - tp) * 0.2);
      line(ctx, [[l, cyv - sr], [l, tp], [cx - rw / 2, tp]], K.ink, 2);
      line(ctx, [[cx + rw / 2, tp], [r, tp], [r, cyv - lh / 2]], K.ink, 2);
      line(ctx, [[r, cyv + lh / 2], [r, bt], [cx + gap, bt]], K.ink, 2);
      line(ctx, [[cx - gap, bt], [l, bt], [l, cyv + sr]], K.ink, 2);
      const zz = [[cx - rw / 2, tp]]; for (let k = 0; k < 6; k++) zz.push([cx - rw / 2 + rw * (k + 0.5) / 6, tp + (k % 2 ? 8 : -8)]); zz.push([cx + rw / 2, tp]);
      line(ctx, zz, dye(5), 2.6);
      ctx.strokeStyle = dye(1); ctx.lineWidth = 2.6; ctx.beginPath();
      for (let k = 0; k < 4; k++) { const y0 = cyv - lh / 2 + lh * k / 4; ctx.moveTo(r, y0); ctx.arc(r, y0 + lh / 8, lh / 8, -Math.PI / 2, Math.PI / 2); }
      ctx.stroke();
      line(ctx, [[cx - gap, bt - 18], [cx - gap, bt + 18]], dye(6), 3.2); line(ctx, [[cx + gap, bt - 18], [cx + gap, bt + 18]], dye(6), 3.2);
      ctx.strokeStyle = dye(2); ctx.lineWidth = 2.6; ctx.fillStyle = K.panel; ctx.beginPath(); ctx.arc(l, cyv, sr, 0, TAU); ctx.fill(); ctx.stroke();
      L.label(ctx, '+', l, cyv - sr * 0.45, { align: 'center', size: 13, weight: 700, halo: 0 }); L.label(ctx, '−', l, cyv + sr * 0.45, { align: 'center', size: 13, weight: 700, halo: 0 });
      L.label(ctx, '1 V', l - sr - 6, cyv, { align: 'right', size: 12 });
      L.label(ctx, 'R', cx, tp - 18, { align: 'center', size: 16, font: L.mathFont(17) });
      L.label(ctx, 'L', r + 16, cyv, { size: 16, font: L.mathFont(17) });
      L.label(ctx, 'C', cx + gap + 10, bt + 22, { size: 16, font: L.mathFont(17) });
      const ns = Math.round(L.clamp(q / tr.max, 0, 1.6) * 4);
      for (let k = 0; k < ns; k++) { L.label(ctx, '+', cx - gap - 8, bt - 14 + k * 7, { align: 'center', size: 10, weight: 700, halo: 0 }); L.label(ctx, '−', cx + gap + 8, bt - 14 + k * 7, { align: 'center', size: 10, weight: 700, halo: 0 }); }
      // current: dots riding round the loop, clockwise for positive current
      const W = r - l, H = bt - tp, per = 2 * (W + H);
      const pos = d => { d = ((d % per) + per) % per; if (d < H) return [l, bt - d]; d -= H; if (d < W) return [l + d, tp]; d -= W; if (d < H) return [r, tp + d]; d -= H; return [r - d, bt]; };
      for (let k = 0; k < 14; k++) { const [px, py] = pos(phase + per * k / 14); ctx.fillStyle = K.ink; ctx.beginPath(); ctx.arc(px, py, 3.2, 0, TAU); ctx.fill(); }
      L.label(ctx, `q = ${num(q, 3)} C`, cx, bt - 34, { align: 'center', size: 12.5, weight: 600 });
      L.label(ctx, `i = ${num(i, 3)} A`, cx, cyv + 4, { align: 'center', size: 12, color: K.mute });
    };
    P.draw = () => {
      const ctx = P.ctx, K = C(); ctx.clearRect(0, 0, P.w, P.h);
      if (!tr) return;
      const ymax = tr.max * 1.15, F = L.frame(P, [0, TEND], [0, ymax], { l: 50, r: 14, t: 14, b: 28 });
      const step = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1].find(d => ymax / d <= 6) || 1;
      L.grid(ctx, F, 1, step); L.ticks(ctx, F, { dx: 1, dy: step, fy: v => num(v, 3) });
      const n = tr.mech.length, stride = Math.max(1, Math.floor(n / (P.w * 1.5)));
      const xs = [], qs = [];
      for (let k = 0; k < n; k += stride) { xs.push([F.X(k * DT), F.Y(tr.mech[k][0])]); qs.push([F.X(k * DT), F.Y(tr.elec[k][0])]); }
      line(ctx, xs, K.s1, 4);
      line(ctx, qs, K.s2, 2, [7, 6]);
      const k = at(); line(ctx, [[F.X(k * DT), F.T], [F.X(k * DT), F.B]], K.mute, 1, [3, 4]);
      dot(ctx, F.X(k * DT), F.Y(tr.mech[k][0]), 4.5, K.s1);
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('seconds', F.R, F.B + 14);
      L.label(ctx, 'one curve, drawn twice', F.R - 6, F.T + 10, { align: 'right', size: 12.5, weight: 600 });
    };
    const anim = L.loop(cm.closest('.sim'), dt => {
      if (!tr) return false;
      t = Math.min(TEND, t + dt);
      phase += (tr.elec[at()][1] / tr.imax) * 140 * dt;
      drawAll();
      return t < TEND;
    });
    $('an-go').addEventListener('click', restart);
    restart();
  })();

  // ------------------------------------------------------------------- 4 reaching, as a control loop
  (function reachTool() {
    const cb = $('rc-body'); if (!cb) return;
    const Bc = track(L.canvas(cb)), Pc = track(L.canvas($('rc-plot')));
    const L1 = 0.3, L2 = 0.32, RMAX = L1 + L2 - 0.02, RMIN = 0.14, XMIN = 0.05, DT = 0.001, DR = 0.03, B0 = 8, UMAX = 40, N = 1024, MASK = N - 1;
    const sk = L.slider('rc-k', v => String(v), () => info());
    const sb = L.slider('rc-b', v => num(v, 1), () => info());
    const sd = L.slider('rc-d', v => `${v} ms`, () => info());
    const reflex = $('rc-reflex'), predict = $('rc-predict'), slow = $('rc-slow');
    const buf = {}; ['px', 'py', 'vx', 'vy', 'mx', 'my', 'ux', 'uy', 'tx', 'ty'].forEach(k => { buf[k] = new Float64Array(N); });
    let n = 0, t = 0, p = [0.17, -0.24], v = [0, 0], pm = p.slice(), vm = [0, 0], T = [0.43, 0.1];
    let step0 = null, trace = [], pulses = [], spawn = 0, started = false;
    for (let i = 0; i < N; i++) { buf.px[i] = buf.mx[i] = p[0]; buf.py[i] = buf.my[i] = p[1]; buf.tx[i] = p[0]; buf.ty[i] = p[1]; }
    const clampTarget = q => {
      let x = Math.max(0.04, q[0]), y = L.clamp(q[1], -0.5, 0.42), d = Math.hypot(x, y);
      const lo = 0.2, hi = RMAX - 0.05;
      if (d > hi) { x *= hi / d; y *= hi / d; } else if (d < lo) { x *= lo / d; y *= lo / d; }
      return [x, y];
    };
    function setTarget(q) {
      T = clampTarget(q);
      step0 = { t, p: p.slice(), T: T.slice() }; trace = [[0, 0]];
      $('rc-os').textContent = '…'; $('rc-ts').textContent = '…';
    }
    function info() {
      const z = (sb.v + B0) / (2 * Math.sqrt(sk.v));
      $('rc-z').textContent = num(z);
      const d = sd.v / 1000, r = reflex.checked, pr = predict.checked, el = $('rc-verdict');
      if (r && pr) el.innerHTML = `<b>Smooth.</b> Fast reflexes damp the motion, and the brain's internal model acts on where the arm is <i>now</i>, not where the eyes last saw it. The only delay left is reaction time${d ? ` (${num(d, 2)} s)` : ''}.`;
      else if (r) el.innerHTML = d < 0.03 ? `<b>Almost no delay,</b> so this is the plain mass-spring-damper again, with a damping ratio of ${num(z)}.` : `<b>Overshoot.</b> The brain is steering by a picture that's ${num(d, 2)} s old, so it brakes too late and swings past the target. The reflexes still calm the wobble quickly.`;
      else if (pr) el.innerHTML = `<b>Prediction is carrying it.</b> The internal model fills in what the slow eyes can't see yet. Now try <i>Shove the arm</i>: the model didn't see that coming.`;
      else el.innerHTML = d < 0.03 ? `<b>No delay,</b> so even the slow loop is fast enough. Raise the vision delay and watch what happens.` : `<b>Wobble.</b> The extra damping now has to come through the eyes, ${num(d, 2)} s late, so every correction overshoots the other way, and only the muscles' own sluggishness slowly calms it. Lower the pull, or turn a loop back on.`;
    }
    [reflex, predict].forEach(e => e.addEventListener('change', info));
    const at = (k, back) => (k - back) & MASK;
    function substep() {
      const K = sk.v, Bd = sb.v, kv = Math.round(sd.v / 1000 / DT), kr = Math.round(DR / DT);
      const j = at(n, kv), jr = at(n, kr);
      const Ts = [buf.tx[j], buf.ty[j]];
      let ph = [buf.px[j], buf.py[j]];
      if (predict.checked) ph = [ph[0] + pm[0] - buf.mx[j], ph[1] + pm[1] - buf.my[j]];
      let vh;
      if (reflex.checked) vh = [buf.vx[jr], buf.vy[jr]];
      else if (predict.checked) vh = [buf.vx[j] + vm[0] - buf.ux[j], buf.vy[j] + vm[1] - buf.uy[j]];
      else vh = [buf.vx[j], buf.vy[j]];
      let u = [K * (Ts[0] - ph[0]) - Bd * vh[0], K * (Ts[1] - ph[1]) - Bd * vh[1]];
      const um = Math.hypot(u[0], u[1]); if (um > UMAX) u = [u[0] * UMAX / um, u[1] * UMAX / um];
      v = [v[0] + (u[0] - B0 * v[0]) * DT, v[1] + (u[1] - B0 * v[1]) * DT];
      p = [p[0] + v[0] * DT, p[1] + v[1] * DT];
      const d = Math.hypot(p[0], p[1]);
      if (d > RMAX || d < RMIN) { const r = L.clamp(d, RMIN, RMAX), nx = p[0] / d, ny = p[1] / d; p = [nx * r, ny * r]; const vr = v[0] * nx + v[1] * ny; if ((d > RMAX && vr > 0) || (d < RMIN && vr < 0)) v = [v[0] - vr * nx, v[1] - vr * ny]; }
      if (p[0] < XMIN) { p = [XMIN, p[1]]; if (v[0] < 0) v = [0, v[1]]; }
      vm = [vm[0] + (u[0] - B0 * vm[0]) * DT, vm[1] + (u[1] - B0 * vm[1]) * DT];
      pm = [pm[0] + vm[0] * DT, pm[1] + vm[1] * DT];
      n++; t += DT;
      const k = n & MASK;
      buf.px[k] = p[0]; buf.py[k] = p[1]; buf.vx[k] = v[0]; buf.vy[k] = v[1]; buf.mx[k] = pm[0]; buf.my[k] = pm[1]; buf.ux[k] = vm[0]; buf.uy[k] = vm[1]; buf.tx[k] = T[0]; buf.ty[k] = T[1];
    }
    function record() {
      if (!step0) return;
      const el = t - step0.t; if (el > 3.2) return;
      const D = [step0.T[0] - step0.p[0], step0.T[1] - step0.p[1]], dd = D[0] * D[0] + D[1] * D[1];
      if (dd < 1e-6) return;
      const prog = ((p[0] - step0.p[0]) * D[0] + (p[1] - step0.p[1]) * D[1]) / dd;
      if (!trace.length || el - trace[trace.length - 1][0] >= 0.008) trace.push([el, prog]);
      const mx = Math.max(...trace.map(q => q[1]));
      $('rc-os').textContent = mx > 1.005 ? `${num((mx - 1) * 100, 0)}%` : 'none';
      let last = null; trace.forEach(([te, g]) => { if (Math.abs(g - 1) > 0.02) last = te; });
      $('rc-ts').textContent = last == null ? '…' : last < el - 0.3 ? `${num(last, 2)} s` : 'still moving';
    }
    // inverse kinematics, elbow down
    function arm(h) {
      const d = L.clamp(Math.hypot(h[0], h[1]), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3), th = Math.atan2(h[1], h[0]);
      const phi = Math.acos(L.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), a1 = th - phi;
      const e = [L1 * Math.cos(a1), L1 * Math.sin(a1)], hd = [e[0] + L2 * Math.cos(Math.atan2(h[1] - e[1], h[0] - e[0])), e[1] + L2 * Math.sin(Math.atan2(h[1] - e[1], h[0] - e[0]))];
      return { e, h: hd };
    }
    Bc.draw = () => {
      const ctx = Bc.ctx, K = C(), w = Bc.w; ctx.clearRect(0, 0, w, Bc.h);
      const F = L.frame(Bc, [-0.5, 0.72], [-0.66, 0.44], { l: 8, r: 8, t: 30, b: 8 }, true);
      Bc.F = F;
      const X = q => F.X(q[0]), Y = q => F.Y(q[1]), sc = F.X(1) - F.X(0), labels = w >= 420;
      // reachable zone
      ctx.fillStyle = L.alpha(K.s3, 0.06); ctx.beginPath(); ctx.arc(F.X(0), F.Y(0), sc * (RMAX - 0.05), -Math.PI * 0.62, Math.PI * 0.62); ctx.lineTo(F.X(0), F.Y(0)); ctx.fill();
      // the far arm, resting behind the body
      line(ctx, [[X([-0.07, -0.01]), Y([-0.07, -0.01])], [X([-0.11, -0.3]), Y([-0.11, -0.3])], [X([-0.06, -0.55]), Y([-0.06, -0.55])]], L.alpha(K.mute, 0.35), sc * 0.05);
      // torso, the chassis
      ctx.fillStyle = L.alpha(dye(3), 0.18); ctx.strokeStyle = K.ink; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(F.X(-0.2), F.Y(0.03)); ctx.quadraticCurveTo(F.X(-0.25), F.Y(-0.3), F.X(-0.19), F.Y(-0.66)); ctx.lineTo(F.X(0.02), F.Y(-0.66)); ctx.quadraticCurveTo(F.X(0.06), F.Y(-0.3), F.X(0.03), F.Y(0.03)); ctx.quadraticCurveTo(F.X(-0.08), F.Y(0.07), F.X(-0.2), F.Y(0.03)); ctx.fill(); ctx.stroke();
      // heart, beating
      const beat = L.reducedMotion() ? 1 : 1 + 0.12 * Math.max(0, Math.sin(t * TAU * 1.2)) ** 6;
      ctx.fillStyle = dye(1); ctx.beginPath(); ctx.arc(F.X(-0.055), F.Y(-0.17), sc * 0.028 * beat, 0, TAU); ctx.fill();
      // spinal cord, the bus
      const spine = [[-0.165, 0.06], [-0.19, -0.2], [-0.18, -0.6]];
      line(ctx, spine.map(q => [X(q), Y(q)]), dye(6), 3, [7, 5]);
      // head with the brain and an eye
      const hc = [-0.06, 0.2], hr = 0.105;
      ctx.fillStyle = K.panel; ctx.strokeStyle = K.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(X(hc), Y(hc), sc * hr, 0, TAU); ctx.fill(); ctx.stroke();
      line(ctx, [[X([-0.075, 0.1]), Y([-0.075, 0.1])], [X([-0.085, 0.045]), Y([-0.085, 0.045])]], K.ink, Math.max(5, sc * 0.035));
      const brain = [-0.075, 0.225];
      const g = ctx.createRadialGradient(X(brain), Y(brain), 2, X(brain), Y(brain), sc * 0.07);
      g.addColorStop(0, L.alpha(dye(6), 0.9)); g.addColorStop(1, L.alpha(dye(6), 0.12));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(X(brain), Y(brain), sc * 0.068, sc * 0.05, 0, 0, TAU); ctx.fill();
      if (predict.checked) { ctx.fillStyle = L.alpha(dye(5), 0.85); ctx.beginPath(); ctx.arc(X([-0.125, 0.17]), Y([-0.125, 0.17]), sc * 0.018, 0, TAU); ctx.fill(); }
      const eye = [0.01, 0.215];
      ctx.fillStyle = K.ink; ctx.beginPath(); ctx.arc(X(eye), Y(eye), 3.2, 0, TAU); ctx.fill();
      line(ctx, [[X(eye), Y(eye)], [X(T), Y(T)]], L.alpha(K.s1, 0.55), 1.2, [3, 5]);
      // target
      ctx.strokeStyle = dye(2); ctx.lineWidth = 2.5; [12, 6].forEach(r => { ctx.beginPath(); ctx.arc(X(T), Y(T), r, 0, TAU); ctx.stroke(); });
      // the working arm
      const A = arm(p), sh = [0, 0];
      line(ctx, [[X(sh), Y(sh)], [X(A.e), Y(A.e)], [X(A.h), Y(A.h)]], K.ink, Math.max(7, sc * 0.055));
      line(ctx, [[X(sh), Y(sh)], [X(A.e), Y(A.e)]], L.alpha(dye(1), 0.65), Math.max(3, sc * 0.022));
      [sh, A.e].forEach(q => dot(ctx, X(q), Y(q), Math.max(5, sc * 0.022), K.s2));
      ctx.fillStyle = K.ink; ctx.beginPath(); ctx.arc(X(A.h), Y(A.h), Math.max(6, sc * 0.03), 0, TAU); ctx.fill();
      // signal pulses: vision (eye to brain), commands (brain, spine, arm), reflexes (arm, spine, arm)
      const paths = {
        see: [eye, brain],
        cmd: [brain, [-0.165, 0.06], [-0.17, 0.0], sh, A.e, A.h],
        ref: [A.e, sh, [-0.17, -0.02], sh, A.e],
      };
      const along = (pts, f) => { const segs = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); tot += l; } let d = f * tot; for (let i = 0; i < segs.length; i++) { if (d <= segs[i]) { const u = segs[i] ? d / segs[i] : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; } d -= segs[i]; } return pts[pts.length - 1]; };
      if (!L.reducedMotion()) pulses.forEach(q => { const pt = along(paths[q.k], q.f); dot(ctx, X(pt), Y(pt), 3.4, q.k === 'see' ? K.s1 : q.k === 'cmd' ? K.s2 : K.s3); });
      if (labels) {
        const o = { size: 11.5, color: K.mute };
        L.label(ctx, 'processor (brain)', X(hc), Y([0, hc[1] + hr]) - 12, Object.assign({ align: 'center' }, o));
        L.label(ctx, 'camera (eye)', X(eye) + 10, Y(eye) - 12, o);
        L.label(ctx, 'data bus', X([-0.2, -0.36]) - 8, Y([-0.2, -0.36]), Object.assign({ align: 'right' }, o));
        L.label(ctx, '(spinal cord)', X([-0.2, -0.36]) - 8, Y([-0.2, -0.36]) + 14, Object.assign({ align: 'right' }, o));
        L.label(ctx, 'chassis and', X([-0.08, -0.42]), Y([-0.08, -0.42]), Object.assign({ align: 'center' }, o));
        L.label(ctx, 'power plant', X([-0.08, -0.42]), Y([-0.08, -0.42]) + 14, Object.assign({ align: 'center' }, o));
        L.label(ctx, 'muscle actuator', (X(sh) + X(A.e)) / 2 + 10, (Y(sh) + Y(A.e)) / 2 + 18, o);
        L.label(ctx, 'target', X(T) + 16, Y(T) - 2, { size: 11.5, color: K.mute });
      }
    };
    Pc.draw = () => {
      const ctx = Pc.ctx, K = C(); ctx.clearRect(0, 0, Pc.w, Pc.h);
      const F = L.frame(Pc, [0, 3], [-0.35, 1.7], { l: 36, r: 12, t: 36, b: 28 });
      L.grid(ctx, F, 0.5, 0.25);
      const dsec = sd.v / 1000;
      ctx.fillStyle = L.alpha(K.mute, 0.1); ctx.fillRect(F.X(0), F.T, F.X(dsec) - F.X(0), F.B - F.T);
      if (dsec > 0.06) L.label(ctx, 'reaction', F.X(0) + 4, F.T + 10, { size: 11, color: K.mute });
      ctx.fillStyle = L.alpha(K.s3, 0.16); ctx.fillRect(F.L, F.Y(1.02), F.R - F.L, F.Y(0.98) - F.Y(1.02));
      line(ctx, [[F.L, F.Y(1)], [F.R, F.Y(1)]], K.s2, 2, [8, 6]);
      L.ticks(ctx, F, { dx: 0.5, dy: 0.5, fy: v => num(v, 1) });
      if (trace.length > 1) line(ctx, trace.map(([te, g]) => [F.X(te), F.Y(L.clamp(g, -0.35, 1.7))]), K.ink, 2.6);
      L.label(ctx, 'at the target', F.R - 4, F.Y(1) - 12, { align: 'right', size: 12 });
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('seconds since the target moved', F.R, F.B + 14);
    };
    L.drag(Bc, {
      pick: pt => (Bc.F ? 'T' : null),
      move: (h, pt) => { const q = clampTarget([Bc.F.ix(pt.x), Bc.F.iy(pt.y)]); if (Math.hypot(q[0] - T[0], q[1] - T[1]) > 0.004) setTarget(q); },
    });
    const rnd = L.rng(20261205);
    $('rc-new').addEventListener('click', () => { const a = (rnd() - 0.35) * 1.6, r = 0.24 + rnd() * 0.3; setTarget([r * Math.cos(a), r * Math.sin(a)]); });
    $('rc-shove').addEventListener('click', () => {
      const d = [T[0] - p[0], T[1] - p[1]], l = Math.hypot(d[0], d[1]) || 1, side = rnd() < 0.5 ? 1 : -1;
      const dir = l > 0.02 ? [-d[1] / l * side, d[0] / l * side] : [0, side];
      v = [v[0] + dir[0] * 1.6, v[1] + dir[1] * 1.6];
    });
    const loop = L.loop(cb.closest('.sim'), dt => {
      if (!started) { started = true; setTarget(T); }
      const simT = dt * (slow.checked ? 0.25 : 1), steps = Math.round(simT / DT);
      for (let i = 0; i < steps; i++) { substep(); if (i % 8 === 0) record(); }
      record();
      // cosmetic pulses: vision slower than reflexes, as in the body
      spawn += dt;
      if (spawn > 0.12) {
        spawn = 0;
        pulses.push({ k: 'see', f: 0, s: 1 / Math.max(0.25, sd.v / 1000 * 2.5) });
        pulses.push({ k: 'cmd', f: 0, s: 1 / Math.max(0.5, sd.v / 1000 * 4) });
        if (reflex.checked) pulses.push({ k: 'ref', f: 0, s: 1 / 0.35 });
      }
      pulses.forEach(q => { q.f += dt * q.s * (slow.checked ? 0.25 : 1); });
      pulses = pulses.filter(q => q.f < 1);
      Bc.draw(); Pc.draw();
    });
    info(); Bc.draw(); Pc.draw(); loop.start();
  })();

  L.onTheme(() => { dyes = null; canvases.forEach(c => c.draw && c.draw()); });
})();
