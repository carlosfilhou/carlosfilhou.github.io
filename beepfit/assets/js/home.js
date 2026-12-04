/* BeepFit home: sample workout in the phone and download bar. */
(function () {
  // Sample workout: 2 exercises of 2 rounds, in the same order the app follows
  // (no rest after the last round of an exercise).
  var demo = document.querySelector("[data-demo]");
  if (demo) {
    var NAMES = { ready: "Get Ready", work: "Work", rest: "Rep Rest", next: "Next Exercise", finished: "Finished" };
    var SECONDS = { ready: 5, work: 6, rest: 3, next: 5 };
    var EXERCISES = 2, ROUNDS = 2;

    var steps = [{ phase: "ready", ex: 1, rd: 1 }];
    for (var ex = 1; ex <= EXERCISES; ex++) {
      for (var rd = 1; rd <= ROUNDS; rd++) {
        steps.push({ phase: "work", ex: ex, rd: rd });
        if (rd < ROUNDS) steps.push({ phase: "rest", ex: ex, rd: rd });
      }
      if (ex < EXERCISES) steps.push({ phase: "next", ex: ex, rd: ROUNDS });
    }
    var total = steps.reduce(function (sum, s) { return sum + SECONDS[s.phase]; }, 0);

    var $ = function (name) { return demo.querySelector("[data-demo-" + name + "]"); };
    var play = $("play"), name = $("phase"), time = $("time"), ring = $("ring"), left = $("left"), leftLabel = $("left-label");
    var step = 0, elapsed = 0, playing = false, last = 0;

    var dots = function (attr, count) {
      demo.querySelectorAll("[data-demo-" + attr + "]").forEach(function (el, i) { el.classList.toggle("on", i < count); });
      $(attr + "-text").textContent = count + " of " + (attr === "ex" ? EXERCISES : ROUNDS);
    };

    // Writes only what changed, so screen readers hear each phase once.
    var put = function (el, text) { if (el.textContent !== String(text)) el.textContent = text; };

    var draw = function () {
      var done = step >= steps.length;
      var s = done ? steps[steps.length - 1] : steps[step];
      var phase = done ? "finished" : s.phase;
      var length = done ? 1 : SECONDS[phase];
      var progress = done ? 1 : Math.min(1, elapsed / length);
      var ahead = 0;
      for (var i = step + 1; i < steps.length; i++) ahead += SECONDS[steps[i].phase];
      var remaining = done ? 0 : Math.ceil(length - elapsed);

      if (demo.getAttribute("data-phase") !== phase) demo.setAttribute("data-phase", phase);
      put(name, NAMES[phase]);
      put(time, done ? "✓" : remaining);
      put(leftLabel, done ? "Total Time" : "Time Left in Workout");
      put(left, done ? total + " s" : ahead + remaining);
      ring.setAttribute("stroke-dasharray", progress * 100 + " 100");
      ring.classList.toggle("empty", progress === 0);
      dots("ex", s.ex);
      dots("rd", s.rd);
      play.setAttribute("aria-pressed", String(playing));
    };

    var tick = function (now) {
      if (!playing) return;
      elapsed += (now - last) / 1000;
      last = now;
      while (step < steps.length && elapsed >= SECONDS[steps[step].phase]) {
        elapsed -= SECONDS[steps[step].phase];
        step++;
      }
      if (step >= steps.length) playing = false;
      draw();
      if (playing) requestAnimationFrame(tick);
    };

    play.addEventListener("click", function () {
      if (step >= steps.length) { step = 0; elapsed = 0; }
      playing = !playing;
      draw();
      if (playing) { last = performance.now(); requestAnimationFrame(tick); }
    });
    $("skip").addEventListener("click", function () {
      if (step < steps.length) step++;
      elapsed = 0;
      if (step >= steps.length) playing = false;
      draw();
    });
    $("restart").addEventListener("click", function () {
      step = 0; elapsed = 0; playing = false;
      draw();
    });
    draw();
  }

  // Download bar: shown after the sample workout, so it never covers its buttons,
  // and hidden again at the last download button.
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
