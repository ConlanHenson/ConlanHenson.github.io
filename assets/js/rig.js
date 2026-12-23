/* The Rig and the Wall of Sound: five simulations, three of them audible.
   1 pickup + cable + buffer   2 the in-guitar effects loop   3 intermodulation in a shared amp
   4 a column of speakers (line array)   5 the PA-cancelling vocal microphones
   Sound is synthesized here in plain JavaScript (a plucked-string model) and only plays on a button press. */
(function () {
  'use strict';
  const L = window.Lab, $ = id => document.getElementById(id);
  if (!L || !$('pk-bode')) return;
  const FS = 44100, TAU = 2 * Math.PI;
  const TIE = ['#e4256e', '#f05a22', '#fbab1f', '#9db32b', '#0f938b', '#2f62b0', '#7c2d90'];   // the cover's inks, in order
  const tieGrad = (ctx, x0, x1, alpha) => { const g = ctx.createLinearGradient(x0, 0, x1, 0); TIE.forEach((c, i) => g.addColorStop(i / (TIE.length - 1), L.alpha(c, alpha))); return g; };
  const dB = x => 20 * Math.log10(Math.max(x, 1e-9));
  const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const isDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const fmtHz = f => f >= 1000 ? `${L.fmt(f / 1000, f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`;

  // ---------------------------------------------------------------------------------------- audio
  let ac = null, now = null;
  function audio() {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function stop() { if (!now) return; try { now.src.stop(); } catch (e) { /* already stopped */ } now.btn.classList.remove('is-playing'); now = null; }
  // Plays clips back to back. With fixed set, keeps their true relative loudness; otherwise normalizes the peak.
  function play(clips, btn, fixed) {
    const a = audio(); if (!a) return;
    if (now && now.btn === btn) { stop(); return; }
    stop();
    const gap = Math.round(0.4 * FS), len = clips.reduce((s, c) => s + c.length, 0) + gap * (clips.length - 1);
    const buf = a.createBuffer(1, len, FS), d = buf.getChannelData(0);
    let o = 0; clips.forEach(c => { d.set(c, o); o += c.length + gap; });
    let pk = 0; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(d[i]));
    const k = fixed ? Math.min(fixed, 0.95 / Math.max(pk, 1e-9)) : 0.8 / Math.max(pk, 1e-9);
    for (let i = 0; i < len; i++) d[i] *= k;
    const src = a.createBufferSource(); src.buffer = buf; src.connect(a.destination); src.start();
    now = { src, btn }; btn.classList.add('is-playing');
    src.onended = () => { if (now && now.src === src) stop(); };
  }
  // A strummed E major chord from a Karplus-Strong plucked-string model, peak-normalized to 1.
  let strumCache = null;
  function strum() {
    if (strumCache) return strumCache;
    const dur = 2.4, N = Math.round(dur * FS), out = new Float32Array(N), r = L.rng(1979);
    [82.41, 123.47, 164.81, 207.65, 246.94, 329.63].forEach((f, i) => {
      const t0 = Math.round((0.01 + i * 0.016) * FS), p = Math.max(2, Math.round(FS / f)), ring = new Float32Array(p);
      for (let k = 0; k < p; k++) ring[k] = r() * 2 - 1;
      let j = 0;
      for (let n = t0; n < N; n++) { const a = ring[j], b = ring[(j + 1) % p]; ring[j] = 0.9968 * 0.5 * (a + b); out[n] += a; j = (j + 1) % p; }
    });
    let pk = 0; for (let n = 0; n < N; n++) pk = Math.max(pk, Math.abs(out[n]));
    for (let n = 0; n < N; n++) out[n] /= pk;
    return (strumCache = out);
  }
  // Second-order low-pass from its analog prototype b0 / (A s^2 + B s + 1), by the bilinear transform
  // pre-warped at the resonance so the peak lands at the right frequency.
  function biquad(b0, A, B) {
    const w0 = 1 / Math.sqrt(A), K = w0 / Math.tan(Math.min(w0 / (2 * FS), 1.5));
    const a0 = A * K * K + B * K + 1;
    return { b0: b0 / a0, b1: 2 * b0 / a0, b2: b0 / a0, a1: (2 - 2 * A * K * K) / a0, a2: (A * K * K - B * K + 1) / a0 };
  }
  function runBiquad(x, c) {
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let n = 0; n < x.length; n++) { const v = c.b0 * x[n] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2; x2 = x1; x1 = x[n]; y2 = y1; y1 = v; y[n] = v; }
    return y;
  }

  // ----------------------------------------------------------------- 1. pickup, cable and buffer
  const PICKUPS = { single: { L: 2.6, R: 6500, C: 110e-12, name: 'single coil' }, hum: { L: 4.4, R: 8500, C: 150e-12, name: 'humbucker' } };
  const pk = { type: 'single', len: 60, buf: false };
  function pkModel(s) {
    const p = PICKUPS[s.type];
    const C = p.C + (s.buf ? 60e-12 : 30e-12 * s.len);                     // coil + wiring (+ cable when passive)
    const RL = s.buf ? 1 / (1 / 500e3 + 1 / 1e6) : 1 / (1 / 500e3 + 1 / 500e3 + 1 / 1e6);
    // V_out / V_coil = RL / (L RL C s^2 + (L + R RL C) s + R + RL)
    const d0 = p.R + RL, A = p.L * RL * C / d0, B = (p.L + p.R * RL * C) / d0, b0 = RL / d0;
    const mag = f => { const w = TAU * f; return b0 / Math.hypot(1 - A * w * w, B * w); };
    let fPk = 0, mPk = 0;
    for (let i = 0; i <= 400; i++) { const f = 50 * Math.pow(400, i / 400), m = mag(f); if (m > mPk) { mPk = m; fPk = f; } }
    return { A, B, b0, C, mag, fPk, peak: dB(mPk / b0), zeta: B / (2 * Math.sqrt(A)), f0: 1 / (TAU * Math.sqrt(A)) };
  }
  const cBode = L.canvas($('pk-bode'));
  function drawBode() {
    const c = cBode, ctx = c.ctx, C = L.col(), m = pkModel(pk), other = pkModel(Object.assign({}, pk, { buf: !pk.buf }));
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [Math.log10(50), Math.log10(20000)], [-30, 15], { l: 60, r: 14, t: 34, b: 30 });
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (const f of [100, 200, 500, 1000, 2000, 5000, 10000, 20000]) { const x = Math.round(F.X(Math.log10(f))) + .5; ctx.moveTo(x, F.T); ctx.lineTo(x, F.B); }
    for (let y = -30; y <= 15; y += 10) { const py = Math.round(F.Y(y)) + .5; ctx.moveTo(F.L, py); ctx.lineTo(F.R, py); }
    ctx.stroke();
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const [f, s] of [[100, '100'], [1000, '1k'], [10000, '10k']]) ctx.fillText(s + ' Hz', F.X(Math.log10(f)), F.B + 6);
    L.ticks(ctx, F, { dy: 10, fy: v => (v > 0 ? '+' : '') + L.fmtTick(v) + ' dB' });
    const curve = (mod, fill, stroke, dash, w) => {
      ctx.beginPath();
      for (let i = 0; i <= 300; i++) { const lf = F.x0 + (F.x1 - F.x0) * i / 300, y = L.clamp(dB(mod.mag(Math.pow(10, lf)) / mod.b0), -40, 20); i ? ctx.lineTo(F.X(lf), F.Y(y)) : ctx.moveTo(F.X(lf), F.Y(y)); }
      if (fill) { ctx.save(); ctx.lineTo(F.R, F.B); ctx.lineTo(F.L, F.B); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.restore(); }
      ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    curve(other, null, C.mute, [5, 4], 1.5);
    ctx.beginPath(); curve(m, tieGrad(ctx, F.L, F.R, 0.42), C.ink, [], 2.6);
    ctx.restore();
    const px = F.X(Math.log10(m.fPk)), py = F.Y(m.peak);
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill();
    L.label(ctx, `peak ${fmtHz(m.fPk)}, +${L.fmt(m.peak, 1)} dB`, Math.min(px + 8, F.R - 150), py - 14, { size: 12.5, weight: 600 });
    L.label(ctx, pk.buf ? 'dashed: without the buffer' : 'dashed: with the buffer', F.R - 8, F.B - 12, { size: 11.5, color: C.mute, align: 'right' });
  }
  function pkWords() {
    const m = pkModel(pk), pass = pkModel(Object.assign({}, pk, { buf: false })), bufd = pkModel(Object.assign({}, pk, { buf: true }));
    $('pk-f0').textContent = fmtHz(m.fPk);
    $('pk-pk').textContent = `+${L.fmt(m.peak, 1)} dB`;
    $('pk-z').innerHTML = `${L.fmt(m.zeta, 2)}<small>under 1, so it rings: a resonant peak</small>`;
    $('pk-c').textContent = `${Math.round(m.C * 1e12).toLocaleString()} pF`;
    $('pk-verdict').innerHTML = pk.buf
      ? `<b>Buffered.</b> The ${PICKUPS[pk.type].name} sees only about ${Math.round(bufd.C * 1e12)} pF, so its resonance sits up at ${fmtHz(bufd.fPk)} no matter how long the cable is. Without the buffer, ${pk.len} ft of cable would drag it down to ${fmtHz(pass.fPk)}.`
      : `<b>Passive, ${pk.len} ft of cable.</b> The ${PICKUPS[pk.type].name} sees ${Math.round(pass.C * 1e12).toLocaleString()} pF, so its resonance falls to ${fmtHz(pass.fPk)} and the highs above it roll away. A buffer in the guitar would keep it at ${fmtHz(bufd.fPk)}.`;
  }
  const pkAudio = s => { const m = pkModel(s); return runBiquad(strum(), biquad(m.b0, m.A, m.B)); };
  cBode.draw = drawBode;
  L.slider('pk-len', v => v + ' ft', v => { pk.len = v; drawBode(); pkWords(); });
  L.seg($('pk-type'), v => { pk.type = v; drawBode(); pkWords(); });
  $('pk-buf').addEventListener('change', e => { pk.buf = e.target.checked; drawBode(); pkWords(); });
  $('pk-play').addEventListener('click', e => play([pkAudio(pk)], e.currentTarget));
  $('pk-ab').addEventListener('click', e => play([pkAudio(Object.assign({}, pk, { len: 60, buf: false })), pkAudio(Object.assign({}, pk, { buf: true }))], e.currentTarget));

  // ---------------------------------------------------------------- 2. the in-guitar effects loop
  const lp = { vol: 4 };
  const taper = v => Math.pow(v / 10, 2);                    // an audio-taper volume pot, roughly
  // overdrive (soft clip) then an envelope-following resonant filter
  function pedals(x) {
    const D = 5, nD = Math.tanh(D), y = new Float32Array(x.length), cut = new Float32Array(x.length);
    const att = 1 - Math.exp(-1 / (0.004 * FS)), rel = Math.exp(-1 / (0.16 * FS));
    let env = 0, low = 0, band = 0;
    for (let n = 0; n < x.length; n++) {
      const d = Math.tanh(D * x[n]) / nD, a = Math.abs(d);
      env = a > env ? env + (a - env) * att : env * rel;
      const fc = 180 * Math.pow(20, L.clamp(env * 1.25, 0, 1)), f = 2 * Math.sin(Math.PI * Math.min(fc, 8000) / FS);
      const high = d - low - 0.28 * band; band += f * high; low += f * band;
      y[n] = 0.9 * band + 0.35 * low; cut[n] = fc;
    }
    return { y, cut };
  }
  let lpCache = {};
  function lpRun(which) {
    const key = which + lp.vol;
    if (lpCache[key]) return lpCache[key];
    const x = strum(), g = taper(lp.vol);
    let r;
    if (which === 'a') { const xin = x.map(v => v * g); r = pedals(xin); r.drive = xin; }
    else { r = pedals(x); r.y = r.y.map(v => v * g); r.drive = x; }
    lpCache = Object.assign(lpCache, { [key]: r });
    return r;
  }
  const cA = L.canvas($('lp-a')), cB = L.canvas($('lp-b'));
  let phase = 0;
  function drawChain(c, which) {
    const ctx = c.ctx, C = L.col(), r = lpRun(which), g = taper(lp.vol);
    ctx.clearRect(0, 0, c.w, c.h);
    const stages = which === 'a' ? ['Pickups', 'Volume', 'Drive', 'Filter', 'Amp'] : ['Pickups', 'Buffer', 'Drive', 'Filter', 'Volume', 'Amp'];
    const y0 = 52, x0 = 14, x1 = c.w - 14;
    // boxes with equal gaps between them, so six fit on a phone
    ctx.font = L.font(11.5, 600);
    const wid = stages.map(s => ctx.measureText(s).width + 12), gap = (c.w - 4 - wid.reduce((a, b) => a + b, 0)) / (stages.length - 1);
    const left = wid.map((w, i) => 2 + wid.slice(0, i).reduce((a, b) => a + b + gap, 0)), mid = wid.map((w, i) => left[i] + w / 2);
    // signal level at each stage (the dots' size)
    const vi = stages.indexOf('Volume'), lev = stages.map((s, i) => (i >= vi ? g : 1));
    ctx.strokeStyle = C.line; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
    for (let k = 0; k < 14; k++) {
      const u = ((k / 14 + phase) % 1) * (stages.length - 1), i = Math.min(stages.length - 2, Math.floor(u)), x = mid[i] + (u - i) * (mid[i + 1] - mid[i]);
      ctx.fillStyle = TIE[k % TIE.length]; ctx.beginPath(); ctx.arc(x, y0, 2 + 4 * Math.sqrt(lev[i]), 0, 7); ctx.fill();
    }
    stages.forEach((s, i) => {
      ctx.font = L.font(11.5, 600);
      const w = wid[i], bx = left[i];
      const hot = s === 'Volume';
      ctx.fillStyle = hot ? C.acc : C.panel; ctx.strokeStyle = hot ? C.acc : C.ink; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(bx, y0 - 11, w, 22, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hot ? (cssVar('--acc-ink') || '#fff') : C.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, bx + w / 2, y0 + 1);
    });
    // waveform out of the overdrive, a 30 ms slice of the chord
    const wy = 86, wh = (c.h - wy - 70) * 0.5, s0 = Math.round(0.25 * FS), n = Math.round(0.03 * FS);
    L.label(ctx, 'what the drive pedal puts out', x0, wy, { size: 11.5, color: C.mute });
    ctx.strokeStyle = C.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, wy + 14 + wh); ctx.lineTo(x1, wy + 14 + wh); ctx.stroke();
    ctx.strokeStyle = C.s1; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < n; i++) { const d = Math.tanh(5 * r.drive[s0 + i]) / Math.tanh(5), px = x0 + (x1 - x0) * i / n, py = wy + 14 + wh - d * wh * 0.92; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    // the filter's sweep over the whole strum
    const fy = wy + 26 + 2 * wh, fh = c.h - fy - 12;
    L.label(ctx, 'how far the envelope filter sweeps', x0, fy, { size: 11.5, color: C.mute });
    const top = fy + 12, bot = top + fh - 12, lf = f => (Math.log(f / 180) / Math.log(20));
    ctx.beginPath(); ctx.moveTo(x0, bot);
    for (let i = 0; i <= 200; i++) { const k = Math.min(r.cut.length - 1, Math.round(i / 200 * (r.cut.length - 1))); ctx.lineTo(x0 + (x1 - x0) * i / 200, bot - lf(r.cut[k]) * (bot - top)); }
    ctx.lineTo(x1, bot); ctx.closePath(); ctx.fillStyle = tieGrad(ctx, x0, x1, 0.55); ctx.fill();
    let mx = 0; for (let i = 0; i < r.cut.length; i += 64) mx = Math.max(mx, r.cut[i]);
    L.label(ctx, `peaks at ${fmtHz(mx)}`, x1, top + 2, { size: 12, weight: 600, align: 'right' });
  }
  function lpWords() {
    const a = lpRun('a'), b = lpRun('b'), g = taper(lp.vol);
    let ma = 0, mb = 0; for (let i = 0; i < a.cut.length; i += 64) { ma = Math.max(ma, a.cut[i]); mb = Math.max(mb, b.cut[i]); }
    $('lp-verdict').innerHTML = lp.vol >= 10
      ? '<b>Wide open, they match.</b> With the knob at 10 the pedals see the full signal either way.'
      : `<b>At ${lp.vol} out of 10</b>, the normal guitar's pedals only get ${Math.round(g * 100)}% of the signal: less grit, and the filter only sweeps to ${fmtHz(ma)}. Tiger's pedals still get all of it and sweep to ${fmtHz(mb)}, so it sounds the same as at 10, just quieter.`;
  }
  const lpAnim = L.loop($('lp-a'), dt => { phase = (phase + dt * 0.22) % 1; drawChain(cA, 'a'); drawChain(cB, 'b'); return !L.reducedMotion(); });
  cA.draw = () => drawChain(cA, 'a'); cB.draw = () => drawChain(cB, 'b');
  L.slider('lp-vol', v => L.fmt(v, 1).replace('.0', ''), v => { lp.vol = v; drawChain(cA, 'a'); drawChain(cB, 'b'); lpWords(); });
  $('lp-play-a').addEventListener('click', e => play([lpRun('a').y], e.currentTarget, 0.45));
  $('lp-play-b').addEventListener('click', e => play([lpRun('b').y], e.currentTarget, 0.45));

  // ------------------------------------------------------------ 3. intermodulation in a shared amp
  const PAIRS = {
    bassvox: { f: [41.2, 392], names: ['bass low E', 'a sung G'] },
    phil: { f: [55, 73.42], names: ['bass A', 'bass D'] },
    guitars: { f: [246.94, 349.23], names: ['guitar B', 'guitar F'] },
  };
  const im = { pair: 'bassvox', mode: 'shared', drive: 1.6 };
  const sat = (x, D) => Math.tanh(D * (x + 0.18 * x * x)) / D;      // a slightly lopsided soft clipper
  function imSignal(mode, s) {
    const N = Math.round(1.8 * FS), y = new Float32Array(N), [f1, f2] = PAIRS[s.pair].f;
    for (let n = 0; n < N; n++) {
      const t = n / FS, env = Math.min(1, t / 0.02) * Math.min(1, (1.8 - t) / 0.1);
      const a = 0.5 * env * Math.sin(TAU * f1 * t), b = 0.5 * env * Math.sin(TAU * f2 * t);
      y[n] = mode === 'shared' ? sat(a + b, s.drive) : sat(a, s.drive) + sat(b, s.drive);
    }
    return y;
  }
  function fft(re, im2) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im2[i], im2[j]] = [im2[j], im2[i]]; } }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -TAU / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let j = 0; j < len / 2; j++) {
          const ar = re[i + j], ai = im2[i + j], br = re[i + j + len / 2] * cr - im2[i + j + len / 2] * ci, bi = re[i + j + len / 2] * ci + im2[i + j + len / 2] * cr;
          re[i + j] = ar + br; im2[i + j] = ai + bi; re[i + j + len / 2] = ar - br; im2[i + j + len / 2] = ai - bi;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  function spectrum(y) {
    const N = 32768, s0 = Math.round(0.3 * FS), re = new Float64Array(N), i2 = new Float64Array(N);
    let mean = 0; for (let i = 0; i < N; i++) mean += y[s0 + i] / N;
    for (let i = 0; i < N; i++) re[i] = (y[s0 + i] - mean) * (0.5 - 0.5 * Math.cos(TAU * i / (N - 1)));
    fft(re, i2);
    const mag = new Float64Array(N / 2); for (let i = 0; i < N / 2; i++) mag[i] = Math.hypot(re[i], i2[i]);
    return { mag, df: FS / N };
  }
  function products(f1, f2) {     // tones a shared amp invents from two notes (orders 2 and 3)
    return [[f2 - f1, 'f₂ − f₁'], [f2 + f1, 'f₂ + f₁'], [2 * f1 - f2, '2f₁ − f₂'], [2 * f2 - f1, '2f₂ − f₁'], [2 * f1 + f2, '2f₁ + f₂'], [2 * f2 + f1, '2f₂ + f₁']]
      .map(([f, n]) => [Math.abs(f), n]).filter(([f]) => f > 15);
  }
  const cSpec = L.canvas($('im-spec'));
  let imCache = {};
  function imData() {
    const key = im.pair + im.mode + im.drive;
    if (!imCache[key]) { const y = imSignal(im.mode, im); imCache = { [key]: { y, sp: spectrum(y) } }; }
    return imCache[key];
  }
  function level(sp, f) { const k = Math.round(f / sp.df); let m = 0; for (let i = Math.max(1, k - 3); i <= k + 3 && i < sp.mag.length; i++) m = Math.max(m, sp.mag[i]); return m; }
  function drawSpec() {
    const c = cSpec, ctx = c.ctx, C = L.col(), { sp } = imData(), [f1, f2] = PAIRS[im.pair].f;
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [Math.log10(15), Math.log10(2500)], [-80, 5], { l: 62, r: 14, t: 34, b: 30 });
    const ref = Math.max(level(sp, f1), level(sp, f2));
    ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath();
    for (const f of [20, 50, 100, 200, 500, 1000, 2000]) { const x = Math.round(F.X(Math.log10(f))) + .5; ctx.moveTo(x, F.T); ctx.lineTo(x, F.B); }
    for (let y = -80; y <= 0; y += 20) { const py = Math.round(F.Y(y)) + .5; ctx.moveTo(F.L, py); ctx.lineTo(F.R, py); }
    ctx.stroke();
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const f of [20, 50, 100, 200, 500, 1000, 2000]) ctx.fillText(f >= 1000 ? f / 1000 + 'k' : String(f), F.X(Math.log10(f)), F.B + 6);
    L.ticks(ctx, F, { dy: 20, fy: v => L.fmtTick(v) + ' dB' });
    // the spectrum, filled with the cover's inks
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    ctx.beginPath(); ctx.moveTo(F.L, F.B);
    for (let px = F.L; px <= F.R; px += 1.5) {
      const fa = Math.pow(10, F.ix(px)), fb = Math.pow(10, F.ix(px + 1.5));
      let m = 0; for (let k = Math.max(1, Math.floor(fa / sp.df)); k <= Math.ceil(fb / sp.df) && k < sp.mag.length; k++) m = Math.max(m, sp.mag[k]);
      ctx.lineTo(px, F.Y(L.clamp(dB(m / ref), -90, 10)));
    }
    ctx.lineTo(F.R, F.B); ctx.closePath(); ctx.fillStyle = tieGrad(ctx, F.L, F.R, 0.55); ctx.fill();
    ctx.strokeStyle = L.alpha(C.ink, 0.7); ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
    // label the two notes and any invented tones that stand out
    for (const [f, n] of [[f1, PAIRS[im.pair].names[0]], [f2, PAIRS[im.pair].names[1]]]) L.label(ctx, n, F.X(Math.log10(f)), F.T + 10, { align: 'center', size: 12, weight: 600 });
    let mud = 0;
    if (im.mode === 'shared') {
      const placed = [];
      for (const [f, n] of products(f1, f2).sort((a, b) => level(sp, b[0]) - level(sp, a[0]))) {      // loudest first, so it gets its label first
        if (f < 15 || f > 2500) continue;
        const lv = dB(level(sp, f) / ref); mud = Math.max(mud, level(sp, f) / ref);
        if (lv < -60) continue;
        const x = F.X(Math.log10(f)), y = F.Y(lv);
        ctx.fillStyle = C.unstable; ctx.beginPath(); ctx.arc(x, y - 6, 4, 0, 7); ctx.fill();
        ctx.font = L.font(11); const hw = ctx.measureText(n).width / 2 + 4; let ly = y - 20;   // climb until clear of the labels already placed
        const taken = () => placed.some(b => Math.abs(b.x - x) < b.hw + hw && Math.abs(b.y - ly) < 17);
        while (taken() && ly > F.T + 26) ly -= 6;
        if (taken() || ly < F.T + 22) continue;                                             // no room: the dot stands alone
        placed.push({ x, y: ly, hw });
        L.label(ctx, n, x, ly, { align: 'center', size: 11, color: C.unstable });
      }
    }
    $('im-label').innerHTML = im.mode === 'shared' ? '<b>One shared amp.</b> Red dots: invented tones.' : '<b>One amp each.</b> Only the notes and their own harmonics.';
    return mud;
  }
  function imWords() {
    const [f1, f2] = PAIRS[im.pair].f, sp = im.mode === 'shared' ? imData().sp : spectrum(imSignal('shared', im));
    const ref = Math.max(level(sp, f1), level(sp, f2));
    let worst = -200, name = '', fw = 0;
    for (const [f, n] of products(f1, f2)) { const lv = dB(level(sp, f) / ref); if (lv > worst) { worst = lv; name = n; fw = f; } }
    $('im-verdict').innerHTML = im.mode === 'shared'
      ? `<b>Through one amp</b>, the loudest invented tone is ${name} at ${fmtHz(fw)}, ${L.fmt(-worst, 0)} dB below the notes. It isn't in tune with either note, so it sounds like mud.`
      : `<b>One amp each</b>, as the Wall did it: each note only gets its own harmonics, which blend in musically. Nothing at ${fmtHz(fw)}.`;
  }
  cSpec.draw = drawSpec;
  const imRefresh = () => { drawSpec(); imWords(); };
  L.seg($('im-pair'), v => { im.pair = v; imRefresh(); });
  L.seg($('im-mode'), v => { im.mode = v; imRefresh(); });
  L.slider('im-drive', v => L.fmt(v, 2), v => { im.drive = v; }, () => imRefresh());
  $('im-drive').addEventListener('input', () => { clearTimeout(imRefresh.t); imRefresh.t = setTimeout(imRefresh, 60); });
  $('im-play').addEventListener('click', e => play([imData().y], e.currentTarget));
  $('im-ab').addEventListener('click', e => play([imSignal('shared', im), imSignal('separate', im)], e.currentTarget));

  // ------------------------------------------------------------------- 4. a column of speakers
  const la = { n: 16, f: 400 }, SPACING = 0.35, SOUND = 343;
  const cField = L.canvas($('la-field')), cFall = L.canvas($('la-fall'));
  let field = null;
  function buildField() {
    const c = cField, gw = Math.max(80, Math.round(c.w / 3)), gh = Math.max(50, Math.round(c.h / 3));
    const W = 14, H = W * c.h / c.w, k = TAU * la.f / SOUND, ys = [];
    for (let i = 0; i < la.n; i++) ys.push((i - (la.n - 1) / 2) * SPACING);
    const amp = new Float32Array(gw * gh), ph = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const x = 0.15 + (i + 0.5) / gw * W, y = H / 2 - (j + 0.5) / gh * H;
      let re = 0, imv = 0;
      for (const yn of ys) { const r = Math.hypot(x, y - yn); re += Math.cos(-k * r) / r; imv += Math.sin(-k * r) / r; }
      amp[j * gw + i] = Math.hypot(re, imv); ph[j * gw + i] = Math.atan2(imv, re);
    }
    // loudness reference: straight ahead at 4 m
    let ref = 0; for (const yn of ys) { const r = Math.hypot(4, yn); ref += 1 / r; }
    field = { gw, gh, amp, ph, ref, img: new ImageData(gw, gh), off: document.createElement('canvas') };
    field.off.width = gw; field.off.height = gh;
  }
  // One wavelength runs through the cover's four printed colours: bare paper, orange, the overprint, teal.
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const BANDS = { light: ['#fffaee', '#f28322', '#2a1030', '#12808a'], dark: ['#160a1d', '#f28322', '#f9eed6', '#1a8f97'] };
  function bandLUT(dark) {
    const s = BANDS[dark ? 'dark' : 'light'].map(rgb), lut = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const x = i / 64, k = Math.floor(x) % 4, f = x - Math.floor(x), u = f * f * (3 - 2 * f);
      for (let q = 0; q < 3; q++) lut[i * 3 + q] = s[k][q] + (s[(k + 1) % 4][q] - s[k][q]) * u;
    }
    return { lut, base: s[0] };
  }
  let wave = 0;
  function drawField() {
    const c = cField, ctx = c.ctx, C = L.col();
    if (!field) buildField();
    const { gw, gh, amp, ph, ref, img } = field, d = img.data, { lut, base } = bandLUT(isDark());
    for (let p = 0; p < gw * gh; p++) {
      const loud = L.clamp(1 + 0.42 * Math.log10(amp[p] / ref), 0, 1), u = (ph[p] - wave) / TAU;
      const k = Math.floor((u - Math.floor(u)) * 256) * 3, o = p * 4;
      for (let q = 0; q < 3; q++) d[o + q] = base[q] + (lut[k + q] - base[q]) * loud;
      d[o + 3] = 255;
    }
    field.off.getContext('2d').putImageData(img, 0, 0);
    ctx.clearRect(0, 0, c.w, c.h);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(field.off, 0, 0, c.w, c.h); ctx.restore();
    // the speakers
    const H = 14 * c.h / c.w, py = y => (H / 2 - y) / H * c.h;
    ctx.fillStyle = C.ink;
    for (let i = 0; i < la.n; i++) { const y = py((i - (la.n - 1) / 2) * SPACING); ctx.fillRect(0, y - Math.max(2, 0.12 / H * c.h), 7, Math.max(4, 0.24 / H * c.h)); }
    L.label(ctx, `${(la.n * SPACING).toFixed(1)} m column`, 12, Math.max(46, py(la.n * SPACING / 2) - 12), { size: 12, weight: 600 });
    L.label(ctx, '14 m →', c.w - 8, c.h - 12, { size: 11.5, align: 'right' });
  }
  function drawFall() {
    const c = cFall, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const F = L.frame(c, [0, Math.log10(300)], [-50, 5], { l: 60, r: 26, t: 34, b: 30 });
    const k = TAU * la.f / SOUND, ys = []; for (let i = 0; i < la.n; i++) ys.push((i - (la.n - 1) / 2) * SPACING);
    const lvl = d => { let re = 0, imv = 0; for (const yn of ys) { const r = Math.hypot(d, yn); re += Math.cos(-k * r) / r; imv += Math.sin(-k * r) / r; } return Math.hypot(re, imv); };
    const r0 = lvl(1);
    L.grid(ctx, F, null, 10);
    ctx.strokeStyle = C.grid; ctx.beginPath(); for (const d of [1, 3, 10, 30, 100, 300]) { const x = Math.round(F.X(Math.log10(d))) + .5; ctx.moveTo(x, F.T); ctx.lineTo(x, F.B); } ctx.stroke();
    ctx.fillStyle = C.mute; ctx.font = L.font(11.5); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const d of [1, 3, 10, 30, 100, 300]) ctx.fillText(d + ' m', F.X(Math.log10(d)), F.B + 6);
    L.ticks(ctx, F, { dy: 10, fy: v => L.fmtTick(v) + ' dB' });
    ctx.save(); ctx.beginPath(); ctx.rect(F.L, F.T, F.R - F.L, F.B - F.T); ctx.clip();
    ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
    ctx.strokeStyle = C.s2; ctx.beginPath(); ctx.moveTo(F.X(0), F.Y(0)); ctx.lineTo(F.X(Math.log10(300)), F.Y(-20 * Math.log10(300))); ctx.stroke();
    ctx.strokeStyle = C.s3; ctx.beginPath(); ctx.moveTo(F.X(0), F.Y(0)); ctx.lineTo(F.X(Math.log10(300)), F.Y(-10 * Math.log10(300))); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i <= 240; i++) { const ld = Math.log10(300) * i / 240, v = dB(lvl(Math.pow(10, ld)) / r0); i ? ctx.lineTo(F.X(ld), F.Y(v)) : ctx.moveTo(F.X(ld), F.Y(v)); }
    ctx.stroke();
    const Lc = la.n * SPACING, dT = Lc * Lc * la.f / (2 * SOUND);
    if (la.n > 1 && dT > 1 && dT < 300) {
      const x = F.X(Math.log10(dT)); ctx.strokeStyle = L.alpha(C.ink, 0.4); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, F.T); ctx.lineTo(x, F.B); ctx.stroke();
      L.label(ctx, `cylinder ends ≈ ${Math.round(dT)} m`, Math.min(x + 6, F.R - 120), F.T + 12, { size: 11.5 });
    }
    ctx.restore();
    L.label(ctx, 'one speaker: −6 dB per doubling', F.L + 8, F.B - 30, { size: 11.5, color: C.ink });
    L.label(ctx, 'a line: −3 dB per doubling', F.L + 8, F.B - 14, { size: 11.5, color: C.ink });
    const at = d => dB(lvl(d) / r0);
    $('la-verdict').innerHTML = la.n === 1
      ? `<b>One speaker.</b> From 10 m to 100 m it drops ${L.fmt(at(10) - at(100), 0)} dB, the point-source 20 dB per factor of ten.`
      : `<b>A ${(la.n * SPACING).toFixed(1)} m column at ${la.f} Hz.</b> From 10 m to 100 m it drops only ${L.fmt(at(10) - at(100), 0)} dB (one speaker would drop 20), because out to about ${Math.round(dT)} m the sound spreads as a cylinder, not a sphere.`;
  }
  const laAnim = L.loop($('la-field'), dt => { wave = (wave + dt * 3.2) % TAU; drawField(); return !L.reducedMotion(); });
  cField.draw = () => { field = null; drawField(); };
  cFall.draw = drawFall;
  const laRefresh = () => { field = null; drawField(); drawFall(); };
  L.slider('la-n', v => String(v), v => { la.n = v; laRefresh(); });
  L.slider('la-f', v => v + ' Hz', v => { la.f = v; laRefresh(); });

  // --------------------------------------------------------- 5. the PA-cancelling vocal microphones
  const dm = { d: 2.5, a: 10, f: 1000 }, GAP = 0.06;
  function dmNumbers() {
    const k = TAU * dm.f / SOUND, r1 = dm.d / 100, r2 = Math.hypot(dm.d / 100, GAP);
    const vRe = 1 - (r1 / r2) * Math.cos(k * (r2 - r1)), vIm = (r1 / r2) * Math.sin(k * (r2 - r1));
    const voice = Math.hypot(vRe, vIm), pa = 2 * Math.abs(Math.sin(k * GAP * Math.sin(dm.a * Math.PI / 180) / 2));
    return { voice, pa, r1, r2 };
  }
  const cGeo = L.canvas($('dm-geo')), cScope = L.canvas($('dm-scope'));
  let dmT = 0;
  function drawGeo() {
    const c = cGeo, ctx = c.ctx, C = L.col();
    ctx.clearRect(0, 0, c.w, c.h);
    const s = Math.min(c.w / 0.3, (c.h - 30) / 0.2), ox = c.w * 0.62, oy = 30 + (c.h - 30) * 0.5;
    const X = x => ox + x * s, Y = y => oy - y * s;
    // PA wavefronts arriving from behind (the right), tilted down by the angle
    const a = dm.a * Math.PI / 180, nx = -Math.cos(a), ny = -Math.sin(a), lam = 0.05;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 26, c.w, c.h - 26); ctx.clip();
    for (let k = -12; k <= 12; k++) {
      const off = ((k + (dmT * 0.8) % 1) * lam), cx = nx * off, cy = ny * off;
      ctx.strokeStyle = L.alpha(TIE[(k + 120) % TIE.length], 0.55); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(cx - ny), Y(cy + nx)); ctx.lineTo(X(cx + ny), Y(cy - nx)); ctx.stroke();
    }
    // the voice: rings from the mouth
    const mx = -dm.d / 100, my = GAP / 2;
    for (let k = 0; k < 9; k++) {
      const r = ((k + (dmT * 1.6) % 1) * 0.022);
      ctx.strokeStyle = L.alpha(TIE[k % TIE.length], 0.9 * (1 - k / 9)); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(X(mx), Y(my), r * s, 0, TAU); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(X(mx), Y(my), 6, 0, TAU); ctx.fill();
    L.label(ctx, 'singer', X(mx), Y(my) + 18, { align: 'center', size: 12, weight: 600 });
    // the mic pair on its stand
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X(0.012), Y(GAP / 2 + 0.01)); ctx.lineTo(X(0.012), Y(-0.1)); ctx.stroke();
    for (const [y, lab] of [[GAP / 2, 'top mic (+)'], [-GAP / 2, 'bottom mic (−)']]) {
      ctx.fillStyle = C.ink; ctx.beginPath(); ctx.roundRect(X(-0.004), Y(y) - 7, 0.022 * s, 14, 7); ctx.fill();
      L.label(ctx, lab, X(0.022) + 6, Y(y), { size: 12 });
    }
    L.label(ctx, '6 cm', X(-0.02), Y(0), { size: 11.5, color: C.mute, align: 'right' });
    L.label(ctx, `PA, ${dm.a}° from level`, c.w - 10, 40, { size: 12, weight: 600, align: 'right' });
  }
  function drawScope() {
    const c = cScope, ctx = c.ctx, C = L.col(), n = dmNumbers();
    ctx.clearRect(0, 0, c.w, c.h);
    const kv = TAU * 220, kp = TAU * dm.f, lagV = (n.r2 - n.r1) / SOUND, lagP = GAP * Math.sin(dm.a * Math.PI / 180) / SOUND;
    const voice = t => 0.6 * Math.sin(kv * t) + 0.25 * Math.sin(2 * kv * t + 0.5) + 0.12 * Math.sin(3 * kv * t + 1.1);
    const top = t => voice(t) + 0.9 * Math.sin(kp * t), bot = t => (n.r1 / n.r2) * voice(t - lagV) + 0.9 * Math.sin(kp * (t - lagP));
    const traces = [['top mic: voice + PA', top, C.mute], ['bottom mic: weaker voice + the same PA', bot, C.mute], ['difference: what the PA gets', t => top(t) - bot(t), C.acc]];
    const rowH = (c.h - 34) / 3, win = 0.012;
    traces.forEach(([name, fn, col], i) => {
      const y0 = 34 + rowH * i + rowH / 2, amp = rowH * 0.28;
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(10, y0); ctx.lineTo(c.w - 10, y0); ctx.stroke();
      if (i === 2) { ctx.strokeStyle = L.alpha(C.s3, 0.9); ctx.lineWidth = 3; ctx.beginPath(); for (let p = 0; p <= 300; p++) { const t = dmT * 0.004 + win * p / 300, px = 10 + (c.w - 20) * p / 300, py = y0 - (voice(t) - (n.r1 / n.r2) * voice(t - lagV)) * amp; p ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); }
      ctx.strokeStyle = col; ctx.lineWidth = i === 2 ? 1.6 : 2; ctx.beginPath();
      for (let p = 0; p <= 300; p++) { const t = dmT * 0.004 + win * p / 300, px = 10 + (c.w - 20) * p / 300, py = y0 - fn(t) * amp; p ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
      L.label(ctx, name, 12, y0 - rowH * 0.38, { size: 11.5, weight: 600 });
    });
    L.label(ctx, 'green: the voice alone, for comparison', c.w - 10, c.h - 10, { size: 11, color: C.mute, align: 'right' });
  }
  function dmWords() {
    const n = dmNumbers(), v = dB(n.voice), p = dB(n.pa);
    $('dm-v').textContent = `${v >= 0 ? '+' : ''}${L.fmt(v, 1)} dB`;
    $('dm-p').textContent = n.pa < 1e-4 ? 'all of it, in theory' : `${L.fmt(-p, 1)} dB`;
    $('dm-g').textContent = n.pa < 1e-4 ? 'unlimited, in theory' : `${L.fmt(v - p, 1)} dB`;
    $('dm-verdict').innerHTML = n.pa < 1e-4
      ? '<b>PA arriving exactly level:</b> it reaches both mics at the same instant and cancels completely. The voice keeps most of its level because it is so much closer to the top mic.'
      : (v - p > 6
        ? `<b>It works.</b> At ${fmtHz(dm.f)} the subtraction keeps the voice within ${L.fmt(Math.abs(v), 0)} dB of its original level but knocks the PA down ${L.fmt(-p, 0)} dB, buying ${L.fmt(v - p, 0)} dB of extra loudness before feedback.`
        : `<b>Less help here.</b> At ${fmtHz(dm.f)} and ${dm.a}°, the 6 cm gap is a sizable fraction of a wavelength, so the PA no longer arrives at both mics in step and only partly cancels. Lower frequencies and level arrivals cancel best.`);
  }
  const dmAnim = L.loop($('dm-geo'), dt => { dmT += dt; drawGeo(); drawScope(); return !L.reducedMotion(); });
  cGeo.draw = drawGeo; cScope.draw = drawScope;
  const dmRefresh = () => { drawGeo(); drawScope(); dmWords(); };
  L.slider('dm-d', v => L.fmt(v, 1) + ' cm', v => { dm.d = v; dmRefresh(); });
  L.slider('dm-a', v => v + '°', v => { dm.a = v; dmRefresh(); });
  L.slider('dm-f', v => fmtHz(v), v => { dm.f = v; dmRefresh(); });

  L.onTheme(() => { drawBode(); drawChain(cA, 'a'); drawChain(cB, 'b'); drawSpec(); field = null; drawField(); drawFall(); drawGeo(); drawScope(); });
  drawBode(); pkWords(); lpWords(); imRefresh(); drawField(); drawFall(); dmRefresh();
  lpAnim.start(); laAnim.start(); dmAnim.start();
})();
