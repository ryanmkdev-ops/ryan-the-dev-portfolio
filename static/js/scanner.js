/* The hero demo: the door scanner from the Likasi church event, playable.
   Scan a ticket: it is let in. Scan it again: refused, with the time of the first scan.
   Next ticket: a fresh one with its own QR code. Without script the panel shows the "entry allowed" still. */
(function () {
  "use strict";
  var root = document.querySelector("[data-scanner]");
  if (!root) return;
  var view = root.querySelector("[data-view]");
  var btn = root.querySelector("[data-scan]");
  var hint = root.querySelector("[data-hint]");
  var insideEl = root.querySelector("[data-inside]");
  var ticket = document.querySelector("[data-ticket]");
  var qr = document.querySelector("[data-qr]");
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var number = 142, inside = 127, step = "idle", firstScan = null, busy = false;

  // a QR-looking pattern: the three finder squares and modules seeded by the ticket number
  function drawQR(seed) {
    var n = 25, cells = [], rnd = seed * 9301 + 49297;
    function rand() { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; }
    function finder(x, y) {
      for (var i = 0; i < 7; i++) for (var j = 0; j < 7; j++) {
        var edge = i === 0 || j === 0 || i === 6 || j === 6, core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        if (edge || core) cells.push([x + i, y + j]);
      }
    }
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    for (var x = 0; x < n; x++) for (var y = 0; y < n; y++) {
      var inFinder = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
      if (!inFinder && rand() > 0.52) cells.push([x, y]);
    }
    qr.innerHTML = cells.map(function (c) { return '<rect x="' + c[0] + '" y="' + c[1] + '" width="1" height="1"/>'; }).join("");
  }

  function id() { return "N-" + String(number).padStart(4, "0"); }
  function setIds() { document.querySelectorAll("[data-ticket-id]").forEach(function (el) { el.textContent = id(); }); }
  function clock() { var d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

  function show(state, label, hintKey) {
    view.setAttribute("data-state", state);
    if (label) btn.textContent = btn.getAttribute("data-l-" + label);
    if (hintKey) hint.textContent = hint.getAttribute("data-" + hintKey);
  }

  function read(then) {
    busy = true; btn.disabled = true;
    show("reading");
    setTimeout(function () { busy = false; btn.disabled = false; then(); }, reduced ? 150 : 950);
  }

  btn.addEventListener("click", function () {
    if (busy) return;
    if (step === "idle") {
      read(function () {
        inside += 1; insideEl.textContent = inside; firstScan = clock();
        root.querySelectorAll("[data-scan-time]").forEach(function (el) { el.textContent = firstScan; });
        ticket.classList.add("is-used");
        show("ok", "again", "h2"); step = "ok"; buzz(30);
      });
    } else if (step === "ok") {
      read(function () { show("used", "next", "h3"); step = "used"; buzz([60, 40, 60]); });
    } else {
      number += 1; setIds(); drawQR(number);
      ticket.classList.remove("is-used");
      ticket.classList.add("is-flash"); setTimeout(function () { ticket.classList.remove("is-flash"); }, 450);
      show("idle", "scan", "h1"); step = "idle";
    }
  });

  // start: a fresh ticket waiting at the door
  drawQR(number); setIds(); insideEl.textContent = inside;
  btn.hidden = false;
  show("idle", "scan", "h1");
})();
