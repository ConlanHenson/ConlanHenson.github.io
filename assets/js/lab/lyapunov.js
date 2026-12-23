/* Lesson 3 simulation: a Lyapunov function drawn as a bowl.
   Left: the bowl from above (contour rings), shaded by the sign of V-dot, with the certified region.
   Right: the same bowl in 3D with marbles rolling on it, and each marble's height V over time. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('lya-map')) return;

  const G = 4, TAU = 2 * Math.PI, A = [-1, 4, -1, -1];   // the linear system: eigenvalues −1 ± 2i
  const st = { sys: 'pend', b: 0.4, s: 1, tilt: 0 };
  let P = [1, 0, 1];                                   // the quadratic bowl x'Px as [p11, p12, p22]
  function setP() {
    const t = st.tilt * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), k = st.s;
    P = [c * c + k * s * s, c * s * (1 - k), s * s + k * c * c];
  }
  const Mq = () => { const [p, q, r] = P, [a, b, c, d] = A; return [2 * (a * p + c * q), a * q + c * r + p * b + q * d, 2 * (b * q + d * r)]; };
  // Solve A'P + PA = -I for the symmetric P = [[p, q], [q, r]] (three linear equations).
  function solveLyap() {
    const [a, b, c, d] = A;
    const m = [[2 * a, 2 * c, 0, -1], [b, a + d, c, 0], [0, 2 * b, 2 * d, -1]];
    for (let i = 0; i < 3; i++) {
      let piv = i; for (let r = i + 1; r < 3; r++) if (Math.abs(m[r][i]) > Math.abs(m[piv][i])) piv = r;
      [m[i], m[piv]] = [m[piv], m[i]];
      for (let r = 0; r < 3; r++) if (r !== i) { const f = m[r][i] / m[i][i]; for (let k = i; k < 4; k++) m[r][k] -= f * m[i][k]; }
    }
    return [m[0][3] / m[0][0], m[1][3] / m[1][1], m[2][3] / m[2][2]];
  }
  // Stretch and tilt that reproduce a given P (up to scale, which doesn't change V-dot's sign).
  function shapeOf(p) {
    const [a, q, r] = p, mid = (a + r) / 2, rad = Math.hypot((a - r) / 2, q);
    return { s: (mid - rad) / (mid + rad), tilt: 0.5 * Math.atan2(2 * q, a - r) * 180 / Math.PI };
  }

  const SYS = {
    pend: {
      hx: 4.4, hy: 5, vcap: 12, wrap: true,
      f: (x, y) => [y, -G * Math.sin(x) - st.b * y],
      V: (x, y) => 0.5 * y * y + G * (1 - Math.cos(x)),
      D: (x, y) => -st.b * y * y,
    },
    calm: {
      hx: 2, hy: 2, vcap: 4,
      f: (x, y) => [y - x * x * x, -x - y * y * y],
      V: (x, y) => x * x + y * y,
      D: (x, y) => -2 * (x ** 4 + y ** 4),
    },
    wild: {
      hx: 2, hy: 2, vcap: 4,
      f: (x, y) => [y + x * x * x, -x + y * y * y],
      V: (x, y) => x * x + y * y,
      D: (x, y) => 2 * (x ** 4 + y ** 4),
    },
    lin: {
      hx: 2, hy: 2, vcap: 0,
      f: (x, y) => [A[0] * x + A[1] * y, A[2] * x + A[3] * y],
      V: (x, y) => P[0] * x * x + 2 * P[1] * x * y + P[2] * y * y,
      D: (x, y) => { const m = Mq(); return m[0] * x * x + 2 * m[1] * x * y + m[2] * y * y; },
    },
  };
  const S = () => SYS[st.sys];

  // ---- The grid: V and V-dot at cell centres, the tint image, and the certified level ----------
  const NX = 150, NY = 110, N = NX * NY;
  const Vg = new Float64Array(N), Dg = new Float64Array(N), inside = new Uint8Array(N);
  let cStar = 0, tint = null, vcap = 1;
  const cellX = i => -S().hx + (i + 0.5) * 2 * S().hx / NX, cellY = j => -S().hy + (j + 0.5) * 2 * S().hy / NY;

  function compute() {
    const sys = S();
    let dmax = 0, vmax = 0;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = cellX(i), y = cellY(j), k = j * NX + i;
      Vg[k] = sys.V(x, y); Dg[k] = sys.D(x, y);
      dmax = Math.max(dmax, Math.abs(Dg[k])); vmax = Math.max(vmax, Vg[k]);
    }
    vcap = sys.vcap || 0.55 * vmax;
    // The tint: blue where the motion goes downhill on this bowl, red where it climbs.
    const C = L.col(), img = new ImageData(NX, NY), hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const blue = hex(C.stable), red = hex(C.unstable), tiny = 1e-9 * dmax;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const k = j * NX + i, o = ((NY - 1 - j) * NX + i) * 4, d = Dg[k];
      if (Math.abs(d) <= tiny) continue;
      const c = d < 0 ? blue : red;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = d < 0 ? 34 : 58;
    }
    tint = document.createElement('canvas'); tint.width = NX; tint.height = NY; tint.getContext('2d').putImageData(img, 0, 0);
    // Certified level: grow the region {V < c} outward from the target, lowest V first, until it
    // touches a cell where the motion climbs (V-dot > 0) or the edge of the picture.
    inside.fill(0);
    const key = new Float64Array(N).fill(Infinity), heap = [];
    const push = (kk, idx) => { heap.push([kk, idx]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    let start = 0, best = Infinity;
    for (const j of [NY / 2 - 1, NY / 2]) for (const i of [NX / 2 - 1, NX / 2]) { const k = j * NX + i; if (Vg[k] < best) { best = Vg[k]; start = k; } }
    push(Vg[start], start);
    cStar = Infinity;
    const done = new Uint8Array(N);
    while (heap.length) {
      const [kk, idx] = pop();
      if (done[idx]) continue;
      done[idx] = 1; key[idx] = kk;
      const i = idx % NX, j = (idx - i) / NX;
      if (Dg[idx] > 0 || i === 0 || j === 0 || i === NX - 1 || j === NY - 1) { cStar = kk; break; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di, nj = j + dj, n = nj * NX + ni;
        if (!done[n]) push(Math.max(kk, Vg[n]), n);
      }
    }
    for (let k = 0; k < N; k++) if (done[k] && key[k] < cStar) inside[k] = 1;
  }
  const linWorks = () => { const m = Mq(); return m[0] < 0 && m[0] * m[2] - m[1] * m[1] > 0; };
  const certifiedNone = () => st.sys === 'wild' || (st.sys === 'lin' ? !linWorks() : cStar < 1e-3 * vcap);

  // ---- Marching squares for the rings -----------------------------------------------------------
  const SEG = [[], [[3, 0]], [[0, 1]], [[3, 1]], [[1, 2]], [[3, 2], [0, 1]], [[0, 2]], [[3, 2]], [[2, 3]], [[0, 2]], [[3, 0], [1, 2]], [[1, 2]], [[1, 3]], [[0, 1]], [[3, 0]], []];
  function ring(ctx, F, level, onlyInside) {
    ctx.beginPath();
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i, b = a + 1, c = a + NX + 1, d = a + NX;
      if (onlyInside && !(inside[a] || inside[b] || inside[c] || inside[d])) continue;
      const va = Vg[a], vb = Vg[b], vc = Vg[c], vd = Vg[d];
      const code = (va > level) | (vb > level) << 1 | (vc > level) << 2 | (vd > level) << 3;
      if (code === 0 || code === 15) continue;
      const x0 = cellX(i), x1 = cellX(i + 1), y0 = cellY(j), y1 = cellY(j + 1);
      const pt = e => {
        if (e === 0) return [x0 + (x1 - x0) * (level - va) / (vb - va), y0];
        if (e === 1) return [x1, y0 + (y1 - y0) * (level - vb) / (vc - vb)];
        if (e === 2) return [x1 + (x0 - x1) * (level - vc) / (vd - vc), y1];
        return [x0, y1 + (y0 - y1) * (level - vd) / (va - vd)];
      };
      for (const [e1, e2] of SEG[code]) { const p = pt(e1), q = pt(e2); ctx.moveTo(F.X(p[0]), F.Y(p[1])); ctx.lineTo(F.X(q[0]), F.Y(q[1])); }
    }
    ctx.stroke();
  }

  // ---- Marbles ------------------------------------------------------------------------------
  const marbles = [];
  function drop(x, y) {
    marbles.push({ p: [x, y], path: [[x, y]], vs: [S().V(x, y)], t: 0, done: false });
    if (marbles.length > 5) marbles.shift();
    anim.start();
  }
  function stepMarbles(dt) {
    const sys = S();
    let alive = false;
    for (const m of marbles) {
      if (m.done) continue;
      alive = true;
      const sub = 6, h = dt / sub;
      for (let s = 0; s < sub; s++) {
        m.p = L.rk4(q => sys.f(q[0], q[1]), m.p, h);
        if (sys.wrap && Math.abs(m.p[0]) > sys.hx) { m.p[0] -= Math.sign(m.p[0]) * TAU; m.path.push(null); }
      }
      m.t += dt;
      m.path.push(m.p.slice()); m.vs.push(sys.V(m.p[0], m.p[1]));
      if (m.t > 14 || Math.abs(m.p[0]) > 3 * sys.hx || Math.abs(m.p[1]) > 3 * sys.hy || !isFinite(m.p[0])) m.done = true;
    }
    return alive;
  }

  // ---- Drawing: the map ---------------------------------------------------------------------
  const cmap = L.canvas($('lya-map')), cbowl = L.canvas($('lya-bowl')), cvt = L.canvas($('lya-vt'));
  let FM = null, streaks = null, streakKey = '';
  function buildStreaks(F) {
    const c = cmap, C = L.col(), sys = S();
    streaks = document.createElement('canvas'); streaks.width = c.el.width; streaks.height = c.el.height;
    const ctx = streaks.getContext('2d'); ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    const rng = L.rng(11), cols = Math.max(10, Math.round(c.w / 32)), rows = Math.max(8, Math.round(c.h / 30));
    ctx.strokeStyle = L.alpha(C.mute, 0.45); ctx.fillStyle = L.alpha(C.mute, 0.6); ctx.lineWidth = 1.1; ctx.lineCap = 'round';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      let x = [-sys.hx + 2 * sys.hx * (i + 0.2 + 0.6 * rng()) / cols, -sys.hy + 2 * sys.hy * (j + 0.2 + 0.6 * rng()) / rows];
      const v = sys.f(x[0], x[1]), sp = Math.hypot(v[0] * F.sx, v[1] * F.sy);
      const dt = 15 / Math.max(sp, 1e-6) / 10;               // about 15 px long whatever the speed
      ctx.beginPath(); ctx.moveTo(F.X(x[0]), F.Y(x[1]));
      for (let s = 0; s < 10; s++) { x = L.rk4(q => sys.f(q[0], q[1]), x, dt); ctx.lineTo(F.X(x[0]), F.Y(x[1])); }
      ctx.stroke(); ctx.beginPath(); ctx.arc(F.X(x[0]), F.Y(x[1]), 1.5, 0, 7); ctx.fill();
    }
  }
  function drawMap() {
    const c = cmap, ctx = c.ctx, C = L.col(), sys = S();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = (FM = L.frame(c, [-sys.hx, sys.hx], [-sys.hy, sys.hy], { l: 8, r: 8, t: 30, b: 8 }));
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(tint, F.L, F.T, F.R - F.L, F.B - F.T); ctx.restore();
    const k = `${st.sys}|${st.b}|${c.el.width}x${c.el.height}|${C.mute}`;
    if (k !== streakKey) { buildStreaks(F); streakKey = k; }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(streaks, 0, 0); ctx.restore();
    // rings at evenly spaced heights, then the certified ring in the accent colour
    ctx.strokeStyle = L.alpha(C.ink, 0.28); ctx.lineWidth = 1;
    for (let n = 1; n <= 7; n++) ring(ctx, F, vcap * Math.pow(n / 7.5, 1.6), false);
    if (!certifiedNone() && isFinite(cStar)) { ctx.strokeStyle = C.acc; ctx.lineWidth = 2.6; ring(ctx, F, cStar * 0.999, true); }
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(F.L, F.Y(0)); ctx.lineTo(F.R, F.Y(0)); ctx.moveTo(F.X(0), F.T); ctx.lineTo(F.X(0), F.B); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(F.X(0), F.Y(0), 4, 0, 7); ctx.fill();
    const names = st.sys === 'pend' ? ['θ →', 'ω ↑'] : ['x →', 'y ↑'];
    L.label(ctx, names[0], F.R - 6, F.Y(0) - 12, { align: 'right', font: L.mathFont(14), color: C.mute });
    L.label(ctx, names[1], F.X(0) + 8, F.T + 10, { font: L.mathFont(14), color: C.mute });
    // marbles
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    marbles.forEach((m, n) => {
      const last = n === marbles.length - 1;
      ctx.strokeStyle = L.alpha(C.ink, last ? 0.95 : 0.55); ctx.lineWidth = last ? 2.2 : 1.6;
      ctx.beginPath(); let pen = false;
      for (const q of m.path) { if (!q) { pen = false; continue; } if (pen) ctx.lineTo(F.X(q[0]), F.Y(q[1])); else { ctx.moveTo(F.X(q[0]), F.Y(q[1])); pen = true; } }
      ctx.stroke();
      const q = m.p; ctx.fillStyle = C.ink; ctx.strokeStyle = C.panel; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(F.X(q[0]), F.Y(q[1]), 5.5, 0, 7); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }

  // ---- Drawing: the bowl in 3D (painter's algorithm on a shaded mesh) --------------------------------
  let az = -0.62, bowlImg = null, bowlKey = '', proj = null;
  const EL = 0.62, MESH = 36, HZ = 0.6;
  function zOf(V) { return HZ * Math.min(V, vcap) / vcap; }
  function makeProj(c) {
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(EL), se = Math.sin(EL);
    const raw = (u, v, z) => { const x1 = u * ca - v * sa, y1 = u * sa + v * ca; return [x1, z * ce + y1 * se, y1 * ce - z * se]; };
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const u of [-1, 1]) for (const v of [-1, 1]) for (const z of [0, HZ]) { const p = raw(u, v, z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const padT = 34, pad = 12, s = Math.min((c.w - 2 * pad) / (x1 - x0), (c.h - padT - pad) / (y1 - y0));
    const cx = c.w / 2 - s * (x0 + x1) / 2, cy = padT + (c.h - padT - pad) / 2 + s * (y0 + y1) / 2;
    return (u, v, z) => { const p = raw(u, v, z); return [cx + s * p[0], cy - s * p[1], p[2]]; };
  }
  function renderBowl() {
    const c = cbowl, sys = S(), C = L.col();
    bowlImg = document.createElement('canvas'); bowlImg.width = c.el.width; bowlImg.height = c.el.height;
    const ctx = bowlImg.getContext('2d'); ctx.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    proj = makeProj(c);
    const n = MESH, verts = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = -1 + 2 * i / n, v = -1 + 2 * j / n, x = u * sys.hx, y = v * sys.hy, V = sys.V(x, y);
      verts.push({ u, v, z: zOf(V), up: sys.D(x, y) > 0, s: proj(u, v, zOf(V)) });
    }
    const quads = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = verts[j * (n + 1) + i], b = verts[j * (n + 1) + i + 1], cc = verts[(j + 1) * (n + 1) + i + 1], d = verts[(j + 1) * (n + 1) + i];
      const depth = (a.s[2] + b.s[2] + cc.s[2] + d.s[2]) / 4, z = (a.z + b.z + cc.z + d.z) / 4;
      // facet normal for simple shading
      const e1 = [b.u - a.u, b.v - a.v, b.z - a.z], e2 = [d.u - a.u, d.v - a.v, d.z - a.z];
      const nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], nl = Math.hypot(nx, ny, nz) || 1;
      const lit = Math.max(0, (-0.35 * nx - 0.45 * ny + 0.82 * nz) / nl);
      quads.push({ pts: [a.s, b.s, cc.s, d.s], depth, z, lit, up: a.up && b.up && cc.up && d.up });
    }
    quads.sort((p, q) => q.depth - p.depth);
    const lo = [27, 100, 190], hi = [204, 227, 253], red = [236, 70, 71];
    for (const q of quads) {
      const h = q.z / HZ, sh = 0.62 + 0.38 * q.lit;
      let col = lo.map((x, k) => x + (hi[k] - x) * h);
      if (q.up) col = col.map((x, k) => x * 0.35 + red[k] * 0.65);
      ctx.fillStyle = `rgb(${col.map(x => Math.round(x * sh)).join(',')})`;
      ctx.beginPath(); q.pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 0.6; ctx.stroke();
    }
    // the certified ring, lifted onto the surface
    if (!certifiedNone() && isFinite(cStar)) {
      ctx.strokeStyle = C.acc; ctx.lineWidth = 2.4;
      const F = { X: x => x, Y: y => y };
      const toS = (x, y) => proj(x / sys.hx, y / sys.hy, zOf(cStar) + 0.004);
      // reuse the marching-squares segments in math space, then project
      const segs = [];
      const fake = { beginPath() {}, stroke() {}, moveTo(x, y) { segs.push([[x, y]]); }, lineTo(x, y) { segs[segs.length - 1].push([x, y]); } };
      ring(fake, F, cStar * 0.999, true);
      ctx.beginPath();
      for (const [p, q] of segs) { const a = toS(p[0], p[1]), b = toS(q[0], q[1]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
    }
    L.label(ctx, 'drag to turn', c.w - 10, c.h - 10, { align: 'right', size: 11.5, color: C.mute });
  }
  function drawBowl() {
    const c = cbowl, ctx = c.ctx, sys = S(), C = L.col();
    const k = `${st.sys}|${st.b}|${P.join()}|${az}|${c.el.width}x${c.el.height}|${C.acc}|${cStar}`;
    if (k !== bowlKey) { renderBowl(); bowlKey = k; }
    ctx.clearRect(0, 0, c.w, c.h);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bowlImg, 0, 0); ctx.restore();
    const on = (x, y) => proj(L.clamp(x / sys.hx, -1, 1), L.clamp(y / sys.hy, -1, 1), zOf(sys.V(x, y)) + 0.01);
    marbles.forEach((m, n) => {
      const last = n === marbles.length - 1;
      ctx.strokeStyle = last ? '#141218' : 'rgba(20,18,24,0.55)'; ctx.lineWidth = last ? 2 : 1.4;
      ctx.beginPath(); let pen = false;
      for (const q of m.path) {
        if (!q || Math.abs(q[0]) > sys.hx || Math.abs(q[1]) > sys.hy) { pen = false; continue; }
        const s = on(q[0], q[1]); if (pen) ctx.lineTo(s[0], s[1]); else { ctx.moveTo(s[0], s[1]); pen = true; }
      }
      ctx.stroke();
      if (Math.abs(m.p[0]) <= sys.hx && Math.abs(m.p[1]) <= sys.hy) {
        const s = on(m.p[0], m.p[1]), g = ctx.createRadialGradient(s[0] - 2, s[1] - 3, 1, s[0], s[1], 8);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#d9d6de'); g.addColorStop(1, '#2a2730');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1], 7, 0, 7); ctx.fill();
      }
    });
  }

  // ---- Drawing: V over time ---------------------------------------------------------------------
  function drawVt() {
    const c = cvt, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    let top = 0; for (const m of marbles) top = Math.max(top, m.vs[0]);
    top = Math.max(top * 1.15, 0.2 * vcap);
    const F = L.frame(c, [0, 14], [0, top], { l: 34, r: 12, t: 32, b: 24 });
    L.grid(ctx, F, 2, null);
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(F.L, F.B); ctx.lineTo(F.R, F.B); ctx.stroke();
    L.ticks(ctx, F, { dx: 2, clearR: 62 });
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillText('time (s)', F.R, F.B + 5);
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T - 2, F.R - F.L, F.B - F.T + 4); ctx.clip();
    marbles.forEach((m, n) => {
      const last = n === marbles.length - 1, dt = m.vs.length > 1 ? m.t / (m.vs.length - 1) : 0;
      ctx.strokeStyle = L.alpha(C.ink, last ? 0.95 : 0.45); ctx.lineWidth = last ? 2.2 : 1.5;
      ctx.beginPath(); m.vs.forEach((v, i) => (i ? ctx.lineTo(F.X(i * dt), F.Y(v)) : ctx.moveTo(F.X(0), F.Y(v)))); ctx.stroke();
    });
    ctx.restore();
    // Say what the curves actually did: did any marble's height ever rise?
    let rose = false;
    for (const m of marbles) for (let i = 1; i < m.vs.length; i++) if (m.vs[i] > m.vs[i - 1] + 1e-4 * (m.vs[0] + 1e-9)) { rose = true; break; }
    const note = !marbles.length ? null
      : st.sys === 'pend' && st.b === 0 ? 'flat: energy is conserved'
      : rose ? (st.sys === 'wild' ? 'climbing!' : 'rises at times on this bowl')
      : 'only ever goes down';
    if (!note) L.label(ctx, 'drop a marble on the map', (F.L + F.R) / 2, (F.T + F.B) / 2, { align: 'center', color: C.mute, size: 12.5 });
    else L.label(ctx, note, F.R - 6, F.T + 10, { align: 'right', color: rose ? C.unstable : C.ink, size: 12, weight: 600 });
  }

  // ---- Words ------------------------------------------------------------------------------------
  const n2 = x => L.fmt(x, 2);
  function words() {
    const sys = st.sys;
    let f, V, D, cert, v;
    if (sys === 'pend') {
      f = `<var>θ̇</var> = <var>ω</var>, &nbsp;<var>ω̇</var> = −4 sin <var>θ</var> − ${n2(st.b)}<var>ω</var>`;
      V = '½<var>ω</var>² + 4(1 − cos <var>θ</var>), the energy';
      D = st.b > 0 ? `−${n2(st.b)}<var>ω</var>² ≤ 0` : '0 everywhere';
      cert = st.b > 0 ? `every start with <var>V</var> &lt; ${L.fmt(cStar, 2)} (the heavy ring)` : 'stays on its own ring, never settles';
      v = st.b > 0
        ? '<b>Proven: inside the ring, it ends hanging still.</b> Energy can only drain. <var>V̇</var> is zero only at the instants the pendulum is stopped, and it can only stay stopped at a balance point, so it must end at the bottom (LaSalle).'
        : '<b>Stable, but it never settles.</b> With no friction, energy is conserved: each marble circles on its own ring forever.';
    } else if (sys === 'calm' || sys === 'wild') {
      f = sys === 'calm' ? '<var>ẋ</var> = <var>y</var> − <var>x</var>³, &nbsp;<var>ẏ</var> = −<var>x</var> − <var>y</var>³' : '<var>ẋ</var> = <var>y</var> + <var>x</var>³, &nbsp;<var>ẏ</var> = −<var>x</var> + <var>y</var>³';
      V = '<var>x</var>² + <var>y</var>²';
      D = sys === 'calm' ? '−2(<var>x</var>⁴ + <var>y</var>⁴) &lt; 0' : '+2(<var>x</var>⁴ + <var>y</var>⁴) &gt; 0';
      cert = sys === 'calm' ? 'every start, anywhere: the walls rise forever' : 'none';
      v = sys === 'calm'
        ? '<b>Proven: it settles from every start.</b> The Jacobian at the origin is a pure rotation, a tie, yet the bowl decides it. It settles slowly, because near the center the pull is cubic.'
        : '<b>Proven unstable.</b> Every marble climbs the bowl and flies off. Same Jacobian as the calm twin, opposite fate.';
    } else {
      const m = Mq(), ok = linWorks();
      f = '<var>ẋ</var> = −<var>x</var> + 4<var>y</var>, &nbsp;<var>ẏ</var> = −<var>x</var> − <var>y</var> &nbsp;(eigenvalues −1 ± 2<var>i</var>)';
      V = `${n2(P[0])}<var>x</var>² ${P[1] < 0 ? '−' : '+'} ${n2(Math.abs(2 * P[1]))}<var>xy</var> + ${n2(P[2])}<var>y</var>²`;
      D = `${L.fmt(m[0], 2)}<var>x</var>² ${m[1] < 0 ? '−' : '+'} ${n2(Math.abs(2 * m[1]))}<var>xy</var> ${m[2] < 0 ? '−' : '+'} ${n2(Math.abs(m[2]))}<var>y</var>²`;
      cert = ok ? 'every start, anywhere' : 'none: uphill wedges touch the center';
      v = ok
        ? '<b>This bowl works.</b> <var>V̇</var> is negative in every direction, so the system is proven stable from every start.'
        : '<b>This bowl fails, and proves nothing.</b> The system is stable (eigenvalues −1 ± 2<var>i</var>); the bowl is just the wrong shape. Stretch and tilt it, or press Solve.';
    }
    $('lya-f').innerHTML = f; $('lya-V').innerHTML = V; $('lya-dV').innerHTML = D; $('lya-cert').innerHTML = cert; $('lya-verdict').innerHTML = v;
  }

  // ---- Wiring -----------------------------------------------------------------------------------
  function redraw() { drawMap(); drawBowl(); drawVt(); }
  function rebuild() {
    setP(); compute(); words();
    // Re-measure the marbles' paths on the current bowl: same paths, new heights.
    for (const m of marbles) m.vs = m.path.filter(Boolean).map(q => S().V(q[0], q[1]));
    redraw();
  }
  cmap.draw = drawMap; cbowl.draw = drawBowl; cvt.draw = drawVt;
  L.onTheme(() => { streakKey = ''; bowlKey = ''; compute(); redraw(); });

  const anim = L.loop($('lya-map'), dt => { const alive = stepMarbles(dt); redraw(); return alive; });
  let walk = null, cancelTween = null;
  const stretchOf = u => Math.pow(8, 2 * u - 1), uOf = s => (Math.log(s) / Math.log(8) + 1) / 2;
  const ss = L.slider('lya-s', u => '×' + L.fmt(stretchOf(u), 2), u => { if (walk) walk.pause(); st.s = stretchOf(u); rebuild(); });
  const stl = L.slider('lya-t', t => Math.round(t) + '°', t => { if (walk) walk.pause(); st.tilt = t; rebuild(); });
  const sb = L.slider('lya-b', b => L.fmt(b, 2), b => { if (walk) walk.pause(); st.b = b; marbles.length = 0; rebuild(); });
  const seg = L.seg($('lya-sys'), v => { if (walk) walk.pause(); pick(v); });
  function pick(v) {
    st.sys = v; marbles.length = 0;
    $('lya-ctrl-pend').hidden = v !== 'pend';
    $('lya-ctrl-lin').hidden = v !== 'lin';
    $('lya-solve').hidden = v !== 'lin';
    rebuild();
  }
  $('lya-clear').addEventListener('click', () => { marbles.length = 0; redraw(); });
  $('lya-solve').addEventListener('click', () => { if (walk) walk.pause(); solveTo(); });
  function solveTo(done) {
    const target = shapeOf(solveLyap());
    if (cancelTween) cancelTween();
    cancelTween = L.tween({ s: Math.log(st.s), tilt: st.tilt }, { s: Math.log(target.s), tilt: target.tilt }, 1200, o => {
      st.s = Math.exp(o.s); st.tilt = o.tilt; ss.set(uOf(st.s)); stl.set(st.tilt); rebuild();
    }, () => { cancelTween = null; if (done) done(); });
  }
  L.drag(cmap, {
    pick: p => { if (FM && FM.inside(p.x, p.y)) { if (walk) walk.pause(); drop(FM.ix(p.x), FM.iy(p.y)); } return null; },
  });
  L.drag(cbowl, {
    pick: p => ({ x: p.x, az: az }),
    move: (h, p) => { az = h.az + (p.x - h.x) * 0.012; drawBowl(); },
  });

  function scene(sys, opts, drops) {
    if (cancelTween) { cancelTween(); cancelTween = null; }
    seg.pick(sys, false);
    if (opts.b != null) { st.b = opts.b; sb.set(st.b); }
    if (opts.s != null) { st.s = opts.s; st.tilt = opts.tilt || 0; ss.set(uOf(st.s)); stl.set(st.tilt); }
    pick(sys);
    (drops || []).forEach(d => drop(d[0], d[1]));
  }
  walk = L.walk($('lya-walk'), {
    marble: () => scene('pend', { b: 0.4 }, [[2.3, 1.2]]),
    ring: () => scene('pend', { b: 0.4 }, [[2.8, 0], [-2.6, 1.0]]),
    outside: () => scene('pend', { b: 0.4 }, [[-4.2, 3.6]]),
    nofriction: () => scene('pend', { b: 0 }, [[1.5, 1.0], [0.5, 2.6]]),
    calm: () => scene('calm', {}, [[1.6, 0.8], [-1.2, -1.4]]),
    wild: () => scene('wild', {}, [[0.5, 0.3], [-0.3, -0.6]]),
    fail: () => scene('lin', { s: 1, tilt: 0 }, [[1.5, 1.2], [-1.6, -0.9]]),
    solve: () => { if (st.sys !== 'lin') scene('lin', { s: 1, tilt: 0 }, [[1.5, 1.2], [-1.6, -0.9]]); solveTo(); },
  }, 9000);

  rebuild();
  drop(2.3, 1.2);
})();
