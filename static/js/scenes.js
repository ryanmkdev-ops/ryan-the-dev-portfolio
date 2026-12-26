/* One scene for each inner page, made of the same keys and glass as the home page:
   Services: a pad of six keys, pressed one after another by the scroll.
   Work: the glass brackets slide apart and the project opens between them.
   About: one key builds an example site in four weeks.
   Quote: every answer becomes a key that falls through the glass onto the message. */
(function () {
  "use strict";
  var K = window.RTD; if (!K || !K.gl) return;
  var clamp = K.clamp, mix = K.mix, wide = matchMedia("(min-width: 1080px)"), small = matchMedia("(max-height: 599px)");
  function part(u, a, b) { return clamp((u - a) / (b - a), 0, 1); }
  function ease(x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function box(cv, el) { var c = cv.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }

  /* a section that stays on screen while the scroll plays it from 0 to 1 */
  function pinned(el, again) {
    var me = { x: 0, goal: 0 };
    me.live = function () { return !K.reduced && !small.matches; };
    me.mode = function () { el.classList.toggle("is-live", me.live()); };
    me.follow = function (dt) {
      var r = el.getBoundingClientRect(), was = me.x; me.goal = clamp(-r.top / (r.height - innerHeight || 1), 0, 1);
      me.x += (me.goal - me.x) * (1 - Math.exp(-dt * 11)); if (Math.abs(me.goal - me.x) < .0004) me.x = me.goal; return me.x !== was;
    };
    me.to = function (u) { var r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + u * (r.height - innerHeight), behavior: K.reduced ? "auto" : "smooth" }); };
    me.mode(); small.addEventListener("change", function () { me.mode(); again(); });
    return me;
  }

  /* ---------- services: the pad ---------- */
  var pad = document.querySelector("[data-pad]");
  if (pad) (function () {
    var cv = pad.querySelector("canvas"), area = pad.querySelector(".pad__keys"), rows = Array.from(pad.querySelectorAll(".slist li")), n = rows.length, cols = 3, deep = Math.ceil(n / cols), GAP = 2.14, at = -1, G = null, spots = [];
    var P = pinned(pad, function () { st.w = 0; st.measure(); }), sink = rows.map(function () { return { x: 0, v: 0, to: 0 }; }), yaw = { x: -.7, v: 0, to: -.3 }, pitch = { x: .55, v: 0, to: .9 };
    pad.style.setProperty("--n", n); K.prepare("board", K.BOARD);
    var faces = rows.map(function (r) { return { t: r.dataset.icon, a: K.COL.ice, b: K.COL.night, w: 1 }; }), PLATE = K.hex("#1c3a9e");
    function press(i) { if (i === at) return; at = i; rows.forEach(function (r, k) { r.classList.toggle("is-on", k === i); sink[k].to = k === i ? 1 : 0; }); }
    var st = new K.Stage(cv, {
      host: pad,
      size: function () { if (!P.live()) { G = null; return; } var b = box(cv, area), w = cols * GAP + .7, h = (deep * GAP + .7) * .84 + 1.1; G = { x: b.x + b.w / 2, y: b.y + b.h / 2, u: Math.min(b.w / w, b.h / h, 96) }; },
      step: function (dt) {
        if (!G) return false;
        var m = P.follow(dt); press(Math.min(n - 1, Math.floor(P.x * n)));
        var c = at % cols - (cols - 1) / 2, r = Math.floor(at / cols) - (deep - 1) / 2; // the pad gives a little under the finger
        yaw.to = (wide.matches ? -.36 : -.2) + P.x * (wide.matches ? .5 : .34) - c * .05; pitch.to = .92 + r * .06;
        m = K.spring(yaw, dt, 60, 9) || m; m = K.spring(pitch, dt, 60, 9) || m; sink.forEach(function (s) { m = K.spring(s, dt, 520, 24) || m; }); return m;
      },
      paint: function (s) {
        if (!G) return;
        var u = G.u, R = K.mul(K.rx(pitch.x), K.ry(yaw.x)), put = function (x, y, z) { return { x: G.x + (R[0] * x + R[3] * y + R[6] * z) * u, y: G.y - (R[1] * x + R[4] * y + R[7] * z) * u, z: R[2] * x + R[5] * y + R[8] * z }; };
        s.shadow(G.x + u * .2, G.y + u * .75, u * (cols * 1.07 + .5), u * (deep * .92 + .4), .55, .3); s.board(G.x, G.y, u, R, cols * GAP / 2 + .3, deep * GAP / 2 + .3, PLATE);
        spots = faces.map(function (f, i) { var d = sink[i].x, o = put((i % cols - (cols - 1) / 2) * GAP, .3 + .55 + .14 - d * .5, (Math.floor(i / cols) - (deep - 1) / 2) * GAP); o.i = i; o.d = d; o.f = f; return o; });
        spots.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (o) { var c = clamp(o.d, 0, 1); s.key(o.x, o.y, u, R, { t: o.f.t, w: 1, a: K.mix3(o.f.a, K.COL.teal, c), b: o.f.b }, 1, -.55 - .14 + o.d * .5); });
      }
    });
    area.addEventListener("click", function (e) { // a key on the pad can be pressed too
      var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = null;
      spots.forEach(function (o) { var d = Math.hypot(o.x - x, (o.y - y) * 1.2); if (d < G.u * 1.3 && (!best || d < best.d)) best = { d: d, i: o.i }; }); if (best) P.to((best.i + .5) / n);
    });
    rows.forEach(function (r, i) { r.addEventListener("focusin", function () { if (G && at !== i && r.querySelector(":focus-visible")) P.to((i + .5) / n); }); });
  })();

  /* ---------- work: the brackets are the doors ---------- */
  document.querySelectorAll("[data-door]").forEach(function (door) {
    if (K.reduced) return;
    var pic = door.querySelector(".plate__pic"), cv = document.createElement("canvas"), G = null, o = { x: 0, v: 0, to: 0 }, soon = "soon" in door.dataset; cv.className = "stage door__glass"; cv.setAttribute("aria-hidden", "true"); door.appendChild(cv);
    if (pic.href) { door.style.cursor = "pointer"; door.addEventListener("click", function (e) { if (!pic.contains(e.target)) pic.click(); }); } // the glass opens the project too
    function wanted() { var r = pic.getBoundingClientRect(); return ease(clamp((.93 - (r.top + r.height / 2) / innerHeight) / .4, 0, 1)); }
    new K.Stage(cv, {
      host: document.body,
      size: function () { var b = box(cv, pic); G = { cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: b.w, h: b.h, s: Math.min(b.h * .86 / 120, b.w * .8 / 92) }; },
      step: function (dt) { if (!G) return false; o.to = wanted(); return K.spring(o, dt, 90, 17); },
      paint: function (s) {
        var shut = 31 * G.s, wide = G.w / 2 + G.h * .46 + 8, a = mix(shut, soon ? Math.min(wide, G.w * .43) : wide, o.x), top = Math.max(0, G.h / 2 - a / .92), flat = Math.max(0, a - G.h * .46), c = G.w / 2;
        // the picture is cut to the shape between the brackets: first a diamond, like the logo, then the whole picture
        pic.style.clipPath = a >= wide - 1 ? "" : "polygon(" + [[c - flat, top], [c + flat, top], [c + a, G.h / 2], [c + flat, G.h - top], [c - flat, G.h - top], [c - a, G.h / 2]].map(function (p) { return p[0].toFixed(1) + "px " + p[1].toFixed(1) + "px"; }).join(",") + ")";
        var gap = a + 4 * G.s, turn = (1 - o.x) * .5, far = soon ? 1 : 1 - part(o.x, .86, 1); if (far <= 0) return;
        s.glass({ x: G.cx - gap + 35 * G.s, y: G.cy, z: 4 * G.s, s: G.s, R: K.euler(.1, -.12 - turn, 0) }, { x: G.cx + gap - 35 * G.s, y: G.cy, z: -4 * G.s, s: G.s, R: K.euler(-.1, .12 + turn, 0) }, [], null, far);
      }
    });
  });

  /* ---------- about: one key builds the example, week by week ---------- */
  var week = document.querySelector("[data-week]");
  if (week) (function () {
    var el = week.querySelector("input"), cv = week.querySelector("canvas"), mock = week.querySelector(".mock"), page = mock.querySelector(".mock__page"), url = mock.querySelector(".mock__url"), button = page.querySelector(".mock__b"), lines = [".mock__t", ".mock__p", "ul", ".mock__b"].map(function (q) { return page.querySelector(q); }), slots = Array.from(page.querySelectorAll("li"));
    var P = pinned(week, function () { st.w = 0; st.measure(); }), G = null, p = { x: +el.value, v: 0, to: +el.value }, spin = { x: 0, v: 0, to: 0 }, shown = +el.value, before = shown, REST = [0, .43, .68, 1];
    var DAYS = [1, 2, 3, 4].map(function (n) { return K.key(String(n), n < 4 ? K.COL.cobalt : K.COL.teal, n < 4 ? K.COL.ice : K.COL.night); }), ENTER = K.KINDS.enter, B = { x: 0, y: 0, t: 0, a: 0, flip: 0, r: 0 };
    DAYS.concat(ENTER).forEach(function (k) { K.legend(k.t); });
    function show(n) { if (n === shown) return; spin.to += n > shown ? 6.2832 : -6.2832; before = shown; shown = n; if (+el.value !== n) el.value = n; el.dispatchEvent(new Event("rtd:week")); }
    // from a to b in an arc
    function hop(a, b, u, up) { B.x = mix(a.x, b.x, ease(u)); B.y = mix(a.y, b.y, u * u * .5 + u * .5) - Math.sin(u * Math.PI) * up; B.t = Math.sin(u * Math.PI) * (b.x < a.x ? -.35 : .35); }
    function build(u) {
      var r = G.r, wd = r * ENTER.w, L = G.lines, i, T0 = .1, T = .082, start = function (l) { return { x: l.x + wd * .2, y: l.y + l.h / 2 }; }, end = function (l) { return { x: l.x + l.w + wd * 1.1, y: l.y + l.h / 2 }; };
      B.r = r; B.t = 0; B.flip = 0; B.a = part(u, .02, .05); var done = [0, 0, 0, 0], lead = 0;
      if (u < T0) hop({ x: L[0].x + L[0].w * .6, y: -r * 2 }, start(L[0]), part(u, .02, T0), 0);
      else if (u < T0 + 4 * T) {
        i = Math.min(3, Math.floor((u - T0) / T)); var v = (u - T0) / T - i; for (var k = 0; k < i; k++) done[k] = 1;
        if (v < .7) { var s0 = start(L[i]), s1 = end(L[i]), f = v / .7; B.x = mix(s0.x, s1.x, f); B.y = s0.y; B.t = Math.sin(f * Math.PI) * .12; done[i] = clamp((B.x - wd - L[i].x) / L[i].w, 0, 1); lead = B.x - wd; }
        else { done[i] = 1; if (i < 3) hop(end(L[i]), start(L[i + 1]), (v - .7) / .3, r * .8); else { var q = end(L[3]); B.x = q.x; B.y = q.y; } }
      } else {
        done = [1, 1, 1, 1]; var e = end(L[3]), b = { x: L[3].x + L[3].w / 2, y: L[3].y + L[3].h / 2 }, us = { x: G.url.x + wd * 1.1, y: G.url.y + G.url.h / 2 }, ue = { x: G.url.x + G.url.w - wd - 8, y: us.y };
        if (u < .5) { B.x = e.x; B.y = e.y; }
        else if (u < .57) { hop(e, b, part(u, .5, .57), r * 3.2); B.flip = ease(part(u, .5, .57)) * 6.2832; }
        else if (u < .6) { B.x = b.x; B.y = b.y; B.r = r * (1 - .1 * Math.sin(part(u, .57, .6) * Math.PI)); }
        else if (u < .65) hop(b, e, part(u, .6, .65), r * 1.2);
        else if (u < .75) { B.x = e.x; B.y = e.y; }
        else if (u < .82) { hop(e, us, part(u, .75, .82), r); B.flip = -ease(part(u, .75, .82)) * 6.2832; }
        else { var g = ease(part(u, .82, .95)); B.x = mix(us.x, ue.x, g); B.y = us.y; B.t = Math.sin(g * Math.PI) * .16; B.r = r * (1 - .14 * Math.sin(part(u, .95, 1) * Math.PI)); }
      }
      lines.forEach(function (l, k) { if (k !== 2) l.style.setProperty("--p", done[k]); }); slots.forEach(function (l, k) { l.style.setProperty("--p", done[2] >= 1 ? 1 : done[2] > 0 ? clamp((lead - G.slots[k].x) / G.slots[k].w, 0, 1) : 0); });
      url.style.setProperty("--p", u < .82 ? 0 : clamp((B.x - wd - G.url.x) / (G.url.w * .8), 0, 1));
      show(u < .16 ? 1 : u < .565 ? 2 : u < .83 ? 3 : 4);
      p.to = 1 + part(u, .1, .24) + part(u, .5, .57) + part(u, .75, .84);
    }
    var st = new K.Stage(cv, {
      host: week,
      size: function () {
        var r = box(cv, el), pc = wide.matches; G = { x: r.x, w: r.w, y: r.y + r.h / 2, k: 24, live: P.live(), r: pc ? 27 : 17, lines: lines.map(function (l) { return box(cv, l); }), slots: slots.map(function (l) { return box(cv, l); }), url: box(cv, url) };
        var b = box(mock, button); mock.style.setProperty("--bx", b.x + b.w / 2 + "px"); mock.style.setProperty("--by", b.y + b.h / 2 - G.url.h + "px");
        if (!G.live) lines.concat(slots, url).forEach(function (l) { l.style.removeProperty("--p"); });
      },
      step: function (dt) {
        if (!G) return false; var m = false;
        if (G.live) { m = P.follow(dt); build(P.x); } else { p.to = +el.value; show(+el.value); }
        if (K.reduced) { m = p.x !== p.to; p.x = p.to; spin.x = spin.to; return m; }
        m = K.spring(p, dt, 230, 21) || m; return K.spring(spin, dt, 90, 15) || m;
      },
      paint: function (s) {
        if (!G) return;
        var x = G.x + 26 + (G.w - 52) * (p.x - 1) / 3, left = Math.abs(spin.to - spin.x); s.shadow(x + 4, G.y + 5, 28, 28, .45, .3);
        s.key(x, G.y, G.k, K.mul(K.rz(clamp(-p.v * .035, -.4, .4)), K.rx(K.TILT + spin.x)), DAYS[(left > 3.1416 ? before : shown) - 1]);
        if (G.live && B.a > 0) { s.shadow(B.x + B.r * .16, B.y + B.r * .14, B.r * 1.5, B.r * 1.14, .45, .22 * B.a); s.key(B.x, B.y, B.r, K.mul(K.rz(-B.t), K.rx(K.TILT + B.flip)), ENTER, B.a); }
      }
    });
    el.addEventListener("input", function () { if (G && G.live) P.to(REST[el.value - 1]); K.wake(); });
  })();

  /* ---------- quote: the answers fall through the glass onto the message ---------- */
  var quote = document.querySelector("[data-quote]");
  if (quote) (function () {
    var cv = document.createElement("canvas"), gate = quote.querySelector(".quote__gate"), bubble = quote.querySelector(".bubble"), G = null, fly = [], gone = [], turn = { x: -.4, v: 0, to: 0 }, flex = { x: 0, v: 0, to: 0 }, DONE = K.hex("#132457"); // the ground is teal here, so a finished key is dark, like a picked answer
    cv.className = "stage"; cv.setAttribute("aria-hidden", "true"); quote.parentNode.appendChild(cv); K.prepare("glass", K.GLASS); ["?", "web", "app", "mobile", "pay", "ticket", "when"].forEach(K.legend);
    function name(i) { return i.name === "when" ? "when" : i.dataset.icon || "more"; }
    var st = new K.Stage(cv, {
      host: quote.parentNode,
      size: function () { var g = box(cv, gate), b = box(cv, bubble), r = clamp(b.w * .075, 24, 34), old = G && G.r; G = { gx: g.x + g.w / 2, gy: g.y + g.h / 2, s: g.h / 128, b: b, r: r }; if (pile) pile.fit(old ? r / old : 1); },
      step: function (dt) {
        if (!G) return false;
        var b = box(cv, bubble); if (Math.abs(b.y - G.b.y) > .5) { G.b = b; pile.still = 0; }
        turn.to = -.3 + clamp(1 - gate.getBoundingClientRect().top / innerHeight, 0, 1) * .75; var m = K.spring(turn, dt, 50, 10); m = K.spring(flex, dt, 170, 9) || m; m = pile.step(dt) || m;
        fly = fly.filter(function (f) {
          f.u += dt / 1.05; var u = f.u, top = G.gy - 40 * G.s, r = G.r;
          if (u < .52) { var a = ease(u / .52); f.x = mix(f.x0, G.gx, a); f.y = mix(f.y0, top, a) - Math.sin(a * Math.PI) * 60; f.r = mix(r * .5, r, Math.min(1, u / .16)); f.t = Math.sin(a * Math.PI) * .4; f.z = -46 * G.s; f.flip = 0; }
          else { var c = (u - .52) / .48; f.x = G.gx + Math.sin(c * Math.PI) * 5 * G.s; f.y = mix(top, G.gy + 58 * G.s, c * c * .4 + c * .6); f.z = mix(-46, 60, part(c, .1, .8)) * G.s; f.flip = ease(c) * 6.2832; f.t = 0; f.r = r; if (c > .5 && !f.ok) { f.ok = true; flex.v += 5; } }
          f.kind = { t: f.sign, w: 1, a: f.ok ? DONE : K.COL.hot, b: f.ok ? K.COL.teal : K.COL.night };
          if (u < 1) return true;
          pile.add({ x: f.x, y: f.y, r: r, kind: { t: f.sign, w: 1, a: DONE, b: K.COL.teal }, vx: (pile.b.length % 2 ? 1 : -1) * (40 + 50 * Math.random()), vy: 420, t: 0, yaw: .1, input: f.input }); quote.dispatchEvent(new Event("rtd:land")); return false;
        });
        gone = gone.filter(function (k) { k.a -= dt * 4; k.y -= dt * 160; return k.a > 0; });
        return m || fly.length > 0 || gone.length > 0;
      },
      paint: function (s) {
        if (!G) return;
        var draw = function (f) { var R = K.mul(K.rz(-f.t), K.rx(K.TILT + (f.flip || 0))); s.shadow(f.x + f.r * .16, f.y + f.r * .16, f.r * 1.1, f.r * 1.14, .4, .22); s.key(f.x, f.y, f.r, R, f.kind); }, zg = 14 * G.s, g = 1 + flex.x * .05;
        fly.forEach(function (f) { if (f.z <= zg) draw(f); });
        s.glass({ x: G.gx, y: G.gy, z: 5 * G.s, s: G.s * g, R: K.euler(.12, turn.x - flex.x * .16, 0) }, { x: G.gx, y: G.gy, z: -5 * G.s, s: G.s * g, R: K.euler(-.12, turn.x + flex.x * .16, 0) }, fly.filter(function (f) { return f.z <= zg; }), null);
        fly.forEach(function (f) { if (f.z > zg) draw(f); }); pile.paint(); gone.forEach(function (k) { s.key(k.x, k.y, k.r * (.5 + k.a * .5), k.R, k.kind, k.a); });
      }
    });
    st.ice = .6;
    var pile = new K.Pile(st, [], { floor: function () { return G.b.y; }, left: function () { return G.b.x; }, right: function () { return G.b.x + G.b.w; } });
    function drop(i) { fly = fly.filter(function (f) { return f.input !== i; }); pile.b = pile.b.filter(function (b) { if (b.input !== i) return true; gone.push({ x: b.x, y: b.y, r: b.r, R: b.R, kind: b.kind, a: 1 }); return false; }); pile.still = 0; }
    function toss(i) {
      if (!G) return; var c = box(cv, i.parentNode); if (i.name === "when") Array.from(quote.querySelectorAll('[name="when"]')).forEach(drop); else drop(i);
      if (!i.checked) return;
      if (K.reduced) { pile.add({ x: clamp(G.b.x + 40 + pile.b.length * G.r * 2.3, 0, G.b.x + G.b.w - G.r), y: G.b.y - G.r * 1.06, r: G.r, kind: { t: name(i), w: 1, a: DONE, b: K.COL.teal }, input: i }); return; }
      fly.push({ u: 0, x0: c.x + c.w / 2, y0: c.y + c.h / 2, x: 0, y: 0, z: -40, t: 0, r: G.r * .5, flip: 0, sign: name(i), input: i, kind: K.KINDS.ask });
    }
    quote.addEventListener("change", function (e) { if (e.target.name === "what" || e.target.name === "when") { toss(e.target); K.wake(); } });
    var send = quote.querySelector("[data-quote-link]"); if (send) send.addEventListener("pointerdown", function () { if (!K.reduced && G) pile.kick(G.b.x + G.b.w / 2, G.b.y + 40, 620); });
    setTimeout(function () { quote.querySelectorAll('[name="what"]:checked, [name="when"]:checked').forEach(function (i, k) { setTimeout(function () { toss(i); K.wake(); }, k * 260); }); }, 650); // what was picked on the page before
  })();
})();
