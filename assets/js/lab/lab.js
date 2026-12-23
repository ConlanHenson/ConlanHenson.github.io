/* Lab kit: the small shared toolbox behind the Controls, Demystified simulations.
   Plain JavaScript, no libraries. Every lesson script reads from window.Lab. */
(function () {
  'use strict';
  const root = document.documentElement;
  const darkMQ = matchMedia('(prefers-color-scheme: dark)');
  const motionMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const Lab = (window.Lab = {});

  Lab.reducedMotion = () => motionMQ.matches;
  Lab.clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  Lab.lerp = (a, b, u) => a + (b - a) * u;

  // Numbers for people: typographic minus, fixed decimals, no "-0.00".
  Lab.fmt = (x, d = 2) => {
    if (!isFinite(x)) return x > 0 ? '∞' : '−∞';
    const s = Math.abs(x).toFixed(d);
    return (x < 0 && Number(s) !== 0 ? '−' : '') + s;
  };
  Lab.pct = x => Math.round(x * 100) + '%';

  // Colours live in CSS custom properties, so every canvas follows light and dark mode.
  const VARS = { bg: '--bg', panel: '--lab-panel', ink: '--ink', mute: '--mute', line: '--line', soft: '--soft', acc: '--acc',
    s1: '--lab-s1', s2: '--lab-s2', s3: '--lab-s3', stable: '--lab-stable', unstable: '--lab-unstable', grid: '--lab-grid', axis: '--lab-axis' };
  let pal = null;
  Lab.col = () => {
    if (!pal) {
      const cs = getComputedStyle(root);
      pal = {};
      for (const k in VARS) pal[k] = cs.getPropertyValue(VARS[k]).trim() || '#888888';
    }
    return pal;
  };
  const themeFns = [];
  Lab.onTheme = fn => themeFns.push(fn);
  darkMQ.addEventListener('change', () => { pal = null; themeFns.forEach(fn => fn()); });

  // '#rrggbb' plus an alpha, as an rgba() string.
  Lab.alpha = (hex, a) => {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  };

  // Figures are lettered in Routed Gothic, which runs small, so sizes go up a touch. It has one weight:
  // emphasis comes from ink colour, not boldness.
  Lab.font = px => `${(px * 1.13).toFixed(1)}px "Routed Gothic", "Schola Notes", "Schola Symbols", "Helvetica Neue", Arial, sans-serif`;
  Lab.mathFont = px => `italic ${px}px "Schola Notes", "Schola Symbols", "Cambria Math", "Times New Roman", serif`;
  // Canvas text can't wait for web fonts on its own, so redraw everything once they arrive.
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('14px "Routed Gothic"'), document.fonts.load('italic 14px "Schola Notes"'), document.fonts.load('14px "Schola Symbols"', '\u2207')])
      .then(() => { themeFns.forEach(fn => fn()); }).catch(() => {});
  }

  // A canvas whose backing store tracks its CSS size and the screen's pixel ratio.
  // Set c.draw to a function; it runs after every resize.
  Lab.canvas = function (el) {
    const ctx = el.getContext('2d');
    const c = { el, ctx, w: 0, h: 0, dpr: 1, draw: null };
    c.fit = () => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(r.width), h = Math.round(r.height);
      if (!w || !h || (w === c.w && h === c.h && dpr === c.dpr)) return false;
      c.w = w; c.h = h; c.dpr = dpr;
      el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (c.draw) c.draw();
      return true;
    };
    new ResizeObserver(() => c.fit()).observe(el);
    c.fit();
    return c;
  };

  // Maps a math window onto a canvas box. With equal = true, one unit is the same size on both axes
  // (the shorter range is widened about its centre).
  Lab.frame = function (c, xr, yr, pad, equal) {
    pad = Object.assign({ l: 8, r: 8, t: 8, b: 8 }, pad || {});
    let [x0, x1] = xr, [y0, y1] = yr;
    const L = pad.l, R = c.w - pad.r, T = pad.t, B = c.h - pad.b;
    if (equal) {
      const sx = (R - L) / (x1 - x0), sy = (B - T) / (y1 - y0), s = Math.min(sx, sy);
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, hw = (R - L) / s / 2, hh = (B - T) / s / 2;
      x0 = cx - hw; x1 = cx + hw; y0 = cy - hh; y1 = cy + hh;
    }
    const sx = (R - L) / (x1 - x0), sy = (B - T) / (y1 - y0);
    return {
      x0, x1, y0, y1, L, R, T, B, sx, sy,
      X: x => L + (x - x0) * sx,
      Y: y => B - (y - y0) * sy,
      ix: px => x0 + (px - L) / sx,
      iy: py => y0 + (B - py) / sy,
      inside: (px, py) => px >= L && px <= R && py >= T && py <= B,
    };
  };

  // Light grid lines every step, inside the frame.
  Lab.grid = function (ctx, F, dx, dy, color) {
    ctx.save();
    ctx.strokeStyle = color || Lab.col().grid; ctx.lineWidth = 1;
    ctx.beginPath();
    if (dx) for (let x = Math.ceil(F.x0 / dx) * dx; x <= F.x1 + 1e-9; x += dx) { const px = Math.round(F.X(x)) + .5; ctx.moveTo(px, F.T); ctx.lineTo(px, F.B); }
    if (dy) for (let y = Math.ceil(F.y0 / dy) * dy; y <= F.y1 + 1e-9; y += dy) { const py = Math.round(F.Y(y)) + .5; ctx.moveTo(F.L, py); ctx.lineTo(F.R, py); }
    ctx.stroke();
    ctx.restore();
  };

  // Tick labels along the frame edges (or through zero), in the muted ink.
  Lab.ticks = function (ctx, F, o) {
    const C = Lab.col();
    ctx.save();
    ctx.fillStyle = C.mute; ctx.font = Lab.font(11.5);
    if (o.dx) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      const y = o.xAt != null ? Lab.clamp(F.Y(o.xAt) + 4, F.T, F.B - 14) : F.B + 5;
      for (let x = Math.ceil(F.x0 / o.dx) * o.dx; x <= F.x1 + 1e-9; x += o.dx) {
        if (o.skipZero && Math.abs(x) < 1e-9) continue;
        const px = F.X(x); if (px < F.L + 6 || px > F.R - (o.clearR || 6)) continue;      // clearR leaves room for the axis title
        ctx.fillText((o.fx || Lab.fmtTick)(x), px, y);
      }
    }
    if (o.dy) {
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      const x = o.yAt != null ? Lab.clamp(F.X(o.yAt) - 5, F.L + 22, F.R) : F.L - 6;
      for (let y = Math.ceil(F.y0 / o.dy) * o.dy; y <= F.y1 + 1e-9; y += o.dy) {
        if (o.skipZero && Math.abs(y) < 1e-9) continue;
        const py = F.Y(y); if (py < F.T + 6 || py > F.B - 6) continue;
        ctx.fillText((o.fy || Lab.fmtTick)(y), x, py);
      }
    }
    ctx.restore();
  };
  Lab.fmtTick = v => { const r = Math.round(v * 100) / 100; return (r < 0 ? '−' : '') + Math.abs(r); };

  // Straight arrow from (x1, y1) to (x2, y2).
  Lab.arrow = function (ctx, x1, y1, x2, y2, head = 8, width = 1.5) {
    const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 0.5) return;
    const h = Math.min(head, len * 0.6);
    ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * h * 0.7, y2 - Math.sin(a) * h * 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(a - 0.42) * h, y2 - Math.sin(a - 0.42) * h);
    ctx.lineTo(x2 - Math.cos(a + 0.42) * h, y2 - Math.sin(a + 0.42) * h);
    ctx.closePath(); ctx.fill();
  };

  // Text with a halo in the panel colour, so labels stay readable over lines.
  Lab.label = function (ctx, text, x, y, o = {}) {
    const C = Lab.col();
    ctx.save();
    ctx.font = o.font || Lab.font(o.size || 12.5, o.weight);
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = o.halo == null ? 4 : o.halo; ctx.strokeStyle = o.haloColor || C.panel;
    if (ctx.lineWidth) ctx.strokeText(text, x, y);
    ctx.fillStyle = o.color || C.ink; ctx.fillText(text, x, y);
    ctx.restore();
  };

  // Eigenvalues of [[a, b], [c, d]] via the trace and determinant.
  Lab.eig2 = (a, b, c, d) => {
    const tr = a + d, det = a * d - b * c, disc = tr * tr - 4 * det;
    if (disc >= 0) { const s = Math.sqrt(disc); return { tr, det, disc, re: [(tr + s) / 2, (tr - s) / 2], im: [0, 0] }; }
    const w = Math.sqrt(-disc) / 2;
    return { tr, det, disc, re: [tr / 2, tr / 2], im: [w, -w] };
  };
  // One complex number as text, e.g. "−0.60 ± 3.95i".
  Lab.fmtPair = (e, d = 2) => e.im[0] !== 0
    ? `${Lab.fmt(e.re[0], d)} ± ${Lab.fmt(Math.abs(e.im[0]), d)}i`
    : (Math.abs(e.re[0] - e.re[1]) < 1e-9 ? `${Lab.fmt(e.re[0], d)} (twice)` : `${Lab.fmt(e.re[0], d)} and ${Lab.fmt(e.re[1], d)}`);

  // Seeded random numbers, so a scene can replay exactly.
  Lab.rng = function (seed) {
    let s = seed >>> 0 || 1;
    const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    next.normal = () => { let u = 0, v = 0; while (u === 0) u = next(); v = next(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    return next;
  };

  // One classic Runge-Kutta step for x' = f(x), x an array.
  Lab.rk4 = function (f, x, h) {
    const n = x.length, k1 = f(x), t = new Array(n);
    for (let i = 0; i < n; i++) t[i] = x[i] + h / 2 * k1[i];
    const k2 = f(t);
    for (let i = 0; i < n; i++) t[i] = x[i] + h / 2 * k2[i];
    const k3 = f(t);
    for (let i = 0; i < n; i++) t[i] = x[i] + h * k3[i];
    const k4 = f(t), out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = x[i] + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    return out;
  };

  // requestAnimationFrame loop that sleeps while its element is off screen or the tab is hidden.
  // step(dt, now) returns false to stop.
  Lab.loop = function (el, step) {
    let raf = 0, last = 0, seen = false, on = false;
    const frame = t => {
      raf = 0;
      if (!on || !seen || document.hidden) { last = 0; return; }
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (step(dt, t / 1000) === false) { on = false; last = 0; return; }
      raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (on && seen && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; kick(); }, { rootMargin: '120px' }).observe(el);
    document.addEventListener('visibilitychange', kick);
    return { start() { on = true; kick(); }, stop() { on = false; }, get on() { return on; } };
  };

  // Smoothly move numeric fields from one object to another. Returns a cancel function.
  Lab.tween = function (from, to, ms, fn, done) {
    if (Lab.reducedMotion() || ms <= 0) { fn(Object.assign({}, to), 1); if (done) done(); return () => {}; }
    const t0 = performance.now(); let raf = 0;
    const tick = now => {
      let u = Math.min(1, (now - t0) / ms);
      u = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const o = {};
      for (const k in to) o[k] = from[k] + (to[k] - from[k]) * u;
      fn(o, u);
      if (u < 1) raf = requestAnimationFrame(tick); else if (done) done();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  };

  // Pointer dragging on a canvas. pick(p) returns a handle (anything truthy) to start a drag.
  Lab.drag = function (c, o) {
    let h = null;
    const P = e => { const r = c.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    c.el.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const p = P(e); h = o.pick(p, e);
      if (h) { c.el.setPointerCapture(e.pointerId); if (o.move) o.move(h, p, e); e.preventDefault(); }
    });
    c.el.addEventListener('pointermove', e => {
      const p = P(e);
      if (h) { if (o.move) o.move(h, p, e); }
      else if (o.hover) o.hover(p);
    });
    const stop = e => { if (!h) return; const was = h; h = null; if (o.end) o.end(was, P(e)); };
    c.el.addEventListener('pointerup', stop);
    c.el.addEventListener('pointercancel', stop);
    c.el.addEventListener('pointerleave', () => { if (!h && o.hover) o.hover(null); });
  };

  // A range input plus its <output>. set(v) moves it from code; onInput runs on user input.
  Lab.slider = function (id, fmt, onInput, onChange) {
    const el = document.getElementById(id);
    const out = document.querySelector(`output[for="${id}"]`);
    const show = () => { if (out) out.textContent = fmt(+el.value); };
    el.addEventListener('input', () => { show(); if (onInput) onInput(+el.value); });
    if (onChange) el.addEventListener('change', () => onChange(+el.value));
    show();
    return { el, get v() { return +el.value; }, set(v) { el.value = v; show(); } };
  };

  // Segmented buttons: [data-v] children of a .seg, one pressed at a time.
  Lab.seg = function (el, onPick) {
    const bs = [...el.querySelectorAll('button')];
    const pick = (v, fire) => { bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); if (fire !== false && onPick) onPick(v); };
    bs.forEach(b => b.addEventListener('click', () => pick(b.dataset.v)));
    return { pick, get v() { const b = bs.find(b => b.getAttribute('aria-pressed') === 'true'); return b && b.dataset.v; } };
  };

  // Walkthrough: turns the chapter list under a simulation into a player that runs it like a short video.
  // chapters maps each li's data-step to a function that sets the scene.
  Lab.walk = function (el, chapters, ms) {
    if (!el) return { pause() {}, show() {} };
    const items = [...el.querySelectorAll('.walk-steps li')];
    const cap = el.querySelector('.walk-cap'), play = el.querySelector('.walk-play'), bar = el.querySelector('.walk-prog i');
    let cur = -1, playing = false, t0 = 0, raf = 0;
    const len = i => +(items[i].dataset.ms || ms || 8000);
    el.classList.add('on');
    const show = i => {
      cur = i;
      items.forEach((li, j) => li.querySelector('button').setAttribute('aria-current', j === i ? 'step' : 'false'));
      cap.innerHTML = items[i].querySelector('p').innerHTML;
      const fn = chapters[items[i].dataset.step];
      if (fn) fn();
      t0 = performance.now();
      if (bar) bar.style.width = '0';
    };
    const tick = now => {
      raf = 0;
      if (!playing) return;
      const u = (now - t0) / len(cur);
      if (bar) bar.style.width = Math.min(100, u * 100) + '%';
      if (u >= 1) {
        if (cur < items.length - 1) show(cur + 1);
        else { pause(); if (bar) bar.style.width = '100%'; return; }
      }
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      playing = true; play.setAttribute('aria-pressed', 'true'); play.lastChild.textContent = ' Pause';
      show(cur < 0 || cur >= items.length - 1 ? 0 : cur);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const pause = () => {
      playing = false; play.setAttribute('aria-pressed', 'false'); play.lastChild.textContent = ' Play the walkthrough';
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    play.addEventListener('click', () => (playing ? pause() : start()));
    items.forEach((li, i) => li.querySelector('button').addEventListener('click', () => { pause(); show(i); if (bar) bar.style.width = '100%'; }));
    return { pause, show, get playing() { return playing; } };
  };

  // Video thumbnails turn into the YouTube player when clicked (nothing loads from YouTube before that).
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-yt]');
    if (!b) return;
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label') || 'YouTube video';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    b.replaceWith(f);
    f.focus();
  });
})();
