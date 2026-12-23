/* Lesson 4 simulation: a crowd of walkers on a three-state Markov chain.
   The diagram's arrow widths are the transition probabilities; the bars show the crowd's mix today
   against the long-run shares; the plot shows the exact odds pi_k = pi_0 P^k. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('mkv-diagram')) return;

  const NAMES = ['Sunny', 'Cloudy', 'Rainy'];
  const stateCols = () => { const C = L.col(); return [C.s2, C.s3, C.s1]; };
  const PRESETS = {
    weather: [[0.7, 0.2, 0.1], [0.3, 0.4, 0.3], [0.2, 0.4, 0.4]],
    sticky: [[0.94, 0.04, 0.02], [0.04, 0.92, 0.04], [0.03, 0.05, 0.92]],
    cycle: [[0, 1, 0], [0, 0, 1], [1, 0, 0]],
    trap: [[0.7, 0.2, 0.1], [0.3, 0.4, 0.3], [0, 0, 1]],
  };
  let P = PRESETS.weather.map(r => r.slice());
  const NW = 240, KMAX = 30;
  const rng = L.rng(2026);
  const walkers = [];
  let day = 0, rate = 1, paused = L.reducedMotion(), acc = 0, diary = [0, 0, 0], model = null;

  // ---- The maths --------------------------------------------------------------------------------
  function analyse() {
    const p = (i, j) => P[i][j];
    // "All roads lead here": spanning trees directed into each state (Markov chain tree theorem).
    const w = [
      p(1, 0) * p(2, 0) + p(1, 0) * p(2, 1) + p(1, 2) * p(2, 0),
      p(0, 1) * p(2, 1) + p(0, 1) * p(2, 0) + p(0, 2) * p(2, 1),
      p(0, 2) * p(1, 2) + p(0, 2) * p(1, 0) + p(0, 1) * p(1, 2),
    ];
    const tot = w[0] + w[1] + w[2];
    const pi = tot > 1e-12 ? w.map(x => x / tot) : null;
    // The other two eigenvalues: λ² − (tr P − 1)λ + det P = 0 (the trace trick from Lesson 1).
    const tr = p(0, 0) + p(1, 1) + p(2, 2);
    const det = p(0, 0) * (p(1, 1) * p(2, 2) - p(1, 2) * p(2, 1)) - p(0, 1) * (p(1, 0) * p(2, 2) - p(1, 2) * p(2, 0)) + p(0, 2) * (p(1, 0) * p(2, 1) - p(1, 1) * p(2, 0));
    const e = L.eig2(0, 1, -det, tr - 1);           // companion form of λ² − (tr−1)λ + det
    const lam2 = Math.max(Math.hypot(e.re[0], e.im[0]), Math.hypot(e.re[1], e.im[1]));
    // exact odds day by day, starting all sunny
    const seq = [[1, 0, 0]];
    for (let k = 1; k <= KMAX; k++) { const a = seq[k - 1]; seq.push([0, 1, 2].map(j => a[0] * P[0][j] + a[1] * P[1][j] + a[2] * P[2][j])); }
    const absorbing = [0, 1, 2].filter(i => P[i][i] > 0.9999);
    model = { w, pi, lam2, seq, absorbing, complex: e.im[0] !== 0 };
  }

  // ---- The crowd ----------------------------------------------------------------------------------
  const jitter = () => { const a = rng() * 2 * Math.PI, r = Math.sqrt(rng()) * 0.72; return [r * Math.cos(a), r * Math.sin(a)]; };
  function restart() {
    walkers.length = 0;
    for (let n = 0; n < NW; n++) walkers.push({ s: 0, from: 0, off: jitter(), off0: null, u: 1 });
    day = 0; acc = 0; diary = [0, 0, 0];
    drawAll();
  }
  function pickNext(s) { const r = rng(), row = P[s]; return r < row[0] ? 0 : r < row[0] + row[1] ? 1 : 2; }
  function step() {
    const fly = rate < 30 && !L.reducedMotion();
    for (const w of walkers) {
      const nx = pickNext(w.s);
      w.from = w.s; w.off0 = w.off; w.off = nx === w.s ? (fly ? jitter() : w.off) : jitter();
      w.s = nx; w.u = fly ? 0 : 1;
    }
    day++; diary[walkers[0].s]++;
  }

  // ---- Geometry -----------------------------------------------------------------------------------
  function geometry(c) {
    const m = Math.min(c.w, c.h - 26), cx = c.w / 2, cy = 26 + (c.h - 26) / 2 + m * 0.04;
    const R = m * 0.33, rN = Math.max(26, m * 0.12);
    const ang = [-Math.PI / 2, Math.PI * 5 / 6, Math.PI / 6];
    const nodes = ang.map(a => ({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), a }));
    return { cx, cy, R, rN, nodes };
  }
  function arc(g, i, j) {          // the curved arrow from state i to state j
    const A = g.nodes[i], B = g.nodes[j], dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy);
    const nx = dy / len, ny = -dx / len, bend = 0.2 * len;
    const ctrl = { x: (A.x + B.x) / 2 + nx * bend, y: (A.y + B.y) / 2 + ny * bend };
    const dir = (P0, Q) => { const d = Math.hypot(Q.x - P0.x, Q.y - P0.y); return { x: (Q.x - P0.x) / d, y: (Q.y - P0.y) / d }; };
    const s = dir(A, ctrl), e = dir(B, ctrl);
    return { a: { x: A.x + s.x * (g.rN + 3), y: A.y + s.y * (g.rN + 3) }, b: { x: B.x + e.x * (g.rN + 5), y: B.y + e.y * (g.rN + 5) }, ctrl, nx, ny };
  }
  const bez = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });

  // ---- Drawing ------------------------------------------------------------------------------------
  const cd = L.canvas($('mkv-diagram')), cb = L.canvas($('mkv-bars')), cc = L.canvas($('mkv-conv'));
  function drawDiagram() {
    const c = cd, ctx = c.ctx, C = L.col(), SC = stateCols(), g = geometry(c);
    ctx.clearRect(0, 0, c.w, c.h);
    const odds = [];                 // the numbers on the arrows, placed together at the end
    // arrows
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const p = P[i][j];
      if (p < 0.005) continue;
      const wdt = 1.2 + 9 * p;
      ctx.strokeStyle = L.alpha(SC[i], 0.55); ctx.fillStyle = L.alpha(SC[i], 0.85); ctx.lineWidth = wdt; ctx.lineCap = 'round';
      let lab;
      if (i === j) {
        const n = g.nodes[i], out = { x: n.x - g.cx, y: n.y - g.cy }, d = Math.hypot(out.x, out.y);
        const rot = 1.1, ox = (out.x * Math.cos(rot) - out.y * Math.sin(rot)) / d, oy = (out.x * Math.sin(rot) + out.y * Math.cos(rot)) / d;
        const lr = g.rN * 0.55, lc = { x: n.x + ox * (g.rN + lr * 0.75), y: n.y + oy * (g.rN + lr * 0.75) };
        ctx.beginPath(); ctx.arc(lc.x, lc.y, lr, 0, 2 * Math.PI); ctx.stroke();
        lab = { x: lc.x + ox * (lr + 14), y: lc.y + oy * (lr + 14) };
      } else {
        const q = arc(g, i, j), tip = q.b, back = bez(q.a, q.ctrl, q.b, 0.9);
        ctx.beginPath(); ctx.moveTo(q.a.x, q.a.y); ctx.quadraticCurveTo(q.ctrl.x, q.ctrl.y, back.x, back.y); ctx.stroke();
        const ang = Math.atan2(tip.y - back.y, tip.x - back.x), h = 9 + wdt * 0.9;
        ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
        ctx.lineTo(tip.x - h * Math.cos(ang - 0.45), tip.y - h * Math.sin(ang - 0.45));
        ctx.lineTo(tip.x - h * Math.cos(ang + 0.45), tip.y - h * Math.sin(ang + 0.45)); ctx.closePath(); ctx.fill();
        const mid = bez(q.a, q.ctrl, q.b, 0.5);
        lab = { x: mid.x + q.nx * 13, y: mid.y + q.ny * 13 };
      }
      odds.push({ x: L.clamp(lab.x, 20, c.w - 20), y: L.clamp(lab.y, 34, c.h - 12), text: p.toFixed(2) });
    }
    for (let k = 0; k < 6; k++) for (const a of odds) for (const b of odds) {      // neighbors that touch move apart
      const dx = b.x - a.x, over = 36 - Math.abs(dx);
      if (a !== b && over > 0 && Math.abs(b.y - a.y) < 15) { const s = (dx < 0 || (dx === 0 && odds.indexOf(a) > odds.indexOf(b)) ? -1 : 1) * over / 2; a.x -= s; b.x += s; }
    }
    for (const o of odds) L.label(ctx, o.text, o.x, o.y, { align: 'center', size: 12, weight: 600, color: C.ink });
    // nodes and names
    const counts = [0, 0, 0]; for (const w of walkers) counts[w.s]++;
    g.nodes.forEach((n, i) => {
      ctx.fillStyle = L.alpha(SC[i], 0.10); ctx.strokeStyle = SC[i]; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(n.x, n.y, g.rN, 0, 7); ctx.fill(); ctx.stroke();
      const out = { x: n.x - g.cx, y: n.y - g.cy }, d = Math.hypot(out.x, out.y), rot = -0.75;
      const ox = (out.x * Math.cos(rot) - out.y * Math.sin(rot)) / d, oy = (out.x * Math.sin(rot) + out.y * Math.cos(rot)) / d;
      const lx = n.x + ox * (g.rN + 22), ly = n.y + oy * (g.rN + 22);
      L.label(ctx, NAMES[i], lx, ly - 7, { align: 'center', size: 13.5, weight: 600 });
      L.label(ctx, `${counts[i]} here`, lx, ly + 9, { align: 'center', size: 11.5, color: C.mute });
    });
    // walkers: everyone else first, then the one we follow on top
    const pos = w => {
      const B = g.nodes[w.s], end = { x: B.x + w.off[0] * g.rN, y: B.y + w.off[1] * g.rN };
      if (w.u >= 1 || !w.off0) return end;
      const A = g.nodes[w.from], start = { x: A.x + w.off0[0] * g.rN, y: A.y + w.off0[1] * g.rN };
      const u = w.u < 0.5 ? 2 * w.u * w.u : 1 - Math.pow(-2 * w.u + 2, 2) / 2;
      if (w.from === w.s) return { x: start.x + (end.x - start.x) * u, y: start.y + (end.y - start.y) * u };
      return bez(start, arc(g, w.from, w.s).ctrl, end, u);
    };
    for (let n = walkers.length - 1; n >= 1; n--) {
      const w = walkers[n], p = pos(w);
      ctx.fillStyle = SC[w.u < 1 ? w.from : w.s];
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.6, 0, 7); ctx.fill();
    }
    if (walkers.length) {
      const p = pos(walkers[0]);
      ctx.fillStyle = C.ink; ctx.strokeStyle = C.acc; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, 7); ctx.stroke();
    }
    $('mkv-day').innerHTML = `<b>Day ${day}</b>`;
  }

  function drawBars() {
    const c = cb, ctx = c.ctx, C = L.col(), SC = stateCols();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [0, 3], [0, 1], { l: 40, r: 10, t: 50, b: 26 });
    L.grid(ctx, F, null, 0.25);
    L.ticks(ctx, F, { dy: 0.25, fy: v => Math.round(v * 100) + '%' });
    const counts = [0, 0, 0]; for (const w of walkers) counts[w.s]++;
    for (let i = 0; i < 3; i++) {
      const share = counts[i] / Math.max(1, walkers.length), x0 = F.X(i + 0.2), x1 = F.X(i + 0.8);
      ctx.fillStyle = SC[i];
      ctx.beginPath(); ctx.roundRect(x0, F.Y(share), x1 - x0, Math.max(0, F.B - F.Y(share)), [4, 4, 0, 0]); ctx.fill();
      L.label(ctx, L.pct(share), (x0 + x1) / 2, F.Y(Math.max(share, model.pi ? model.pi[i] : 0)) - 12, { align: 'center', size: 12, weight: 600 });
      if (model.pi) {
        const y = F.Y(model.pi[i]);
        ctx.strokeStyle = C.panel; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0 - 6, y); ctx.lineTo(x1 + 6, y); ctx.stroke();
        ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 - 6, y); ctx.lineTo(x1 + 6, y); ctx.stroke();
      }
      ctx.fillStyle = C.mute; ctx.font = L.font(12); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(NAMES[i], (x0 + x1) / 2, F.B + 6);
    }
  }

  function drawConv() {
    const c = cc, ctx = c.ctx, C = L.col(), SC = stateCols();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [0, KMAX], [0, 1], { l: 40, r: 12, t: 34, b: 26 });
    L.grid(ctx, F, 5, 0.25);
    L.ticks(ctx, F, { dx: 5, dy: 0.25, fy: v => Math.round(v * 100) + '%' });
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText('day', F.R, c.h - 2);
    if (model.pi) {
      ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) { ctx.strokeStyle = L.alpha(SC[i], 0.9); ctx.beginPath(); ctx.moveTo(F.L, F.Y(model.pi[i])); ctx.lineTo(F.R, F.Y(model.pi[i])); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = SC[i]; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
      ctx.beginPath(); model.seq.forEach((v, k) => (k ? ctx.lineTo(F.X(k), F.Y(v[i])) : ctx.moveTo(F.X(k), F.Y(v[i])))); ctx.stroke();
    }
    // names at the right end, from the top line down, never closer than a line of text
    let above = -Infinity;
    for (const i of [0, 1, 2].sort((a, b) => model.seq[KMAX][b] - model.seq[KMAX][a])) {
      const y = Math.max(F.Y(model.seq[KMAX][i]) - 9, above + 15); above = y;
      L.label(ctx, NAMES[i], F.R - 4, y, { align: 'right', size: 11.5, color: C.ink });
    }
    if (day <= KMAX) {
      ctx.strokeStyle = L.alpha(C.ink, 0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(F.X(day), F.T); ctx.lineTo(F.X(day), F.B); ctx.stroke();
    }
  }

  function words() {
    const m = model, pct = x => Math.round(x * 100) + '%';
    $('mkv-P').innerHTML = `<span class="mx" style="--c:3">${P.flat().map(x => `<span>${x.toFixed(2)}</span>`).join('')}</span>`;
    $('mkv-pi').textContent = m.pi ? NAMES.map((n, i) => `${n} ${pct(m.pi[i])}`).join(', ') : 'depends on where you start';
    $('mkv-diary').textContent = day ? `${NAMES.map((n, i) => `${n} ${pct(diary[i] / day)}`).join(', ')}, over ${day} days` : 'no days yet';
    const forget = m.lam2 > 0.999 ? 'never' : m.lam2 < 1e-6 ? 'in one step' : `in about ${Math.max(1, Math.round(Math.log(0.01) / Math.log(m.lam2)))} days`;
    $('mkv-speedread').innerHTML = `${forget}<small>|<var>λ</var><sub>2</sub>| = ${m.lam2.toFixed(2)}</small>`;
    let v;
    if (m.absorbing.length) v = `<b>${NAMES[m.absorbing[0]]} is a trap.</b> Once in, never out, and every other state can reach it, so in the long run everyone ends up there.`;
    else if (m.lam2 > 0.999) v = '<b>A forced rhythm.</b> The odds cycle forever instead of settling. The time each walker spends in each state still settles; the snapshot of the crowd never does.';
    else if (m.lam2 > 0.85) v = `<b>Sticky.</b> It still settles to the same long-run mix from any start, but slowly: the gap to the long run shrinks only to ${Math.round(m.lam2 * 100)}% of itself each day.`;
    else v = '<b>Settles from any start.</b> Every state can reach every other and there\'s no forced rhythm, so the crowd forgets its sunny start and lands on the long-run mix.';
    $('mkv-verdict').innerHTML = v;
  }

  function drawAll() { drawDiagram(); drawBars(); drawConv(); words(); }
  cd.draw = drawDiagram; cb.draw = drawBars; cc.draw = drawConv;
  L.onTheme(drawAll);

  // ---- Running ------------------------------------------------------------------------------------
  const anim = L.loop($('mkv-diagram'), dt => {
    if (!paused) {
      acc += dt;
      const period = 1 / rate;
      let n = 0;
      while (acc >= period && n < 4) { acc -= period; step(); n++; }
      if (n) { drawBars(); drawConv(); words(); }
    }
    const flight = Math.min(0.6, 0.75 / rate);
    for (const w of walkers) if (w.u < 1) w.u = Math.min(1, w.u + dt / flight);
    drawDiagram();
    return true;
  });

  // ---- Controls ------------------------------------------------------------------------------------
  let walk = null;
  const sliders = {};
  const others = { 0: [1, 2], 1: [0, 2], 2: [0, 1] };
  function setRowDiag(i) { P[i][i] = Math.max(0, 1 - others[i].reduce((s, j) => s + P[i][j], 0)); $(`mkv-stay-${i}`).textContent = `stays ${P[i][i].toFixed(2)}`; }
  for (const i of [0, 1, 2]) for (const j of others[i]) {
    sliders[`${i}-${j}`] = L.slider(`mkv-${i}-${j}`, v => v.toFixed(2), v => {
      if (walk) walk.pause();
      P[i][j] = v;
      const k = others[i].find(x => x !== j);
      if (P[i][j] + P[i][k] > 1) { P[i][k] = +(1 - v).toFixed(2); sliders[`${i}-${k}`].set(P[i][k]); }
      setRowDiag(i); analyse(); drawAll();
    }, () => restart());
  }
  function syncSliders() { for (const i of [0, 1, 2]) { for (const j of others[i]) sliders[`${i}-${j}`].set(P[i][j]); setRowDiag(i); } }
  const speed = L.seg($('mkv-speed'), v => { if (walk) walk.pause(); rate = +v; });
  const pauseBtn = $('mkv-pause');
  const setPaused = p => { paused = p; pauseBtn.textContent = p ? 'Resume' : 'Pause'; };
  setPaused(paused);
  pauseBtn.addEventListener('click', () => { if (walk) walk.pause(); setPaused(!paused); });
  $('mkv-restart').addEventListener('click', () => { if (walk) walk.pause(); restart(); });

  function scene(preset, r) {
    P = PRESETS[preset].map(row => row.slice());
    syncSliders(); analyse(); rate = r; speed.pick(String(r), false); setPaused(false); restart(); anim.start();
  }
  walk = L.walk($('mkv-walk'), {
    one: () => scene('weather', 1),
    crowd: () => scene('weather', 4),
    longrun: () => scene('weather', 60),
    sticky: () => scene('sticky', 4),
    cycle: () => scene('cycle', 1),
    trap: () => scene('trap', 4),
  }, 8000);

  syncSliders(); analyse(); restart(); anim.start();
})();
