'use strict';
/* Shared helpers: maths, seeded randomness, noise. Everything hangs off W. */
const W = window.W = {};
(() => {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
  const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
  const hyp = (x, z) => Math.sqrt(x * x + z * z);
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

  function RNG(seed) {
    let s = seed >>> 0;
    const f = () => {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.range = (a, b) => a + (b - a) * f();
    f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
    f.pick = a => a[Math.floor(f() * a.length)];
    f.chance = p => f() < p;
    f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return f;
  }

  // integer lattice hash in [0,1)
  function hash2(x, y, s = 0) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  const PT = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
  { const r = RNG(1225), p = []; for (let i = 0; i < 256; i++) p.push(i); r.shuffle(p);
    for (let i = 0; i < 512; i++) PT[i] = p[i & 255];
    for (let i = 0; i < 256; i++) { const a = r() * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }

  // Perlin gradient noise, about -1..1. `per` (power of two) makes it tile.
  function noise(x, y, per = 256) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, m = per - 1;
    const X = xi & m, Y = yi & m, X1 = (xi + 1) & m, Y1 = (yi + 1) & m;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const aa = PT[PT[X] + Y], ba = PT[PT[X1] + Y], ab = PT[PT[X] + Y1], bb = PT[PT[X1] + Y1];
    const a = GX[aa] * xf + GY[aa] * yf, b = GX[ba] * (xf - 1) + GY[ba] * yf;
    const c = GX[ab] * xf + GY[ab] * (yf - 1), d = GX[bb] * (xf - 1) + GY[bb] * (yf - 1);
    const t = a + (b - a) * u, w = c + (d - c) * u;
    return 1.5 * (t + (w - t) * v);
  }
  function fbm(x, y, oct = 4, per = 256) {
    let a = .5, s = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, per); x = x * 2 + 11; y = y * 2 + 5; per = Math.min(256, per * 2); a *= .5; } return s;
  }
  function ridged(x, y, oct = 4) {
    let a = .5, s = 0, prev = 1;
    for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x, y)); n *= n; s += a * n * prev; prev = n; x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; a *= .5; }
    return s;
  }

  // Catmull-Rom through [x,z] control points, resampled about every `step` metres
  function spline(pts, step = 8) {
    const out = [], P = i => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2), n = Math.max(1, Math.round(hyp(c[0] - b[0], c[1] - b[1]) / step));
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3);
        out.push({ x: f(0), z: f(1), v: 0 });
      }
    }
    const e = pts[pts.length - 1]; out.push({ x: e[0], z: e[1], v: 0 });
    return out;
  }

  // sRGB hex -> linear [r,g,b]
  const lin1 = c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4);
  const lin = hex => [lin1((hex >> 16 & 255) / 255), lin1((hex >> 8 & 255) / 255), lin1((hex & 255) / 255)];
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  Object.assign(W, { TAU, clamp, lerp, sstep, damp, angDiff, dampAng, hyp, ease, easeOutBack, RNG, hash2, noise, fbm, ridged, spline, lin, mix3, mul3 });
})();
