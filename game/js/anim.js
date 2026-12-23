'use strict';
/* How everyone moves. Each pose writes a target; figures ease toward it, so any pose flows into any other. */
(() => {
  const { clamp, lerp, sstep, TAU, noise } = W, sin = Math.sin, cos = Math.cos, abs = Math.abs, PI = Math.PI;
  const H = 0, C = 1, N = 2, AL = 3, FL = 4, AR = 5, FR = 6, LL = 7, SL = 8, LR = 9, SR = 10, HT = 11, EY = 12, BD = 13, TL = 14, TG = 15;
  const put = (f, b, x, y = 0, z = 0) => { const t = f.t, i = b * 3; t[i] = x; t[i + 1] = y; t[i + 2] = z; }, add = (f, b, x, y = 0, z = 0) => { const t = f.t, i = b * 3; t[i] += x; t[i + 1] += y; t[i + 2] += z; };
  const arms = (f, ax, ay, az, fx, fy = 0, fz = 0) => { put(f, AL, ax, ay, az); put(f, FL, fx, fy, fz); put(f, AR, ax, -ay, -az); put(f, FR, fx, -fy, -fz); };
  const legs = (f, l, sl, r, sr, lz = 0, rz = 0) => { put(f, LL, l, 0, lz); put(f, SL, sl); put(f, LR, r, 0, -rz); put(f, SR, sr); };
  const squat = (f, d) => { f.o[1] = -d; const a = Math.acos(clamp(1 - d / .4, -1, 1)); legs(f, -a, a * 1.85, -a, a * 1.85); };

  /* ---------- poses for two legs ---------- */
  const P = W.POSE = {
    idle(f, t) { const k = f.seed || 0, a = sin(t * .6 + k); f.o[0] = a * .012; put(f, H, 0, 0, a * .03); put(f, C, .015 * sin(t * 1.7 + k), 0, -a * .035); arms(f, .03, 0, -.06, -.22); add(f, AL, .04 * sin(t * .9 + k)); add(f, AR, -.04 * sin(t * .8 + k)); const g = noise(t * .23 + k * 7, k); put(f, N, .04 * sin(t * .5 + k), g * .9, 0); },
    warm(f, t) { P.idle(f, t); arms(f, -1.1, -.12, 0, -.42 + .1 * sin(t * 3)); put(f, C, .12); },
    carry(f) { arms(f, -.72, -.22, -.05, -.98, -.12); put(f, C, -.05); },
    shoulder(f) { put(f, AR, -2.15, .35, -.2); put(f, FR, -1.35); add(f, C, .06, 0, .05); },
    basket(f) { put(f, AL, -.2, 0, .12); put(f, FL, -1.0); },
    lantern(f) { put(f, AL, -.95, 0, .1); put(f, FL, -.55); },
    pole(f) { put(f, AR, -.7, 0, 0); put(f, FR, -.95); },
    pull(f) { add(f, C, .2); put(f, AR, .75, 0, -.12); put(f, FR, -.12); },
    chop(f, t) { const c = (t * .72) % 1, up = c < .55 ? W.ease(c / .55) : 1 - W.ease(clamp((c - .55) / .13)); arms(f, lerp(-.72, -2.75, up), -.34, 0, lerp(-.18, -1.15, up), -.1); put(f, C, lerp(.55, -.18, up)); put(f, N, lerp(-.25, .1, up)); f.o[1] = lerp(-.05, .01, up); legs(f, -.32, .3, .22, .22); f.beat = c > .62 && c < .7; },
    hammer(f, t) { const c = (t * 1.7) % 1, up = c < .6 ? W.ease(c / .6) : 1 - (c - .6) / .4; put(f, AL, -.92, -.28, 0); put(f, FL, -.72); put(f, AR, lerp(-.72, -1.55, up), .12, 0); put(f, FR, lerp(-.72, -1.25, up)); add(f, C, .16); add(f, N, .28); f.beat = c > .9; },
    saw(f, t) { const a = sin(t * 5); put(f, AL, -.8, -.2, 0); put(f, FL, -.6); put(f, AR, -.62 + a * .3, .1, 0); put(f, FR, -.95 - a * .35); add(f, C, .26, a * .06); add(f, N, .2); },
    paint(f, t) { put(f, AL, -.95, -.3, 0); put(f, FL, -.85); put(f, AR, -1.0 + .08 * sin(t * 3), .3, 0); put(f, FR, -.95 + .15 * sin(t * 4.3)); add(f, C, .14); add(f, N, .34, .1 * sin(t)); },
    stir(f, t) { arms(f, -.95 + .12 * sin(t * 3), -.25, .05 * cos(t * 3), -.8 + .14 * cos(t * 3)); put(f, C, .14, .08 * sin(t * 3)); put(f, N, .22); },
    sit(f, t, o = {}) { const y = (o.h ?? .32); f.o[1] = y + .06 - .42; f.o[2] = o.z ?? 0; const a = clamp(1.5 - (y - .24) * .8, .4, 1.6); legs(f, -1.48, a, -1.42, a - .05, .1, .12); put(f, H, 0); put(f, C, .05 + .015 * sin(t * 1.6 + f.seed)); arms(f, -.42, -.1, -.02, -.7); put(f, N, .02, noise(t * .2 + f.seed, 3) * .7); },
    drink(f, t) { const c = (t * .16 + f.seed) % 1, u = sstep(.55, .63, c) * (1 - sstep(.78, .86, c)); put(f, AR, lerp(-.72, -1.28, u), lerp(.1, .42, u), 0); put(f, FR, lerp(-1.0, -1.72, u)); add(f, N, -.22 * u); },
    clap(f, t) { const c = abs(sin(t * 5.2)); arms(f, -1.12, lerp(-.1, -.42, c), 0, -.72, -.1); add(f, N, .06 * sin(t * 5.2), 0, .06 * sin(t * 2.6)); },
    ringDance(f, t) { const b = t * 3.35, s = sin(b); f.o[1] = abs(s) * .055; const l = Math.max(0, s), r = Math.max(0, -s); legs(f, -l * .8, l * .95, -r * .8, r * .95); put(f, H, 0, 0, s * .06); put(f, C, -.03, 0, -s * .08); put(f, AL, .06, 0, .85 + .1 * s); put(f, FL, 0, 0, .22); put(f, AR, .06, 0, -.85 - .1 * s); put(f, FR, 0, 0, -.22); put(f, N, -.05, .12 * sin(b * .5), .1 * s); },
    jig(f, t) { const b = t * 3.35, s = sin(b), q = sin(b * .5); f.o[1] = abs(s) * .1; const l = Math.max(0, q), r = Math.max(0, -q); legs(f, -l * 1.15, l * .5 * (1 - abs(s)), -r * 1.15, r * .5 * (1 - abs(s)), l * .15, r * .15); put(f, AL, .25, 0, .62); put(f, FL, -.45, 0, -1.72); put(f, AR, .25, 0, -.62); put(f, FR, -.45, 0, 1.72); put(f, C, 0, q * .18, 0); put(f, N, -.04, -q * .2, s * .08); },
    swing(f, t) { const b = t * 3.35, s = sin(b); f.o[1] = abs(s) * .07; const l = Math.max(0, s), r = Math.max(0, -s); legs(f, -l * .9, l, -r * .9, r); arms(f, -1.25, -.05, .12, -.25); put(f, C, -.12); put(f, N, -.05, 0, s * .08); },
    fiddle(f, t) { const b = t * 6.7, s = sin(b) * .8 + sin(b * .5) * .2; put(f, AL, -1.32, .35, .28); put(f, FL, -1.02, -.35, 0); put(f, AR, -1.0 + s * .12, .28, -.25); put(f, FR, -1.18 + s * .42, .3, 0); put(f, N, .1, .42, -.16); put(f, C, .02, .1 * sin(b * .25), .05 * sin(b * .5)); f.o[1] = -abs(sin(b * .25)) * .025; put(f, SL, .12 + .1 * sin(b * .5)); put(f, LL, -.06 - .05 * sin(b * .5)); },
    drum(f, t) { const b = t * 3.35, h = Math.pow(1 - ((b / PI) % 1), 3); put(f, AL, -.95, -.12, .1); put(f, FL, -.95, .3); put(f, AR, -.86, .16, 0); put(f, FR, -.82 - h * .62); put(f, C, .03, .05 * sin(b * .5), .05 * sin(b)); put(f, N, .1 * h, 0, .06 * sin(b)); f.o[1] = -abs(sin(b * .5)) * .03; },
    flute(f, t) { const b = t * 3.35; arms(f, -1.12 + .04 * sin(b), -.45, .1, -1.5 + .06 * sin(b * 2), -.2); put(f, N, .06, .05 * sin(b * .5), .05 * sin(b * .5)); put(f, C, .02, .07 * sin(b * .5), .05 * sin(b * .5)); },
    sweep(f, t) { const a = sin(t * 3.1); put(f, C, .24, a * .38); put(f, AL, -.92, -.3, 0); put(f, FL, -.8 + a * .1); put(f, AR, -.6, .25, 0); put(f, FR, -.6 - a * .15); add(f, N, .2, -a * .2); f.beat = a > .95; },
    shovel(f, t) { const c = (t * .5) % 1, d = c < .4 ? W.ease(c / .4) : 1 - W.ease(clamp((c - .4) / .35)); arms(f, lerp(-1.05, -.55, d), -.2, 0, lerp(-.75, -.35, d)); put(f, C, lerp(0, .62, d), lerp(.5, 0, sstep(.4, .75, c)) * 0 + (c > .5 ? .5 * sin((c - .5) * TAU) : 0)); put(f, N, -.1 * d); squat(f, .06 * d); f.beat = c > .6 && c < .66; },
    pick(f, t) { squat(f, .17); put(f, C, .62); put(f, N, -.05); put(f, AR, -1.12 + .16 * sin(t * 5), .1, 0); put(f, FR, -.32 + .15 * sin(t * 5)); put(f, AL, -.6, 0, .2); put(f, FL, -.95); },
    pat(f, t) { const a = sin(t * 9); squat(f, .08); put(f, C, .34); put(f, AL, -1.15 + a * .1, .1, 0); put(f, FL, -.45); put(f, AR, -1.15 - a * .1, -.1, 0); put(f, FR, -.45); },
    push(f, t) { put(f, C, .55); arms(f, -1.15, .02, 0, -.25); put(f, N, -.35); },
    reach(f, t) { f.o[1] = .015; put(f, AR, -2.72 + .08 * sin(t * 4), .1, 0); put(f, FR, -.22 + .1 * sin(t * 4)); put(f, AL, -1.35, 0, .1); put(f, FL, -.5); put(f, N, -.48); put(f, C, -.08); },
    cheer(f, t) { const s = abs(sin(t * 5)); f.o[1] = s * .1; put(f, AL, -.12, 0, 2.55 + .15 * sin(t * 10)); put(f, FL, 0, 0, .25); put(f, AR, -.12, 0, -2.55 + .15 * sin(t * 10)); put(f, FR, 0, 0, -.25); put(f, N, -.25); legs(f, -.2 * s, .4 * s, -.2 * s, .4 * s); },
    wave(f, t) { put(f, AR, -.2, 0, -2.35); put(f, FR, 0, 0, -.25 + .42 * sin(t * 9)); add(f, N, -.06, 0, .08); },
    talk(f, t) { const k = f.seed || 0; put(f, AR, -.5 + .25 * sin(t * 2.1 + k), 0, -.08); put(f, FR, -.95 + .3 * sin(t * 2.9 + k)); put(f, AL, -.42 + .2 * sin(t * 1.7 + k + 2), 0, .06); put(f, FL, -.85 + .25 * sin(t * 2.3 + k)); add(f, N, .05 * sin(t * 4.1 + k), .1 * sin(t * 1.3), .05 * sin(t * 1.9)); put(f, BD, .06 * sin(t * 13)); },
    ponder(f, t) { put(f, AR, -1.1, .55, 0); put(f, FR, -1.95); put(f, AL, -.6, -.4, 0); put(f, FL, -1.2); put(f, N, .08, .1 * sin(t * .5), .1); },
    read(f, t) { arms(f, -.85, -.28, 0, -1.05); put(f, N, .34, .14 * sin(t * .9)); put(f, C, .05); },
    ride(f, t, o = {}) { const v = o.v || 0; f.o[1] = o.y || 0; legs(f, -1.02 - v * .1, 1.1 + v * .15, -1.02 - v * .1, 1.1 + v * .15, .62, .62); arms(f, -.82, -.2, -.02, -.52); put(f, C, .1 + v * .32 - (o.nod || 0) * .9, 0, (o.lean || 0) * .5); put(f, N, -.08 - v * .3 + (o.nod || 0) * .5, 0, -(o.lean || 0) * .3); },
    stroke(f, t) { put(f, C, .4); put(f, AR, -1.05 + .13 * sin(t * 7), -.12, 0); put(f, FR, -.12); put(f, N, .12, -.12); },
    rideCheer(f, t) { put(f, AR, -.3, 0, -2.4 + .2 * sin(t * 8)); put(f, FR, 0, 0, -.2); },
    sled(f, t) { f.o[1] = -.24; legs(f, -1.42, .22, -1.36, .18, .1, .1); put(f, C, -.2 + .04 * sin(t * 17)); arms(f, -.92, -.05, .05, -.3); put(f, N, .12); },
    jump(f, t, o = {}) { const v = clamp((o.vy || 0) / 6, -1, 1); legs(f, -.55 - v * .3, .9 + v * .3, .12, .6); put(f, AL, -.3, 0, .75 - v * .3); put(f, FL, -.4); put(f, AR, -.3, 0, -.75 + v * .3); put(f, FR, -.4); put(f, C, .06); },
    glide(f, t) { put(f, AL, -.1, 0, 1.42 + .08 * sin(t * 7)); put(f, FL, 0, 0, .12); put(f, AR, -.1, 0, -1.42 - .08 * sin(t * 7)); put(f, FR, 0, 0, -.12); legs(f, .25 + .1 * sin(t * 5), .35, .1 - .1 * sin(t * 5), .5); put(f, C, .22); put(f, N, -.25); },
    throwing(f, t) { const k = clamp(t / .5), w = k < .45 ? W.ease(k / .45) : 1 - W.ease((k - .45) / .25 > 1 ? 1 : (k - .45) / .25); put(f, AR, lerp(-.95, -2.75, w), 0, -.2); put(f, FR, lerp(-.15, -1.2, w)); put(f, AL, -.8 * (1 - w * .5), 0, .2); put(f, C, lerp(.28, -.16, w), lerp(.4, -.45, w)); },
    skate(f, t, o = {}) { const p = f.ph || 0, s = sin(p), l = Math.max(0, s), r = Math.max(0, -s); put(f, H, .12, s * .1, -s * .16); f.o[0] = s * .05; f.o[1] = -.035; legs(f, .1 + l * .5, .35 + l * .3, .1 + r * .5, .35 + r * .3, l * .42, r * .42); put(f, C, .26, -s * .16, s * .1); if (o.proud) arms(f, .55, .35, .1, .75, 0, -.5); else { put(f, AL, s * .75, 0, .22); put(f, FL, -.35); put(f, AR, -s * .75, 0, -.22); put(f, FR, -.35); } put(f, N, -.22, -s * .05); },
    twirl(f) { f.o[1] = .01; legs(f, -.05, .1, .55, 1.2); arms(f, -1.4, -.5, .1, -1.1); put(f, C, -.03); put(f, N, -.12); },
    sleep(f, t) { put(f, N, .55 + .05 * sin(t * 1.1), 0, .14); put(f, C, .22 + .03 * sin(t * 1.1)); arms(f, -.55, -.35, 0, -1.05); f.shut = true; },
    fish(f, t) { put(f, AR, -.8 + .03 * sin(t * .8), .1, 0); put(f, FR, -.7); put(f, AL, -.6, -.3, 0); put(f, FL, -1.0); put(f, N, .22); },
    bow(f, t) { const k = sin(clamp(t / 1.4) * PI); put(f, C, .75 * k); put(f, N, .2 * k); put(f, AR, -.4 * k, .3, 0); put(f, FR, -1.3 * k); },
    give(f, t) { arms(f, -1.18, -.22, 0, -.42, -.1); put(f, C, .08); put(f, N, -.08); },
    rise(f, t) { arms(f, .1, 0, .25 + .1 * sin(t * 2), -.2); put(f, N, -.2 + .06 * sin(t * 1.4)); },
    belly(f, t) { const j = sin(t * 14) * .02; arms(f, -.55, -.5, .2, -1.05, -.3); f.o[1] = abs(sin(t * 7)) * .012; put(f, C, -.12 + j); put(f, N, -.16 + j); },
    /* Krampus */
    lurk(f, t) { f.o[1] = -.05; legs(f, -.35, .55, -.15, .4, .08, .1); put(f, C, .36 + .03 * sin(t * 1.3), .1 * sin(t * .4)); arms(f, -.45 + .06 * sin(t * 1.1), 0, .12, -.55); put(f, N, -.28, .35 * sin(t * .37), .08 * sin(t * .6)); },
    loom(f, t) { put(f, C, .12); put(f, AL, -.6, 0, 1.5 + .1 * sin(t * 5)); put(f, FL, -.7, 0, .5); put(f, AR, -.6, 0, -1.5 - .1 * sin(t * 5)); put(f, FR, -.7, 0, -.5); put(f, N, .02, 0, .06 * sin(t * 6)); },
    hold(f, t) { arms(f, -.95, -.42, 0, -.95); put(f, N, .42, 0, .1); put(f, C, .12); },
  };

  /* legs from ground speed; upper body only when the hands are free */
  W.stride = (f, spd, dt, free = true) => {
    const v = spd / f.s, run = sstep(1.7, 3.4, v), a = clamp(v / 1.1); f.ph = (f.ph || 0) + v * dt * lerp(7.4, 4.5, run); const p = f.ph, s = sin(p), c = cos(p), A = lerp(.58, 1.0, run) * a, K = lerp(.85, 1.65, run) * a;
    put(f, LL, -s * A - .06 * run, 0, .02); put(f, SL, Math.max(0, c) * K + .12 * a); put(f, LR, s * A - .06 * run, 0, -.02); put(f, SR, Math.max(0, -c) * K + .12 * a);
    f.o[1] = lerp(-.012 + abs(c) * .022, abs(s) * .075, run) * a; f.o[0] = 0; f.o[2] = 0; put(f, H, 0, -s * .1 * a, c * .055 * a * (1 - run * .5)); put(f, C, lerp(.05, .24, run) * a, s * .2 * a, -c * .05 * a); put(f, N, -.1 * run * a, -s * .08 * a, 0);
    if (free) { put(f, AL, s * lerp(.55, 1.0, run) * a, 0, lerp(-.04, .1, run)); put(f, FL, -lerp(.28, 1.25, run) * a); put(f, AR, -s * lerp(.55, 1.0, run) * a, 0, -lerp(-.04, .1, run)); put(f, FR, -lerp(.28, 1.25, run) * a); }
    f.step = sin(p) > 0 !== f.stepS; f.stepS = sin(p) > 0; return f.step && a > .3;
  };
  const ZERO = new Float32Array(64 * 3);
  W.poseStart = f => { f.t.set(ZERO.subarray(0, f.t.length)); f.o[0] = f.o[1] = f.o[2] = 0; f.beat = false; f.shut = false; };
  /* look, blink, tassel and beard: laid over any pose */
  W.poseEnd = (f, t, dt, o = {}) => {
    const k = f.seed || 0; if (f.look) { const L = f.look, dx = L.x - f.x, dz = L.z - f.z, dy = (L.y ?? f.y + f.s) - (f.y + .95 * f.s), d = Math.hypot(dx, dz) || 1, a = clamp(W.angDiff(f.yaw, Math.atan2(dx, dz)), -1.25, 1.25); f.t[N * 3 + 1] = a * .72; f.t[C * 3 + 1] += a * .28; f.t[N * 3] = clamp(-Math.atan2(dy, d), -.7, .6) * .8; }
    const b = (t * .27 + k * .37) % 1, bl = f.shut || b > .975 || (b > .47 && b < .49) ? .08 : 1; f.sy[EY] += (bl - f.sy[EY]) * Math.min(1, dt * 28);
    const sp = f.spd || 0, tr = f.turn || 0; put(f, HT, -.1 * Math.min(4, sp) / f.s - (f.vyS || 0) * .06 + .06 * sin(t * 1.9 + k), 0, clamp(tr * .16, -.5, .5) + .07 * sin(t * 1.4 + k * 2));
    if (f.talking) f.t[BD * 3] += .07 * sin(t * 15) + .04 * sin(t * 9.3); if (f.nb > TG) { put(f, TL, .2 * sin(t * 1.3), .5 * sin(t * 1.7), 0); put(f, TG, .1 + .16 * sin(t * 2.3), .22 * sin(t * 1.9), .1 * sin(t * 3.1)); }
    f.ease(dt, o.rate || 13);
  };

  /* ---------- four legs ---------- */
  const B = 0, CH = 1, NK = 2, HD = 3, F1 = 4, G1 = 5, F2 = 6, G2 = 7, R1 = 8, Q1 = 9, R2 = 10, Q2 = 11, TA = 12, E1 = 13, E2 = 14;
  /* Every foot has a time to stand and a time to swing. While it stands it stays where it was put and the body goes by above it;
     two bones are solved for each leg so that this holds however the back bends. The order of the feet is what makes the gait:
     walk    left hind, left fore, right hind, right fore, one at a time
     trot    corner and corner together, with a spring between
     canter  one, two together, one
     gallop  hind, hind, fore, fore, and then all four in the air */
  const LEGS = [[R1, Q1, 0], [R2, Q2, 0], [F1, G1, 1], [F2, G2, 1]], ORDER = [[0, .5, .25, .75], [0, .5, .5, 1], [0, .3, .36, .7], [0, .13, .42, .56]], wrap = x => x - Math.floor(x);
  const shape = rig => { if (rig.legs) return rig.legs; const v = rig.piv, L = rig.legs = LEGS.map(([u, l, fore]) => { const h = v[u], k = v[l], fz = fore ? k[2] + .01 : h[2] * .35 + k[2] * .65; const a1 = Math.atan2(k[2] - h[2], h[1] - k[1]), a2 = Math.atan2(fz - k[2], k[1]); return { h, k, fz, a: Math.hypot(h[1] - k[1], h[2] - k[2]), b: Math.hypot(k[1], fz - k[2]), a1, a2, side: fore ? 1 : -1 }; }); L.k = v[R1][1] / .86; return L; };
  W.quadGait = (f, spd, dt, o = {}) => {
    const L = shape(f.rig), K = L.k, v = spd / (f.s * (o.size || 1)) / Math.sqrt(K);
    /* which gait: it settles on one and passes quickly through the change */
    const g0 = f.gait ?? 0, up = [1.95, 5, 9.5], dn = [1.6, 4.3, 8.6]; let G = Math.round(f.gaitTo ?? g0); while (G < 3 && v > up[G]) G++; while (G > 0 && v < dn[G - 1]) G--; f.gaitTo = G; const g = f.gait = g0 + clamp(G - g0, -dt * 4.5, dt * 4.5), gi = Math.min(2, Math.floor(g)), gf = g - gi, mix = A => lerp(A[gi], A[gi + 1], gf), run = clamp(g - 1), calm = 1 - clamp(g);
    const S = mix([clamp(.13 + .14 * v, .13, .34), clamp(.27 + .04 * v, .3, .42), clamp(.32 + .02 * v, .36, .5), .52]), duty = mix([.64, .46, .34, clamp(.3 - v * .006, .19, .28)]), lift = mix([.09 + .03 * clamp(v), .17, .25, .31]) * clamp(v / .6, .35, 1), hz = Math.min(v / Math.sqrt(K) * duty / (2 * S), 2.75 / Math.sqrt(K) * (v > 17 ? 1.08 : 1));
    f.ph = (f.ph || 0) + hz * dt * TAU; const c = wrap(f.ph / TAU), w = x => cos(TAU * (c - x)), a = clamp(v / .8);
    /* the back: a nod and a sway at a walk, a bounce at a trot, a rocking horse at a gallop */
    const walk = calm * a, trot = clamp(1 - abs(g - 1)), can = clamp(g - 1) * (1 - clamp(g - 2) * .25);
    const y = -.022 * walk - .012 * walk * cos(TAU * 2 * (c - .1)) + trot * (-.03 - .034 * cos(TAU * 2 * (c - .22))) + can * (-.05 + .06 * w(.93)), pb = trot * .012 * cos(TAU * 2 * (c - .1)) - can * .085 * w(.2), pc = can * (.02 + .1 * w(.95)), roll = walk * .03 * w(.3) + trot * .012 * w(.3), sway = walk * .035 * w(.55);
    f.o[0] = walk * .012 * w(.3); f.o[1] = y * K; put(f, B, pb, sway, roll); put(f, CH, pc, -sway * 1.4, -roll * .7);
    put(f, NK, walk * (.1 + .055 * cos(TAU * 2 * (c - .12))) + trot * .1 + can * (.27 + clamp((v - 12) / 9) * .16) - (pb + pc) * .8); put(f, HD, -walk * (.05 + .035 * cos(TAU * 2 * (c - .2))) - trot * .06 - can * .2 - (pb + pc) * .3);
    /* and the four legs under it */
    const P = f.rig.piv, b0 = P[B], c0 = P[CH], turn = (q, dy, dz) => [cos(q) * dy - sin(q) * dz, sin(q) * dy + cos(q) * dz], [cy, cz] = turn(pb, c0[1] - b0[1], c0[2] - b0[2]); const was = f.feet || (f.feet = [0, 0, 0, 0]); f.falls = [];
    LEGS.forEach(([u, l, fore], i) => {
      const J = L[i], u0 = wrap(c - mix(ORDER.map(q => q[i]))), par = fore ? pb + pc : pb, [hy, hz0] = fore ? turn(par, J.h[1] - c0[1], J.h[2] - c0[2]) : turn(par, J.h[1] - b0[1], J.h[2] - b0[2]), Hy = b0[1] + f.o[1] + hy + (fore ? cy : 0), Hz = b0[2] + hz0 + (fore ? cz : 0);
      const rest = J.fz + (fore ? .02 + .05 * can : -.03 + .05 * can) * K, R = S * K; let z, h = 0, q = 0; if (u0 < duty) z = rest + R * (1 - 2 * u0 / duty); else { q = (u0 - duty) / (1 - duty); const e = q * q * (3 - 2 * q); z = rest - R + 2 * R * lerp(e, q, .25) + .07 * K * sin(PI * q) * q; h = lift * K * (fore ? 1.1 : .85) * Math.pow(sin(PI * Math.pow(q, .82)), 1.15); }
      if (u0 < was[i] - .5 && a > .3) f.falls.push({ i, fore, x: J.h[0], z: rest + R }); was[i] = u0;
      const dy = Hy - h, dz = z - Hz, D = clamp(Math.hypot(dy, dz), J.a * .35 + abs(J.a - J.b), J.a + J.b - .0015), al = Math.atan2(dz, dy), be = Math.acos(clamp((J.a * J.a + D * D - J.b * J.b) / (2 * J.a * D), -1, 1)), a1 = al + be * J.side, ky = Math.cos(a1) * J.a, kz = sin(a1) * J.a, fy = Math.cos(al) * D, fz = sin(al) * D, a2 = Math.atan2(fz - kz, fy - ky);
      const ru = -(a1 - J.a1) - par, rl = -(a2 - J.a2) + (a1 - J.a1); put(f, u, ru); put(f, l, rl);
    });
    /* once under way the feet follow the plan exactly, or they would drag behind it and slide */
    f.gk = Math.min(1, (f.gk || 0) + dt * 5); f.going = true; const k = 1 - Math.exp(-dt * 11), kk = lerp(k, 1, f.gk * f.gk); for (let j = 0; j <= Q2; j++) { const n = j * 3; f.c[n] += (f.t[n] - f.c[n]) * kk; if (j < 2) { f.c[n + 1] += (f.t[n + 1] - f.c[n + 1]) * kk; f.c[n + 2] += (f.t[n + 2] - f.c[n + 2]) * kk; } } for (let j = 0; j < 2; j++) f.oc[j] += (f.o[j] - f.oc[j]) * kk;
    f.step = f.falls.length > 0; return f.falls.length;
  };
  /* prints where the feet came down */
  W.hoofs = (f, w, l, k) => { const s = sin(f.yaw), c = cos(f.yaw); for (const t of f.falls) { const x = t.x * f.s, z = t.z * f.s; W.stamp(f.x + s * z + c * x, f.z + c * z - s * x, f.yaw, w, l, k, 1); } };
  W.QUAD = {
    idle(f, t) { const k = f.seed || 0, a = noise(t * .16 + k * 5, k); put(f, NK, .1 + .08 * sin(t * .5 + k) + a * .2, a * .55); put(f, HD, .04 * sin(t * .8 + k), a * .5, .1 * noise(t * .3, k)); put(f, B, 0, 0, .015 * sin(t * .4 + k)); if (noise(k, t * .1) > .1) { put(f, F1, -.12); put(f, G1, .4); } },
    graze(f, t) { const k = f.seed || 0; put(f, CH, .26); f.o[1] = -.02; put(f, F1, -.5); put(f, G1, .32); put(f, F2, -.08); put(f, G2, .02); put(f, NK, 1.42 + .05 * sin(t * .7 + k), .16 * sin(t * .31 + k)); put(f, HD, -.12 + .07 * sin(t * 4.2 + k)); },
    look(f, t) { put(f, NK, -.12, .3 * sin(t * .5 + (f.seed || 0))); put(f, HD, .1, .3 * sin(t * .5 + (f.seed || 0))); },
    lie(f, t) { f.o[1] = -.5; for (const [u, l, a, b] of [[F1, G1, -1.25, 2.2], [F2, G2, -1.15, 2.15], [R1, Q1, -1.3, 1.95], [R2, Q2, -1.2, 1.9]]) { put(f, u, a, 0, 0); put(f, l, b); } put(f, NK, .12 + .05 * sin(t * .6), .5); put(f, HD, .22 + .02 * sin(t * .6), .3); f.shut = sin(t * .13 + (f.seed || 0)) > -.4; },
    eat(f, t) { put(f, NK, .55, 0); put(f, HD, .1 + .08 * sin(t * 9)); },
    nuzzle(f, t) { put(f, NK, .5 + .08 * sin(t * 2.2), .22 * sin(t * 1.6)); put(f, HD, .05, .3 * sin(t * 1.6), .15 * sin(t * 2)); },
    rear(f, t) { const k = Math.min(1, t * 3); put(f, B, -.55 * k); put(f, F1, -1.2 * k + .2 * sin(t * 9)); put(f, G1, 1.5 * k); put(f, F2, -.9 * k - .2 * sin(t * 9)); put(f, G2, 1.4 * k); put(f, R1, .5 * k); put(f, R2, .5 * k); put(f, NK, .2); },
    fly(f, t, o = {}) { const v = clamp((o.v || 8) / 16, .35, 1), p = f.ph = (f.ph || 0) + (o.dt || .016) * lerp(4.2, 7.5, v), g = o.glide || 0, A = lerp(.78, .16, g), L = (u, l, q, b, c) => { put(f, u, -sin(q) * A + b * g, 0, 0); put(f, l, Math.max(.15, cos(q) * 1.1) * (1 - g * .6) + c * g); }; L(F1, G1, p, -.75, .55); L(F2, G2, p + .5, -.6, .7); L(R1, Q1, p + 2.7, .65, .2); L(R2, Q2, p + 3.1, .55, .25); f.o[1] = .05 * sin(p + 1); put(f, CH, -.08 * sin(p)); put(f, NK, .26 - .08 * sin(p + .5), (o.turn || 0) * .25); put(f, HD, -.14, (o.turn || 0) * .3); },
  };
  W.quadEnd = (f, t, dt, o = {}) => {
    if (!f.going) { f.gk = 0; f.gait = f.gaitTo = 0; } f.going = false;
    const k = f.seed || 0; if (f.look) { const dx = f.look.x - f.x, dz = f.look.z - f.z, r = W.angDiff(f.yaw, Math.atan2(dx, dz)), b = abs(r), /* ease back to the front as it goes round behind, so the head never flips sides */ a = dx * dx + dz * dz < .36 ? 0 : (r < 0 ? -1 : 1) * (b < 2 ? Math.min(b, 1.4) : 1.4 * (PI - b) / (PI - 2)); f.t[NK * 3 + 1] = a * .55; f.t[HD * 3 + 1] = a * .45; }
    const e = x => { const q = (t * .31 + x) % 1; return q > .93 ? sin((q - .93) / .07 * PI * 2) * .5 : 0; }; put(f, E1, 0, e(k), e(k + .4) * .4); put(f, E2, 0, -e(k + .6), -e(k) * .4); if (!o.tail) put(f, TA, .1 + e(k + .2) * .4, e(k + .7)); else o.tail(f, t); const b = (t * .21 + k * .3) % 1, bl = f.shut || b > .97 ? .08 : 1; f.sy[15] += (bl - f.sy[15]) * Math.min(1, dt * 25); f.ease(dt, o.rate || 11);
  };
  W.foxTail = (f, t) => put(f, TA, .15 + .1 * sin(t * 2), .35 * sin(t * 1.7) + clamp(-(f.turn || 0) * .2, -.5, .5));
  W.hareHop = (f, spd, dt) => { const v = spd / f.s; f.ph = (f.ph || 0) + dt * (v > .05 ? 9 : 0); const h = Math.max(0, sin(f.ph)); f.o[1] = h * .16 * clamp(v / 2); put(f, B, -.35 * cos(f.ph) * clamp(v / 2)); for (const u of [F1, F2]) put(f, u, -.9 * h); for (const u of [R1, R2]) put(f, u, 1.0 * h - .3 * (1 - h) * clamp(v)); put(f, E1, .5 * h); put(f, E2, .5 * h); };

  /* ---------- wings ---------- */
  W.RAVEN = {
    perch(f, t) { const k = f.seed || 0, j = Math.floor(t * .9 + k), r = W.hash2(j, k * 10 | 0, 3), r2 = W.hash2(j, k * 10 | 0, 4); put(f, 3, -1.15, 1.32, -.1); put(f, 4, 0, .3, .1); put(f, 5, -1.15, -1.32, .1); put(f, 6, 0, -.3, -.1); put(f, 1, (r2 - .5) * .5, (r - .5) * 1.7, (r2 - .5) * .7); put(f, 7, -.18); put(f, 0, -.08); },
    fly(f, t, o = {}) { const g = o.glide || 0, p = f.ph = (f.ph || 0) + (o.dt || .016) * lerp(9, 1.2, g), a = sin(p), b = sin(p - .9), A = lerp(.72, .07, g); put(f, 0, .16); put(f, 1, -.12); put(f, 3, 0, .1, a * A + .1); put(f, 4, 0, .12, b * A * .9 - .04); put(f, 5, 0, -.1, -a * A - .1); put(f, 6, 0, -.12, -b * A * .9 + .04); put(f, 8, 1.35); put(f, 7, .08 * sin(t), 0, o.bank ? o.bank * .5 : 0); f.o[1] = -a * .05 * (1 - g); },
    caw(f, t) { const c = Math.max(0, sin(t * 11)); put(f, 1, -.35 + .3 * c); put(f, 2, .55 * c); put(f, 0, .12); },
    talk(f, t) { f.t[6] = .12 + .16 * sin(t * 12); }, end(f, t, dt, rate = 16) { const k = f.seed || 0, b = (t * .23 + k) % 1; if (f.look) { const a = clamp(W.angDiff(f.yaw, Math.atan2(f.look.x - f.x, f.look.z - f.z)), -1.6, 1.6); f.t[4] = a; f.t[5] = .35 * sin(Math.floor(t * .8) * 2.4); } if (f.talking) f.t[6] = .14 + .16 * sin(t * 12); f.sy[9] += ((b > .97 ? .1 : 1) - f.sy[9]) * Math.min(1, dt * 30); f.ease(dt, rate); }
  };
  /* ---------- little caps ---------- */
  W.SPRITE = {
    hop(f, spd, dt, t) { const go = spd > .05; f.ph = (f.ph || 0) + dt * (go ? 11 : 2.2); const s = go ? Math.max(0, sin(f.ph)) : .12 + .12 * sin(f.ph); f.o[1] = go ? s * .1 : 0; f.sy[0] = go ? 1 + (s - .4) * .22 : 1 + .03 * sin(f.ph); put(f, 1, go ? -.18 * s + .1 : .05 * sin(f.ph), 0, .08 * sin(f.ph * .5)); put(f, 2, go ? .7 * sin(f.ph) : 0); put(f, 3, go ? .7 * sin(f.ph) : 0); put(f, 4, 0, 0, go ? 1.2 * s : .2); put(f, 5, 0, 0, go ? -1.2 * s : -.2); },
    wave(f, t) { put(f, 4, 0, 0, 2.2 + .4 * sin(t * 11)); put(f, 0, 0, 0, .1 * sin(t * 5.5)); }, dance(f, t) { const b = t * 3.35, s = sin(b); f.o[1] = abs(s) * .06; f.sy[0] = 1 + abs(s) * .1; put(f, 0, 0, sin(b * .5) * .5, s * .16); put(f, 1, 0, 0, -s * .2); put(f, 4, 0, 0, 1.5 + s * .5); put(f, 5, 0, 0, -1.5 + s * .5); put(f, 2, 0, 0, s * .3); put(f, 3, 0, 0, s * .3); }, hide(f, t) { f.sy[0] = .62; put(f, 1, .12); f.o[1] = -.02; },
    end(f, t, dt) { const b = (t * .29 + (f.seed || 0)) % 1; f.sy[6] += ((b > .96 || f.shut ? .1 : 1) - f.sy[6]) * Math.min(1, dt * 26); f.ease(dt, 15); }
  };

  /* ---------- hands ---------- */
  const HL = [.287, .44, .022], HR = [-.287, .44, .022], q1 = {}, q2 = {};
  /* things that hang level: baskets, lanterns, mugs */
  const level = (f, b, h, n, tint, dy = 0, s = 1, l = 1, sw = 0) => { const p = f.point(b, h[0], h[1], h[2], q1); W.item(n, W.place(p.x, p.y + dy * f.s, p.z, sw * sin((f.ph || 0) * 1) * .12, f.yaw, sw * cos((f.ph || 0)) * .08, f.s * s), tint, l); return p; };
  const LEVEL = { basket: -.02, lantern: -.03, mug: .02, cap: .0, ember: .06, sack: 0 };
  W.hands = f => {
    if (!f.seen) return; if (f.L) { const n = f.L.n; if (n === 'fiddle') W.item(n, f.hold(FL, .255, .5, .05, -1.95, .2, .5, 1), f.L.c); else if (n === 'drum') W.item(n, f.hold(FL, .22, .43, .1, .9, -.2, 0, 1), f.L.c); else if (n in LEVEL) level(f, FL, HL, n, f.L.c, LEVEL[n], f.L.s || 1, 1, 1); else W.item(n, f.hold(FL, HL[0], HL[1], HL[2] + .01, f.L.rx ?? 1.5, 0, f.L.rz ?? 0, f.L.s || 1), f.L.c); }
    if (f.R) { const n = f.R.n; if (n in LEVEL) level(f, FR, HR, n, f.R.c, LEVEL[n], f.R.s || 1, 1, 1); else W.item(n, f.hold(FR, HR[0], HR[1], HR[2] + .01, f.R.rx ?? 1.5, f.R.ry ?? 0, f.R.rz ?? 0, f.R.s || 1), f.R.c); }
    if (f.two) { const a = f.point(FL, HL[0] - .02, HL[1], HL[2] + .03, q1), b = f.point(FR, HR[0] + .02, HR[1], HR[2] + .03, q2); W.item(f.two.n, W.place((a.x + b.x) / 2, (a.y + b.y) / 2 + (f.two.dy || 0) * f.s, (a.z + b.z) / 2, 0, f.yaw + (f.two.ry || 0), 0, f.s * (f.two.s || 1)), f.two.c); }
    if (f.on) { const p = f.point(C, f.on.x ?? -.17, f.on.y ?? .86, f.on.z ?? 0, q1); W.item(f.on.n, W.place(p.x, p.y, p.z, 0, f.yaw + PI / 2, 0, f.s * (f.on.s || 1)), f.on.c); }
  };
})();
