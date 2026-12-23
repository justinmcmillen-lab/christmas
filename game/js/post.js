'use strict';
/* Frame pipeline: sun shadows, HDR scene, glow, light shafts, focus blur, final grade. */
(() => {
  const T = THREE, { U, mat, fsPass, fsVS, clamp } = W, HF = { type: T.HalfFloatType, depthBuffer: false };
  const pass = (fs, un) => mat({ vs: fsVS, fs: 'varying vec2 vUv;' + fs, uniforms: un, depthTest: false, depthWrite: false });
  const t = () => ({ value: null }), v2 = () => ({ value: new T.Vector2() });

  W.makePipeline = r => {
    const P = { scale: .85, dof: 0, focus: 20, tilt: 0, fade: 0, fadeCol: new T.Color(0, 0, 0), sat: 1, shadowHalf: 74, warp: 0, flash: 0 };
    let w = 1, h = 1, sw = 1, sh = 1, rt, b = [], u = [], ray, shRT, shSize = 0;

    const down = pass(`uniform sampler2D t0; uniform vec2 px; uniform float k; void main(){ vec2 o=px*.5;
      vec3 a=texture(t0,vUv+vec2(-1.,-1.)*o).rgb,b=texture(t0,vUv+vec2(1.,-1.)*o).rgb,c=texture(t0,vUv+vec2(-1.,1.)*o).rgb,d=texture(t0,vUv+vec2(1.,1.)*o).rgb;
      if(k>.5){ vec3 l=vec3(.3,.5,.2); a=min(a,24.);b=min(b,24.);c=min(c,24.);d=min(d,24.); float wa=1./(1.+dot(a,l)),wb=1./(1.+dot(b,l)),wc=1./(1.+dot(c,l)),wd=1./(1.+dot(d,l)); gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd)/(wa+wb+wc+wd),1.); }
      else { o=px*1.5; vec3 e=texture(t0,vUv+vec2(-1.,0.)*o).rgb+texture(t0,vUv+vec2(1.,0.)*o).rgb+texture(t0,vUv+vec2(0.,-1.)*o).rgb+texture(t0,vUv+vec2(0.,1.)*o).rgb; gl_FragColor=vec4((a+b+c+d)*.15+e*.1,1.); } }`, { t0: t(), px: v2(), k: { value: 0 } });
    const up = pass(`uniform sampler2D t0,t1; uniform vec2 px; uniform float k; void main(){ vec3 s=texture(t0,vUv).rgb*4.; for(int i=0;i<4;i++){ float a=float(i)*1.5708; vec2 d=vec2(cos(a),sin(a)); s+=texture(t0,vUv+d*px*1.2).rgb*2.+texture(t0,vUv+vec2(d.x-d.y,d.x+d.y)*px*1.1).rgb; } gl_FragColor=vec4(texture(t1,vUv).rgb+s/16.*k,1.); }`, { t0: t(), t1: t(), px: v2(), k: { value: 1 } });
    const rays = pass(`uniform sampler2D t0,tD; uniform vec2 sun; void main(){ vec2 d=(sun-vUv)/15.; d*=min(1.,.75/max(length(sun-vUv),.001)); vec2 p=vUv+d*h12(gl_FragCoord.xy); vec3 s=vec3(0.); float w=1.; for(int i=0;i<15;i++){ float m=step(.99997,texture(tD,p).r)*step(0.,p.x)*step(p.x,1.)*step(p.y,1.); s+=min(texture(t0,p).rgb,vec3(3.))*m*w; w*=.93; p+=d; } gl_FragColor=vec4(s/15.,1.); }`, { t0: t(), tD: t(), sun: v2() });
    const fin = pass(/* glsl */`uniform sampler2D tS,tH,tQ,tB,tR,tD; uniform vec4 uA,uB,uC,uF; uniform vec2 px; uniform vec2 nf; /* A: exposure, bloom, rays, sat | B: dof, focus, tilt, warp | F: fade rgb, amount | C: scale<1 sharpen, night, flash, dpr */
      void main(){ vec2 uv=vUv; vec2 q=uv-.5; float rr=dot(q,q);
        if(uB.w>0.) uv+=q*rr*uB.w*.35*sin(uTime*1.7+rr*9.);
        vec3 c=texture(tS,uv).rgb;
        if(uC.x>0.){ vec3 n=texture(tS,uv+vec2(px.x,0.)).rgb+texture(tS,uv-vec2(px.x,0.)).rgb+texture(tS,uv+vec2(0.,px.y)).rgb+texture(tS,uv-vec2(0.,px.y)).rgb; vec3 e=c-n*.25; c=max(vec3(0.),c+clamp(e,-.3*c-.02,.3*c+.02)*uC.x); }
        float coc=0.;
        if(uB.x>0.){ float z=texture(tD,uv).r; z=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); coc=uB.x*clamp(abs(z-uB.y)/max(z,.5)-.12,0.,1.); }
        if(uB.z>0.) coc=max(coc,uB.z*smoothstep(.1,.46,abs(uv.y-.46)));
        if(coc>0.){ vec3 hb=texture(tH,uv).rgb,qb=texture(tQ,uv).rgb; c=mix(c,hb,smoothstep(0.,.35,coc)); c=mix(c,qb,smoothstep(.3,.95,coc)); }
        vec3 bl=texture(tB,uv).rgb; c=mix(c,bl*.19,uA.y); c+=texture(tR,uv).rgb*uA.z;
        c*=uA.x*(1.-rr*1.05*(.75+.25*uC.y));
        if(uSight>0.) c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.18,.82,.86),uSight*.42*smoothstep(.02,.45,rr+.12));
        c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,uA.w); c=mix(c,c*c*(3.-2.*c),.16); c+=vec3(.006,.010,.022)*(1.-l)*uC.y;
        c=clamp(c,0.,1.); c=mix(1.055*pow(c,vec3(1./2.4))-.055,c*12.92,step(c,vec3(.0031308)));
        c=mix(c,uF.rgb,uF.w); c=mix(c,vec3(1.,.97,.92),uC.z);
        c+=(h12(gl_FragCoord.xy+fract(uTime)*91.)-.5)/160.; gl_FragColor=vec4(c,1.); }`,
      { tS: t(), tH: t(), tQ: t(), tB: t(), tR: t(), tD: t(), uA: { value: new T.Vector4(1, .8, 0, 1) }, uB: { value: new T.Vector4() }, uC: { value: new T.Vector4() }, uF: { value: new T.Vector4() }, px: v2(), nf: v2() });

    P.setShadow = n => { if (n === shSize) return; shSize = n; shRT?.dispose(); shRT?.depthTexture?.dispose(); const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; shRT = new T.WebGLRenderTarget(n, n, { format: T.RedFormat, type: T.UnsignedByteType, depthTexture: d, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); U.uShTex.value = d; };
    P.samples = 4;
    P.resize = (cw, ch, dpr) => {
      w = Math.max(2, Math.round(cw * dpr)); h = Math.max(2, Math.round(ch * dpr)); r.setPixelRatio(1); r.setSize(w, h, false); P.dpr = dpr; sw = Math.max(2, Math.round(w * P.scale)); sh = Math.max(2, Math.round(h * P.scale));
      if (rt) { rt.depthTexture.dispose(); rt.dispose(); b.forEach(x => x.dispose()); u.forEach(x => x.dispose()); ray.dispose(); }
      const d = new T.DepthTexture(sw, sh, T.UnsignedIntType); d.minFilter = d.magFilter = T.NearestFilter; rt = new T.WebGLRenderTarget(sw, sh, { type: T.HalfFloatType, samples: P.samples, depthTexture: d });
      b = []; u = []; let x = sw, y = sh; for (let i = 0; i < 6; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); b.push(new T.WebGLRenderTarget(x, y, HF)); u.push(new T.WebGLRenderTarget(x, y, HF)); } ray = new T.WebGLRenderTarget(b[1].width, b[1].height, HF);
      P.w = sw; P.h = sh; P.canvasH = h;
    };
    P.setScale = s => { s = clamp(s, .4, 1); if (Math.abs(s - P.scale) < .01) return; P.scale = s; if (P.css) P.resize(P.css[0], P.css[1], P.dpr); };

    /* sun camera: snapped to its own texels so shadows don't crawl */
    const sc = new T.OrthographicCamera(-1, 1, 1, -1, 1, 620), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), c0 = new T.Vector3(), bias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); sc.layers.set(1);
    P.lightBasis = { X, Y, Z, c: c0, half: 74 };
    P.aimSun = focus => {
      const S = P.shadowHalf; Z.copy(U.uSunDir.value); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X); const tx = S * 2 / shSize, a = Math.round(focus.dot(X) / tx) * tx, e = Math.round(focus.dot(Y) / tx) * tx, d = focus.dot(Z);
      c0.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, e).addScaledVector(Z, d); P.lightBasis.half = S; sc.left = sc.bottom = -S; sc.right = sc.top = S; sc.position.copy(c0).addScaledVector(Z, 320); sc.up.copy(Y); sc.lookAt(c0); sc.updateMatrixWorld(); sc.updateProjectionMatrix();
      U.uShMat.value.copy(bias).multiply(sc.projectionMatrix).multiply(sc.matrixWorldInverse); U.uShP.value.set(1 / shSize, 1, tx * 1.35, 0);
    };
    P.shadow = scene => { for (const k of W.casters) k.mesh.material = k.depth; r.setRenderTarget(shRT); r.setClearColor(0xffffff, 1); r.clear(); r.render(scene, sc); for (const k of W.casters) k.mesh.material = k.mat; };

    const sp = new T.Vector3(), fw = new T.Vector3();
    P.render = (scene, cam) => {
      r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.render(scene, cam);
      down.uniforms.t0.value = rt.texture; down.uniforms.px.value.set(1 / sw, 1 / sh); down.uniforms.k.value = 1; fsPass(r, down, b[0]); down.uniforms.k.value = 0;
      for (let i = 1; i < 6; i++) { down.uniforms.t0.value = b[i - 1].texture; down.uniforms.px.value.set(1 / b[i - 1].width, 1 / b[i - 1].height); fsPass(r, down, b[i]); }
      let prev = b[5]; const ks = [0, .9, 1, 1.15, 1.3]; for (let i = 4; i >= 1; i--) { up.uniforms.t0.value = prev.texture; up.uniforms.t1.value = b[i].texture; up.uniforms.px.value.set(1 / prev.width, 1 / prev.height); up.uniforms.k.value = ks[i]; fsPass(r, up, u[i]); prev = u[i]; }
      let rk = 0; cam.getWorldDirection(fw); const s = U.uGlowDir.value, fd = fw.dot(s);
      if (fd > .15 && !P.noRays) { sp.copy(cam.position).addScaledVector(s, 1000).project(cam); rk = clamp((fd - .15) * 2) * W.lerp(.55, .4, W.env.night) * (1 - W.env.cloud * .5); rays.uniforms.t0.value = b[1].texture; rays.uniforms.tD.value = rt.depthTexture; rays.uniforms.sun.value.set(sp.x * .5 + .5, sp.y * .5 + .5); fsPass(r, rays, ray); }
      const f = fin.uniforms; f.tS.value = rt.texture; f.tH.value = b[0].texture; f.tQ.value = b[1].texture; f.tB.value = u[1].texture; f.tR.value = ray.texture; f.tD.value = rt.depthTexture;
      f.uA.value.set(W.env.exposure * (P.ev || 1), P.bloom ?? W.lerp(.10, .2, W.env.night), rk, 1.08 * P.sat); f.uB.value.set(P.dof, P.focus, P.tilt, P.warp); f.uC.value.set(.5, W.env.night, P.flash, P.dpr); f.uF.value.set(P.fadeCol.r, P.fadeCol.g, P.fadeCol.b, P.fade); f.px.value.set(1 / sw, 1 / sh); f.nf.value.set(cam.near, cam.far);
      fsPass(r, fin, null);
    };
    return P;
  };
})();
