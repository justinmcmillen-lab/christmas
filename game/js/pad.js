'use strict';
/* A PS5 controller in your hands: sticks, buttons, triggers, a shake now and then, and a way round every page without a mouse.
   Other pads the browser knows work the same way. The rest of the game only reads W.pad and I.pad; nothing here draws the world. */
(() => {
  const { clamp, hyp, dampAng, damp } = W, I = W.input, html = document.documentElement, $ = s => document.querySelector(s);
  const NAMES = ['cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2', 'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touchpad'];

  /* ---------- the marks on the buttons, for signs and pages ---------- */
  const MARK = { cross: 'M-.5-.5.5.5M.5-.5-.5.5', circle: 'M0-.58A.58.58 0 1 1-.01-.58Z', square: 'M-.5-.5H.5V.5H-.5Z', triangle: 'M0-.62.62.44H-.62Z' };
  const WORD = { l1: 'L1', r1: 'R1', l2: 'L2', r2: 'R2', l3: 'L3', r3: 'R3', create: 'Create', options: 'Options', touchpad: 'Touchpad', ls: 'Left stick', rs: 'Right stick', updown: 'D-pad up, down', sides: 'D-pad left, right', left: 'D-pad left', right: 'D-pad right' };
  W.padKey = n => MARK[n] ? `<kbd class="b" role="img" aria-label="${n} button"><svg viewBox="-1 -1 2 2" aria-hidden="true"><path d="${MARK[n]}"/></svg></kbd>` : WORD[n] ? `<kbd>${WORD[n]}</kbd>` : n;

  /* ---------- reading it ---------- */
  const P = W.pad = { seen: false, thumbs: false, x: 0, y: 0, run: false, jump: false, down: false, slide: 0 };
  /* Firefox before 152 passes Sony pads on just as they come off the wire, so their buttons and axes are put back in the usual order here */
  const SONY = /054c|dualsense|dualshock|playstation/i, LINUX = /Linux|X11/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent);
  const RAW = LINUX ? { b: [0, 1, 3, 2, 4, 5, 6, 7, 8, 9, 11, 12, -1, -1, -1, -1, 10, -1], rx: 3, ry: 4 } : { b: [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11, -1, -1, -1, -1, 12, 13], rx: 2, ry: 5 };
  const read = (g, k) => {
    const on = i => { const b = g.buttons[i]; return !!b && (b.pressed || b.value > .4); }, val = i => g.buttons[i] ? g.buttons[i].value : 0, ax = i => g.axes[i] || 0;
    if (g.mapping === 'standard' || !SONY.test(g.id)) return { b: NAMES.map((_, i) => on(i)), lx: ax(0), ly: ax(1), rx: ax(2), ry: ax(3), l: val(6), r: val(7) };
    const b = RAW.b.map(i => i >= 0 && on(i)); if (LINUX) { b[12] = ax(7) < -.5; b[13] = ax(7) > .5; b[14] = ax(6) < -.5; b[15] = ax(6) > .5; }
    else { /* the d-pad is a hat: eight steps from -1 to 1, and past 1 when nobody is touching it */ if (k.hat === undefined) { const h = g.axes.findIndex((v, i) => i > 2 && v > 1.05); if (h > 0) k.hat = h; } const v = k.hat === undefined ? 2 : ax(k.hat); if (v <= 1.05) { const d = Math.round((v + 1) * 3.5); b[12] = d === 7 || d < 2; b[15] = d > 0 && d < 4; b[13] = d > 2 && d < 6; b[14] = d > 4; } }
    return { b, lx: ax(0), ly: ax(1), rx: ax(RAW.rx), ry: ax(RAW.ry), l: +b[6], r: +b[7] };
  };
  const stick = (x, y) => { const m = hyp(x, y); if (m < .14) return [0, 0]; const k = Math.min(1, (m - .14) / .81) / m; return [x * k, y * k]; };
  /* there may be more than one, or a ghost of one: listen to whichever was pressed last */
  const known = new Map(); let cur = null;
  const poll = () => {
    let L = []; try { L = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter(g => g && g.connected && g.buttons.length > 5 && g.mapping !== 'xr-standard'); } catch (e) { }
    const all = L.map(g => { let k = known.get(g.index); const first = !k || k.id !== g.id; if (first) known.set(g.index, k = { id: g.id, was: [] }); const s = read(g, k); s.k = k; k.g = g; s.any = s.b.some(Boolean); s.hit = NAMES.filter((n, i) => !first && s.b[i] && !k.was[i]); s.first = first && s.any; k.was = s.b;
      /* a stick counts once it has been seen at rest, so something leaning on an axis cannot walk you off */
      if (hyp(s.lx, s.ly) < .3) k.l0 = true; if (hyp(s.rx, s.ry) < .3) k.r0 = true; [s.lx, s.ly] = k.l0 ? stick(s.lx, s.ly) : [0, 0]; [s.rx, s.ry] = k.r0 ? stick(s.rx, s.ry) : [0, 0]; return s; });
    for (const [i, k] of known) if (!all.some(s => s.k === k)) known.delete(i);
    let m = all.find(s => s.k === cur); const o = all.find(s => s.k !== cur && (s.hit.length || s.first)); if (cur && !m) lost(); if (!m || (o && !m.any)) m = o || m || all[0]; cur = m ? m.k : null; return m;
  };

  /* ---------- a shake in the hands: a is the heavy side, b the light one ---------- */
  let until = 0, force = 0;
  P.buzz = (a, b, ms) => { if (!I.pad || !cur || !W.set || !W.set.rumble) return; const t = performance.now(), f = Math.max(a, b * .7); if (t < until && f < force) return; until = t + ms; force = f; const g = cur.g, v = g.vibrationActuator; try { const r = v && v.playEffect ? v.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(a), weakMagnitude: clamp(b) }) : g.hapticActuators && g.hapticActuators[0] && g.hapticActuators[0].pulse && g.hapticActuators[0].pulse(clamp(f), ms); if (r && r.catch) r.catch(() => { }); } catch (e) { } };
  /* what a sound feels like: heavy, light, how long, and how far off you can still feel it */
  const FEEL = { hop: [0, .2, 40, 3], land: [.55, .4, 130, 3], boing: [.5, .5, 170, 5], lift: [.4, .7, 420, 5], throw: [0, .25, 50, 3], splat: [.3, .4, 90, 4], pick: [0, .4, 60, 3], munch: [0, .15, 40, 3], gift: [.1, .4, 90, 22], hoof: [0, .08, 22, 3], gallop: [.1, .14, 26, 3], sight: [.25, .2, 420, 3], chain: [.3, .1, 60, 16], growl: [1, .5, 700, 12], rumble: [.6, .3, 2900, 24], pop: [.6, .7, 140, 22], hoho: [.4, .1, 520, 14], bigbell: [.4, .1, 600, 40], note: [.1, .5, 80, 1], star: [1, .8, 1700, 1], wonder: [.2, .4, 700, 1], quest: [0, .3, 120, 1], little: [0, .4, 140, 1] };
  P.feel = (n, x, z) => { const f = FEEL[n], p = W.player; if (!f || !I.pad || p.away) return; const v = x === undefined ? 1 : clamp(1 - hyp(x - p.x, z - p.z) / f[3]); if (v > .05) P.buzz(f[0] * v, f[1] * v, f[2]); };
  let beat = 0; const pulse = dt => { if (lay || W.mode !== 'play') return; if (P.slide > .06 && W.player.mode === 'sled') P.buzz(.05 + P.slide * .18, P.slide * .16, 90); if ((beat -= dt) < 0 && W.stalk > .12) { beat = 1.25 - W.stalk * .75; P.buzz(.2 + W.stalk * .6, 0, 90); } };

  /* ---------- in your hands, or put down ---------- */
  const rest = () => { P.x = P.y = 0; P.run = P.jump = P.down = false; };
  const use = v => { if (I.pad === v) return; I.pad = v; if (v) { P.seen = true; P.thumbs = html.classList.contains('touch'); html.classList.remove('touch'); I.touch = false; } else { rest(); lay = null; sprint = false; legend(null); mark(null); } html.classList.toggle('ps', v); W.ui && W.ui.redraw(); };
  const lost = () => { if (!I.pad) return; use(false); if (P.thumbs) html.classList.add('touch'); if (W.mode !== 'play' || W.quest.busy || W.ui.open()) return; W.ui.menu(); const h = $('#menu h2'); if (h) h.after(W.ui.el('p', { textContent: 'The controller has gone quiet. Press its PS button to wake it, or carry on without it.' })); };
  const sound = () => { const c = W.audio && W.audio.ctx; if (W.audio && (!c || c.state === 'suspended')) W.audio.wake(); };
  let mv = 0, mt = 0; addEventListener('keydown', e => { if (!e.isTrusted) return; use(false); if (W.audio && W.audio.ctx) sound(); }, true);
  addEventListener('pointerdown', e => { if (!e.isTrusted) return; use(false); if (e.pointerType === 'touch') html.classList.add('touch'); if (W.audio && W.audio.ctx) sound(); }, true);
  addEventListener('pointermove', e => { if (!I.pad || e.pointerType === 'touch') return; if (e.timeStamp - mt > 300) mv = 0; mt = e.timeStamp; if ((mv += Math.abs(e.movementX) + Math.abs(e.movementY)) > 30) { mv = 0; use(false); } }, true);

  /* ---------- pages: the d-pad or left stick moves, cross picks, circle goes back ---------- */
  const layer = () => { const s = W.ui && W.ui.open(); if (s) return s; const d = $('#dress'); if (d) return d; if (W.mode === 'title') return $('#title'); const w = $('#wset'); return W.mode === 'watch' && w && !w.hidden ? w : null; };
  const can = r => [...r.querySelectorAll('button, input')].filter(e => !e.disabled && !e.classList.contains('x') && e.offsetParent), at = r => { const L = can(r); return L.includes(sel) ? sel : L.includes(document.activeElement) ? document.activeElement : null; };
  let sel = null; const mark = e => { if (sel) sel.classList.remove('aim'); sel = e; if (e) e.classList.add('aim'); }, aim = (e, still) => { mark(e); if (!e) return; e.focus({ preventScroll: true }); if (!still && e.closest('.paper')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  const nearest = r => { let b = null, bd = 1e9; for (const e of r.querySelectorAll('.go')) { const d = hyp(e._r.x - W.player.x, e._r.z - W.player.z); if (d < bd) { bd = d; b = e; } } return b; };
  let last = null; const home = r => r.id === 'title' ? (last && r.contains(last) ? last : $('#begin')) : r.id === 'map' ? nearest(r) : r.querySelector({ settings: 'input', help: '.list button', book: '.pages .at', wset: '.nudge button', dress: '.list button' }[r.id] || '.red') || can(r)[0];
  const nudge = (e, v) => { e.value = +e.value + v * (e.max - e.min) / 24; e.dispatchEvent(new Event('input', { bubbles: true })); };
  const go = (r, d) => {
    const c = at(r); if (!c) { aim(home(r)); return; } const X = d === 'left' ? -1 : d === 'right' ? 1 : 0, Y = d === 'up' ? -1 : d === 'down' ? 1 : 0;
    if (X && c.type === 'range') { nudge(c, X); return; } if (X && c.classList.contains('tog')) { if ((c.getAttribute('aria-checked') === 'true') !== X > 0) c.click(); return; }
    const a = c.getBoundingClientRect(), box = e => { const q = e.getBoundingClientRect(); return { e, t: q.top, b: q.bottom, x: (q.left + q.right) / 2, y: (q.top + q.bottom) / 2, gap: Math.max(0, q.left - a.right, a.left - q.right) }; }, me = box(c), L = can(r).filter(e => e !== c).map(box), least = (A, f) => A.reduce((m, o) => !m || f(o) < f(m) ? o : m, null); let to = null;
    if (r.id === 'map') to = least(L.filter(o => (o.x - me.x) * X + (o.y - me.y) * Y > 4), o => (o.x - me.x) * X + (o.y - me.y) * Y + 1.4 * Math.abs(X ? o.y - me.y : o.x - me.x));
    else if (X) to = least(L.filter(o => (o.x - me.x) * X > 4 && o.t < me.b - 4 && o.b > me.t + 4), o => Math.abs(o.x - me.x));
    /* up and down go to the next row, and round again from the other end; then to whatever in that row is closest */
    else { const on = L.filter(o => Y > 0 ? o.t > me.b - 8 : o.b < me.t + 8), row = least(on.length ? on : L, o => (o.y - me.y) * Y); if (row) to = least(L.filter(o => o.t < row.b - 4 && o.b > row.t + 4), o => o.gap * 3 + Math.abs(o.x - me.x)); }
    to = to && to.e; if (to) aim(to); if (r.id === 'title') last = to || c; if (to && r.id === 'book' && innerWidth > 760) to.click();
  };
  const back = r => { if (r.id === 'wset') { W.watch.btn.stir.click(); if (document.activeElement) document.activeElement.blur(); } else if (r.id === 'book' && r.classList.contains('open') && innerWidth <= 760) { r.classList.remove('open'); aim(home(r)); } else if (r.id === 'settings' || r.id === 'help') r.querySelector('.list button').click(); else if (r.classList.contains('sheet')) W.ui.close(); };
  const turn = (r, d) => { const L = [...r.querySelectorAll('.pages button')].filter(b => !b.disabled), i = L.findIndex(b => b.classList.contains('at')); if (!L.length) return; const b = L[i < 0 ? 0 : (i + d + L.length) % L.length]; b.click(); aim(b); };
  const roll = r => [...r.querySelectorAll('.story'), r.querySelector('.paper'), r].find(e => e && e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY));

  /* a line at the foot of the page saying what the buttons do there */
  let leg = null; const legend = r => { if (!leg) { if (!r) return; leg = W.ui.el('div', { id: 'legend', className: 'tag', 'aria-hidden': 'true' }); $('#app').append(leg); } const id = r && r.id; leg.hidden = !r || id === 'wset'; if (leg.hidden) return; leg.dataset.on = id; const K = W.padKey, L = id === 'title' || id === 'dress' ? [['cross', 'Choose']] : id === 'map' ? [r.querySelector('.go') && ['cross', 'Step through'], ['circle', 'Close']] : id === 'book' ? [['l1', K('r1') + ' Turn the page'], ['rs', 'Read on'], ['circle', 'Close']] : [['cross', 'Choose'], ['circle', 'Back']]; leg.innerHTML = L.filter(Boolean).map(([k, t]) => `<span>${K(k)} ${t}</span>`).join(''); };

  /* ---------- each turn of the screen ---------- */
  const hit = k => { I.hit[k] = true; W.onKey({ preventDefault() { } }, k); }, talking = () => { const s = $('#say'); return s && !s.hidden; };
  const PLAY = { cross: 'jump', square: 'act', circle: 'whistle', triangle: 'sight', r1: 'ball', options: 'pause', touchpad: 'map', create: 'map', left: 'tales', right: 'sled' };
  const shut = new Set(); let lay = null, dir = '', rep = 0, sprint = false, slack = 0, face = 0, mute = 0, told = 0;
  const way = s => s.b[12] ? 'up' : s.b[13] ? 'down' : s.b[14] ? 'left' : s.b[15] ? 'right' : hyp(s.lx, s.ly) < .5 ? '' : Math.abs(s.lx) > Math.abs(s.ly) ? (s.lx < 0 ? 'left' : 'right') : s.ly < 0 ? 'up' : 'down';
  const step = (s, dt) => { const d = way(s); if (d !== dir) { dir = d; rep = .36; return d; } if (d && (rep -= dt) < 0) { rep = .11; return d; } return ''; };
  const page = (r, s, dt) => {
    const d = step(s, dt); if (d) go(r, d); if (s.ry) { const e = roll(r); if (e) e.scrollTop += s.ry * 950 * dt; }
    for (const n of s.hit) { if (layer() !== r) return; if (n === 'cross') { const e = at(r); if (e) { if (e.type !== 'range') e.click(); } else aim(home(r)); } else if (n === 'circle') back(r); else if (n === 'options') { if (r.id === 'title') $('#begin').click(); else if (r.id === 'wset') back(r); else if (r.classList.contains('sheet')) W.ui.close(); } else if ((n === 'touchpad' || n === 'create') && r.id === 'map') W.ui.close(); else if ((n === 'l1' || n === 'r1') && r.id === 'book') turn(r, n === 'l1' ? -1 : 1); }
  };
  const talk = (s, dt) => { const d = step(s, dt); if (d === 'up' || d === 'down') W.onKey({ code: d === 'up' ? 'ArrowUp' : 'ArrowDown', preventDefault() { } }); for (const n of s.hit) if (n === 'cross' || n === 'square') W.onKey({ preventDefault() { } }, 'act'); };
  /* the sticks: a small push is a slow look, a full one a quick look */
  const look = (s, k, dt) => { const m = Math.pow(hyp(s.rx, s.ry), .7); I.lx += s.rx * m * 900 * k * dt; I.ly += s.ry * m * 640 * k * dt; };
  const play = (s, dt) => {
    const p = W.player, held = n => s.b[NAMES.indexOf(n)] && !shut.has(n); for (const n of s.hit) { if (n === 'l3') sprint = !sprint; else if (n === 'r3' || n === 'l1') face = .5; else if (n === 'circle' && p.mode === 'sled') hit('sled'); else if (PLAY[n]) hit(PLAY[n]); if (layer()) return; }
    P.x = s.lx; P.y = -s.ly; if (hyp(P.x, P.y) > .3) slack = 0; else if ((slack += dt) > .3) sprint = false; P.run = held('r2') || s.r > .3 && !shut.has('r2') || sprint; P.jump = held('cross'); P.down = held('l2') || s.l > .3 && !shut.has('l2');
    if (p.lock) return; look(s, 1, dt); const z = (held('down') ? 1 : 0) - (held('up') ? 1 : 0); if (z) I.zoom += z * 9 * dt; if (s.rx || s.ry) face = 0; if (face > 0) { face -= dt; const c = W.camera; c.yaw = dampAng(c.yaw, p.yaw, 11, dt); c.pitch = damp(c.pitch, .2, 8, dt); }
  };
  const watch = (s, dt) => {
    const M = W.watch, B = M.btn; if (s.hit.length) { const h = M.gone(); M.poke(); if (h && !s.hit.some(n => n === 'create' || n === 'touchpad')) M.hide(false); }
    for (const n of s.hit) { if (n === 'l1' || n === 'left') B.prev.click(); else if (n === 'r1' || n === 'right') B.next.click(); else if (n === 'square') B.who.click(); else if (n === 'triangle') B.globe.click(); else if (n === 'cross') B.stir.click(); else if (n === 'circle') { if (M.mode !== 'auto') B.next.click(); } else if (n === 'create' || n === 'touchpad') M.hide(!M.gone()); else if (n === 'options') M.menu(); else if (n === 'l3') sprint = !sprint; if (layer()) return; }
    P.x = s.lx; P.y = -s.ly; if (hyp(P.x, P.y) > .3) slack = 0; else if ((slack += dt) > .3) sprint = false; P.run = sprint; look(s, .5, dt); const z = (s.b[13] ? 1 : 0) - (s.b[12] ? 1 : 0) + s.l - s.r; if (Math.abs(z) > .05) I.zoom += z * 14 * dt;
  };
  P.tick = dt => {
    const s = poll(); if (!s) return; const moved = s.first || s.hit.length || hyp(s.lx, s.ly) > .3 || hyp(s.rx, s.ry) > .3, woke = moved && !I.pad; if (woke) use(true); if (!I.pad) return; if (s.hit.length || s.first) sound();
    const r = layer(), t = !r && talking(), on = r || (t ? 'talk' : null); if (on !== lay) { lay = on; dir = way(s); rep = 1e9; legend(r); if (r) aim(at(r) || home(r), true); else mark(null); }
    /* a button that did something on a page has to come up again before it does anything out in the snow */
    for (const n of [...shut]) if (!s.b[NAMES.indexOf(n)]) shut.delete(n); if (r || t) NAMES.forEach((n, i) => { if (s.b[i]) shut.add(n); });
    if (r) { rest(); if (!woke) page(r, s, dt); } else if (t) { rest(); if (!woke) talk(s, dt); } else if (W.mode === 'play') play(s, dt); else if (W.mode === 'watch') watch(s, dt); else rest(); pulse(dt);
    if (W.mode === 'play' && !W.quest.busy) { if (told >= 0 && (told += dt) > 4) { told = -1; W.quest.hint('pad', '{act} talks, picks and rides, {jump} leaps. {map} is the map, {pause} the menu.'); } if (W.audio && W.audio.ctx && W.audio.ctx.state === 'suspended' && mute >= 0 && (mute += dt) > 3) { mute = -1; W.ui.toast('Click the page once and the sound will come on.'); } }
  };
  let t0 = 0; const loop = now => { requestAnimationFrame(loop); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; if (!W.held && W.ready) P.tick(dt); }; requestAnimationFrame(loop);
})();
