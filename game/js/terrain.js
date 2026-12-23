'use strict';
/* Snow surface: nested height-mapped grids, plus the three helper maps it reads
   (mountain shade, lamp light, footprints). */
(() => {
  const T = THREE, { U, mat, clamp } = W, GN = 128, LEVELS = 7, S0 = .8;

  function ring(hole) {
    const p = [], ix = [], h = GN / 2, q = GN + 1; for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) p.push(i, 0, j);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const a = i - h, b = j - h; if (hole && a >= -hole && a < hole && b >= -hole && b < hole) continue;
      const k = j * q + i; if ((i + j) & 1) ix.push(k, k + q, k + q + 1, k, k + q + 1, k + 1); else ix.push(k, k + q, k + 1, k + 1, k + q, k + q + 1);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
  }

  const vs = /* glsl */`
uniform vec4 uLv; varying vec3 vP;
void main(){
  vec2 g=position.xz,w=g*uLv.z+uLv.xy,d=abs(w-uCam.xz)/(uLv.z*64.);
  float m=clamp((max(d.x,d.y)-.7)/.2,0.,1.); w-=fract(g*.5)*2.*uLv.z*m;
  vP=vec3(w.x,heightAt(w),w.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);
}`;
  const fs = /* glsl */`
varying vec3 vP; uniform sampler2D uNorT,uBio,uCanT,uTrail; uniform vec4 uGlobeS;
float crack(vec2 p){ vec2 n=floor(p),f=p-n; float a=9.,b=9.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); float d=length(g+h22(n+g)-f); if(d<a){b=a;a=d;} else b=min(b,d);} return smoothstep(.07,.0,b-a); }
void main(){
#ifdef GLOBE
  if(distance(vP,uGlobeS.xyz)>uGlobeS.w) discard;
#endif
  vec3 P=vP; vec2 uv=P.xz/WS+.5; float D=length(P-uCam);
  vec4 nt=texture(uNorT,uv); vec2 sl=nt.xy; if(uv.x<0.||uv.x>1.) sl.x=-sl.x; if(uv.y<0.||uv.y>1.) sl.y=-sl.y;
  vec4 bio=texture(uBio,uv); float up=sqrt(max(0.,1.-dot(sl,sl))), glm=nt.w;
  float k1=smoothstep(190.,25.,D),k2=smoothstep(48.,5.,D);
  vec4 a=texture(uNoi,P.xz*.0137),b=texture(uNoi,P.xz*.062+a.xy*.12),c=texture(uNoi,P.xz*.29);
  vec2 wd=normalize(uWind.xy+.001); vec4 r=texture(uNoi,vec2(dot(P.xz,wd),dot(P.xz,vec2(-wd.y,wd.x))*.3)*.085+a.xy*.06);
  float pd=bio.g*10., path=smoothstep(3.3,1.6,pd+(b.b-.5)*1.7+(c.b-.5)*.8), id=(bio.b-.5)*20.;
  float ice=smoothstep(-.1,.35,id+(b.b-.5)*1.1);
  float rock=smoothstep(.8,.64,up+(b.b-.5)*.3+(c.b-.5)*.1*k1);
  vec2 dn=(a.xy-.5)*.16+(b.xy-.5)*.2*k1+((r.xy-.5)*.34*(1.-path)+(c.xy-.5)*mix(.1,.3,path))*k2;
  vec3 snow=mix(vec3(.74,.81,.93),vec3(.83,.87,.94),a.b);
  vec3 alb=mix(snow,mix(vec3(.47,.49,.57),vec3(.40,.36,.36),smoothstep(.52,.75,b.r))*(.8+.45*c.b),path*.85);
  /* under the trees */
  float can=texture(uCanT,uv).r; alb*=mix(vec3(1.),vec3(.5,.55,.62),can*.85);
  alb=mix(alb,vec3(.10,.075,.06),can*k1*smoothstep(.56,.72,c.b)*.55);
  alb=mix(alb,alb*vec3(.72,.64,.7),glm*.8);
  /* rock breaks through on steep ground */
  if(rock>.01){ float st=texture(uNoi,vec2(P.y*.035+a.b*.3,(P.x+P.z)*.006)).b; vec3 rk=mix(vec3(.07,.075,.095),vec3(.2,.19,.21),st)*(.7+.6*b.b); rk=mix(rk,rk*vec3(.8,.62,.62),glm); alb=mix(alb,rk,rock); dn+=(b.xy-.5)*rock*.9; }
  /* from far off the forest is only a tone */
  float ft=smoothstep(uTreeFar*.72,uTreeFar,D)*smoothstep(.25,.6,bio.r+(b.b-.5)*.5); alb=mix(alb,vec3(.055,.085,.105),ft*.8);
  /* footprints */
  float tr=0.; vec2 to=abs(P.xz-uTrailP.yz);
  float tm=smoothstep(uTrailP.w*.5,uTrailP.w*.42,max(to.x,to.y))*smoothstep(42.,26.,D);
  if(tm>0.){ vec2 tu=P.xz*uTrailP.x; float e=.0014; tr=texture(uTrail,tu).r; vec2 tg=vec2(texture(uTrail,tu+vec2(e,0.)).r-tr,texture(uTrail,tu+vec2(0.,e)).r-tr); tr*=tm*(1.-ice*.7); dn+=tg*1.5*tm*(1.-ice*.8); alb*=1.-.34*tr; }
  Surf s=surf(P,vec3(0.,1.,0.),alb); s.wrap=.16; s.rim=.12; s.hag=0.;
  float sg=0.;
  if(ice>.01){
    vec2 q=P.xz; float cr=max(crack(q*.085),crack(q*.23+4.)*.45)*k1+crack(q*.031+9.)*.8;
    float dr=smoothstep(.5,.63,texture(uNoi,q*.0105+.3).b+(c.b-.5)*.22+smoothstep(5.,0.,id)*.16);
    vec3 dp=mix(vec3(.010,.045,.07),vec3(.035,.15,.19),b.b)+smoothstep(.93,1.,texture(uNoi,q*.5).a)*.1*k2; dp=mix(dp,vec3(.4,.56,.64),cr*.55);
    float ic=ice*(1.-dr); alb=mix(alb,dp,ic); s.alb=alb; sg=ic; dn=mix(dn,(c.xy-.5)*.035+(b.xy-.5)*.02,ic); s.gloss=ic*.85;
  }
  s.N=normalize(vec3(sl.x+dn.x,up,sl.y+dn.y)); s.ao=nt.z*(1.-can*.4)*(1.-.25*tr); s.far=1.-.62*smoothstep(.1,.7,bio.r);
  s.alb=alb; vec3 V=normalize(uCam-P);
  if(sg>0.){ vec3 R=reflect(-V,s.N); float au=texture(uNoi,R.xz/(R.y+.35)*.09+uTime*.0012).b; s.emi+=uAur.rgb*uAur.w*smoothstep(.45,.8,au)*sg*(.05+.4*pow(1.-sat(V.y),3.)); s.emi+=lampAt(P,s.N,0.)*sg*.05; }
  /* glints */
  if(D<46.&&sg<.5){ vec2 g=floor(P.xz*15.); float h=h12(g); if(h>.95){ vec2 gc=fract(P.xz*15.)-.5-(h22(g)-.5)*.5;  float tw=fract(h*91.+dot(V.xz,vec2(5.3,3.7))*2.2+V.y*3.); s.emi+=(uSunCol*.8+uAmbSky*.7+lampAt(P,s.N,0.)*.6)*smoothstep(.86,1.,tw)*smoothstep(46.,10.,D)*(1.-can)*1.9*smoothstep(.2,.02,length(gc)); } }
  s.emi+=sight(P,s.N);
  gl_FragColor=vec4(applyFog(shade(s),P),1.);
}`;

  const uGlobeS = W.globeS;
  W.buildTerrain = scene => {
    const g0 = ring(0), g1 = ring(GN / 4 - 2), lv = [];
    for (let i = 0; i < LEVELS; i++) {
      const m = mat({ vs, fs, uniforms: { uLv: { value: new T.Vector4(0, 0, S0 * 2 ** i, i) }, uGlobeS } }), me = new T.Mesh(i ? g1 : g0, m);
      me.frustumCulled = false; me.matrixAutoUpdate = false; me.renderOrder = -5 + i * .1; scene.add(me); lv.push(me);
    }
    let globe = false;
    W.terrain = {
      uGlobeS, levels: lv,
      setGlobe(on) { if (on === globe) return; globe = on; for (const m of [...lv.map(l => l.material), W.propMat, W.propInst]) { if (on) m.defines.GLOBE = 1; else delete m.defines.GLOBE; m.needsUpdate = true; } },
      update(cam) { for (const l of lv) { const u = l.material.uniforms.uLv.value, s = u.z * 2; u.x = Math.round(cam.x / s) * s; u.y = Math.round(cam.z / s) * s; } }
    };
  };

  /* ---------- small offscreen passes ---------- */
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const oc = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1), qs = new T.Scene(), qm = new T.Mesh(tri); qm.frustumCulled = false; qs.add(qm);
  W.fsPass = (r, material, target) => { qm.material = material; r.setRenderTarget(target); r.render(qs, oc); };
  W.fsVS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const one = (img, fmt = T.RGBAFormat) => { const t = new T.DataTexture(new Uint8Array(img), 1, 1, fmt); t.needsUpdate = true; return t; };

  /* mountain shade: march each texel toward the sun */
  const sunRT = new T.WebGLRenderTarget(512, 512, { format: T.RedFormat, type: T.UnsignedByteType, depthBuffer: false }); sunRT.texture.wrapS = sunRT.texture.wrapT = T.MirroredRepeatWrapping;
  const sunMat = mat({ vs: W.fsVS, fs: /* glsl */`varying vec2 vUv; uniform vec3 uSD; void main(){ vec2 w=(vUv-.5)*WS; float h=heightBi(w)+1.2,v=1.,t=8.;
    for(int i=0;i<38;i++){ vec3 p=vec3(w.x,h,w.y)+uSD*t; if(p.y>460.) break; v=min(v,.5+(p.y-heightBi(p.xz))/t*13.); t*=1.135; } gl_FragColor=vec4(smoothstep(0.,1.,v)); }`, uniforms: { uSD: v3() }, depthTest: false, depthWrite: false });
  function v3() { return { value: new T.Vector3(0, 1, 0) }; }
  const lastSun = new T.Vector3(); let sunT = 0;
  W.updateSunMap = (r, dir, dt, force) => { sunT -= dt; if (!force && (sunT > 0 || lastSun.distanceToSquared(dir) < 2e-5)) return; sunT = .35; lastSun.copy(dir); sunMat.uniforms.uSD.value.copy(dir); W.fsPass(r, sunMat, sunRT); U.uSunV.value = sunRT.texture; };

  /* lamp light: every static lamp, window and glowing cap splatted from above */
  const LM = 1536, lampRT = new T.WebGLRenderTarget(LM, LM, { type: T.HalfFloatType, depthBuffer: false }), lamps = W.lamps = [], MAXL = 4096;
  const state = new Float32Array(1024).fill(0), stTex = new T.DataTexture(state, 1024, 1, T.RedFormat, T.FloatType); stTex.internalFormat = 'R32F'; stTex.minFilter = stTex.magFilter = T.NearestFilter; stTex.needsUpdate = true; U.uLampS.value = stTex;
  W.lampState = state; let nextLamp = 1; W.newLamp = (on = 1) => { const i = nextLamp++; state[i] = on; return i; };
  /* id 0 = always on. night: only shines after dark (0..1) */
  W.addLight = (x, z, r, rgb, k = 1, id = 0, night = 0) => { const l = { x, z, r, c: rgb, k, id, night, off: false }; lamps.push(l); W.lampDirty = true; return l; };
  let lampMesh, lampScene; const lampCam = new T.OrthographicCamera(-1280, 1280, 1280, -1280, -10, 10);
  W.updateLampMap = (r, force) => {
    if (!W.lampDirty && !force) return; W.lampDirty = false; stTex.needsUpdate = true;
    if (!lampMesh) {
      lampMesh = W.instMesh(new T.PlaneGeometry(2, 2), mat({ vs: `attribute vec4 iA,iB; varying vec2 q; varying vec3 c; void main(){ q=position.xy; c=iB.rgb; gl_Position=vec4((iA.xy+position.xy*iA.z)/(WS*.5),0.,1.); }`, fs: `varying vec2 q; varying vec3 c; void main(){ float d=1.-min(1.,dot(q,q)); gl_FragColor=vec4(c*d*d*(.35+.65*d),1.); }`, additive: true, premul: true, depthTest: false, side: T.DoubleSide }), MAXL);
      lampScene = new T.Scene(); lampScene.add(lampMesh);
    }
    const d = lampMesh.data, nt = U.uNight.value; let n = 0;
    for (const l of lamps) { if (l.off) continue; const k = l.k * (l.id ? state[l.id] : 1) * (l.night ? W.lerp(1 - l.night, 1, nt) : 1); if (k < .01) continue; const q = n++ * 8; d[q] = l.x; d[q + 1] = l.z; d[q + 2] = l.r; d[q + 4] = l.c[0] * k; d[q + 5] = l.c[1] * k; d[q + 6] = l.c[2] * k; if (n >= MAXL) break; }
    lampMesh.commit(n); r.setRenderTarget(lampRT); r.setClearColor(0, 0); r.clear(); r.render(lampScene, lampCam); U.uLampM.value = lampRT.texture;
  };

  /* footprints: a wrapped map around the focus; new strips are wiped as it moves */
  const TS = 72, TN = 1024, trRT = new T.WebGLRenderTarget(TN, TN, { format: T.RedFormat, type: T.UnsignedByteType, depthBuffer: false }); trRT.texture.wrapS = trRT.texture.wrapT = T.RepeatWrapping;
  const stamps = [], MAXS = 256; let tm, ts, tcx = null, tcz, fadeT = 0; const NEG = new T.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  /* kind: 0 boot, 1 hoof, 2 runner line, 3 soft dent */
  W.stamp = (x, z, yaw, w, l, depth, kind = 0) => { if (tcx === null || Math.abs(x - tcx) > TS * .47 || Math.abs(z - tcz) > TS * .47 || stamps.length > 200) return; stamps.push([x, z, yaw, w, l, depth, kind]); };
  const fadeMat = mat({ vs: W.fsVS, fs: 'void main(){ gl_FragColor=vec4(1./255.); }', depthTest: false }); fadeMat.blending = T.CustomBlending; fadeMat.blendEquation = T.ReverseSubtractEquation; fadeMat.blendSrc = fadeMat.blendDst = T.OneFactor; fadeMat.transparent = true;
  W.updateTrail = (r, fx, fz, dt) => {
    if (!tm) {
      const m = mat({ vs: `attribute vec4 iA,iB; varying vec2 q; varying vec2 k; void main(){ q=position.xy; k=iB.zw; float c=cos(iB.x),s=sin(iB.x); vec2 p=position.xy*iA.zw; p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c); gl_Position=vec4(iA.xy+p,0.,1.); }`,
        fs: `varying vec2 q; varying vec2 k; float e(vec2 p,vec2 c,vec2 r){ vec2 d=(p-c)/r; return smoothstep(1.,.55,dot(d,d)); }
        void main(){ float a; if(k.y<.5) a=max(e(q,vec2(0.,.32),vec2(.72,.62)),e(q,vec2(0.,-.55),vec2(.56,.4))); else if(k.y<1.5) a=max(e(q,vec2(.42,.05),vec2(.42,.85)),e(q,vec2(-.42,.05),vec2(.42,.85))); else if(k.y<2.5) a=smoothstep(1.,.5,abs(q.x)); else a=pow(max(0.,1.-dot(q,q)),1.5); gl_FragColor=vec4(a*k.x); }`, transparent: true, depthTest: false, side: T.DoubleSide });
      m.blending = T.CustomBlending; m.blendEquation = T.MaxEquation; m.blendSrc = m.blendDst = T.OneFactor; tm = W.instMesh(new T.PlaneGeometry(2, 2), m, MAXS * 2); ts = new T.Scene(); ts.add(tm);
    }
    const px = TS / TN, cx = Math.round(fx / px), cz = Math.round(fz / px), half = TN / 2, mod = a => ((a % TN) + TN) % TN; r.setClearColor(0, 0);
    const wipe = (axis, from, to) => { for (let a = from; a < to;) { const m = mod(a), n = Math.min(to - a, TN - m); if (axis) trRT.scissor.set(0, m, TN, n); else trRT.scissor.set(m, 0, n, TN); trRT.scissorTest = true; r.setRenderTarget(trRT); r.clear(); a += n; } trRT.scissorTest = false; trRT.scissor.set(0, 0, TN, TN); };
    const ox = tcx === null ? 1e9 : Math.round(tcx / px), oz = tcx === null ? 1e9 : Math.round(tcz / px);
    if (Math.abs(cx - ox) >= TN || Math.abs(cz - oz) >= TN) { r.setRenderTarget(trRT); r.clear(); }
    else { if (cx > ox) wipe(0, ox + half, cx + half); else if (cx < ox) wipe(0, cx - half, ox - half); if (cz > oz) wipe(1, oz + half, cz + half); else if (cz < oz) wipe(1, cz - half, oz - half); }
    tcx = cx * px; tcz = cz * px; U.uTrailP.value.set(1 / TS, tcx, tcz, TS); U.uTrail.value = trRT.texture;
    if ((fadeT += dt) > .5) { fadeT = 0; W.fsPass(r, fadeMat, trRT); }
    if (stamps.length) {
      const d = tm.data; let n = 0; const fr = v => (v / TS - Math.floor(v / TS)) * 2 - 1;
      for (const s of stamps) { const X = fr(s[0]), Z = fr(s[1]), hw = s[3] / TS * 2, hl = s[4] / TS * 2, R = Math.max(hw, hl) * 1.5;
        for (const ax of [0, X > 1 - R ? -2 : X < -1 + R ? 2 : 0]) for (const az of [0, Z > 1 - R ? -2 : Z < -1 + R ? 2 : 0]) { if (n >= MAXS * 2) break; const q = n++ * 8; d[q] = X + ax; d[q + 1] = Z + az; d[q + 2] = hw; d[q + 3] = hl; d[q + 4] = s[2]; d[q + 5] = 0; d[q + 6] = s[5]; d[q + 7] = s[6]; if (!az) { if (!ax && !(X > 1 - R || X < -1 + R) && !(Z > 1 - R || Z < -1 + R)) break; } } }
      stamps.length = 0; tm.commit(n); r.setRenderTarget(trRT); r.render(ts, NEG);
    }
  };
  U.uCanT.value = one([0, 0, 0, 255]);
})();
