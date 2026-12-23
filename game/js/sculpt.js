'use strict';
/* Soft clay modelling: shapes melted together, meshed, hung on bones and drawn in crowds. */
(() => {
  const T = THREE, { Geo, clamp, lerp, hyp, mat, depthMat, U } = W, SQ = Math.sqrt;

  /* ---------- distance to one lump of clay ---------- */
  const lump = p => {
    if (p.sc) { const [a, b, c] = p.sc, k = Math.min(a, b, c), q = { ...p, sc: null, a: [p.a[0] / a, p.a[1] / b, p.a[2] / c], b: p.b && [p.b[0] / a, p.b[1] / b, p.b[2] / c] }, f = lump(q); return (x, y, z) => f(x / a, y / b, z / c) * k; }
    const [ax, ay, az] = p.a;
    if (p.b) { // tapered capsule
      const bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, r1 = p.r1, r2 = p.r2, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il = 1 / l2, sr = Math.sign(rr) * rr * rr;
      return (x, y, z) => {
        const px = x - ax, py = y - ay, pz = z - az, t = px * bx + py * by + pz * bz, u = t - l2, qx = px * l2 - bx * t, qy = py * l2 - by * t, qz = pz * l2 - bz * t, x2 = qx * qx + qy * qy + qz * qz, y2 = t * t * l2, z2 = u * u * l2, k = sr * x2;
        if (Math.sign(u) * a2 * z2 > k) return SQ(x2 + z2) * il - r2; if (Math.sign(t) * a2 * y2 < k) return SQ(x2 + y2) * il - r1; return (SQ(x2 * a2 * il) + t * rr) * il - r1;
      };
    }
    const [rx, ry, rz] = p.r, ell = (x, y, z) => { const a = x / rx, b = y / ry, c = z / rz, k0 = SQ(a * a + b * b + c * c); if (k0 < 1e-5) return -Math.min(rx, ry, rz); const d = a / rx, e = b / ry, f = c / rz; return k0 * (k0 - 1) / SQ(d * d + e * e + f * f); };
    if (!p.rot) return (x, y, z) => ell(x - ax, y - ay, z - az);
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(p.rot[0], p.rot[1], p.rot[2], 'YXZ')).elements;
    return (x, y, z) => { x -= ax; y -= ay; z -= az; return ell(m[0] * x + m[1] * y + m[2] * z, m[4] * x + m[5] * y + m[6] * z, m[8] * x + m[9] * y + m[10] * z); };
  };

  class Sculpt {
    constructor(rig) { this.rig = rig; this.groups = []; this.geos = []; }
    /* lumps in one group melt into each other; separate groups keep a crisp edge */
    group(o, fn) {
      const g = { k: .03, part: 0, gloss: 0, emi: 0, pat: 1, cell: 1, fine: false, ...o, p: [], lo: [9e9, 9e9, 9e9], hi: [-9e9, -9e9, -9e9] };
      const add = (p, ex) => { Object.assign(p, ex); p.f = lump(p); g.p.push(p); if (!p.cut) { const s = p.sc || [1, 1, 1], R = p.b ? [Math.max(p.r1, p.r2) * s[0], Math.max(p.r1, p.r2) * s[1], Math.max(p.r1, p.r2) * s[2]] : p.rot ? Array(3).fill(Math.max(...p.r)) : p.r; for (let i = 0; i < 3; i++) for (const q of p.b ? [p.a, p.b] : [p.a]) { g.lo[i] = Math.min(g.lo[i], q[i] - R[i]); g.hi[i] = Math.max(g.hi[i], q[i] + R[i]); } } };
      fn({ c: (a, r1, b, r2, c, bn, ex) => add({ a, b, r1, r2, c, bn }, ex), e: (a, r, c, bn, ex) => add({ a, r: Array.isArray(r) ? r : [r, r, r], c, bn }, ex) });
      g.d = (x, y, z) => { let d = 1e9; for (const p of g.p) { const e = p.f(x, y, z), k = p.k ?? g.k; if (p.cut) { const h = Math.max(k - Math.abs(-e - d), 0) / k; d = Math.max(d, -e) + h * h * k * .25; } else { const h = Math.max(k - Math.abs(e - d), 0) / k; d = Math.min(d, e) - h * h * k * .25; } } return d; };
      this.groups.push(g); return g;
    }
    /* hard bits made with the ordinary mesh builder */
    geo(o, fn) { const G = new Geo(); fn(G); this.geos.push({ part: 0, bone: 0, pal: 0, fine: false, pat: 0, ...o, G }); }
    /* leaf-shaped tufts laid over a group, for shaggy coats */
    tufts(g, n, o) {
      const q = W.RNG(o.seed || 5), T0 = { P: [], N: [], A: [], B: [], W: [], M: [], G: [], I: [], n: 0 }; let made = 0;
      for (let i = 0; i < n * 6 && made < n; i++) {
        let x = q.range(g.lo[0], g.hi[0]), y = q.range(g.lo[1], g.hi[1]), z = q.range(g.lo[2], g.hi[2]), nx, ny, nz; for (let k = 0; k < 5; k++) { const d = g.d(x, y, z);[nx, ny, nz] = grad(g, x, y, z); x -= nx * d; y -= ny * d; z -= nz * d; }
        if (Math.abs(g.d(x, y, z)) > .01 || (o.keep && !o.keep(x, y, z, nx, ny, nz))) continue; made++; const L = o.len * q.range(.7, 1.3) * (o.scale ? o.scale(x, y, z) : 1), w = L * (o.w || .3);
        let dx = (o.dir?.[0] || 0) + q.range(-.35, .35), dy = o.dir?.[1] ?? -1, dz = (o.dir?.[2] || 0) + q.range(-.35, .35); const dn = dx * nx + dy * ny + dz * nz; dx -= nx * dn; dy -= ny * dn; dz -= nz * dn; let l = SQ(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l; const sx = ny * dz - nz * dy, sy = nz * dx - nx * dz, sz = nx * dy - ny * dx, li = o.lift ?? .3, s = skinOf(g, x, y, z), sh = q.range(.62, 1.12);
        const V = (t, u, h, k) => { T0.P.push(x + dx * L * t + sx * w * u + nx * h * L, y + dy * L * t + sy * w * u + ny * h * L, z + dz * L * t + sz * w * u + nz * h * L); const ax = nx + sx * u * .7 + dx * k * .4, ay = ny + sy * u * .7 + dy * k * .4, az = nz + sz * u * .7 + dz * k * .4, m = SQ(ax * ax + ay * ay + az * az); T0.N.push(ax / m, ay / m, az / m); T0.A.push(1, 1, 1, sh * lerp(.7, 1.1, k)); T0.B.push(...s.b); T0.W.push(...s.w); T0.M.push(o.c ?? s.c0, o.tip ?? s.c1, k, o.part || 0); T0.G.push(0, 0, 0, 3); return T0.n++; };
        const a = V(-.12, 0, -.02, 0), b = V(.4, 1, li * .25, .4), c = V(.4, -1, li * .25, .4), m = V(.45, 0, li * .62, .5), t = V(1, 0, li * .8, 1); T0.I.push(a, m, b, a, c, m, b, m, t, m, c, t);
      }
      this.raw = this.raw || []; this.raw.push(T0);
    }
    bake(h, lod = 0) {
      const R = { P: [], N: [], A: [], B: [], W: [], M: [], G: [], I: [], n: 0 }, solid = this.groups.filter(g => !g.part && !g.airy), S = this.size || 1;
      for (const g of this.groups) if (!(lod && g.fine)) net(g, h * g.cell, R, solid, S);
      for (const o of this.geos) if (!(lod && o.fine)) { const G = o.G, b = R.n; for (let i = 0; i < G.n; i++) { R.P.push(G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]); R.N.push(G.N[i * 3], G.N[i * 3 + 1], G.N[i * 3 + 2]); R.A.push(G.C[i * 4], G.C[i * 4 + 1], G.C[i * 4 + 2], 1); if (o.skin) { const s = o.skin(G.P[i * 3], G.P[i * 3 + 1], G.P[i * 3 + 2]); R.B.push(s[0], s[1], 0, 0); R.W.push(1 - s[2], s[2], 0, 0); } else { R.B.push(o.bone, 0, 0, 0); R.W.push(1, 0, 0, 0); } R.M.push(o.pal, o.pal, 0, o.part); R.G.push(G.Q[i * 4 + 1], G.Q[i * 4], G.Q[i * 4 + 3], o.pat); } for (const i of G.I) R.I.push(i + b); R.n += G.n; }
      for (const t of this.raw || []) { const b = R.n; for (const k of ['P', 'N', 'A', 'B', 'W', 'M', 'G']) for (const v of t[k]) R[k].push(v); const step = lod ? 2 : 1; for (let i = 0; i < t.I.length; i += 12 * step) for (let j = 0; j < 12; j++) R.I.push(t.I[i + j] + b); R.n += t.n; }
      const g = new T.BufferGeometry(), u8 = (a, k) => { const r = new Uint8Array(a.length); for (let i = 0; i < r.length; i++) r[i] = clamp(a[i] * k, 0, 255) + .5; return r; };
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(R.P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(R.N), 3)); g.setAttribute('aCol', new T.BufferAttribute(u8(R.A, 230), 4, true));
      g.setAttribute('aBI', new T.BufferAttribute(u8(R.B, 1), 4)); g.setAttribute('aBW', new T.BufferAttribute(u8(R.W, 255), 4, true)); const M = u8(R.M, 1); for (let i = 2; i < M.length; i += 4) M[i] = clamp(R.M[i]) * 255; g.setAttribute('aM', new T.BufferAttribute(M, 4)); const Q = u8(R.G, 255); for (let i = 3; i < Q.length; i += 4) Q[i] = R.G[i] * 51; g.setAttribute('aG', new T.BufferAttribute(Q, 4, true));
      g.setIndex(new T.BufferAttribute(R.n > 65535 ? new Uint32Array(R.I) : new Uint16Array(R.I), 1)); return g;
    }
  }
  W.Sculpt = Sculpt;

  const grad = (g, x, y, z) => { const e = .004, a = g.d(x + e, y, z) - g.d(x - e, y, z), b = g.d(x, y + e, z) - g.d(x, y - e, z), c = g.d(x, y, z + e) - g.d(x, y, z - e), l = SQ(a * a + b * b + c * c) || 1; return [a / l, b / l, c / l]; };
  /* which bones and which two colours a point belongs to */
  const wb = new Float32Array(32), wc = new Float32Array(16);
  const skinOf = (g, x, y, z) => {
    wb.fill(0); wc.fill(0); let m = 1e9; const D = []; for (const p of g.p) { if (p.cut) { D.push(9); continue; } const d = p.f(x, y, z); D.push(d); if (d < m) m = d; }
    g.p.forEach((p, i) => { if (p.cut) return; const k = (p.k ?? g.k), w = Math.exp(-(D[i] - m) / (k * .42 + .001)); if (w < .002) return; wc[p.c] += Math.exp(-(D[i] - m) / (k * .2 + .001)); if (Array.isArray(p.bn)) { let t; if (p.b) { const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2]; t = clamp(((x - p.a[0]) * bx + (y - p.a[1]) * by + (z - p.a[2]) * bz) / (bx * bx + by * by + bz * bz)); } else t = clamp((y - p.a[1]) / p.r[1] * .5 + .5); t = t * t * (3 - 2 * t); wb[p.bn[0]] += w * (1 - t); wb[p.bn[1]] += w * t; } else wb[p.bn] += w; });
    const b = [], w = []; let s = 0; for (let k = 0; k < 4; k++) { let j = 0; for (let i = 1; i < 32; i++) if (wb[i] > wb[j]) j = i; b.push(wb[j] > 0 ? j : 0); w.push(wb[j]); s += wb[j]; wb[j] = 0; } for (let k = 0; k < 4; k++) w[k] /= s;
    let c0 = 0, c1 = 0; for (let i = 1; i < 16; i++) if (wc[i] > wc[c0]) c0 = i; const a = wc[c0]; wc[c0] = 0; for (let i = 1; i < 16; i++) if (wc[i] > wc[c1]) c1 = i; if (wc[c1] <= 0) c1 = c0; const e = wc[c1]; return { b, w, c0, c1, m: e / (a + e) || 0 };
  };
  /* surface nets */
  function net(g, h, R, solid, S) {
    const lo = g.lo.map(v => v - h * 1.6), n = g.hi.map((v, i) => Math.ceil((v + h * 1.6 - lo[i]) / h) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny;
    /* coarse pass: skip blocks that are plainly inside or outside */
    const B = 4; for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
      const c = g.d(lo[0] + (i0 + B / 2) * h, lo[1] + (j0 + B / 2) * h, lo[2] + (k0 + B / 2) * h), far = Math.abs(c) > h * B * 1.35;
      for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) V[k * sz + j * sy + i] = far ? c : g.d(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
    }
    const E = [[0, sx], [0, sy], [0, sz], [sx, sx + sy], [sx, sx + sz], [sy, sx + sy], [sy, sy + sz], [sz, sx + sz], [sz, sy + sz], [sx + sy, sx + sy + sz], [sx + sz, sx + sy + sz], [sy + sz, sx + sy + sz]], off = o => [o % nx, (o / nx | 0) % ny, o / sz | 0], EO = E.map(e => [off(e[0]), off(e[1])]);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = k * sz + j * sy + i; let x = 0, y = 0, z = 0, c = 0; const s0 = V[o] < 0; if (V[o + sx] < 0 === s0 && V[o + sy] < 0 === s0 && V[o + sz] < 0 === s0 && V[o + sx + sy] < 0 === s0 && V[o + sx + sz] < 0 === s0 && V[o + sy + sz] < 0 === s0 && V[o + sx + sy + sz] < 0 === s0) continue;
      for (let e = 0; e < 12; e++) { const a = V[o + E[e][0]], b = V[o + E[e][1]]; if (a < 0 === b < 0) continue; const t = a / (a - b), p = EO[e][0], q = EO[e][1]; x += p[0] + (q[0] - p[0]) * t; y += p[1] + (q[1] - p[1]) * t; z += p[2] + (q[2] - p[2]) * t; c++; }
      x = lo[0] + (i + x / c) * h; y = lo[1] + (j + y / c) * h; z = lo[2] + (k + z / c) * h; let G; for (let t = 0; t < 2; t++) { const d = clamp(g.d(x, y, z), -h, h); G = grad(g, x, y, z); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; } G = grad(g, x, y, z);
      let ao = 1; for (const t of [.045 * S, .12 * S]) { const X = x + G[0] * t, Y = y + G[1] * t, Z = z + G[2] * t; let d = t; for (const q of solid) { if (X < q.lo[0] - t || X > q.hi[0] + t || Y < q.lo[1] - t || Y > q.hi[1] + t || Z < q.lo[2] - t || Z > q.hi[2] + t) continue; d = Math.min(d, q.d(X, Y, Z)); } ao *= .5 + .5 * clamp(d / t + .1); }
      const s = skinOf(g, x, y, z); id[o] = R.n++; R.P.push(x, y, z); R.N.push(...G); R.A.push(1, 1, 1, ao); R.B.push(...s.b); R.W.push(...s.w); R.M.push(s.c0, s.c1, s.m, g.part); R.G.push(g.gloss, g.emi, 0, g.pat);
    }
    const q4 = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? R.I.push(a, b, c, a, c, d) : R.I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const o = k * sz + j * sy + i, s = V[o] < 0; if (V[o + sx] < 0 !== s) q4(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s); if (V[o + sy] < 0 !== s) q4(id[o - sx - sz], id[o - sx], id[o], id[o - sz], s); if (V[o + sz] < 0 !== s) q4(id[o - sx - sy], id[o - sy], id[o], id[o - sx], s);
    }
  }

  /* ---------- skeleton ---------- */
  W.Rig = class { constructor(list) { this.n = list.length; this.names = {}; this.parent = []; this.piv = []; list.forEach(([n, p, v], i) => { this.names[n] = i; this.parent.push(p === null ? -1 : this.names[p]); this.piv.push(v); }); } };

  const NP = 12;   // palette slots per figure
  const CVS = /* glsl */`
attribute vec4 aCol,aBI,aBW,aM,aG; attribute float iRow; uniform highp sampler2D uB;
varying vec3 vP,vN,vC,vB; varying vec4 vG; varying vec3 vF; varying float vH,vA;
void main(){
  int r=int(iRow+.5); vec4 F=texelFetch(uB,ivec2(NB*3,r),0); int pt=int(aM.w+.5);
  if(pt>0&&((int(F.x+.5)>>pt)&1)==0){ gl_Position=vec4(2.,2.,2.,1.); return; }
  ivec4 b=ivec4(aBI+.5)*3; vec4 m0=vec4(0.),m1=m0,m2=m0;
  #define ADD(i,w) if(w>0.){ m0+=texelFetch(uB,ivec2(i,r),0)*w; m1+=texelFetch(uB,ivec2(i+1,r),0)*w; m2+=texelFetch(uB,ivec2(i+2,r),0)*w; }
  ADD(b.x,aBW.x) ADD(b.y,aBW.y) ADD(b.z,aBW.z) ADD(b.w,aBW.w)
  float wt=aBW.x+aBW.y+aBW.z+aBW.w; m0/=wt; m1/=wt; m2/=wt;
  vec4 p=vec4(position,1.); vP=vec3(dot(m0,p),dot(m1,p),dot(m2,p)); vN=normalize(vec3(dot(m0.xyz,normal),dot(m1.xyz,normal),dot(m2.xyz,normal)));
  vC=mix(texelFetch(uB,ivec2(NB*3+1+int(aM.x+.5),r),0).rgb,texelFetch(uB,ivec2(NB*3+1+int(aM.y+.5),r),0).rgb,aM.z/255.)*aCol.rgb*aCol.rgb*1.2291;
  vA=aCol.a*1.1087; vB=position; vG=aG; vF=F.yzw; vH=vP.y-heightBi(vP.xz);
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
  const CFS = /* glsl */`
