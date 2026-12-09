(function () {
  "use strict";
  var doc = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* loader: shown once per browser session, never longer than ~1.4s */
  function done() {
    doc.classList.add("is-loaded");
    try { sessionStorage.setItem("rtd-loaded", "1"); } catch (e) {}
    startSplit();
  }
  if (doc.classList.contains("no-loader")) done();
  else {
    var t0 = performance.now();
    var finish = function () { setTimeout(done, Math.max(0, 550 - (performance.now() - t0))); };
    if (document.readyState === "complete") finish(); else window.addEventListener("load", finish);
    setTimeout(done, 1000);
  }

  /* theme */
  var themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var next = doc.getAttribute("data-theme") === "dark" ? "light" : "dark";
    doc.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) {}
    document.dispatchEvent(new CustomEvent("themechange", { detail: next }));
  });

  /* mobile menu */
  var menuBtn = document.querySelector(".menu-toggle");
  if (menuBtn) menuBtn.addEventListener("click", function () {
    var open = document.body.classList.toggle("menu-open");
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });

  /* header border on scroll */
  var onScrollHeader = function () { document.body.classList.toggle("is-scrolled", window.scrollY > 8); };
  window.addEventListener("scroll", onScrollHeader, { passive: true });
  onScrollHeader();

  /* headline word reveal */
  var splitDone = false;
  function splitWords(el) {
    if (reduced) return;
    var text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.innerHTML = text.split(/\s+/).map(function (w, i) {
      return '<span class="w" aria-hidden="true"><span style="--i:' + i + '">' + w + "</span></span>";
    }).join(" ");
  }
  var headIO = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); headIO.unobserve(e.target); } });
  }, { threshold: 0.4 }) : null;
  function startSplit() {
    if (splitDone) return; splitDone = true;
    var hero = document.querySelector(".hero");
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (hero) hero.classList.add("is-in"); }); });
    document.querySelectorAll(".split").forEach(function (el) {
      splitWords(el);
      if (el.classList.contains("split--scroll") && headIO && !reduced) headIO.observe(el);
      else requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("is-in"); }); });
    });
  }

  /* reveal on scroll, staggered per group */
  var items = document.querySelectorAll(".reveal, .step");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        e.target.style.setProperty("--d", i * 70);
        e.target.classList.add("is-in");
        io.unobserve(e.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else items.forEach(function (el) { el.classList.add("is-in"); });

  /* swinging logo tile: damped pendulum, push it with the pointer */
  var swing = document.querySelector("[data-swing]");
  if (swing && !reduced) {
    var angle = 0.55, vel = 0, dragging = false, last = performance.now(), originX = 0, originY = 0;
    var tick = function (now) {
      var dt = Math.min(0.033, (now - last) / 1000); last = now;
      if (!dragging) {
        vel += -9.5 * Math.sin(angle) * dt * 2.2;
        vel *= Math.pow(0.55, dt);
        angle += vel * dt * 2.2;
      }
      swing.style.transform = "rotate(" + angle + "rad)";
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    var tile = swing.querySelector(".swing__tile");
    tile.addEventListener("pointerenter", function (e) { if (!dragging) vel += (e.movementX || 4) > 0 ? 1.6 : -1.6; });
    tile.addEventListener("pointerdown", function (e) {
      dragging = true; tile.setPointerCapture(e.pointerId); swing.style.cursor = "grabbing";
      var r = swing.getBoundingClientRect(); originX = r.left + r.width / 2; originY = r.top;
    });
    tile.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var a = Math.atan2(originX - e.clientX, e.clientY - originY);
      a = Math.max(-1.2, Math.min(1.2, a));
      vel = (a - angle) * 20; angle = a;
    });
    var release = function () { dragging = false; swing.style.cursor = ""; vel = Math.max(-3, Math.min(3, vel / 6)); };
    tile.addEventListener("pointerup", release);
    tile.addEventListener("pointercancel", release);
  }

  /* scroll-scrubbed assembly: exploded setup comes together */
  var asm = document.querySelector("[data-assemble]");
  if (asm) {
    var exploded = asm.querySelector(".assemble__img--exploded");
    var built = asm.querySelector(".assemble__img--built");
    var lines = asm.querySelectorAll(".assemble__line");
    var bar = asm.querySelector(".assemble__progress span");
    var ticking = false, current = -1;
    var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
    var render = function () {
      ticking = false;
      var r = asm.getBoundingClientRect();
      var total = r.height - window.innerHeight;
      var p = clamp(-r.top / total);
      var mix = clamp((p - 0.25) / 0.5);              // crossfade between 25% and 75%
      var ease = mix * mix * (3 - 2 * mix);
      if (!reduced) {
        exploded.style.transform = "scale(" + (1.12 - 0.1 * p) + ")";
        built.style.transform = "scale(" + (1.06 - 0.06 * ease) + ")";
      }
      exploded.style.opacity = 1 - ease;
      built.style.opacity = ease;
      bar.style.transform = "scaleX(" + p + ")";
      var idx = p < 0.33 ? 0 : p < 0.7 ? 1 : 2;
      if (idx !== current) {
        current = idx;
        lines.forEach(function (l, i) { l.classList.toggle("is-active", i === idx); });
      }
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(render); } }, { passive: true });
    window.addEventListener("resize", render);
    render();
  }

  var finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* one scroll loop for: progress bar, marquee speed, card image parallax, footer wordmark */
  var bar = document.querySelector(".progress span");
  var marquee = document.querySelector("[data-marquee]");
  var shots = document.querySelectorAll(".pcard__shot img");
  var word = document.querySelector("[data-wordmark]");
  var lastY = window.scrollY, mx = 0, boost = 0, loopOn = false, mqHold = false;
  if (marquee) { marquee.parentElement.addEventListener('pointerenter', function () { mqHold = true; }); marquee.parentElement.addEventListener('pointerleave', function () { mqHold = false; }); }
  function frame() {
    var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
    var dy = y - lastY; lastY = y;
    if (bar) bar.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
    if (marquee && !reduced) {
      boost += (Math.min(40, Math.abs(dy)) * 0.18 - boost) * 0.08;
      if (!mqHold) mx -= 0.6 + boost;
      var half = marquee.scrollWidth / 2;
      if (half) { mx = mx % half; if (mx > 0) mx -= half; }
      marquee.style.transform = "translate3d(" + mx + "px,0,0) skewX(" + (-Math.max(-4, Math.min(4, dy * 0.15))) + "deg)";
    }
    if (!reduced) shots.forEach(function (img) {
      var r = img.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      var c = (r.top + r.height / 2) / innerHeight - 0.5;
      img.style.setProperty("--iy", (c * -24).toFixed(1) + "px");
    });
    if (word) {
      var wr = word.getBoundingClientRect();
      var wp = Math.max(0, Math.min(1, (innerHeight - wr.top) / (wr.height + innerHeight * 0.35)));
      word.style.setProperty("--wp", reduced ? 1 : wp.toFixed(3));
      word.style.setProperty("--fill", (wp * 100).toFixed(1) + "%");
    }
    requestAnimationFrame(frame);
  }
  if (!loopOn) { loopOn = true; requestAnimationFrame(frame); }

  /* count-up for numeric stats (2 → "2", "24h" → counts 0..24 then "h") */
  var counters = document.querySelectorAll("[data-countup]");
  if (counters.length && "IntersectionObserver" in window && !reduced) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        var el = e.target, raw = el.textContent.trim(), m = raw.match(/^(\d+)(.*)$/);
        if (!m) return;
        var to = parseInt(m[1], 10), suffix = m[2], t0 = performance.now(), dur = 1200;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - p, 4);
          el.textContent = Math.round(to * ease) + suffix;
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { cio.observe(c); });
  }

  if (finePointer && !reduced) {
    /* magnetic primary buttons */
    document.querySelectorAll(".btn--primary, .btn--light, .nav__cta").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty("--mx", ((e.clientX - r.left - r.width / 2) * 0.12).toFixed(1) + "px");
        b.style.setProperty("--my", ((e.clientY - r.top - r.height / 2) * 0.18).toFixed(1) + "px");
      });
      b.addEventListener("pointerleave", function () { b.style.setProperty("--mx", "0px"); b.style.setProperty("--my", "0px"); });
    });

    /* hero depth: panel and badge drift against the pointer */
    var visual = document.querySelector("[data-parallax]");
    var heroEl = document.querySelector(".hero");
    if (visual && heroEl) heroEl.addEventListener("pointermove", function (e) {
      visual.style.setProperty("--px", ((e.clientX / innerWidth) - 0.5).toFixed(3));
      visual.style.setProperty("--py", ((e.clientY / innerHeight) - 0.5).toFixed(3));
    });

    /* project cards tilt toward the pointer, with a soft light following it */
    document.querySelectorAll(".pcard").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        card.style.setProperty("--ry", ((x - 0.5) * 3).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((0.5 - y) * 2.5).toFixed(2) + "deg");
        card.style.setProperty("--gx", (x * 100).toFixed(1) + "%");
        card.style.setProperty("--gy", (y * 100).toFixed(1) + "%");
      });
      card.addEventListener("pointerleave", function () { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });
    });
  }

  /* contact tabs */
  var tabs = document.querySelectorAll("[data-tab]");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabs.forEach(function (b) { b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== btn.getAttribute("data-tab"); });
    });
  });
})();
