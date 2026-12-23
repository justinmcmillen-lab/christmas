'use strict';
/* Rendering toolkit: shared uniforms, the lighting GLSL every material uses, and a small mesh builder. */
(() => {
  const T = THREE, { RNG, noise, clamp, lin, TAU } = W;
  const v3 = (x = 0, y = 0, z = 0) => ({ value: new T.Vector3(x, y, z) }), v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new T.Vector4(x, y, z, w) });
  const NPL = 8;

  /* One set of uniform objects shared by reference across all materials. */
  const U = W.U = {
    uTime: { value: 0 }, uCam: v3(), uWind: v4(.8, .6, .35, 0), uNight: { value: 0 },
    uSunDir: v3(0, 1, 0), uSunCol: v3(1, 1, 1), uAmbSky: v3(.3, .4, .6), uAmbGnd: v3(.2, .25, .4),
    uZen: v3(), uHor: v3(), uGlow: v3(), uGlowDir: v3(0, 0, 1),
    uFog: v4(.0009, .012, 10, 0), uFog2: v4(.004, .11, 9, 0),
    uShTex: { value: null }, uShMat: { value: new T.Matrix4() }, uShP: v4(1 / 2048, 1, .1, 0),
    uHeight: { value: null }, uNorT: { value: null }, uBio: { value: null }, uSunV: { value: null },
    uLampM: { value: null }, uLampS: { value: null }, uCanT: { value: null }, uNoi: { value: null },
    uTrail: { value: null }, uTrailP: v4(1, 0, 0, 0),
    uPL: { value: Array.from({ length: NPL }, () => new T.Vector4(0, -999, 0, 1)) },
    uPLC: { value: Array.from({ length: NPL }, () => new T.Vector3()) }, uPLn: { value: 0 },
    uSnowC: { value: 1 }, uSight: { value: 0 }, uPulse: v4(0, 0, 0, -1), uAur: v4(.1, 1, .5, 0), uFlick: { value: 1 },
    uFocus: v4(0, 0, 0, 0), uTreeFar: { value: 900 }
  };

  const COMMON = /* glsl */`
#define WS 2560.
#define CELL 2.5
#define HN 1024
precision highp sampler2DShadow;
uniform float uTime, uNight, uSight, uSnowC, uFlick, uTreeFar;
uniform vec3 uCam; uniform vec4 uWind, uPulse, uFocus;
uniform sampler2D uNoi; uniform highp sampler2D uHeight;
float sat(float x){return clamp(x,0.,1.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
int mir(int i){ if(i<0) i=-1-i; if(i>=HN) i=2*HN-1-i; return clamp(i,0,HN-1); }
float hTx(int x,int y){ return texelFetch(uHeight,ivec2(mir(x),mir(y)),0).r; }
vec4 bsp(float f){ float g=1.-f,f2=f*f,f3=f2*f; return vec4(g*g*g,3.*f3-6.*f2+4.,-3.*f3+3.*f2+3.*f+1.,f3)/6.; }
float heightAt(vec2 w){
  vec2 u=(w+WS*.5)/CELL-.5,i=floor(u),f=u-i; ivec2 b=ivec2(i); vec4 wx=bsp(f.x),wy=bsp(f.y); float s=0.;
  for(int j=0;j<4;j++){ s+=wy[j]*(hTx(b.x-1,b.y+j-1)*wx.x+hTx(b.x,b.y+j-1)*wx.y+hTx(b.x+1,b.y+j-1)*wx.z+hTx(b.x+2,b.y+j-1)*wx.w); }
  return s;
}
float heightBi(vec2 w){
  vec2 u=(w+WS*.5)/CELL-.5,i=floor(u),f=u-i; ivec2 b=ivec2(i);
  return mix(mix(hTx(b.x,b.y),hTx(b.x+1,b.y),f.x),mix(hTx(b.x,b.y+1),hTx(b.x+1,b.y+1),f.x),f.y);
}
`;

  const LIGHT = /* glsl */`
uniform vec3 uSunDir,uSunCol,uAmbSky,uAmbGnd,uZen,uHor,uGlow,uGlowDir;
uniform vec4 uFog,uFog2,uShP,uTrailP,uAur; uniform mat4 uShMat;
uniform highp sampler2DShadow uShTex;
uniform sampler2D uSunV,uLampM;
uniform vec4 uPL[${NPL}]; uniform vec3 uPLC[${NPL}]; uniform int uPLn;
vec3 skyCol(vec3 d){
  float y=max(d.y,0.),s=max(dot(d,uGlowDir),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*3.4));
  return c+uGlow*(pow(s,4.)*.26*exp(-y*2.2)+pow(s,20.)*.34+pow(s,160.)*.5);
}
float fogI(vec3 q,float dy,float L){ float k=dy*L*q.y; float m=abs(k)<1e-3?1.:(1.-exp(-k))/k; return q.x*L*m*exp(-(uCam.y-q.z)*q.y); }
vec3 applyFog(vec3 c,vec3 P){
  vec3 v=P-uCam; float L=max(length(v),1e-3); vec3 d=v/L;
  float f=1.-exp(-fogI(uFog.xyz,d.y,L)-fogI(uFog2.xyz,d.y,L));
  return mix(c,skyCol(normalize(vec3(d.x,abs(d.y)*.3+.015,d.z))),f);
}
float shadowAt(vec3 P,vec3 N,float far){
  vec3 q=P+N*uShP.z*(1.25-.85*sat(dot(N,uSunDir)))+uSunDir*uShP.z*.6;
  vec3 s=(uShMat*vec4(q,1.)).xyz; vec2 e=abs(s.xy-.5)*2.; float f=1.-smoothstep(.8,.97,max(e.x,e.y));
  if(f<=0.||s.z>=1.) return far;
  float t=uShP.x,r=texture(uShTex,s)*.2;
  r+=(texture(uShTex,s+vec3(-.6,-1.5,0.)*t)+texture(uShTex,s+vec3(1.5,-.6,0.)*t)+texture(uShTex,s+vec3(.6,1.5,0.)*t)+texture(uShTex,s+vec3(-1.5,.6,0.)*t))*.2;
  return mix(far,r,f);
}
vec3 lampRaw(vec2 uv){ return texture(uLampM,uv).rgb; }
vec3 lampAt(vec3 P,vec3 N,float hag){
  vec2 uv=P.xz/WS+.5; vec3 l=lampRaw(uv); float v=exp(-max(hag-2.5,0.)*.17);
#ifdef LAMPDIR
  const float e=1.4/WS; const vec3 k=vec3(.4); float c=dot(l,k);
  vec2 g=vec2(dot(lampRaw(uv+vec2(e,0.)),k)-c,dot(lampRaw(uv+vec2(0.,e)),k)-c)/(c*.3+.02);
  g/=max(1.,length(g)); v*=.35+.95*sat(dot(N,normalize(vec3(g.x,.5,g.y)))*.6+.4);
#endif
  return l*v*uFlick;
}
struct Surf{ vec3 P,N,alb,emi; float ao,gloss,wrap,hag,rim,far; };
Surf surf(vec3 P,vec3 N,vec3 alb){ return Surf(P,N,alb,vec3(0.),1.,0.,.2,0.,.35,1.); }
vec3 shade(Surf s){
  vec3 V=normalize(uCam-s.P);
  float sv=texture(uSunV,s.P.xz/WS+.5).r, sh=sv>.01?shadowAt(s.P,s.N,s.far)*sv:0.;
  float df=sat((dot(s.N,uSunDir)+s.wrap)/(1.+s.wrap));
  vec3 li=mix(uAmbGnd,uAmbSky,s.N.y*.5+.5)*s.ao+uSunCol*(df*sh), ll=lampAt(s.P,s.N,s.hag)*(.4+.6*s.ao);
  for(int i=0;i<uPLn;i++){ vec3 d=uPL[i].xyz-s.P; float r=uPL[i].w,q=dot(d,d),a=sat(1.-q/(r*r)); if(a>0.) ll+=uPLC[i]*(a*a/(1.+q*.22))*(.25+.75*sat(dot(s.N,d*inversesqrt(q+.01))*.7+.3)); }
  li+=ll*(1.1/(1.+.3*dot(ll,vec3(.45,.4,.15)))); /* fire and lamps add up gently, so the snow beside them keeps its shape */
  vec3 c=s.alb*li; float nv=1.-sat(dot(s.N,V));
  if(s.gloss>0.){ vec3 H=normalize(V+uSunDir); c+=uSunCol*(pow(sat(dot(s.N,H)),mix(10.,220.,s.gloss))*s.gloss*2.*sh); c+=skyCol(reflect(-V,s.N))*(.03+.97*nv*nv*nv*nv*nv)*s.gloss; }
  return c+uAmbSky*(nv*nv*nv*s.rim*s.ao)+s.emi;
}
/* Red sight: threads of light under the snow, and a ring that runs outward when it starts. */
vec3 sight(vec3 P,vec3 N){
  if(uSight<=0.) return vec3(0.);
  float d=distance(P,uPulse.xyz), ring=exp(-pow((d-uPulse.w)*.22,2.));
  vec2 q=P.xz*.05; float w=texture(uNoi,q*.6).b;
  float a=abs(texture(uNoi,q+w*.25).b-.5), b=abs(texture(uNoi,q*2.3-w*.3+.3).b-.5);
  float th=smoothstep(.022,.0,a)+.55*smoothstep(.02,.0,b);
  float run=.55+.45*sin(d*.35-uTime*3.+w*9.);
  float in_=smoothstep(0.,14.,uPulse.w-d)*smoothstep(95.,30.,d);
  return (vec3(1.,.22,.1)*th*run*in_*1.5+vec3(1.,.5,.25)*ring*.8)*uSight*(.35+.65*sat(N.y));
}
`;

  const noTone = { toneMapped: false, fog: false, lights: false };
  /* Material factory. vs/fs are main bodies plus their own declarations. */
  W.mat = o => {
    const m = new T.ShaderMaterial({
      vertexShader: COMMON + o.vs, fragmentShader: COMMON + LIGHT + o.fs, uniforms: { ...U, ...(o.uniforms || {}) },
      defines: { ...(o.defines || {}) }, side: o.side ?? T.FrontSide, transparent: !!o.transparent, ...noTone
    });
    if (o.additive) { m.transparent = true; m.blending = T.CustomBlending; m.blendSrc = o.premul ? T.OneFactor : T.SrcAlphaFactor; m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneFactor; }
    if (o.transparent || o.additive) m.depthWrite = false;
    if (o.depthWrite !== undefined) m.depthWrite = o.depthWrite;
    if (o.depthTest !== undefined) m.depthTest = o.depthTest;
    return m;
  };
  /* Shadow-pass twin: same vertex work, no colour. */
  W.depthMat = o => {
    const m = new T.ShaderMaterial({ vertexShader: COMMON + o.vs, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}', uniforms: { ...U, ...(o.uniforms || {}) }, defines: { ...(o.defines || {}), DEPTH: 1 }, side: T.DoubleSide, ...noTone });
    m.polygonOffset = true; m.polygonOffsetFactor = 1.5; m.polygonOffsetUnits = 2; return m;
  };
  W.casters = [];
  W.cast = (mesh, depth, onlyShadow) => { mesh.layers.enable(1); if (onlyShadow) mesh.layers.disable(0); W.casters.push({ mesh, mat: mesh.material, depth }); return mesh; };

  /* Tiling noise: rg = slope, b = soft fbm, a = white noise. */
  W.makeNoiseTexture = () => {
    const n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), r = RNG(77);
    let mn = 9, mx = -9;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let s = 0, a = .5, f = 4; for (let o = 0; o < 6; o++) { s += a * noise(x / n * f + o * 3.7 * 0, y / n * f, f); a *= .5; f *= 2; }
      h[y * n + x] = s; mn = Math.min(mn, s); mx = Math.max(mx, s);
    }
    const g = (x, y) => (h[((y + n) % n) * n + (x + n) % n] - mn) / (mx - mn);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = (y * n + x) * 4, dx = (g(x + 1, y) - g(x - 1, y)) * 4.5, dy = (g(x, y + 1) - g(x, y - 1)) * 4.5;
      d[k] = clamp(dx * .5 + .5) * 255; d[k + 1] = clamp(dy * .5 + .5) * 255; d[k + 2] = g(x, y) * 255; d[k + 3] = r() * 255;
    }
    const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    U.uNoi.value = t;
  };

  /* ---------- mesh builder ---------- */
  const colCache = new Map();
  const col = c => { if (Array.isArray(c)) return c; let v = colCache.get(c); if (!v) colCache.set(c, v = lin(c)); return v; };
  W.col = col;
  const E = new T.Euler(), Q = new T.Quaternion(), A = new T.Vector3(), B = new T.Vector3(), M4 = new T.Matrix4();

  class Geo {
    constructor() { this.P = []; this.N = []; this.C = []; this.Q = []; this.L = []; this.I = []; this.n = 0; this.M = new T.Matrix4(); this.nm = new T.Matrix3(); this.st = []; this.o = { c: [1, 1, 1], s: 0, e: 0, g: 0, w: 0, x: 0, l: 0 }; }
    /* push a transform (and style); pop restores both */
    push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
      this.st.push([this.M.clone(), { ...this.o }]);
      E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); A.set(x, y, z); if (Array.isArray(s)) B.set(s[0], s[1], s[2]); else B.set(s, s, s);
      this.M.multiply(M4.compose(A, Q, B)); this.nm.getNormalMatrix(this.M); return this;
    }
    pop() { const [m, o] = this.st.pop(); this.M = m; this.o = o; this.nm.getNormalMatrix(m); return this; }
    at(x, y, z, r, s, fn) { const q = Array.isArray(r) ? r : [0, r || 0, 0]; this.push(x, y, z, q[0], q[1], q[2], s ?? 1); fn(this); return this.pop(); }
    set(o) { Object.assign(this.o, o); if (o.c !== undefined) this.o.c = col(o.c); return this; }
    with(o, fn) { if (!o) return fn(); const k = this.o; this.o = { ...k, ...o }; if (o.c !== undefined) this.o.c = col(o.c); fn(); this.o = k; }
    v(x, y, z, nx, ny, nz, c, s) {
      const m = this.M.elements, n = this.nm.elements, o = this.o; c = c || o.c;
      this.P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      let a = n[0] * nx + n[3] * ny + n[6] * nz, b = n[1] * nx + n[4] * ny + n[7] * nz, d = n[2] * nx + n[5] * ny + n[8] * nz; const l = 1 / (Math.sqrt(a * a + b * b + d * d) || 1);
      this.N.push(a * l, b * l, d * l);
      this.C.push(Math.sqrt(clamp(c[0])), Math.sqrt(clamp(c[1])), Math.sqrt(clamp(c[2])), s ?? o.s); this.Q.push(o.e, o.g, o.w, o.x); this.L.push(o.l);
      return this.n++;
    }
    tri(a, b, c) { this.I.push(a, b, c); }
    quad(a, b, c, d) { this.I.push(a, b, c, a, c, d); }
    /* bevelled box, centred on x,y,z */
    box(x, y, z, w, h, d, o) {
      this.with(o, () => {
        const r = o && o.r; if (r) this.push(x, y, z, r[0], r[1], r[2]);
        if (o && o.b === .0001) { const X = r ? 0 : x, Y = r ? 0 : y, Z = r ? 0 : z, a = w / 2, b = h / 2, c = d / 2, f = (p, n) => { const k = p.map(q => this.v(X + q[0] * a, Y + q[1] * b, Z + q[2] * c, n[0], n[1], n[2])); this.quad(k[0], k[1], k[2], k[3]); };
          f([[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]], [1, 0, 0]); f([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]); f([[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]], [0, 1, 0]); f([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]); f([[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]], [0, 0, -1]); if (r) this.popKeep(); return; }
        const X = r ? 0 : x, Y = r ? 0 : y, Z = r ? 0 : z, hx = w / 2, hy = h / 2, hz = d / 2, b = Math.min(o?.b ?? .03, hx * .9, hy * .9, hz * .9), base = this.n, p = [];
        for (let i = 0; i < 8; i++) {
          const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
          for (let a = 0; a < 3; a++) {
            const q = [sx * (a === 0 ? hx : hx - b), sy * (a === 1 ? hy : hy - b), sz * (a === 2 ? hz : hz - b)];
            p.push(q); this.v(X + q[0], Y + q[1], Z + q[2], a === 0 ? sx : 0, a === 1 ? sy : 0, a === 2 ? sz : 0);
          }
        }
        const F = (l, nx, ny, nz) => {
          const [a, b2, c] = [p[l[0]], p[l[1]], p[l[2]]], ux = b2[0] - a[0], uy = b2[1] - a[1], uz = b2[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
          if ((uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz < 0) l.reverse();
          for (let i = 1; i < l.length - 1; i++) this.I.push(base + l[0], base + l[i], base + l[i + 1]);
        };
        const f = (a, l) => l.map(c => c * 3 + a);
        F(f(0, [1, 3, 7, 5]), 1, 0, 0); F(f(0, [0, 4, 6, 2]), -1, 0, 0); F(f(1, [2, 6, 7, 3]), 0, 1, 0); F(f(1, [0, 1, 5, 4]), 0, -1, 0); F(f(2, [4, 5, 7, 6]), 0, 0, 1); F(f(2, [0, 2, 3, 1]), 0, 0, -1);
        for (let a = 0; a < 3; a++) { const u = (a + 1) % 3, t = (a + 2) % 3;   // edge runs along axis t, between faces a and u
          for (let sa = 0; sa < 2; sa++) for (let su = 0; su < 2; su++) { const c0 = (sa << a) | (su << u), c1 = c0 | (1 << t), n = [0, 0, 0]; n[a] = sa ? 1 : -1; n[u] = su ? 1 : -1; F([c0 * 3 + a, c1 * 3 + a, c1 * 3 + u, c0 * 3 + u], n[0], n[1], n[2]); } }
        for (let i = 0; i < 8; i++) F([i * 3, i * 3 + 1, i * 3 + 2], i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1);
        if (r) this.popKeep();
      });
      return this;
    }
    popKeep() { const o = this.o, [m] = this.st.pop(); this.M = m; this.nm.getNormalMatrix(m); this.o = o; }
    /* profile = [[radius, y, style?], ...] bottom to top, spun round Y */
    lathe(x, y, z, prof, seg = 12, o) {
      this.with(o, () => {
        const S = []; for (let i = 0; i < prof.length - 1; i++) { const a = prof[i], b = prof[i + 1]; let nr = b[1] - a[1], ny = a[0] - b[0]; const l = Math.hypot(nr, ny) || 1; S.push([nr / l, ny / l]); }
        const wob = o?.wob, sm = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > .55, avg = (a, b) => { const r = a[0] + b[0], q = a[1] + b[1], l = Math.hypot(r, q) || 1; return [r / l, q / l]; };
        const ring = (p, n) => { const st = this.n, keep = this.o; if (p[2]) { this.o = { ...keep, ...p[2] }; if (p[2].c !== undefined) this.o.c = col(p[2].c); }
          for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, c = Math.sin(t), s = Math.cos(t), w = wob ? wob(t, p[1]) : 1; this.v(x + c * p[0] * w, y + p[1], z + s * p[0] * w, c * n[0], n[1], s * n[0]); }
          this.o = keep; return st; };
        for (let i = 0; i < S.length; i++) {
          const a = ring(prof[i], sm(S[i - 1], S[i]) ? avg(S[i - 1], S[i]) : S[i]), b = ring(prof[i + 1], sm(S[i], S[i + 1]) ? avg(S[i], S[i + 1]) : S[i]);
          for (let k = 0; k < seg; k++) { if (prof[i][0] > 1e-4) this.I.push(a + k, a + k + 1, b + k); if (prof[i + 1][0] > 1e-4) this.I.push(a + k + 1, b + k + 1, b + k); }
        }
      });
      return this;
    }
    cyl(x, y, z, r0, r1, h, seg = 10, o) { return this.lathe(x, y, z, [[0, 0], [r0, 0], [r1, h], [0, h]], seg, o); }
    cone(x, y, z, r, h, seg = 8, o) { return this.lathe(x, y, z, [[0, 0], [r, 0], [0.0001, h]], seg, o); }
    ell(x, y, z, rx, ry, rz, seg = 10, rings = 7, o) {
      this.with(o, () => {
        const b = this.n; for (let j = 0; j <= rings; j++) { const f = j / rings * Math.PI, sy = -Math.cos(f), r = Math.sin(f); for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, nx = Math.sin(t) * r, nz = Math.cos(t) * r; this.v(x + nx * rx, y + sy * ry, z + nz * rz, nx / rx, sy / ry, nz / rz); } }
        const q = seg + 1; for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const a = b + j * q + i; if (j > 0) this.I.push(a, a + 1, a + q); if (j < rings - 1) this.I.push(a + 1, a + q + 1, a + q); }
      });
      return this;
    }
    /* plain box without bevels, for thin boards */
    sbox(x, y, z, w, h, d, o) { return this.box(x, y, z, w, h, d, { ...o, b: 0.0001 }); }
    /* tube along points; rad = number | array | f(t) */
    tube(pts, rad, seg = 6, o) {
      this.with(o, () => {
        const n = pts.length, R = t => typeof rad === 'function' ? rad(t) : Array.isArray(rad) ? rad[Math.min(rad.length - 1, Math.round(t * (rad.length - 1)))] : rad;
        const d = new T.Vector3(), nn = new T.Vector3(), bb = new T.Vector3(), pd = new T.Vector3(); let prev = -1;
        for (let i = 0; i < n; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i]; d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
          if (i === 0) { nn.set(Math.abs(d.y) > .9 ? 1 : 0, Math.abs(d.y) > .9 ? 0 : 1, 0); }
          nn.addScaledVector(d, -nn.dot(d)).normalize(); bb.crossVectors(d, nn); pd.copy(d);
          const r = R(i / (n - 1)), st = this.n;
          for (let k = 0; k <= seg; k++) { const t = k / seg * TAU, c = Math.cos(t), s = Math.sin(t), x = nn.x * c + bb.x * s, y = nn.y * c + bb.y * s, z = nn.z * c + bb.z * s; this.v(p[0] + x * r, p[1] + y * r, p[2] + z * r, x, y, z); }
          if (prev >= 0) for (let k = 0; k < seg; k++) this.quad(prev + k, prev + k + 1, st + k + 1, st + k);
          if (i === 0 || i === n - 1) { const g = i ? 1 : -1, c = this.v(p[0] + d.x * r * .5 * g, p[1] + d.y * r * .5 * g, p[2] + d.z * r * .5 * g, d.x * g, d.y * g, d.z * g); for (let k = 0; k < seg; k++) i ? this.tri(st + k, st + k + 1, c) : this.tri(st + k + 1, st + k, c); }
          prev = st;
        }
      });
      return this;
    }
    /* parametric patch f(u,v) -> [x,y,z, colour?, snow?]; faces dP/du x dP/dv */
    surf(nu, nv, f, o) {
      this.with(o, () => {
        const b = this.n, e = 1e-3;
        for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
          const u = i / nu, v = j / nv, p = f(u, v), u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e), a = f(u0, v), c = f(u1, v), d = f(u, v0), g = f(u, v1);
          const ax = c[0] - a[0], ay = c[1] - a[1], az = c[2] - a[2], bx = g[0] - d[0], by = g[1] - d[1], bz = g[2] - d[2];
          let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (nx * nx + ny * ny + nz * nz < 1e-18) ny = 1;
          this.v(p[0], p[1], p[2], nx * 1e6, ny * 1e6, nz * 1e6, p[3] && col(p[3]), p[4]);
        }
        const q = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * q + i; this.quad(a, a + 1, a + q + 1, a + q); }
      });
      return this;
    }
    /* copy another Geo in, placed and tinted */
    add(g, x = 0, y = 0, z = 0, ry = 0, s = 1, o = {}) {
      this.push(x, y, z, o.rx || 0, ry, o.rz || 0, s); const b = this.n, k = this.o;
      for (let i = 0; i < g.n; i++) {
        const c = [g.C[i * 4] ** 2, g.C[i * 4 + 1] ** 2, g.C[i * 4 + 2] ** 2]; if (o.tint) { c[0] *= o.tint[0]; c[1] *= o.tint[1]; c[2] *= o.tint[2]; }
        this.o = { c, s: g.C[i * 4 + 3], e: g.Q[i * 4], g: g.Q[i * 4 + 1], w: g.Q[i * 4 + 2], x: g.Q[i * 4 + 3], l: g.L[i] ? (o.lamp ?? g.L[i]) : 0 };
        this.v(g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2], g.N[i * 3], g.N[i * 3 + 1], g.N[i * 3 + 2]);
      }
      this.o = k; for (const i of g.I) this.I.push(i + b); this.pop(); return this;
    }
    build() {
      const g = new T.BufferGeometry(), u8 = a => { const r = new Uint8Array(a.length); for (let i = 0; i < r.length; i++) r[i] = clamp(a[i]) * 255 + .5; return r; };
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(this.N), 3));
      g.setAttribute('aCol', new T.BufferAttribute(u8(this.C), 4, true)); g.setAttribute('aMat', new T.BufferAttribute(u8(this.Q), 4, true)); g.setAttribute('aLamp', new T.BufferAttribute(new Float32Array(this.L), 1));
      g.setIndex(new T.BufferAttribute(this.n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.computeBoundingSphere(); return g;
    }
    get tris() { return this.I.length / 3; }
  }
  W.Geo = Geo;

  /* ---------- static prop material: houses, rocks, lamps, bridges, giant caps ---------- */
  const PVS = /* glsl */`
attribute vec4 aCol,aMat; attribute float aLamp;
#ifdef INST
attribute vec4 iA,iB;
#endif
uniform sampler2D uLampS; varying vec3 vP,vN; varying vec4 vC,vM; varying float vH,vL;
void main(){
#ifdef INST
  float cy=cos(iB.x),sy=sin(iB.x); mat3 R=mat3(cy,0.,-sy,0.,1.,0.,sy,0.,cy);
  vec3 P=iA.xyz+R*(position*iA.w*vec3(1.,iB.z,1.)); vN=normalize(R*normal); vC=aCol; vC.rgb*=iB.y;
  float g=iA.y;
#else
  vec3 P=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); vC=aCol; float g=heightBi(P.xz);
#endif
  float w=aMat.z; if(w>0.){ float p=uTime*1.4+P.x*.35+P.z*.3; P.xz+=uWind.xy*(sin(p)*.6+sin(p*2.3)*.25+.3)*w*uWind.z*1.2; }
  vP=P; vM=aMat; vH=P.y-g; vL=aLamp>0.5?texelFetch(uLampS,ivec2(int(aLamp+.5),0),0).r:1.;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
  W.globeS = { value: new T.Vector4(0, 0, 0, 100) };
  const PFS = /* glsl */`