varying vec3 vP,vN,vC,vB; varying vec4 vG; varying vec3 vF; varying float vH,vA;
void main(){
  if(vF.x<.99&&h12(floor(gl_FragCoord.xy))>vF.x) discard;
  vec3 N=normalize(gl_FrontFacing?vN:-vN); if(dot(N,normalize(uCam-vP))<-.25) N=-N; float pt=vG.w*5.; vec3 a=vC;
  if(pt>2.5){ vec4 n=texture(uNoi,vec2((vB.x+vB.z*.8)*TX*2.2,vB.y*TX*.5)); a*=.72+.56*n.b; N=normalize(N+vec3(n.x-.5,(n.y-.5)*.3,n.y-.5)*.55); }
  else if(pt>.5){ vec4 n=texture(uNoi,vec2(vB.x+vB.z*.8,vB.y+vB.z*.3)*TX),m=texture(uNoi,vec2(vB.x+vB.z*.6,vB.y-vB.z*.2)*TX*3.7); a*=.80+.26*n.b+.14*m.b; N=normalize(N+vec3(n.x-.5,n.y-.5,m.x-.5)*.3); }
  Surf s=surf(vP,N,a); s.ao=vA*vA; s.gloss=vG.x; s.wrap=.38; s.rim=.75; s.hag=max(vH,0.); s.far=.92;
  s.emi+=a*vG.y*3.5*uFlick; float nv=1.-sat(dot(N,normalize(uCam-vP)));
  s.emi+=vF.y*(a*.5+vec3(1.,.42,.12)*nv*nv*1.6); a=vec3(.86,.9,.97);
  s.alb=mix(s.alb,a,smoothstep(.55,.8,N.y+(texture(uNoi,vB.xz*3.).b-.5)*.6)*vF.z);
  gl_FragColor=vec4(applyFog(shade(s),vP),1.);
}`;

  W.lodK = 1;
  const fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere();
  W.crowdView = cam => { pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); cn = 0; };
  /* a little darkness in the snow under every foot, so nobody floats */
  let cn = 0, cm = null; const CMAX = 160;
  const contact = (scene) => {
    const g = new T.BufferGeometry(), P = [], X = [], K = 7; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) P.push(i / (K - 1) * 2 - 1, 0, j / (K - 1) * 2 - 1); for (let j = 0; j < K - 1; j++) for (let i = 0; i < K - 1; i++) { const a = j * K + i; X.push(a, a + K, a + 1, a + 1, a + K, a + K + 1); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(X);
    const m = mat({ transparent: true, vs: `attribute vec4 iA,iB; varying vec2 vU; varying float vK; void main(){ vec2 q=position.xz*iB.xy; vec2 w=iA.xy+vec2(q.x*iB.w+q.y*iB.z,q.y*iB.w-q.x*iB.z); vU=position.xz; vK=iA.z; vec3 p=vec3(w.x,heightBi(w)+.03,w.y); vec4 v=viewMatrix*vec4(p,1.); v.xyz*=.997; gl_Position=projectionMatrix*v; }`, fs: `varying vec2 vU; varying float vK; void main(){ float r=dot(vU,vU); if(r>1.) discard; float a=(1.-r)*(1.-r)*vK; gl_FragColor=vec4(mix(vec3(1.),vec3(.30,.33,.46),a),1.); }` });
    m.blending = T.CustomBlending; m.blendSrc = T.ZeroFactor; m.blendDst = T.SrcColorFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; cm = W.instMesh(g, m, CMAX, 8); cm.renderOrder = -2; scene.add(cm);
  };
  const press = (a, d) => { if (cn >= CMAX) return; const h = a.y - W.heightAt(a.x, a.z), k = Math.max(0, 1 - Math.abs(h) / (.8 * a.s)) * Math.min(1, (58 - d) / 16) * (a.fade ?? 1); if (k < .03) return; const o = cn++ * 8, D = cm.data, r = (a.pressR || .36) * a.s; D[o] = a.x; D[o + 1] = a.z; D[o + 2] = k * .85; D[o + 3] = 0; D[o + 4] = r; D[o + 5] = (a.pressL || a.pressR || .36) * a.s; D[o + 6] = Math.sin(a.yaw); D[o + 7] = Math.cos(a.yaw); };
  W.crowdDone = () => { if (cm) cm.commit(cn); };

  /* all figures of one kind, two levels of detail, one texture of bones */
  W.Crowd = class {
    constructor(scene, model, max, o = {}) {
      const nb = model.rig.n, w = nb * 3 + 1 + NP; this.rig = model.rig; this.nb = nb; this.w = w; this.max = max; this.r = o.r || 1; this.near = o.near || 7; this.far = o.far || 24; this.list = []; this.D = new Float32Array(w * max * 4); this.press = o.press || [.36, .36]; if (!cm) contact(scene);
      const tx = this.tex = new T.DataTexture(this.D, w, max, T.RGBAFormat, T.FloatType); tx.needsUpdate = true; const un = { uB: { value: tx } }, df = { NB: nb, TX: (o.tx || 1.1).toFixed(2), LAMPDIR: 1 }, m = mat({ vs: CVS, fs: CFS, uniforms: un, defines: df, side: T.DoubleSide }), dm = depthMat({ vs: CVS, uniforms: un, defines: df });
      const mk = (g0, sh) => { const g = new T.InstancedBufferGeometry(); g.index = g0.index; for (const k in g0.attributes) g.setAttribute(k, g0.attributes[k]); const a = new T.InstancedBufferAttribute(new Float32Array(max), 1); a.setUsage(T.DynamicDrawUsage); g.setAttribute('iRow', a); g.instanceCount = 0; const e = new T.Mesh(g, m); e.frustumCulled = false; e.matrixAutoUpdate = false; e.renderOrder = -.5; if (sh < 2) W.cast(e, dm, sh === 1); scene.add(e); return { e, g, a }; };
      const L = model.lods; this.m = L.map((g, i) => mk(g, i === 0 && L.length > 1 ? 2 : 0)); if (L.length > 1) this.sh = mk(L[1], 1);
    }
    add(a) { a.row = this.list.length; this.list.push(a); return a; }
    /* solve every figure that can be seen (or whose shadow can) and send the bones */
    draw(cam) {
      const n = this.m.map(() => 0), c = cam.position; for (const a of this.list) {
        if (a.hide) { a.seen = false; continue; } const dx = a.x - c.x, dy = a.y - c.y, dz = a.z - c.z, d = SQ(dx * dx + dy * dy + dz * dz), R = this.r * a.s; if (d > (a.far || 420) * Math.max(1, a.s) * (W.farK || 1) || (W.globeR && a.x * a.x + a.z * a.z > (W.globeR - 1) ** 2)) { a.seen = false; continue; }
        sph.center.set(a.x, a.y + R * .8, a.z); sph.radius = R * 1.5; if (d > 34 + R * 2 && !fr.intersectsSphere(sph)) { a.seen = false; continue; }
        const cl = W.clear; if (cl && !cl.keep.includes(a)) { const t = Math.max(0, Math.min(1, ((a.x - cl.x) * cl.dx + (a.z - cl.z) * cl.dz) / cl.L)), ex = a.x - cl.x - cl.dx * t, ez = a.z - cl.z - cl.dz * t, w = .5 + .42 * R; a.veil = Math.max(0, Math.min(1, a.veil + (ex * ex + ez * ez < w * w ? -.1 : .06))); } else if (a.veil < 1) a.veil = Math.min(1, a.veil + .06); if (a.veil <= 0) { a.seen = false; continue; }
        a.seen = true; a.dist = d; if (d < 58) { a.pressR = this.press[0]; a.pressL = this.press[1]; press(a, d); } a.solve(); a.write(this.D, a.row * this.w * 4); if (a.L || a.R || a.two || a.on) W.hands(a); const q = d / (Math.max(.5, a.s) * W.lodK), l = q < this.near ? 0 : q < this.far ? 1 : 2, k = Math.min(l, this.m.length - 1); this.m[k].a.array[n[k]++] = a.row;
      }
      this.m.forEach((q, i) => { q.g.instanceCount = n[i]; q.e.visible = n[i] > 0; if (n[i]) q.a.needsUpdate = true; }); if (this.sh) { const q = this.sh; q.g.instanceCount = n[0]; q.e.visible = n[0] > 0; if (n[0]) { q.a.array.set(this.m[0].a.array.subarray(0, n[0])); q.a.needsUpdate = true; } } if (this.list.length) this.tex.needsUpdate = true;
    }
  };

  /* one figure: a target pose, a current pose that eases after it, and bone matrices */
  W.Figure = class {
    constructor(crowd, o = {}) {
      const n = crowd.nb; this.rig = crowd.rig; this.nb = n; this.x = this.y = this.z = this.yaw = this.pitch = this.roll = 0; this.s = 1; this.seed = 0; this.mask = 0; this.fade = 1; this.veil = 1; this.glow = 0; this.snow = 0; this.t = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.o = [0, 0, 0]; this.oc = [0, 0, 0]; this.sy = new Float32Array(n).fill(1); this.M = new Float32Array(n * 12); this.pal = new Float32Array(NP * 4).fill(1); this.hide = false; Object.assign(this, o); crowd.add(this); this.crowd = crowd;
    }
    colour(i, c) { const v = W.col(c); this.pal.set([v[0], v[1], v[2], 1], i * 4); return this; }
    parts(...p) { this.mask = p.reduce((a, b) => a + 2 ** b, 0); return this; }
    has(p) { return Math.floor(this.mask / 2 ** p) % 2 === 1; }
    part(p, on) { if (this.has(p) !== on) this.mask += on ? 2 ** p : -(2 ** p); }
    ease(dt, rate = 14) { const k = 1 - Math.exp(-rate * dt), t = this.t, c = this.c; for (let i = 0; i < c.length; i++) { c[i] += (t[i] - c[i]) * k; if (c[i] !== c[i]) c[i] = 0; } for (let i = 0; i < 3; i++) this.oc[i] += (this.o[i] - this.oc[i]) * k; }
    snap() { this.c.set(this.t); this.oc = [...this.o]; }
    solve() {
      const { M, c, rig, sy } = this, S = this.s; for (let b = 0; b < this.nb; b++) {
        const p = rig.parent[b], v = rig.piv[b], o = b * 12, i = b * 3; let rx = c[i], ry = c[i + 1], rz = c[i + 2], px, py, pz, q; if (p < 0) { rx += this.pitch; ry += this.yaw; rz += this.roll; }
        const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sn = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
        const a0 = cy * cz + sn * sx * sz, a1 = -cy * sz + sn * sx * cz, a2 = sn * cx, b0 = cx * sz, b1 = cx * cz, b2 = -sx, c0 = -sn * cz + cy * sx * sz, c1 = sn * sz + cy * sx * cz, c2 = cy * cx, k = sy[b];
        if (p < 0) { const Y = this.yaw, C = Math.cos(Y), D = Math.sin(Y), ox = v[0] + this.oc[0], oy = v[1] + this.oc[1], oz = v[2] + this.oc[2]; M[o] = a0 * S; M[o + 1] = a1 * S * k; M[o + 2] = a2 * S; M[o + 4] = b0 * S; M[o + 5] = b1 * S * k; M[o + 6] = b2 * S; M[o + 8] = c0 * S; M[o + 9] = c1 * S * k; M[o + 10] = c2 * S; M[o + 3] = this.x + (ox * C + oz * D) * S; M[o + 7] = this.y + oy * S; M[o + 11] = this.z + (-ox * D + oz * C) * S; continue; }
        q = p * 12; const u = rig.piv[p]; px = v[0] - u[0]; py = v[1] - u[1]; pz = v[2] - u[2];
        for (let r = 0; r < 12; r += 4) { const A = M[q + r], B = M[q + r + 1], C = M[q + r + 2]; M[o + r] = A * a0 + B * b0 + C * c0; M[o + r + 1] = (A * a1 + B * b1 + C * c1) * k; M[o + r + 2] = A * a2 + B * b2 + C * c2; M[o + r + 3] = A * px + B * py + C * pz + M[q + r + 3]; }
      }
    }
    write(D, k) {
      const { M, rig } = this; for (let b = 0; b < this.nb; b++) { const o = b * 12, v = rig.piv[b]; for (let r = 0; r < 12; r += 4) { const A = M[o + r], B = M[o + r + 1], C = M[o + r + 2]; D[k++] = A; D[k++] = B; D[k++] = C; D[k++] = M[o + r + 3] - A * v[0] - B * v[1] - C * v[2]; } }
      D[k++] = this.mask; D[k++] = this.fade * this.veil; D[k++] = this.glow; D[k++] = this.snow; D.set(this.pal, k);
    }
    /* world position of a point given in bind-pose coordinates */
    point(b, x, y, z, out = {}) { const M = this.M, o = b * 12, v = this.rig.piv[b]; x -= v[0]; y -= v[1]; z -= v[2]; out.x = M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3]; out.y = M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7]; out.z = M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]; return out; }
    /* matrix for something held at a point, turned rx,ry,rz from the bone */
    hold(b, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { const p = this.point(b, x, y, z, tmpP), M = this.M, o = b * 12, k = s / this.s * (this.itemS || 1), [a0, a1, a2, b0, b1, b2, c0, c1, c2] = rot(rx, ry, rz), H = new Array(12); for (let r = 0; r < 12; r += 4) { const A = M[o + r] * k, B = M[o + r + 1] * k, C = M[o + r + 2] * k; H[r] = A * a0 + B * b0 + C * c0; H[r + 1] = A * a1 + B * b1 + C * c1; H[r + 2] = A * a2 + B * b2 + C * c2; } H[3] = p.x; H[7] = p.y; H[11] = p.z; return H; }
  };
  const tmpP = {};
  const rot = W.rot = (rx, ry, rz) => { const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sn = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz); return [cy * cz + sn * sx * sz, -cy * sz + sn * sx * cz, sn * cx, cx * sz, cx * cz, -sx, -sn * cz + cy * sx * sz, sn * sz + cy * sx * cz, cy * cx]; };
  W.place = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { const r = rot(rx, ry, rz); return [r[0] * s, r[1] * s, r[2] * s, x, r[3] * s, r[4] * s, r[5] * s, y, r[6] * s, r[7] * s, r[8] * s, z]; };

  /* ---------- loose things in hands and on the ground; drawn afresh each frame ---------- */
  const IVS = /* glsl */`
