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
  var items = document.querySelectorAll("[data-reveal]");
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

  /* contact tabs */
  var tabs = document.querySelectorAll("[data-tab]");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabs.forEach(function (b) { b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== btn.getAttribute("data-tab"); });
    });
  });
})();

/* case studies and project rows (v5) */
(function () {
  "use strict";
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // long screenshots: the hover scroll lasts longer for a longer page (about 1.6 s per screen)
  document.querySelectorAll(".browser__img--scroll").forEach(function (img) {
    function set() {
      var frame = img.getBoundingClientRect(), ratio = img.naturalHeight / img.naturalWidth;
      var screens = (ratio * frame.width) / Math.max(1, frame.height);
      img.style.setProperty("--scroll-dur", Math.min(12, Math.max(2.5, screens * 1.6)).toFixed(1) + "s");
    }
    if (img.complete) set(); else img.addEventListener("load", set);
  });

  // the side menu marks the part being read
  var links = {};
  document.querySelectorAll(".case-nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
  var secs = document.querySelectorAll("[data-spy]");
  if (secs.length && "IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        Object.keys(links).forEach(function (k) { links[k].classList.toggle("is-current", k === e.target.id); });
      });
    }, { rootMargin: "-35% 0px -55% 0px" });
    secs.forEach(function (s) { spy.observe(s); });
  }

  // how it works: steps light up one after another, the line grows with them
  var flow = document.querySelector("[data-flow]");
  if (flow) {
    var steps = flow.querySelectorAll(".flow__step");
    var lightAll = function () { steps.forEach(function (s) { s.classList.add("is-lit"); }); flow.style.setProperty("--flow", 1); };
    if (reduced || !("IntersectionObserver" in window)) lightAll();
    else {
      var fio = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        fio.disconnect();
        steps.forEach(function (s, i) {
          setTimeout(function () {
            s.classList.add("is-lit");
            flow.style.setProperty("--flow", steps.length > 1 ? i / (steps.length - 1) : 1);
          }, 180 + i * 420);
        });
      }, { threshold: 0.45 });
      fio.observe(flow);
    }
  }
})();
