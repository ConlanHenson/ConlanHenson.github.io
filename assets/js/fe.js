/* FE Electrical and Computer, Demystified: the topic switcher, answer checking and eight study tools.
   1 switcher and pager   2 answer checks   3 normal-curve area   4 economics factors   5 RLC phasors
   6 aliasing   7 power factor correction   8 subnet calculator   9 number converter   10 K-map solver
   Plain JavaScript on top of the lab kit (lab.js). Every topic still reads top to bottom without it. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('t-math')) return;
  const C = () => L.col();
  const TAU = 2 * Math.PI;
  const minus = s => String(s).replace(/-/g, '−');
  const num = (x, d = 2) => minus((+x.toFixed(d)).toLocaleString('en-US', { maximumFractionDigits: d }));
  const sig = (x, n = 3) => { if (!isFinite(x)) return '∞'; if (x === 0) return '0'; const d = Math.max(0, n - 1 - Math.floor(Math.log10(Math.abs(x)))); return num(x, Math.min(d, 6)); };
  const fmtHz = f => f >= 1000 ? `${L.fmt(f / 1000, f >= 10000 ? 1 : 2)} kHz` : `${Math.round(f)} Hz`;
  const money = v => '$' + (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
  const canvases = [];
  const track = c => (canvases.push(c), c);

  // Text with an italic main letter and an upright subscript, like V_R, haloed like Lab.label.
  function sub(ctx, main, s, x, y, align) {
    const K = C();
    ctx.save(); ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 4; ctx.strokeStyle = K.panel; ctx.fillStyle = K.ink;
    ctx.font = L.mathFont(17); const w1 = ctx.measureText(main).width;
    ctx.font = L.font(11.5, 600); const w2 = ctx.measureText(s).width;
    const x0 = align === 'right' ? x - w1 - w2 - 1 : align === 'center' ? x - (w1 + w2 + 1) / 2 : x;
    ctx.font = L.mathFont(17); ctx.strokeText(main, x0, y); ctx.fillText(main, x0, y);
    ctx.font = L.font(11.5, 600); ctx.strokeText(s, x0 + w1 + 1, y + 5); ctx.fillText(s, x0 + w1 + 1, y + 5);
    ctx.restore();
  }
  const dot = (ctx, x, y, r, fill) => { const K = C(); ctx.fillStyle = K.panel; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, 7); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); };
  const line = (ctx, pts, color, width, dash) => { ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore(); };
  const arrowC = (ctx, x1, y1, x2, y2, color, width) => { ctx.save(); ctx.strokeStyle = ctx.fillStyle = color; L.arrow(ctx, x1, y1, x2, y2, 10, width || 2.5); ctx.restore(); };

  // ------------------------------------------------------------------------------- 1 switcher
  const topics = [...document.querySelectorAll('.fe-topic')];
  const chips = [...document.querySelectorAll('.fe-picker a')];
  const titleOf = t => t.querySelector('h2').textContent;
  topics.forEach((t, i) => {
    const nav = document.createElement('nav');
    nav.className = 'fe-pager'; nav.setAttribute('aria-label', 'More topics');
    const prev = topics[i - 1], next = topics[i + 1];
    nav.innerHTML = (prev ? `<a class="prev" href="#${prev.id}"><small>Previous</small>${titleOf(prev)}</a>` : '') +
      '<a class="all" href="#topics">All 17 topics</a>' +
      (next ? `<a class="next" href="#${next.id}"><small>Next</small>${titleOf(next)}</a>` : '');
    t.appendChild(nav);
  });
  function show(id, scroll) {
    const t = topics.find(x => x.id === id) || topics[0];
    topics.forEach(x => { x.hidden = x !== t; });
    chips.forEach(a => a.getAttribute('href') === '#' + t.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    if (scroll) t.scrollIntoView({ behavior: scroll === 'smooth' && !L.reducedMotion() ? 'smooth' : 'auto', block: 'start' });
  }
  const fromHash = scroll => {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!topics.some(t => t.id === h)) return false;
    show(h, scroll); return true;
  };
  window.addEventListener('hashchange', () => fromHash('smooth'));

  // ---------------------------------------------------------------------------- 2 answer checks
  document.querySelectorAll('.fe-q').forEach(q => {
    const ans = q.dataset.answer, fb = q.querySelector('.fe-fb'), sol = q.querySelector('.fe-sol');
    const bs = [...q.querySelectorAll('.fe-choices button')];
    bs.forEach(b => b.addEventListener('click', () => {
      if (b.dataset.l === ans) {
        b.classList.add('right');
        fb.textContent = 'Right. The steps are below.';
        if (sol) sol.open = true;
      } else {
        b.classList.add('wrong');
        fb.textContent = 'Not quite. ' + (b.dataset.why || '') + ' Try another.';
      }
    }));
  });

  document.querySelectorAll('.fe-sol').forEach(d => {
    const sm = d.querySelector('summary');
    d.addEventListener('toggle', () => { sm.textContent = d.open ? 'Hide the solution' : 'Show the solution'; });
  });

  // --------------------------------------------------------------------------- 3 normal curve
  function erf(x) {
    const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a));
  }
  const Phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
  const pdf = z => Math.exp(-z * z / 2) / Math.sqrt(TAU);
  (function normalTool() {
    const cv = $('nz-plot'); if (!cv) return;
    const c = track(L.canvas(cv)), mu = $('nz-mu'), sd = $('nz-sd'), ea = $('nz-a'), eb = $('nz-b');
    let s = null;
    const pct = p => (p * 100).toFixed(2) + '%';
    function update() {
      const m = parseFloat(mu.value), sg = parseFloat(sd.value), a = parseFloat(ea.value), b = parseFloat(eb.value);
      const ok = [m, sg, a, b].every(isFinite) && sg > 0;
      s = ok ? { m, sg, lo: Math.min(a, b), hi: Math.max(a, b), loEl: a <= b ? ea : eb, hiEl: a <= b ? eb : ea } : null;
      if (s) {
        s.za = (s.lo - m) / sg; s.zb = (s.hi - m) / sg;
        $('nz-z').textContent = `${L.fmt(s.za)} to ${L.fmt(s.zb)}`;
        $('nz-p').textContent = pct(Phi(s.zb) - Phi(s.za));
        $('nz-lo').textContent = pct(Phi(s.za));
        $('nz-hi').textContent = pct(1 - Phi(s.zb));
      } else ['nz-z', 'nz-p', 'nz-lo', 'nz-hi'].forEach(id => { $(id).textContent = '–'; });
      c.draw();
    }
    c.draw = () => {
      const ctx = c.ctx, K = C();
      ctx.clearRect(0, 0, c.w, c.h);
      const F = L.frame(c, [-4, 4], [0, 0.46], { l: 14, r: 14, t: 14, b: 48 });
      c.F = F;
      ctx.strokeStyle = K.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(F.L, F.B + 0.5); ctx.lineTo(F.R, F.B + 0.5); ctx.stroke();
      if (!s) { L.label(ctx, 'Enter a mean, a standard deviation above zero, and two limits.', c.w / 2, c.h / 2, { align: 'center', color: K.mute }); return; }
      const a = L.clamp(s.za, -4, 4), b = L.clamp(s.zb, -4, 4);
      if (b > a) {
        ctx.fillStyle = L.alpha(K.s1, 0.28); ctx.beginPath(); ctx.moveTo(F.X(a), F.Y(0));
        for (let i = 0; i <= 160; i++) { const z = a + (b - a) * i / 160; ctx.lineTo(F.X(z), F.Y(pdf(z))); }
        ctx.lineTo(F.X(b), F.Y(0)); ctx.closePath(); ctx.fill();
      }
      const pts = []; for (let i = 0; i <= 320; i++) { const z = -4 + 8 * i / 320; pts.push([F.X(z), F.Y(pdf(z))]); }
      line(ctx, pts, K.ink, 2);
      ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      // where the values would run together, only every other one is printed
      const wide = Math.max(...[-3, -2, -1, 0, 1, 2, 3].map(z => ctx.measureText(num(s.m + z * s.sg)).width)), every = wide + 7 > F.X(1) - F.X(0) ? 2 : 1;
      for (let z = -3; z <= 3; z++) {
        const px = Math.round(F.X(z)) + 0.5;
        ctx.strokeStyle = K.axis; ctx.beginPath(); ctx.moveTo(px, F.B); ctx.lineTo(px, F.B + 5); ctx.stroke();
        ctx.fillStyle = K.mute; ctx.fillText(z === 0 ? 'μ' : (z > 0 ? '+' : '−') + Math.abs(z) + 'σ', px, F.B + 8);
        if (z % every === 0) { ctx.fillStyle = K.ink; ctx.fillText(num(s.m + z * s.sg), px, F.B + 26); }
      }
      [a, b].forEach(z => {
        line(ctx, [[F.X(z), F.Y(0)], [F.X(z), F.Y(0.425)]], K.s1, 2);
        dot(ctx, F.X(z), F.Y(0.425), 6, K.s1);
      });
      const mid = L.clamp((a + b) / 2, -3.1, 3.1);
      L.label(ctx, pct(Phi(s.zb) - Phi(s.za)), F.X(mid), F.Y(0.16), { align: 'center', size: 19, weight: 700 });
    };
    L.drag(c, {
      pick: p => {
        if (!s || !c.F) return null;
        const da = Math.abs(p.x - c.F.X(L.clamp(s.za, -4, 4))), db = Math.abs(p.x - c.F.X(L.clamp(s.zb, -4, 4)));
        if (Math.min(da, db) > 30) return null;
        return da <= db ? 'lo' : 'hi';
      },
      move: (h, p) => {
        const z = Math.round(L.clamp(c.F.ix(p.x), -4, 4) * 20) / 20;
        const x = +(s.m + z * s.sg).toFixed(4);
        (h === 'lo' ? s.loEl : s.hiEl).value = x;
        update();
      },
    });
    [mu, sd, ea, eb].forEach(e => e.addEventListener('input', update));
    update();
  })();

  // ------------------------------------------------------------------------ 4 economics factors
  (function econTool() {
    const cv = $('ec-cf'); if (!cv) return;
    const c = track(L.canvas(cv)), fs = $('ec-f'), ei = $('ec-i'), en = $('ec-n'), ex = $('ec-x'), out = $('ec-out');
    const g = (i, n) => Math.pow(1 + i, n);
    const FAC = {
      PF: { find: 'P', given: 'F', f: (i, n) => 1 / g(i, n), tex: '1 / (1 + <var>i</var>)<sup><var>n</var></sup>', say: (x, r, n) => `One amount of ${x} at period ${n} is worth <b>${r}</b> today.` },
      FP: { find: 'F', given: 'P', f: (i, n) => g(i, n), tex: '(1 + <var>i</var>)<sup><var>n</var></sup>', say: (x, r, n) => `${x} today grows to <b>${r}</b> by period ${n}.` },
      PA: { find: 'P', given: 'A', f: (i, n) => i ? (g(i, n) - 1) / (i * g(i, n)) : n, tex: '[(1 + <var>i</var>)<sup><var>n</var></sup> − 1] / [<var>i</var>(1 + <var>i</var>)<sup><var>n</var></sup>]', say: (x, r, n) => `${x} at the end of each of ${n} periods is worth <b>${r}</b> today.` },
      AP: { find: 'A', given: 'P', f: (i, n) => i ? (i * g(i, n)) / (g(i, n) - 1) : 1 / n, tex: '<var>i</var>(1 + <var>i</var>)<sup><var>n</var></sup> / [(1 + <var>i</var>)<sup><var>n</var></sup> − 1]', say: (x, r, n) => `${x} today is the same as <b>${r}</b> at the end of each of ${n} periods, like a loan payment.` },
      FA: { find: 'F', given: 'A', f: (i, n) => i ? (g(i, n) - 1) / i : n, tex: '[(1 + <var>i</var>)<sup><var>n</var></sup> − 1] / <var>i</var>', say: (x, r, n) => `Saving ${x} at the end of each of ${n} periods builds up to <b>${r}</b>.` },
      AF: { find: 'A', given: 'F', f: (i, n) => i ? i / (g(i, n) - 1) : 1 / n, tex: '<var>i</var> / [(1 + <var>i</var>)<sup><var>n</var></sup> − 1]', say: (x, r, n) => `To have ${x} by period ${n}, save <b>${r}</b> at the end of each period.` },
      PG: { find: 'P', given: 'G', f: (i, n) => i ? (g(i, n) - 1) / (i * i * g(i, n)) - n / (i * g(i, n)) : n * (n - 1) / 2, tex: '[(1 + <var>i</var>)<sup><var>n</var></sup> − 1] / [<var>i</var>²(1 + <var>i</var>)<sup><var>n</var></sup>] − <var>n</var> / [<var>i</var>(1 + <var>i</var>)<sup><var>n</var></sup>]', say: (x, r, n) => `A series that starts at zero and grows by ${x} each period (0, ${x}, twice that, and so on up to period ${n}) is worth <b>${r}</b> today.` },
      AG: { find: 'A', given: 'G', f: (i, n) => i ? 1 / i - n / (g(i, n) - 1) : (n - 1) / 2, tex: '1/<var>i</var> − <var>n</var> / [(1 + <var>i</var>)<sup><var>n</var></sup> − 1]', say: (x, r, n) => `A series growing by ${x} each period is equivalent to a steady <b>${r}</b> each period.` },
    };
    let s = null;
    function update() {
      const k = fs.value, i = parseFloat(ei.value) / 100, n = Math.round(parseFloat(en.value)), x = parseFloat(ex.value);
      if (!(i >= 0 && i <= 1 && n >= 1 && n <= 60 && isFinite(x) && x >= 0)) {
        s = null; out.textContent = 'Enter a rate from 0 to 100%, a whole number of periods from 1 to 60, and an amount.'; c.draw(); return;
      }
      const F = FAC[k], v = F.f(i, n);
      s = { k, i, n, x, v, r: x * v };
      out.innerHTML = `(<var>${F.find}</var>/<var>${F.given}</var>, ${+(i * 100).toFixed(3)}%, ${n}) = ${F.tex} = <b>${v.toFixed(4)}</b>. ${F.say(money(x), money(x * v), n)}`;
      c.draw();
    }
    c.draw = () => {
      const ctx = c.ctx, K = C();
      ctx.clearRect(0, 0, c.w, c.h);
      if (!s) return;
      const { k, n, x, r } = s, F = L.frame(c, [-0.7, n + 0.7], [0, 1], { l: 12, r: 12, t: 30, b: 48 });
      const y0 = F.B, top = F.T + 18;
      // flows: [period, amount, found?]
      const flows = [], given = k[1], find = k[0];
      const series = amt => { for (let t = 1; t <= n; t++) flows.push([t, amt]); };
      const grad = G => { for (let t = 1; t <= n; t++) flows.push([t, (t - 1) * G]); };
      const place = (who, amt, found) => {
        if (who === 'P') flows.push([0, amt, found]);
        else if (who === 'F') flows.push([n, amt, found]);
        else if (who === 'A') { for (let t = 1; t <= n; t++) flows.push([t, amt, found]); }
      };
      if (given === 'G') grad(x); else place(given, x, false);
      place(find, r, true);
      flows.forEach(f => { if (f[2] === undefined) f[2] = false; });
      const max = Math.max(...flows.map(f => f[1]), 1e-9), H = y0 - top;
      // timeline
      ctx.strokeStyle = K.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(F.X(-0.5), y0 + 0.5); ctx.lineTo(F.X(n + 0.5), y0 + 0.5); ctx.stroke();
      const every = n > 30 ? 10 : n > 12 ? 5 : 1;
      ctx.font = L.font(11.5); ctx.fillStyle = K.mute; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      for (let t = 0; t <= n; t++) {
        const px = Math.round(F.X(t)) + 0.5;
        ctx.strokeStyle = K.axis; ctx.beginPath(); ctx.moveTo(px, y0 - 3); ctx.lineTo(px, y0 + 4); ctx.stroke();
        if (t % every === 0 || t === n) ctx.fillText(String(t), px, y0 + 8);
      }
      // two arrows at one period sit side by side
      const at = {}; flows.forEach(f => { at[f[0]] = (at[f[0]] || 0) + 1; });
      const seen = {};
      const gap = Math.min(10, (F.X(1) - F.X(0)) * 0.22);
      flows.forEach(([t, amt, found]) => {
        if (amt <= 0) return;
        const m = at[t], j = (seen[t] = (seen[t] || 0) + 1) - 1, off = m > 1 ? (j - (m - 1) / 2) * gap * 2 : 0;
        const px = F.X(t) + off, h = Math.max(6, H * amt / max);
        arrowC(ctx, px, y0, px, y0 - h, found ? K.s2 : K.ink, found ? 3 : 2);
      });
      // labels
      const lab = (who, amt, found) => {
        const text = `${who} = ${money(amt)}${who === 'A' ? ' each' : ''}`;
        let px, py;
        if (who === 'P') { px = F.X(0); py = y0 - Math.max(6, H * amt / max) - 12; }
        else if (who === 'F') { px = F.X(n); py = y0 - Math.max(6, H * amt / max) - 12; }
        else { px = F.X((n + 1) / 2); py = y0 - Math.max(6, H * amt / max) - 12; }
        L.label(ctx, (found ? 'find ' : 'know ') + text, L.clamp(px, 70, c.w - 70), Math.max(F.T - 4, py), { align: 'center', size: 12.5, weight: found ? 700 : 500 });
      };
      if (given === 'G') L.label(ctx, `know G = ${money(x)}, growing each period`, L.clamp(F.X(n), 110, c.w - 110), Math.max(F.T - 4, y0 - Math.max(6, H * (n - 1) * x / max) - 12), { align: 'center', size: 12.5 });
      else lab(given, x, false);
      lab(find, r, true);
      const ly = y0 + 34;
      ctx.font = L.font(12); ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = K.mute; ctx.fillText('period', F.L, ly);
      ctx.fillStyle = K.ink; ctx.fillRect(c.w - 136, ly - 1.5, 14, 3); ctx.fillText('known', c.w - 117, ly);
      ctx.fillStyle = K.s2; ctx.fillRect(c.w - 66, ly - 2, 14, 4); ctx.fillStyle = K.ink; ctx.fillText('found', c.w - 47, ly);
    };
    [fs, ei, en, ex].forEach(e => e.addEventListener('input', update));
    update();
  })();

  // ---------------------------------------------------------------------------- 5 RLC phasors
  (function rlcTool() {
    const ca = $('ph-arrows'); if (!ca) return;
    const A = track(L.canvas(ca)), B = track(L.canvas($('ph-curve')));
    const V = 10, IND = 0.01, CAP = 2.5e-6, f0 = 1 / (TAU * Math.sqrt(IND * CAP));
    const fOf = v => 100 * Math.pow(10, 2 * v / 1000);
    let s = null;
    const calc = (f, R) => {
      const w = TAU * f, XL = w * IND, XC = 1 / (w * CAP), X = XL - XC, Z = Math.hypot(R, X), I = V / Z;
      return { f, R, XL, XC, X, Z, I, th: Math.atan2(X, R), VR: I * R, VL: I * XL, VC: I * XC };
    };
    const sf = L.slider('ph-f', v => fmtHz(fOf(v)), () => update()), sr = L.slider('ph-r', v => v + ' Ω', () => update());
    function update() {
      s = calc(fOf(sf.v), sr.v);
      const deg = s.th * 180 / Math.PI;
      $('ph-xl').textContent = sig(s.XL) + ' Ω';
      $('ph-xc').textContent = sig(s.XC) + ' Ω';
      $('ph-z').textContent = `${s.R} ${s.X >= 0 ? '+' : '−'} j${sig(Math.abs(s.X))} Ω = ${sig(s.Z)}∠${L.fmt(deg, 0)}°`;
      $('ph-i').textContent = sig(s.I) + ' A';
      const near = Math.abs(Math.log(s.f / f0)) < 0.02, Q = s.XL / s.R;
      $('ph-verdict').innerHTML = near
        ? `<b>Resonance.</b> <var>X</var><sub><var>L</var></sub> and <var>X</var><sub><var>C</var></sub> cancel, so <var>Z</var> = <var>R</var> and the current peaks at ${sig(s.I)} A. The inductor and capacitor each have ${sig(s.VL)} V across them, ${L.fmt(Q, 1)} times the source voltage (that ratio is <var>Q</var>), while their sum is zero.`
        : s.X < 0
          ? `<b>Below resonance the capacitor wins</b> (<var>X</var><sub><var>C</var></sub> &gt; <var>X</var><sub><var>L</var></sub>). The circuit is capacitive, so the current leads the source voltage by ${L.fmt(-deg, 0)}°.`
          : `<b>Above resonance the inductor wins</b> (<var>X</var><sub><var>L</var></sub> &gt; <var>X</var><sub><var>C</var></sub>). The circuit is inductive, so the current lags the source voltage by ${L.fmt(deg, 0)}°.`;
      A.draw(); B.draw();
    }
    A.draw = () => {
      const ctx = A.ctx, K = C(); ctx.clearRect(0, 0, A.w, A.h);
      if (!s) return;
      const M = Math.max(s.VL, s.VC, V);
      const F = L.frame(A, [-0.42 * M, 1.12 * M], [-1.08 * M, 1.08 * M], { l: 10, r: 10, t: 36, b: 12 }, true);
      ctx.strokeStyle = K.grid; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(F.L, Math.round(F.Y(0)) + 0.5); ctx.lineTo(F.R, Math.round(F.Y(0)) + 0.5);
      ctx.moveTo(Math.round(F.X(0)) + 0.5, F.T); ctx.lineTo(Math.round(F.X(0)) + 0.5, F.B); ctx.stroke();
      const O = [F.X(0), F.Y(0)], tip = [F.X(s.VR), F.Y(s.VL - s.VC)];
      if (Math.abs(s.VL - s.VC) > 1e-6) line(ctx, [[F.X(s.VR), F.Y(0)], tip], K.mute, 1.5, [5, 4]);
      arrowC(ctx, O[0], O[1], F.X(0), F.Y(s.VL), K.s2);
      arrowC(ctx, O[0], O[1], F.X(0), F.Y(-s.VC), K.s3);
      arrowC(ctx, O[0], O[1], F.X(s.VR), F.Y(0), K.s1);
      arrowC(ctx, O[0], O[1], tip[0], tip[1], K.ink, 3);
      // angle arc between the current (along +x) and the source voltage
      const r = 30; ctx.strokeStyle = K.mute; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(O[0], O[1], r, 0, -s.th, s.th > 0); ctx.stroke();
      sub(ctx, 'V', 'R', Math.max(F.X(s.VR / 2), F.X(0) + 14), F.Y(0) + (s.X < 0 ? -15 : 15), 'center');
      sub(ctx, 'V', 'L', F.X(0) - 8, Math.max(F.T + 8, F.Y(s.VL) + 6), 'right');
      sub(ctx, 'V', 'C', F.X(0) - 8, Math.min(F.B - 8, F.Y(-s.VC) - 6), 'right');
      sub(ctx, 'V', 's', tip[0] + 10, L.clamp(tip[1] + (s.X >= 0 ? -10 : 10), F.T + 8, F.B - 8), 'left');
      L.label(ctx, `${L.fmt(Math.abs(s.th * 180 / Math.PI), 0)}°`, O[0] + r + 8, O[1] + (s.th > 0 ? -12 : 12), { size: 12, color: K.mute });
      L.label(ctx, 'current →', F.R - 4, F.Y(0) - 11, { align: 'right', size: 11.5, color: K.mute });
    };
    B.draw = () => {
      const ctx = B.ctx, K = C(); ctx.clearRect(0, 0, B.w, B.h);
      if (!s) return;
      const Imax = V / s.R, F = L.frame(B, [2, 4], [0, Imax * 1.18], { l: 50, r: 14, t: 38, b: 30 });
      const grid = [100, 200, 500, 1000, 2000, 5000, 10000];
      ctx.strokeStyle = K.grid; ctx.lineWidth = 1; ctx.beginPath();
      grid.forEach(f => { const px = Math.round(F.X(Math.log10(f))) + 0.5; ctx.moveTo(px, F.T); ctx.lineTo(px, F.B); });
      ctx.stroke();
      const step = [0.05, 0.1, 0.2, 0.25, 0.5, 1].find(d => Imax * 1.18 / d <= 6) || 1;
      L.grid(ctx, F, 0, step);
      L.ticks(ctx, F, { dy: step, fy: v => num(v, 2) });
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      [[100, '100 Hz'], [1000, '1 kHz'], [10000, '10 kHz']].forEach(([f, t]) => ctx.fillText(t, L.clamp(F.X(Math.log10(f)), F.L + 22, F.R - 22), F.B + 6));
      ctx.textAlign = 'left'; ctx.fillText('amps', 6, F.T - 2);
      // half-power band
      const a = s.R / (4 * Math.PI * IND), f1 = -a + Math.hypot(a, f0), f2 = a + Math.hypot(a, f0);
      ctx.fillStyle = L.alpha(K.s3, 0.14); ctx.fillRect(F.X(Math.log10(f1)), F.T, F.X(Math.log10(f2)) - F.X(Math.log10(f1)), F.B - F.T);
      line(ctx, [[F.X(Math.log10(f0)), F.T], [F.X(Math.log10(f0)), F.B]], K.mute, 1.2, [4, 4]);
      const pts = []; for (let i = 0; i <= 300; i++) { const lf = 2 + 2 * i / 300; pts.push([F.X(lf), F.Y(calc(Math.pow(10, lf), s.R).I)]); }
      line(ctx, pts, K.s1, 2);
      L.label(ctx, `f₀ ${fmtHz(f0)}`, F.X(Math.log10(f0)) + 6, F.T + 8, { size: 12 });
      L.label(ctx, `bandwidth ${fmtHz(f2 - f1)}`, F.X(Math.log10(f0)) + 6, F.T + 26, { size: 12, color: K.mute });
      dot(ctx, F.X(Math.log10(s.f)), F.Y(s.I), 5.5, K.s2);
    };
    update();
  })();

  // ------------------------------------------------------------------------------- 6 aliasing
  (function aliasTool() {
    const ct = $('al-time'); if (!ct) return;
    const T = track(L.canvas(ct)), G = track(L.canvas($('al-fold')));
    let s = null;
    const sf = L.slider('al-f', v => L.fmt(v, 1) + ' kHz', () => update()), ss = L.slider('al-fs', v => L.fmt(v, 1) + ' kHz', () => update());
    const fold = (f, fs) => Math.abs(f - fs * Math.round(f / fs));
    function update() {
      const f = sf.v, fs = ss.v, fa = fold(f, fs), ny = fs / 2;
      s = { f, fs, fa, ny };
      $('al-ny').textContent = L.fmt(ny, 2) + ' kHz';
      $('al-ap').textContent = L.fmt(fa, 2) + ' kHz';
      const v = $('al-verdict');
      if (Math.abs(f - ny) < 0.05) v.innerHTML = `<b>Right at the Nyquist frequency.</b> The samples catch the wave at the same two points every cycle, so its true size and timing are ambiguous. Real systems stay clearly below <var>f</var><sub><var>s</var></sub>/2.`;
      else if (f < ny) v.innerHTML = `<b>Safe.</b> ${L.fmt(f, 1)} kHz is below the Nyquist frequency (${L.fmt(ny, 1)} kHz), so the samples show it as itself.`;
      else if (fa < 0.05) v.innerHTML = `<b>Aliased to DC.</b> ${L.fmt(f, 1)} kHz is a whole multiple of the sample rate, so every sample lands at the same point of the wave and it looks like a constant.`;
      else v.innerHTML = `<b>Aliased.</b> ${L.fmt(f, 1)} kHz is above ${L.fmt(ny, 1)} kHz, so it folds down and impersonates ${L.fmt(fa, 1)} kHz. To capture it, sample faster than ${L.fmt(2 * f, 1)} kHz, and filter out everything above half the sample rate before sampling.`;
      T.draw(); G.draw();
    }
    T.draw = () => {
      const ctx = T.ctx, K = C(); ctx.clearRect(0, 0, T.w, T.h);
      if (!s) return;
      const F = L.frame(T, [0, 2], [-1.3, 1.3], { l: 12, r: 12, t: 36, b: 26 });
      ctx.strokeStyle = K.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(F.L, Math.round(F.Y(0)) + 0.5); ctx.lineTo(F.R, Math.round(F.Y(0)) + 0.5); ctx.stroke();
      const N = Math.max(600, Math.round(T.w * 3)), tone = [], ali = [];
      for (let i = 0; i <= N; i++) { const t = 2 * i / N; tone.push([F.X(t), F.Y(Math.cos(TAU * s.f * t))]); ali.push([F.X(t), F.Y(Math.cos(TAU * s.fa * t))]); }
      line(ctx, tone, L.alpha(K.mute, 0.8), 1.3);
      line(ctx, ali, K.s2, 2.2, [7, 5]);
      for (let n = 0; n / s.fs <= 2 + 1e-9; n++) { const t = n / s.fs; dot(ctx, F.X(t), F.Y(Math.cos(TAU * s.f * t)), 4.5, K.s1); }
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      [0, 0.5, 1, 1.5, 2].forEach(t => ctx.fillText(t === 2 ? '2 ms' : String(t), L.clamp(F.X(t), F.L + 10, F.R - 16), F.B + 6));
    };
    G.draw = () => {
      const ctx = G.ctx, K = C(); ctx.clearRect(0, 0, G.w, G.h);
      if (!s) return;
      const F = L.frame(G, [0, 20], [0, 20], { l: 34, r: 14, t: 38, b: 30 });
      ctx.fillStyle = L.alpha(K.s3, 0.14); ctx.fillRect(F.X(0), F.T, F.X(Math.min(s.ny, 20)) - F.X(0), F.B - F.T);
      L.grid(ctx, F, 5, 5);
      L.ticks(ctx, F, { dx: 5, dy: 5 });
      ctx.strokeStyle = K.axis; ctx.lineWidth = 1; ctx.setLineDash([2, 4]); ctx.beginPath();
      for (let k = 1; k * s.ny < 20; k++) { const px = Math.round(F.X(k * s.ny)) + 0.5; ctx.moveTo(px, F.T); ctx.lineTo(px, F.B); }
      ctx.stroke(); ctx.setLineDash([]);
      line(ctx, [[F.X(0), F.Y(0)], [F.X(20), F.Y(20)]], L.alpha(K.mute, 0.7), 1.2, [3, 5]);
      const pts = [[F.X(0), F.Y(0)]];
      for (let k = 1; k * s.ny < 20; k++) pts.push([F.X(k * s.ny), F.Y(k % 2 ? s.ny : 0)]);
      pts.push([F.X(20), F.Y(fold(20, s.fs))]);
      line(ctx, pts, K.s1, 2.4);
      const px = F.X(s.f), py = F.Y(s.fa);
      line(ctx, [[px, F.B], [px, py], [F.L, py]], K.s2, 1.3, [4, 4]);
      dot(ctx, px, py, 6, K.s2);
      L.label(ctx, `${L.fmt(s.f, 1)} in, ${L.fmt(s.fa, 1)} out`, L.clamp(px + 10, F.L + 4, F.R - 110), L.clamp(py - 16, F.T + 8, F.B - 10), { size: 12.5, weight: 600 });
      L.label(ctx, 'safe zone', F.X(Math.min(s.ny, 20) / 2), F.B - 12, { align: 'center', size: 11.5, color: K.mute });
      ctx.fillStyle = K.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('true, kHz', F.R, F.B + 15);
      ctx.textAlign = 'left'; ctx.fillText('apparent, kHz', F.L + 6, F.T + 4);
    };
    update();
  })();

  // ------------------------------------------------------------------- 7 power factor correction
  (function pfTool() {
    const cv = $('pf-tri'); if (!cv) return;
    const c = track(L.canvas(cv));
    let s = null;
    const sp = L.slider('pf-p', v => v + ' kW', () => update()), sa = L.slider('pf-a', v => v.toFixed(2), () => update()), sb = L.slider('pf-b', v => v.toFixed(2), () => update());
    function update() {
      const P = sp.v, a = sa.v, b = sb.v, t1 = Math.acos(a), t2 = Math.acos(b);
      s = { P, a, b, t1, t2, Q1: P * Math.tan(t1), Q2: P * Math.tan(t2), S1: P / a, S2: P / b };
      s.Qc = s.Q1 - s.Q2;
      $('pf-q1').textContent = num(s.Q1, 1) + ' kvar';
      $('pf-q2').textContent = (s.Qc > 0 ? num(s.Q2, 1) : num(s.Q1, 1)) + ' kvar';
      $('pf-qc').textContent = s.Qc > 0 ? num(s.Qc, 1) + ' kvar' : 'none needed';
      const drop = s.Qc > 0 ? 1 - s.S2 / s.S1 : 0;
      $('pf-i').textContent = s.Qc > 0 ? `${num(drop * 100, 1)}% lower` : 'unchanged';
      $('pf-verdict').innerHTML = s.Qc > 0
        ? `Adding <b>${num(s.Qc, 1)} kvar</b> of capacitors leaves the real power at ${P} kW but cuts the apparent power from ${num(s.S1, 1)} to ${num(s.S2, 1)} kVA, so every wire and transformer upstream carries ${num(drop * 100, 1)}% less current for the same work.`
        : `The target is at or below the present power factor, so there's nothing to correct. Raise the target above ${a.toFixed(2)}.`;
      c.draw();
    }
    c.draw = () => {
      const ctx = c.ctx, K = C(); ctx.clearRect(0, 0, c.w, c.h);
      if (!s) return;
      const P = s.P, corr = s.Qc > 0, Q2 = corr ? s.Q2 : s.Q1, Qm = Math.max(s.Q1, 0.12 * P);
      const narrow = c.w < 560;
      const F = L.frame(c, [-0.08 * P, (narrow ? 1.9 : 1.6) * P], [-0.12 * P, Qm + 0.06 * P], { l: 12, r: 12, t: 14, b: 12 }, true);
      const X = F.X, Y = F.Y, O = [X(0), Y(0)];
      line(ctx, [O, [X(P), Y(0)]], K.ink, 2.5);
      line(ctx, [O, [X(P), Y(s.Q1)]], K.s1, 2.5);
      if (corr) {
        line(ctx, [O, [X(P), Y(Q2)]], K.s3, 2.5, [7, 5]);
        line(ctx, [[X(P), Y(0)], [X(P), Y(Q2)]], K.s3, 2.5, [7, 5]);
        line(ctx, [[X(P), Y(Q2)], [X(P), Y(s.Q1)]], K.s2, 5);
      } else line(ctx, [[X(P), Y(0)], [X(P), Y(s.Q1)]], K.s1, 2.5);
      const arc = (r, t) => { ctx.strokeStyle = K.mute; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(O[0], O[1], r, -t, 0); ctx.stroke(); };
      const base = X(P) - O[0], R1 = Math.min(64, base * 0.3), R2 = Math.min(base * 0.62, R1 * 1.9);
      const angLab = (R, t) => L.label(ctx, `${L.fmt(t * 180 / Math.PI, 1)}°`, O[0] + (R + 5) * Math.cos(t / 2), O[1] - (R + 5) * Math.sin(t / 2), { size: 12, color: K.mute, base: 'bottom' });
      if (s.t1 > 0.01) { arc(R1, s.t1); angLab(R1, s.t1); }
      if (corr && s.t2 > 0.01) { arc(R2, s.t2); angLab(R2, s.t2); }
      L.label(ctx, `P = ${P} kW`, X(P / 2), Y(0) + 15, { align: 'center', size: 13, weight: 600 });
      const sText = `S = ${num(s.S1, 1)} kVA`; ctx.font = L.font(13);                      // above the slope, and never past the left edge
      const at = Math.min(0.9, Math.max(0.4, (ctx.measureText(sText).width + 20 - O[0]) / base));
      L.label(ctx, sText, X(P * at) - 8, Y(s.Q1 * at) - 12, { align: 'right', size: 13 });
      const qx = X(P) + 10, two = (a, b, y, o) => { if (narrow) { L.label(ctx, a, qx, y - 9, o); L.label(ctx, b, qx, y + 9, o); } else L.label(ctx, a + ' ' + b, qx, y, o); };
      if (corr) {
        two('capacitors', `${num(s.Qc, 1)} kvar`, (Y(Q2) + Y(s.Q1)) / 2, { size: 13, weight: 700 });
        if (Y(0) - Y(Q2) > (narrow ? 40 : 20)) two('Q after', `${num(Q2, 1)} kvar`, (Y(0) + Y(Q2)) / 2, { size: 12.5 });
      } else if (s.Q1 > 0) two('Q =', `${num(s.Q1, 1)} kvar`, (Y(0) + Y(s.Q1)) / 2, { size: 13 });
    };
    update();
  })();

  // ------------------------------------------------------------------------- 8 subnet calculator
  (function subnetTool() {
    const ip = $('sn-ip'); if (!ip) return;
    const px = $('sn-px'), bits = $('sn-bits');
    const ids = ['sn-mask', 'sn-net', 'sn-range', 'sn-bc', 'sn-n'];
    const dotted = n => [24, 16, 8, 0].map(k => (n >>> k) & 255).join('.');
    function update() {
      const parts = ip.value.trim().split('.'), p = parseInt(px.value, 10);
      const ok = parts.length === 4 && parts.every(x => /^\d{1,3}$/.test(x) && +x <= 255) && p >= 1 && p <= 32;
      if (!ok) { bits.textContent = 'Type four numbers from 0 to 255 separated by dots, and a prefix from 1 to 32.'; ids.forEach(id => { $(id).textContent = '–'; }); return; }
      const a = parts.reduce((s, x) => s * 256 + +x, 0) >>> 0;
      const mask = p === 32 ? 0xFFFFFFFF : (~((1 << (32 - p)) - 1)) >>> 0;
      const net = (a & mask) >>> 0, bc = (net | (~mask >>> 0)) >>> 0;
      let html = '<b>';
      for (let i = 0; i < 32; i++) {
        if (i === p) html += '</b>';
        if (i && i % 8 === 0) html += '.';
        html += (a >>> (31 - i)) & 1;
      }
      if (p === 32) html += '</b>';
      bits.innerHTML = `<span class="fe-bits">${html}</span><br><small>${p} network bits (colored), ${32 - p} host bits</small>`;
      $('sn-mask').textContent = `${dotted(mask)} (/${p})`;
      $('sn-net').textContent = dotted(net);
      $('sn-bc').textContent = p >= 31 ? 'none' : dotted(bc);
      if (p === 32) { $('sn-range').textContent = dotted(a) + ' only'; $('sn-n').textContent = '1 (a single host)'; }
      else if (p === 31) { $('sn-range').textContent = `${dotted(net)} and ${dotted(bc)}`; $('sn-n').textContent = '2 (a point-to-point link)'; }
      else { $('sn-range').textContent = `${dotted(net + 1)} to ${dotted(bc - 1)}`; $('sn-n').textContent = (Math.pow(2, 32 - p) - 2).toLocaleString('en-US'); }
    }
    [ip, px].forEach(e => e.addEventListener('input', update));
    update();
  })();

  // ------------------------------------------------------------------------- 9 number converter
  (function numberTool() {
    const inp = $('nb-in'); if (!inp || typeof BigInt !== 'function') return;
    const wsel = $('nb-w'), out = $('nb-steps');
    const ids = ['nb-dec', 'nb-bin', 'nb-hex', 'nb-oct', 'nb-bcd'];
    const group = (str, k) => str.replace(new RegExp(`(?=(?:.{${k}})+$)`, 'g'), ' ').trim();
    const bin = (v, w) => group(v.toString(2).padStart(w, '0'), 4);
    function update() {
      const w = +wsel.value, W = BigInt(w), mod = 1n << W, lo = -(1n << (W - 1n)), hi = (1n << (W - 1n)) - 1n;
      let t = inp.value.trim().replace(/[−–]/g, '-').replace(/[\s_,]/g, ''), neg = false;
      if (t[0] === '-') { neg = true; t = t.slice(1); } else if (t[0] === '+') t = t.slice(1);
      let kind = null, big = null;
      if (/^0x[0-9a-f]+$/i.test(t)) { kind = 'pattern'; big = BigInt(t); }
      else if (/^0b[01]+$/i.test(t)) { kind = 'pattern'; big = BigInt(t); }
      else if (/^\d+$/.test(t)) { kind = 'value'; big = BigInt(t); }
      const fail = msg => { ids.forEach(id => { $(id).textContent = '–'; }); out.textContent = msg; };
      if (kind === null) return fail('Type a whole number like −20, 236, 0xEC or 0b11101100.');
      if (neg) { kind = 'value'; big = -big; }
      let val, pat, unsignedOnly = false;
      if (kind === 'pattern') {
        if (big >= mod) return fail(`That pattern needs more than ${w} bits. Pick a wider width.`);
        pat = big; val = pat > hi ? pat - mod : pat;
      } else {
        if (big < lo || big >= mod) return fail(`${minus(big.toString())} doesn't fit in ${w} bits. Two's complement covers ${minus(lo.toString())} to ${hi}; unsigned covers 0 to ${mod - 1n}. Pick a wider width.`);
        if (big > hi) unsignedOnly = true;
        val = unsignedOnly ? big - mod : big; pat = ((big % mod) + mod) % mod;
      }
      const absv = val < 0n ? -val : val;
      $('nb-dec').textContent = unsignedOnly || (kind === 'pattern' && val < 0n) ? `${minus(val.toString())} signed, ${pat} unsigned` : minus(val.toString());
      $('nb-bin').textContent = bin(pat, w);
      $('nb-hex').textContent = '0x' + pat.toString(16).toUpperCase().padStart(w / 4, '0');
      $('nb-oct').textContent = pat.toString(8);
      $('nb-bcd').textContent = (val < 0n ? '− ' : '') + absv.toString().split('').map(d => (+d).toString(2).padStart(4, '0')).join(' ');
      // the reasoning, in words
      const places = []; for (let i = w - 1; i >= 0; i--) if ((pat >> BigInt(i)) & 1n) places.push(i === w - 1 ? `−${(1n << BigInt(i)).toLocaleString('en-US')}` : (1n << BigInt(i)).toLocaleString('en-US'));
      const check = places.length && places.length <= 10 ? ` Check by place values (the top bit counts as negative): ${places.join(' + ').replace(/\+ −/g, '− ')} = ${minus(val.toString())}.` : '';
      if (unsignedOnly) {
        const ps = []; for (let i = w - 1; i >= 0; i--) if ((pat >> BigInt(i)) & 1n) ps.push((1n << BigInt(i)).toLocaleString('en-US'));
        out.innerHTML = `<b>${pat} only fits as an unsigned number.</b> ${pat} = ${ps.length <= 10 ? ps.join(' + ') : 'a sum of powers of two'}, so the bits are <b>${bin(pat, w)}</b>. Read as two's complement, the top bit counts as −${(1n << (W - 1n)).toLocaleString('en-US')} instead of +${(1n << (W - 1n)).toLocaleString('en-US')}, so the very same bits mean ${minus(val.toString())}.`;
      } else if (val === lo) {
        out.innerHTML = `<b>${minus(lo.toString())} is the one value with no positive twin.</b> Its pattern is just the top bit, <b>${bin(pat, w)}</b>, worth ${minus(lo.toString())} on its own. That's why ${w} bits reach ${minus(lo.toString())} but only +${hi}.`;
      } else if (val < 0n) {
        const p = absv, inv = (~p) & (mod - 1n);
        out.innerHTML = `<b>Negative, so use two's complement.</b> +${absv} is ${bin(p, w)}. Flip every bit: ${bin(inv, w)}. Add 1: <b>${bin(pat, w)}</b>.${check} With ${w} bits the range is ${minus(lo.toString())} to ${hi}.`;
      } else {
        const ps = []; for (let i = w - 1; i >= 0; i--) if ((pat >> BigInt(i)) & 1n) ps.push((1n << BigInt(i)).toLocaleString('en-US'));
        out.innerHTML = val === 0n ? 'Zero is all zeros in every format.' :
          `<b>Positive, so it's plain binary.</b> ${val} = ${ps.length <= 10 ? ps.join(' + ') : 'a sum of powers of two'}, so those bits are 1: <b>${bin(pat, w)}</b>. It looks the same in two's complement as long as the top bit stays 0. With ${w} bits the range is ${minus(lo.toString())} to ${hi}.`;
      }
    }
    [inp, wsel].forEach(e => e.addEventListener('input', update));
    update();
  })();

  // --------------------------------------------------------------------------- 10 K-map solver
  (function kmapTool() {
    const grid = $('km-grid'); if (!grid) return;
    const out = $('km-out');
    const GRAY = [0, 1, 3, 2];                       // row and column order: 00, 01, 11, 10
    const PAL = { light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2'], dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef'] };
    const darkMQ = matchMedia('(prefers-color-scheme: dark)');
    const EX = [0, 2, 5, 7, 8, 10, 13, 15];
    let cells = Array(16).fill(0); EX.forEach(m => { cells[m] = 1; });
    const NS = 'http://www.w3.org/2000/svg';
    const corner = document.createElement('span'); corner.className = 'corner'; corner.innerHTML = 'AB \\ CD'; grid.appendChild(corner);
    GRAY.forEach(g => { const h = document.createElement('span'); h.className = 'hd'; h.textContent = g.toString(2).padStart(2, '0'); grid.appendChild(h); });
    const btns = [];
    GRAY.forEach(ab => {
      const h = document.createElement('span'); h.className = 'hd'; h.textContent = ab.toString(2).padStart(2, '0'); grid.appendChild(h);
      GRAY.forEach(cd => {
        const m = ab * 4 + cd, b = document.createElement('button');
        b.type = 'button'; b.dataset.m = m;
        b.addEventListener('click', () => { cells[m] = cells[m] === 0 ? 1 : cells[m] === 1 ? 'x' : 0; solve(); });
        grid.appendChild(b); btns[m] = b;
      });
    });
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 4 4'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    grid.appendChild(svg);

    const pop = x => { let c = 0; while (x) { c += x & 1; x >>= 1; } return c; };
    const covers = (p, t) => ((t & ~p.m) & 15) === p.v;
    function primes(terms) {
      let cur = new Map(terms.map(t => [t + ',0', { v: t, m: 0 }]));
      const out = [];
      while (cur.size) {
        const next = new Map(), used = new Set(), arr = [...cur.values()];
        for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i], b = arr[j]; if (a.m !== b.m) continue;
          const d = a.v ^ b.v; if (!d || (d & (d - 1))) continue;
          const v = a.v & ~d, m = a.m | d; next.set(v + ',' + m, { v, m });
          used.add(a.v + ',' + a.m); used.add(b.v + ',' + b.m);
        }
        arr.forEach(t => { if (!used.has(t.v + ',' + t.m)) out.push(t); });
        cur = next;
      }
      return out;
    }
    function minCover(ones, P) {
      const useful = P.filter(p => ones.some(t => covers(p, t)));
      let best = null;
      const cost = set => [set.length, set.reduce((s, p) => s + 4 - pop(p.m), 0)];
      (function search(rem, chosen) {
        if (!rem.length) { const k = cost(chosen); if (!best || k[0] < best.k[0] || (k[0] === best.k[0] && k[1] < best.k[1])) best = { set: chosen.slice(), k }; return; }
        if (best && chosen.length + 1 > best.k[0]) return;
        let cands = null;
        rem.forEach(t => { const cs = useful.filter(p => covers(p, t)); if (!cands || cs.length < cands.length) cands = cs; });
        cands.forEach(p => { chosen.push(p); search(rem.filter(t => !covers(p, t)), chosen); chosen.pop(); });
      })(ones, []);
      return best ? best.set : [];
    }
    const VARS = ['A', 'B', 'C', 'D'];
    const term = p => { let s = ''; for (let i = 0; i < 4; i++) { const bit = 1 << (3 - i); if (p.m & bit) continue; s += VARS[i] + (p.v & bit ? '' : '′'); } return s || '1'; };
    const words = p => { const w = []; for (let i = 0; i < 4; i++) { const bit = 1 << (3 - i); if (!(p.m & bit)) w.push(`${VARS[i]} = ${p.v & bit ? 1 : 0}`); } return w; };
    // runs of rows (or columns) a group covers, in grid positions; a wrapped pair runs off both edges
    function spans(vals) {
      const idx = vals.map(v => GRAY.indexOf(v)).sort((a, b) => a - b);
      if (idx.length === 4) return [[0, 4]];
      if (idx.length === 1) return [[idx[0], idx[0] + 1]];
      if (idx[1] - idx[0] === 1) return [[idx[0], idx[1] + 1]];
      return [[-0.5, 1], [3, 4.5]];
    }
    function solve() {
      const ones = [], dcs = [];
      cells.forEach((v, m) => { if (v === 1) ones.push(m); else if (v === 'x') dcs.push(m); });
      btns.forEach((b, m) => {
        const v = cells[m];
        b.dataset.v = String(v);
        b.innerHTML = `<small>${m}</small>${v === 'x' ? 'X' : v}`;
        b.setAttribute('aria-label', `Minterm ${m}, A B C D = ${m.toString(2).padStart(4, '0')}, value ${v === 'x' ? "don't care" : v}`);
      });
      const set = ones.length ? minCover(ones, primes([...ones, ...dcs])).sort((a, b) => pop(b.m) - pop(a.m) || a.v - b.v) : [];
      const pal = PAL[darkMQ.matches ? 'dark' : 'light'];
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      set.forEach((p, k) => {
        const col = pal[k % pal.length], ins = 0.07 + 0.06 * (k % 4);
        const rowVals = [], colVals = [];
        for (let ab = 0; ab < 4; ab++) if (covers({ v: p.v >> 2, m: p.m >> 2 }, ab)) rowVals.push(ab);
        for (let cd = 0; cd < 4; cd++) if (covers({ v: p.v & 3, m: p.m & 3 }, cd)) colVals.push(cd);
        spans(rowVals).forEach(([r0, r1]) => spans(colVals).forEach(([c0, c1]) => {
          const r = document.createElementNS(NS, 'rect');
          r.setAttribute('x', c0 + ins); r.setAttribute('y', r0 + ins); r.setAttribute('width', c1 - c0 - 2 * ins); r.setAttribute('height', r1 - r0 - 2 * ins);
          r.setAttribute('rx', 0.28); r.setAttribute('fill', col); r.setAttribute('fill-opacity', 0.1);
          r.setAttribute('stroke', col); r.setAttribute('stroke-width', 3); r.setAttribute('vector-effect', 'non-scaling-stroke');
          svg.appendChild(r);
        }));
      });
      const list = a => a.length ? a.join(', ') : '';
      const sigma = `Σm(${list(ones)})${dcs.length ? ` + d(${list(dcs)})` : ''}`;
      if (!ones.length) { out.innerHTML = `<span class="f">F = 0</span><p>No 1s on the map, so the output is always 0.</p>`; return; }
      if (set.length === 1 && set[0].m === 15) { out.innerHTML = `<span class="f">F = 1</span><p>${sigma}</p><p>Every cell is a 1 (or a don't-care used as one), so the output is always 1.</p>`; return; }
      const chip = (p, k) => `<span class="t" style="border-color:${pal[k % pal.length]}">${term(p)}</span>`;
      out.innerHTML = `<span class="f">F = ${set.map(chip).join(' + ')}</span><p>${sigma}</p>` +
        set.map((p, k) => `<p>${chip(p, k)} circles ${1 << pop(p.m)} cell${pop(p.m) ? 's' : ''}; inside it, ${words(p).join(' and ')} never change${words(p).length === 1 ? 's' : ''}.</p>`).join('') +
        `<p>${set.length} term${set.length > 1 ? 's' : ''}, the fewest that cover every 1.</p>`;
    }
    $('km-ex').addEventListener('click', () => { cells = Array(16).fill(0); EX.forEach(m => { cells[m] = 1; }); solve(); });
    $('km-clear').addEventListener('click', () => { cells = Array(16).fill(0); solve(); });
    const rnd = L.rng(Date.now() & 0xffff);
    $('km-rand').addEventListener('click', () => { cells = cells.map(() => { const u = rnd(); return u < 0.42 ? 1 : u < 0.52 ? 'x' : 0; }); solve(); });
    darkMQ.addEventListener('change', solve);
    solve();
  })();

  // ------------------------------------------------------------------------------ start it up
  L.onTheme(() => canvases.forEach(c => c.draw && c.draw()));
  if (!fromHash('auto')) show(topics[0].id, false);
})();
