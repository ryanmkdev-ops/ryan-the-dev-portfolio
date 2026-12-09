/* Ryan The Dev: the theme toggle (the dark grade is chosen by a click, saved for the next visit). */
(function () {
  document.querySelectorAll('.theme-btn').forEach(function (btn) { btn.addEventListener('click', function () {
    var root = document.documentElement;
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    document.dispatchEvent(new CustomEvent('themechange', { detail: next }));
  }); });
})();
