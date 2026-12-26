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

  /* loading screen: opens as soon as the fonts and the portrait are here (the time limit is in base.html) */
  if (doc.classList.contains("is-loading") && window.rtdOpen) (function () {
    var man = document.querySelector(".hero__man, .me__man");
    Promise.all([document.fonts && document.fonts.ready, man && man.decode ? man.decode().catch(function () {}) : 0, new Promise(function (ok) { setTimeout(ok, 900); })]).then(window.rtdOpen, window.rtdOpen);
  })();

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

  /* a quote request ends on a full screen: it went through, or it did not and here is what to do */
  var res = document.querySelector("[data-result]");
  if (res && res.showModal && window.fetch) (function () {
    var last = null, waLink = document.querySelector("[data-quote-link]"), R = res.dataset;
    function show(state, how, who) {
      var name = who && who.name && who.name.length < 41 ? ", " + who.name : "";
      res.querySelectorAll("[data-state]").forEach(function (s) {
        s.hidden = s.dataset.state !== state; if (s.hidden) return;
        var h = s.querySelector("h2"), p = s.querySelector("p"), words = p.dataset[how];
        if (h.dataset.text) h.textContent = h.dataset.text.replace("{name}", function () { return name; });
        if (words) p.textContent = words.replace("{email}", function () { return who ? who.email : ""; });
        s.querySelectorAll("[data-for]").forEach(function (a) { a.hidden = a.dataset.for !== (how === "wa" ? "wa" : "form"); });
        h.id = "result-title"; res.setAttribute("aria-labelledby", h.id);
      });
      res.querySelectorAll("[hidden] h2").forEach(function (h) { h.removeAttribute("id"); });
      if (!res.open) res.showModal();
      res.scrollTop = 0; res.querySelector("[data-state]:not([hidden]) h2").focus({ preventScroll: true });
    }
    function field(f, n) { var i = f.elements[(f.dataset.panel === "call" ? "c-" : "m-") + n]; return i ? i.value.trim() : ""; }

    function send(f) {
      if (f.dataset.busy) return; f.dataset.busy = "1"; last = function () { send(f); };
      var b = f.querySelector("[type=submit]"), label = b.textContent, stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 25000), who = { name: field(f, "name"), email: field(f, "email") };
      b.textContent = R.sending;
      function fail() {
        var wa = res.querySelector("[data-for=form]"), about = [field(f, "subject"), field(f, "body"), field(f, "preferred_time")].filter(Boolean).join("\n");
        if (wa) wa.href = "https://wa.me/" + wa.dataset.wa + "?text=" + encodeURIComponent(R.hello + " " + (who.name ? R.iam + " " + who.name + ". " : "") + about);
        show("fail", navigator.onLine === false ? "offline" : "form", who);
      }
      fetch(location.pathname, { method: "POST", body: new FormData(f), headers: { Accept: "application/json" }, credentials: "same-origin", signal: stop.signal }).then(function (r) {
        if (r.status === 422) return r.text().then(function (html) { // something is missing: the same form comes back with its notes
          var fresh = new DOMParser().parseFromString(html, "text/html").querySelector('.form[data-panel="' + f.dataset.panel + '"]'), wrong = fresh && fresh.querySelector(".field--error input, .field--error textarea");
          if (!wrong) return fail(); f.replaceWith(fresh); wrong.focus();
        });
        return r.json().then(function (d) { if (!r.ok || !d.ok) return fail(); show("sent", f.dataset.panel, who); f.reset(); });
      }).catch(fail).then(function () { clearTimeout(t); delete f.dataset.busy; b.textContent = label; });
    }
    document.addEventListener("submit", function (e) { if (e.target.matches(".form[data-panel]")) { e.preventDefault(); send(e.target); } });

    // WhatsApp: asked when they come back, because the page cannot know
    var away = 0;
    function back() { if (!away || document.hidden) return; away = 0; show("ask"); }
    function left(e) { if (res.open) res.close(); away = Date.now(); if (!e.ctrlKey && !e.metaKey && !e.shiftKey) setTimeout(function () { if (document.hasFocus()) back(); }, 5000); }
    if (waLink) waLink.addEventListener("click", function (e) { last = function () { waLink.click(); }; left(e); });
    var waFail = res.querySelector("[data-for=form]"); if (waFail) waFail.addEventListener("click", left);
    document.addEventListener("visibilitychange", function () { setTimeout(back, 350); });

    res.addEventListener("click", function (e) {
      var b = e.target.closest("[data-do]"), what = b && b.dataset.do; if (!b) return;
      if (what === "yes") show("sent", "wa", q ? { name: q.elements.who.value.trim() } : null);
      else if (what === "no") show("fail", "wa");
      else { res.close(); if (what === "again" && last) last(); }
    });
  })();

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
