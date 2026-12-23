/* Lesson 5 simulations.
   1. One Kalman update drawn as bell curves: prior x measurement = a sharper posterior.
   2. A boat in fog: the true path, noisy GPS fixes and a constant-velocity Kalman filter that only
      ever sees the fixes. The view follows the boat; the strip chart checks the filter's honesty. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('kal-bells')) return;
  const line = (ctx, x1, y1, x2, y2) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };

  // ======================================================================================
  // 1. The bell curves
  // ======================================================================================
  const B = { mp: 100, sp: 10, z: 112, sz: 5 };
  const pdf = (x, m, s) => Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const blend = () => { const P = B.sp ** 2, R = B.sz ** 2, K = P / (P + R); return { K, m: B.mp + K * (B.z - B.mp), s: Math.sqrt((1 - K) * P) }; };
  const cbell = L.canvas($('kal-bells'));
  let FB = null;
  function drawBells() {
    const c = cbell, ctx = c.ctx, C = L.col(), q = blend();
    ctx.clearRect(0, 0, c.w, c.h);
    const top = pdf(0, 0, q.s);
    const F = (FB = L.frame(c, [55, 155], [0, top * 1.42], { l: 14, r: 14, t: 34, b: 30 }));
    L.grid(ctx, F, 10, null);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1; line(ctx, F.L, F.B, F.R, F.B);
    L.ticks(ctx, F, { dx: 10 });
    const curves = [[B.mp, B.sp, C.s1, `your guess ${L.fmt(B.mp, 1)} ± ${L.fmt(B.sp, 1)}`], [B.z, B.sz, C.s2, `GPS ${L.fmt(B.z, 1)} ± ${L.fmt(B.sz, 1)}`], [q.m, q.s, C.s3, `blend ${L.fmt(q.m, 1)} ± ${L.fmt(q.s, 1)}`]];
    for (const [m, s, col] of curves) {
      ctx.beginPath(); ctx.moveTo(F.L, F.B);
      for (let i = 0; i <= 240; i++) { const x = F.x0 + (F.x1 - F.x0) * i / 240; ctx.lineTo(F.X(x), F.Y(pdf(x, m, s))); }
      ctx.lineTo(F.R, F.B); ctx.closePath();
      ctx.fillStyle = L.alpha(col, 0.16); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.stroke();
    }
    // the surprise, and the fraction K of it that the guess moves
    const yS = F.Y(top * 0.06), yK = Math.min(F.Y(top * 0.16), yS - 18), from = F.X(B.mp), fwd = B.z >= B.mp;
    const beside = (text, y, to) => {            // the label sits behind the arrow's tail, or past its tip when there's no room
      ctx.font = L.font(12); const w = ctx.measureText(text).width;
      if (fwd) { const ok = from - 10 - w > F.L; L.label(ctx, text, ok ? from - 10 : to + 10, y, { align: ok ? 'right' : 'left', size: 12 }); }
      else { const ok = from + 10 + w < F.R; L.label(ctx, text, ok ? from + 10 : to - 10, y, { align: ok ? 'left' : 'right', size: 12 }); }
    };
    ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; L.arrow(ctx, from, yS, F.X(B.z), yS, 8, 1.6);
    beside(`surprise ${L.fmt(B.z - B.mp, 1)}`, yS, F.X(B.z));
    ctx.strokeStyle = C.s3; ctx.fillStyle = C.s3; L.arrow(ctx, from, yK, F.X(q.m), yK, 8, 2.2);
    beside(`K × surprise = ${L.fmt(q.m - B.mp, 1)}`, yK, F.X(q.m));
    // labels at the peaks, nudged apart vertically when they would collide
    const placed = [];
    for (const [m, s, col, text] of curves.slice().sort((a, b) => a[1] - b[1])) {
      let x = F.X(m), y = F.Y(pdf(m, m, s)) - 12;
      ctx.font = L.font(12.5, 600);
      const w = ctx.measureText(text).width + 8;
      x = L.clamp(x, F.L + w / 2, F.R - w / 2);
      for (const p of placed) if (Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < 17) y = p.y - 18;
      placed.push({ x, y, w });
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(F.X(m), F.Y(pdf(m, m, s)), 4.5, 0, 7); ctx.fill();
      L.label(ctx, text, x, y, { align: 'center', size: 12.5, weight: 600 });
    }
    $('kal-K').innerHTML = `${L.fmt(q.K, 2)}<small>${L.fmt(B.sp, 1)}² / (${L.fmt(B.sp, 1)}² + ${L.fmt(B.sz, 1)}²)</small>`;
    $('kal-mu').innerHTML = `${L.fmt(q.m, 1)} m<small>${L.fmt(B.mp, 1)} + ${L.fmt(q.K, 2)} × ${L.fmt(B.z - B.mp, 1)}</small>`;
    $('kal-s').innerHTML = `± ${L.fmt(q.s, 1)} m<small>better than ± ${L.fmt(Math.min(B.sp, B.sz), 1)}, the better of the two</small>`;
  }
  cbell.draw = drawBells;
  L.slider('kal-sp', v => L.fmt(v, 1) + ' m', v => { B.sp = v; drawBells(); });
  L.slider('kal-sz', v => L.fmt(v, 1) + ' m', v => { B.sz = v; drawBells(); });
  L.drag(cbell, {
    pick: p => {
      if (!FB) return null;
      const dp = Math.abs(p.x - FB.X(B.mp)), dz = Math.abs(p.x - FB.X(B.z));
      return dp <= dz ? { k: 'mp' } : { k: 'z' };
    },
    move: (h, p) => { B[h.k] = L.clamp(FB.ix(p.x), 58, 152); drawBells(); },
  });

  // ======================================================================================
  // 2. The boat in fog
  // ======================================================================================
  const SPEED = 3, H = 1 / 120;                  // simulated seconds per real second; substep
  const qTrue = u => 0.01 * Math.pow(1000, u), qFilt = u => 0.01 * Math.pow(10, 4 * u);
  const S = { sg: 12, hz: 1, ut: 0.5, uf: 0.375, fog: false, fogUntil: 0, showEst: true, paused: false };
  let rng, T, E, Pm, t, nextFix, started, lastK, truthPath, estPath, fixes, elog, glog, cam;
  function reset() {
    rng = L.rng(1960);
    T = { x: 0, y: 0, vx: 7, vy: 3 };
    E = { x: 0, y: 0, vx: 0, vy: 0 }; Pm = [1, 0, 1];
    t = 0; nextFix = 0.2; started = false; lastK = 0;
    truthPath = []; estPath = []; fixes = []; elog = []; glog = [];
    cam = { x: 0, y: 0 };
  }
  const clearStats = () => { elog = elog.filter(e => e.t > t - 0.01); glog = []; };
  const R = () => (S.sg / Math.SQRT2) ** 2;      // per-axis variance, so the 2D typical error is S.sg

  function simStep(h) {
    const qt = qTrue(S.ut), qf = qFilt(S.uf);
    // the truth: constant velocity plus random pushes (exactly the filter's model), with a gentle
    // pull back to cruising speed so the boat neither stalls nor races off
    const sp = Math.hypot(T.vx, T.vy), reg = 0.05 * (8 - sp) / Math.max(sp, 0.5);
    T.vx += (rng.normal() * Math.sqrt(qt / h) + reg * T.vx) * h;
    T.vy += (rng.normal() * Math.sqrt(qt / h) + reg * T.vy) * h;
    T.x += T.vx * h; T.y += T.vy * h;
    t += h;
    if (!started) return;
    // predict
    E.x += E.vx * h; E.y += E.vy * h;
    const [a, b, c] = Pm;
    Pm = [a + 2 * h * b + h * h * c + qf * h * h * h / 3, b + h * c + qf * h * h / 2, c + qf * h];
  }
  function fix() {
    const r = Math.sqrt(R()), z = { x: T.x + r * rng.normal(), y: T.y + r * rng.normal(), t };
    fixes.push(z); glog.push({ t, e: Math.hypot(z.x - T.x, z.y - T.y) });
    if (!started) { E = { x: z.x, y: z.y, vx: 0, vy: 0 }; Pm = [R(), 0, 64]; started = true; return; }
    // update
    const s = Pm[0] + R(), kp = Pm[0] / s, kv = Pm[1] / s;
    const ix = z.x - E.x, iy = z.y - E.y;
    E.x += kp * ix; E.vx += kv * ix; E.y += kp * iy; E.vy += kv * iy;
    Pm = [Pm[0] * (1 - kp), Pm[1] * (1 - kp), Pm[2] - kv * Pm[1]];
    lastK = kp;
  }
  let logClock = 0;
  function advance(simDt) {
    let n = Math.round(simDt / H);
    while (n-- > 0) {
      simStep(H);
      if (S.fog && t >= S.fogUntil && S.fogUntil > 0) setFog(false);
      if (t >= nextFix) { nextFix += 1 / S.hz; if (!S.fog) fix(); }
      logClock += H;
      if (logClock >= 0.1) {
        logClock = 0;
        truthPath.push([T.x, T.y]);
        if (started) { estPath.push([E.x, E.y]); elog.push({ t, e: Math.hypot(E.x - T.x, E.y - T.y), r: 2.4477 * Math.sqrt(Pm[0]), fog: S.fog }); }
      }
    }
    const keep = 60 / 0.1;
    if (truthPath.length > keep) truthPath.splice(0, truthPath.length - keep);
    if (estPath.length > keep) estPath.splice(0, estPath.length - keep);
    while (fixes.length && fixes[0].t < t - 20) fixes.shift();
    while (elog.length && elog[0].t < t - 40) elog.shift();
    while (glog.length && glog[0].t < t - 40) glog.shift();
  }

  const csea = L.canvas($('kal-sea')), cerr = L.canvas($('kal-err'));
  function drawSea() {
    const c = csea, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    cam.x += (T.x - cam.x) * 0.08; cam.y += (T.y - cam.y) * 0.08;
    const ppm = Math.min(c.w / 300, c.h / 200);              // pixels per meter
    const X = x => c.w / 2 + (x - cam.x) * ppm, Y = y => c.h / 2 + 12 - (y - cam.y) * ppm;
    // a 50 m grid that scrolls with the water
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
    const g = 50, x0 = Math.floor((cam.x - c.w / 2 / ppm) / g) * g, y0 = Math.floor((cam.y - c.h / 2 / ppm) / g) * g;
    ctx.beginPath();
    for (let x = x0; x < cam.x + c.w / 2 / ppm + g; x += g) { ctx.moveTo(X(x), 0); ctx.lineTo(X(x), c.h); }
    for (let y = y0; y < cam.y + c.h / 2 / ppm + g; y += g) { ctx.moveTo(0, Y(y)); ctx.lineTo(c.w, Y(y)); }
    ctx.stroke();
    // the boat's true path and the boat
    ctx.strokeStyle = L.alpha(C.ink, 0.6); ctx.lineWidth = 1.4;
    ctx.beginPath(); truthPath.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])))); ctx.stroke();
    // GPS fixes, joined up the way raw GPS would draw your track
    const recent = fixes.slice(-24);
    ctx.strokeStyle = L.alpha(C.s2, S.showEst ? 0.35 : 0.8); ctx.lineWidth = S.showEst ? 1 : 1.6;
    ctx.beginPath(); recent.forEach((p, i) => (i ? ctx.lineTo(X(p.x), Y(p.y)) : ctx.moveTo(X(p.x), Y(p.y)))); ctx.stroke();
    recent.forEach(p => { const age = (t - p.t) / 20; ctx.fillStyle = L.alpha(C.s2, Math.max(0.15, 1 - age)); ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 3.6, 0, 7); ctx.fill(); });
    // the Kalman estimate and its 95% circle
    if (S.showEst && started) {
      ctx.strokeStyle = C.s3; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      ctx.beginPath(); estPath.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])))); ctx.stroke();
      const r = 2.4477 * Math.sqrt(Pm[0]) * ppm;
      ctx.fillStyle = L.alpha(C.s3, 0.12); ctx.strokeStyle = C.s3; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(X(E.x), Y(E.y), r, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = C.s3; ctx.strokeStyle = C.panel; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(E.x), Y(E.y), 5.5, 0, 7); ctx.fill(); ctx.stroke();
    }
    const a = Math.atan2(-T.vy, T.vx), bx = X(T.x), by = Y(T.y);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(a);
    ctx.fillStyle = C.ink; ctx.strokeStyle = C.panel; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -6.5); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6.5); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    if (S.fog) {
      const gr = ctx.createRadialGradient(c.w / 2, c.h / 2, 10, c.w / 2, c.h / 2, Math.max(c.w, c.h) * 0.7);
      gr.addColorStop(0, L.alpha(C.mute, 0.04)); gr.addColorStop(1, L.alpha(C.mute, 0.3));
      ctx.fillStyle = gr; ctx.fillRect(0, 0, c.w, c.h);
    }
    // scale bar
    const sx = c.w - 16 - 50 * ppm, sy = c.h - 14;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; line(ctx, sx, sy, sx + 50 * ppm, sy);
    L.label(ctx, '50 m', sx + 25 * ppm, sy - 10, { align: 'center', size: 11.5 });
    $('kal-sea-label').innerHTML = S.fog ? '<b>Fog:</b> the GPS is cut, the filter is dead reckoning' : (S.showEst ? '<b>From above.</b> The view follows the boat.' : '<b>From above.</b> GPS fixes only, no filter yet.');
  }

  function stats() {
    const recentE = elog.filter(e => e.t > t - 30), recentG = glog.filter(e => e.t > t - 30);
    const rms = a => a.length ? Math.sqrt(a.reduce((s, e) => s + e.e * e.e, 0) / a.length) : NaN;
    const inside = recentE.length ? recentE.filter(e => e.e <= e.r).length / recentE.length : NaN;
    return { rk: rms(recentE), rg: rms(recentG), inside, n: recentE.length };
  }
  function drawErr() {
    const c = cerr, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const top = Math.max(20, S.sg * 2.6);
    const F = L.frame(c, [t - 40, t], [0, top], { l: 34, r: 12, t: 34, b: 24 });
    L.grid(ctx, F, null, top > 60 ? 20 : 10);
    L.ticks(ctx, F, { dy: top > 60 ? 20 : 10 });
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('now', F.R, c.h - 4);
    ctx.textAlign = 'left'; ctx.fillText('40 s ago', F.L, c.h - 4);
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    // fog spans
    ctx.fillStyle = L.alpha(C.mute, 0.14);
    for (let i = 0; i < elog.length; i++) if (elog[i].fog) ctx.fillRect(F.X(elog[i].t) - 1.5, F.T, 3, F.B - F.T);
    if (S.showEst) {
      ctx.strokeStyle = C.s3; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
      ctx.beginPath(); elog.forEach((e, i) => (i ? ctx.lineTo(F.X(e.t), F.Y(e.r)) : ctx.moveTo(F.X(e.t), F.Y(e.r)))); ctx.stroke();
      ctx.setLineDash([]);
    }
    glog.forEach(e => { ctx.fillStyle = C.s2; ctx.beginPath(); ctx.arc(F.X(e.t), F.Y(Math.min(e.e, top)), 3, 0, 7); ctx.fill(); });
    if (S.showEst) {
      ctx.strokeStyle = C.s3; ctx.lineWidth = 2.4;
      ctx.beginPath(); elog.forEach((e, i) => (i ? ctx.lineTo(F.X(e.t), F.Y(Math.min(e.e, top))) : ctx.moveTo(F.X(e.t), F.Y(Math.min(e.e, top))))); ctx.stroke();
    }
    ctx.restore();
  }
  function words() {
    const s = stats(), m = x => isNaN(x) ? '–' : L.fmt(x, 1) + ' m';
    $('kal-rg').textContent = m(s.rg);
    const gain = Math.round(100 * (1 - s.rk / s.rg));
    $('kal-rk').innerHTML = S.showEst ? m(s.rk) + (isNaN(s.rk) || isNaN(s.rg) ? '' : `<small>${gain >= 0 ? gain + '% better than raw GPS' : -gain + '% worse than raw GPS'}</small>`) : '<span style="color: var(--mute)">filter off</span>';
    $('kal-kk').innerHTML = started ? `${L.fmt(lastK, 2)}<small>moves ${Math.round(lastK * 100)}% of the way to each fix</small>` : '–';
    $('kal-r95').textContent = started ? `± ${L.fmt(2.4477 * Math.sqrt(Pm[0]), 1)} m` : '–';
    let v;
    if (!S.showEst) v = `<b>GPS alone:</b> typically ${m(s.rg)} off, and the track zigzags with every fix.`;
    else if (S.fog) v = `<b>Dead reckoning.</b> No fixes, so the filter coasts on its last known velocity and its doubt grows: the 95% circle is now ± ${L.fmt(2.4477 * Math.sqrt(Pm[0]), 0)} m.`;
    else if (s.n < 60) v = 'Gathering a few seconds of data…';
    else if (s.inside < 0.8) v = `<b>Overconfident.</b> The boat is inside the filter's own 95% circle only ${Math.round(100 * s.inside)}% of the time. Its <var>Q</var> is too small for how this boat really moves.`;
    else if (lastK > 0.55) v = `<b>Jumpy.</b> The filter moves ${Math.round(lastK * 100)}% of the way to every fix, so it inherits much of the GPS jitter.`;
    else v = `<b>Typically ${m(s.rk)} off against the GPS's ${m(s.rg)}</b>, and the boat is inside the filter's own 95% circle ${Math.round(100 * s.inside)}% of the time: it knows how unsure it is.`;
    $('kal-verdict').innerHTML = v;
  }

  let wordClock = 0;
  const anim = L.loop($('kal-sea'), dt => {
    if (!S.paused) advance(dt * SPEED);
    drawSea(); drawErr();
    wordClock += dt; if (wordClock > 0.4) { wordClock = 0; words(); }
    return true;
  });
  csea.draw = drawSea; cerr.draw = drawErr;
  L.onTheme(() => { drawBells(); drawSea(); drawErr(); });

  // ---- Controls ---------------------------------------------------------------------------------
  let walk = null;
  const user = () => { if (walk) walk.pause(); };
  const sGps = L.slider('kal-gps', v => '± ' + v + ' m', v => { user(); S.sg = v; clearStats(); });
  const sHz = L.slider('kal-hz', v => L.fmt(v, 2), v => { user(); S.hz = v; nextFix = t + 1 / v; clearStats(); });
  const sQt = L.slider('kal-qt', u => L.fmt(qTrue(u), qTrue(u) < 0.1 ? 3 : 2) + ' m²/s³', u => { user(); S.ut = u; clearStats(); });
  const sQf = L.slider('kal-qf', u => L.fmt(qFilt(u), qFilt(u) < 0.1 ? 3 : qFilt(u) >= 10 ? 0 : 2) + ' m²/s³', u => { user(); S.uf = u; clearStats(); });
  const fogBtn = $('kal-fog');
  function setFog(on, secs) {
    S.fog = on; S.fogUntil = on && secs ? t + secs : 0;
    fogBtn.setAttribute('aria-pressed', String(on)); fogBtn.textContent = on ? 'Bring the GPS back' : 'Fog: cut the GPS';
    if (!on) nextFix = t + 0.05;
  }
  fogBtn.addEventListener('click', () => { user(); setFog(!S.fog); });
  const matchQ = () => { S.uf = Math.log10(qTrue(S.ut) / 0.01) / 4; sQf.set(S.uf); clearStats(); };
  $('kal-match').addEventListener('click', () => { user(); matchQ(); });
  const pauseBtn = $('kal-pause');
  const setPaused = p => { S.paused = p; pauseBtn.textContent = p ? 'Resume' : 'Pause'; };
  pauseBtn.addEventListener('click', () => { user(); setPaused(!S.paused); });
  $('kal-reset').addEventListener('click', () => { user(); reset(); words(); });

  function scene(o) {
    setPaused(false);
    if (o.reset) reset();
    if (o.uf != null) { S.uf = o.uf; sQf.set(S.uf); }
    if (o.match) matchQ();
    if (o.fog != null) setFog(o.fog, o.fogSecs);
    if (o.showEst != null) S.showEst = o.showEst;
    clearStats(); words(); anim.start();
  }
  walk = L.walk($('kal-walk'), {
    gps: () => scene({ reset: true, showEst: false, fog: false, match: true }),
    blend: () => scene({ showEst: true, fog: false, match: true }),
    fog: () => scene({ showEst: true, match: true, fog: true, fogSecs: 15 }),
    stubborn: () => scene({ showEst: true, fog: false, uf: 0 }),
    jumpy: () => scene({ showEst: true, fog: false, uf: 1 }),
    matched: () => scene({ showEst: true, fog: false, match: true }),
  }, 8000);

  sQf.set(S.uf); sQt.set(S.ut);
  if (L.reducedMotion()) setPaused(true);
  reset();
  drawBells(); words(); anim.start();
})();
