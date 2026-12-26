/* Home page: the glass logo around the portrait, and the machine that turns problems into finished work. */
(function () {
  "use strict";
  var K = window.RTD; if (!K || !K.gl) return;
  var clamp = K.clamp, mix = K.mix, wide = matchMedia("(min-width: 1080px)");
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function part(u, a, b) { return clamp((u - a) / (b - a), 0, 1); }

  /* ---------- hero ---------- */
  var hero = document.querySelector("[data-hero]");
  if (hero) (function () {
    var img = hero.querySelector(".hero__man"), cv = hero.querySelector("canvas"), edge = hero.querySelector("[data-edge]"), side = hero.querySelector(".hero__side"), box = {}, tex = null, pile = null, laid = null, born = 0;
    var open = { x: 0, v: 0, to: 0 }, yaw = { x: .9, v: 0, to: 0 }, pit = { x: 0, v: 0, to: 0 }, A = {}, B = {}, aim = { x: 0, y: 0 };
    var st = new K.Stage(cv, {
      host: hero, dpr: 2,
      size: function (w, h) {
        var c = cv.getBoundingClientRect(), r = img.getBoundingClientRect(), pc = wide.matches; box = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
        box.floor = edge ? edge.getBoundingClientRect().top - c.top : h;
        var vis = Math.min(box.floor, h) - box.y, cx = box.x + box.w * .5;
        // as tall as the visible part of the portrait, but the two halves must fit side by side without touching
        box.s = Math.min(vis * (pc ? .86 : .88) / 120, (w - 20) / 2 / (pc ? 50 : 66.5));
        if (pc) { // stay clear of the words beside him: the glass is widest at its elbows and narrows below them
          var sr = side.getBoundingClientRect(), below = clamp((sr.top - c.top - box.y - vis * .53) * .8, 0, 90); box.s = Math.min(box.s, (sr.left - c.left - w / 2 + below - 18) / 66);
        }
        box.cx = cx; box.cy = box.y + vis * (pc ? .53 : .5);
        box.off = Math.min((pc ? 21 : 26) * box.s, w / 2 - 10 - 45.5 * box.s);
        // turning the glass moves the place where it goes behind him; that only looks right while its corners stand clear of his arms
        box.sway = pc ? clamp((box.off + 45.5 * box.s - box.w * .43) / 90, 0, 1) : 0;
        if (laid && (laid.pc !== pc || Math.abs(laid.w - w) > 24)) lay(true); else if (pile) pile.fit(1);
      },
      step: function (dt, now) {
        if (!tex) return false;
        if (!born) born = now;
        if (K.reduced) { open.x = open.to = 1; yaw.x = yaw.to = -.06; pit.x = pit.to = -.12; }
        else if (now - born > 420) open.to = 1;
        var y = scrollY / (innerHeight || 1); yaw.to = (-.06 + aim.x * .2 + y * .2) * box.sway; pit.to = -.12 - aim.y * .1 * box.sway;
        var m = now - born < 500; m = K.spring(open, dt, 46, wide.matches ? 8.5 : 13) || m; m = K.spring(yaw, dt, 50, wide.matches ? 10 : 14) || m; m = K.spring(pit, dt, 50, 10) || m;
        return (pile && pile.step(dt)) || m;
      },
      paint: function (s) {
        var o = open.x, sc = mix(box.s * .62, box.s, o), off = box.off * o, lift = -5 * sc * o;
        // both brackets lean back like a hoop around him: behind his head at the top, in front of his arms at the bottom
        A.x = box.cx - off; A.y = B.y = wide.matches ? mix(box.y + box.h * .3, box.cy, o) : box.cy; A.z = 5 * sc * (1 - o) + lift; A.s = B.s = sc; A.R = K.euler(mix(.07, -.42, o) + pit.x, yaw.x - .1 * o, .05 * o);
        B.x = box.cx + off; B.z = -5 * sc * (1 - o) + lift; B.R = K.euler(mix(-.07, -.42, o) + pit.x, yaw.x + .1 * o, -.03 * o);
        if (pile) pile.paint();
        s.glass(A, B, pile ? pile.b : [], { tex: tex, x: box.x, y: box.y, w: box.w, h: box.h });
      }
    });
    // the keys at his feet: dropped in when the page opens, simply put in place when the window changes size
    function lay(still) {
      var pc = wide.matches, u = pc ? clamp(st.w / 1440, .8, 1.3) : clamp(st.w / 390, .85, 1.7), list = pc ? [["esc", 44, .83], ["mark", 38, .935], ["brace", 33, .7], ["enter", 38, .085], ["slash", 31, .2]] : [["esc", 25, .84], ["mark", 23, .1], ["enter", 20, .3]];
      pile = new K.Pile(st, list.map(function (l, i) { var r = l[1] * u; return { kind: K.KINDS[l[0]], r: r, x: st.w * l[2], y: still ? box.floor - r * 1.06 : -r * 2, t: still ? 0 : (i % 3 - 1) * .6, flip: still ? 0 : (i % 2 ? 5 : -5), vx: still ? 0 : (i % 2 ? 50 : -40), z: 30, wait: still ? 0 : .55 + i * .13 }; }), { floor: function () { return box.floor; }, reach: 500 });
      laid = { pc: pc, w: st.w };
      if (still) for (var i = 0; i < 60; i++) pile.step(.016);
    }
    function ready() {
      try { tex = K.texture(img); } catch (e) { return; }
      lay(K.reduced); hero.classList.add("is-live"); st.dirty = true; K.wake();
    }
    if (img.complete && img.naturalWidth) ready(); else img.addEventListener("load", ready, { once: true });
    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || K.reduced) return;
      var r = cv.getBoundingClientRect(); aim.x = (e.clientX - r.left) / r.width * 2 - 1; aim.y = (e.clientY - r.top) / r.height * 2 - 1; if (pile) pile.point(e.clientX - r.left, e.clientY - r.top); K.wake();
    });
    hero.addEventListener("pointerdown", function (e) { if (!pile || K.reduced) return; var r = cv.getBoundingClientRect(); pile.kick(e.clientX - r.left, e.clientY - r.top + 20, 760); });
  })();

  /* ---------- the machine: a problem drops in, the answer comes out as Enter ---------- */
  var mill = document.querySelector("[data-mill]");
  if (mill) (function () {
    var pin = mill.querySelector(".mill__pin"), cv = pin.querySelector("canvas"), slips = Array.from(pin.querySelectorAll(".mill__slips li")), rows = Array.from(pin.querySelectorAll(".mill__rows li")), mess = pin.querySelector(".mill__mess"), gate = pin.querySelector(".mill__gate");
    var n = Math.min(slips.length, rows.length), P = { x: 0 }, goal = 0, G = null, keys = [], turn = { x: 0, v: 0, to: 0 }, flex = { x: 0, v: 0, to: 0 }, done = [];
    var small = matchMedia("(max-height: 599px)");
    function live() { return !K.reduced && !small.matches; }
    function mode() { mill.classList.toggle("is-live", live()); mill.style.setProperty("--n", n); }
    mode(); small.addEventListener("change", mode);
    // what is printed on each problem key, by service
    var SIGN = { web: "?", app: "#", mobile: "A", pay: "$", ticket: "2", more: "F5" }, FIX = K.KINDS.enter;
    Object.keys(SIGN).forEach(function (k) { K.legend(SIGN[k]); }); K.legend(FIX.t);
    var JIT = [[.02, .0, -3], [.0, .1, 2], [-.02, .02, 1.5], [.03, -.06, -2], [.0, .04, -1.5], [.02, -.03, 2.5]];
    var st = new K.Stage(cv, {
      host: mill,
      size: function (w, h) {
        if (!live()) { G = null; return; }
        var c = cv.getBoundingClientRect(), rel = function (el) { var r = el.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; };
        var m = rel(mess), g = rel(gate), pc = wide.matches, tight = !pc && w < 700 && h < 800, cols = tight ? 1 : m.w > 640 && !pc ? 3 : pc && m.w < 480 ? 1 : 2, lines = Math.ceil(n / cols), r = pc ? clamp(w * .024, 24, 38) : tight ? clamp(m.h / 13, 10, 15) : clamp(Math.min(w, h * 1.4) * .045, 15, 34);
        G = { r: r, gx: g.x + g.w / 2, gy: g.y + g.h / 2, s: Math.min(g.h / 122, g.w / 96), rows: rows.map(rel), at: [] };
        for (var i = 0; i < n; i++) {
          var cw = m.w / cols, lh = m.h / lines, j = JIT[i % 6], x = m.x + cw * (i % cols + j[0]) + r + 2 + (tight ? [0, 26, 8, 40, 14, 4][i % 6] : cols < 2 ? (i % 2) * m.w * .24 + 8 : 0), y = m.y + lh * (Math.floor(i / cols) + .5 + j[1] + (tight ? 0 : i % cols % 2 ? .14 : -.06));
          G.at.push({ x: x, y: y }); slips[i].style.width = tight ? "" : Math.min(cw * (cols < 2 ? .74 : 1) - 2 * r - 16, 250) + "px"; slips[i].dataset.t = "translate(" + (x + r + 8) + "px," + y + "px) translateY(-50%) rotate(" + j[2] * (tight ? .45 : 1) + "deg)"; slips[i].style.transform = slips[i].dataset.t;
          if (!keys[i]) keys[i] = { x: x, y: y, z: -40, r: r, t: 0, ask: K.key(SIGN[slips[i].dataset.icon] || "?", K.COL.hot, K.COL.night) };
        }
      },
      step: function (dt) {
        if (!G) return false;
        var r0 = mill.getBoundingClientRect(), span = r0.height - innerHeight; goal = clamp(-r0.top / (span || 1), 0, 1);
        var was = P.x; P.x += (goal - P.x) * (1 - Math.exp(-dt * 11)); if (Math.abs(goal - P.x) < .0004) P.x = goal;
        turn.to = P.x * 1.1 - .42; var m = K.spring(turn, dt, 60, 11); m = K.spring(flex, dt, 170, 9) || m; return m || was !== P.x;
      },
      paint: function (s) {
        if (!G) return;
        var hop = .115, len = .36, zg = 14 * G.s;
        keys.forEach(function (b, i) {
          var u = clamp((P.x - .05 - i * hop) / len, 0, 1), at = G.at[i], row = G.rows[i], r = G.r, end = Math.min(r, row.h * .33), y1 = row.y + row.h / 2, left = row.x + end * FIX.w, right = row.x + row.w - end * FIX.w;
          var top = { x: G.gx, y: G.gy - 34 * G.s };
          if (u < .3) { var a = ease(u / .3); b.x = mix(at.x, top.x, a); b.y = mix(at.y, top.y, a) - Math.sin(a * Math.PI) * 34; b.z = -46 * G.s; b.r = r; }
          else if (u < .48) { var c = part(u, .3, .48); b.x = G.gx + Math.sin(c * Math.PI) * 5 * G.s; b.y = mix(top.y, G.gy + 38 * G.s, c); b.z = mix(-46, 60, c) * G.s; b.r = r * (1 + .18 * Math.sin(c * Math.PI)); }
          else if (u < .66) { var e = part(u, .48, .66), q = e * e * .55 + e * .45; b.x = mix(G.gx, left, 1 - Math.pow(1 - e, 2)); b.y = mix(G.gy + 38 * G.s, y1, q) - Math.sin(e * Math.PI) * 26; b.z = 60 * G.s; b.r = mix(r, end, e); }
          else { var f = ease(part(u, .66, 1)); b.x = mix(left, right, f); b.y = y1; b.z = 60 * G.s; b.r = end; }
          // it turns over once inside the glass, and when the top comes back into view it is a different key
          var lie = [-.34, .2, .3, -.22, .16, -.3][i % 6], turnover = ease(part(u, .3, .54)) * Math.PI * 2, fixed = turnover > Math.PI, slide = part(u, .66, .94);
          b.t = u < .3 ? lie * (1 - ease(u / .3)) + Math.sin(u / .3 * Math.PI) * .3 : u < .66 ? Math.sin(part(u, .48, .66) * Math.PI) * -.3 : Math.sin(slide * Math.PI) * .2;
          b.kind = fixed ? FIX : b.ask; b.R = K.mul(K.rz(-b.t), K.mul(K.rx(K.TILT + turnover), K.ry([.2, -.24, .3, -.16, .22, -.2][i % 6] * (1 - part(u, .1, .3)))));
          if (fixed !== !!done[i]) { done[i] = fixed; flex.v += fixed ? 5 : -3; }
          b.r *= 1 - .16 * Math.sin(part(u, .93, 1) * Math.PI); // the last little push, like pressing Enter
          slips[i].style.opacity = 1 - part(u, 0, .1); slips[i].style.transform = slips[i].dataset.t + " scale(" + (1 - .3 * part(u, 0, .1)) + ")";
          rows[i].style.setProperty("--p", u < .66 ? 0 : u > .995 ? 1 : clamp((b.x - b.r * FIX.w * 1.04 - row.x) / row.w, 0, 1)); rows[i].classList.toggle("is-in", u > .9);
        });
        var draw = function (b) { if (b.y > -60) { s.shadow(b.x + b.r * .18, b.y + b.r * .2, b.r * (b.kind.w + .1), b.r * 1.14, .4, .24); s.key(b.x, b.y, b.r, b.R, b.kind); } };
        keys.forEach(function (b) { if (b.z <= zg) draw(b); });
        var g = 1 + flex.x * .05, a = { x: G.gx, y: G.gy, z: 5 * G.s, s: G.s * g, R: K.euler(.12, turn.x - flex.x * .16, 0) }, b2 = { x: G.gx, y: G.gy, z: -5 * G.s, s: G.s * g, R: K.euler(-.12, turn.x + flex.x * .16, 0) };
        s.glass(a, b2, keys.filter(function (b) { return b.z <= zg && Math.abs(b.y - G.gy) < 90 * G.s; }), null);
        keys.forEach(function (b) { if (b.z > zg) draw(b); });
      }
    });
    st.ice = 1; // brighter glass, because the ground here is blue already
    small.addEventListener("change", function () { st.w = 0; st.measure(); });
  })();
})();
