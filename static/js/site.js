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
    var finish = function () { setTimeout(done, Math.max(0, 900 - (performance.now() - t0))); };
    if (document.readyState === "complete") finish(); else window.addEventListener("load", finish);
    setTimeout(done, 1400);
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
  function startSplit() {
    if (splitDone) return; splitDone = true;
    document.querySelectorAll(".split").forEach(function (el) {
      if (!reduced) {
        var words = el.textContent.trim().split(/\s+/);
        el.setAttribute("aria-label", el.textContent.trim());
        el.innerHTML = words.map(function (w, i) {
          return '<span class="w" aria-hidden="true"><span style="--i:' + i + '">' + w + "</span></span>";
        }).join(" ");
      }
      requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("is-in"); }); });
    });
  }

  /* reveal on scroll, staggered per group */
  var items = document.querySelectorAll(".reveal, .step");
  if ("IntersectionObserver" in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      var batch = entries.filter(function (e) { return e.isIntersecting; });
      batch.forEach(function (e, i) {
        e.target.style.setProperty("--d", i * 90);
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

  /* contact tabs */
  var tabs = document.querySelectorAll("[data-tab]");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabs.forEach(function (b) { b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== btn.getAttribute("data-tab"); });
    });
  });
})();
