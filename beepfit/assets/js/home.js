/* BeepFit home: download bar. The app in the phone is in demo.js. */
(function () {
  // Download bar: shown after the app in the phone, so it never covers its buttons,
  // and hidden again at the last download button.
  var demo = document.querySelector("[data-demo]");
  var dock = document.querySelector("[data-dock]");
  var end = document.querySelector("[data-final]");
  if (dock && demo && end) {
    var closed = false, waiting = false;
    var update = function () {
      waiting = false;
      var show = !closed && demo.getBoundingClientRect().bottom < 0 && end.getBoundingClientRect().top > window.innerHeight;
      dock.inert = !show;
    };
    var ask = function () { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    dock.querySelector("[data-dock-close]").addEventListener("click", function () { closed = true; update(); });
    update();
  }
})();
