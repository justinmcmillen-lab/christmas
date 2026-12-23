'use strict';
/* The valley: heights, ice, paths, forest density, places, collision. No drawing here. */
(() => {
  const T = THREE, { clamp, lerp, sstep, noise, ridged, hyp, spline, TAU, U } = W;
  const SIZE = 2560, N = 1024, CELL = SIZE / N, HALF = SIZE / 2;
  const H = new Float32Array(N * N), pathD = new Float32Array(N * N).fill(99), iceD = new Float32Array(N * N).fill(-99), dens = new Float32Array(N * N), gloom = new Float32Array(N * N);

  /* x is east, z is south, metres from the great tree in the village square */
  const PLACES = W.PLACES = {
    village: { x: 0, z: 0, r: 100, n: 'Soppheim', d: 'the elves’ village', icon: 'house' },
    lake: { x: -165, z: 40, r: 80, n: 'Mirror Water', d: 'good ice, mostly', icon: 'skate' },
    birches: { x: 238, z: 0, r: 85, n: 'The Silver Birches', d: 'red caps love a birch', icon: 'birch' },
    mill: { x: 232, z: 172, r: 34, n: 'The Old Mill', d: 'grinds spice in winter', icon: 'mill' },
    tree: { x: 60, z: -430, r: 95, n: 'The World Tree', d: 'root, trunk and sky', icon: 'tree' },
    caps: { x: 470, z: -120, r: 120, n: 'The Elder Caps', d: 'bounce gently', icon: 'cap' },
    plain: { x: 540, z: -640, r: 200, n: 'Reindeer Plain', d: 'where the herd winters', icon: 'deer' },
    black: { x: -540, z: -440, r: 175, n: 'The Black Wood', d: 'something here wears bells', icon: 'dead' },
    den: { x: -700, z: -610, r: 48, n: 'Krampus’s Den', d: 'wipe your boots', icon: 'horns' },
    raven: { x: -600, z: 330, r: 62, n: 'Raven’s Crag', d: 'old, older, oldest', icon: 'raven' },
    whale: { x: -150, z: 850, r: 150, n: 'Whale Shore', d: 'the sea, asleep', icon: 'whale' },
    stones: { x: 360, z: 430, r: 55, n: 'The Standing Stones', d: 'they were here first', icon: 'stones' },
    pools: { x: 700, z: 230, r: 60, n: 'The Warm Pools', d: 'elves in, steam up', icon: 'pool' },
    ice: { x: -830, z: -80, r: 75, n: 'The Hanging Ice', d: 'a river holding its breath', icon: 'ice' }
  };
  /* lone homes with a smoke hole; also flat pads */
  const HOMES = W.HOMES = [
    { id: 'mill', x: 232, z: 172, n: 'the Old Mill' }, { id: 'charcoal', x: -304, z: -206, n: 'the charcoal burner’s hut' },
    { id: 'wood', x: 318, z: -306, n: 'the woodcutter’s cabin' }, { id: 'tower', x: 792, z: -372, n: 'the star-watcher’s tower' },
    { id: 'fisher', x: 4, z: 742, n: 'the fisherman’s cabin' }, { id: 'lavvu', x: 566, z: -556, n: 'the herders’ tents' },
    { id: 'bath', x: 728, z: 268, n: 'the bath-house' }
  ];

  const PATHS = W.PATHS = [
    { w: 2.3, p: [[0, -12], [8, -70], [-14, -150], [36, -240], [20, -325], [52, -392]] },
    { w: 2.2, p: [[14, -4], [92, -18], [170, -58], [250, -36], [340, -92], [428, -112]] },
    { w: 1.7, p: [[440, -124], [474, -230], [440, -350], [506, -470], [548, -548], [540, -620]] },
    { w: 2.0, p: [[-12, -10], [-70, -56], [-150, -104], [-250, -136], [-330, -226], [-420, -330], [-520, -410], [-606, -512], [-686, -596]] },
    { w: 1.6, p: [[-250, -136], [-330, -84], [-420, -12], [-476, 110], [-548, 222], [-566, 280]] },
    { w: 1.6, p: [[-420, -12], [-540, -66], [-680, -92], [-800, -84]] },
    { w: 2.2, p: [[4, 14], [22, 92], [-18, 190], [40, 300], [-8, 430], [32, 560], [-14, 680], [-40, 752], [-96, 790]] },
    { w: 2.0, p: [[12, 10], [84, 68], [160, 142], [220, 160], [262, 250], [300, 350], [344, 412]] },
    { w: 1.5, p: [[372, 420], [470, 366], [590, 306], [676, 252]] },
    { w: 1.5, p: [[486, -84], [576, 40], [652, 140], [690, 200]] },
    { w: 1.4, p: [[474, -230], [400, -286], [330, -300]] },
    { w: 1.4, p: [[506, -470], [640, -440], [760, -388]] },
    { w: 1.3, p: [[-250, -136], [-284, -176], [-300, -196]] }
  ].map(q => ({ w: q.w, pts: spline(q.p, 7) }));

  const idx = (x, z) => { const i = clamp(Math.floor((x + HALF) / CELL), 0, N - 1), j = clamp(Math.floor((z + HALF) / CELL), 0, N - 1); return j * N + i; };
  const wx = i => (i + .5) * CELL - HALF;
  const each = (x, z, r, fn) => { const i0 = Math.max(0, Math.floor((x - r + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((x + r + HALF) / CELL)), j0 = Math.max(0, Math.floor((z - r + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((z + r + HALF) / CELL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = wx(i), Z = wx(j), d = hyp(X - x, Z - z); if (d <= r) fn(j * N + i, d, X, Z); } };
  const bi = (a, x, z) => { const u = clamp((x + HALF) / CELL - .5, 0, N - 1.001), v = clamp((z + HALF) / CELL - .5, 0, N - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * N + i; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + N] * (1 - f) + a[k + N + 1] * f) * g; };

  /* nearest distance to a set of polylines, with the value carried along them */
  function lineField(lines, R) {
    const D = new Float32Array(N * N).fill(1e9), V = new Float32Array(N * N);
    for (const l of lines) for (let s = 0; s < l.length - 1; s++) {
      const a = l[s], b = l[s + 1], dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1;
      const i0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - R + HALF) / CELL)), i1 = Math.min(N - 1, Math.ceil((Math.max(a.x, b.x) + R + HALF) / CELL)), j0 = Math.max(0, Math.floor((Math.min(a.z, b.z) - R + HALF) / CELL)), j1 = Math.min(N - 1, Math.ceil((Math.max(a.z, b.z) + R + HALF) / CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = wx(i) - a.x, pz = wx(j) - a.z, t = clamp((px * dx + pz * dz) / L), ex = px - dx * t, ez = pz - dz * t, d = Math.sqrt(ex * ex + ez * ez), k = j * N + i;
        if (d < D[k]) { D[k] = d; V[k] = a.v + (b.v - a.v) * t; }
      }
    }
    return { D, V };
  }
  const plateau = (x, z, r0, r1, h, keep = 0) => each(x, z, r1, (k, d, X, Z) => { const w = 1 - sstep(r0, r1, d); H[k] = lerp(H[k], h + keep * noise(X * .02 + 4, Z * .02), w); });
  const raise = (x, z, r0, r1, h) => each(x, z, r1, (k, d) => { H[k] += h * (1 - sstep(r0, r1, d)); });

  const LAKE_Y = 10.4, SEA_Y = 4, VILLAGE_Y = 13.6;
  W.LAKE_Y = LAKE_Y; W.SEA_Y = SEA_Y;

  function* generate() {
    /* 1. rolling ground and the ring of mountains */
    for (let j = 0; j < N; j++) {
      const z = wx(j);
      for (let i = 0; i < N; i++) {
        const x = wx(i), r = hyp(x, z), qx = x + 46 * noise(x * .004 + 7, z * .004), qz = z + 46 * noise(x * .004, z * .004 + 31);
        let h = 20 + 20 * noise(qx * .0021 + 3.1, qz * .0021) + 11 * noise(qx * .0056, qz * .0056 + 9) + 3 * noise(qx * .015, qz * .015) + .8 * noise(x * .045, z * .045);
        if (r > 560) {
          const a = 1 / r, R0 = 960 + 95 * noise(x * a * 1.7 + 5, z * a * 1.7 + 2), m = sstep(R0 - 210, R0 + 330, r);
          if (m > 0) { const rg = ridged(qx * .0031, qz * .0031, 5); h += m * (70 + 60 * m) + m * m * 300 * rg; }
        }
        H[j * N + i] = h;
      }
      if (j % 128 === 127) yield j / N * .5;
    }
    /* 2. landmarks */
    const P = PLACES, hAt = (x, z) => H[idx(x, z)];
    plateau(0, 0, 105, 215, VILLAGE_Y, .5);
    raise(118, -66, 8, 62, 13);                                            // sledging hill beside the village
    plateau(P.tree.x, P.tree.z, 150, 260, 24, 3); raise(P.tree.x, P.tree.z, 44, 150, 24); plateau(P.tree.x, P.tree.z, 40, 62, 48.5, .5);
    plateau(P.caps.x, P.caps.z, 85, 190, 20, 4);
    plateau(P.plain.x, P.plain.z, 170, 330, 34, 5);
    plateau(P.birches.x, P.birches.z, 40, 130, 19, 3);
    plateau(P.stones.x, P.stones.z, 30, 110, hAt(P.stones.x, P.stones.z) + 7);
    plateau(P.pools.x, P.pools.z, 48, 140, 38, .6);
    plateau(P.ice.x + 20, P.ice.z, 40, 120, 44, .6);
    each(P.raven.x, P.raven.z, 190, (k, d, X, Z) => { const a = Math.atan2(Z - P.raven.z, X - P.raven.x), w = 1 - sstep(24, 50 + 14 * noise(Math.cos(a) * 1.4 + 3, Math.sin(a) * 1.4), d + 5 * noise(X * .06, Z * .06)); H[k] = lerp(H[k], 22, (1 - sstep(80, 190, d)) * .7) + 56 * w; });
    // Black Wood: crags either side of a gully that runs to the den
    const gully = lineField([spline([[-470, -372], [-520, -410], [-606, -512], [-700, -610]], 10)], 90);
    plateau(-690, -600, 60, 180, 40, 6);
    each(-590, -500, 270, (k, d, X, Z) => { const g = Math.min(gully.D[k], 90), w = (1 - sstep(150, 270, d)); H[k] += w * sstep(10, 46, g) * (10 + 34 * ridged(X * .009, Z * .009, 4)); });
    plateau(P.den.x, P.den.z, 20, 46, 40, .3);
    each(P.den.x - 34, P.den.z - 28, 60, (k, d) => { H[k] += 30 * (1 - sstep(12, 44, d)); });
    plateau(P.den.x - 8, P.den.z - 7, 10.5, 19, 40, 0);
    // the frozen fall drops down a cliff at the west end
    each(P.ice.x - 40, P.ice.z, 150, (k, d, X, Z) => { H[k] += 62 * sstep(P.ice.x - 34, P.ice.x - 52, X + 5 * noise(Z * .05, 3)) * (1 - sstep(60, 150, d)); });
    for (const h of HOMES) { h.y = hAt(h.x, h.z); plateau(h.x, h.z, 13, 40, h.y, .15); }
    yield .56;

    /* 3. ice: lake, river, fjord */
    each(P.lake.x, P.lake.z, 190, (k, d, X, Z) => {
      const a = Math.atan2(Z - P.lake.z, X - P.lake.x), R = 88 + 13 * noise(Math.cos(a) * 1.3 + 9, Math.sin(a) * 1.3) + 5 * noise(Math.cos(a) * 4, Math.sin(a) * 4 + 6), e = R - d;
      iceD[k] = Math.max(iceD[k], e);
      H[k] = e > 0 ? LAKE_Y : lerp(LAKE_Y + .15 - e * .02, Math.max(H[k], LAKE_Y + .6), sstep(0, 46, -e));
    });
    const riv = (pts, y0, y1) => { const l = spline(pts, 10); l.forEach((p, i) => p.v = lerp(y0, y1, i / (l.length - 1))); return l; };
    const river = lineField([riv([[-846, -80], [-760, -56], [-660, -30], [-560, 14], [-440, 2], [-340, 30], [-250, 42]], 43.5, LAKE_Y), riv([[-196, 124], [-236, 230], [-176, 370], [-222, 520], [-186, 640], [-172, 730]], LAKE_Y, SEA_Y)], 60);
    for (let k = 0; k < N * N; k++) if (river.D[k] < 60) { const e = 5.6 - river.D[k], v = river.V[k]; iceD[k] = Math.max(iceD[k], e); if (iceD[k] < 20) H[k] = e > 0 ? Math.min(v, iceD[k] > 6 ? H[k] : v) : lerp(v + .12, H[k], sstep(0, 50, -e)); }
    const fj = [[-172, 850, 84], [-150, 1000, 110], [-90, 1160, 140], [-40, 1300, 170]];
    const fl = spline(fj.map(f => [f[0], f[1]]), 24); fl.forEach((p, i) => p.v = lerp(84, 170, i / (fl.length - 1)));
    const fjord = lineField([fl], 420);
    for (let k = 0; k < N * N; k++) if (fjord.D[k] < 420) { const X = wx(k % N), Z = wx((k / N) | 0), e = fjord.V[k] + 12 * noise(X * .012, Z * .012) - fjord.D[k]; iceD[k] = Math.max(iceD[k], e); H[k] = e > 0 ? SEA_Y : lerp(SEA_Y + .2, H[k], sstep(0, 170, -e)); }
    // three small hot pools, kept as bowls (water is added as discs)
    W.POOLS = [[694, 224, 9], [712, 240, 6.5], [700, 246, 5]].map(([x, z, r]) => { const y = hAt(x, z) - .1; each(x, z, r + 5, (k, d) => { H[k] = Math.min(H[k], y - 1.2 * (1 - sstep(r - 3, r + 2, d))); }); return { x, z, r, y: y - .35 }; });
    yield .64;

    /* 4. paths: take a smoothed height along the line and ease the ground onto it */
    for (const p of PATHS) {
      const h = p.pts.map(q => hAt(q.x, q.z)); for (let it = 0; it < 6; it++) for (let i = 1; i < h.length - 1; i++) h[i] = (h[i - 1] + h[i] * 2 + h[i + 1]) / 4;
      p.pts.forEach((q, i) => q.v = h[i]);
    }
    const pf = lineField(PATHS.map(p => p.pts), 24);
    for (let k = 0; k < N * N; k++) { const d = pf.D[k]; pathD[k] = Math.min(d, 99); if (d < 13 && iceD[k] < 0) H[k] = lerp(H[k], pf.V[k], (1 - sstep(1.5, 13, d)) * .85); }
    each(0, 0, 60, (k, d, X, Z) => { pathD[k] = Math.min(pathD[k], Math.max(0, d - 15), Math.abs(d - 41 - 1.5 * noise(X * .05, Z * .05)) + .7); });
    yield .7;

    /* 5. forest density and gloom */
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = wx(i), z = wx(j), r = hyp(x, z);
      let d = .66 + .62 * noise(x * .0058 + 2, z * .0058) + .3 * noise(x * .019, z * .019);
      const hx = H[j * N + Math.min(N - 1, i + 2)] - H[j * N + Math.max(0, i - 2)], hz = H[Math.min(N - 1, j + 2) * N + i] - H[Math.max(0, j - 2) * N + i], sl = hyp(hx, hz) / (4 * CELL);
      d *= 1 - sstep(.75, 1.15, sl); d *= 1 - sstep(110, 190, H[k] + 14 * noise(x * .01, z * .01)); d *= sstep(3, 9, pathD[k]); d *= sstep(2, 11, -iceD[k]);
      d *= sstep(82, 118, r + 9 * noise(x * .03, z * .03)); if (r < 260) d = Math.max(d, .8 * sstep(100, 122, r) * (1 - sstep(170, 250, r)) * sstep(3, 9, pathD[k]) * sstep(2, 11, -iceD[k]));
      const cut = (p, a, b, f = 1) => { d *= 1 - f * (1 - sstep(a, b, hyp(x - p.x, z - p.z))); };
      cut(P.tree, 50, 78); cut(P.caps, 78, 130, .8); cut(P.plain, 150, 260, .97); cut(P.stones, 26, 44); cut(P.pools, 34, 60); cut(P.raven, 40, 75); cut(P.den, 20, 32); cut(P.ice, 34, 66); cut({ x: 118, z: -66 }, 26, 56, .95);
      for (const h of HOMES) cut(h, 13, 22);
      dens[k] = clamp(d);
      gloom[k] = 1 - sstep(130, 235, hyp(x + 585, z + 500) + 20 * noise(x * .02, z * .02));
    }
    yield .8;
    buildTextures(); yield 1;
  }

  /* B-spline surface, identical to the one the vertex shader draws */
  const w4 = f => { const g = 1 - f, f2 = f * f, f3 = f2 * f; return [g * g * g / 6, (3 * f3 - 6 * f2 + 4) / 6, (-3 * f3 + 3 * f2 + 3 * f + 1) / 6, f3 / 6]; };
  const mir = i => clamp(i < 0 ? -1 - i : i >= N ? 2 * N - 1 - i : i, 0, N - 1);
  function heightAt(x, z) {
    const u = (x + HALF) / CELL - .5, v = (z + HALF) / CELL - .5, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
    const a = 1 - f, f2 = f * f, f3 = f2 * f, x0 = a * a * a / 6, x1 = (3 * f3 - 6 * f2 + 4) / 6, x2 = (-3 * f3 + 3 * f2 + 3 * f + 1) / 6, x3 = f3 / 6;
    const b = 1 - g, g2 = g * g, g3 = g2 * g, y0 = b * b * b / 6, y1 = (3 * g3 - 6 * g2 + 4) / 6, y2 = (-3 * g3 + 3 * g2 + 3 * g + 1) / 6, y3 = g3 / 6;
    const row = j => { const q = mir(j) * N; return H[q + mir(i - 1)] * x0 + H[q + mir(i)] * x1 + H[q + mir(i + 1)] * x2 + H[q + mir(i + 2)] * x3; };
    return row(j - 1) * y0 + row(j) * y1 + row(j + 1) * y2 + row(j + 2) * y3;
  }
  const slopeAt = (x, z, out) => { const e = .8, a = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), b = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); out[0] = a; out[1] = b; return out; };

  function buildTextures() {
    // wide blur for soft ambient occlusion in the hollows
    const B = new Float32Array(H), tmp = new Float32Array(N), R = 9;
    for (let pass = 0; pass < 2; pass++) for (let axis = 0; axis < 2; axis++) for (let j = 0; j < N; j++) {
      const at = i => axis ? i * N + j : j * N + i; let s = 0; for (let i = -R; i <= R; i++) s += B[at(mir(i))];
      for (let i = 0; i < N; i++) { tmp[i] = s / (2 * R + 1); s += B[at(mir(i + R + 1))] - B[at(mir(i - R))]; } for (let i = 0; i < N; i++) B[at(i)] = tmp[i];
    }
    const nt = new Uint16Array(N * N * 4), bt = new Uint8Array(N * N * 4), hf = T.DataUtils.toHalfFloat, h = (i, j) => H[mir(j) * N + mir(i)];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, q = k * 4;
      const dx = ((h(i + 1, j - 1) - h(i - 1, j - 1)) + 4 * (h(i + 1, j) - h(i - 1, j)) + (h(i + 1, j + 1) - h(i - 1, j + 1))) / (12 * CELL), dz = ((h(i - 1, j + 1) - h(i - 1, j - 1)) + 4 * (h(i, j + 1) - h(i, j - 1)) + (h(i + 1, j + 1) - h(i + 1, j - 1))) / (12 * CELL), l = 1 / Math.sqrt(1 + dx * dx + dz * dz);
      nt[q] = hf(-dx * l); nt[q + 1] = hf(-dz * l); nt[q + 2] = hf(clamp(1 - (B[k] - H[k]) * .075, .35, 1)); nt[q + 3] = hf(gloom[k]);
      bt[q] = dens[k] * 255; bt[q + 1] = clamp(pathD[k] / 10) * 255; bt[q + 2] = clamp(iceD[k] / 20 + .5) * 255; bt[q + 3] = 255;
    }
    const ht = new T.DataTexture(H, N, N, T.RedFormat, T.FloatType); ht.internalFormat = 'R32F'; ht.minFilter = ht.magFilter = T.NearestFilter; ht.needsUpdate = true; U.uHeight.value = ht;
    const n = new T.DataTexture(nt, N, N, T.RGBAFormat, T.HalfFloatType); n.wrapS = n.wrapT = T.MirroredRepeatWrapping; n.minFilter = T.LinearMipmapLinearFilter; n.magFilter = T.LinearFilter; n.generateMipmaps = true; n.anisotropy = 4; n.needsUpdate = true; U.uNorT.value = n;
    const b = new T.DataTexture(bt, N, N, T.RGBAFormat); b.wrapS = b.wrapT = T.MirroredRepeatWrapping; b.minFilter = T.LinearMipmapLinearFilter; b.magFilter = T.LinearFilter; b.generateMipmaps = true; b.needsUpdate = true; U.uBio.value = b;
  }

  /* ---------- collision ---------- */
  const CC = 8, CN = Math.ceil(SIZE / CC), cells = new Map();
  const ck = (x, z) => Math.floor((z + HALF) / CC) * CN + Math.floor((x + HALF) / CC);
  const put = (c, x, z, r) => { for (let a = Math.floor((x - r + HALF) / CC); a <= Math.floor((x + r + HALF) / CC); a++) for (let b = Math.floor((z - r + HALF) / CC); b <= Math.floor((z + r + HALF) / CC); b++) { const k = b * CN + a; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(c); } };
  W.addCircle = (x, z, r, top = 1e9, o) => { const c = { x, z, r, top, ...o }; put(c, x, z, r + 1); return c; };
  W.addBox = (x, z, hw, hd, ry, top = 1e9, o) => { const c = { x, z, hw, hd, c: Math.cos(ry), s: Math.sin(ry), top, box: true, ...o }; put(c, x, z, hyp(hw, hd) + 1); return c; };
  /* push a disc of radius r out of whatever it overlaps; returns the last thing hit */
  W.collide = (p, r, y) => {
    const l = cells.get(ck(p.x, p.z)); if (!l) return null; let hit = null;
    for (const c of l) {
      if (y > c.top || c.off) continue; const dx = p.x - c.x, dz = p.z - c.z;
      if (!c.box) { const R = r + c.r, d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || .001; p.x = c.x + dx / d * R; p.z = c.z + dz / d * R; hit = c; } }
      else { const u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c, qx = clamp(u, -c.hw, c.hw), qz = clamp(v, -c.hd, c.hd); let ex = u - qx, ez = v - qz, d2 = ex * ex + ez * ez;
        if (d2 < r * r) { let nu, nv; if (d2 < 1e-6) { const a = c.hw - Math.abs(u), b = c.hd - Math.abs(v); if (a < b) { nu = Math.sign(u || 1) * (c.hw + r); nv = v; } else { nu = u; nv = Math.sign(v || 1) * (c.hd + r); } } else { const d = Math.sqrt(d2); nu = qx + ex / d * r; nv = qz + ez / d * r; } p.x = c.x + nu * c.c + nv * c.s; p.z = c.z - nu * c.s + nv * c.c; hit = c; } }
    }
    return hit;
  };
  W.blockedAt = (x, z, r, y = -1e9, solidOnly) => { const l = cells.get(ck(x, z)); if (l) for (const c of l) { if (y > c.top || c.off || (solidOnly && !c.solid)) continue; const dx = x - c.x, dz = z - c.z; if (!c.box) { if (dx * dx + dz * dz < (r + c.r) ** 2) return c; } else { const u = dx * c.c - dz * c.s, v = dx * c.s + dz * c.c; if (Math.abs(u) < c.hw + r && Math.abs(v) < c.hd + r) return c; } } return null; };

  /* surfaces above the ground you can stand on: bridges, giant caps, porches */
  const decks = W.decks = [];
  W.groundAt = (x, z, y = 1e9) => {
    let h = heightAt(x, z), on = null;
    for (const d of decks) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz > d.R * d.R) continue; const t = d.top(dx, dz); if (t !== null && t > h && y > t - (d.step ?? .7)) { h = t; on = d; } }
    return on ? { h, on } : { h, on: null };
  };

  Object.assign(W, { SIZE, N, CELL, HALF, H, pathD, iceD, dens, gloom, heightAt, slopeAt, bi, worldGen: generate, eachCell: each,
    pathAt: (x, z) => bi(pathD, x, z), iceAt: (x, z) => bi(iceD, x, z), densAt: (x, z) => bi(dens, x, z), gloomAt: (x, z) => bi(gloom, x, z) });
})();
