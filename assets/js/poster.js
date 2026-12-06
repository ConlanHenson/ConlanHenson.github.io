/* Poster theme: a live crystal tie-dye behind the page hero (WebGL) and small kaleidoscope
   medallions beside section titles (2D canvas). All patterns are generated, nothing is copied.
   Falls back to the CSS gradient when WebGL is missing, and holds still for reduced motion. */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VERT = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `precision highp float;
uniform vec2 R; uniform float T; uniform float S; uniform float K;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h2(vec2 p){ float n = h(p); return vec2(n, h(p + n)); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1., 0.)), u.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float vein(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + h2(i + g) - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; } }
  return sqrt(d2) - sqrt(d1); }
vec3 dye(float x){ return .55 + .45 * cos(6.2832 * (x + vec3(0., .33, .67))); }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5 * R) / min(R.x, R.y);
  uv.x -= .45 * R.x / max(R.x, R.y);
  float t = T * .04;
  vec2 q = uv + .32 * vec2(fbm(uv * 1.7 + S + t), fbm(uv * 1.7 - S + 4.7 - t));
  float r = length(q), a = atan(q.y, q.x);
  float x = a / 6.2832 * 3. + r * 2.4 - t * 1.2 + .35 * fbm(q * 5. + S);
  vec3 c = pow(dye(x), vec3(1.25));
  float v = vein(q * 4.5 + .6 * fbm(q * 3.));
  float crys = smoothstep(.1, 0., v) * (.55 + .45 * fbm(q * 14.));
  c = mix(c, vec3(1., .97, .9), crys * K);
  c *= .82 + .18 * fbm(q * 22. + 3.);
  gl_FragColor = vec4(c, 1.);
}`;

  function hero(cv) {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uS = gl.getUniformLocation(pr, 'S'), uK = gl.getUniformLocation(pr, 'K');
    gl.uniform1f(uS, +(cv.dataset.seed || 3)); gl.uniform1f(uK, +(cv.dataset.crystal || 1));
    const fit = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.25), w = Math.max(1, Math.round(cv.clientWidth * scale)), h = Math.max(1, Math.round(cv.clientHeight * scale));
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); gl.uniform2f(uR, w, h); }
    };
    const draw = t => { fit(); gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    let seen = false, raf = 0, t0 = performance.now() - 7000;
    const frame = now => { raf = 0; if (!seen || document.hidden) return; draw((now - t0) / 1000); raf = requestAnimationFrame(frame); };
    const kick = () => { if (!reduce && seen && !document.hidden && !raf) raf = requestAnimationFrame(frame); };
    new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; kick(); }).observe(cv);
    document.addEventListener('visibilitychange', kick);
    new ResizeObserver(() => draw(reduce ? 7 : (performance.now() - t0) / 1000)).observe(cv);
    draw(7);
  }

  // Kaleidoscope medallions: shapes drawn in one wedge, then mirrored and turned around the circle.
  const DYES = ['#ff2e88', '#ffb000', '#8bd61f', '#10c9b7', '#6d35ff', '#ff6a13', '#fff3cf'];
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function medallion(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), size = Math.round(cv.clientWidth * dpr) || 128;
    cv.width = cv.height = size;
    const ctx = cv.getContext('2d'), R = size / 2, r = rng(+(cv.dataset.seed || 7)), n = +(cv.dataset.fold || 10);
    const pick = () => DYES[Math.floor(r() * DYES.length)];
    ctx.translate(R, R);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, pick()); g.addColorStop(0.55, pick()); g.addColorStop(1, '#2a0b3a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fill();
    const shapes = [];
    for (let k = 0; k < 7; k++) shapes.push({ r0: r() * 0.7 * R, len: (0.18 + r() * 0.45) * R, w: (0.05 + r() * 0.16) * R, a: r() * Math.PI / n, col: pick(), dot: r() < 0.4 });
    const wedge = () => {
      for (const s of shapes) {
        ctx.save(); ctx.rotate(s.a); ctx.fillStyle = s.col; ctx.globalAlpha = 0.9;
        if (s.dot) { ctx.beginPath(); ctx.arc(s.r0 + s.len / 2, 0, s.w * 0.6, 0, 7); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(s.r0, 0); ctx.quadraticCurveTo(s.r0 + s.len / 2, s.w, s.r0 + s.len, 0); ctx.quadraticCurveTo(s.r0 + s.len / 2, -s.w, s.r0, 0); ctx.fill(); }
        ctx.restore();
      }
    };
    for (let k = 0; k < n; k++) { ctx.save(); ctx.rotate(k * 2 * Math.PI / n); wedge(); ctx.scale(1, -1); wedge(); ctx.restore(); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#2a0b3a'; ctx.beginPath(); ctx.arc(0, 0, R * 0.09, 0, 7); ctx.fill();
  }

  document.querySelectorAll('.poster-hero canvas').forEach(hero);
  document.querySelectorAll('canvas.medallion').forEach(medallion);
})();