varying vec3 vP,vN; varying vec4 vC,vM; varying float vH,vL; uniform vec4 uGlobeS;
void main(){
#ifdef GLOBE
  if(distance(vP,uGlobeS.xyz)>uGlobeS.w) discard;
#endif
  vec3 N=normalize(gl_FrontFacing?vN:-vN); vec3 a=vC.rgb*vC.rgb;
  vec4 n=texture(uNoi,vP.xz*.21+vP.y*.13), n2=texture(uNoi,vec2(vP.x+vP.z,vP.y)*.55);
  a*=.86+.28*n2.b;
  float e=vM.x; if(e>.05) a=mix(vec3(.045,.06,.08),a,clamp(vL,0.,1.));
  float sn=smoothstep(.5,.66,N.y*.86+(n.b-.5)*.75+(vC.a-.6)*.9)*step(.02,vC.a)*uSnowC*(1.-step(.05,e));
  a=mix(a,vec3(.86,.9,.97),sn);
  Surf s=surf(vP,N,a); s.gloss=vM.y*(1.-sn); s.hag=vH; s.wrap=mix(.12,.3,sn); s.ao=.55+.45*sat(vH*.5+.25);
  if(vM.w>.4){ s.wrap=.6; s.emi+=a*(.12+uNight*.5)*vM.w; }
  s.emi+=a*e*(vL*(5.5+n2.b*2.)*uFlick)+a*step(.05,e)*.02;
  s.emi+=sight(vP,N)*.3;
  gl_FragColor=vec4(applyFog(shade(s),vP),1.);
}`;
  W.PROP = { vs: PVS, fs: PFS };
  W.propMat = W.mat({ vs: PVS, fs: PFS, uniforms: { uGlobeS: W.globeS }, defines: { LAMPDIR: 1 }, side: T.DoubleSide });
  W.propDepth = W.depthMat({ vs: PVS });
  W.propInst = W.mat({ vs: PVS, fs: PFS, uniforms: { uGlobeS: W.globeS }, defines: { INST: 1 }, side: T.DoubleSide });
  W.propInstDepth = W.depthMat({ vs: PVS, defines: { INST: 1 } });
  W.addProp = (g, scene, cast = true) => { const m = new T.Mesh(g.build ? g.build() : g, W.propMat); m.matrixAutoUpdate = false; if (cast) W.cast(m, W.propDepth); scene.add(m); return m; };

  /* Instanced mesh whose per-instance data is two vec4s (iA: xyz+scale, iB: free). */
  W.instMesh = (geo, mat, max, stride = 8) => {
    const g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    const buf = new T.InstancedInterleavedBuffer(new Float32Array(max * stride), stride, 1); buf.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iA', new T.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iB', new T.InterleavedBufferAttribute(buf, 4, 4));
    if (stride > 8) g.setAttribute('iC', new T.InterleavedBufferAttribute(buf, 4, 8));
    g.instanceCount = 0; const m = new T.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.data = buf.array; m.buf = buf; m.max = max;
    m.commit = n => { g.instanceCount = Math.min(n, max); m.visible = n > 0; if (n) { buf.clearUpdateRanges?.(); buf.addUpdateRange?.(0, Math.min(n, max) * stride); buf.needsUpdate = true; } };
    return m;
  };
})();
