'use strict';
/* Time of day, sky dome, stars, aurora and falling snow. */
(() => {
  const T = THREE, { U, mat, lin, mix3, mul3, clamp, lerp, sstep, damp, RNG, TAU } = W;
  const c = (h, k = 1) => mul3(lin(h), k);
  /* hour, zenith, horizon, glow, key light, sky ambient, ground ambient, haze, low mist, exposure */
  const KEYS = [
    [0, c(0x07132f, 1), c(0x173a60, 1), c(0x6f96d8, .3), c(0xa9c8ff, .62), c(0x3a63ae, .40), c(0x274680, .33), .00105, .0036, 1.3],
    [5.4, c(0x081636, 1), c(0x1c3f6c, 1), c(0x6f96d8, .28), c(0xa9c8ff, .56), c(0x3a63ae, .42), c(0x274680, .34), .0011, .005, 1.28],
    [6.6, c(0x182c66, 1), c(0x7c7aa8, .85), c(0xe0806a, .6), c(0xa9c8ff, .04), c(0x4f6cb8, .5), c(0x44508c, .4), .0012, .008, 1.18],
    [7.6, c(0x3058a4, 1), c(0xf0b49a, .95), c(0xff8a50, 1), c(0xff8f54, 1.9), c(0x6a8ad0, .56), c(0x6c6ca4, .36), .0012, .008, 1.02],
    [9, c(0x3a6cba, 1), c(0xe8c8b4, .8), c(0xffb478, .7), c(0xffb67a, 2.9), c(0x7098de, .56), c(0x8088b8, .32), .0007, .004, .8],
    [12, c(0x357ac8, 1), c(0xb4d2ea, .78), c(0xffdca8, .45), c(0xffd8ac, 3.1), c(0x78a6e6, .58), c(0x8494c4, .33), .0005, .0016, .73],
    [14.6, c(0x3a6cba, 1), c(0xeec6a8, .8), c(0xffb06c, .8), c(0xffb070, 2.9), c(0x7098dc, .56), c(0x8284b4, .32), .0006, .0026, .8],
    [16.2, c(0x2c4e9c, 1), c(0xf2a88a, .95), c(0xff7238, 1.15), c(0xff7c40, 2), c(0x6484cc, .56), c(0x6a649c, .36), .001, .005, 1.02],
    [17.2, c(0x18296a, 1), c(0x8a78a4, .85), c(0xf0705a, .8), c(0xff7e42, .02), c(0x4a68b8, .5), c(0x42508e, .4), .0011, .007, 1.16],
    [18.4, c(0x0a1a42, 1), c(0x22426f, 1), c(0x6f96d8, .27), c(0xa9c8ff, .44), c(0x3a62ae, .41), c(0x284680, .34), .0011, .005, 1.28],
    [24, c(0x07132f, 1), c(0x173a60, 1), c(0x6f96d8, .3), c(0xa9c8ff, .62), c(0x3a63ae, .40), c(0x274680, .33), .00105, .0036, 1.3]
  ];
  const mixK = (a, b, t) => a.map((v, i) => i === 0 ? 0 : Array.isArray(v) ? mix3(v, b[i], t) : lerp(v, b[i], t));

  const env = W.env = { hour: 15.4, day: 1, snow: .35, snowTarget: .35, wind: .35, cloud: .25, auroraBoost: 0, exposure: 1, sunDir: new T.Vector3(), moonDir: new T.Vector3(), night: 0, speed: 1, hold: false, dayLength: 960 };
  const set = (u, a, k = 1) => u.value.set(a[0] * k, a[1] * k, a[2] * k);

  const vsSky = `varying vec3 vD; void main(){ vec3 v=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.); vD=transpose(mat3(viewMatrix))*v; gl_Position=vec4(position.xy,.99999,1.); }`;
  const fsSky = /* glsl */`
varying vec3 vD; uniform vec3 uSunD,uMoonD; uniform vec4 uSk; /* cloud, exposure of sun disc, moon, room */
vec3 aurora(vec3 d){
  if(uAur.w<.01||d.y<.03) return vec3(0.);
  vec3 acc=vec3(0.); float avg=0.,dz=h12(gl_FragCoord.xy+fract(uTime)*17.);
  float t=uTime*.0045;
  for(int i=0;i<20;i++){
    float fi=float(i)+dz*.9, hh=1.+pow(fi,1.25)*.035; vec2 p=d.xz*hh/(d.y+.22);
    float w=texture(uNoi,p*.045+vec2(t*.6,-t*.3)).b, w2=texture(uNoi,p*.16+vec2(-t,t*.7)).b;
    float n=texture(uNoi,vec2(p.x*.05+w*.34+w2*.035,p.y*.05+w*.22-t*.5)).b;
    float rg=pow(1.-min(1.,abs(n-.5)*3.1),7.)*smoothstep(.34,.6,w);
    avg=mix(avg,rg,.5); float f=fi/20.;
    vec3 col=mix(uAur.rgb,vec3(.18,.45,1.),smoothstep(.12,.5,f)); col=mix(col,vec3(.75,.2,.9),smoothstep(.42,1.,f));
    acc+=col*avg*exp2(-fi*.13)*smoothstep(-.5,3.,fi);
  }
  return acc*smoothstep(.03,.26,d.y)*uAur.w*.4;
}
void main(){
  vec3 d=normalize(vD);
  if(uSk.w>.5){ /* inside the snow globe view the sky is a dim, warm room */
    float y=d.y; vec3 c=mix(vec3(.028,.016,.014),vec3(.075,.03,.022),smoothstep(-.8,.5,y)); vec2 q=vec2(atan(d.x,-d.z)*2.2,y*3.4);
    for(int k=0;k<2;k++){ vec2 g=q*(1.6+float(k)*1.3)+float(k)*7.3,i=floor(g),f=fract(g)-.5,h=h22(i+float(k)*31.); float r=.16+.22*h.x,l=length(f-(h-.5)*.4); float on=step(.62,h12(i+9.)); c+=on*smoothstep(r,r*.82,l)*(.5+.5*smoothstep(0.,r,l))*mix(vec3(1.,.42,.12),mix(vec3(1.,.12,.08),vec3(.2,.7,.35),step(.75,h.y)),step(.55,h.y))*(.09+.05*sin(uTime*.6+h.x*40.)); }
    gl_FragColor=vec4(c,1.); return; }
  vec3 c=skyCol(d);
  vec3 au=aurora(d); c+=au;
  float sd=dot(d,uSunD); c+=uSk.y*(vec3(1.,.72,.42)*smoothstep(.99965,.99985,sd)*9.+vec3(1.,.8,.6)*exp(-pow((acos(clamp(sd,-1.,1.))-.384)*26.,2.))*.09);
  /* moon with an ice halo */
  float md=dot(d,uMoonD); if(uSk.z>0.){ vec3 u=normalize(cross(uMoonD,vec3(0.,1.,0.))),w=cross(u,uMoonD); vec2 m=vec2(dot(d,u),dot(d,w))/.026; float r=length(m);
    if(md>0.&&r<1.){ float z=sqrt(1.-r*r),cr=texture(uNoi,m*.11+.37).b; float ph=sat(dot(vec3(m,z),normalize(vec3(-.55,.25,.8)))*1.4+.1); c+=uSk.z*vec3(.95,.97,1.)*(.55+.6*smoothstep(.35,.62,cr))*ph*1.6*smoothstep(1.,.96,r); }
    float an=acos(clamp(md,-1.,1.)); c+=uSk.z*vec3(.35,.5,.9)*(exp(-an*9.)*.22+exp(-pow((an-.384)*30.,2.))*.035); }
  if(d.y>0.){ /* thin high cloud */
    vec2 p=d.xz/(d.y+.16); vec4 n=texture(uNoi,p*.035+uTime*.0004*uWind.xy),m=texture(uNoi,p*.12+n.xy*.08-uTime*.0006); float v=n.b*.72+m.b*.34, k=smoothstep(.72-uSk.x*.5,1.02-uSk.x*.35,v)*smoothstep(0.,.16,d.y);
    float s=sat(dot(d,uGlowDir)); vec3 cc=mix(uHor*1.02,uZen*1.5+uHor*.25,sat(d.y*1.3))+uGlow*(.25+pow(s,6.)*.9)*(.4+.6*m.b); c=mix(c,cc+au*.35,k*.85); }
  c=mix(c,skyCol(normalize(vec3(d.x,.015,d.z))),smoothstep(.05,-.02,d.y));
  gl_FragColor=vec4(c,1.);
}`;

  W.buildSky = scene => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const un = { uSunD: { value: env.sunDir }, uMoonD: { value: env.moonDir }, uSk: { value: new T.Vector4(.25, 1, 1, 0) } }, sky = new T.Mesh(g, mat({ vs: vsSky, fs: fsSky, uniforms: un, depthWrite: false }));
    sky.frustumCulled = false; sky.renderOrder = 50; scene.add(sky); W.skyU = un.uSk.value;

    /* stars, with the Plough and the Nail of the North among them */
    const r = RNG(5), N = 1900, p = [], a = [], pole = new T.Vector3(0, Math.sin(1.25), -Math.cos(1.25)), ux = new T.Vector3(1, 0, 0), uy = new T.Vector3().crossVectors(pole, ux);
    const put = (x, y, z, s, t) => { p.push(x, y, z); a.push(s, r(), t); };
    for (let i = 0; i < N; i++) { const z = r() * 2 - 1, t = r() * TAU, q = Math.sqrt(1 - z * z), m = Math.pow(r(), 7); put(q * Math.cos(t), z, q * Math.sin(t), .7 + m * 2.4, r()); }
    for (let i = 0; i < 900; i++) { const t = r() * TAU, w = (r() + r() + r() - 1.5) * .22, v = new T.Vector3(Math.cos(t), w, Math.sin(t)).applyEuler(new T.Euler(1.05, .4, .3)).normalize(); put(v.x, v.y, v.z, .45 + r() * .5, r()); }
    const at = (A, D, s) => { const v = pole.clone().multiplyScalar(Math.cos(D)).addScaledVector(ux, Math.sin(D) * Math.cos(A)).addScaledVector(uy, Math.sin(D) * Math.sin(A)); put(v.x, v.y, v.z, s, .6); };
    at(0, 0, 4); [[2.89, .494, 2.9], [2.9, .589, 2.7], [3.11, .632, 2.6], [3.21, .574, 2.3], [3.38, .594, 2.8], [3.51, .612, 2.7], [3.61, .711, 2.9]].forEach(s => at(s[0], s[1], s[2]));
    const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(p, 3)); sg.setAttribute('aS', new T.Float32BufferAttribute(a, 3));
    const sm = mat({ vs: `attribute vec3 aS; uniform mat3 uRot; uniform vec2 uSt; varying vec3 vC; void main(){ vec3 d=uRot*position; vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position=vec4(q.xy,q.w*.99998,q.w); float tw=.72+.28*sin(uTime*(1.5+aS.y*3.)+aS.y*60.); gl_PointSize=max(1.2,aS.x*uSt.y*1.15); vC=mix(vec3(.7,.82,1.),vec3(1.,.86,.7),step(.8,aS.z))*tw*uSt.x*smoothstep(.0,.22,d.y)*min(1.,aS.x*.75)*1.5; }`, fs: `varying vec3 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; gl_FragColor=vec4(vC*max(0.,1.-dot(p,p)),1.); }`, uniforms: { uRot: { value: new T.Matrix3() }, uSt: { value: new T.Vector2(0, 1) } }, additive: true, premul: true });
    const stars = new T.Points(sg, sm); stars.frustumCulled = false; stars.renderOrder = 51; scene.add(stars);

    /* snowfall: two wrapped boxes of flakes round the camera, lit by whatever lamps they pass */
    const flakes = (n, box, size, alpha, order) => {
      const f = new Float32Array(n * 4), q = RNG(n); for (let i = 0; i < f.length; i++) f[i] = q(); const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); G.setAttribute('aS', new T.BufferAttribute(f, 4));
      const m = mat({ vs: /* glsl */`attribute vec4 aS; uniform vec4 uSn,uDrift; uniform sampler2D uLampM; uniform vec3 uSunCol,uAmbSky; uniform vec4 uGl; varying vec4 vC; void main(){
          vec3 b=vec3(uSn.x,uSn.x*.75,uSn.x),p=aS.xyz*b+uDrift.xyz*(.65+.7*aS.w); p.xz+=vec2(sin(uTime*(.5+aS.w)+aS.x*50.),cos(uTime*(.4+aS.z)+aS.y*50.))*.45; vec3 o=uGl.w>0.?uGl.xyz:uCam; p=mod(p-o+b*.5,b)+o-b*.5;
          vec4 v=viewMatrix*vec4(p,1.); float d=max(.05,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uSn.y*(.6+.8*aS.w)*uDrift.w/d,1.,60.);
          float far=uGl.w>0.?smoothstep(uGl.w,uGl.w*.94,distance(p,o)):smoothstep(uSn.x*.5,uSn.x*.36,d); vec3 l=uSunCol*.3+uAmbSky*1.1+texture(uLampM,p.xz/WS+.5).rgb*exp(-max(p.y-heightBi(p.xz)-2.,0.)*.2)*1.3; if(uGl.w>0.){ l=l*.5+vec3(.62,.60,.62); far*=step(heightBi(p.xz)-.2,p.y); } vC=vec4(l,uSn.z*far*smoothstep(.4,2.2,d)); }`,
        fs: `varying vec4 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float a=max(0.,1.-dot(p,p)); gl_FragColor=vec4(vC.rgb,vC.a*a); }`, transparent: true, uniforms: { uSn: { value: new T.Vector4(box, size, alpha, 0) }, uDrift: { value: drift }, uGl: { value: glob } } });
      const pts = new T.Points(G, m); pts.frustumCulled = false; pts.renderOrder = order; pts.userData = { n, alpha }; scene.add(pts); return pts;
    };
    const drift = new T.Vector4(0, 0, 0, 800), glob = new T.Vector4(0, 0, 0, 0), near = flakes(5200, 34, .05, .85, 90), far = flakes(5200, 120, .13, .5, 89); W.snowGlob = glob; W.snowPts = [near, far]; W.snowDrift = drift;
    const rot = new T.Matrix4();

    W.updateSky = (dt, cam, pxH) => {
      if (!env.hold) env.hour += dt * 24 / env.dayLength * env.speed; while (env.hour >= 24) { env.hour -= 24; env.day++; }
      const h = env.hour; let i = 0; while (KEYS[i + 1][0] <= h) i++; const K = mixK(KEYS[i], KEYS[i + 1], (h - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]));
      const sunE = (-8 + 25 * Math.cos((h - 12) / 12 * Math.PI)) * Math.PI / 180, sa = (12 - h) / 12 * Math.PI * .92; env.sunDir.set(Math.sin(sa) * Math.cos(sunE), Math.sin(sunE), Math.cos(sa) * Math.cos(sunE));
      const mh = (h + 12) % 24, me = (10 + 30 * Math.cos((mh - 12) / 12 * Math.PI)) * Math.PI / 180, ma = (12 - mh) / 12 * Math.PI * .8 - .35; env.moonDir.set(Math.sin(ma) * Math.cos(me), Math.sin(me), Math.cos(ma) * Math.cos(me));
      const dayK = sstep(-2, 5, sunE * 57.3), moonUp = sstep(3, -5, sunE * 57.3); env.night = 1 - sstep(-6, 3, sunE * 57.3); U.uNight.value = env.night;
      env.snow = damp(env.snow, env.snowTarget, .25, dt); env.cloud = damp(env.cloud, .12 + env.snowTarget * .85, .15, dt); const wx = env.cloud, dull = 1 - .5 * sstep(.45, 1, wx);
      const day = sunE > -.02 || moonUp < .02, key = day ? env.sunDir : env.moonDir; U.uSunDir.value.copy(key); if (U.uSunDir.value.y < .09) { U.uSunDir.value.y = .09; U.uSunDir.value.normalize(); }
      set(U.uSunCol, K[4], dull); set(U.uZen, K[1]); set(U.uHor, K[2]); set(U.uGlow, K[3], dull); U.uGlowDir.value.copy(key);
      const g = sstep(.45, 1, wx) * .5, L = (v) => { const m = (v.x + v.y + v.z) / 3; v.x = lerp(v.x, m * .92, g); v.y = lerp(v.y, m, g); v.z = lerp(v.z, m * 1.1, g); }; L(U.uZen.value); L(U.uHor.value);
      /* aurora breathes, and a boost makes it blaze */
      const t = U.uTime.value, br = .55 + .45 * Math.sin(t * .05) * Math.sin(t * .021 + 1), aw = sstep(.55, 1, env.night) * (1 - sstep(.35, .85, wx) * .8) * (br + env.auroraBoost * 1.6), hue = .5 + .5 * Math.sin(t * .013 + env.day);
      U.uAur.value.set(lerp(.05, .2, hue), 1, lerp(.42, .62, hue), aw); set(U.uAmbSky, K[5]); set(U.uAmbGnd, K[6]); U.uAmbSky.value.y += aw * .045; U.uAmbSky.value.z += aw * .022;
      const thick = 1 + 2.3 * sstep(.4, 1, env.snow); U.uFog.value.set(K[7] * thick, .009, 14, 0); U.uFog2.value.set(K[8] * (1 + env.snow * .6), .1, 9, 0); env.exposure = K[9];
      W.skyU.set(wx, dayK * (1 - wx * .8), moonUp * (1 - wx * .7), W.skyU.w);
      sm.uniforms.uSt.value.set(sstep(.45, 1, env.night) * (1 - .85 * sstep(.3, .9, wx)), pxH / 900); rot.makeRotationAxis(pole, t * .0012 + h * TAU / 24 * .25); sm.uniforms.uRot.value.setFromMatrix4(rot);
      const wA = t * .02, ws = env.wind * (.7 + .5 * Math.sin(t * .23) * Math.sin(t * .11 + 2)); U.uWind.value.set(Math.cos(wA * .5 + .6), Math.sin(wA * .5 + .6), .25 + ws, 0);
      drift.x += U.uWind.value.x * (.5 + ws * 3.2) * dt; drift.z += U.uWind.value.y * (.5 + ws * 3.2) * dt; drift.y -= (1.15 + env.snow * .9) * dt; drift.w = pxH;
      for (const s of W.snowPts) { const q = clamp(env.snow * 1.05) * (W.flakeK ?? 1); s.geometry.setDrawRange(0, Math.floor(s.userData.n * q)); s.visible = q > .01; }
      U.uFlick.value = 1 + .05 * Math.sin(t * 9.1) * Math.sin(t * 5.3 + 1) + .03 * Math.sin(t * 17);
    };
  };
})();
