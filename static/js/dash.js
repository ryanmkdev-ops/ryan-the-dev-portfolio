/* What only the dashboard does. The theme button and the loading screen come from site.js, the 3D keys from stage.js. */
(function () {
  "use strict";
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* a question before something is deleted */
  var sure = document.querySelector(".sure");
  document.addEventListener("submit", function (e) {
    var f = e.target; if (!f.matches("form[data-confirm]")) return;
    e.preventDefault();
    if (!sure || !sure.showModal) { if (confirm(f.dataset.confirm)) f.submit(); return; }
    sure.querySelector("h2").textContent = f.dataset.confirm;
    sure.querySelector("p").textContent = f.dataset.text || "You can’t undo this.";
    sure.querySelector("[value=yes]").textContent = f.dataset.yes || "Delete";
    sure.returnValue = ""; sure.onclose = function () { if (sure.returnValue === "yes") f.submit(); };
    sure.showModal();
  });
  if (sure) sure.addEventListener("click", function (e) { if (e.target === sure) { var r = sure.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sure.close(); } });

  /* copy a link */
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    var html = b.innerHTML, timer = 0;
    b.addEventListener("click", function () {
      var ok = function () { b.textContent = "Copied"; clearTimeout(timer); timer = setTimeout(function () { b.innerHTML = html; }, 1600); }, no = function () { prompt("Copy this link:", b.dataset.copy); };
      if (navigator.clipboard) navigator.clipboard.writeText(b.dataset.copy).then(ok, no); else no();
    });
  });

  /* show a picture as soon as it is chosen */
  document.querySelectorAll("input[data-preview]").forEach(function (input) {
    input.addEventListener("change", function () {
      var img = input.closest(".upload").querySelector(".upload__pic");
      if (input.files && input.files[0] && img) { img.src = URL.createObjectURL(input.files[0]); img.hidden = false; }
    });
  });

  /* the chip of the page you are on is in view on a phone */
  var areas = document.querySelector(".areas"), here = areas && areas.querySelector("[aria-current]");
  if (here) areas.scrollLeft = here.offsetLeft - (areas.clientWidth - here.offsetWidth) / 2;

  /* visitors: point at a day and a glass panel shows it; a click (or a tap) keeps it there, the arrow keys walk through the days */
  var box = document.querySelector("[data-days]");
  if (box) (function () {
    var plot = box.querySelector(".days__plot"), card = box.querySelector(".days__card"), days = Array.from(box.querySelectorAll(".days__bars li")), last = days.length - 1;
    var num = card.querySelector("b"), word = card.querySelector(".days__n span"), date = card.querySelector(".days__date"), more = card.querySelectorAll(".days__more span");
    var at = -1, kept = -1, key = last, shown = 0, tick = 0;
    function s(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }
    function views(d) { return s(+d.dataset.views, "page view"); }
    function against(d) { if (d.dataset.before === undefined) return ""; var n = +d.dataset.before; return n ? Math.abs(n) + (n > 0 ? " more" : " fewer") + " than the day before" : "Same as the day before"; }
    function say(i) { var d = days[i]; box.setAttribute("aria-valuenow", i + 1); box.setAttribute("aria-valuetext", [d.dataset.date + ": " + s(+d.dataset.visitors, "visitor"), views(d), against(d)].filter(Boolean).join(", ")); }
    // the number runs to its new value instead of jumping
    function count(to) {
      cancelAnimationFrame(tick); var from = shown, t0 = performance.now(); if (reduced || from === to) { shown = to; num.textContent = to; return; }
      (function step(now) { var p = Math.min(1, Math.max(0, now - t0) / 240); shown = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))); num.textContent = shown; if (p < 1) tick = requestAnimationFrame(step); })(t0);
    }
    function place(i) {
      // beside the bar, over its neighbours: right of it in the first half, left of it in the second
      var W = plot.clientWidth, H = plot.clientHeight, slot = W / days.length, x = slot * (i + .5), w = card.offsetWidth, h = card.offsetHeight, away = Math.min(24, slot * .68) / 2 + 10;
      var left = x < W / 2 ? x + away : x - away - w, bar = days[i].querySelector("i").offsetHeight;
      card.style.setProperty("--x", Math.max(0, Math.min(W - w, left)).toFixed(1) + "px");
      card.style.setProperty("--top", Math.max(0, Math.min(H - h - 14, H - bar - 14)).toFixed(1) + "px");
    }
    function show(i) {
      if (i === at) return; var d = days[i], first = at < 0;
      if (!first) days[at].classList.remove("is-on"); at = i; d.classList.add("is-on");
      var n = +d.dataset.visitors; if (first) shown = n; count(n); word.textContent = n === 1 ? "visitor" : "visitors"; date.textContent = d.dataset.date; more[0].textContent = views(d); more[1].textContent = against(d);
      if (first) card.classList.add("is-first"); place(i); if (first) { card.offsetWidth; card.classList.remove("is-first"); }
      box.classList.add("is-live");
    }
    function hide() { if (at < 0) return; days[at].classList.remove("is-on"); box.classList.remove("is-live"); at = -1; }
    function rest() { if (kept >= 0) show(kept); else hide(); }
    function hit(i) { var d = days[i]; d.classList.remove("is-hit"); d.offsetWidth; d.classList.add("is-hit"); }
    function keep(i) { kept = key = i; show(i); say(i); }
    function under(e) { var r = plot.getBoundingClientRect(); return Math.max(0, Math.min(last, Math.floor((e.clientX - r.left) / r.width * days.length))); }
    days.forEach(function (d) { d.addEventListener("animationend", function () { d.classList.remove("is-hit"); }); });

    box.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") show(under(e)); else if (e.buttons) keep(under(e)); });
    box.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") rest(); });
    box.addEventListener("click", function (e) { var i = under(e); hit(i); if (kept === i && e.detail && matchMedia("(hover: hover)").matches) kept = -1; else keep(i); });
    document.addEventListener("pointerdown", function (e) { if (!box.contains(e.target)) { kept = -1; hide(); } });
    box.addEventListener("focus", function () { if (box.matches(":focus-visible")) keep(key); });
    box.addEventListener("blur", function () { kept = -1; hide(); });
    box.addEventListener("keydown", function (e) {
      var to = { ArrowLeft: key - 1, ArrowDown: key - 1, ArrowRight: key + 1, ArrowUp: key + 1, PageDown: key - 7, PageUp: key + 7, Home: 0, End: last }[e.key];
      if (e.key === "Escape") { kept = -1; hide(); return; }
      if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); keep(Math.max(0, Math.min(last, to)));
    });
    addEventListener("resize", function () { if (at >= 0) place(at); });
    say(last);
  })();
})();
