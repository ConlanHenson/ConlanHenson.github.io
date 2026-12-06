/* Lesson 2 simulations.
   1. A curvy map of the plane: the true image of a small patch next to the Jacobian's parallelogram.
   2. A damped pendulum's phase portrait with a zoom viewfinder comparing the true flow with the
      Jacobian's straight-line flow, plus marbles that run on both. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('jac-in')) return;
  const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const mx = (a, b, c, d) => `<span class="mx"><span>${a}</span><span>${b}</span><span>${c}</span><span>${d}</span></span>`;

  // ======================================================================================
  // 1. The curvy map  x = u + a sin v,  y = v + a sin u
  // ======================================================================================
  const A = 0.55;
  const fmap = (u, v) => [u + A * Math.sin(v), v + A * Math.sin(u)];
  const jmap = (u, v) => [1, A * Math.cos(v), A * Math.cos(u), 1];   // row-major
  const W = { u: 0.9, v: -0.7, h: 0.6 };
  const cin = L.canvas($('jac-in')), cout = L.canvas($('jac-out'));
  let FI = null;

  function patchEdge(n) {         // the patch boundary, n points per side, counter-clockwise
    const pts = [], { u, v, h } = W;
    for (let i = 0; i < n; i++) pts.push([u - h + 2 * h * i / n, v - h]);
    for (let i = 0; i < n; i++) pts.push([u + h, v - h + 2 * h * i / n]);
    for (let i = 0; i < n; i++) pts.push([u + h - 2 * h * i / n, v + h]);
    for (let i = 0; i < n; i++) pts.push([u - h, v + h - 2 * h * i / n]);
    return pts;
  }
  function stepArrows(ctx, F, x0, y0, d1, d2) {
    const C = L.col();
    ctx.strokeStyle = C.s2; ctx.fillStyle = C.s2; L.arrow(ctx, F.X(x0), F.Y(y0), F.X(x0 + d1[0]), F.Y(y0 + d1[1]), 9, 2.4);
    ctx.strokeStyle = C.s3; ctx.fillStyle = C.s3; L.arrow(ctx, F.X(x0), F.Y(y0), F.X(x0 + d2[0]), F.Y(y0 + d2[1]), 9, 2.4);
  }
  function drawIn() {
    const c = cin, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = (FI = L.frame(c, [-3.3, 3.3], [-3.3, 3.3], { l: 8, r: 8, t: 30, b: 8 }, true));
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    for (let k = -3; k <= 3.001; k += 0.5) { line(ctx, F.X(k), F.Y(-3.2), F.X(k), F.Y(3.2)); line(ctx, F.X(-3.2), F.Y(k), F.X(3.2), F.Y(k)); }
    const { u, v, h } = W;
    ctx.fillStyle = L.alpha(C.s1, 0.22); ctx.strokeStyle = C.s1; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(F.X(u - h), F.Y(v + h), 2 * h * F.sx, 2 * h * F.sy); ctx.fill(); ctx.stroke();
    stepArrows(ctx, F, u, v, [h, 0], [0, h]);
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(F.X(u), F.Y(v), 5, 0, 7); ctx.fill();
    L.label(ctx, `(${L.fmt(u, 2)}, ${L.fmt(v, 2)})`, F.X(u) + 9, F.Y(v) - 12, { size: 12, weight: 600 });
    L.label(ctx, 'u →', F.R - 6, F.B - 10, { align: 'right', font: L.mathFont(14), color: C.mute });
    L.label(ctx, 'v ↑', F.L + 6, F.T + 10, { font: L.mathFont(14), color: C.mute });
  }
  function drawOut() {
    const c = cout, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [-3.9, 3.9], [-3.9, 3.9], { l: 8, r: 8, t: 30, b: 8 }, true);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    for (let k = -3; k <= 3.001; k += 0.5) {
      for (const along of [0, 1]) {
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const s = -3.2 + 6.4 * i / 64, p = along ? fmap(k, s) : fmap(s, k);
          i ? ctx.lineTo(F.X(p[0]), F.Y(p[1])) : ctx.moveTo(F.X(p[0]), F.Y(p[1]));
        }
        ctx.stroke();
      }
    }
    const { u, v, h } = W, P = fmap(u, v), J = jmap(u, v);
    // the true image of the patch
    ctx.fillStyle = L.alpha(C.s1, 0.22); ctx.strokeStyle = C.s1; ctx.lineWidth = 2;
    ctx.beginPath();
    patchEdge(40).forEach((q, i) => { const p = fmap(q[0], q[1]); i ? ctx.lineTo(F.X(p[0]), F.Y(p[1])) : ctx.moveTo(F.X(p[0]), F.Y(p[1])); });
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // the Jacobian's parallelogram: F(P) + J·(±h, ±h)
    const corner = (a, b) => [P[0] + J[0] * a + J[1] * b, P[1] + J[2] * a + J[3] * b];
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    [[-h, -h], [h, -h], [h, h], [-h, h]].forEach((d, i) => { const p = corner(d[0], d[1]); i ? ctx.lineTo(F.X(p[0]), F.Y(p[1])) : ctx.moveTo(F.X(p[0]), F.Y(p[1])); });
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    stepArrows(ctx, F, P[0], P[1], [J[0] * h, J[2] * h], [J[1] * h, J[3] * h]);
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(F.X(P[0]), F.Y(P[1]), 5, 0, 7); ctx.fill();
    L.label(ctx, 'x →', F.R - 6, F.B - 10, { align: 'right', font: L.mathFont(14), color: C.mute });
    L.label(ctx, 'y ↑', F.L + 6, F.T + 10, { font: L.mathFont(14), color: C.mute });
  }
  function warpReadouts() {
    const { u, v, h } = W, J = jmap(u, v), P = fmap(u, v);
    let worst = 0;
    for (const q of patchEdge(40)) {
      const p = fmap(q[0], q[1]), du = q[0] - u, dv = q[1] - v;
      worst = Math.max(worst, Math.hypot(p[0] - (P[0] + J[0] * du + J[1] * dv), p[1] - (P[1] + J[2] * du + J[3] * dv)));
    }
    $('jac-J').innerHTML = mx(L.fmt(J[0], 2), L.fmt(J[1], 2), L.fmt(J[2], 2), L.fmt(J[3], 2));
    const det = J[0] * J[3] - J[1] * J[2];
    $('jac-det').innerHTML = `${L.fmt(det, 2)}<small>this patch's area × ${L.fmt(det, 2)}</small>`;
    $('jac-err').innerHTML = `${(100 * worst / (2 * h)).toFixed(1)}% of the patch width<small>halve the patch and this roughly halves</small>`;
  }
  const drawWarp = () => { drawIn(); drawOut(); warpReadouts(); };
  cin.draw = drawIn; cout.draw = drawOut;
  L.slider('jac-h', x => L.fmt(x, 2), x => { W.h = x; drawWarp(); });
  L.drag(cin, {
    pick: p => FI && FI.inside(p.x, p.y),
    move: (hd, p) => { W.u = L.clamp(FI.ix(p.x), -2.4, 2.4); W.v = L.clamp(FI.iy(p.y), -2.4, 2.4); drawWarp(); },
  });

  // ======================================================================================
  // 2. The pendulum:  θ' = ω,  ω' = −G sin θ − b ω
  // ======================================================================================
  const G = 4;
  const P = { b: 0.3, cx: 0, cy: 0, z: 2 };       // friction, viewfinder centre, zoom
  const HW = 4.4, HH = 5;                          // phase plane: θ ∈ ±4.4, ω ∈ ±5
  const f = (th, om) => [om, -G * Math.sin(th) - P.b * om];
  const jac = th => [0, 1, -G * Math.cos(th), -P.b];
  const marbles = [];
  const cph = L.canvas($('jac-phase')), czm = L.canvas($('jac-zoom'));
  let FP = null, streaks = null, walk = null, cancelTween = null;

  // Flow streaks are expensive-ish, so they're drawn once into an offscreen canvas.
  function buildStreaks() {
    const c = cph, C = L.col();
    streaks = document.createElement('canvas');
    streaks.width = c.el.width; streaks.height = c.el.height;
    const ctx = streaks.getContext('2d'); ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    const F = L.frame(c, [-HW, HW], [-HH, HH], { l: 8, r: 8, t: 30, b: 8 });
    const rng = L.rng(7), cols = Math.max(10, Math.round(c.w / 30)), rows = Math.max(8, Math.round(c.h / 28));
    ctx.strokeStyle = L.alpha(C.mute, 0.55); ctx.fillStyle = L.alpha(C.mute, 0.7); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      let x = [-HW + 2 * HW * (i + 0.2 + 0.6 * rng()) / cols, -HH + 2 * HH * (j + 0.2 + 0.6 * rng()) / rows];
      const sp = Math.hypot(...f(x[0], x[1])), dt = Math.min(0.03, 0.022 / Math.max(0.2, sp / 3));
      ctx.beginPath(); ctx.moveTo(F.X(x[0]), F.Y(x[1]));
      for (let s = 0; s < 12; s++) { x = L.rk4(q => f(q[0], q[1]), x, dt); ctx.lineTo(F.X(x[0]), F.Y(x[1])); }
      ctx.stroke();
      ctx.beginPath(); ctx.arc(F.X(x[0]), F.Y(x[1]), 1.6, 0, 7); ctx.fill();
    }
  }
  const halfWin = () => [HW / P.z, HH / P.z];
  function drawPhase() {
    const c = cph, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = (FP = L.frame(c, [-HW, HW], [-HH, HH], { l: 8, r: 8, t: 30, b: 8 }));
    if (!streaks || streaks.width !== c.el.width || streaks.height !== c.el.height) buildStreaks();
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(streaks, 0, 0); ctx.restore();
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1; line(ctx, F.L, F.Y(0), F.R, F.Y(0));
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const [x, s] of [[-Math.PI, '−π'], [0, '0'], [Math.PI, 'π']]) ctx.fillText(s, F.X(x), F.Y(0) + 6);
    // balance points
    ctx.fillStyle = C.stable; ctx.beginPath(); ctx.arc(F.X(0), F.Y(0), 5.5, 0, 7); ctx.fill();
    for (const x of [-Math.PI, Math.PI]) { ctx.strokeStyle = C.unstable; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(F.X(x), F.Y(0), 5.5, 0, 7); ctx.stroke(); }
    L.label(ctx, 'hanging', F.X(0), F.Y(0) - 16, { align: 'center', size: 11.5, color: C.mute });
    L.label(ctx, 'upside down', F.X(Math.PI), F.Y(0) - 16, { align: 'center', size: 11.5, color: C.mute });
    L.label(ctx, 'θ →', F.R - 6, F.Y(0) - 12, { align: 'right', font: L.mathFont(14), color: C.mute });
    L.label(ctx, 'ω ↑', F.X(0) + 8, F.T + 10, { font: L.mathFont(14), color: C.mute });
    // marbles: true (ink) and the Jacobian's twin (dashed blue)
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    for (const m of marbles) {
      for (const [path, col, dash] of [[m.lp, C.s1, [5, 4]], [m.tp, C.ink, []]]) {
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash(dash);
        ctx.beginPath(); path.forEach((q, i) => (i ? ctx.lineTo(F.X(q[0]), F.Y(q[1])) : ctx.moveTo(F.X(q[0]), F.Y(q[1])))); ctx.stroke();
      }
      ctx.setLineDash([]);
      const a = m.tp[m.tp.length - 1], b = m.lp[m.lp.length - 1];
      ctx.fillStyle = C.s1; ctx.beginPath(); ctx.arc(F.X(b[0]), F.Y(b[1]), 4, 0, 7); ctx.fill();
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(F.X(a[0]), F.Y(a[1]), 5, 0, 7); ctx.fill();
    }
    ctx.restore();
    // the viewfinder: corner brackets around the zoomed window
    const [hw, hh] = halfWin(), x0 = F.X(P.cx - hw), x1 = F.X(P.cx + hw), y0 = F.Y(P.cy + hh), y1 = F.Y(P.cy - hh);
    const arm = Math.max(6, Math.min(16, (x1 - x0) / 3));
    ctx.strokeStyle = C.acc; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + sx * arm, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * arm); ctx.stroke();
    }
    ctx.lineWidth = 1.5; const cxp = F.X(P.cx), cyp = F.Y(P.cy);
    line(ctx, cxp - 6, cyp, cxp + 6, cyp); line(ctx, cxp, cyp - 6, cxp, cyp + 6);
    ctx.lineCap = 'butt';
  }

  function drawZoom() {
    const c = czm, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const [hw, hh] = halfWin();
    const F = L.frame(c, [P.cx - hw, P.cx + hw], [P.cy - hh, P.cy + hh], { l: 8, r: 8, t: 30, b: 8 });
    const f0 = f(P.cx, P.cy), J = jac(P.cx);
    const lin = (x, y) => [f0[0] + J[0] * (x - P.cx) + J[1] * (y - P.cy), f0[1] + J[2] * (x - P.cx) + J[3] * (y - P.cy)];
    const nx = Math.max(7, Math.round((F.R - F.L) / 44)), ny = Math.max(6, Math.round((F.B - F.T) / 44));
    const cell = Math.min((F.R - F.L) / nx, (F.B - F.T) / ny);
    const pts = [];
    let big = 1e-12, num = 0, den = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = F.x0 + (F.x1 - F.x0) * (i + 0.5) / nx, y = F.y0 + (F.y1 - F.y0) * (j + 0.5) / ny;
      const a = f(x, y), b = lin(x, y);
      // arrows live in pixel space, so scale each component by that axis's pixels per unit
      const ap = [a[0] * F.sx, -a[1] * F.sy], bp = [b[0] * F.sx, -b[1] * F.sy];
      big = Math.max(big, Math.hypot(...ap), Math.hypot(...bp));
      num += Math.hypot(a[0] - b[0], a[1] - b[1]); den += Math.hypot(a[0], a[1]);
      pts.push([F.X(x), F.Y(y), ap, bp]);
    }
    const k = 0.42 * cell / big;
    // Blue (the Jacobian's guess) underneath and wider; the true flow on top in ink, so wherever
    // the two agree the blue shows as a halo and wherever they disagree both are plain to see.
    for (const [px, py, ap, bp] of pts) {
      ctx.strokeStyle = C.s1; ctx.fillStyle = C.s1;
      L.arrow(ctx, px - bp[0] * k, py - bp[1] * k, px + bp[0] * k, py + bp[1] * k, 9, 3.2);
    }
    for (const [px, py, ap] of pts) {
      ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink;
      L.arrow(ctx, px - ap[0] * k, py - ap[1] * k, px + ap[0] * k, py + ap[1] * k, 6, 1.2);
    }
    // the straight-line paths (eigenvectors) when the viewfinder sits on a saddle or node
    const e = L.eig2(J[0], J[1], J[2], J[3]);
    if (Math.hypot(...f0) < 1e-9 && e.im[0] === 0) {
      ctx.save(); ctx.setLineDash([6, 5]); ctx.lineWidth = 1.8;
      for (const lam of e.re) {
        const d = [F.sx, -lam * F.sy], n = Math.hypot(...d), r = Math.hypot(c.w, c.h);
        ctx.strokeStyle = lam > 0 ? C.unstable : C.stable;
        line(ctx, F.X(P.cx) - d[0] / n * r, F.Y(P.cy) - d[1] / n * r, F.X(P.cx) + d[0] / n * r, F.Y(P.cy) + d[1] / n * r);
        L.label(ctx, lam > 0 ? 'falls away' : 'comes in', F.X(P.cx) + d[0] / n * 64, F.Y(P.cy) + d[1] / n * 64 - 10, { size: 12, color: C.ink });
      }
      ctx.restore();
    }
    $('jac-zoom-label').innerHTML = `<b>Inside the viewfinder, ×${P.z.toFixed(1)}.</b> Mismatch ${den > 1e-12 ? Math.round(100 * num / den) : 0}%`;
  }

  function pendReadouts() {
    const J = jac(P.cx), e = L.eig2(J[0], J[1], J[2], J[3]), f0 = f(P.cx, P.cy), still = Math.hypot(...f0) < 1e-9;
    $('jac-at').textContent = `(${L.fmt(P.cx, 2)}, ${L.fmt(P.cy, 2)})${still ? ', a balance point' : ''}`;
    $('jac-J2').innerHTML = mx('0', '1', L.fmt(J[2], 2), L.fmt(J[3], 2));
    $('jac-td2').textContent = `${L.fmt(e.tr, 2)} and ${L.fmt(e.det, 2)}`;
    $('jac-eig').textContent = L.fmtPair(e, 2);
    let s;
    if (!still) s = `<b>Not a balance point.</b> Here the state streams past at speed ${L.fmt(Math.hypot(...f0), 2)}, so zooming in makes every arrow parallel. The trace, −<var>b</var> = ${L.fmt(-P.b, 2)}, is the rate friction squeezes any small patch of states.`;
    else if (e.det < 0) s = `<b>Saddle.</b> The determinant is negative, so one eigenvalue is positive (${L.fmt(Math.max(...e.re), 2)}): a tiny tilt grows like <var>e</var><sup>${L.fmt(Math.max(...e.re), 2)}<var>t</var></sup>. Balanced upside down, it falls.`;
    else if (Math.abs(e.tr) < 1e-9) s = '<b>A tie.</b> With no friction the eigenvalues sit on the imaginary axis, so the straight-line test cannot decide. (The true pendulum swings forever; proving it takes Lesson 3.)';
    else if (e.tr < 0) s = `<b>Stable${e.im[0] !== 0 ? ' spiral' : ' node'}.</b> Trace negative, determinant positive: Lesson 1 says it settles${e.im[0] !== 0 ? `, swinging at about ${L.fmt(Math.abs(e.im[0]), 2)} rad/s on the way` : ' without swinging'}.`;
    else s = '<b>Unstable.</b>';
    $('jac-verdict').innerHTML = s;
  }
  const drawPend = () => { drawPhase(); drawZoom(); pendReadouts(); };
  cph.draw = drawPhase; czm.draw = drawZoom;
  L.onTheme(() => { streaks = null; drawWarp(); drawPend(); });

  // Marbles run on the true pendulum and on the Jacobian's straight-line copy around the viewfinder.
  function drop(x, y) {
    const f0 = f(P.cx, P.cy), J = jac(P.cx), cx = P.cx, cy = P.cy;
    const g = q => [f0[0] + J[0] * (q[0] - cx) + J[1] * (q[1] - cy), f0[1] + J[2] * (q[0] - cx) + J[3] * (q[1] - cy)];
    marbles.push({ t: [x, y], l: [x, y], tp: [[x, y]], lp: [[x, y]], g, age: 0, ldone: false });
    if (marbles.length > 4) marbles.shift();
    anim.start();
  }
  const anim = L.loop($('jac-phase'), dt => {
    let alive = false;
    for (const m of marbles) {
      if (m.age > 12) continue;
      alive = true; m.age += dt;
      const sub = 4, h = dt / sub;
      for (let s = 0; s < sub; s++) {
        m.t = L.rk4(q => f(q[0], q[1]), m.t, h);
        if (!m.ldone) { m.l = L.rk4(m.g, m.l, h); if (Math.abs(m.l[0]) > 3 * HW || Math.abs(m.l[1]) > 3 * HH) m.ldone = true; }
      }
      m.tp.push(m.t.slice()); if (!m.ldone) m.lp.push(m.l.slice());
    }
    drawPhase();
    return alive;
  });

  function snap() {
    for (const x of [-Math.PI, 0, Math.PI]) if (Math.abs(P.cx - x) < 0.25 && Math.abs(P.cy) < 0.3) { P.cx = x; P.cy = 0; }
  }
  L.drag(cph, {
    pick: p => {
      if (!FP || !FP.inside(p.x, p.y)) return null;
      const [hw, hh] = halfWin();
      const near = Math.abs(p.x - FP.X(P.cx)) < Math.max(18, hw * FP.sx) && Math.abs(p.y - FP.Y(P.cy)) < Math.max(18, hh * FP.sy);
      if (near) return { view: true, dx: FP.X(P.cx) - p.x, dy: FP.Y(P.cy) - p.y };
      if (walk) walk.pause();
      drop(FP.ix(p.x), FP.iy(p.y));
      return null;
    },
    move: (h, p) => {
      if (walk) walk.pause();
      P.cx = L.clamp(FP.ix(p.x + h.dx), -HW + 0.2, HW - 0.2); P.cy = L.clamp(FP.iy(p.y + h.dy), -HH + 0.2, HH - 0.2);
      snap(); drawPend();
    },
  });
  const zoomOf = s => 2 * Math.pow(20, s);
  const sz = L.slider('jac-z', s => '×' + zoomOf(s).toFixed(1), s => { if (walk) walk.pause(); P.z = zoomOf(s); drawPend(); });
  const sb = L.slider('jac-b', v => L.fmt(v, 2) + ' 1/s', v => { if (walk) walk.pause(); P.b = v; streaks = null; marbles.length = 0; drawPend(); });
  $('jac-clear').addEventListener('click', () => { marbles.length = 0; drawPhase(); });

  // Walkthrough
  function glide(to, then) {
    if (cancelTween) cancelTween();
    const from = { cx: P.cx, cy: P.cy, z: P.z, b: P.b };
    to = Object.assign({}, from, to);
    const bChanged = to.b !== from.b;
    cancelTween = L.tween(from, to, 1100, v => {
      Object.assign(P, v);
      if (bChanged) streaks = null;
      sz.set(Math.log(P.z / 2) / Math.log(20)); sb.set(P.b);
      drawPend();
    }, () => { cancelTween = null; if (then) then(); });
  }
  walk = L.walk($('jac-walk'), {
    bottom: () => { marbles.length = 0; glide({ cx: 0, cy: 0, z: 2, b: 0.3 }); },
    zoom: () => glide({ cx: 0, cy: 0, z: 18 }),
    verdict: () => glide({ cx: 0, cy: 0, z: 6 }),
    top: () => { marbles.length = 0; glide({ cx: Math.PI, cy: 0, z: 4 }); },
    marbles: () => glide({ cx: Math.PI, cy: 0, z: 4 }, () => { drop(Math.PI - 0.25, 0.45); drop(Math.PI + 0.2, -0.5); drop(Math.PI - 0.5, 0.95); }),
    elsewhere: () => { marbles.length = 0; glide({ cx: -1.6, cy: 2.4, z: 10 }); },
  }, 8000);

  drawWarp();
  drawPend();
})();
