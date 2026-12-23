'use strict';
/* Start-up, the frame loop, saving, and moving between the title, the story and the village under glass. */
(() => {
  const T = THREE, { U, clamp, lerp, damp, hyp } = W, $ = s => document.querySelector(s), app = $('#app'), canvas = $('#view'), PI = Math.PI;
  const say = t => { const e = $('#load p'); if (e) e.textContent = t; }, grown = k => { const e = $('#load .grow i'); if (e) e.style.setProperty('--p', k); };
  W.mode = 'load'; W.pace = 1; let paused = false; W.setPaused = v => { paused = v && W.mode === 'play'; };

  /* ---------- settings and the save ---------- */
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } }, KEY = 'red-cap-night', SET = 'red-cap-settings';
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); if (coarse) document.documentElement.classList.add('touch');
  W.set = Object.assign({ music: .7, sound: .8, sens: .5, invert: false, calm: reduce, krampus: true, gfx: 'auto', rumble: true }, store.get(SET) || {}); let saved = null, last = 0;
  W.hasSave = () => !!saved; W.save = () => { if (W.mode !== 'play' || W.quest.starting) return; saved = W.quest.pack(); store.set(KEY, saved); last = W.sim.t; };

  /* ---------- renderer ---------- */
  const fail = t => { $('#load').classList.remove('off'); say(t); const g = $('#load .grow'); if (g) g.hidden = true; };
  let r; try { r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); if (!r.capabilities.isWebGL2) throw 0; } catch (e) { fail('This needs WebGL 2 to draw the snow, and your browser has it switched off. Try another browser, or turn on hardware acceleration.'); return; }
  r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.info.autoReset = false; T.ColorManagement.enabled = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .15, 4200); Object.assign(W, { renderer: r, scene, cam }); const pipe = W.pipe = W.makePipeline(r); let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; fail('The picture was lost for a moment. Reload the page to come back. Your night is saved.'); });
  /* how much picture this machine can carry; the resolution then follows the frame rate */
  const Q0 = { low: { dpr: 1, max: .85, min: .5, sh: 1024, far: 620, under: 44, l1: 110, flakes: .5 }, mid: { dpr: 1.5, max: .85, min: .5, sh: 2048, far: 900, under: 62, l1: 150, flakes: 1 }, high: { dpr: 2, max: 1, min: .62, sh: 3072, far: 1100, under: 70, l1: 190, flakes: 1 } };
  let G = Q0.mid, ceil = 1, scale = .85; const fit = () => { const b = app.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return; pipe.css = [b.width, b.height]; pipe.resize(b.width, b.height, Math.min(devicePixelRatio || 1, G.dpr)); cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); };
  W.applySettings = () => { const S = W.set; store.set(SET, S); W.input.sens = .4 + S.sens * 1.7; W.input.invert = S.invert; W.calm = S.calm; if (W.krampus) W.krampus.allow = S.krampus; W.audio?.set(S.music, S.sound); const g = S.gfx === 'low' ? Q0.low : S.gfx === 'high' ? Q0.high : coarse || Math.min(screen.width, screen.height) < 600 ? Q0.low : Q0.mid; if (g !== G || !W.applied) { G = g; W.applied = true; pipe.setShadow(G.sh); if (!W.globeView) { U.uTreeFar.value = G.far; W.treeLod.l1 = G.l1; } W.underR = G.under; W.flakeK = G.flakes; scale = Math.min(G.max, .85); pipe.scale = scale; ceil = G.max; fit(); W.forestDirty && W.ready && W.forestDirty(); } };
  const gl = r.getContext(), tx = gl.getExtension('EXT_disjoint_timer_query_webgl2'), gm = []; let tq = null, live = false, fc = 0, gpu = 0;
  const clockOn = () => { if (!tx) return; if (tq && !live && gl.getQueryParameter(tq, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(tx.GPU_DISJOINT_EXT)) { gm.push(gl.getQueryParameter(tq, gl.QUERY_RESULT) / 1e6); if (gm.length > 9) gm.shift(); gpu = gm.slice().sort((a, b) => a - b)[gm.length >> 1]; } gl.deleteQuery(tq); tq = null; } if (!tq && (fc++ & 7) === 0) { tq = gl.createQuery(); gl.beginQuery(tx.TIME_ELAPSED_EXT, tq); live = true; } }, clockOff = () => { if (live) { gl.endQuery(tx.TIME_ELAPSED_EXT); live = false; } };
  /* resolution follows the frame rate, but only when the drawing is really what is slow */
  let ft = 16, slow = 0, fast = 0, warm = 0, probe = null; const adapt = ms => {
    if (ms > 120 || document.hidden) return; ft += (ms - ft) * .06; if ((warm += ms) < 2500) return; if (probe && warm > 3600) { if (ft > probe.ft * .93) { scale = probe.s; pipe.setScale(scale); warm = -60000; } probe = null; return; }
    if (ft > 20.5) { slow += ms; fast = 0; } else if (ft < 17.6) { fast += ms; slow = 0; } else slow = fast = 0;
    if (slow > 900 && scale > G.min) { slow = 0; if (tx && gpu < 11) return; if (!tx) probe = { ft, s: scale }; ceil = Math.max(G.min, scale - .04); scale = Math.max(G.min, scale * clamp(15 / Math.max(tx ? gpu : ft, 1), .78, .94)); pipe.setScale(scale); warm = 1500; } else if (fast > 9000 && scale < Math.min(ceil, G.max)) { fast = 0; if (tx && gpu > 11) return; scale = Math.min(ceil, G.max, scale + .06); pipe.setScale(scale); } else if (fast > 45000) { ceil = G.max; fast = 0; }
  }; W.perf = () => ({ ft: +ft.toFixed(1), gpu: +gpu.toFixed(1), scale });

  /* ---------- little lights that move ---------- */
  const PL = []; W.glowAt = (x, y, z, r, c) => { if (PL.length < 60) PL.push([x, y, z, r, c, (x - cam.position.x) ** 2 + (y - cam.position.y) ** 2 + (z - cam.position.z) ** 2]); };
  const lights = () => { PL.sort((a, b) => a[5] - b[5]); const n = Math.min(PL.length, U.uPL.value.length); for (let i = 0; i < n; i++) { const p = PL[i]; U.uPL.value[i].set(p[0], p[1], p[2], p[3]); U.uPLC.value[i].set(...p[4]); } U.uPLn.value = n; PL.length = 0; };
  const glows = () => { const p = W.player, nk = U.uNight.value; if (nk < .05) return; const mine = !p.away && W.mode !== 'dress'; if (mine && p.mode !== 'fly' && p.mode !== 'sleigh') W.glowAt(p.x, p.y + 1.5, p.z, 9, [1.5 * nk, .82 * nk, .34 * nk]); for (const d of W.sim.deer) if (d.f.glow > .1 && !d.f.hide && !d.dark) W.glowAt(d.f.x, d.f.y + .7, d.f.z, 10, [2 * nk, 1.1 * nk, .4 * nk]); const a = p.sleigh && p.sleigh.at; if (a && !p.sleigh.parked) W.glowAt(a.x, a.y + 1.6, a.z, 15, [2.4 * nk, 1.35 * nk, .5 * nk]); };

  /* ---------- whose eyes ---------- */
  const cur = { p: [0, 40, 80], l: [0, 14, 0], fov: 58 }, from = { p: [0, 0, 0], l: [0, 0, 0], fov: 58 }; let was = null, bl = null; const dir = new T.Vector3(), cp3 = (a, b) => { a[0] = b[0]; a[1] = b[1]; a[2] = b[2]; };
  const shots = dt => {
    const s = W.shot; if (s !== was) { const soft = s ? s.soft || 0 : was ? 1 : 0; if (soft > .01) { cp3(from.p, cur.p); cp3(from.l, cur.l); from.fov = cur.fov; bl = { t: 0, T: soft }; } else bl = null; was = s; if (s) s.ls = null; } let p, l, f;
    if (s) { s.t += dt; p = [0, 1, 2].map(i => s.p[i] + (s.pv ? s.pv[i] * s.t : 0)); const g = s.follow && s.follow(); if (g) { if (!s.ls) s.ls = bl ? s.l.slice() : g.slice(); for (let i = 0; i < 3; i++) s.ls[i] = damp(s.ls[i], g[i], 4, dt); l = s.ls; } else l = [0, 1, 2].map(i => s.l[i] + (s.lv ? s.lv[i] * s.t : 0)); f = s.fov || 45; p[1] = Math.max(p[1], W.heightAt(p[0], p[2]) + .22); } else { cam.getWorldDirection(dir); p = cam.position.toArray(); l = [p[0] + dir.x * 6, p[1] + dir.y * 6, p[2] + dir.z * 6]; f = cam.fov; }
    if (bl) { bl.t += dt; const k = W.ease(clamp(bl.t / bl.T)); for (let i = 0; i < 3; i++) { p[i] = lerp(from.p[i], p[i], k); l[i] = lerp(from.l[i], l[i], k); } f = lerp(from.fov, f, k); if (bl.t >= bl.T) bl = null; } cp3(cur.p, p); cp3(cur.l, l); cur.fov = f; if (!s && !bl) { pipe.dof = damp(pipe.dof, 0, 5, dt); return; }
    const sh = W.camera.shake * W.camera.shake * .22, q = () => (Math.random() - .5) * sh * 2; cam.position.set(p[0] + q(), p[1] + q(), p[2] + q()); cam.up.set(0, 1, 0); cam.lookAt(l[0] + q(), l[1] + q(), l[2]); W.camera.shake = Math.max(0, W.camera.shake - dt * .5); if (Math.abs(cam.fov - f) > .02) { cam.fov = f; cam.updateProjectionMatrix(); } const d = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]); pipe.focus = d; pipe.dof = damp(pipe.dof, s ? .7 * clamp(6 / d) : 0, 6, dt); W.pipe.speedK = 0;
    if (s) { const k = Math.min(1, 46 / d); W.focus = W.focus || new T.Vector3(); W.focus.set(lerp(p[0], l[0], k), lerp(p[1], l[1], k), lerp(p[2], l[2], k)); U.uFocus.value.set(l[0], l[1], l[2], d < 14 ? 1 : 0); }
  };

  /* ---------- one frame ---------- */
  const focus = new T.Vector3(); let autosave = 0;
  W.frame = dt => {
    U.uTime.value += dt; W.lampDirty = W.lampDirty || false; const M = W.mode;
    if (!paused) {
      const st = dt * (M === 'watch' ? W.pace : 1), n = Math.max(1, Math.ceil(st / .05)); for (let i = 0; i < n; i++) { W.itemsBegin(); W.sim.tick(st / n); W.actorsTick(st / n); }
      if (M === 'watch') W.readInput(); if (!W.player.away) { W.player.update(dt); if (M === 'play') W.quest.tick(dt); } W.bond.tick(dt); W.weather(dt); W.hook && W.hook(dt); W.env.speed = M === 'watch' ? W.pace : 1;
      if (M === 'play' || M === 'dress') { if (M === 'play' || !W.shot) W.playCam(dt); shots(dt); } else W.watch.tick(dt, M !== 'watch'); glows();
      if (M === 'play' && (autosave += dt) > 20 && !W.quest.busy && !W.player.lock) { autosave = 0; W.save(); }
    } else W.input.lx = W.input.ly = W.input.zoom = 0;
    pipe.flash = damp(pipe.flash, 0, 1.6, dt); if (pipe.flash < .004) pipe.flash = 0; cam.updateMatrixWorld(); U.uCam.value.copy(cam.position); if (!paused) lights(); W.updateSky(paused ? 0 : dt, cam, pipe.h / (2 * Math.tan(cam.fov * PI / 360))); W.globe.air(); focus.copy(W.focus || cam.position); W.terrain.update(W.globeView ? focus : cam.position);
    W.updateFx(paused ? 0 : dt, cam); W.crowdView(cam); for (const k in W.crowds) W.crowds[k].draw(cam); W.crowdDone(); if (!paused) W.itemsEnd(); r.info.reset(); W.updateSunMap(r, U.uSunDir.value, dt, W.forceSun); W.updateLampMap(r); W.updateTrail(r, focus.x, focus.z, dt); pipe.aimSun(focus); W.updateForest(cam, focus, dt, W.forceSun); pipe.shadow(scene); pipe.render(scene, cam); W.audio?.tick(dt); W.ui.tick(dt);
  };
  let t0 = 0, acc = 0; const loop = now => { requestAnimationFrame(loop); if (W.held || lost || W.mode === 'load') { t0 = now; return; } const ms = now - t0; if (ms < 11.5) return; if (paused && ms < 32) return; t0 = now; if (!paused) adapt(ms); clockOn(); W.frame(Math.min(.05, ms / 1000)); clockOff(); };

  /* ---------- pages ---------- */
  let going = false; const wait = W.wait, fadeTo = fn => { if (going) return; going = true; W.ui.fade(1, .5); setTimeout(() => { going = false; fn(); W.ui.fade(0, .9); }, 560); }, title = $('#title'), put = m => { W.mode = m; W.input.on = m === 'play' || m === 'watch'; title.classList.toggle('off', m !== 'title'); title.inert = m !== 'title'; W.ui.hud(m === 'play'); W.setPaused(false); if (m !== 'watch' && W.watch.on) W.watch.stop(); $('#begin').textContent = saved ? 'Carry on with the night' : 'Begin the long night'; };
  const away = v => { const p = W.player; p.away = v; if (p.f) p.f.hide = v; if (v) { p.f.R = p.f.L = p.f.two = null; U.uSight.value = 0; pipe.sightK = 0; } };
  const quietly = () => { W.quest.stop(); W.clear = null; W.unlock(); W.resetActors(); W.quest.targets(); };
  W.setMode = m => {
    const go = { title() { if (W.mode === 'play') W.save(); quietly(); away(true); put('title'); W.env.hour = 16.9; W.env.hold = true; W.env.snowTarget = .3; W.env.snow = .3; W.sim.settle(); W.forceSun = true; setTimeout(() => { W.forceSun = false; }, 300); W.lampDirty = true; }, watch() { if (W.mode === 'play') W.save(); const h = W.env.hour, was = W.mode; quietly(); away(true); put('watch'); W.watch.start(); if (was === 'title') { W.env.hour = 17.2; } else W.env.hour = h; W.env.snowTarget = Math.min(W.env.snowTarget, .35); }, enter() { saved ? carryOn() : fresh(); } }; if (W.mode === m) return; fadeTo(go[m]);
  };
  const fresh = () => { quietly(); W.quest.fresh(); if (W.watch.on) W.watch.stop(); W.env.hold = true; W.env.hour = 15.6; W.env.day = 0; W.env.snowTarget = W.env.snow = .22; W.sim.settle(); away(false); const p = W.player; p.warp(4, 62, PI); p.yaw = 0; p.lock = true; W.quest.starting = true; put('dress'); W.lampDirty = true; W.forceSun = true; setTimeout(() => { W.forceSun = false; }, 300); const nar = app.clientWidth / app.clientHeight < 1; W.shot = { p: nar ? [4, p.y + 1.0, 66.2] : [4.4, p.y + 1.15, 65.7], l: nar ? [4, p.y + .32, 62] : [5.05, p.y + .82, 62], fov: 40, t: 0, soft: 0 }; W.ui.dress(() => { W.audio?.wake(); fadeTo(intro); }); };
  const intro = () => { const Q = W.quest, L = W.L.tree, h0 = W.heightAt(0, 0); put('play'); p0(); Q.busy = true; W.player.lock = true; W.ui.bars(true); const c = Q.nearCaps(20, 60, 6).sort((a, b) => b.s - a.s)[0] || W.caps[0], ca = Math.atan2(4 - c.x, 62 - c.z); Q.run((function* () {
    let warm = true; Q.run((function* () { while (warm) { W.glowAt(c.x + Math.sin(ca + .5) * 1.1, c.y + 1, c.z + Math.cos(ca + .5) * 1.1, 6, [2.5, 1.45, .7]); yield; } })()); const line = function* (t) { yield* wait(.5); W.ui.say({ who: '', text: t, voice: 'old' }); while (!W.ui.took()) yield; W.ui.say(null); }; W.cutTo([c.x + Math.sin(ca) * 1.7, W.heightAt(c.x + Math.sin(ca) * 1.7, c.z + Math.cos(ca) * 1.7) + .4, c.z + Math.cos(ca) * 1.7], [c.x, c.y + .22, c.z], 40, { pv: [Math.sin(ca) * .02, .012, Math.cos(ca) * .02] }); yield* line('Before Santa had a sleigh he was a mushroom. Red cap, white spots. He came up through the snow on the longest night, and the reindeer were always the first to know.');
    warm = false; W.cutTo([L.x + 70, L.y + 26, L.z + 128], [L.x, L.y + 74, L.z], 52, { pv: [-1.4, .8, 0] }); yield* line('There is a star on top of the World Tree. When it is lit, he knows that it is time.'); W.cutTo([46, h0 + 20, 74], [0, h0 + 6, 0], 46, { pv: [-1, -.12, 0] }); yield* line('This is the longest night. The star is dark, and down in Soppheim they keep looking at the snow.'); W.ui.bars(false); W.shot = null; W.camera.yaw = PI; W.camera.pitch = .16; W.camera.snap = true; W.player.yaw = PI; Q.starting = false; W.env.hold = false; Q.start(); Q.set('lingon'); W.save(); W.relock(); yield* wait(1); if (Q.busy) return; W.ui.hint('{walk} Lingon is by the big fire.');
  })()); };
  const p0 = () => { W.input.hit = {}; W.camera.want = 5.4; };
  const carryOn = () => { quietly(); if (W.watch.on) W.watch.stop(); W.quest.fresh(); away(false); W.env.hold = false; W.player.warp(4, 62, PI); if (!W.quest.unpack(saved)) { fresh(); return; } W.sim.settle(); put('play'); p0(); W.shot = null; W.env.snowTarget = .2; W.forceSun = true; setTimeout(() => { W.forceSun = false; }, 300); W.quest.start(); };
  W.newGame = () => { saved = null; store.set(KEY, null); fadeTo(fresh); };

  /* ---------- weather with a mind of its own ---------- */
  let wx = 60; W.weather = dt => { const w = W.mode === 'watch'; if (w ? W.watch.mySnow || W.watch.mode === 'globe' : W.mode !== 'play' || W.quest.busy) return; if ((wx -= dt * (w ? W.pace : 1)) < 0) { wx = 90 + Math.random() * 120; const a = Math.random(); W.env.snowTarget = a < .4 ? 0 : a < .82 ? .15 + Math.random() * .3 : (w ? .55 : .7) + Math.random() * .3; } };

  /* ---------- waking up ---------- */
  const nap = () => new Promise(q => setTimeout(q)), STEPS = [['Raising the hills', 0, .3], ['Growing the forest', .3, .55], ['Building Soppheim', .55, .68], ['Waking the elves', .68, .94]];
  W.boot = async () => {
    const run = async (g, k) => { const [t, a, b] = STEPS[k]; say(t); let u = performance.now(); for (const p of g) { grown(lerp(a, b, clamp(p))); if (performance.now() - u > 40) { await nap(); u = performance.now(); } } await nap(); };
    await nap(); W.makeNoiseTexture(); await run(W.worldGen(), 0); W.buildTerrain(scene); W.buildSky(scene); await run(W.buildForest(scene), 1); W.buildFx(scene); await run(W.buildVillage(scene), 2); W.settleForest(); await run(W.buildFolk(scene), 3); W.buildRocks(scene); W.buildCaps(scene); W.sim.init(); W.sim.buildDark(); W.buildPlayer(); W.buildActors(scene); W.quest.targets(); W.lampDirty = true; W.applySettings(); W.bindInput(canvas); grown(.96); await nap();
    new ResizeObserver(fit).observe(app); W.env.hour = 16.9; W.env.hold = true; W.env.snow = W.env.snowTarget = .3; W.sim.settle(); W.forceSun = true; W.mode = 'title'; W.player.away = true; fit(); for (let i = 0; i < 3; i++) { W.frame(.016); await nap(); } W.forceSun = false; grown(1);
    const start = d => { const o = (d && d.save) || store.get(KEY); if (o && o.v === 1) saved = o; if (d && d.save) store.set(KEY, saved); put('title'); app.classList.add('up'); $('#load').classList.add('off'); setTimeout(() => { $('#load').hidden = true; }, 900); W.ready = true; requestAnimationFrame(loop); if (d && d.mode === 'watch') W.setMode('watch'); };
    try { window.claude?.hot?.snapshot?.(() => ({ save: saved, mode: W.mode })); } catch (e) { } if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
  };
  W.onTap = (x, y) => { if (W.mode === 'watch') W.watch.tap(x, y); else if (W.mode === 'play' && !W.quest.busy) { const p = W.player; if (document.documentElement.classList.contains('touch') && p.mode === 'foot') return; } };
  $('#begin').addEventListener('click', () => { W.audio?.wake(); W.audio?.play('quest'); W.setMode('enter'); }); $('#look').addEventListener('click', () => { W.audio?.wake(); W.audio?.play('quest'); W.setMode('watch'); }); $('#bSet').addEventListener('click', () => { W.audio?.wake(); W.ui.settings(); }); $('#bHelp').addEventListener('click', () => { W.audio?.wake(); W.ui.help(); });
  addEventListener('pagehide', () => W.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) W.save(); }); addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); });
  W.boot().catch(e => { console.error(e); fail('Something went wrong while the forest was growing. Reload the page to try again.'); });
})();
