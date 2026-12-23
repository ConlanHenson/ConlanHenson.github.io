/* Poster theme. Prints each page's cover the way a late-1960s shop printed concert posters: two plates of
   split-fountain ink on cream stock, a third colour where they overlap, and hand-drawn block letters bent
   to fill the design. Every cover is drawn from the page's own physics, through one map M(p, q) -> [x, y]:
     dipole   the field between two oppositely charged wires, in curvilinear squares
     column   wavefronts leaving a column of loudspeakers
     ringing  a ringing response dying out from left to right
   The title is set on the same map, so it bends with the picture. Also draws the small badges beside the
   section titles. The printed state holds still; pressing the button under a cover sets it in motion once. */
(function () {
  'use strict';
  const LETTERS = window.POSTER_LETTERS || {};
  const PAPER = '#f9eed6';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- lettering ---- */
  const outlines = {};
  function outline(ch) {                       // contours as closely spaced points, so any map can bend them
    if (outlines[ch]) return outlines[ch];
    const def = LETTERS[ch]; if (!def) return null;
    const cs = []; let cur = null, x = 0, y = 0;
    for (const m of def[1].matchAll(/([MLCZ])([^MLCZ]*)/g)) {
      const n = m[2].trim() ? m[2].trim().split(/\s+/).map(Number) : [];
      if (m[1] === 'M') { cur = [[n[0], n[1]]]; cs.push(cur); x = n[0]; y = n[1]; }
      else if (m[1] === 'L') {
        const k = Math.max(1, Math.round(Math.hypot(n[0] - x, n[1] - y) / 45));
        for (let i = 1; i <= k; i++) cur.push([x + (n[0] - x) * i / k, y + (n[1] - y) * i / k]);
        x = n[0]; y = n[1];
      } else if (m[1] === 'C') {
        const k = Math.max(3, Math.round(Math.hypot(n[4] - x, n[5] - y) / 30));
        for (let i = 1; i <= k; i++) {
          const t = i / k, u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
          cur.push([a * x + b * n[0] + c * n[2] + d * n[4], a * y + b * n[1] + c * n[3] + d * n[5]]);
        }
        x = n[4]; y = n[5];
      }
    }
    return (outlines[ch] = { w: def[0], cs });
  }
  // Sets one line of text to fill the box p0..p1 by q0..q1 of the map (q0 is the top edge).
  function setLine(path, M, text, p0, p1, q0, q1) {
    const GAP = 46, SPACE = 226;
    let total = -GAP;
    for (const c of text) { const o = outline(c); total += (o ? o.w : SPACE) + GAP; }
    let x = 0;
    for (const c of text) {
      const o = outline(c);
      if (o) for (const r of o.cs) {
        r.forEach((g, i) => { const [X, Y] = M(p0 + (p1 - p0) * (x + g[0]) / total, q0 + (q1 - q0) * g[1] / 1000); if (i) path.lineTo(X, Y); else path.moveTo(X, Y); });
        path.closePath();
      }
      x += (o ? o.w : SPACE) + GAP;
    }
  }
  // A cell of the map, traced along its curved edges.
  function cell(path, M, p0, p1, q0, q1, np, nq) {
    const go = (p, q, first) => { const [x, y] = M(p, q); if (first) path.moveTo(x, y); else path.lineTo(x, y); };
    for (let i = 0; i <= np; i++) go(p0 + (p1 - p0) * i / np, q0, !i);
    for (let i = 1; i <= nq; i++) go(p1, q0 + (q1 - q0) * i / nq);
    for (let i = 1; i <= np; i++) go(p1 + (p0 - p1) * i / np, q1);
    for (let i = 1; i < nq; i++) go(p0, q1 + (q0 - q1) * i / nq);
    path.closePath();
  }
  // The title: letters in bare paper, inside rings of ink that follow their outline.
  function title(c, M, lines, box, rings) {
    const [p0, p1, q0, q1] = box, n = lines.length, g = (q1 - q0) * .016, P = new Path2D(), back = new Path2D();
    lines.forEach((t, i) => setLine(P, M, t, p0, p1, q0 + (q1 - q0) * i / n + g, q0 + (q1 - q0) * (i + 1) / n - g));
    const ip = (p1 - p0) * .012, iq = (q1 - q0) * .03;
    cell(back, M, p0 + ip, p1 - ip, q0 + iq, q1 - iq, 60, 12);
    c.save(); c.globalCompositeOperation = 'source-over'; c.lineJoin = 'round';
    for (const [w, ink] of rings) {
      c.strokeStyle = c.fillStyle = ink;
      c.lineWidth = w; c.stroke(P);
      c.lineWidth = Math.max(1, w - 10); c.stroke(back); c.fill(back);
    }
    c.fillStyle = PAPER; c.fill(P, 'evenodd');
    c.restore();
  }

  /* ---- printing ---- */
  function fountain(c, x0, y0, x1, y1, inks) {  // split fountain: inks blended side by side on one roller
    const g = c.createLinearGradient(x0, y0, x1, y1);
    inks.forEach((k, i) => g.addColorStop(i / (inks.length - 1), k));
    return g;
  }
  function press(c, plate, ink, dx, dy) {       // one plate, a hair out of register like the real thing
    c.save(); c.globalCompositeOperation = 'multiply'; c.translate(dx, dy); c.fillStyle = ink; c.fill(plate); c.restore();
  }
  let tooth = null;
  function grain(c, w, h) {                     // paper tooth showing through the ink
    if (!tooth) {
      const t = document.createElement('canvas'); t.width = t.height = 256;
      const x = t.getContext('2d'), im = x.createImageData(256, 256); let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 65536; i++) {
        const v = r() + r() - 1, k = v > 0 ? 255 : 0;
        im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = k; im.data[i * 4 + 3] = Math.pow(Math.abs(v), 1.5) * 32;
      }
      x.putImageData(im, 0, 0); tooth = t;
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(tooth, 'repeat'); c.fillRect(0, 0, w, h); c.restore();
  }

  /* ---- the covers. Each gets the size, the title's lines, and how far through its motion it is (u = 0..1, 0 at rest) ---- */
  const TAU = 2 * Math.PI, ease = u => 1 - Math.pow(1 - u, 3);
  const COVERS = {
    dipole(c, W, H, tall, lines, u) {
      const DARK = '#260d36', a = W * (tall ? .47 : .455), cx = W / 2, cy = H / 2;
      const M = (p, q) => { const d = Math.cosh(p) + Math.cos(q); return [cx + a * Math.sinh(p) / d, cy + a * Math.sin(q) / d]; };
      const A = new Path2D(), B = new Path2D(), n = 32, dq = TAU / n, p1 = 2.36, rows = 15, eps = 1e-3;
      const turn = 8 * dq * ease(u);            // the field turns a quarter of the way round, back onto itself
      const tube = (P, p0, p1_, k0, k1, np, nq) => {
        let q0 = (k0 - .5) * dq + turn, q1 = (k1 - .5) * dq + turn;
        const s = Math.floor((q0 + Math.PI) / TAU) * TAU; q0 -= s; q1 -= s;
        const lo = Math.max(q0, -Math.PI + eps), hi = Math.min(q1, Math.PI - eps);
        cell(P, M, p0, p1_, lo, hi, np, nq);
        if (q1 > Math.PI) cell(P, M, p0, p1_, -Math.PI + eps, q1 - TAU, np, nq);
      };
      for (let j = 0; j < n; j += 4) {
        tube(A, -p1, p1, j + 1, j + 3, 130, 2); tube(B, -p1, p1, j + 2, j + 4, 130, 2);
        for (let m = 1; m <= rows; m++) for (const s of [-1, 1]) {   // squares crowd in around each wire
          const e0 = p1 + (m - 1) * dq, e1 = p1 + m * dq, x0 = s < 0 ? -e1 : e0, x1 = s < 0 ? -e0 : e1;
          tube(A, x0, x1, j + m + 1, j + m + 3, 2, 8); tube(B, x0, x1, j + m + 2, j + m + 4, 2, 8);
        }
      }
      press(c, A, fountain(c, 0, 0, W, H * .25, ['#fbab1f', '#f05a22', '#e4256e', '#b51c8c']), 0, 0);
      press(c, B, fountain(c, 0, 0, W, 0, ['#7c2d90', '#2d419f', '#0a848b']), 1.3, .9);
      const pm = tall ? 1.72 : 1.97, qm = tall ? 1.1 : .64;
      title(c, M, lines, [-pm, pm, -qm, qm], tall ? [[29, DARK], [21, '#fbab1f'], [13, DARK]] : [[58, DARK], [46, '#e4256e'], [35, '#fbab1f'], [23, DARK]]);
    },

    column(c, W, H, tall, lines, u, t) {
      const DARK = '#20162c', col = tall ? W * .44 : H * .92, x0 = W * .085, base = H - W / 7 + 10;
      const M = tall
        ? (p, q) => [W / 2 + col * Math.cosh(p) * Math.sin(q), base - col * Math.sinh(p) * Math.cos(q)]
        : (p, q) => [x0 + col * Math.sinh(p) * Math.cos(q), H / 2 + col * Math.cosh(p) * Math.sin(q)];
      const A = new Path2D(), B = new Path2D(), dp = tall ? .086 : .064, far = tall ? 2.3 : 1.95, side = Math.PI / 2 - 1e-3;
      const out = 12 * dp * ease(u);            // three wavelengths leave the speakers, then the print settles
      const ring = (P, a, b) => { a = Math.max(a, 0); if (b > a) cell(P, M, a, b, -side, side, 1, 110); };
      for (let p = -8 * dp + (out % (4 * dp)); p < far; p += 4 * dp) { ring(A, p, p + 2 * dp); ring(B, p + dp, p + 3 * dp); }
      const along = inks => tall ? fountain(c, 0, H, 0, 0, inks) : fountain(c, 0, 0, W, 0, inks);
      press(c, A, along(['#f8b62e', '#ee5f25', '#d3274f']), 0, 0);
      press(c, B, along(['#0c807b', '#12789a', '#3d479f']), 1.3, .9);
      if (tall) title(c, (s, v) => M(1.36 - v * 1.12, s), lines, [-.505, .505, 0, 1], [[29, DARK], [21, '#f8b62e'], [13, DARK]]);
      else title(c, M, lines, [.225, 1.32, -.212, .212], [[58, DARK], [46, '#ee5f25'], [35, '#f8b62e'], [23, DARK]]);
      const N = tall ? 7 : 5, D = (tall ? W : H) / N;
      for (let i = 0; i < N; i++) {              // the column: a stack of loudspeakers
        const X = tall ? D * (i + .5) : D / 2, Y = tall ? H - D / 2 : D * (i + .5), kick = u && u < 1 ? .035 * Math.sin(t * 17) * (1 - u) : 0;
        c.fillStyle = DARK; c.fillRect(X - D / 2 - 1, Y - D / 2 - 1, D + 2, D + 2);
        for (const [r, k] of [[.46, '#ee5f25'], [.4, DARK], [.355 + kick, PAPER], [.28 + kick, DARK], [.235 + kick, '#f8b62e'], [.15 + kick, '#0c807b'], [.088 + kick, PAPER]]) {
          c.fillStyle = k; c.beginPath(); c.arc(X, Y, r * D, 0, TAU); c.fill();
        }
      }
    },

    ringing(c, W, H, tall, lines, u, t) {
      const DARK = '#2b0d2e', k = TAU / (W * (tall ? .66 : .44)), d = (tall ? 1.6 : 2.1) / W;
      // at rest this is one frozen snapshot; plucked, the height follows a damped cosine back to it
      const am = (tall ? 40 : 72) * (u ? 1 - 1.9 * Math.exp(-1.25 * t) * Math.sin(7.4 * t) * (1 - u) : 1);
      const M = (p, q) => {
        const e = am * Math.exp(-d * p);
        return [p + .2 * e * Math.sin(k * p + .5) * (2 * q / H - 1), q - e * Math.cos(k * p + .5)];
      };
      const A = new Path2D(), B = new Path2D(), dq = tall ? 13 : 16;
      for (let y = -12 * dq; y < H + 12 * dq; y += 4 * dq) { cell(A, M, -60, W + 60, y, y + 2 * dq, 120, 1); cell(B, M, -60, W + 60, y + dq, y + 3 * dq, 120, 1); }
      press(c, A, fountain(c, 0, 0, W, 0, ['#ee4a2c', '#f59a1c', '#c8bf2a']), 0, 0);
      press(c, B, fountain(c, 0, 0, W, 0, ['#c21f6b', '#6a2c91', '#1f6fb2']), 1.3, .9);
      const box = tall ? [W * .1, W * .9, H * .19, H * .81] : [W * .1, W * .905, H * .185, H * .82];
      title(c, M, lines, box, tall ? [[29, DARK], [21, '#f59a1c'], [13, DARK]] : [[58, DARK], [46, '#c21f6b'], [35, '#f59a1c'], [23, DARK]]);
    }
  };

  function cover(fig) {
    const cv = fig.querySelector('canvas'), draw = COVERS[cv.dataset.cover], c = cv.getContext('2d');
    if (!draw || !c || !LETTERS.A) return;
    const split = s => s.toUpperCase().split('|');
    const wide = split(cv.dataset.lines), narrow = split(cv.dataset.linesTall || cv.dataset.lines);
    let raf = 0, t0 = 0, W = 0, H = 0;
    const LENGTH = 3600;
    const paint = (u, t) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      // the design is drawn at a reference size and scaled, so rings and bands keep their proportions
      const tall = W < 640, k = W / (tall ? 360 : 1180);
      c.setTransform(dpr * k, 0, 0, dpr * k, 0, 0); c.globalCompositeOperation = 'source-over'; c.fillStyle = PAPER; c.fillRect(0, 0, W / k, H / k);
      draw(c, W / k, H / k, tall, tall ? narrow : wide, u, t);
      grain(c, w, h);
    };
    const size = () => { W = cv.clientWidth; H = cv.clientHeight; if (W && H && !raf) paint(0, 0); };
    const frame = now => {
      const u = (now - t0) / LENGTH;
      if (u >= 1) { raf = 0; paint(0, 0); return; }
      paint(Math.max(u, 1e-6), (now - t0) / 1000); raf = requestAnimationFrame(frame);
    };
    const play = () => { if (calm.matches) return; t0 = performance.now(); if (!raf) raf = requestAnimationFrame(frame); };
    size(); fig.classList.add('is-printed');
    new ResizeObserver(size).observe(cv);
    cv.addEventListener('click', play);
    const b = document.querySelector('.cover-play'); if (b) b.addEventListener('click', play);
  }

  /* ---- badges: the squares around a charged wire, seen up close ---- */
  const INKS = [['#f05a22', '#7c2d90', '#260d36'], ['#e4256e', '#0a848b', '#260d36'], ['#fbab1f', '#2d419f', '#2b0d2e'], ['#ee5f25', '#0c807b', '#20162c'], ['#b51c8c', '#d99a12', '#2b0d2e'], ['#2d419f', '#ee4a2c', '#20162c']];
  function badge(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), px = Math.round((cv.clientWidth || 64) * dpr);
    cv.width = cv.height = px;
    const c = cv.getContext('2d'), seed = +(cv.dataset.seed || 1), n = Math.max(3, Math.round((+(cv.dataset.fold || 10)) / 2.5)) * 4;
    const [a, b, dark] = INKS[seed % INKS.length], step = TAU / n, turn = seed % 2 ? 1 : -1, R = px / 2;
    c.translate(R, R); c.fillStyle = PAPER; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
    const ink = [null, a, dark, b];
    for (let m = 0; ; m++) {
      const r1 = R * Math.exp(-m * step), r0 = R * Math.exp(-(m + 1) * step);
      if (r1 < px * .075) break;
      for (let k = 0; k < n; k++) {
        const f = ink[(((k + turn * m) % 4) + 4) % 4]; if (!f) continue;
        c.fillStyle = f; c.beginPath(); c.arc(0, 0, r1 + .3, k * step - .004, (k + 1) * step + .004); c.arc(0, 0, r0, (k + 1) * step + .004, k * step - .004, true); c.closePath(); c.fill();
      }
    }
    c.fillStyle = dark; c.beginPath(); c.arc(0, 0, px * .085, 0, TAU); c.fill();
  }

  document.querySelectorAll('.cover').forEach(cover);
  document.querySelectorAll('canvas.medallion').forEach(badge);
})();