attribute vec4 aCol,aMat; attribute float aLamp; attribute vec4 iA,iB,iC,iD; varying vec3 vP,vN; varying vec4 vC,vM; varying float vH,vL;
void main(){ vec4 p=vec4(position,1.); vP=vec3(dot(iA,p),dot(iB,p),dot(iC,p)); vN=normalize(vec3(dot(iA.xyz,normal),dot(iB.xyz,normal),dot(iC.xyz,normal)));
  vC=aCol; if(aMat.z>.5) vC.rgb*=sqrt(max(iD.rgb,0.)); vM=vec4(aMat.xy,0.,aMat.w); vH=vP.y-heightBi(vP.xz); vL=iD.w; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
  const kinds = {}; let iMat, iDep;
  W.defItem = (scene, name, max, fn) => {
    iMat = iMat || mat({ vs: IVS, fs: W.PROP.fs, defines: { LAMPDIR: 1 }, side: T.DoubleSide }); iDep = iDep || depthMat({ vs: IVS });
    const G = new Geo(); fn(G); const m = W.instMesh(G.build(), iMat, max, 16), g = m.geometry; g.setAttribute('iD', new T.InterleavedBufferAttribute(m.buf, 4, 12)); W.cast(m, iDep); scene.add(m); kinds[name] = { m, n: 0, max };
  };
  /* M = 3x4 matrix, tint = linear rgb, l = lamp level */
  W.item = (name, M, tint, l = 1) => { const k = kinds[name]; if (!k || k.n >= k.max) return; const o = k.n++ * 16, D = k.m.data; for (let i = 0; i < 12; i++) D[o + i] = M[i]; if (tint) { D[o + 12] = tint[0]; D[o + 13] = tint[1]; D[o + 14] = tint[2]; } else D[o + 12] = D[o + 13] = D[o + 14] = 1; D[o + 15] = l; };
  W.itemsBegin = () => { for (const k in kinds) kinds[k].n = 0; };
  W.itemsEnd = () => { for (const k in kinds) kinds[k].m.commit(kinds[k].n); };
})();
