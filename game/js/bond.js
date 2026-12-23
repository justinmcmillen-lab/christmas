/* Under the red cap: the ones who carry you. How close you are, and what lives in the Black Wood. */
(() => {
  const { PI, TAU, clamp, lerp, damp, dampAng, angDiff } = W, hyp = Math.hypot, q = W.RNG(77), I = () => W.input, ui = () => W.ui, au = () => W.audio, P = () => W.player, S = () => W.sim;
  const AT = [0, 8, 26, 55, 95, 150], INK = [.03, .032, .05], EYE = [.7, 2.5, 2.1], WARM = [2.6, 1.35, .4];
  const B = W.bond = {};

  /* ---------- how close you are ---------- */
  B.level = d => { const b = d && d.bond || 0; let n = 0; while (n < 5 && b >= AT[n + 1]) n++; return n; };
  B.part = d => { const n = B.level(d); return n > 4 ? 5 : n + (d.bond - AT[n]) / (AT[n + 1] - AT[n]); };
  B.mounts = () => { const s = S(), A = []; if (P().canRide) A.push(s.star); if (s.dark && s.dark.tame) A.push(s.dark); return A; };
  const NEWS = [null, n => n + ' knows you now.', n => n + ' leaps higher for you.', n => n + ' will follow at your heel.', n => n + ' makes one red cap last half as long again.', n => n + ' needs no red caps to fly with you any more.'];
  let show = 0;
  B.gain = (d, n) => { if (!d || !(n > 0) || !B.mounts().includes(d)) return; const a = B.level(d); d.bond = Math.min(AT[5], (d.bond || 0) + n); const b = B.level(d); if (n >= 1) show = 5; if (b > a) { show = 8; const f = d.f; W.burst('heart', f.x, f.y + 2 * f.s, f.z, 9); W.burst('sparkle', f.x, f.y + 1, f.z, 26, W.FXC.GOLD); au()?.play('little'); ui().toast(NEWS[b](d.name)); lift = .7; W.save && W.save(); } };
  /* a heart takes a while in the saddle, less if you leap, stop for a pat and share what you pick */
  B.ride = (d, m) => { B.gain(d, m / 48); if (d.dark) { d.puff = (d.puff || 0) + m; if (d.puff > 1.1) { d.puff = 0; const f = d.f; W.emit({ x: f.x - Math.sin(f.yaw) * .7 + q.range(-.2, .2), y: f.y + q.range(.2, 1.1), z: f.z - Math.cos(f.yaw) * .7 + q.range(-.2, .2), vy: .3, life: q.range(.7, 1.3), s0: .28, s1: .75, c: INK, a: .5, cell: 2, rot: q() * 6 }); } } };
  B.leap = d => { if (S().t - (d.leapT || -9) > 2.5) { d.leapT = S().t; B.gain(d, .8); } };
  B.wants = d => { const t = S().t; if (d.treat > 0) return null; if (t - (d.patT ?? -99) > 40) return 'pat'; return P().caps > 0 && t - (d.capT ?? -99) > 6 && B.level(d) < 5 ? 'cap' : null; };
  B.treat = (d, w) => { const p = P(), f = d.f, t = S().t; if (w === 'cap') { if (p.caps < 1) return; p.caps--; ui().pouch(); d.capT = t; d.treat = 1.8; d.treatPose = 'eat'; p.act('stroke', 1.1); au()?.at('munch', f.x, f.z); W.burst('spore', f.x + Math.sin(f.yaw) * .9, f.y + 1.3, f.z + Math.cos(f.yaw) * .9, 14); W.burst('heart', f.x, f.y + 2 * f.s, f.z, 4); B.gain(d, 9); } else { d.patT = t; d.treat = 1.9; d.treatPose = 'nuzzle'; p.act('stroke', 1.9); W.burst('heart', f.x + Math.sin(f.yaw) * .4, f.y + 1.9 * f.s, f.z + Math.cos(f.yaw) * .4, 3); au()?.at(d.dark ? 'munch' : 'bells', f.x, f.z, .4); B.gain(d, 4); } };
  B.start = () => { const s = S().star; s.bond = Math.max(s.bond || 0, AT[1]); };
  B.off = d => { if (B.level(d) >= 3 && B.mounts().includes(d)) d.gen = heel(d); };
  /* close friends do not wander off when you climb down */
  function* heel(d) { const f = d.f; d.area = null; for (;;) { const p = P(), D = hyp(p.x - f.x, p.z - f.z); if (D > 60 || p.away) break; if (p.mode === 'foot' && D > 6) { for (let t = 0; t < 12; t++) { const dt = yield* go(d, p.x, p.z, clamp((hyp(p.x - f.x, p.z - f.z) - 2) * .9, 1.1, 9), 2.4, .5); if (hyp(p.x - f.x, p.z - f.z) < 3.4) break; } } else { d.pose = D < 3 ? 'idle' : Math.sin(d.t * .3) > .2 ? 'graze' : 'idle'; yield; } } d.area = { x: f.x, z: f.z, r: 6 }; S().graze(d); yield; }
  /* walk or run towards a place for a little while */
  function* go(d, x, z, v, r = 1, T = 4, push = 3.4) { const f = d.f; while (T > 0) { const dt = yield; T -= dt; const dx = x - f.x, dz = z - f.z; if (hyp(dx, dz) < r) break; const w = Math.atan2(dx, dz); f.turn = angDiff(f.yaw, w); f.yaw = dampAng(f.yaw, w, 4, dt); d.sv = damp(d.sv || 0, v * (Math.abs(f.turn) > 1.2 ? .4 : 1), push, dt); const c = { x: f.x + Math.sin(f.yaw) * d.sv * dt, z: f.z + Math.cos(f.yaw) * d.sv * dt }; W.collide(c, .5, f.y + .3); f.x = c.x; f.z = c.z; d.spd = d.sv; } }

  /* ---------- the deer of the Black Wood ---------- */
  B.smoke = (x, y, z, n) => { for (let i = 0; i < n; i++) W.emit({ x: x + q.range(-.6, .6), y: y + q.range(.1, 1.8), z: z + q.range(-.6, .6), vx: q.range(-.8, .8), vy: q.range(.1, 1.1), vz: q.range(-.8, .8), life: q.range(.8, 2), s0: q.range(.3, .6), s1: q.range(.9, 1.5), c: INK, a: .62, cell: 2, drag: 1, rot: q() * 6, vr: q.range(-.6, .6) }); };
  const dye = (f, big) => { f.colour(1, 0xffffff).colour(2, big ? 0x17161f : 0x1d1c27).colour(3, big ? 0x2b2936 : 0x242330).colour(4, 0x0d0c12).colour(5, 0x08080b).colour(6, 0x0a0a0d).colour(7, big ? 0xd9d2c4 : 0x8d8898).colour(8, 0x1a1a22); f.parts(W.RP.big); };
  const clear = (x, z, r = 1.6) => !W.blockedAt(x, z, r) && Math.abs(W.heightAt(x + 2, z) - W.heightAt(x - 2, z)) < 1.6 && Math.abs(W.heightAt(x, z + 2) - W.heightAt(x, z - 2)) < 1.6;
  const spot = (x, z, a, b, pa = 5, pb = 60, r = 1.6) => { for (let i = 0; i < 120; i++) { const t = q() * TAU, R = q.range(a, b), X = x + Math.sin(t) * R, Z = z + Math.cos(t) * R, k = W.pathAt(X, Z); if (k > pa && k < pb && clear(X, Z, r)) return [X, Z]; } return null; };
  B.build = () => {
    const s = S(), H = spot(-540, -432, 6, 26, 8, 15, 2.4) || [-552, -424]; B.home = { x: H[0], z: H[1] }; const mk = (o, big) => { const d = new W.Deer({ dark: true, he: true, bells: false, noSleep: true, look: 3, ...o }); dye(d.f, big); d.f.far = 200; s.deer.push(d); return d; };
    const D = s.dark = mk({ name: 'Skygge', x: H[0], z: H[1], s: 1.24, area: { ...B.home, r: 5 }, trust: 0, fear: 0 }, 1); D.gen = wary(D);
    s.shades = [[-505, -398], [-590, -470], [-640, -520]].map(([x, z]) => { const a = spot(x, z, 4, 30, 7, 22) || [x, z], d = mk({ x: a[0], z: a[1], s: q.range(1.02, 1.12), area: { x: a[0], z: a[1], r: 8 } }); d.gen = shade(d); return d; });
  };
  const here = () => { const p = P(); return !p.away && W.mode === 'play' && !W.quest.busy; }, far = d => hyp(P().x - d.f.x, P().z - d.f.z), face = (d, dt, k = 2.4) => { const p = P(); d.f.yaw = dampAng(d.f.yaw, Math.atan2(p.x - d.f.x, p.z - d.f.z), k, dt); };
  /* the others only look, and when you come close there was never anybody there */
  function* shade(d) { const f = d.f; for (;;) { const dt = yield, D = far(d); d.pose = 'idle'; if (!here() || D > 48) { d.gaze = null; d.pose = Math.sin(d.t * .13 + f.seed) > .5 ? 'graze' : 'look'; continue; } d.gaze = P(); face(d, dt, 1.2); if (D < (P().mode === 'foot' ? 10.5 : 17)) { B.smoke(f.x, f.y, f.z, 34); au()?.at('caw', f.x, f.z, .35); for (let t = 0; t < .35;) { t += yield; f.fade = 1 - clamp(t / .35); } f.fade = 0; for (let t = q.range(3, 7); t > 0;) t -= yield; const a = P().yaw + q.range(-1.1, 1.1), c = P(), X = c.x + Math.sin(a) * 26, Z = c.z + Math.cos(a) * 26, in_ = hyp(X + 560, Z + 450) < 150, n = in_ && spot(X, Z, 0, 9, 4, 60) || spot(d.area.x, d.area.z, 2, 26, 6, 40); if (n) { f.x = n[0]; f.z = n[1]; f.y = W.heightAt(f.x, f.z); f.yaw = Math.atan2(c.x - f.x, c.z - f.z); } for (let t = 0; t < 1.6;) { t += yield; f.fade = clamp(t / 1.6); } f.fade = 1; } } }
  /* this one stands his ground */
  const say = (k, t) => { const F = W.quest.flags; if (F[k]) return; F[k] = 1; ui().toast(t); };
  function* wary(d) {
    const f = d.f; for (;;) {
      const dt = yield, D = far(d), p = P(); if (d.tame) { S().graze(d); return; }
      if (!here() || D > 34) { d.gaze = null; d.fear = 0; if (hyp(f.x - B.home.x, f.z - B.home.z) > 7) yield* go(d, B.home.x, B.home.z, 1.6, 3); else d.pose = Math.sin(d.t * .15) > .3 ? 'look' : 'idle'; continue; }
      W.krampus.cool = Math.max(W.krampus.cool, 14); d.gaze = p; d.pose = 'idle'; face(d, dt);
      say('sky', 'Something stands between the trees, and it looks back at you.'); if (D < 24) W.quest.hint('dark', 'Walk, do not run. When he lets you near, {act} holds out a red cap.');
      if (p.mode !== 'foot') { if (D < 13) { say('skySaddle', 'He backs away. He does not trust anybody who arrives in a saddle.'); const a = Math.atan2(f.x - p.x, f.z - p.z); yield* go(d, f.x + Math.sin(a) * 10, f.z + Math.cos(a) * 10, 6, 1, 2); } continue; }
      if (p.speed > 4.4 && D < 19) d.fear += dt * (D < 9 ? 2.4 : 1.3); else d.fear = Math.max(0, d.fear - dt * .4); if (d.fear > 1) yield* charge(d);
    }
  }
  function* charge(d) {
    const f = d.f; d.busy = true; d.fear = 0; d.pose = 'rear'; au()?.at('growl', f.x, f.z); for (let t = 0; t < .85;) { const dt = yield; t += dt; face(d, dt, 6); if (q() < dt * 30) B.smoke(f.x, f.y, f.z, 1); } d.sv = 3;
    for (let t = 0; t < 3.4 && far(d) > 3 && here();) { t += .12; const p = P(); if (q() < .8) B.smoke(f.x - Math.sin(f.yaw), f.y, f.z - Math.cos(f.yaw), 1); yield* go(d, p.x, p.z, 13, 2.6, .12, 3); } d.sv = 0; d.pose = 'rear'; B.smoke(f.x, f.y, f.z, 24); W.burst('snow', f.x + Math.sin(f.yaw), f.y + .2, f.z + Math.cos(f.yaw), 40, 1.6); if (far(d) < 8) { W.camera.shake = .9; au()?.at('rumble', f.x, f.z, .4); const p = P(), a = Math.atan2(p.x - f.x, p.z - f.z); if (p.mode === 'foot' && !p.lock) { p.vx = Math.sin(a) * 6; p.vz = Math.cos(a) * 6; } }
    for (let t = 0; t < .8;) { const dt = yield; t += dt; face(d, dt, 6); } d.pose = 'idle'; ui().toast('He stops a breath away. It was the running. Walk.'); for (let t = 0; t < 1.4;) { const dt = yield; t += dt; face(d, dt, 3); } yield* go(d, B.home.x, B.home.z, 5, 2, 6); d.sv = 0; d.fear = -.6; d.busy = false;
  }
  B.empty = d => { P().act('ponder', 1.2); ui().toast('He breathes on your empty hands and waits. It is red caps he wants.'); };
  /* three red caps, and each time he is a little slower to leave */
  B.took = d => {
    d.trust = (d.trust || 0) + 1; d.fear = -1; const f = d.f; if (d.trust >= 3) { tame(d); return; } d.busy = true; ui().toast(d.trust === 1 ? 'He snatches it and is off among the trees. But he looks back.' : 'He chews slowly, and does not take his eyes off you.'); const n = d.trust === 1 ? 11 : 5;
    d.gen = (function* () { const p = P(), a = Math.atan2(f.x - p.x, f.z - p.z) + q.range(-.5, .5), t = spot(f.x + Math.sin(a) * n, f.z + Math.cos(a) * n, 0, 5, 3, 60, 1.3) || [B.home.x, B.home.z]; d.sv = 1; B.home = { x: t[0], z: t[1] }; if (n > 6) B.smoke(f.x, f.y, f.z, 14); yield* go(d, t[0], t[1], n > 6 ? 8 : 1.7, 1, 6); d.sv = 0; d.busy = false; yield* wary(d); })();
  };
  const tame = d => { const f = d.f; d.tame = true; d.busy = false; d.gaze = null; d.area = { x: f.x, z: f.z, r: 5 }; d.gen = (function* () { d.pose = 'nuzzle'; for (let t = 0; t < 9;) { const dt = yield; t += dt; face(d, dt, 3); } S().graze(d); yield; })(); d.bond = Math.max(d.bond || 0, AT[1]); show = 8; W.burst('heart', f.x, f.y + 2.2, f.z, 10); W.burst('sparkle', f.x, f.y + 1.4, f.z, 40, W.FXC.GOLD); au()?.play('star'); setTimeout(() => ui().title('Skygge', 'His name means shadow. He will carry you now'), 500); W.quest.hint('sky2', '{whistle} calls whoever you rode last. Whistle again with one beside you, and the other one comes.'); W.save && W.save(); };
  /* eyes in the dark, and gold ones for a friend */
  const e0 = {};
  B.tick = dt => {
    const s = S(), c = W.cam.position; if (!W.globeR && s.dark) for (const d of [s.dark, ...s.shades]) { const f = d.f; if (f.hide || f.fade < .3) continue; const D = hyp(f.x - c.x, f.y - c.y, f.z - c.z); if (D > 130) continue; const nk = .35 + .65 * W.U.uNight.value, C = d.tame ? WARM : EYE, bl = f.sy[15] < .5 ? 0 : 1; f.solve(); for (const k of [-1, 1]) { f.point(15, .1 * k, 1.443, .785, e0); if (bl) for (const [r, m] of [[.075 + D * .0045, 1.5], [.24 + D * .009, .3]]) W.emit({ x: e0.x, y: e0.y, z: e0.z, life: dt * 1.5, s0: r, s1: r, c: C.map(x => x * nk * m), a: f.fade, add: 1 }); } if (D < 40 && q() < dt * (d.ridden ? 0 : 9)) W.emit({ x: f.x + q.range(-.5, .5), y: f.y + q.range(0, .5), z: f.z + q.range(-.5, .5), vy: .25, life: 2, s0: .3, s1: .8, c: INK, a: .3 * f.fade, cell: 2, rot: q() * 6 }); }
    hud(dt);
  };

  /* ---------- hearts on the screen ---------- */
  let el, bar, name, row, last = '', lift = 0; const HEART = 'M9 16C4 12 1 9 1 5.4 1 2.9 2.9 1 5.2 1 6.8 1 8.2 1.9 9 3.2 9.8 1.9 11.2 1 12.8 1 15.1 1 17 2.9 17 5.4 17 9 14 12 9 16Z';
  const hud = dt => {
    el = el || document.getElementById('bond'); if (!el || P().away) return; if (!row) { [name, row, bar] = [el.querySelector('b'), el.querySelector('span'), el.querySelector('s')]; row.innerHTML = [0, 1, 2, 3, 4].map(i => `<svg viewBox="0 0 18 17" aria-hidden="true"><clipPath id="hb${i}"><rect class="f" width="0" height="17"/></clipPath><path d="${HEART}" fill="rgba(255,246,228,.2)"/><path d="${HEART}" fill="#f0675a" clip-path="url(#hb${i})"/></svg>`).join(''); }
    const p = P(), d = p.deer, up = p.mode === 'ride' || p.mode === 'fly'; show = Math.max(0, show - dt); el.classList.toggle('off', !(up || show > 0) || W.quest.busy || !B.mounts().includes(d) && !(S().dark.tame && show > 0)); const w = B.mounts().includes(d) ? d : S().dark, n = B.part(w), k = w.name + n.toFixed(2); if (k !== last) { last = k; name.textContent = w.name; el.setAttribute('aria-label', w.name + ', ' + B.level(w) + ' of 5 hearts'); row.querySelectorAll('.f').forEach((r, i) => r.setAttribute('width', (18 * clamp(n - i)).toFixed(1))); }
    lift = Math.max(0, lift - dt); el.classList.toggle('up', lift > 0); bar.parentNode.style.visibility = p.mode === 'ride' ? 'visible' : 'hidden'; bar.style.transform = `scaleX(${(p.wind ?? 1).toFixed(3)})`; el.classList.toggle('blown', p.mode === 'ride' && !p.dash && (p.wind ?? 1) < .5);
  };

  /* ---------- keeping it ---------- */
  B.pack = () => { const s = S(); return { star: +(s.star.bond || 0).toFixed(1), dark: +(s.dark.bond || 0).toFixed(1), trust: s.dark.trust || 0, tame: s.dark.tame ? 1 : 0, last: P().deer.name }; };
  B.unpack = o => {
    const s = S(), p = P(), D = s.dark, f = D.f; p.choose(s.star); o = o || {}; s.star.bond = o.star ?? (p.canRide ? AT[1] : 0); D.bond = o.dark || 0; D.trust = o.trust || 0; D.tame = !!o.tame; D.busy = false; D.fear = 0; D.gaze = null; D.wait = 0; D.ridden = false; D.air = 0; const h = D.area = { ...(B.home0 = B.home0 || B.home), r: 5 }; B.home = { x: h.x, z: h.z }; f.x = h.x; f.z = h.z; f.y = W.heightAt(h.x, h.z); f.pitch = f.roll = 0; D.gen = wary(D); for (const d of [s.star, D]) d.patT = d.capT = undefined; if (D.tame) { S().graze(D); if (o.last === D.name) p.choose(D); }
  };
})();
