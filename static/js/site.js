(function () {
  "use strict";
  var doc = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* theme */
  var themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) themeBtn.addEventListener("click", function () {
    var next = doc.getAttribute("data-theme") === "dark" ? "light" : "dark";
    doc.setAttribute("data-theme", next);
    try { localStorage.setItem("theme", next); } catch (e) {}
    document.dispatchEvent(new Event("rtd:theme"));
  });

  /* contact tabs */
  var tabs = document.querySelectorAll("[data-tab]");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabs.forEach(function (b) { b.setAttribute("aria-selected", b === btn ? "true" : "false"); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== btn.getAttribute("data-tab"); });
    });
  });

  /* week by week: the example site grows with the slider */
  var week = document.querySelector("[data-week]");
  if (week) {
    var range = week.querySelector("input"), notes = week.querySelectorAll("[data-note]");
    var turn = function () { week.setAttribute("data-at", range.value); range.setAttribute("aria-valuetext", range.dataset.word + " " + range.value); notes.forEach(function (n) { n.classList.toggle("is-on", n.dataset.note === range.value); }); };
    range.addEventListener("input", turn); range.addEventListener("rtd:week", turn); turn();
  }

  /* quote builder: the answers write the WhatsApp message */
  var q = document.querySelector("[data-quote]");
  if (q) {
    var T = q.dataset, msg = q.querySelector("[data-quote-msg]"), wa = q.querySelector("[data-quote-link]"), form = q.querySelector("[data-quote-form]");
    // the message is typed out; the link always has the full text straight away
    var full = msg.textContent, timer = 0;
    var say = function (text) {
      if (text === full) return; full = text; clearInterval(timer);
      if (reduced) { msg.textContent = text; return; }
      var old = msg.textContent, n = 0; while (n < old.length && old[n] === text[n]) n++;
      var each = Math.max(1, Math.ceil((text.length - n) / 34)); msg.textContent = text.slice(0, n);
      timer = setInterval(function () { n = Math.min(text.length, n + each); msg.textContent = text.slice(0, n); if (n >= text.length) clearInterval(timer); }, 20);
    };
    var write = function () {
      var what = Array.from(q.querySelectorAll('[name="what"]:checked')).map(function (i) { return i.value.toLowerCase(); });
      var when = q.querySelector('[name="when"]:checked'), who = q.elements.who.value.trim();
      var text = T.hello + " " + (who ? T.iam + " " + who + ". " : "");
      var rest = what.length ? T.need + " " + what.join(", ") + "." : T.start;
      text += who || doc.lang !== "fr" ? rest : rest.charAt(0).toLowerCase() + rest.slice(1); // "Bonjour Ryan, j’ai besoin…"
      if (when) text += " " + T.timing + " " + when.value.toLowerCase() + ".";
      say(text);
      if (wa) wa.href = "https://wa.me/" + T.wa + "?text=" + encodeURIComponent(text);
    };
    q.addEventListener("input", write);
    form.addEventListener("click", function () { var to = document.querySelector('[name="m-subject"]'), what = q.querySelectorAll('[name="what"]:checked'); if (to && !to.value) to.value = Array.from(what).map(function (i) { return i.value; }).join(", "); });
    q.addEventListener("submit", function (e) { e.preventDefault(); if (wa) wa.click(); });
    write();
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
