/* Lesson 1 simulation: a mass, spring and damper, its two poles on the s-plane, and its spot on the
   trace–determinant map. One shared state drives all four views. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('lin-machine')) return;

  const S = { m: 1, c: 1.2, k: 16 };                 // the system
  const LIM = { m: [0.25, 4], c: [-3, 14], k: [-15, 60] };
  const T = 10, N = 600;                             // response window (s) and samples
  const Y = new Float64Array(N + 1);                 // position after release from y = 1
  const STOP = 1.65;                                 // the bumpers, in units of displacement
  let info = null, t = 0, walk = null, cancelTween = null;

  const mach = L.canvas($('lin-machine')), plot = L.canvas($('lin-plot'));
  const sp = L.canvas($('lin-splane')), td = L.canvas($('lin-td'));

  // ---- The physics -------------------------------------------------------------------------
  function analyse() {
    const tr = -S.c / S.m, det = S.k / S.m;
    const e = L.eig2(0, 1, -S.k / S.m, -S.c / S.m);
    const o = { tr, det, e, stable: tr < -1e-9 && det > 1e-9 };
    o.wn = det > 0 ? Math.sqrt(det) : NaN;
    o.zeta = det > 0 ? -tr / (2 * Math.sqrt(det)) : NaN;
    o.slow = Math.max(e.re[0], e.re[1]);
    // y'' = -(k y + c v) / m from y = 1, v = 0, integrated with RK4 (10 substeps per sample).
    // The block stops dead at the bumpers, like the real machine would.
    let y = 1, v = 0, hit = false;
    const h = T / N / 10, acc = (y, v) => -(S.k * y + S.c * v) / S.m;
    Y[0] = 1;
    for (let i = 1; i <= N; i++) {
      for (let s = 0; s < 10 && !hit; s++) {
        const a1 = acc(y, v), y2 = y + h / 2 * v, v2 = v + h / 2 * a1;
        const a2 = acc(y2, v2), y3 = y + h / 2 * v2, v3 = v + h / 2 * a2;
        const a3 = acc(y3, v3), y4 = y + h * v3, v4 = v + h * a3;
        const a4 = acc(y4, v4);
        y += h / 6 * (v + 2 * v2 + 2 * v3 + v4);
        v += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4);
        if (Math.abs(y) >= STOP) { y = Math.sign(y) * STOP; v = 0; hit = true; }
      }
      Y[i] = y;
    }
    o.hit = hit;
    o.settled = NaN;
    if (o.stable) {
      let last = -1;
      for (let i = 0; i <= N; i++) if (Math.abs(Y[i]) > 0.02) last = i;
      if (last < N) o.settled = (last + 1) * T / N;
    }
    let mn = 0, imn = -1;
    for (let i = 0; i <= N; i++) if (Y[i] < mn) { mn = Y[i]; imn = i; }
    o.over = -mn; o.overAt = imn * T / N;
    o.osFormula = o.stable && o.zeta < 1 ? Math.exp(-Math.PI * o.zeta / Math.sqrt(1 - o.zeta * o.zeta)) : 0;
    info = o;
  }
  const yAt = time => { const u = L.clamp(time / T, 0, 1) * N, i = Math.floor(u), f = u - i; return i >= N ? Y[N] : Y[i] * (1 - f) + Y[i + 1] * f; };

  // ---- Words and numbers -------------------------------------------------------------------
  function verdict(o) {
    const z = o.zeta;
    if (o.det < -1e-9) return '<b>Saddle.</b> The spring pushes away, so one pole sits on the positive real axis and the block runs off without ever swinging back. Think of a broom balanced on your palm.';
    if (Math.abs(o.det) <= 1e-9) return '<b>No spring at all.</b> One pole sits at zero, so nothing pulls the block back to center. It just coasts to a stop wherever the damper lets it.';
    if (Math.abs(o.tr) <= 1e-9) return `<b>Marginally stable.</b> No damping, so the poles sit on the vertical axis and it rings forever, once every ${L.fmt(2 * Math.PI / o.wn, 2)} s.`;
    if (o.tr > 0) return z > -1 ? '<b>Unstable.</b> Negative damping feeds energy in. The poles sit in the right half and the swing grows every cycle until the block hits the stops.' : '<b>Unstable.</b> Both poles sit on the positive real axis, so it runs away without swinging.';
    if (z < 0.98) return `<b>Underdamped</b>, <var>ζ</var> = ${L.fmt(z, 2)}. ${o.osFormula >= 0.01 ? `It swings ${L.pct(o.osFormula)} past center and rings about once every ${L.fmt(2 * Math.PI / Math.abs(o.e.im[0]), 2)} s while the swing dies away.` : 'Close to critical: it barely swings past center before settling.'}`;
    if (z <= 1.02) return '<b>Critically damped</b>, <var>ζ</var> ≈ 1. The two poles meet on the real axis: the fastest return to center with no overshoot.';
    return `<b>Overdamped</b>, <var>ζ</var> = ${L.fmt(z, 2)}. No overshoot, but the slow pole at ${L.fmt(o.slow, 2)} drags the return out to about ${L.fmt(4 / -o.slow, 1)} s.`;
  }
  function readouts() {
    const o = info;
    $('lin-A').innerHTML = `<span class="mx"><span>0</span><span>1</span><span>${L.fmt(-S.k / S.m, 2)}</span><span>${L.fmt(-S.c / S.m, 2)}</span></span>`;
    $('lin-trdet').textContent = `${L.fmt(o.tr, 2)} and ${L.fmt(o.det, 2)}`;
    $('lin-poles').textContent = L.fmtPair(o.e, 2);
    $('lin-wz').innerHTML = o.det > 0 ? `${L.fmt(o.wn, 2)} rad/s, ${L.fmt(o.zeta, 2)}` : 'not defined<small>det <var>A</var> ≤ 0</small>';
    $('lin-os').innerHTML = o.stable && o.zeta < 1
      ? `${L.pct(o.over)}<small>formula: ${L.pct(o.osFormula)}</small>`
      : (o.stable ? 'none' : '–');
    $('lin-ts').innerHTML = o.stable
      ? `${isNaN(o.settled) ? 'over 10 s' : L.fmt(o.settled, 1) + ' s'}<small>rule of thumb 4/|<var>σ</var>|: ${L.fmt(4 / -o.slow, 1)} s</small>`
      : 'never';
    $('lin-verdict').innerHTML = verdict(o);
  }

  // ---- Drawing -----------------------------------------------------------------------------
  const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

  function drawMachine() {
    const c = mach, ctx = c.ctx, C = L.col(), W = c.w, H = c.h;
    ctx.clearRect(0, 0, W, H);
    const floor = Math.round(H * 0.8) + .5, bw = Math.min(84, W * 0.13), bh = Math.min(64, H * 0.34);
    const wallX = 22, x0 = W * 0.56, unit = W * 0.2, cy = floor - bh / 2;
    const y = L.clamp(yAt(t), -STOP, STOP), bx = x0 + y * unit, left = bx - bw / 2;
    const top = Math.max(34, cy - bh * 1.05);
    // floor, wall and hatching
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.5; line(ctx, wallX, floor, W - 10, floor);
    ctx.save(); ctx.beginPath(); ctx.rect(0, top, wallX, floor - top); ctx.clip();
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    for (let k = -40; k < floor; k += 9) line(ctx, 0, k + wallX, wallX, k);
    ctx.restore();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; line(ctx, wallX, top, wallX, floor);
    // scale under the floor: -1, rest, +1
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const [u, s] of [[-1, '−1'], [0, 'rest'], [1, '+1']]) { const px = x0 + u * unit; line(ctx, px, floor, px, floor + 5); ctx.fillText(s, px, floor + 8); }
    ctx.setLineDash([3, 4]); line(ctx, x0, top + 6, x0, floor); ctx.setLineDash([]);
    // bumpers
    for (const sgn of [-1, 1]) {
      const px = x0 + sgn * (STOP * unit + bw / 2);
      const touching = Math.abs(Math.abs(y) - STOP) < 1e-6 && Math.sign(y) === sgn;
      ctx.fillStyle = touching ? C.unstable : C.axis;
      ctx.fillRect(px + (sgn > 0 ? 0 : -6), floor - 8, 6, 8);
    }
    // spring (upper) and damper (lower), both from the wall to the block
    const ys = cy - bh * 0.24, yd = cy + bh * 0.1;
    const sx0 = wallX, sx1 = left, lead = 10, coils = 9, amp = Math.min(9, bh * 0.15);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.6; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(sx0, ys); ctx.lineTo(sx0 + lead, ys);
    const span = Math.max(4, sx1 - sx0 - 2 * lead);
    for (let i = 0; i < coils * 2; i++) ctx.lineTo(sx0 + lead + span * (i + 0.5) / (coils * 2), ys + (i % 2 ? amp : -amp));
    ctx.lineTo(sx1 - lead, ys); ctx.lineTo(sx1, ys); ctx.stroke();
    const restLeft = x0 - bw / 2, cyl0 = wallX + 16, cylLen = Math.max(30, (restLeft - cyl0) * 0.55), ch = Math.min(16, bh * 0.28);
    line(ctx, wallX, yd, cyl0, yd);
    ctx.beginPath(); ctx.moveTo(cyl0 + cylLen, yd - ch / 2); ctx.lineTo(cyl0, yd - ch / 2); ctx.lineTo(cyl0, yd + ch / 2); ctx.lineTo(cyl0 + cylLen, yd + ch / 2); ctx.stroke();
    const piston = L.clamp(left - (restLeft - (cyl0 + cylLen * 0.55)), cyl0 + 4, cyl0 + cylLen - 3);
    line(ctx, piston, yd, left, yd);
    ctx.lineWidth = 2.4; line(ctx, piston, yd - ch / 2 + 3, piston, yd + ch / 2 - 3);
    // labels for k and c
    ctx.fillStyle = C.mute; ctx.font = L.mathFont(16); ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('k', (sx0 + sx1) / 2, ys - amp - 3);
    ctx.textBaseline = 'top'; ctx.fillText('c', cyl0 + cylLen / 2, yd + ch / 2 + 3);
    // the block
    ctx.fillStyle = C.s1;
    ctx.beginPath(); ctx.roundRect(left, floor - bh, bw, bh, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = L.mathFont(20); ctx.textBaseline = 'middle'; ctx.fillText('m', bx, cy + 1);
  }

  function drawPlot() {
    const c = plot, ctx = c.ctx, C = L.col(), o = info;
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [0, T], [-1.35, 1.35], { l: 36, r: 14, t: 34, b: 28 });
    L.grid(ctx, F, 1, 0.5);
    ctx.fillStyle = L.alpha(C.s3, 0.22);
    ctx.fillRect(F.L, F.Y(0.02), F.R - F.L, Math.max(2, F.Y(-0.02) - F.Y(0.02)));
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1; line(ctx, F.L, Math.round(F.Y(0)) + .5, F.R, Math.round(F.Y(0)) + .5);
    L.ticks(ctx, F, { dx: 2, dy: 0.5, fy: v => (v === 0 ? '0' : L.fmtTick(v)) });
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    // envelope e^{σt} for complex poles
    if (o.e.im[0] !== 0) {
      ctx.strokeStyle = C.mute; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
      const env = Math.sqrt(1 + Math.pow(o.e.re[0] / o.e.im[0], 2));
      for (const s of [1, -1]) {
        ctx.beginPath();
        for (let i = 0; i <= 200; i++) { const tt = T * i / 200, v = s * env * Math.exp(o.e.re[0] * tt); i ? ctx.lineTo(F.X(tt), F.Y(v)) : ctx.moveTo(F.X(tt), F.Y(v)); }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    // the response
    ctx.strokeStyle = C.s1; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= N; i++) { const px = F.X(i * T / N), py = F.Y(L.clamp(Y[i], -2, 2)); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.restore();
    // markers: deepest swing and settling time
    if (o.stable && o.zeta < 1 && o.over > 0.01) {
      const px = F.X(o.overAt), py = F.Y(-o.over);
      ctx.fillStyle = C.s1; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill();
      L.label(ctx, `${L.pct(o.over)} past center`, px + 8, py + 12, { color: C.ink, size: 12 });
    }
    if (o.stable && !isNaN(o.settled)) {
      const px = F.X(o.settled);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.setLineDash([2, 3]); line(ctx, px, F.T + 4, px, F.B); ctx.setLineDash([]);
      L.label(ctx, `settled at ${L.fmt(o.settled, 1)} s`, Math.min(px + 6, F.R - 110), F.T + 10, { size: 12 });
    }
    L.label(ctx, 'within 2%', F.R - 4, F.Y(0) - 10, { align: 'right', color: C.mute, size: 11.5 });
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText('time (s)', F.R, c.h - 3);
    // playhead
    const px = F.X(t), py = F.Y(L.clamp(yAt(t), -2, 2));
    ctx.strokeStyle = L.alpha(C.ink, 0.35); ctx.lineWidth = 1; line(ctx, px, F.T, px, F.B);
    ctx.fillStyle = C.panel; ctx.strokeStyle = C.s1; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px, py, 5.5, 0, 7); ctx.fill(); ctx.stroke();
  }

  let SF = null, TF = null;   // current frames, kept for dragging
  function drawS() {
    const c = sp, ctx = c.ctx, C = L.col(), o = info;
    ctx.clearRect(0, 0, c.w, c.h);
    // Same scale on both axes; the vertical axis sits near the right so the stable half gets the room.
    const pad = { l: 8, r: 8, t: 30, b: 8 }, hh = 6.5, sc = (c.h - pad.t - pad.b) / (2 * hh);
    const F = (SF = L.frame(c, [4 - (c.w - pad.l - pad.r) / sc, 4], [-hh, hh], pad));
    const X0 = F.X(0);
    ctx.fillStyle = L.alpha(C.stable, 0.07); ctx.fillRect(F.L, F.T, X0 - F.L, F.B - F.T);
    ctx.fillStyle = L.alpha(C.unstable, 0.08); ctx.fillRect(X0, F.T, F.R - X0, F.B - F.T);
    L.grid(ctx, F, 1, 1);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.5;
    line(ctx, F.L, F.Y(0), F.R, F.Y(0)); line(ctx, X0, F.T, X0, F.B);
    L.ticks(ctx, F, { dx: F.x1 - F.x0 > 16 ? 4 : 2, xAt: 0, skipZero: true });
    L.label(ctx, 'stable', F.L + 8, F.B - 12, { color: C.mute, size: 12, weight: 600 });
    L.label(ctx, 'unstable', F.R - 6, F.B - 12, { color: C.mute, size: 12, weight: 600, align: 'right' });
    L.label(ctx, '← dies out faster', F.L + 8, F.Y(0) - 11, { color: C.mute, size: 11.5 });
    let hy = F.T + 52;                            // a height where neither pole sits on the words
    while (hy < F.Y(0) - 40 && o.e.im.some((v, i) => Math.abs(F.Y(v) - hy) < 18 && F.X(o.e.re[i]) > X0 - 120 && F.X(o.e.re[i]) < X0 + 10)) hy += 16;
    L.label(ctx, 'wiggles faster ↑', X0 - 6, hy, { color: C.mute, size: 11.5, align: 'right' });
    // guides for a complex pair: the ζ ray from the origin and the projections onto the axes
    const p = [0, 1].map(i => ({ x: o.e.re[i], y: o.e.im[i] }));
    if (o.e.im[0] !== 0) {
      const u = p[0], px = F.X(u.x), py = F.Y(u.y);
      ctx.strokeStyle = C.mute; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
      line(ctx, X0, F.Y(0), px, py); line(ctx, px, py, px, F.Y(0)); line(ctx, px, py, X0, py);
      ctx.setLineDash([]);
    }
    L.label(ctx, `poles: ${L.fmtPair(o.e, 2)}`, F.L + 8, F.T + 12, { size: 12.5, weight: 600 });
    if (o.det > 0) L.label(ctx, `ζ = ${L.fmt(o.zeta, 2)}, the cosine of the ray's angle`, F.L + 8, F.T + 30, { size: 12, color: C.mute });
    for (const q of p) {
      const px = L.clamp(F.X(q.x), F.L + 8, F.R - 8), py = L.clamp(F.Y(q.y), F.T + 8, F.B - 8);
      ctx.lineCap = 'round';
      ctx.strokeStyle = C.panel; ctx.lineWidth = 7; line(ctx, px - 7, py - 7, px + 7, py + 7); line(ctx, px - 7, py + 7, px + 7, py - 7);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 3; line(ctx, px - 7, py - 7, px + 7, py + 7); line(ctx, px - 7, py + 7, px + 7, py - 7);
      ctx.lineCap = 'butt';
    }
  }

  function drawTD() {
    const c = td, ctx = c.ctx, C = L.col(), o = info;
    ctx.clearRect(0, 0, c.w, c.h);
    const F = (TF = L.frame(c, [-13, 5], [-16, 62], { l: 8, r: 8, t: 30, b: 8 }));
    const X0 = F.X(0), Y0 = F.Y(0);
    ctx.fillStyle = L.alpha(C.unstable, 0.10); ctx.fillRect(F.L, Y0, F.R - F.L, F.B - Y0);
    ctx.fillStyle = L.alpha(C.unstable, 0.07); ctx.fillRect(X0, F.T, F.R - X0, Y0 - F.T);
    ctx.fillStyle = L.alpha(C.stable, 0.08); ctx.fillRect(F.L, F.T, X0 - F.L, Y0 - F.T);
    L.grid(ctx, F, 2, 10);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1.5; line(ctx, F.L, Y0, F.R, Y0); line(ctx, X0, F.T, X0, F.B);
    // the parabola det = tr²/4 splits wiggle from no-wiggle
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) { const x = F.x0 + (F.x1 - F.x0) * i / 160, y = x * x / 4; i ? ctx.lineTo(F.X(x), F.Y(y)) : ctx.moveTo(F.X(x), F.Y(y)); }
    ctx.stroke(); ctx.setLineDash([]);
    const lab = (s, x, y, o2) => L.label(ctx, s, F.X(x), F.Y(y), Object.assign({ size: 12 }, o2));
    lab('settles, wiggling', -12.4, 52);
    lab('settles, no wiggle', -12.4, 14);
    lab('grows', 4.6, 50, { align: 'right' });
    lab('saddle: runs away', -12.4, -9);
    lab('det = tr²/4', -8.8, 30.5, { color: C.mute, size: 11.5 });
    ctx.save(); ctx.translate(X0 - 8, F.Y(36)); ctx.rotate(-Math.PI / 2);
    L.label(ctx, 'rings forever', 0, 0, { align: 'center', color: C.mute, size: 11.5 }); ctx.restore();
    lab('trace →', 4.6, -2.8, { align: 'right', color: C.mute, size: 11.5 });
    lab('det ↑', 0.3, 60, { color: C.mute, size: 11.5 });
    // this system
    const px = L.clamp(F.X(o.tr), F.L + 6, F.R - 6), py = L.clamp(F.Y(o.det), F.T + 6, F.B - 6);
    ctx.fillStyle = C.acc; ctx.strokeStyle = C.panel; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px, py, 8, 0, 7); ctx.fill(); ctx.stroke();
  }

  function drawAll() { drawMachine(); drawPlot(); drawS(); drawTD(); }
  mach.draw = drawMachine; plot.draw = drawPlot; sp.draw = drawS; td.draw = drawTD;
  L.onTheme(drawAll);

  // ---- Wiring ------------------------------------------------------------------------------
  const units = { m: ' kg', c: ' N·s/m', k: ' N/m' };
  const sl = {};
  for (const key of ['m', 'c', 'k']) {
    sl[key] = L.slider('lin-' + key, v => L.fmt(v, key === 'm' ? 2 : 1) + units[key], v => { S[key] = v; touched(); }, () => release());
  }
  function update() { analyse(); readouts(); drawAll(); }
  function touched() { if (walk) walk.pause(); if (cancelTween) cancelTween(); update(); }
  function syncSliders() { for (const key of ['m', 'c', 'k']) sl[key].set(S[key]); }

  const anim = L.loop($('lin-machine'), dt => {
    t = Math.min(T, t + dt);
    drawMachine(); drawPlot();
    return t < T;
  });
  function release() { t = 0; drawMachine(); drawPlot(); if (!L.reducedMotion() || walk.playing) anim.start(); }
  $('lin-release').addEventListener('click', () => { t = 0; anim.start(); });

  // Set the system from a trace and determinant (keeping the mass).
  function setTD(tr, det) {
    S.c = L.clamp(-tr * S.m, LIM.c[0], LIM.c[1]);
    S.k = L.clamp(det * S.m, LIM.k[0], LIM.k[1]);
    syncSliders(); touched();
  }
  L.drag(td, {
    pick: p => TF && TF.inside(p.x, p.y),
    move: (h, p) => setTD(TF.ix(p.x), TF.iy(p.y)),
    end: () => release(),
  });
  L.drag(sp, {
    pick: p => {
      if (!SF) return null;
      const e = info.e, d = [0, 1].map(i => Math.hypot(SF.X(e.re[i]) - p.x, SF.Y(e.im[i]) - p.y));
      const i = d[0] <= d[1] ? 0 : 1;
      // Real, distinct poles: drag one and keep the other where it is.
      return { fixed: e.im[0] === 0 && Math.abs(e.re[0] - e.re[1]) > 1e-6 ? e.re[1 - i] : null };
    },
    move: (h, p) => {
      const s = SF.ix(p.x), w = Math.abs(SF.iy(p.y));
      if (w > 0.15) { h.fixed = null; setTD(2 * s, s * s + w * w); }
      else if (h.fixed != null) setTD(s + h.fixed, s * h.fixed);
      else setTD(2 * s, s * s);
    },
    end: () => release(),
  });

  // Walkthrough chapters glide to a setting, then pull and release the block.
  function goTo(target) {
    if (cancelTween) cancelTween();
    const from = { m: S.m, c: S.c, k: S.k };
    cancelTween = L.tween(from, target, 900, v => { Object.assign(S, v); syncSliders(); update(); }, () => { cancelTween = null; release(); });
  }
  walk = L.walk($('lin-walk'), {
    spring: () => goTo({ m: 1, c: 0, k: 16 }),
    damper: () => goTo({ m: 1, c: 1.2, k: 16 }),
    critical: () => goTo({ m: 1, c: 8, k: 16 }),
    over: () => goTo({ m: 1, c: 14, k: 16 }),
    pump: () => goTo({ m: 1, c: -0.6, k: 16 }),
    broom: () => goTo({ m: 1, c: 1, k: -8 }),
  }, 8500);

  update();
  release();
})();
