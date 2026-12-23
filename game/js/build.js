'use strict';
/* Building blocks: windows, doors, roofs, houses, lamps and the small wooden things around them. */
(() => {
  const { Geo, RNG, noise, clamp, lerp, sstep, TAU, amanita } = W;
  const C = { log: 0x8a5c3a, dark: 0x4b3122, plank: 0x94683f, red: 0xa62a1c, ochre: 0xcf9230, teal: 0x2d6876, sage: 0x64845a, plum: 0x74384e, trim: 0xf6eedc, stone: 0x7d7b84, glass: 0xffb04a, iron: 0x26262c, gold: 0xe2a531, green: 0x2a5a3a, rope: 0xb99a6a, straw: 0xd9b45e, ice: 0xb8dcf2 };
  const SN = { c: 0xf0f5ff, s: 1 }, warm = [1, .60, .24];

  const win = (g, x, y, z, yaw, w, h, l, o = {}) => g.at(x, y, z, yaw, 1, () => {
    const t = .07, c = o.c ?? C.trim; g.sbox(0, 0, .02, w, h, .05, { c: C.glass, e: .6, l });
    g.box(0, h / 2 + t * .6, .06, w + t * 3, t * 1.3, .13, { c, s: .55 }); g.box(0, -h / 2 - t * .6, .09, w + t * 3.4, t * 1.3, .2, { c, s: .8 }); for (const s of [-1, 1]) g.sbox(s * (w / 2 + t / 2), 0, .06, t, h, .1, { c });
    g.sbox(0, 0, .055, .045, h, .04, { c }); g.sbox(0, h * .08, .055, w, .045, .04, { c }); g.ell(0, -h / 2 + .02, .13, w * .52, .06, .08, 8, 4, SN);
    if (o.shut) for (const s of [-1, 1]) { g.box(s * (w / 2 + .26), 0, .05, .32, h + .1, .05, { c: o.shut }); g.sbox(s * (w / 2 + .26), h * .25, .08, .26, .05, .03, { c }); g.sbox(s * (w / 2 + .26), -h * .25, .08, .26, .05, .03, { c }); }
  });
  const roundWin = (g, x, y, z, yaw, r, l, c = C.plank) => g.at(x, y, z, yaw, 1, () => { const P = []; for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; P.push([Math.cos(a) * r, Math.sin(a) * r, .05]); } g.tube(P, .055, 5, { c, s: .3 }); g.push(0, 0, .03, Math.PI / 2); g.cyl(0, 0, 0, r, r, .03, 14, { c: C.glass, e: .6, l }); g.pop(); g.sbox(0, 0, .07, .04, r * 2, .03, { c }); g.sbox(0, 0, .07, r * 2, .04, .03, { c }); });
  const wreath = (g, x, y, z, r = .24) => { const P = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU; P.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); } g.tube(P, r * .3, 6, { c: C.green, s: .5 }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.ell(x + Math.cos(a) * r, y + Math.sin(a) * r, z + r * .26, .03, .03, .03, 5, 3, { c: 0xd01c14, g: .4 }); } for (const s of [-1, 1]) g.ell(x + s * .07, y - r * 1.02, z + .07, .08, .05, .035, 6, 4, { c: 0xd01c14 }); };
  const door = (g, x, y, z, yaw, o = {}) => g.at(x, y, z, yaw, 1, () => {
    const w = o.w ?? .95, h = o.h ?? 1.75, c = o.c ?? C.red; g.box(0, h / 2, .03, w, h, .09, { c, b: .02 }); for (let i = -1; i <= 1; i++) g.sbox(i * w * .25, h / 2, .082, .02, h * .96, .01, { c: C.dark });
    for (const s of [-1, 1]) g.box(s * (w / 2 + .07), h / 2, .05, .13, h + .1, .16, { c: C.trim }); g.box(0, h + .09, .06, w + .36, .17, .2, { c: C.trim, s: .7 }); g.ell(w * .34, h * .47, .12, .035, .035, .035, 6, 4, { c: C.gold, g: .6 }); g.box(0, -.06, .42, w + .5, .16, .7, { c: C.stone, s: .5 }); if (o.wreath !== false) wreath(g, 0, h * .7, .13);
  });
  const lantern = (g, x, y, z, l, s = 1) => g.at(x, y, z, 0, s, () => { g.sbox(0, 0, 0, .15, .2, .15, { c: C.glass, e: .9, l }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.sbox(a * .085, 0, b * .085, .022, .24, .022, { c: C.iron }); g.sbox(0, -.125, 0, .21, .03, .21, { c: C.iron }); g.lathe(0, .12, 0, [[.15, 0], [.05, .09], [.0001, .1]], 6, { c: C.iron, s: .8 }); });
  const icicles = (g, a, b, n, q) => { for (let i = 0; i < n; i++) { const t = (i + q()) / n, h = q.range(.12, .5) * (q.chance(.25) ? 1.5 : 1); g.at(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), [Math.PI, 0, 0], 1, () => g.cone(0, 0, 0, .025 + h * .06, h, 5, { c: C.ice, g: .75 })); } };
  /* string of bulbs along a sagging line */
  const strand = (g, a, b, sag, n, l, cols) => { const P = [], at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]; for (let i = 0; i <= 8; i++) P.push(at(i / 8)); g.tube(P, .014, 3, { c: C.dark }); for (let i = 1; i < n; i++) { const p = at(i / n); g.ell(p[0], p[1] - .07, p[2], .055, .075, .055, 6, 4, { c: cols[i % cols.length], e: .85, l }); } };
  const garland = (g, a, b, sag, n, o = {}) => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } g.tube(P, o.r ?? .08, 5, { c: C.green, s: .55 }); for (let i = 1; i < n; i++) { const t = i / n; g.ell(lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t) - .02, lerp(a[2], b[2], t) + .07, .04, .04, .04, 5, 4, i % 3 ? { c: 0xd01c14, g: .4 } : { c: 0xffc86a, e: .8, l: o.l || 0 }); } };

  /* pitched roof with a plump blanket of snow; ridge runs along z */
  const roof = (g, w, d, h, rh, o = {}) => {
    const ov = o.ov ?? .55, hw = w / 2 + ov, hd = d / 2 + ov, k = rh / (w / 2), Y = x => h + rh - k * x - .16 * Math.sin(Math.PI * Math.min(1, x / hw)) + .1 * sstep(hw * .7, hw, x), th = o.snow ?? .36, sd = o.seed || 1, c = o.c ?? C.dark;
    for (const s of [-1, 1]) {
      const zz = u => (s > 0 ? u - .5 : .5 - u) * 2 * hd;
      g.surf(1, 6, (u, v) => [s * v * hw, Y(v * hw) + .1, zz(u)], { c, s: .3 }); g.surf(1, 6, (u, v) => [s * v * hw, Y(v * hw) - .04, zz(1 - u)], { c });
      g.surf(9, 7, (u, v) => { const eu = Math.min(u, 1 - u) * 2 * hd, ev = (1 - v) * hw, t = th * (.8 + .5 * noise(u * 4 + sd, v * 3 + s * 3 + sd)) * Math.sqrt(clamp(eu / .4)) * Math.sqrt(clamp(ev / .34 + .02)); return [s * (v * hw + .05), Y(v * hw) + .06 + t, zz(u) * 1.015]; }, SN);
      for (const e of [-1, 1]) { const P = []; for (let i = 0; i <= 5; i++) P.push([s * i / 5 * hw, Y(i / 5 * hw) + .02, e * hd]); g.tube(P, .1, 4, { c: o.trim ?? C.trim, s: .3 }); }
      icicles(g, [s * hw, Y(hw) - .03, -hd], [s * hw, Y(hw) - .03, hd], Math.round(d * 1.7), RNG(sd * 7 + s));
    }
    if (o.finial !== false) for (const e of [-1, 1]) g.tube([[0, h + rh - .1, e * hd], [0, h + rh + .45, e * (hd + .12)], [0, h + rh + .72, e * (hd + .42)], [0, h + rh + .6, e * (hd + .68)]], [.1, .1, .09, .05], 5, { c: o.trim ?? C.trim, s: .5 });
    return Y;
  };
  const gableWall = (g, w, h, Y, z, c, s) => g.surf(8, 2, (u, v) => { const x = (s > 0 ? u - .5 : .5 - u) * w; return [x, lerp(h - .02, Y(Math.abs(x)) + .02, v), z]; }, { c });
  const chimney = (g, x, y, z, h, c = C.stone) => { g.box(x, y + h / 2, z, .62, h, .62, { c, s: .25, b: .05 }); g.box(x, y + h, z, .8, .16, .8, { c, s: .9, b: .04 }); g.ell(x, y + h + .1, z, .36, .1, .36, 10, 4, SN); return [x, y + h + .25, z]; };
  const drift = (g, r0, r1, h, seg = 18, q = 1) => g.lathe(0, 0, 0, [[r1, -.25], [lerp(r0, r1, .55), h * .45], [r0, h]], seg, { ...SN, wob: a => 1 + .12 * Math.sin(a * 2 + q) + .06 * Math.sin(a * 5 + q * 2) });

  /* board or log cottage. Front (door) faces +z. */
  function cottage(g, o) {
    const { w = 5, d = 5.6, h = 2.5, rh = 2.3, c = C.red, log = false, l = 0, shut = C.teal, seed = 1, ch = [.9, -.8], dc = C.teal } = o, q = RNG(seed), base = .35;
    g.push(0, base, 0); g.box(0, -.35, 0, w + .3, .8, d + .3, { c: C.stone, s: .35, b: .08 });
    const Y = roof(g, w, d, h, rh, { seed, trim: log ? C.plank : C.trim, c: C.dark, ov: o.ov });
    if (log) {
      g.sbox(0, h / 2, 0, w - .16, h, d - .16, { c: C.dark }); const R = .165, n = Math.floor(h / (R * 1.82)); for (let i = 0; i < n; i++) { const y = R + i * R * 1.82, cc = [C.log, 0x7e5334, 0x93643f][i % 3]; for (const s of [-1, 1]) { g.tube([[-w / 2 - .28, y, s * d / 2], [w / 2 + .28, y, s * d / 2]], R, 7, { c: cc, s: .2 }); g.tube([[s * w / 2, y + R * .9, -d / 2 - .28], [s * w / 2, y + R * .9, d / 2 + .28]], R, 7, { c: cc, s: .2 }); } }
    } else { g.sbox(0, h / 2, 0, w, h, d, { c }); const cc = W.mul3(W.col(c), .8); for (let x = -w / 2 + .3; x < w / 2 - .1; x += .46) for (const s of [-1, 1]) g.sbox(x, h / 2, s * (d / 2 + .02), .06, h, .05, { c: cc }); for (let z = -d / 2 + .3; z < d / 2 - .1; z += .46) for (const s of [-1, 1]) g.sbox(s * (w / 2 + .02), h / 2, z, .05, h, .06, { c: cc }); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(a * w / 2, h / 2, b * d / 2, .17, h, .17, { c: C.trim }); for (const s of [-1, 1]) g.box(0, h, s * (d / 2 + .03), w + .1, .14, .1, { c: C.trim }); }
    for (const s of [-1, 1]) gableWall(g, w, h, Y, s * d / 2, log ? C.plank : c, s);
    const dx = o.door ?? -w * .22; door(g, dx, 0, d / 2 + .06, 0, { c: dc }); lantern(g, dx + .85, 1.62, d / 2 + .3, l, 1); g.sbox(dx + .85, 1.8, d / 2 + .18, .04, .04, .26, { c: C.iron });
    win(g, w * .22, 1.32, d / 2 + .06, 0, .82, .9, l, { shut, c: log ? C.trim : C.trim }); if (rh > 1.7) roundWin(g, 0, h + rh * .36, d / 2 + .03, 0, .3, l, C.trim);
    for (const s of [-1, 1]) for (let i = 0; i < (d > 6.5 ? 2 : 1); i++) win(g, s * (w / 2 + .06), 1.35, d > 6.5 ? (i - .5) * d * .45 : 0, s * Math.PI / 2, .85, .9, l, { c: C.trim }); win(g, 0, 1.4, -d / 2 - .06, Math.PI, .8, .8, l, {});
    garland(g, [-w / 2, h - .06, d / 2 + .16], [w / 2, h - .06, d / 2 + .16], .16, 13, { l });
    const cx = ch[0] * w * .25, cp = chimney(g, cx, Y(Math.abs(cx)) - .5, ch[1] * d * .25, 1.75);
    if (q.chance(.7)) { const sx = q.chance(.5) ? 1 : -1; for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - r; i++) g.tube([[sx * (w / 2 + .28), .14 + r * .22, -d * .32 + (i + r * .5) * .26], [sx * (w / 2 + .82), .14 + r * .22, -d * .32 + (i + r * .5) * .26]], .125, 6, { c: i % 2 ? 0xa87850 : 0x8c6040, s: r === 3 ? .9 : .3 }); }
    g.pop(); drift(g, Math.max(w, d) * .62, Math.max(w, d) * .84, .34, 18, seed); g.push(0, base, 0); const out = { chimney: [cp[0], cp[1] + base, cp[2]], door: [dx, d / 2 + 1.1], hw: w / 2 + .3, hd: d / 2 + .3, top: h + rh + base }; g.pop(); return out;
  }

  /* toadstool cottage */
  function capHouse(g, o) {
    const { R = 3.7, h = 3.7, r = 1.9, red = 0xc4160c, l = 0, seed = 1, dc = C.teal, tilt = 0 } = o, q = RNG(seed), cr = 0xf3e8d2; const fat = y => r * (1.26 - .3 * sstep(0, h * .5, y) - .06 * sstep(h * .5, h, y));
    g.lathe(0, 0, 0, [[fat(0) * 1.03, -.4], [fat(0) * 1.02, .1], [fat(.6), .6], [fat(1.4), 1.4], [fat(2.2), 2.2], [fat(3) * .99, Math.min(3, h * .86)], [fat(h), h + .3]], 22, { c: cr, s: .12, wob: a => 1 + .02 * Math.sin(a * 5 + seed) });
    for (let i = 0; i < 3; i++) g.lathe(0, .28 + i * .3, 0, [[fat(.3 + i * .3) * 1.005, -.05], [fat(.3 + i * .3) * 1.075, 0], [fat(.4 + i * .3) * .99, .09]], 22, { c: 0xfffaf0, s: .8, wob: a => 1 + .02 * Math.sin(a * 11 + i * 2) });   // scales of the volva
    g.at(0, h - .1, 0, [tilt, q() * TAU, tilt * .6], 1, () => { amanita(g, { R, h: .3, r: r * .5, seg: 26, warts: 24, dome: .62, red, glow: .09, seed, stem: false, snow: .36, gloss: .3 }); });
    g.lathe(0, h * .64, 0, [[r * 1.62, -.34], [r * 1.5, -.24], [r * .98, .12]], 26, { c: 0xfbf3e2, s: .62, wob: a => 1 + .035 * Math.sin(a * 13) + .03 * Math.sin(a * 4) });
    const z0 = fat(.9); door(g, 0, .12, z0 + .02, 0, { c: dc, w: .92, h: 1.6 }); g.box(0, .9, z0 - .2, 1.2, 1.9, .5, { c: C.trim }); lantern(g, .86, 1.62, z0 + .14, l); g.sbox(.86, 1.8, z0 + .02, .04, .04, .26, { c: C.iron });
    for (const [a, y, s] of [[1.15, 1.35, .36], [-1.15, 1.35, .36], [2.5, 1.35, .33], [-2.5, 1.35, .33], [.62, h * .83, .22], [-.62, h * .83, .22]]) { const f = fat(y) + .02; roundWin(g, Math.sin(a) * f, y, Math.cos(a) * f, a, s, l); }
    const ca = 2.2 + q(), rr = R * .46, cy = h + R * .5; g.tube([[Math.sin(ca) * rr, cy - .5, Math.cos(ca) * rr], [Math.sin(ca) * rr, cy + .6, Math.cos(ca) * rr], [Math.sin(ca) * rr * 1.12, cy + 1.0, Math.cos(ca) * rr * 1.12], [Math.sin(ca) * rr * 1.12, cy + 1.5, Math.cos(ca) * rr * 1.12]], .17, 8, { c: 0x3a3a42, s: .3 }); const top = [Math.sin(ca) * rr * 1.12, cy + 1.62, Math.cos(ca) * rr * 1.12]; g.cone(top[0], top[1] + .06, top[2], .3, .24, 8, { c: 0x3a3a42, s: 1 });
    drift(g, r * 1.22, r * 1.95, .3, 20, seed); return { chimney: [top[0], top[1] + .1, top[2]], door: [0, z0 + 1.1], round: r * 1.24, top: h + R * .62, eave: R };
  }

  /* toadstool street lamp */
  const lampPost = (g, l, s = 1) => { g.with({ l }, () => amanita(g, { R: .5, h: 2.7, r: .075, seg: 14, warts: 11, dome: .6, glow: 1, seed: l, snow: .42 })); g.with(SN, () => g.lathe(0, 0, 0, [[.5, -.1], [.26, .1], [.08, .22]], 10)); };
  const gate = (g, l, wd = 5) => { for (const s of [-1, 1]) { g.tube([[s * wd / 2, -.3, 0], [s * wd / 2 * .98, 2, 0], [s * wd / 2, 4, 0]], [.24, .2, .18], 8, { c: C.log, s: .4 }); g.lathe(s * wd / 2, 0, 0, [[.75, -.1], [.45, .16], [.2, .34]], 10, SN); lantern(g, s * (wd / 2 - .42), 2.9, .1, l, 1.5); } g.tube([[-wd / 2 - .7, 3.9, 0], [0, 4.5, 0], [wd / 2 + .7, 3.9, 0]], .2, 8, { c: C.log, s: 1 }); garland(g, [-wd / 2, 3.8, .22], [wd / 2, 3.8, .22], .35, 16, { r: .13, l }); g.at(0, 4.6, .1, 0, 1, () => antlers(g, .9, C.trim)); };
  const antlers = (g, s = 1, c = 0xe8dcc4) => { for (const k of [-1, 1]) { g.tube([[k * .08 * s, 0, 0], [k * .3 * s, .35 * s, -.12 * s], [k * .5 * s, .8 * s, -.1 * s], [k * .42 * s, 1.2 * s, .08 * s]], [.05 * s, .045 * s, .035 * s, .012 * s], 5, { c }); for (const [a, b] of [[[.24, .26, -.09], [.2, .52, .16]], [[.42, .6, -.12], [.7, .86, -.02]], [[.49, .85, -.08], [.68, 1.12, .1]]]) g.tube([[k * a[0] * s, a[1] * s, a[2] * s], [k * b[0] * s, b[1] * s, b[2] * s]], [.032 * s, .008 * s], 4, { c }); } };

  const stall = (g, c1, l, seed) => { const q = RNG(seed); for (const a of [-1, 1]) for (const b of [-1, 1]) g.sbox(a * 1.35, 1.15 + (b < 0 ? .22 : 0), b * .8, .1, 2.3 + (b < 0 ? .44 : 0), .1, { c: C.plank }); g.box(0, .95, .75, 2.9, .1, .75, { c: C.plank, s: .2 }); g.sbox(0, .5, 1.05, 2.8, .85, .06, { c: c1 });
    g.surf(12, 3, (u, v) => [(u - .5) * 3.3, 2.78 - v * .62 - .07 * Math.sin(v * Math.PI) - (v > .99 ? .16 : 0), -1.05 + v * 2.35, Math.floor(u * 11.99) % 2 ? 0xf7efdf : c1, .5], { c: c1 }); g.surf(8, 3, (u, v) => { const e = Math.min(u, 1 - u) * 3.3, t = .16 * Math.sqrt(clamp(e / .4)) * Math.sqrt(clamp((1 - v) / .3)) * Math.sqrt(clamp(v / .1 + .3)); return [(u - .5) * 3.2, 2.8 - v * .5 + t, -1.0 + v * 1.75]; }, SN);
    lantern(g, -1.1, 1.95, 1.05, l); lantern(g, 1.1, 1.95, 1.05, l); for (let i = 0; i < 9; i++) { const x = -1.2 + i * .3, k = q.int(0, 3); if (k === 0) g.at(x, 1, .75, q() * 6, .55, () => amanita(g, { R: .2, h: .3, r: .04, seg: 8, warts: 6 })); else if (k === 1) g.cyl(x, 1, .75, .05, .05, .24, 6, { c: 0xf4e2c0, e: .12 }); else if (k === 2) { g.ell(x, 1.07, .75, .11, .07, .11, 8, 5, { c: 0xb8743a, s: .1 }); g.ell(x, 1.12, .75, .08, .03, .08, 7, 4, { c: 0xfff4e4 }); } else g.box(x, 1.1, .75, .18, .2, .18, { c: [C.red, C.teal, C.ochre][i % 3] }); } };
  const bench = (g, w = 1.8) => { g.box(0, .46, 0, w, .09, .42, { c: C.plank, s: .55 }); for (const s of [-1, 1]) g.box(s * w * .36, .2, 0, .1, .46, .36, { c: C.dark }); };
  const logSeat = (g, w = 1.9) => { g.tube([[-w / 2, .27, 0], [w / 2, .27, 0]], .27, 9, { c: 0x6d4a33, s: .62 }); for (const s of [-1, 1]) g.at(s * w / 2, .27, 0, 0, 1, () => g.ell(0, 0, 0, .04, .23, .23, 8, 5, { c: 0xc9a274 })); };
  const barrel = (g, x, z, s = 1) => { g.lathe(x, 0, z, [[0, 0], [.27 * s, 0], [.33 * s, .4 * s], [.27 * s, .8 * s], [0, .8 * s]], 12, { c: 0x8c6242, s: .5 }); for (const y of [.16, .62]) g.lathe(x, y * s, z, [[.31 * s, 0], [.325 * s, .03 * s], [.31 * s, .06 * s]], 12, { c: C.iron }); g.ell(x, .82 * s, z, .26 * s, .08 * s, .26 * s, 9, 4, SN); };
  const fence = (g, pts, o = {}) => { for (let i = 0; i < pts.length; i++) { const p = pts[i]; g.tube([[p[0], p[1] - .3, p[2]], [p[0], p[1] + 1.15, p[2]]], .075, 6, { c: 0x7a5538, s: .3 }); g.ell(p[0], p[1] + 1.18, p[2], .11, .07, .11, 7, 4, SN); if (i) { const a = pts[i - 1]; if (hyp3(a, p) > (o.gap || 4)) continue; for (const y of [.45, .85]) g.tube([[a[0], a[1] + y, a[2]], [p[0], p[1] + y, p[2]]], .045, 5, { c: 0x8a6242, s: .85 }); } } };
  const hyp3 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  const gift = (g, c, r) => { g.box(0, .24, 0, .52, .48, .44, { c, s: .12, b: .035 }); g.box(0, .24, 0, .1, .5, .46, { c: r, b: .01 }); g.box(0, .24, 0, .54, .5, .1, { c: r, b: .01 }); for (const s of [-1, 1]) g.ell(s * .09, .54, 0, .1, .055, .05, 7, 4, { c: r }); };
  const snowman = (g, scarf) => { g.ell(0, .42, 0, .5, .46, .5, 14, 9, SN); g.ell(0, 1.08, 0, .36, .33, .36, 12, 8, SN); g.ell(0, 1.58, 0, .26, .25, .26, 12, 8, SN); g.at(0, 1.56, .24, [Math.PI / 2, 0, 0], 1, () => g.cone(0, 0, 0, .045, .3, 6, { c: 0xe8761e })); for (const s of [-1, 1]) { g.ell(s * .09, 1.66, .225, .03, .035, .02, 6, 4, { c: 0x15151a }); g.tube([[s * .3, 1.15, 0], [s * .62, 1.36, .05], [s * .8, 1.34, .1]], [.025, .018, .008], 4, { c: C.dark }); } for (let i = 0; i < 3; i++) g.ell(0, .82 + i * .17, .34 - i * .012, .032, .032, .02, 6, 4, { c: 0x15151a }); const P = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU; P.push([Math.sin(a) * .23, 1.36 + .03 * Math.sin(a * 2), Math.cos(a) * .23]); } g.tube(P, .06, 5, { c: scarf }); g.box(.12, 1.16, .33, .12, .36, .05, { c: scarf, r: [.12, 0, .1] }); g.at(0, 1.74, 0, [.05, 0, .08], 1, () => amanita(g, { R: .36, h: .1, r: .1, seg: 12, warts: 9, stem: false, snow: .4 })); };

  /* the sleigh: used parked in the square and in flight */
  const sleigh = g => {
    const red = 0xb01a12, gold = C.gold; const side = s => { g.surf(12, 5, (u, v) => { const z = lerp(-1.75, 1.45, u), t = v, y0 = .55 + .12 * Math.cos(u * 3), y1 = 1.15 + .75 * Math.pow(1 - u, 2.2) + .55 * Math.pow(u, 5); return [s * (.72 + .12 * Math.sin(t * 2.4)), lerp(y0, y1, t), s > 0 ? -z : z]; }, { c: red, g: .35 }); };
    side(1); side(-1); g.box(0, .56, 0, 1.4, .1, 3.0, { c: C.dark }); g.surf(6, 5, (u, v) => [(.5 - u) * 1.55, lerp(.6, 1.95, v), -1.72 - .28 * v * v], { c: red, g: .35 }); g.surf(6, 5, (u, v) => [(u - .5) * 1.5, lerp(.6, 1.72, v), 1.42 + .42 * v * v], { c: red, g: .35 }); g.surf(6, 4, (u, v) => [(u - .5) * 1.5, lerp(.6, 1.9, v), -1.66 - .26 * v * v], { c: red });
    for (const s of [-1, 1]) { g.tube([[s * .84, 1.92, -1.95], [s * .85, 1.5, -1.1], [s * .85, 1.22, 0], [s * .84, 1.3, 1], [s * .8, 1.72, 1.8]], .05, 6, { c: gold, g: .7, s: .3 }); g.tube([[s * .62, .12, -2.1], [s * .62, .06, -1], [s * .62, .06, 1.1], [s * .62, .2, 1.95], [s * .62, .72, 2.45], [s * .62, 1.1, 2.3], [s * .62, 1.12, 2.0], [s * .62, .92, 1.92]], .05, 6, { c: gold, g: .7 }); for (const z of [-1.1, 0, 1]) g.tube([[s * .62, .06, z], [s * .7, .6, z]], .035, 5, { c: gold, g: .7 }); g.ell(s * .83, 1.02, .6, .03, .16, .16, 8, 6, { c: gold, g: .7 }); }
    g.box(0, 1.0, -.95, 1.3, .16, .7, { c: 0x6a1410 }); g.box(0, 1.42, -1.32, 1.3, .8, .14, { c: 0x6a1410, r: [-.18, 0, 0] }); lantern(g, 0, 1.98, 1.95, 0, 1.5);
  };
  const sack = (g, c = 0x9c2418) => { g.lathe(0, 0, 0, [[.1, -.02], [.66, .06], [.78, .5], [.62, .98], [.24, 1.28], [.3, 1.42], [.05, 1.46]], 14, { c, s: .2, wob: a => 1 + .06 * Math.sin(a * 4) + .03 * Math.sin(a * 9) }); g.lathe(0, 1.26, 0, [[.25, -.04], [.29, 0], [.25, .04]], 12, { c: C.gold }); };
  Object.assign(W, { PAL: C, SN, WARM: warm, B: { win, roundWin, wreath, door, lantern, icicles, strand, garland, roof, gableWall, chimney, drift, cottage, capHouse, lampPost, gate, antlers, stall, bench, logSeat, barrel, fence, gift, snowman, sleigh, sack } });
})();
