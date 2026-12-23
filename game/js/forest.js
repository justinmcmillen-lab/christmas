'use strict';
/* Trees, undergrowth, rocks and the red caps that grow beneath them. */
(() => {
  const T = THREE, { U, Geo, mat, depthMat, RNG, hash2, noise, clamp, lerp, sstep, hyp, TAU, heightAt, densAt, pathAt, iceAt, gloomAt } = W;

  /* ---------- fly agaric, any size: also used for houses, giants and hats ---------- */
  W.amanita = (g, o = {}) => {
    const { R = 1, h = 1.5, r = .16, seg = 18, warts = 16, dome = .62, red = 0xc4160c, glow = 0, seed = 1, stem = true, snow = 0, ring = true, gloss = .45, wd = R > 2 ? [18, 8] : R > .9 ? [12, 6] : R > .3 ? [8, 5] : [6, 4] } = o, q = RNG(seed), H = R * dome;
    if (stem) {
      const cr = 0xf1e6cf; g.lathe(0, 0, 0, [[r * 1.1, -h * .06], [r * 1.75, h * .03], [r * 1.65, h * .1], [r * 1.2, h * .17], [r, h * .3], [r * .86, h * .62], [r * .82, h * .97]], Math.max(8, seg - 6), { c: cr, x: glow ? .5 : 0 });
      for (let i = 0; i < 2; i++) g.lathe(0, h * (.085 + i * .06), 0, [[r * (1.72 - i * .22), -.02 * h], [r * (1.98 - i * .25), 0], [r * (1.5 - i * .2), .03 * h]], Math.max(8, seg - 6), { c: 0xfaf3e2 });
      if (ring) g.lathe(0, h * .66, 0, [[r * 1.75, -h * .1], [r * 1.6, -h * .085], [r * .84, h * .02]], seg, { c: 0xf7eeda, wob: a => 1 + .07 * Math.sin(a * 9) });
    }
    const y = h * .95, prof = [[r * .7, y + H * .12, { c: 0xe9d3b0, e: glow }], [R * .5, y + H * .05, { c: 0xf3e2c4, e: glow }], [R * .9, y - H * .07, { c: 0xf6e8d0, e: glow * .7 }], [R, y - H * .02, { c: 0xf0c8a0 }]];
    for (let i = 0; i <= 7; i++) { const t = i / 7 * Math.PI / 2; prof.push([Math.max(1e-4, R * Math.pow(Math.cos(t), .82)), y + H * Math.sin(t), { c: i < 1 ? 0xd9532a : i < 3 ? 0xd02a12 : red }]); }
    g.lathe(0, 0, 0, prof, seg, { g: gloss, s: snow, wob: a => 1 + .018 * Math.sin(a * 3 + seed) + .012 * Math.sin(a * 7) });
    for (let i = 0; i < warts; i++) {
      const f = (i + .5) / warts, a = i * 2.39996 + q() * .5, t = Math.acos(1 - f * .96) * .97, st = Math.sin(t), ct = Math.cos(t), rr = R * Math.pow(st, .82) , w = R * q.range(.07, .13) * (1 - .3 * f);
      const nx = st / R, ny = ct / H, tilt = Math.atan2(nx, ny); g.at(Math.sin(a) * rr, y + H * ct, Math.cos(a) * rr, [tilt, a, 0], 1, () => g.ell(0, 0, 0, w, w * .5, w * q.range(.8, 1.15), wd[0], wd[1], { c: 0xfdf8ec, s: .3 }));
    }
    return g;
  };

  /* ---------- tree shapes ---------- */
  const GR = [0x274a3c, 0x1f4038, 0x2f5442, 0x24463f];
  const bough = (g, a, y, L, Wd, droop, c, nu, nv, lift = .12) => {
    const ca = Math.sin(a), sa = Math.cos(a);
    g.surf(nu, nv, (u, v) => {
      const e = 1 - 2 * u, ae = Math.abs(e), s = v, w = Wd * Math.pow(Math.sin(Math.PI * Math.min(1, s * .9 + .1)), .75) * (1 - s * .25), d = .05 + L * s;
      const yy = y + L * lift * Math.sin(Math.PI * s * .7) - droop * s * s - Math.pow(ae, 1.6) * w * .62 + .1 * L * Math.sin(Math.PI * s) * (1 - e * e), px = w * e;
      return [ca * d + sa * px, yy, sa * d - ca * px, null, clamp(1.02 - Math.pow(ae, 1.7) * .92) * (.45 + .55 * Math.min(1, s * 2.4))];
    }, { c });
  };
  /* a flat spray of drooping fingers, the way spruce really grows */
  const feather = (g, a, y, L, Wd, droop, c, n = 4, lift = .12) => {
    const S = Math.sin(a), K = Math.cos(a), sy = s => y + L * lift * Math.sin(Math.PI * s * .7) - droop * s * s;
    const leaf = (s0, ang, len, w, hang) => {
      const d0 = .05 + L * s0, y0 = sy(s0), cd = Math.cos(ang), sd = Math.sin(ang), at = (t, o, dy, ny, no, sn) => { const d = d0 + cd * len * t - sd * o, p = sd * len * t + cd * o, nd = cd * .25 * t - sd * no, np = sd * .25 * t + cd * no, l = Math.sqrt(nd * nd + np * np + ny * ny) || 1; return g.v(S * d + K * p, y0 - hang * t * t + dy, K * d - S * p, (S * nd + K * np) / l, ny / l, (K * nd - S * np) / l, null, sn); };
      g.with({ c }, () => { const B = at(0, 0, .02 * len, 1, 0, .85), M = at(.46, 0, .1 * len, 1, 0, 1), l = at(.4, w, -w * .55, .55, .8, .34), r = at(.4, -w, -w * .55, .55, -.8, .34), T = at(1, 0, 0, .8, 0, .22); g.tri(B, M, l); g.tri(B, r, M); g.tri(l, M, T); g.tri(M, r, T); });
    };
    for (let i = 0; i < n; i++) { const s = (i + .55) / (n + .75), f = Math.pow(Math.sin(Math.PI * Math.min(1, s * .86 + .16)), .8), len = Wd * 1.25 * f; for (const e of [-1, 1]) leaf(s + e * .035, e * lerp(1.12, .62, s), len, len * .33 + .015, len * .34); }
    leaf(.66, 0, L * .4, L * .09 + .02, droop * .62);
  };
  /* paint sway + ambient shade into the vertex data by distance from the trunk */
  const shadeByRadius = (g, R, h) => { for (let i = 0; i < g.n; i++) { const r = hyp(g.P[i * 3], g.P[i * 3 + 2]), y = g.P[i * 3 + 1] / h; g.Q[i * 4 + 1] = clamp(.3 + r / (R * Math.max(.18, 1.05 - y)) * .75); if (!g.Q[i * 4]) g.Q[i * 4 + 2] = clamp(r / R); } return g; };
  function spruce(lod, seed, o) {
    const g = new Geo(), q = RNG(seed), { h, r, tiers, base = .1, pow = .85, wid = .4 } = o;
    if (lod === 0) g.tube([[0, -.6, 0], [.04, h * .3, .02], [0, h * .7, 0], [0, h * .98, 0]], [.3 * r / 2.9, .22 * r / 2.9, .1, .02], 7, { c: 0x3b2a22, s: .2, e: 0 });
    else if (lod === 1) g.lathe(0, 0, 0, [[.24, -.6], [.16, h * .3]], 4, { c: 0x3b2a22 });
    const T0 = lod === 0 ? tiers : lod === 1 ? Math.round(tiers * .62) : 3;
    for (let t = 0; t < T0; t++) {
      const f = t / (T0 - (lod === 2 ? .35 : 1)), y = h * (base + (.96 - base) * Math.pow(f, .94)), R = r * Math.pow(1 - f, pow) + .16;
      if (lod === 0) { const n = Math.max(5, Math.round(lerp(10.5, 5, f))); for (let k = 0; k < n; k++) { const a = (k + q() * .45 + (t % 2) * .5) / n * TAU, L = R * q.range(.8, 1.12); feather(g, a, y + q.range(-.02, .02) * h, L, L * q.range(.95, 1.15) * wid + .1, L * q.range(.3, .5), GR[q.int(0, 3)], f > .72 ? 2 : 3); } }
      else { // jagged skirts
        const n = lod === 1 ? 10 : 5, H = h / T0 * (lod === 1 ? 1.5 : 1.75), top = Math.min(h * 1.0, y + H * .75), k0 = q() * TAU, rj = []; for (let k = 0; k < n; k++) rj.push(lod === 1 ? (k % 2 ? .74 : 1.06) * q.range(.92, 1.08) : 1.04);
        g.with({ c: GR[t % 4] }, () => { const a0 = g.v(0, top, 0, 0, 1, 0, null, lod === 1 ? .95 : .86), st = g.n; for (let k = 0; k <= n; k++) { const a = k0 + k / n * TAU, s = Math.sin(a), c = Math.cos(a), rr = R * rj[k % n]; g.v(s * rr, y - R * (.34 + (rj[k % n] - .9) * .5), c * rr, s * .8, .62, c * .8, null, lod === 1 ? (k % 2 ? .5 : .2) : .2); } for (let k = 0; k < n; k++) g.tri(a0, st + k, st + k + 1); });
      }
    }
    if (lod === 0) g.cone(0, h * .95, 0, .13, h * .1, 5, { c: GR[0], s: .8 });
    return shadeByRadius(g, r, h);
  }
  const blob = (g, x, y, z, rx, ry, rz, c, s, seg, rings, seed) => { const b = g.n; g.ell(x, y, z, rx, ry, rz, seg, rings, { c, s }); for (let i = b; i < g.n; i++) { const X = g.P[i * 3] - x, Y = g.P[i * 3 + 1] - y, Z = g.P[i * 3 + 2] - z, k = 1 + .22 * noise(X * 1.7 + seed, Z * 1.7 + Y * 2.1); g.P[i * 3] = x + X * k; g.P[i * 3 + 1] = y + Y * k - (Y < 0 ? 0 : 0); g.P[i * 3 + 2] = z + Z * k; g.C[i * 4 + 3] = s * clamp(.55 + Y / ry * .6); } };
  function pine(lod, seed) {
    const g = new Geo(), q = RNG(seed), h = 13, bark = 0x7a4a30; const bend = [[0, -.6, 0], [.15, h * .3, .1], [-.1, h * .62, .22], [.12, h * .9, .1]];
    g.tube(bend, [.34, .27, .2, .08], [8, 5, 3][lod], { c: bark, s: .12 });
    const n = [11, 6, 2][lod]; for (let i = 0; i < n; i++) {
      const f = i / (n - 1), y = h * lerp(.5, .98, f), a = i * 2.4 + q(), d = lerp(2.3, .1, f) * q.range(.7, 1.05) * (lod === 2 ? .5 : 1), s = lerp(1.55, 1.0, f) * [1, 1.25, 1.9][lod], x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (lod < 2 && d > .5) g.tube([[0, y - .9, .1], [x * .6, y - .45, z * .6], [x, y - .1, z]], [.11, .08, .04], [5, 3][lod], { c: bark, s: .5 }); blob(g, x, y, z, s * 1.15, s * .58, s * 1.05, [0x2f5a44, 0x274e40, 0x35614a][i % 3], 1, [9, 6, 5][lod], [6, 4, 3][lod], i * 3.1);
    }
    return shadeByRadius(g, 3, h);
  }
  function birch(lod, seed) {
    const g = new Geo(), q = RNG(seed), h = 11.5, W0 = 0xeae6df, twig = 0xc9c6d6; g.tube([[0, -.6, 0], [.1, h * .3, 0], [-.05, h * .65, .1], [.05, h * .97, .05]], [.2, .16, .1, .02], [8, 5, 3][lod], { c: W0, s: .1, e: 1 });
    const nl = [9, 7, 5][lod];
    for (let i = 0; i < nl; i++) {
      const f = i / nl, y = h * lerp(.34, .9, f), a = i * 2.4 + q() * .6, L = lerp(3.1, 1.1, f) * q.range(.85, 1.1), s = Math.sin(a), c = Math.cos(a), P = t => [s * L * t * .75, y + L * (t * .85 - t * t * .28), c * L * t * .75];
      if (lod < 2) g.tube([P(0), P(.5), P(1)], [.065, .045, .018], [5, 3][lod], { c: 0xb9b2ae, s: .5, e: .5 });
      const nt = [34, 15, 6][lod], ww = [.021, .05, .15][lod];
      for (let k = 0; k < nt; k++) { // weeping, frosted twigs
        const p = P(q.range(.25, 1)), a2 = a + q.range(-1.3, 1.3), l = q.range(.9, 1.9) * (1 - f * .35), dx = Math.sin(a2), dz = Math.cos(a2), x1 = p[0] + dx * l * .45, z1 = p[2] + dz * l * .45, y1 = p[1] - l * q.range(.35, .85) + .2, v = q.range(.5, 1);
        g.with({ c: twig }, () => {
          const at = (t, w) => { const X = lerp(p[0], x1, Math.pow(t, .7)), Y = lerp(p[1], y1, t * t) + .12 * Math.sin(t * 3), Z = lerp(p[2], z1, Math.pow(t, .7)); return [g.v(X - dz * w, Y, Z + dx * w, dx, .7, dz, null, v), g.v(X + dz * w, Y, Z - dx * w, dx, .7, dz, null, v)]; };
          const [A, B] = at(0, ww), [M, O] = at(.5, ww * .8), [C] = at(1, 0); g.tri(A, B, O); g.tri(A, O, M); g.tri(M, O, C);
        });
      }
    }
    shadeByRadius(g, 2.6, h); for (let i = 0; i < g.n; i++) g.Q[i * 4 + 1] = Math.max(.7, g.Q[i * 4 + 1]); return g;
  }
  function gnarl(lod, seed) {
    const g = new Geo(), q = RNG(seed), c = 0x2b2226; const seg = [7, 4, 3][lod], maxD = [3, 2, 1][lod];
    const grow = (p, d, L, r, depth) => {
      const pts = [p], rs = [r]; let x = p, v = d; const n = lod === 0 ? 4 : 2; for (let i = 0; i < n; i++) { v = [v[0] + q.range(-.38, .38), v[1] + q.range(-.12, .26), v[2] + q.range(-.38, .38)]; const l = Math.hypot(...v); v = v.map(k => k / l); x = [x[0] + v[0] * L / n, x[1] + v[1] * L / n, x[2] + v[2] * L / n]; pts.push(x); rs.push(r * lerp(1, .5, (i + 1) / n)); }
      g.tube(pts, rs, depth > 1 ? 3 : seg, { c, s: .42 }); if (depth >= maxD) return; const k = depth === 0 ? [5, 4, 3][lod] : [3, 2, 2][lod];
      for (let i = 0; i < k; i++) { const a = q() * TAU, e = q.range(.55, 1.05), t = lerp(.55, 1, i / k), o = pts[Math.min(n, Math.max(1, Math.round(t * n)))]; grow(o, [Math.sin(a) * e + v[0] * .5, q.range(.15, .8), Math.cos(a) * e + v[2] * .5], L * q.range(.45, .68), r * .5, depth + 1); }
    };
    grow([0, -.6, 0], [q.range(-.15, .15), 1, q.range(-.15, .15)], 5.4, .42, 0); if (lod === 0) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + q(); g.tube([[Math.sin(a) * .15, .7, Math.cos(a) * .15], [Math.sin(a) * .7, .16, Math.cos(a) * .7], [Math.sin(a) * 1.5, -.25, Math.cos(a) * 1.5]], [.2, .15, .05], 5, { c, s: .4 }); }
    for (let i = 0; i < g.n; i++) { g.Q[i * 4 + 1] = .85; g.Q[i * 4 + 2] = clamp(g.P[i * 3 + 1] / 9) * .25; } return g;
  }
  const TYPES = [
    { n: 'spruce', f: l => spruce(l, 11, { h: 12.5, r: 3.0, tiers: 12 }), r: .34, can: 3.1, h: 12.5 },
    { n: 'slim', f: l => spruce(l, 23, { h: 14.5, r: 2.15, tiers: 15, pow: .72, wid: .46 }), r: .3, can: 2.3, h: 14.5 },
    { n: 'fir', f: l => spruce(l, 37, { h: 6.4, r: 2.1, tiers: 8, base: .05, pow: .95 }), r: .22, can: 2.2, h: 6.4 },
    { n: 'pine', f: l => pine(l, 41), r: .36, can: 2.6, h: 13 }, { n: 'birch', f: l => birch(l, 53), r: .24, can: 1.6, h: 11.5 }, { n: 'gnarl', f: l => gnarl(l, 61), r: .45, can: 1.8, h: 10 }
  ];

  const TVS = /* glsl */`
attribute vec4 aCol,aMat,iA,iB; varying vec3 vP,vN; varying vec4 vC; varying vec3 vT;
void main(){
  float s=iA.w; float dc=distance(iA.xz,uCam.xz);
#ifndef DEPTH
  s*=smoothstep(uTreeFar,uTreeFar*.9,dc);
#endif
  float cy=cos(iB.x),sy=sin(iB.x); mat2 R=mat2(cy,-sy,sy,cy); vec3 p=position*s; p.xz=R*p.xz; vec3 n=normal; n.xz=R*n.xz;
  p.xz+=vec2(cos(iB.z*6.28),sin(iB.z*6.28))*max(p.y,0.)*.03;
  float ph=uTime*1.15+iA.x*.09+iA.z*.07; p.xz+=uWind.xy*((sin(ph)+.4*sin(ph*2.7+1.)+.6)*uWind.z*.0065*p.y*p.y*.35);
  p.y+=sin(ph*2.6+position.x*1.7+position.z*2.1)*aMat.z*uWind.z*.1;
  vec3 P=iA.xyz+p;
#ifdef NEAR
  vec3 ab=uFocus.xyz-uCam; float t=clamp(dot(P-uCam,ab)/max(dot(ab,ab),.01),0.,.96); float k=smoothstep(2.7,1.1,distance(P,uCam+ab*t))*uFocus.w*step(.12,aMat.z); P.xz=mix(P.xz,iA.xz,k*.93); P.y=mix(P.y,iA.y+position.y*s+.4,k*.5);
#endif
  vP=P; vN=n; vC=aCol; vT=vec3(iB.y,aMat.y,aMat.x); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
  const TFS = /* glsl */`
varying vec3 vP,vN; varying vec4 vC; varying vec3 vT;
void main(){
  float ff=gl_FrontFacing?1.:0.; vec3 N=normalize(vN)*(ff*2.-1.); vec3 a=vC.rgb*vC.rgb; vec4 n=texture(uNoi,vP.xz*.33+vP.y*.21);
  float sn=smoothstep(.44,.6,vC.a*.98+(n.b-.5)*.75+(N.y-.6)*.5)*uSnowC*ff;
  if(vT.z>.3){ float m=texture(uNoi,vec2(atan(vN.x,vN.z)*.17,vP.y*.62)).b; a*=mix(1.,.16,smoothstep(.62,.68,m)*step(.6,vT.z)); }
  a=mix(a*(.62+.75*n.b)*vT.x*mix(.5,1.,ff),vec3(.8,.85,.94)*mix(.86,1.,vT.x),sn);
  Surf s=surf(vP,N,a); s.ao=vT.y*mix(.75,1.,ff); s.wrap=mix(.3,.42,sn); s.hag=max(0.,vP.y-heightBi(vP.xz)); s.rim=.3; s.far=.72; s.emi=sight(vP,vec3(0.,.4,0.))*.25;
  gl_FragColor=vec4(applyFog(shade(s),vP),1.);
}`;
  W.TREE = { vs: TVS, fs: TFS };

  /* ---------- scattering and level of detail ---------- */
  const CS = 64, CN = 40, chunks = []; const L = { l0: 40, l1: 150 }; W.treeLod = L;
  const pickType = (x, z, h, k) => {
    if (gloomAt(x, z) > .35) return k < .62 ? 5 : k < .86 ? 1 : 2;
    const bd = hyp(x - 238, z), b = 1 - sstep(60, 150, bd); if (k < b * .85 + .05) return 4;
    const p = sstep(-.05, .4, noise(x * .0042 + 9, z * .0042 + 4)) * .7; if (hash2(x * 7, z * 7, 3) < p) return 3; return k < .5 ? 0 : k < .78 ? 1 : 2;
  };
  let can = null, canTex = null;
  const plant = (x, y, z, s, t, yaw, tint, ph) => { const ty = TYPES[t], c = chunks[Math.floor((z + 1280) / CS) * CN + Math.floor((x + 1280) / CS)]; c.t[t].push(x, y - .12, z, s, yaw * TAU, tint, ph, 0); c.n++; c.y += y; c.o[t].push(W.addCircle(x, z, ty.r * s, y + ty.h * s * .5, { tree: t, y, s })); splat(can, x, z, ty.can * s * 1.15, t === 5 ? .5 : t === 4 ? .45 : .95); };
  /* the sledging run, the snowball field and the wood yard stay open */
  const glade = W.glade = (x, z) => { const t = clamp(((x - 122) * -.866 + (z + 68) * .5) / 62), px = 122 - .866 * 62 * t, pz = -68 + .5 * 62 * t; return hyp(x - px, z - pz) < lerp(8.5, 7, t) || hyp(x - 40, z - 66) < 12 || hyp(x + 67, z + 3) < 9; };
  /* once buildings stand: trees among the houses, and none growing through a wall */
  W.settleForest = () => {
    for (const c of chunks) { c.y *= c.n; c.t = c.t.map((a, t) => { const out = []; for (let i = 0; i < a.length; i += 8) { const o = c.o[t][i / 8]; if (W.blockedAt(a[i], a[i + 2], .5 + a[i + 3] * .7, a[i + 1], true) || glade(a[i], a[i + 2])) { o.off = true; c.n--; c.y -= o.y; continue; } for (let k = 0; k < 8; k++) out.push(a[i + k]); } return out; }); }
    const q = RNG(1224), put = []; for (let i = 0; i < 9000 && put.length < 240; i++) {
      const a = q() * TAU, r = 31 + 96 * Math.pow(q(), .9), x = Math.sin(a) * r, z = Math.cos(a) * r, s = q.range(.3, .7) * lerp(.8, 1.3, sstep(40, 110, r)); if (noise(x * .05 + 3, z * .05) < lerp(-.02, -.4, sstep(45, 100, r))) continue;
      if (pathAt(x, z) < 3.2 || iceAt(x, z) > -3 || densAt(x, z) > .5 || W.blockedAt(x, z, 1.9 + s * 2.2) || W.houses.some(h => hyp(h.out.x - x, h.out.z - z) < 5.5 + s * 2) || put.some(p => hyp(p[0] - x, p[1] - z) < 1.6 + (p[2] + s) * 1.7)) continue;
      if (glade(x, z) || (W.V && hyp(W.V.pen.x - x, W.V.pen.z - z) < W.V.pen.r + 3)) continue; put.push([x, z, s]); plant(x, heightAt(x, z), z, s, q.chance(.62) ? 0 : q.chance(.5) ? 1 : 2, q(), q.range(.85, 1.2), q());
    }
    for (const c of chunks) { c.y = c.n ? c.y / c.n : heightAt(c.x, c.z); c.t = c.t.map(a => new Float32Array(a)); } canTex.needsUpdate = true; last.t = 9;
  };
  function* buildForest(scene) {
    for (let i = 0; i < CN * CN; i++) chunks.push({ x: (i % CN + .5) * CS - 1280, z: ((i / CN | 0) + .5) * CS - 1280, y: 0, t: TYPES.map(() => []), o: TYPES.map(() => []), n: 0 });
    const S = 5.1, R = 1190, n = Math.ceil(R / S); can = new Uint8Array(2048 * 2048);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const x = (i + .5 + (hash2(i, j, 1) - .5) * .92) * S, z = (j + .5 + (hash2(i, j, 2) - .5) * .92) * S; if (x * x + z * z > R * R) continue;
      const d = densAt(x, z); if (hash2(i, j, 3) > d * .9) continue; const y = heightAt(x, z), t = pickType(x, z, y, hash2(i, j, 4)), ty = TYPES[t], g = gloomAt(x, z), s = lerp(.62, 1.32, hash2(i, j, 5)) * (t === 2 ? lerp(.7, 1.15, hash2(i, j, 6)) : 1) * lerp(.8, 1.04, d) * (1 - .25 * sstep(90, 170, y));
      plant(x, y, z, s, t, hash2(i, j, 7), lerp(.72, 1.22, hash2(i, j, 8)) * lerp(1, .55, g), hash2(i, j, 9));
    }
    for (const c of chunks) { c.y = c.n ? c.y / c.n : heightAt(c.x, c.z); c.t = c.t.map(a => new Float32Array(a)); }
    const ct = new T.DataTexture(can, 2048, 2048, T.RedFormat); ct.minFilter = T.LinearMipmapLinearFilter; ct.magFilter = T.LinearFilter; ct.generateMipmaps = true; ct.needsUpdate = true; U.uCanT.value = canTex = ct; yield .3;
    const near = mat({ vs: TVS, fs: TFS, defines: { NEAR: 1 }, side: T.DoubleSide }), far = mat({ vs: TVS, fs: TFS, side: T.DoubleSide }), dep = depthMat({ vs: TVS }); W.treeMat = far;
    for (const t of TYPES) {
      const g = [0, 1, 2].map(l => t.f(l).build()); t.geo = g; t.m = [W.instMesh(g[0], near, 420), W.instMesh(g[1], far, 5200), W.instMesh(g[2], far, 26000)]; t.sh = [W.instMesh(g[1], far, 900), W.instMesh(g[2], far, 2600)];
      t.m.forEach((m, i) => { m.renderOrder = i; scene.add(m); }); t.sh.forEach(m => { W.cast(m, dep, true); scene.add(m); }); yield .3 + .5 * (TYPES.indexOf(t) + 1) / TYPES.length;
    }
    buildUndergrowth(scene); yield 1;
  }
  const splat = (can, x, z, r, a) => { const px = 1.25, u = (x + 1280) / px - .5, v = (z + 1280) / px - .5, q = Math.ceil(r / px); for (let j = Math.max(0, Math.floor(v - q)); j <= Math.min(2047, v + q); j++) for (let i = Math.max(0, Math.floor(u - q)); i <= Math.min(2047, u + q); i++) { const d = Math.sqrt((i - u) ** 2 + (j - v) ** 2) * px / r; if (d < 1) { const k = j * 2048 + i, c = a * (1 - d * d) * 255; if (c > can[k]) can[k] = c; } } };
  W.canopySplat = splat;

  const fr = new T.Frustum(), pm = new T.Matrix4(), sp = new T.Sphere(), last = { x: 1e9, y: 0, z: 0, fx: 0, fz: 0, fy: 0, t: 0 }, fwd = new T.Vector3();
  W.updateForest = (cam, focus, dt, force) => {
    last.t += dt; cam.getWorldDirection(fwd); const mv = Math.abs(cam.position.x - last.x) + Math.abs(cam.position.y - last.y) + Math.abs(cam.position.z - last.z), rt = Math.abs(fwd.x - last.fx) + Math.abs(fwd.z - last.fz) + Math.abs(fwd.y - last.fy);
    if (!force && mv < 2 && rt < .05 && last.t < .7) return; if (!force && last.t < .05 && mv < 12) return;
    Object.assign(last, { x: cam.position.x, y: cam.position.y, z: cam.position.z, fx: fwd.x, fy: fwd.y, fz: fwd.z, t: 0 });
    const f0 = cam.fov, a0 = cam.aspect; cam.fov = Math.min(100, f0 * 1.22); cam.aspect = a0 * 1.12; cam.updateProjectionMatrix(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); cam.fov = f0; cam.aspect = a0; cam.updateProjectionMatrix();
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, FAR = U.uTreeFar.value, l0 = L.l0 * L.l0, l1 = L.l1 * L.l1, lb = W.pipe.lightBasis, sh = lb.half + 9, G = W.globeR || 0;
    const N0 = TYPES.map(() => [0, 0, 0, 0, 0]);
    for (const c of chunks) {
      if (!c.n) continue; const dx = c.x - cx, dz = c.z - cz, d = Math.sqrt(dx * dx + dz * dz); if (d > FAR + 46) continue; if (G && hyp(c.x, c.z) > G + 46) continue;
      sp.center.set(c.x, c.y + 6, c.z); sp.radius = 62; const vis = fr.intersectsSphere(sp);
      const rx = c.x - lb.c.x, ry = c.y + 6 - lb.c.y, rz = c.z - lb.c.z, lx = rx * lb.X.x + ry * lb.X.y + rz * lb.X.z, ly = rx * lb.Y.x + ry * lb.Y.y + rz * lb.Y.z, fd = hyp(rx, rz), cast = Math.abs(lx) < sh + 50 && Math.abs(ly) < sh + 50 && fd < 210;
      if (!vis && !cast) continue;
      for (let t = 0; t < TYPES.length; t++) {
        const a = c.t[t]; if (!a.length) continue; const m = TYPES[t].m, s = TYPES[t].sh, N = N0[t];
        if (vis && !cast && !G && d - 46 > L.l1) { const k = Math.min(a.length, (m[2].max - N[2]) * 8); if (k > 0) { m[2].data.set(k === a.length ? a : a.subarray(0, k), N[2] * 8); N[2] += k / 8; } continue; }
        for (let i = 0; i < a.length; i += 8) {
          const x = a[i] - cx, y = a[i + 1] + 5 - cy, z = a[i + 2] - cz, q = x * x + z * z + y * y * .6; if (G && a[i] * a[i] + a[i + 2] * a[i + 2] > (G - 4) * (G - 4)) continue;
          if (vis) { const l = q < l0 ? 0 : q < l1 ? 1 : 2; if (N[l] < m[l].max) { const o = N[l]++ * 8, D = m[l].data; D[o] = a[i]; D[o + 1] = a[i + 1]; D[o + 2] = a[i + 2]; D[o + 3] = a[i + 3]; D[o + 4] = a[i + 4]; D[o + 5] = a[i + 5]; D[o + 6] = a[i + 6]; } }
          if (cast) { const ex = a[i] - lb.c.x, ey = a[i + 1] + 5 - lb.c.y, ez = a[i + 2] - lb.c.z, u = ex * lb.X.x + ey * lb.X.y + ez * lb.X.z; if (Math.abs(u) > sh) continue; const l = ex * ex + ez * ez < 55 * 55 ? 0 : 1, M = s[l], k = 3 + l; if (N[k] < M.max) { const o = N[k]++ * 8, D = M.data; for (let j = 0; j < 7; j++) D[o + j] = a[i + j]; } }
        }
      }
    }
    TYPES.forEach((t, i) => { t.m.forEach((m, l) => m.commit(N0[i][l])); t.sh.forEach((m, l) => m.commit(N0[i][3 + l])); });
    if (G) updateUndergrowth(0, 0, heightAt(0, 0)); else updateUndergrowth(cx, cz, cy);
    for (const s of scatters) s.update(cx, cy, cz, fr);
  };
  W.treesNear = (x, z, r, fn) => { for (const c of chunks) if (Math.abs(c.x - x) < r + 32 && Math.abs(c.z - z) < r + 32) c.t.forEach((a, t) => { for (let i = 0; i < a.length; i += 8) { const d = hyp(a[i] - x, a[i + 2] - z); if (d < r) fn(a[i], a[i + 1], a[i + 2], a[i + 3], t, d); } }); };

  /* ---------- undergrowth: generated on the fly round the camera ---------- */
  let under = []; const uw = { x: 1e9, z: 1e9 };
  function buildUndergrowth(scene) {
    const blades = (n, len, c, wd, lean, seed) => { const g = new Geo(), q = RNG(seed); for (let i = 0; i < n; i++) { const a = q() * TAU, l = len * q.range(.6, 1.1), s = Math.sin(a), k = Math.cos(a), o = q.range(0, .1), t = q.range(.4, 1) * lean; g.with({ c, g: 1 }, () => { const A = g.v(s * o - k * wd, -.05, k * o + s * wd, s, .6, k, null, .1), B = g.v(s * o + k * wd, -.05, k * o - s * wd, s, .6, k, null, .1); g.o = { ...g.o, w: 1 }; const C = g.v(s * (o + l * t), l * (1 - t * .3), k * (o + l * t), s, .8, k, null, .72); g.tri(A, B, C); }); } return g; };
    const grass = blades(15, .62, 0x9c7f52, .02, .55, 3), heath = blades(20, .34, 0x5b3f3a, .022, .8, 4);
    const berry = new Geo(); { const q = RNG(8); for (let i = 0; i < 11; i++) { const a = q() * TAU, l = q.range(.4, .85), s = Math.sin(a), c = Math.cos(a), p = [s * l * .6, l * .85, c * l * .6]; berry.tube([[0, -.05, 0], [p[0] * .5, p[1] * .65, p[2] * .5], p], [.02, .014, .006], 3, { c: 0x4a2f2a, s: .3, g: 1 }); for (let k = 0; k < 3; k++) berry.ell(p[0] + q.range(-.08, .08), p[1] - k * .06, p[2] + q.range(-.08, .08), .035, .035, .035, 5, 3, { c: 0xc01a16, s: .35, g: 1, w: .5 }); if (i % 2) berry.ell(p[0], p[1] + .03, p[2], .1, .05, .1, 5, 3, { c: 0xffffff, s: 1, g: 1, w: .5 }); } }
    const sap = spruce(1, 71, { h: 1.5, r: .55, tiers: 8, base: .06 }); const stick = new Geo(); { const q = RNG(9); stick.tube([[-.7, .02, 0], [-.1, .12, .06], [.6, .1, -.05]], [.05, .045, .02], 5, { c: 0x4a372c, s: .6, g: 1 }); stick.tube([[-.1, .12, .06], [.15, .32, .3]], [.03, .01], 4, { c: 0x4a372c, s: .6, g: 1 }); }
    under = [[grass, 1500], [heath, 900], [berry, 420], [sap, 420], [stick, 420]].map(([g, n]) => { const m = W.instMesh(g.build(), W.treeMat, n); m.renderOrder = .5; scene.add(m); return m; });
  }
  function updateUndergrowth(cx, cz, cy) {
    const G = W.globeR || 0; if (!under.length || (Math.abs(cx - uw.x) < 5 && Math.abs(cz - uw.z) < 5 && uw.G === G)) return; uw.x = cx; uw.z = cz; uw.G = G; const S = 2.9, R = (W.underR ?? 62), n = Math.ceil(R / S), i0 = Math.floor(cx / S), j0 = Math.floor(cz / S), N = under.map(() => 0);
    if (cy - heightAt(cx, cz) < 70) for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) {
      const k = hash2(i, j, 21); if (k > .62) continue; const x = (i + hash2(i, j, 22)) * S, z = (j + hash2(i, j, 23)) * S, d2 = (x - cx) ** 2 + (z - cz) ** 2; if (d2 > R * R || (G && x * x + z * z > (G - 5) ** 2)) continue;
      if (pathAt(x, z) < 3 || iceAt(x, z) > -1.4) continue; const d = densAt(x, z), r = hyp(x, z); if (r < 62 && k > .1) continue; const near = -iceAt(x, z) < 9; if (hash2(i, j, 24) > (near ? .95 : .3 + d * .7)) continue;
      const t = near ? 0 : k < .2 ? 0 : k < .36 ? 1 : k < .43 ? 2 : k < .52 ? 3 : k < .57 ? 4 : 0; if (W.blockedAt(x, z, .25)) continue; const m = under[t]; if (N[t] >= m.max) continue;
      const o = N[t]++ * 8, D = m.data, s = lerp(.7, 1.35, hash2(i, j, 25)) * sstep(R, R * .82, Math.sqrt(d2)); D[o] = x; D[o + 1] = heightAt(x, z) - .02; D[o + 2] = z; D[o + 3] = s; D[o + 4] = hash2(i, j, 26) * TAU; D[o + 5] = lerp(.75, 1.2, hash2(i, j, 27)); D[o + 6] = hash2(i, j, 28);
    }
    under.forEach((m, i) => m.commit(N[i]));
  }

  /* ---------- generic instanced props with a draw distance ---------- */
  const scatters = [];
  W.scatter = (scene, geo, list, dist, o = {}) => {
    const g = geo.build ? geo.build() : geo, m = W.instMesh(g, o.mat || W.propInst, o.max || list.length), s = { m, list, dist, dirty: true }; m.renderOrder = .2; scene.add(m); if (o.cast) W.cast(m, W.propInstDepth);
    const R = (g.boundingSphere?.radius || 2) + 1, sph = new T.Sphere();
    s.update = (cx, cy, cz, f) => { let n = 0; const D = m.data, G = W.globeR || 0; for (const q of list) { if (q.off) continue; const dx = q.x - cx, dz = q.z - cz, dy = q.y - cy, dd = dx * dx + dy * dy + dz * dz, kq = q.s > 1 ? Math.min(3, q.s) : 1, lim = dist * kq * (G && !o.near ? 9 : 1); if (dd > lim * lim || (o.min && dd < (o.min * kq) ** 2)) continue; if (G && q.x * q.x + q.z * q.z > (G - 3) ** 2) continue; if (!o.cast && f) { sph.center.set(q.x, q.y, q.z); sph.radius = R * q.s; if (!f.intersectsSphere(sph)) continue; } if (n >= m.max) break; const k = n++ * 8; D[k] = q.x; D[k + 1] = q.y; D[k + 2] = q.z; D[k + 3] = q.s; D[k + 4] = q.yaw || 0; D[k + 5] = q.tint ?? 1; D[k + 6] = q.sq ?? 1; D[k + 7] = 0; } m.commit(n); };
    scatters.push(s); return s;
  };

  function buildRocks(scene) {
    const rock = (seed, sy) => { const g = new Geo(); g.ell(0, .1, 0, 1, sy, .86, 12, 8, { c: 0x6a6a76, s: .72 }); for (let i = 0; i < g.n; i++) { const x = g.P[i * 3], y = g.P[i * 3 + 1], z = g.P[i * 3 + 2], k = 1 + .34 * noise(x * 1.3 + seed, z * 1.3 + y) + .12 * noise(x * 3.3, z * 3.3 + seed + y * 2); g.P[i * 3] *= k; g.P[i * 3 + 1] *= k; g.P[i * 3 + 2] *= k; } const b = g.build(); b.computeVertexNormals(); return b; };
    const q = RNG(404), lists = [[], [], []]; let tries = 0;
    while (lists[0].length + lists[1].length + lists[2].length < 760 && tries++ < 9000) { const a = q() * TAU, r = Math.sqrt(q()) * 1040, x = Math.sin(a) * r, z = Math.cos(a) * r; if (r < 90 || pathAt(x, z) < 4 || iceAt(x, z) > 2 || W.blockedAt(x, z, 1.2)) continue; const s = q.range(.4, 1) * (q.chance(.14) ? q.range(2, 3.6) : 1.2), y = heightAt(x, z); lists[q.int(0, 2)].push({ x, y: y - s * .22, z, s, yaw: q() * TAU, tint: q.range(.8, 1.15) }); W.addCircle(x, z, s * .82, y + s * .9, { solid: true, rock: true }); }
    lists.forEach((l, i) => W.scatter(scene, rock(i * 5.3 + 1, [.72, .95, .58][i]), l, 260, { cast: true }));
    const log = new Geo(); log.tube([[-1.7, .3, 0], [0, .33, .05], [1.6, .28, -.04]], [.33, .31, .27], 10, { c: 0x5a4334, s: .78 }); for (const e of [-1.72, 1.62]) log.at(e, .3, 0, [0, 0, 0], 1, g => g.ell(0, 0, 0, .05, .25, .25, 8, 6, { c: 0xc09a6c })); log.tube([[.4, .4, .1], [.75, .85, .4]], [.1, .05], 6, { c: 0x5a4334, s: .7 }); for (let i = 0; i < 4; i++) log.ell(-.9 + i * .42, .34, .31, .14, .05, .13, 7, 4, { c: 0xd79a5a, s: .6 });
    const ll = []; tries = 0; while (ll.length < 170 && tries++ < 6000) { const a = q() * TAU, r = Math.sqrt(q()) * 950, x = Math.sin(a) * r, z = Math.cos(a) * r; if (r < 110 || densAt(x, z) < .35 || pathAt(x, z) < 4 || W.blockedAt(x, z, 1.6)) continue; const s = q.range(.8, 1.4), y = heightAt(x, z), yaw = q() * TAU; ll.push({ x, y: y - .1, z, s, yaw }); W.addBox(x, z, 1.7 * s, .3 * s, yaw, y + .6 * s, { solid: true }); }
    W.scatter(scene, log, ll, 170, { cast: true });
  }

  /* ---------- red caps ---------- */
  W.caps = [];
  function buildCaps(scene) {
    const make = (seg, wd) => [1, 2, 3].map(k => { const G = new Geo(), q = RNG(k * 91); for (let i = 0; i < k + 1; i++) { const s = i ? q.range(.38, .7) : 1, a = i * 2.2 + k, d = i ? q.range(.3, .46) : 0; G.at(Math.sin(a) * d, 0, Math.cos(a) * d, [q.range(-.12, .12), q() * TAU, q.range(-.12, .12)], s, () => W.amanita(G, { R: .27, h: .42, r: .05, seg, warts: 13, dome: i === 1 ? .95 : .58, glow: .16, seed: k * 7 + i, wd })); } return G; }), g = make(13, [6, 4]), fine = make(32, [10, 6]);
    const q = RNG(2512), L = [[], [], []], spots = []; let guard = 0;
    const tryAt = (cx, cz, r0, r1, near) => { const a = q() * TAU, r = q.range(r0, r1), x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; if (hyp(x, z) > 1010 || iceAt(x, z) > -2 || heightAt(x, z) > 110) return false; let best = null; W.treesNear(x, z, 10, (tx, ty, tz, s, t, d) => { if (t !== 5 && (!best || d < best.d)) best = { x: tx, z: tz, d, s }; }); if (!best && !near) return false; let X = x, Z = z; if (best) { const b = q() * TAU, k = q.range(1.0, 1.9); X = best.x + Math.sin(b) * k; Z = best.z + Math.cos(b) * k; } for (const s of spots) if (hyp(s.x - X, s.z - Z) < 9) return false; if (pathAt(X, Z) < 1.6 || W.blockedAt(X, Z, .3)) return false; spots.push({ x: X, z: Z }); return true; };
    while (spots.length < 16 && guard++ < 2500) tryAt(0, 0, 44, 106); guard = 0; while (spots.length < 32 && guard++ < 1500) tryAt(0, 0, 106, 165); guard = 0; const P = W.PLACES;
    while (spots.length < 74 && guard++ < 3000) tryAt(P.birches.x, P.birches.z, 5, 125); guard = 0;
    while (spots.length < 98 && guard++ < 2000) tryAt(P.caps.x, P.caps.z, 20, 130, true); guard = 0;
    while (spots.length < 116 && guard++ < 2000) tryAt(P.tree.x, P.tree.z, 60, 130); guard = 0;
    while (spots.length < 345 && guard++ < 30000) tryAt(0, 0, 130, 1000);
    for (const s of spots) { const k = q.int(0, 2), c = { x: s.x, y: heightAt(s.x, s.z) - .03, z: s.z, s: q.range(.85, 1.35), yaw: q() * TAU, n: k + 1, tint: 1, sq: 1, off: false }; c.light = W.addLight(c.x, c.z, 4.2, [1.0, .27, .10], .62, 0, 1); L[k].push(c); W.caps.push(c); }
    W.capScatter = L.map((l, i) => W.scatter(scene, g[i], l, 150, { min: 13 })); L.forEach((l, i) => W.scatter(scene, fine[i], l, 13, { max: 40, near: 1 }));
  }
  Object.assign(W, { buildForest, buildRocks, buildCaps, forestTypes: TYPES, spruceGeo: spruce, boughGeo: bough, featherGeo: feather, forestDirty: () => { last.t = 9; uw.x = 1e9; } });
})();
