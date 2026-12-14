/* BeepFit home: the app working inside the phone.
   It follows the app's own code: the timer (ViewModels/TimerViewModel.swift), what the voice says
   (Models/Announcement.swift), the sounds (Services/AudioManager.swift), the animated icons
   (Views/WorkoutIcon.swift), the bars (Views/IconBars.swift) and the summary (Views/CompletedView.swift).
   The voices in assets/audio/ are the app's recordings. Nothing is saved: a reload starts over.
   What a web page cannot do like the app was left out: vibration, the locked screen and the history. */
(function () {
  var demo = document.querySelector("[data-demo]");
  if (!demo) return;

  var AUDIO = "assets/audio/";
  var find = function (name) { return demo.querySelector("[data-" + name + "]"); };
  var each = function (list, run) { Array.prototype.forEach.call(list, run); };
  var clamp = function (value, low, high) { return Math.min(high, Math.max(low, value)); };
  // Writes only what changed, so nothing is drawn again for no reason
  var put = function (el, text) { if (el.textContent !== String(text)) el.textContent = text; };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)");

  // MARK: Workout values

  // A short workout to start with, so every phase comes up in about a minute
  var config = { work: 10, rest: 8, rounds: 2, exercises: 2, next: 10, ready: 5, sound: true, voice: "female" };
  // The app's limits (Models/TimerConfig.swift)
  var LIMITS = { work: [1, 7200], rest: [0, 1800], next: [0, 1800], rounds: [1, 50], exercises: [1, 20] };
  var COLORS = { work: "#30D158", rest: "#FF4245", rounds: "#0091FF", exercises: "#DB34F2", next: "#FFD600", ready: "#FF9230", streak: "#FF9230" };
  var NAMES = { ready: "Get Ready", work: "Work", rest: "Rep Rest", next: "Next Exercise", finished: "Finished" };

  var blockSeconds = function () { return config.rounds * config.work + (config.rounds - 1) * config.rest; };
  var totalSeconds = function () { return config.ready + config.exercises * blockSeconds() + (config.exercises - 1) * config.next; };

  // Planned time of every phase after this one. During a rest, the exercise and the round are
  // already the ones that come after it.
  var secondsAfter = function (phase, exercise, round) {
    var later = Math.max(0, config.exercises - exercise) * (config.next + blockSeconds());
    if (phase === "ready") return config.exercises * blockSeconds() + (config.exercises - 1) * config.next;
    if (phase === "work") return Math.max(0, config.rounds - round) * (config.rest + config.work) + later;
    if (phase === "rest") {
      var left = Math.max(0, config.rounds - round + 1);
      return left * config.work + Math.max(0, left - 1) * config.rest + later;
    }
    if (phase === "next") return blockSeconds() + later;
    return 0;
  };

  // "0:25", "1:30" or "1:02:03"; under a minute, "25s" for the values and "25" for the countdowns
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  var clock = function (s) {
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h > 0 ? h + ":" + two(m) + ":" + two(s % 60) : m + ":" + two(s % 60);
  };
  var compact = function (s) { return s < 60 ? s + "s" : clock(s); };
  var countdown = function (s) { return s < 60 ? String(s) : clock(s); };
  // "45 min" or "1 h 6 min", and "45m" or "1h 6m"
  var minutes = function (seconds, short) {
    var m = Math.round(seconds / 60), h = Math.floor(m / 60);
    var min = m % 60 + (short ? "m" : " min"), hour = h + (short ? "h" : " h");
    return h === 0 ? min : m % 60 === 0 ? hour : hour + " " + min;
  };

  // MARK: Sound

  // The voices and the countdown beep. A page may only make sound after a touch or a click, so the
  // audio is opened in one and everything else waits for it.
  var sound = (function () {
    var Context = window.AudioContext || window.webkitAudioContext;
    var context = null, output = null, beepBuffer = null, voices = {}, playing = [], turn = 0, waiting = null, closing = 0, warm = false;

    // The browser can refuse to open or rest the audio, during a phone call for example
    var quietly = function (promise) { if (promise) promise.catch(function () {}); };

    // The app's beep: a short 880 Hz tone with soft edges
    var makeBeep = function () {
      var rate = context.sampleRate, count = Math.round(rate * .15), fade = rate / 100;
      var buffer = context.createBuffer(1, count, rate), data = buffer.getChannelData(0);
      for (var i = 0; i < count; i++) {
        data[i] = Math.sin(2 * Math.PI * 880 * i / rate) * .3 * Math.min(1, Math.min(i, count - 1 - i) / fade);
      }
      return buffer;
    };
    var open = function () {
      if (context || !Context) return;
      context = new Context();
      output = context.createGain();
      output.gain.value = config.sound ? 1 : 0;
      output.connect(context.destination);
      beepBuffer = makeBeep();
      context.onstatechange = function () {
        if (context.state !== "running") {
          // It was put to rest just as a workout started
          if (session && !session.paused && session.phase !== "finished" && !document.hidden) quietly(context.resume());
          return;
        }
        if (!waiting) return;
        // The voice that was waiting for the audio to open
        var late = waiting;
        waiting = null;
        if (session && performance.now() - late.at < 3000) start(late.buffer);
      };
    };
    var start = function (buffer) {
      var source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      source.onended = function () { playing = playing.filter(function (other) { return other !== source; }); };
      source.start();
      playing.push(source);
    };
    var stop = function () {
      playing.forEach(function (source) { try { source.stop(); } catch (e) {} });
      playing = [];
    };
    var load = function (name) {
      var file = name + "_" + config.voice;
      if (!voices[file]) {
        voices[file] = fetch(AUDIO + file + ".m4a")
          .then(function (answer) { if (!answer.ok) throw new Error(file); return answer.arrayBuffer(); })
          .then(function (bytes) { return new Promise(function (ok, no) { context.decodeAudioData(bytes, ok, no); }); })
          .then(function (buffer) { voices[file].ready = buffer; return buffer; })
          // Tried again the next time it is needed
          .catch(function () { delete voices[file]; return null; });
      }
      return voices[file];
    };
    // On iPhone, plays with the phone on silent too, like the app
    var mode = function (type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} };

    return {
      // In a touch or click: opens the audio, and leaves it resting until the workout starts
      wake: function () {
        open();
        if (!context || context.state === "running" || (warm && !session)) return;
        var resumed = context.resume();
        if (resumed) resumed.then(function () { warm = true; if (!session) quietly(context.suspend()); }, function () {});
      },
      begin: function () {
        clearTimeout(closing);
        closing = 0;
        mode("playback");
        this.wake();
      },
      // Gives the audio back once the last sound had time to play
      end: function (seconds) {
        clearTimeout(closing);
        closing = setTimeout(function () {
          closing = 0;
          if (session && session.phase !== "finished") return;
          stop();
          mode("auto");
          if (context) quietly(context.suspend());
        }, seconds * 1000);
      },
      mute: function (muted) { if (output) output.gain.value = muted ? 0 : 1; },
      // Loads ahead every voice that can come next, so each one starts on time
      prepare: function (round) {
        open();
        if (!context) return;
        var names = ["get_ready", "start_exercise", "start_round_1", "start_last_round", "rest_last_round", "rest", "rest_between_exercises", "workout_complete"];
        [round, round + 1].forEach(function (next) { if (next < LIMITS.rounds[1]) names.push("start_round_" + next); });
        if (round + 1 < LIMITS.rounds[1]) names.push("rest_round_" + (round + 1));
        names.forEach(load);
      },
      // A new voice takes the place of a sound that is still playing
      say: function (name) {
        if (!config.sound || !context) return;
        var at = performance.now(), mine = ++turn;
        var play = function (buffer) {
          if (!buffer || mine !== turn || !session) return;
          if (context.state !== "running") { waiting = { buffer: buffer, at: at }; return; }
          // Too late to say it, on a slow connection
          if (performance.now() - at > 1500) return;
          stop();
          start(buffer);
        };
        var voice = load(name);
        if (voice.ready) play(voice.ready); else voice.then(play);
      },
      beep: function () {
        if (config.sound && context && context.state === "running") start(beepBuffer);
      },
      quiet: function () { turn++; waiting = null; }
    };
  })();

  // What the voice says when a phase starts. A rest shorter than 8 seconds says only "Rest.", so
  // no beep plays over the words.
  var announcement = function (phase, round) {
    if (phase === "ready") return "get_ready";
    if (phase === "work") return config.rounds <= 1 ? "start_exercise" : round >= config.rounds ? "start_last_round" : "start_round_" + round;
    if (phase === "rest") return config.rest < 8 ? "rest" : round >= config.rounds ? "rest_last_round" : "rest_round_" + round;
    return config.next < 8 ? "rest" : "rest_between_exercises";
  };

  // MARK: Workout

  var session = null, trainedToday = [];

  var startPhase = function (phase, at, aloud) {
    session.phase = phase;
    session.startedAt = at;
    session.length = config[phase];
    session.endsAt = at + session.length * 1000;
    session.after = secondsAfter(phase, session.exercise, session.round);
    session.seconds = Math.ceil(clamp((session.endsAt - performance.now()) / 1000, 0, session.length));
    if (aloud) sound.say(announcement(phase, session.round));
    sound.prepare(session.round);
    showSession();
  };

  var nextPhase = function (at, aloud) {
    session.log.push({ phase: session.phase, planned: session.length, actual: Math.max(0, at - session.startedAt) / 1000 });
    if (session.phase !== "work") return startPhase("work", at, aloud);
    if (session.round < config.rounds) {
      session.round++;
      return startPhase(config.rest > 0 ? "rest" : "work", at, aloud);
    }
    if (session.exercise < config.exercises) {
      session.exercise++;
      session.round = 1;
      return startPhase(config.next > 0 ? "next" : "work", at, aloud);
    }
    sound.say("workout_complete");
    session.phase = "finished";
    session.seconds = 0;
    sound.end(4);
    showSummary();
    showSession();
  };

  var startSession = function () {
    var now = performance.now();
    session = { exercise: 1, round: 1, paused: false, pauses: 0, pausedFor: 0, log: [], date: new Date() };
    sound.begin();
    startPhase("ready", now, true);
    open("session");
  };

  var pause = function () {
    if (!session || session.paused || session.phase === "finished") return;
    session.paused = true;
    session.pausedAt = performance.now();
    session.pauses++;
    showSession();
  };

  var resume = function () {
    if (!session || !session.paused) return;
    // The phase ends later by the time it was paused
    var time = performance.now() - session.pausedAt;
    session.endsAt += time;
    session.startedAt += time;
    session.pausedFor += time / 1000;
    session.paused = false;
    sound.begin();
    showSession();
  };

  // A skip is silent, and goes on if the workout was paused
  var skip = function () {
    if (!session || session.phase === "finished") return;
    resume();
    nextPhase(performance.now(), false);
  };

  var endSession = function () {
    if (!session) return;
    var finished = session.phase === "finished";
    if (!finished) { sound.quiet(); sound.end(1.5); }
    session = null;
    hold.state = "idle";
    startButton.classList.remove("held");
    demo.setAttribute("data-phase", "home");
    open("home");
  };

  var elapsed = function (now) {
    return clamp(((session.paused ? session.pausedAt : now) - session.startedAt) / 1000, 0, session.length);
  };

  var tick = function (now) {
    if (!session || session.paused || session.phase === "finished") return;
    var left = Math.max(0, session.endsAt - now) / 1000, seconds = Math.ceil(left);
    if (seconds !== session.seconds) {
      session.seconds = seconds;
      showSeconds();
      // One beep a second in the last five before an exercise
      if (session.phase !== "work" && seconds >= 1 && seconds <= 5) sound.beep();
    }
    // The next phase starts exactly when this one ended, so the delays never add up
    if (left <= 0) nextPhase(now - session.endsAt < 1000 ? session.endsAt : now, true);
  };

  // MARK: Screens

  var app = find("app"), views = {}, current = "home", opener = null;
  each(demo.querySelectorAll("[data-view]"), function (view) { views[view.getAttribute("data-view")] = view; });

  // Whoever uses the keyboard goes to the new screen too
  var byKeyboard = function (parent) {
    var active = document.activeElement;
    return !!active && parent.contains(active) && active.matches(":focus-visible");
  };
  var FIRST = {
    editor: function () { (isTime(editing) ? minuteWheel : countWheel).focus(); },
    settings: function () { find("close-settings").focus({ preventScroll: true }); },
    session: function () { slider.focus({ preventScroll: true }); }
  };
  // Taps in a row, such as on Skip, do not reach the buttons of the screen that just came in
  var calm = 0;
  var settle = function (time) { calm = performance.now() + time; };
  app.addEventListener("click", function (event) {
    if (event.detail > 0 && performance.now() < calm) event.stopPropagation();
  }, true);
  // The same for the keyboard, where a key kept down would press again and again
  app.addEventListener("keydown", function (event) {
    if ((event.key === "Enter" || event.key === " ") && (event.repeat || performance.now() < calm)) event.preventDefault();
  }, true);
  var open = function (name) {
    var before = current, keyed = byKeyboard(app);
    current = name;
    settle(300);
    closePopups();
    Object.keys(views).forEach(function (key) {
      views[key].inert = key !== name;
      if (key !== "home") views[key].classList.toggle("open", key === name);
    });
    if (name === "home") {
      showHome();
      if (opener && before !== "home") opener.focus({ preventScroll: true });
      opener = null;
    } else if (before === "home") {
      opener = document.activeElement && app.contains(document.activeElement) ? document.activeElement : null;
      if (keyed) FIRST[name]();
    }
    collectIcons();
    wakeUp();
  };

  // Shrinks a text to its room, like the app's minimumScaleFactor
  var fit = function (el, room) {
    el.style.setProperty("--fit", 1);
    var width = el.offsetWidth / scale;
    if (width > room) el.style.setProperty("--fit", (room / width).toFixed(3));
  };

  // Under an open popup there is a shade, so a touch outside only closes it, like in the app
  var popups = [find("about-time"), find("menu")], shade = document.createElement("div");
  shade.className = "shade";
  shade.hidden = true;
  shade.addEventListener("click", function () { closePopups(); });
  var showPopup = function (popup, button) {
    popup.parentNode.insertBefore(shade, popup);
    shade.hidden = popup.hidden = false;
    button.setAttribute("aria-expanded", "true");
  };
  var closePopups = function () {
    shade.hidden = true;
    popups.forEach(function (popup) { popup.hidden = true; });
    each(demo.querySelectorAll("[aria-expanded]"), function (button) { button.setAttribute("aria-expanded", "false"); });
  };

  var total = find("total");
  var showHome = function () {
    put(total, compact(totalSeconds()));
    fit(total, 372);
    each(demo.querySelectorAll("[data-value]"), function (el) {
      var key = el.getAttribute("data-value");
      put(el, key === "rounds" ? config.rounds + "X" : key === "exercises" ? config.exercises : compact(config[key]));
    });
    put(find("voice"), config.voice === "female" ? "Female" : "Male");
    put(find("ready"), compact(config.ready));
    find("sound").setAttribute("aria-checked", String(config.sound));
  };

  var setSound = function (on) {
    config.sound = on;
    sound.mute(!on);
    find("sound").setAttribute("aria-checked", String(on));
    var mute = find("mute");
    mute.setAttribute("aria-label", on ? "Mute sound effects" : "Unmute sound effects");
    mute.querySelector("use").setAttribute("href", on ? "#bf-sound-on" : "#bf-sound-off");
  };

  var sessionView = views.session, time = find("time"), unit = find("unit"), left = find("left"), chips = find("chips");
  var homeButton = find("home"), slider = find("slider"), bars = find("bars"), phaseIcon = find("phase-icon");
  var showSeconds = function () {
    var text = countdown(session.seconds), shape = text.replace(/\d/g, "0");
    put(time, text);
    // The digits are all as wide, so it only changes size when it gets longer or shorter
    if (time.shape !== shape) { time.shape = shape; fit(time, 220); }
    put(unit, session.seconds >= 60 ? "" : session.seconds === 1 ? "Second" : "Seconds");
    put(left, countdown(session.seconds + session.after));
  };
  var showSession = function () {
    var phase = session.phase, paused = session.paused, keyed = byKeyboard(find("workout"));
    if (demo.getAttribute("data-phase") !== phase) demo.setAttribute("data-phase", phase);
    sessionView.setAttribute("data-phase", phase);
    sessionView.classList.toggle("paused", paused);
    sessionView.classList.toggle("finished", phase === "finished");
    find("summary").inert = phase !== "finished";
    find("workout").inert = phase === "finished";
    homeButton.disabled = !paused;
    put(find("slider-title"), paused ? "Slide to Resume" : "Slide to Pause");
    slider.setAttribute("aria-label", paused ? "Resume workout" : "Pause workout");
    slider.querySelector("use").setAttribute("href", paused ? "#bf-play" : "#bf-pause");
    slider.querySelector("svg").setAttribute("viewBox", paused ? PLAY_BOX : PAUSE_BOX);
    // A phase can change in the middle of a slide: the knob stays under the finger
    if (phase === "finished") drag = null;
    moveKnob(drag ? drag.offset : 0, !drag);
    if (phase === "finished") {
      settle(700);
      put(find("heard"), "Workout Complete!");
      if (keyed) find("finish").focus({ preventScroll: true });
      collectIcons();
      wakeUp();
      return;
    }

    put(find("phase-name"), NAMES[phase]);
    put(find("heard"), paused ? "Paused" : NAMES[phase]);
    put(find("exercise"), "Exercise " + session.exercise + " of " + config.exercises);
    // Three rounds at a time: 1 2 3, then 4 5 6
    var first = Math.floor((session.round - 1) / 3) * 3 + 1;
    chips.textContent = "";
    for (var round = first; round <= Math.min(config.rounds, first + 2); round++) {
      var chip = document.createElement("i");
      chip.textContent = round;
      if (round <= session.round) chip.className = round < session.round ? "past" : "now";
      chips.appendChild(chip);
    }
    chips.setAttribute("aria-label", "Round " + session.round + " of " + config.rounds);
    showSeconds();
    wakeUp();
  };

  // MARK: Drawing

  // Sizes on the canvases are in the app's points, like the stylesheet's
  var scale = 1, sharpness = 1;
  var canvasFor = function (canvas, width, height) {
    var w = Math.round(width * scale * sharpness), h = Math.round((height || width) * scale * sharpness);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var context = canvas.getContext("2d");
    context.setTransform(w / width, 0, 0, h / (height || width), 0, 0);
    context.clearRect(0, 0, width, height || width);
    return context;
  };

  // The app icon's eight bars, filled clockwise from the top
  var TURN = Math.PI / 180;
  var ring = function (size, line) {
    var radius = (size - line) / 2, cap = line / 2 / radius / TURN, length = 40.23 - 2 * cap;
    var starts = [], shapes = [];
    for (var i = 0; i < 8; i++) {
      var from = 45 * (i + .5) - length / 2, a = (from - 90) * TURN, b = (from + length - 90) * TURN;
      var bar = new Path2D();
      bar.arc(size / 2, size / 2, radius + line / 2, a, b);
      bar.arc(size / 2 + radius * Math.cos(b), size / 2 + radius * Math.sin(b), line / 2, b, b + Math.PI);
      bar.arc(size / 2, size / 2, radius - line / 2, b, a, true);
      bar.arc(size / 2 + radius * Math.cos(a), size / 2 + radius * Math.sin(a), line / 2, a + Math.PI, a + 2 * Math.PI);
      bar.closePath();
      starts.push(from);
      shapes.push(bar);
    }
    var wedge = function (from, to) {
      var path = new Path2D();
      path.moveTo(size / 2, size / 2);
      path.arc(size / 2, size / 2, size, (from - 90) * TURN, (to - 90) * TURN);
      path.closePath();
      return path;
    };
    var dot = function (context, angle, diameter) {
      var at = (angle - 90) * TURN;
      context.beginPath();
      context.arc(size / 2 + radius * Math.cos(at), size / 2 + radius * Math.sin(at), diameter / 2, 0, 2 * Math.PI);
      context.fill();
    };
    return {
      track: function (context, color) {
        context.fillStyle = color;
        shapes.forEach(function (bar) { context.fill(bar); });
      },
      // Led by a round knob that goes around at a steady speed (the workout)
      knob: function (context, progress, color, diameter, highlight) {
        var front = 360 * clamp(progress, 0, 1);
        context.fillStyle = color;
        shapes.forEach(function (bar, i) {
          if (front <= 45 * i) return;
          context.save();
          if (front < 45 * (i + 1)) context.clip(wedge(45 * i, front));
          context.fill(bar);
          context.restore();
        });
        dot(context, front, diameter);
        if (highlight) { context.fillStyle = "rgba(255, 255, 255, .6)"; dot(context, front, diameter / 3); }
      },
      // Each bar fills up to its own end (the play button and the summary)
      fill: function (context, progress, color) {
        context.fillStyle = color;
        shapes.forEach(function (bar, i) {
          var part = clamp(progress * 8 - i, 0, 1);
          if (part >= 1) return context.fill(bar);
          if (part <= 0) return;
          var head = starts[i] - 2 * cap + part * (length + 2 * cap);
          context.save();
          context.clip(bar);
          if (head > 45 * i) context.fill(wedge(45 * i, head));
          dot(context, head, line);
          context.restore();
        });
      }
    };
  };
  var timerRing = ring(300, 14), startRing = ring(120, 120 * .0793), summaryRing = ring(156, 12);

  // The animated icons, on the app's 24 x 24 grid. The drawings of a kind take turns.
  var GLYPHS = {
    "flame.outer": "M15.59 2.45C15.65 2.86 15.88 3.39 16.32 4.13C16.56 4.55 17.63 6.22 17.84 6.57C19.54 9.36 20.4 11.7 20.4 14.5C20.4 19.01 16.9 22.2 12 22.2C7.1 22.2 3.6 19.01 3.6 14.5C3.6 11.77 4.68 9.8 7.15 6.97C7.28 6.82 7.3 6.8 7.65 6.4C8.2 5.78 9.22 6.06 9.38 6.87C9.49 7.42 9.68 7.88 9.95 8.24C10.39 5.63 11.81 3.47 13.99 1.8C14.6 1.34 15.47 1.7 15.59 2.45ZM11.8 10.04C11.8 10.73 11.11 11.21 10.46 10.98C9.41 10.6 8.6 9.92 8.06 8.99C6.32 11.1 5.6 12.59 5.6 14.5C5.6 17.86 8.16 20.2 12 20.2C15.84 20.2 18.4 17.86 18.4 14.5C18.4 12.13 17.66 10.12 16.13 7.61C15.94 7.29 14.86 5.6 14.59 5.14C14.42 4.85 14.27 4.58 14.15 4.32C12.62 5.86 11.8 7.76 11.8 10.04Z",
    "flame.inner": "M12 18.78C10.1 18.78 8.8 17.57 8.8 15.99C8.8 13.95 11.8 13.2 13.6 10.78C14 12.64 15.2 14.13 15.2 16.18C15.2 17.76 13.9 18.78 12 18.78Z",
    "heart": "M13.57 12.34C13.71 12.68 14.03 12.9 14.4 12.9L20.17 12.9C17.85 17.03 12.91 20.44 12 21.2C11.09 20.44 6.15 17.03 3.83 12.9L7 12.9C7.3 12.9 7.58 12.75 7.75 12.5L8.33 11.63L9.55 15.28C9.82 16.12 11.01 16.1 11.26 15.26L12.73 10.31ZM21.4 8.8C21.4 9.57 21.25 10.34 20.99 11.1L15 11.1L13.43 7.26C13.11 6.47 11.98 6.53 11.74 7.34L10.35 12.01L9.45 9.32C9.22 8.6 8.27 8.48 7.85 9.1L6.52 11.1L3.01 11.1C2.75 10.34 2.6 9.57 2.6 8.8C2.6 5.6 5 3.4 7.6 3.4C9.6 3.4 11.2 4.6 12 6.2C12.8 4.6 14.4 3.4 16.4 3.4C19 3.4 21.4 5.6 21.4 8.8Z",
    "gauge.dial": "M20.57 9.45L20.58 9.46C21.08 9.58 21.52 9.94 21.74 10.47C22.95 13.46 22.71 16.85 21.09 19.65C20.62 20.46 19.58 20.74 18.77 20.27C17.96 19.8 17.68 18.76 18.15 17.95C19.24 16.06 19.4 13.77 18.58 11.74C18.41 11.3 18.42 10.84 18.6 10.44C16.44 6.84 11.79 5.63 8.15 7.73C4.47 9.86 3.21 14.57 5.33 18.25C5.64 18.78 5.46 19.45 4.93 19.75C4.4 20.06 3.73 19.88 3.43 19.35C0.69 14.61 2.31 8.56 7.05 5.83C11.79 3.09 17.84 4.71 20.57 9.45ZM14.2 14.4C14.2 15.62 13.22 16.6 12 16.6C10.78 16.6 9.8 15.62 9.8 14.4C9.8 13.18 10.78 12.2 12 12.2C13.22 12.2 14.2 13.18 14.2 14.4ZM6.22 12.02L7.38 12.33C7.8 12.45 8.06 12.89 7.94 13.31C7.83 13.74 7.39 13.99 6.96 13.88L5.8 13.57C5.38 13.45 5.12 13.02 5.24 12.59C5.35 12.16 5.79 11.91 6.22 12.02ZM9.59 8.63L10.19 9.67C10.41 10.05 10.28 10.54 9.9 10.76C9.52 10.98 9.03 10.85 8.81 10.47L8.21 9.43C7.99 9.05 8.12 8.56 8.5 8.34C8.88 8.12 9.37 8.25 9.59 8.63ZM13.81 7.64C14.24 7.75 14.49 8.19 14.38 8.62L14.07 9.78C13.95 10.2 13.51 10.46 13.09 10.34C12.66 10.23 12.41 9.79 12.52 9.36L12.83 8.2C12.95 7.78 13.38 7.52 13.81 7.64Z",
    "gauge.needle": "M12.23 7.87C12.27 7.9 12.3 7.93 12.33 7.97L12.35 8L13.16 14.1C13.19 14.19 13.2 14.29 13.2 14.4C13.2 15.06 12.66 15.6 12 15.6C11.34 15.6 10.8 15.06 10.8 14.4C10.8 14.29 10.81 14.19 10.84 14.1L11.65 8L11.67 7.97C11.8 7.79 12.05 7.74 12.23 7.87Z",
    "rest.airway": "M13 2.6L13 10.2L13 10.2C13 10.86 13.24 11.38 13.82 12.03C14.09 12.33 14.42 12.65 14.94 13.11C15.04 13.2 15.15 13.29 15.29 13.41C15.47 13.57 15.58 13.66 15.66 13.74C15.98 14.02 16.23 14.24 16.47 14.46C16.88 14.83 16.91 15.46 16.54 15.87C16.17 16.28 15.54 16.31 15.13 15.94C14.89 15.72 14.65 15.52 14.35 15.25C14.26 15.17 14.16 15.08 13.97 14.92C13.83 14.79 13.72 14.7 13.62 14.61C13.04 14.1 12.66 13.74 12.33 13.37C12.21 13.24 12.1 13.1 12 12.97C11.9 13.1 11.79 13.24 11.67 13.37C11.34 13.74 10.96 14.1 10.38 14.61C10.28 14.7 10.17 14.79 10.03 14.92C9.84 15.08 9.74 15.17 9.65 15.25C9.35 15.52 9.11 15.72 8.87 15.94C8.46 16.31 7.83 16.28 7.46 15.87C7.09 15.46 7.12 14.83 7.53 14.46C7.77 14.24 8.02 14.02 8.34 13.74C8.42 13.66 8.53 13.57 8.71 13.41C8.85 13.29 8.96 13.2 9.06 13.11C9.58 12.65 9.91 12.33 10.18 12.03C10.76 11.38 11 10.86 11 10.2L11 2.6C11 2.05 11.45 1.6 12 1.6C12.55 1.6 13 2.05 13 2.6Z",
    "rest.lung.left": "M10 7.6L10 10.72C9.91 10.94 9.76 11.16 9.51 11.43C9.27 11.7 8.96 11.99 8.46 12.43C8.36 12.52 8.26 12.61 8.12 12.74C7.93 12.9 7.83 12.99 7.74 13.06C7.42 13.34 7.17 13.56 6.92 13.79C6.15 14.5 6.09 15.7 6.79 16.48C7.5 17.25 8.7 17.31 9.48 16.61C9.64 16.46 9.81 16.31 10 16.14L10 18.8C10 19.6 9.7 20.2 9 20.7C8.2 21.3 7.2 21.8 5.8 21.8C3.5 21.8 2.3 20 2.4 17.2C2.6 11.6 6.4 6.8 9.2 6.8C9.7 6.8 10 7.2 10 7.6Z",
    "rest.lung.right": "M14 7.6L14 10.72C14.09 10.94 14.24 11.16 14.49 11.43C14.73 11.7 15.04 11.99 15.54 12.43C15.64 12.52 15.74 12.61 15.88 12.74C16.07 12.9 16.17 12.99 16.26 13.06C16.58 13.34 16.83 13.56 17.08 13.79C17.85 14.5 17.91 15.7 17.21 16.48C16.5 17.25 15.3 17.31 14.52 16.61C14.36 16.46 14.19 16.31 14 16.14L14 18.8C14 19.6 14.3 20.2 15 20.7C15.8 21.3 16.8 21.8 18.2 21.8C20.5 21.8 21.7 20 21.6 17.2C21.4 11.6 17.6 6.8 14.8 6.8C14.3 6.8 14 7.2 14 7.6Z",
    "water.bottle.body": "M14.8 6.6L14.8 7.12L16.9 8.8C17.47 9.25 17.8 9.94 17.8 10.67L17.8 18.6C17.8 20.48 16.28 22 14.4 22L9.6 22C7.72 22 6.2 20.48 6.2 18.6L6.2 10.67C6.2 9.94 6.53 9.25 7.1 8.8L9.2 7.12L9.2 6.6C9.2 5.83 9.83 5.2 10.6 5.2L13.4 5.2C14.17 5.2 14.8 5.83 14.8 6.6ZM11.2 7.2C11.18 7.78 10.9 8.32 10.45 8.68L8.35 10.36C8.26 10.44 8.2 10.55 8.2 10.67L8.2 18.6C8.2 19.37 8.83 20 9.6 20L14.4 20C15.17 20 15.8 19.37 15.8 18.6L15.8 10.67C15.8 10.55 15.74 10.44 15.65 10.36L13.55 8.68C13.1 8.32 12.82 7.78 12.8 7.2ZM14.6 2.4L14.6 3.4C14.6 4.06 14.06 4.6 13.4 4.6L10.6 4.6C9.94 4.6 9.4 4.06 9.4 3.4L9.4 2.4C9.4 1.74 9.94 1.2 10.6 1.2L13.4 1.2C14.06 1.2 14.6 1.74 14.6 2.4Z",
    "water.bottle.inside": "M12.99 9.38L14.9 10.91L14.9 18.6C14.9 18.88 14.68 19.1 14.4 19.1L9.6 19.1C9.32 19.1 9.1 18.88 9.1 18.6L9.1 10.91L11.01 9.38C11.44 9.04 11.75 8.6 11.93 8.1L12.07 8.1C12.25 8.6 12.56 9.04 12.99 9.38Z",
    "water.bottle.water": "M0 24L0 13.4L0.2 13.54L0.4 13.66L0.6 13.78L0.8 13.86L1 13.92L1.2 13.95L1.4 13.94L1.6 13.9L1.8 13.82L2 13.72L2.2 13.6L2.4 13.47L2.6 13.33L2.8 13.2L3 13.08L3.2 12.98L3.4 12.9L3.6 12.86L3.8 12.85L4 12.88L4.2 12.94L4.4 13.02L4.6 13.14L4.8 13.26L5 13.4L5.2 13.54L5.4 13.66L5.6 13.78L5.8 13.86L6 13.92L6.2 13.95L6.4 13.94L6.6 13.9L6.8 13.82L7 13.72L7.2 13.6L7.4 13.47L7.6 13.33L7.8 13.2L8 13.08L8.2 12.98L8.4 12.9L8.6 12.86L8.8 12.85L9 12.88L9.2 12.94L9.4 13.02L9.6 13.14L9.8 13.26L10 13.4L10.2 13.54L10.4 13.66L10.6 13.78L10.8 13.86L11 13.92L11.2 13.95L11.4 13.94L11.6 13.9L11.8 13.82L12 13.72L12.2 13.6L12.4 13.47L12.6 13.33L12.8 13.2L13 13.08L13.2 12.98L13.4 12.9L13.6 12.86L13.8 12.85L14 12.88L14.2 12.94L14.4 13.02L14.6 13.14L14.8 13.26L15 13.4L15.2 13.54L15.4 13.66L15.6 13.78L15.8 13.86L16 13.92L16.2 13.95L16.4 13.94L16.6 13.9L16.8 13.82L17 13.72L17.2 13.6L17.4 13.47L17.6 13.33L17.8 13.2L18 13.08L18.2 12.98L18.4 12.9L18.6 12.86L18.8 12.85L19 12.88L19.2 12.94L19.4 13.02L19.6 13.14L19.8 13.26L20 13.4L20.2 13.54L20.4 13.66L20.6 13.78L20.8 13.86L21 13.92L21.2 13.95L21.4 13.94L21.6 13.9L21.8 13.82L22 13.72L22.2 13.6L22.4 13.47L22.6 13.33L22.8 13.2L23 13.08L23.2 12.98L23.4 12.9L23.6 12.86L23.8 12.85L24 12.88L24 24Z",
    "hourglass.glass": "M19.4 2.6L19.4 2.6C19.4 3.26 18.86 3.8 18.2 3.8L17.8 3.8L17.8 5.8C17.8 7.3 17.21 8.35 15.9 9.82C15.83 9.89 15.53 10.22 15.45 10.31C15.29 10.49 15.17 10.63 15.07 10.76C14.67 11.26 14.5 11.6 14.5 11.9C14.5 12.2 14.67 12.54 15.07 13.04C15.17 13.17 15.29 13.31 15.45 13.49C15.53 13.58 15.83 13.91 15.9 13.98C17.21 15.45 17.8 16.5 17.8 18L17.8 20L18.2 20C18.86 20 19.4 20.54 19.4 21.2L19.4 21.2C19.4 21.86 18.86 22.4 18.2 22.4L5.8 22.4C5.14 22.4 4.6 21.86 4.6 21.2L4.6 21.2C4.6 20.54 5.14 20 5.8 20L6.2 20L6.2 18C6.2 16.5 6.79 15.45 8.1 13.98C8.17 13.91 8.47 13.58 8.55 13.49C8.71 13.31 8.83 13.17 8.93 13.04C9.33 12.54 9.5 12.2 9.5 11.9C9.5 11.6 9.33 11.26 8.93 10.76C8.83 10.63 8.71 10.49 8.55 10.31C8.47 10.22 8.17 9.89 8.1 9.82C6.79 8.35 6.2 7.3 6.2 5.8L6.2 3.8L5.8 3.8C5.14 3.8 4.6 3.26 4.6 2.6L4.6 2.6C4.6 1.94 5.14 1.4 5.8 1.4L18.2 1.4C18.86 1.4 19.4 1.94 19.4 2.6ZM15.8 3.8L8.2 3.8L8.2 5.8C8.2 6.67 8.59 7.35 9.6 8.48C9.66 8.55 9.96 8.89 10.04 8.98C10.22 9.18 10.36 9.34 10.49 9.51C11.15 10.33 11.5 11.05 11.5 11.9C11.5 12.75 11.15 13.47 10.49 14.29C10.36 14.46 10.22 14.62 10.04 14.82C9.96 14.91 9.66 15.25 9.6 15.32C8.59 16.45 8.2 17.13 8.2 18L8.2 20L15.8 20L15.8 18C15.8 17.13 15.41 16.45 14.4 15.32C14.34 15.25 14.04 14.91 13.96 14.82C13.78 14.62 13.64 14.46 13.51 14.29C12.85 13.47 12.5 12.75 12.5 11.9C12.5 11.05 12.85 10.33 13.51 9.51C13.64 9.34 13.78 9.18 13.96 8.98C14.04 8.89 14.34 8.55 14.4 8.48C15.41 7.35 15.8 6.67 15.8 5.8Z",
    "hourglass.sand.top": "M11.38 9.43L9.07 6.56C8.95 6.3 8.9 6.06 8.9 5.8L8.9 4.5L15.1 4.5L15.1 5.8C15.1 6.06 15.05 6.3 14.93 6.56L14.5 7.1L12.62 9.43C12.59 9.47 12.55 9.51 12.5 9.55C12.16 9.83 11.65 9.77 11.38 9.43Z",
    "hourglass.sand.bottom": "M12.62 14.37L14.93 17.24C15.05 17.5 15.1 17.74 15.1 18L15.1 19.3L8.9 19.3L8.9 18C8.9 17.74 8.95 17.5 9.07 17.24L9.5 16.7L11.38 14.37C11.41 14.33 11.45 14.29 11.5 14.25C11.84 13.97 12.35 14.03 12.62 14.37Z",
    "hourglass.stream": "M12.45 21L12.45 21.5C12.45 21.75 12.25 21.95 12 21.95C11.75 21.95 11.55 21.75 11.55 21.5L11.55 21C11.55 20.75 11.75 20.55 12 20.55C12.25 20.55 12.45 20.75 12.45 21ZM12.45 19L12.45 19.5C12.45 19.75 12.25 19.95 12 19.95C11.75 19.95 11.55 19.75 11.55 19.5L11.55 19C11.55 18.75 11.75 18.55 12 18.55C12.25 18.55 12.45 18.75 12.45 19ZM12.45 17L12.45 17.5C12.45 17.75 12.25 17.95 12 17.95C11.75 17.95 11.55 17.75 11.55 17.5L11.55 17C11.55 16.75 11.75 16.55 12 16.55C12.25 16.55 12.45 16.75 12.45 17ZM12.45 15L12.45 15.5C12.45 15.75 12.25 15.95 12 15.95C11.75 15.95 11.55 15.75 11.55 15.5L11.55 15C11.55 14.75 11.75 14.55 12 14.55C12.25 14.55 12.45 14.75 12.45 15ZM12.45 13L12.45 13.5C12.45 13.75 12.25 13.95 12 13.95C11.75 13.95 11.55 13.75 11.55 13.5L11.55 13C11.55 12.75 11.75 12.55 12 12.55C12.25 12.55 12.45 12.75 12.45 13ZM12.45 11L12.45 11.5C12.45 11.75 12.25 11.95 12 11.95C11.75 11.95 11.55 11.75 11.55 11.5L11.55 11C11.55 10.75 11.75 10.55 12 10.55C12.25 10.55 12.45 10.75 12.45 11ZM12.45 9L12.45 9.5C12.45 9.75 12.25 9.95 12 9.95C11.75 9.95 11.55 9.75 11.55 9.5L11.55 9C11.55 8.75 11.75 8.55 12 8.55C12.25 8.55 12.45 8.75 12.45 9Z",
    "exercises.dumbbell": "M4.72 14.84L7.94 18.67C8.33 19.14 8.27 19.83 7.8 20.22L7.8 20.22C7.34 20.61 6.64 20.55 6.25 20.09L3.04 16.26C2.65 15.79 2.71 15.1 3.17 14.71L3.18 14.71C3.64 14.32 4.33 14.38 4.72 14.84ZM14.51 4.41L17.21 7.63L19.91 10.85C20.37 11.4 20.3 12.22 19.75 12.68L19.75 12.68C19.2 13.14 18.38 13.07 17.92 12.52L15.99 10.22L9.55 15.62L11.48 17.92C11.94 18.47 11.87 19.29 11.32 19.75L11.32 19.75C10.77 20.21 9.95 20.14 9.49 19.59L4.09 13.15C3.63 12.6 3.7 11.78 4.25 11.32L4.25 11.32C4.8 10.86 5.62 10.93 6.08 11.48L8.01 13.78L14.45 8.38L12.52 6.08C12.06 5.53 12.13 4.71 12.68 4.25L12.68 4.25C13.23 3.79 14.05 3.86 14.51 4.41ZM17.75 3.91L20.96 7.74C21.35 8.21 21.29 8.9 20.83 9.29L20.82 9.29C20.36 9.68 19.67 9.62 19.28 9.16L16.06 5.33C15.67 4.86 15.73 4.17 16.2 3.78L16.2 3.78C16.66 3.39 17.36 3.45 17.75 3.91Z",
    "exercises.kettlebell": "M17.6 7.6L18.04 11.44C18.04 11.49 18.05 11.54 18.05 11.59C18.48 12.47 18.72 13.46 18.72 14.5C18.72 17.37 16.93 19.82 14.4 20.78L9.6 20.78C7.07 19.82 5.28 17.37 5.28 14.5C5.28 13.46 5.52 12.47 5.95 11.59C5.95 11.54 5.96 11.49 5.96 11.44L6.4 7.6C6.61 5.79 8.14 4.42 9.96 4.42L14.04 4.42C15.86 4.42 17.39 5.79 17.6 7.6ZM9.92 10.04C8.6 10.65 7.62 11.82 7.24 13.23C7.13 13.65 7.38 14.08 7.79 14.19C8.21 14.3 8.64 14.05 8.75 13.63C9.01 12.68 9.68 11.88 10.58 11.46C10.97 11.28 11.14 10.81 10.96 10.42C10.78 10.02 10.31 9.85 9.92 10.04ZM9.96 7.11C9.51 7.11 9.13 7.45 9.07 7.91L9.01 8.49C9.91 8.04 10.92 7.78 12 7.78C13.08 7.78 14.09 8.04 14.99 8.49L14.93 7.91C14.87 7.45 14.49 7.11 14.04 7.11Z",
    "exercises.rope.handles": "M4.8 5L4.8 9.2C4.8 9.62 4.62 9.99 4.33 10.25C4.37 10.32 4.4 10.41 4.4 10.5L4.4 11.3C4.4 11.58 4.18 11.8 3.9 11.8L2.9 11.8C2.62 11.8 2.4 11.58 2.4 11.3L2.4 10.5C2.4 10.41 2.43 10.32 2.47 10.25C2.18 9.99 2 9.62 2 9.2L2 5C2 4.23 2.63 3.6 3.4 3.6L3.4 3.6C4.17 3.6 4.8 4.23 4.8 5ZM22 5L22 9.2C22 9.62 21.82 9.99 21.53 10.25C21.57 10.32 21.6 10.41 21.6 10.5L21.6 11.3C21.6 11.58 21.38 11.8 21.1 11.8L20.1 11.8C19.82 11.8 19.6 11.58 19.6 11.3L19.6 10.5C19.6 10.41 19.63 10.32 19.67 10.25C19.38 9.99 19.2 9.62 19.2 9.2L19.2 5C19.2 4.23 19.83 3.6 20.6 3.6L20.6 3.6C21.37 3.6 22 4.23 22 5Z",
    "work.dash.1": "M6 12.6C6 13.15 5.55 13.6 5 13.6L2.2 13.6C1.65 13.6 1.2 13.15 1.2 12.6C1.2 12.05 1.65 11.6 2.2 11.6L5 11.6C5.55 11.6 6 12.05 6 12.6Z",
    "work.dash.2": "M6.2 8.4C6.2 8.95 5.75 9.4 5.2 9.4L3.4 9.4C2.85 9.4 2.4 8.95 2.4 8.4C2.4 7.85 2.85 7.4 3.4 7.4L5.2 7.4C5.75 7.4 6.2 7.85 6.2 8.4Z",
    "rounds": "M20.5 10.6L20.5 13.6C20.5 16.42 18.22 18.7 15.4 18.7L7.92 18.7L8.41 19.17C8.85 19.59 8.86 20.29 8.44 20.73C8.02 21.16 7.32 21.18 6.88 20.75L4.44 18.39C3.99 17.96 3.99 17.24 4.44 16.81L6.88 14.45C7.32 14.02 8.02 14.04 8.44 14.47C8.86 14.91 8.85 15.61 8.41 16.03L7.92 16.5L15.4 16.5C17 16.5 18.3 15.2 18.3 13.6L18.3 10.6C18.3 9.99 18.79 9.5 19.4 9.5C20.01 9.5 20.5 9.99 20.5 10.6ZM17.12 3.25L19.56 5.61C20.01 6.04 20.01 6.76 19.56 7.19L17.12 9.55C16.68 9.98 15.98 9.96 15.56 9.53C15.14 9.09 15.15 8.39 15.59 7.97L16.08 7.5L8.6 7.5C7 7.5 5.7 8.8 5.7 10.4L5.7 13.4C5.7 14.01 5.21 14.5 4.6 14.5C3.99 14.5 3.5 14.01 3.5 13.4L3.5 10.4C3.5 7.58 5.78 5.3 8.6 5.3L16.08 5.3L15.59 4.83C15.15 4.41 15.14 3.71 15.56 3.27C15.98 2.84 16.68 2.82 17.12 3.25ZM13.7 12C13.7 12.94 12.94 13.7 12 13.7C11.06 13.7 10.3 12.94 10.3 12C10.3 11.06 11.06 10.3 12 10.3C12.94 10.3 13.7 11.06 13.7 12Z",
    "next.exercise.watch": "M14.6 2.7L14.6 2.7C14.6 3.42 14.02 4 13.3 4L13.1 4L13.1 4.68C14.61 4.86 16 5.43 17.16 6.29C17.18 6.26 17.2 6.24 17.22 6.22L18.82 4.62C19.25 4.19 19.95 4.19 20.38 4.62C20.81 5.05 20.81 5.75 20.38 6.18L18.78 7.78C18.77 7.78 18.77 7.78 18.77 7.79C20.04 9.31 20.8 11.26 20.8 13.4C20.8 18.26 16.86 22.2 12 22.2C7.14 22.2 3.2 18.26 3.2 13.4C3.2 8.91 6.56 5.21 10.9 4.68L10.9 4L10.7 4C9.98 4 9.4 3.42 9.4 2.7L9.4 2.7C9.4 1.98 9.98 1.4 10.7 1.4L13.3 1.4C14.02 1.4 14.6 1.98 14.6 2.7ZM5.2 13.4C5.2 17.16 8.24 20.2 12 20.2C15.76 20.2 18.8 17.16 18.8 13.4C18.8 9.64 15.76 6.6 12 6.6C8.24 6.6 5.2 9.64 5.2 13.4Z",
    "next.exercise.arrow": "M13.32 10.25L15.76 12.61C16.21 13.04 16.21 13.76 15.76 14.19L13.32 16.55C12.88 16.98 12.18 16.96 11.76 16.53C11.34 16.09 11.35 15.39 11.79 14.97L12.28 14.5L7.6 14.5C6.99 14.5 6.5 14.01 6.5 13.4C6.5 12.79 6.99 12.3 7.6 12.3L12.28 12.3L11.79 11.83C11.35 11.41 11.34 10.71 11.76 10.27C12.18 9.84 12.88 9.82 13.32 10.25Z",
    "next.exercise.skip.bar": "M21.4 6.9L21.4 17.1C21.4 17.82 20.82 18.4 20.1 18.4L20.1 18.4C19.38 18.4 18.8 17.82 18.8 17.1L18.8 6.9C18.8 6.18 19.38 5.6 20.1 5.6L20.1 5.6C20.82 5.6 21.4 6.18 21.4 6.9Z",
    "next.exercise.skip.triangle": "M4.13 7.07L9.14 10.89C9.75 11.35 9.87 12.23 9.4 12.85C9.33 12.95 9.24 13.04 9.14 13.11L4.13 16.93C3.6 17.33 2.85 17.23 2.45 16.7C2.29 16.5 2.2 16.24 2.2 15.98L2.2 8.02C2.2 7.36 2.74 6.82 3.4 6.82C3.66 6.82 3.92 6.91 4.13 7.07Z",
    "next.exercise.swap.top": "M18.17 4.91L20.76 7.41C21.21 7.84 21.21 8.56 20.76 8.99L18.17 11.49C17.74 11.91 17.04 11.9 16.62 11.46C16.2 11.03 16.21 10.33 16.65 9.91L17.28 9.3L3.6 9.3C2.99 9.3 2.5 8.81 2.5 8.2C2.5 7.59 2.99 7.1 3.6 7.1L17.28 7.1L16.65 6.49C16.21 6.07 16.2 5.37 16.62 4.94C17.04 4.5 17.74 4.49 18.17 4.91Z",
    "next.exercise.swap.bottom": "M7.38 12.54C7.8 12.97 7.79 13.67 7.35 14.09L6.72 14.7L20.4 14.7C21.01 14.7 21.5 15.19 21.5 15.8C21.5 16.41 21.01 16.9 20.4 16.9L6.72 16.9L7.35 17.51C7.79 17.93 7.8 18.63 7.38 19.06C6.96 19.5 6.26 19.51 5.83 19.09L3.24 16.59C2.79 16.16 2.79 15.44 3.24 15.01L5.83 12.51C6.26 12.09 6.96 12.1 7.38 12.54Z"
  };
  Object.keys(GLYPHS).forEach(function (name) { GLYPHS[name] = new Path2D(GLYPHS[name]); });
  var TURNS = { lungs: 3.6, bottle: 3.6, hourglass: 5, stopwatch: 2.8 };
  var KINDS = {
    work: ["flame", "heart", "gauge"], rest: ["lungs", "bottle", "hourglass"], rounds: ["rounds"],
    exercises: ["dumbbell", "kettlebell", "rope", "runner"], next: ["stopwatch", "skip", "swap"], streak: ["flame"]
  };
  var part = function (value) { return value - Math.floor(value); };
  var ease = function (value) { return (1 - Math.cos(Math.PI * value)) / 2; };
  var wave = function (t, period, shift) { return Math.sin(2 * Math.PI * t / period + (shift || 0)); };

  // Draws one layer, moved, turned around a point or resized from it
  var layer = function (context, name, change) {
    context.save();
    if (change) {
      if (change.opacity !== undefined) context.globalAlpha *= change.opacity;
      context.translate(change.x || 0, change.y || 0);
      if (change.at) {
        context.translate(change.at[0], change.at[1]);
        context.rotate((change.turn || 0) * TURN);
        context.scale(change.scale || change.scaleX || 1, change.scale || change.scaleY || 1);
        context.translate(-change.at[0], -change.at[1]);
      }
    }
    context.fill(GLYPHS[name]);
    context.restore();
  };
  var line = function (context, points, width) {
    context.lineWidth = width;
    context.beginPath();
    points.forEach(function (p, i) { if (i) context.lineTo(p[0], p[1]); else context.moveTo(p[0], p[1]); });
    context.stroke();
  };
  var joint = function (from, degrees, length) { return [from[0] + length * Math.sin(degrees * TURN), from[1] + length * Math.cos(degrees * TURN)]; };
  var within = function (context, top, bottom, draw) {
    context.save();
    context.beginPath();
    context.rect(-6, top, 36, bottom - top);
    context.clip();
    draw();
    context.restore();
  };

  // t is null for the still pose (Reduce Motion)
  var DRAW = {
    flame: function (c, t) {
      var sway = t === null ? 0 : 2.5 * wave(t, 1.1) + 1.2 * wave(t, .43);
      layer(c, "flame.outer", { at: [12, 21.2], turn: sway, scaleX: 1, scaleY: t === null ? 1 : 1 + .035 * wave(t, .7) });
      layer(c, "flame.inner", { at: [12, 18.8], turn: .6 * sway, scale: t === null ? 1 : 1 + .08 * wave(t, .52, 1), x: t === null ? 0 : .3 * wave(t, .8) });
    },
    heart: function (c, t) {
      var p = t === null ? 0 : part(t / .75), pulse = function (at) { return Math.exp(-Math.pow((p - at) / .07, 2)); };
      layer(c, "heart", { at: [12, 12.4], scale: t === null ? 1 : 1 + .1 * pulse(.12) + .06 * pulse(.36) });
    },
    gauge: function (c, t) {
      layer(c, "gauge.dial");
      layer(c, "gauge.needle", { at: [12, 14.4], turn: t === null ? 48 : 48 + 12 * wave(t, 1.1) + 5 * wave(t, .27) });
    },
    lungs: function (c, t) {
      var breath = 1 + (t === null ? 0 : .1 * (1 - Math.cos(2 * Math.PI * t / 3.6)) / 2);
      layer(c, "rest.airway");
      layer(c, "rest.lung.left", { at: [10, 14], scale: breath });
      layer(c, "rest.lung.right", { at: [14, 14], scale: breath });
    },
    bottle: function (c, t) {
      var tilt = t === null ? 0 : 4 * wave(t, 3.6);
      // The bottle tilts, and the water inside flows and stays level
      c.save();
      c.translate(12, 21); c.rotate(tilt * TURN); c.translate(-12, -21);
      c.clip(GLYPHS["water.bottle.inside"]);
      c.translate(12, 21); c.rotate(-tilt * TURN); c.translate(-12, -21);
      layer(c, "water.bottle.water", { x: t === null ? 0 : -5 * part(t / 1.8) });
      c.restore();
      layer(c, "water.bottle.body", { at: [12, 21], turn: tilt });
    },
    hourglass: function (c, t) {
      var loop = t === null ? null : part(t / 5) * 5;
      var sand = t === null ? .45 : clamp((loop - .5) / 3.1, 0, 1);
      var angle = t === null || loop < 3.8 ? 0 : 180 * ease(Math.min(1, (loop - 3.8) / .8));
      var rest = Math.sqrt(1 - sand), size = 1 - .1 * Math.abs(Math.sin(angle * TURN));
      c.save();
      c.translate(12, 11.9); c.rotate(angle * TURN); c.scale(size, size); c.translate(-12, -11.9);
      layer(c, "hourglass.glass");
      within(c, 10.2 - 5.7 * rest, 24, function () { layer(c, "hourglass.sand.top"); });
      within(c, 13.6 + 5.7 * rest, 24, function () { layer(c, "hourglass.sand.bottom"); });
      if (sand > .02 && sand < .97) {
        within(c, 12.9, 19.3, function () { layer(c, "hourglass.stream", { y: t === null ? 0 : 2 * part(t / .4) }); });
      }
      c.restore();
    },
    dumbbell: function (c, t) { layer(c, "exercises.dumbbell", { y: t === null ? 0 : -1.1 * (1 - Math.cos(2 * Math.PI * t)) / 2 }); },
    kettlebell: function (c, t) { layer(c, "exercises.kettlebell", { at: [12, 5.2], turn: t === null ? 0 : 9 * wave(t, 1) }); },
    rope: function (c, t) {
      var depth = t === null ? 9 : 9 * Math.cos(2 * Math.PI * t / .9);
      layer(c, "exercises.rope.handles");
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(3.4, 11.8);
      c.quadraticCurveTo(12, 11.8 + 2 * depth, 20.6, 11.8);
      c.stroke();
    },
    runner: function (c, t) {
      var stride = t === null ? Math.PI / 2 : 2 * Math.PI * t / .68;
      var hip = [11, 12.9 - (t === null ? 0 : .6 * (1 - Math.cos(2 * stride)) / 2)], shoulder = [hip[0] + 2.6, hip[1] - 5];
      line(c, [hip, shoulder], 2.7);
      [stride, stride + Math.PI].forEach(function (s) {
        var thigh = 7.5 + 42.5 * Math.sin(s), knee = joint(hip, thigh, 3.9);
        line(c, [hip, knee, joint(knee, thigh - 30 - 60 * Math.max(0, Math.cos(s + .3)), 4.6)], 2.6);
        var swing = -Math.sin(s), upper = -15 + 65 * swing, elbow = joint(shoulder, upper, 3.4);
        line(c, [shoulder, elbow, joint(elbow, upper + 55 + 15 * swing, 3)], 2.4);
      });
      c.beginPath();
      c.arc(shoulder[0] + 1.7, shoulder[1] - 3.8, 2.3, 0, 2 * Math.PI);
      c.fill();
      [0, .5].forEach(function (shift, i) {
        var p = t === null ? .25 : part(part(t / .68) + shift);
        layer(c, "work.dash." + (i + 1), t === null ? null : { x: 2 - 5 * p, opacity: p < .25 ? p / .25 : (1 - p) / .75 });
      });
    },
    rounds: function (c, t) { layer(c, "rounds", { at: [12, 12], turn: t === null ? 0 : 180 * ease(Math.min(1, part(t / 3) / .35)) }); },
    stopwatch: function (c, t) {
      var p = t === null ? 0 : part(t / 1.4);
      layer(c, "next.exercise.watch");
      layer(c, "next.exercise.arrow", { x: t === null ? 0 : p < .45 ? -.4 + 1.7 * ease(p / .45) : p < .6 ? 1.3 : 1.3 - 1.7 * ease((p - .6) / .4) });
    },
    skip: function (c, t) {
      var flow = t === null ? 0 : part(t);
      layer(c, "next.exercise.skip.bar");
      c.save();
      c.beginPath(); c.rect(.6, 0, 17.8, 24); c.clip();
      [0, 1, 2].forEach(function (i) {
        layer(c, "next.exercise.skip.triangle", { x: (i - 1 + flow) * 7.6, opacity: i === 0 ? ease(flow) : i === 2 ? 1 - ease(flow) : 1 });
      });
      c.restore();
    },
    swap: function (c, t) {
      var slide = t === null ? 0 : 1.2 * wave(t, 2);
      layer(c, "next.exercise.swap.top", { x: slide });
      layer(c, "next.exercise.swap.bottom", { x: -slide });
    }
  };

  var drawIcon = function (canvas, size, kind, t) {
    var context = canvasFor(canvas, size), glyphs = KINDS[kind], color = COLORS[kind];
    context.scale(size / 24, size / 24);
    context.fillStyle = context.strokeStyle = color;
    context.lineCap = context.lineJoin = "round";
    if (t === null || glyphs.length === 1) return DRAW[glyphs[0]](context, t);
    var loop = glyphs.reduce(function (sum, glyph) { return sum + (TURNS[glyph] || 2); }, 0);
    var laps = Math.floor(t / loop), local = t - laps * loop, index = 0;
    while (index < glyphs.length - 1 && local >= (TURNS[glyphs[index]] || 2)) { local -= TURNS[glyphs[index]] || 2; index++; }
    // The next drawing grows in while the previous one shrinks away
    var grow = laps === 0 && index === 0 ? 1 : Math.min(1, local / .35);
    var show = function (glyph, time, zoom, opacity) {
      context.save();
      context.globalAlpha = opacity;
      context.translate(12, 12); context.scale(zoom, zoom); context.translate(-12, -12);
      DRAW[glyph](context, time);
      context.restore();
    };
    if (grow < 1) {
      var previous = glyphs[(index + glyphs.length - 1) % glyphs.length];
      show(previous, local + (TURNS[previous] || 2), 1 - .5 * ease(grow), 1 - grow);
    }
    var back = grow - 1;
    show(glyphs[index], local, .5 + .5 * (1 + 2.7 * Math.pow(back, 3) + 1.7 * back * back), grow);
  };

  // The icons of the screen that is showing
  var icons = [];
  var collectIcons = function () {
    icons = [];
    var view = views[current];
    if (current === "session" && (!session || session.phase !== "finished")) return;
    each(view.querySelectorAll("canvas[data-icon]"), function (canvas) {
      // A random start, so icons shown together do not move in step
      if (canvas.shift === undefined) canvas.shift = Math.random() * 10;
      canvas.size = canvas.clientWidth / scale;
      if (canvas.size) icons.push(canvas);
    });
  };

  // MARK: Frames

  var seen = false, asked = false, fresh = true, lastDraw = 0, finishedAt = 0, timeline = null;
  var draw = function (now) {
    var t = still.matches ? null : now / 1000;
    icons.forEach(function (canvas) { drawIcon(canvas, canvas.size, canvas.getAttribute("data-icon"), t === null ? null : t + canvas.shift); });
    if (hold.state !== "idle") drawHold(now);
    if (!session) return;
    if (session.phase === "finished") {
      // Once everything came in, only the icons keep moving
      if (fresh || now - finishedAt < 7000) drawSummary(now);
      fresh = false;
      return;
    }
    var passed = elapsed(now), context = canvasFor(bars, 320);
    context.translate(10, 10);
    timerRing.knob(context, session.length ? passed / session.length : 0, COLORS[session.phase], 24, !session.paused);
    if (session.phase !== "ready" && !session.paused) drawIcon(phaseIcon, 30, session.phase, still.matches ? null : passed);
  };
  var drawTracks = function () {
    var context = canvasFor(find("tracks"), 320);
    context.translate(10, 10);
    timerRing.track(context, "#1B1B1E");
  };
  // At most one drawing every 10 ms, so fast screens (120 Hz) do not work twice as hard
  var frame = function (now) {
    asked = false;
    tick(now);
    if (seen && now - lastDraw > 10) { lastDraw = now; draw(now); }
    var running = session && !session.paused && session.phase !== "finished";
    var moving = seen && (hold.state !== "idle" || (icons.length && !still.matches));
    if (!document.hidden && (running || moving)) ask();
  };
  var ask = function () { if (!asked) { asked = true; requestAnimationFrame(frame); } };
  var wakeUp = function () { fresh = true; lastDraw = 0; ask(); };

  // MARK: Play button

  // Starts only after it is held until the bars around it fill, like in the app
  var HOLD = 1200, startButton = find("start"), holdBars = find("hold-bars"), hint = demo.querySelector(".hint"), hintTimer = 0;
  var hold = { state: "idle", at: 0, progress: 0, x: 0, y: 0 };
  var showHint = function () {
    hint.classList.add("show");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { hint.classList.remove("show"); }, 2200);
  };
  // VoiceOver and TalkBack press without the size of a finger or the pressure of a button. They
  // cannot hold or slide, so for them a press is enough.
  var assisted = false;
  app.addEventListener("pointerdown", function (event) {
    assisted = (event.width === 0 && event.height === 0) || (event.pointerType === "mouse" && event.width === 1 && event.height === 1 && event.pressure === 0);
  }, true);
  var press = function (event) {
    if (event.button > 0 || current !== "home") return;
    closePopups();
    sound.prepare(1);
    sound.wake();
    hint.classList.remove("show");
    hold = { state: "held", at: performance.now(), progress: 0, x: event.clientX, y: event.clientY };
    startButton.classList.add("held");
    wakeUp();
  };
  var release = function (tapped) {
    if (hold.state !== "held") return;
    var now = performance.now();
    hold.progress = clamp((now - hold.at) / HOLD, 0, 1);
    hold.state = "released";
    hold.at = now;
    startButton.classList.remove("held");
    if (tapped) showHint();
  };
  var drawHold = function (now) {
    var progress = hold.state === "held" ? clamp((now - hold.at) / HOLD, 0, 1) : hold.state === "full" ? 1 : hold.progress;
    var opacity = hold.state === "full" ? 1 : clamp(progress * HOLD / 150, 0, 1);
    if (hold.state === "released") opacity *= clamp(1 - (now - hold.at) / 250, 0, 1);
    var context = canvasFor(holdBars, 120);
    context.globalAlpha = opacity;
    startRing.track(context, "rgba(255, 255, 255, .12)");
    startRing.fill(context, progress, "#fff");
    if (hold.state === "released" && opacity <= 0) hold.state = "idle";
    if (hold.state === "held" && progress >= 1) { hold.state = "full"; startSession(); }
    // The bars stay full while the workout opens
    if (hold.state === "full" && now - hold.at > HOLD + 700) {
      hold.state = "idle";
      startButton.classList.remove("held");
      canvasFor(holdBars, 120);
    }
  };
  startButton.addEventListener("pointerdown", press);
  startButton.addEventListener("pointermove", function (event) {
    if (Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > 30) release(false);
  });
  startButton.addEventListener("pointerup", function () { release(!assisted); });
  startButton.addEventListener("pointerleave", function () { release(false); });
  startButton.addEventListener("pointercancel", function () { release(false); });
  startButton.addEventListener("contextmenu", function (event) { event.preventDefault(); });
  // The keyboard and screen readers start it with their usual press
  startButton.addEventListener("click", function (event) {
    if ((event.detail === 0 || assisted) && current === "home") { sound.prepare(1); startSession(); }
  });

  // MARK: Pause slider

  // Slid to the right to pause and back to the left to resume, so a stray touch does neither
  var knob = find("knob"), drag = null;
  var travel = function () { return slider.clientWidth / scale - 60; };
  var moveKnob = function (offset, smooth) {
    var room = travel(), rest = session && session.paused ? room : 0;
    var x = clamp(rest + offset, 0, room), progress = room > 0 ? Math.abs(x - rest) / room : 0;
    slider.classList.toggle("moves", !!smooth);
    knob.style.transform = "translateX(" + x * scale + "px)";
    find("slider-title").style.opacity = 1 - Math.min(1, progress * 1.6);
  };
  var pauseOrResume = function () { if (session.paused) resume(); else pause(); };
  slider.addEventListener("pointerdown", function (event) {
    if (event.button > 0 || !session) return;
    var box = knob.getBoundingClientRect();
    var onKnob = event.clientX > box.left - 10 && event.clientX < box.right + 10;
    drag = { x: event.clientX, onKnob: onKnob, offset: 0 };
    if (onKnob) slider.setPointerCapture(event.pointerId);
  });
  slider.addEventListener("pointermove", function (event) {
    if (!drag || !drag.onKnob) return;
    drag.offset = (event.clientX - drag.x) / scale;
    moveKnob(drag.offset);
  });
  slider.addEventListener("pointerup", function () {
    if (!drag || !session) { drag = null; return; }
    var way = session.paused ? -1 : 1, done = drag.onKnob && drag.offset * way >= travel() * .85;
    var tapped = Math.abs(drag.offset) < 4;
    drag = null;
    if (done) return pauseOrResume();
    moveKnob(0, true);
    // A tap does nothing in the app either; here the knob shows which way it slides
    if (tapped) {
      moveKnob(28 * way, true);
      setTimeout(function () { if (!drag && session) moveKnob(0, true); }, 260);
    }
  });
  slider.addEventListener("pointercancel", function () { drag = null; moveKnob(0, true); });
  slider.addEventListener("click", function (event) { if ((event.detail === 0 || assisted) && session) pauseOrResume(); });

  // MARK: Wheels

  // A picker wheel. The page scrolls an empty list, with its own touch, wheel and snapping, and the
  // numbers are drawn on a cylinder from its position.
  var ROW = 30, STEP = 25.8 * TURN, RADIUS = 69;
  var makeWheel = function (root, name, change) {
    var scroller = document.createElement("div"), face = document.createElement("div"), labels = [];
    var first = 0, count = 0, index = 0, spin = 0, goal = 0, idle = 0, spot = 0, pull = null, moved = false;
    scroller.className = "wheel-scroll";
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "slider");
    scroller.setAttribute("aria-label", name);
    face.className = "wheel-face";
    face.setAttribute("aria-hidden", "true");
    for (var i = 0; i < 7; i++) labels.push(face.appendChild(document.createElement("span")));
    root.appendChild(face);
    root.appendChild(scroller);

    var row = function () { return ROW * scale; };
    var paint = function () {
      var position = scroller.scrollTop / row(), middle = Math.round(position);
      labels.forEach(function (label, i) {
        var at = middle + i - 3, angle = (at - position) * STEP;
        if (at < 0 || at >= count || Math.abs(angle) > 1.45) { label.style.opacity = 0; return; }
        put(label, first + at);
        var near = clamp(1.5 - Math.abs(at - position) * 1.5, 0, 1);
        label.style.opacity = near * .8 + (1 - near) * .42 * Math.cos(angle);
        label.style.transform = "translateY(" + (RADIUS * Math.sin(angle) * scale).toFixed(2) + "px) scaleY(" + Math.cos(angle).toFixed(3) + ")";
      });
      var now = clamp(middle, 0, count - 1);
      if (now !== index) { index = now; tell(); change(); }
    };
    var tell = function () { scroller.setAttribute("aria-valuenow", first + index); };
    var halt = function () {
      cancelAnimationFrame(spin);
      clearTimeout(idle);
      spin = idle = 0;
    };
    // Turns to a number, slowing down, and stops exactly on it
    var glide = function (to) {
      halt();
      goal = clamp(to, 0, count - 1);
      var from = scroller.scrollTop, way = goal * row() - from, began = performance.now();
      var time = still.matches ? 1 : Math.min(900, 240 + 18 * Math.abs(way) / row());
      var turn = function (now) {
        var left = 1 - clamp((now - began) / time, 0, 1);
        scroller.scrollTop = from + way * (1 - left * left * left);
        spin = left > 0 ? requestAnimationFrame(turn) : 0;
        if (!spin) scroller.style.scrollSnapType = "";
      };
      scroller.style.scrollSnapType = "none";
      spin = requestAnimationFrame(turn);
    };

    scroller.addEventListener("scroll", paint, { passive: true });
    // One notch of a mouse wheel is one number; a trackpad moves it freely
    scroller.addEventListener("wheel", function (event) {
      // Ctrl is how a trackpad says it is zooming the page
      if (event.ctrlKey) return;
      event.preventDefault();
      var delta = event.deltaMode ? event.deltaY * row() : event.deltaY;
      spot = clamp((idle ? spot : scroller.scrollTop) + clamp(delta, -row(), row()), 0, (count - 1) * row());
      halt();
      scroller.style.scrollSnapType = "none";
      scroller.scrollTop = spot;
      idle = setTimeout(function () { glide(Math.round(spot / row())); }, 110);
    }, { passive: false });
    // With a mouse it is dragged, as with a finger
    scroller.addEventListener("pointerdown", function (event) {
      moved = false;
      halt();
      if (event.pointerType !== "mouse" || event.button > 0) { scroller.style.scrollSnapType = ""; return; }
      pull = { y: event.clientY, top: scroller.scrollTop, last: event.clientY, at: performance.now(), speed: 0 };
      scroller.style.scrollSnapType = "none";
      scroller.setPointerCapture(event.pointerId);
    });
    scroller.addEventListener("pointermove", function (event) {
      if (!pull) return;
      var now = performance.now();
      pull.speed = .6 * pull.speed + .4 * (pull.last - event.clientY) / Math.max(1, now - pull.at);
      pull.last = event.clientY;
      pull.at = now;
      if (Math.abs(event.clientY - pull.y) > 3) moved = true;
      scroller.scrollTop = pull.top + pull.y - event.clientY;
    });
    var drop = function () {
      if (!pull) return;
      var speed = performance.now() - pull.at < 60 ? pull.speed : 0;
      pull = null;
      if (moved) glide(Math.round((scroller.scrollTop + speed * 160) / row())); else scroller.style.scrollSnapType = "";
    };
    scroller.addEventListener("pointerup", drop);
    scroller.addEventListener("pointercancel", drop);
    // A tap on a number above or below brings it to the middle
    scroller.addEventListener("click", function (event) {
      if (moved) return;
      var box = scroller.getBoundingClientRect(), away = (event.clientY - box.top - box.height / 2) / scale;
      var rows = Math.abs(away) < 16 ? 0 : Math.abs(away) < 43 ? 1 : 2;
      if (rows) glide(index + (away < 0 ? -rows : rows));
    });
    scroller.addEventListener("keydown", function (event) {
      var by = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -5, PageDown: 5, Home: -999, End: 999 }[event.key];
      if (!by) return;
      event.preventDefault();
      glide((spin ? goal : index) + by);
    });

    return {
      value: function () { return first + index; },
      // Shows the numbers from low to high, on the given one
      set: function (low, high, value) {
        halt();
        first = low;
        if (count !== high - low + 1) {
          count = high - low + 1;
          scroller.textContent = "";
          for (var i = 0; i < count; i++) scroller.appendChild(document.createElement("div"));
        }
        scroller.setAttribute("aria-valuemin", low);
        scroller.setAttribute("aria-valuemax", high);
        index = clamp(value - low, 0, count - 1);
        this.place();
      },
      place: function () {
        if (!count || !scroller.offsetHeight) return;
        var at = spin ? goal : index;
        halt();
        scroller.style.scrollSnapType = "";
        scroller.scrollTop = at * row();
        tell();
        paint();
      },
      focus: function () { scroller.focus({ preventScroll: true }); }
    };
  };

  // MARK: Editors

  var EDITORS = {
    work: ["Work", "Set your active work duration"], rest: ["Rep Rest", "Time to rest between rounds"],
    next: ["Next Exercise", "Rest time between different exercises"], rounds: ["Rounds/Sets", "Number of rounds or sets per exercise"],
    exercises: ["Exercises", "Total exercises in your workout"]
  };
  var editing = null, atLongest = false, amount = find("amount"), save = find("save");
  var isTime = function (key) { return key !== "rounds" && key !== "exercises"; };
  var showAmount = function () {
    if (!editing) return;
    var timed = isTime(editing), limits = LIMITS[editing], value;
    if (timed) {
      // At the longest time only 0 seconds is possible
      var longest = minuteWheel.value() >= limits[1] / 60;
      if (longest !== atLongest) { atLongest = longest; secondWheel.set(0, longest ? 0 : 59, longest ? 0 : secondWheel.value()); }
      value = minuteWheel.value() * 60 + secondWheel.value();
    } else value = countWheel.value();
    put(amount, timed ? compact(value) : value);
    fit(amount, 338);
    // A work period needs at least one second
    save.disabled = value < limits[0] || value > limits[1];
    save.value = value;
  };
  var minuteWheel = makeWheel(find("minutes"), "Minutes", showAmount);
  var secondWheel = makeWheel(find("seconds"), "Seconds", showAmount);
  var countWheel = makeWheel(find("count"), "Number", showAmount);

  var edit = function (key) {
    var timed = isTime(key), view = views.editor;
    editing = null;
    view.setAttribute("data-phase", key);
    view.setAttribute("data-kind", timed ? "time" : "count");
    put(find("editor-bar"), timed ? "Duration" : "How Many");
    put(find("editor-title"), EDITORS[key][0]);
    put(find("editor-about"), EDITORS[key][1]);
    find("editor-icon").setAttribute("data-icon", key);
    if (timed) {
      atLongest = config[key] >= LIMITS[key][1];
      minuteWheel.set(0, LIMITS[key][1] / 60, Math.floor(config[key] / 60));
      secondWheel.set(0, atLongest ? 0 : 59, config[key] % 60);
    } else countWheel.set(LIMITS[key][0], LIMITS[key][1], config[key]);
    editing = key;
    showAmount();
    open("editor");
  };
  each(demo.querySelectorAll("[data-edit]"), function (card) {
    card.addEventListener("click", function () { edit(card.getAttribute("data-edit")); });
  });
  find("cancel").addEventListener("click", function () { open("home"); });
  save.addEventListener("click", function () { config[editing] = Number(save.value); open("home"); });

  // MARK: Summary

  var el = function (parent, tag, name, text) {
    var node = document.createElement(tag);
    if (name) node.className = name;
    if (text !== undefined) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  var symbol = function (parent, id, box) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    svg.setAttribute("viewBox", box);
    svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#" + id);
    svg.appendChild(use);
    parent.appendChild(svg);
  };
  // An icon on a circle of its color
  var tinted = function (parent, kind) {
    var circle = el(parent, "span", "tint");
    circle.setAttribute("data-phase", kind);
    if (kind === "ready") return symbol(circle, "bf-get-ready", READY_BOX);
    el(circle, "canvas").setAttribute("data-icon", kind);
  };
  var PLAY_BOX = "10.16 -64.83 51.92 59.2", PAUSE_BOX = "7 -65.23 48.96 60.01", READY_BOX = "7 -73.24 76.01 76.02", CHECK_BOX = "7 -74.71 78.96 78.96";

  var showSummary = function () {
    var log = session.log, trained = 0, skipped = 0, spent = { work: 0, rest: 0, next: 0, ready: 0 };
    log.forEach(function (step) {
      trained += step.actual;
      spent[step.phase] += step.actual;
      step.skipped = step.actual < step.planned - .5;
      if (step.skipped) skipped += step.planned - step.actual;
    });
    finishedAt = performance.now();
    trainedToday.push(trained);

    // "Tuesday, December 8 · 7:42 – 8:20 PM"
    var start = session.date, end = new Date(), hours = function (date) { return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, " "); };
    var from = hours(start), to = hours(end);
    var times = from === to ? to : (from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from) + " – " + to;
    put(find("day"), start.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + " · " + times);
    put(find("planned"), "Planned " + clock(totalSeconds()) + (Math.round(skipped) > 0 ? " · Skipped " + clock(Math.round(skipped)) : ""));

    // This week, with the workouts done here since the page was opened
    var days = find("days"), today = (end.getDay() + 6) % 7, week = trainedToday.reduce(function (sum, s) { return sum + Math.round(s); }, 0);
    days.textContent = "";
    "MTWTFSS".split("").forEach(function (letter, i) {
      var day = el(days, "div", i === today ? "today" : i > today ? "ahead" : "");
      el(day, "span", "", letter);
      var mark = el(day, "i");
      if (i === today) symbol(mark, "bf-completed", CHECK_BOX);
      el(day, "small", "", i === today ? minutes(week, true) : "");
    });
    put(find("week"), trainedToday.length + (trainedToday.length === 1 ? " workout · " : " workouts · ") + minutes(week) + " this week");

    var kinds = ["work", "rest", "next", "ready"].filter(function (phase) { return spent[phase] >= .5; });
    var all = Math.max(1, kinds.reduce(function (sum, phase) { return sum + spent[phase]; }, 0));
    var bar = find("split"), list = find("split-list"), legend = find("legend");
    bar.textContent = list.textContent = legend.textContent = "";
    kinds.forEach(function (phase) {
      var piece = el(bar, "i"), share = Math.round(spent[phase] / all * 100);
      piece.setAttribute("data-phase", phase);
      piece.style.flexGrow = spent[phase] / all;
      var item = el(list, "li");
      tinted(item, phase);
      el(item, "span", "", NAMES[phase]);
      el(item, "b", "", clock(Math.round(spent[phase])));
      el(item, "small", "", share < 1 ? "<1%" : share + "%");
      var note = el(legend, "li");
      note.setAttribute("data-phase", phase);
      el(note, "i");
      el(note, "span", "", NAMES[phase]);
      el(note, "b", "", clock(Math.round(spent[phase])));
    });
    if (Math.round(skipped) > 0) {
      var last = el(legend, "li", "skipped");
      el(last, "i");
      el(last, "span", "", "Skipped");
      el(last, "b", "", clock(Math.round(skipped)));
    }

    var tiles = find("tiles");
    tiles.textContent = "";
    [
      ["exercises", config.exercises, "Exercises"], ["rounds", config.exercises * config.rounds, "Rounds"],
      ["work", spent.work > 0 ? "1 : " + ((spent.rest + spent.next) / spent.work).toFixed(1) : "—", "Work : Rest"],
      ["", session.pauses ? session.pauses + " · " + clock(Math.round(session.pausedFor)) : "None", "Pauses"]
    ].forEach(function (tile) {
      var card = el(tiles, "div", "card");
      if (tile[0]) tinted(card, tile[0]); else symbol(el(card, "span", "tint plain"), "bf-pause", PAUSE_BOX);
      el(card, "b", "", tile[1]);
      el(card, "span", "", tile[2]);
    });

    // One row for each exercise: Get Ready starts the first, and the rest after an exercise ends its row
    var rows = [[]], works = 0;
    log.forEach(function (step) {
      if (step.phase === "work" && works === config.rounds) { rows.push([]); works = 0; }
      rows[rows.length - 1].push(step);
      if (step.phase === "work") works++;
    });
    var sum = function (row) { return row.reduce(function (s, step) { return s + step.planned; }, 0); };
    timeline = { rows: rows, canvases: [], longest: Math.max.apply(null, rows.map(sum).concat(1)), most: Math.max.apply(null, rows.map(function (row) { return row.length; })), total: rows.reduce(function (s, row) { return s + sum(row); }, 0), steps: log.length };
    var lanes = find("lanes");
    lanes.textContent = "";
    rows.forEach(function (row, i) {
      var lane = el(lanes, "div", "lane");
      el(lane, "span", "", "Ex " + (i + 1));
      timeline.canvases.push(el(lane, "canvas"));
    });
    find("scroll").scrollTop = 0;
    session.trained = trained;
  };

  var drawSummary = function (now) {
    var since = still.matches ? 99 : (now - finishedAt) / 1000;
    summaryRing.track(canvasFor(find("trophy"), 156), "rgba(255, 255, 255, .12)");
    summaryRing.fill(find("trophy").getContext("2d"), clamp((since - .35) / 1.1, 0, 1), "#30D158");
    // The time trained counts up
    put(find("clock"), clock(Math.round(session.trained * (1 - Math.pow(1 - clamp((since - .75) / 1.5, 0, 1), 2)))));
    // The whole workout replays in a few seconds, however long it was
    var shown = clamp((since - 1.8) / clamp(timeline.steps * .08, 1.5, 3.5), 0, 1) * timeline.total, before = 0;
    var gap = timeline.most > 1 ? Math.min(2, 282 * .15 / (timeline.most - 1)) : 0;
    var width = Math.max(0, 282 - gap * (timeline.most - 1)) / timeline.longest;
    timeline.rows.forEach(function (row, i) {
      var context = canvasFor(timeline.canvases[i], 282, 16), x = 0;
      row.forEach(function (step) {
        var w = Math.max(2, step.planned * width), part = step.planned ? clamp((shown - before) / step.planned, 0, 1) : 1;
        var solid = Math.min(w * part, w * (step.planned ? Math.min(1, step.actual / step.planned) : 1));
        context.save();
        roundRect(context, x, 0, w, 16, Math.min(4, w / 2));
        context.clip();
        context.fillStyle = context.strokeStyle = COLORS[step.phase];
        context.fillRect(x, 0, solid, 16);
        if (step.skipped && w * part > solid) {
          context.beginPath();
          context.rect(x + solid, 0, w * part - solid, 16);
          context.clip();
          context.lineWidth = 1.6;
          context.beginPath();
          for (var s = x + solid - 16; s < x + w; s += 4.5) { context.moveTo(s, 16); context.lineTo(s + 16, 0); }
          context.stroke();
        }
        context.restore();
        x += w + gap;
        before += step.planned;
      });
    });
  };
  var roundRect = function (context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  };

  // MARK: Buttons

  find("open-settings").addEventListener("click", function () { open("settings"); });
  find("close-settings").addEventListener("click", function () { open("home"); });
  find("sound").addEventListener("click", function () { setSound(!config.sound); });
  find("mute").addEventListener("click", function () { setSound(!config.sound); });
  find("skip").addEventListener("click", skip);
  find("finish").addEventListener("click", endSession);

  var popover = find("about-time"), menu = find("menu");
  find("info").addEventListener("click", function () {
    var show = popover.hidden;
    closePopups();
    if (show) showPopup(popover, find("info"));
  });
  // The Voice and Get Ready Duration menus
  var MENUS = {
    voice: [["female", "Female"], ["male", "Male"]],
    ready: [5, 10, 15, 20, 30].map(function (s) { return [s, compact(s)]; })
  };
  each(demo.querySelectorAll("[data-choose]"), function (row) {
    row.addEventListener("click", function (event) {
      var key = row.getAttribute("data-choose"), show = menu.hidden || menu.key !== key;
      closePopups();
      if (!show) return;
      menu.key = key;
      menu.textContent = "";
      MENUS[key].forEach(function (choice) {
        var button = el(menu, "button", "", choice[1]);
        button.type = "button";
        button.setAttribute("role", "menuitemradio");
        button.setAttribute("aria-checked", String(config[key] === choice[0]));
        button.addEventListener("click", function () { config[key] = choice[0]; closePopups(); showHome(); row.focus({ preventScroll: true }); });
      });
      menu.style.top = (row.offsetTop + row.offsetParent.offsetTop + row.offsetHeight - 4 * scale) + "px";
      showPopup(menu, row);
      if (event.detail === 0) menu.querySelector("[aria-checked=true]").focus({ preventScroll: true });
    });
  });
  document.addEventListener("pointerdown", function (event) {
    if (!app.contains(event.target)) closePopups();
  });

  // Leaving the workout needs a pause first, and asks
  var alertBox = find("alert");
  var showAlert = function (show) {
    alertBox.classList.toggle("open", show);
    alertBox.inert = !show;
    sessionView.inert = show;
    if (show) alertBox.querySelector("[data-stay]").focus({ preventScroll: true });
  };
  homeButton.addEventListener("click", function () { showAlert(true); });
  find("stay").addEventListener("click", function () { showAlert(false); homeButton.focus({ preventScroll: true }); });
  each(demo.querySelectorAll("[data-leave]"), function (button) {
    button.addEventListener("click", function () { showAlert(false); endSession(); });
  });

  demo.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (!popover.hidden || !menu.hidden) closePopups();
    else if (alertBox.classList.contains("open")) find("stay").click();
    else if (current === "editor" || current === "settings") open("home");
  });

  // MARK: Page

  // The browser opens the audio only inside a touch or click, so each one tries while it is closed
  ["pointerup", "touchend", "click", "keydown"].forEach(function (type) {
    app.addEventListener(type, function () { sound.wake(); }, { passive: true });
  });

  // The workout pauses when the page goes to the background, where the browser would stop it
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { release(false); pause(); } else wakeUp();
  });

  var measure = function () {
    scale = app.clientWidth / 402;
    sharpness = Math.min(3, window.devicePixelRatio || 1);
    if (!scale) return;
    drawTracks();
    [minuteWheel, secondWheel, countWheel].forEach(function (wheel) { wheel.place(); });
    if (session && session.phase !== "finished") moveKnob(drag ? drag.offset : 0);
    collectIcons();
    wakeUp();
  };
  if (window.ResizeObserver) new ResizeObserver(measure).observe(app); else window.addEventListener("resize", measure);
  // Zooming the page or changing screens can leave the phone the same size, and need sharper drawings
  window.addEventListener("resize", function () { if (Math.min(3, window.devicePixelRatio || 1) !== sharpness) measure(); });
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (entries) {
      seen = entries[entries.length - 1].isIntersecting;
      if (seen) wakeUp();
    }).observe(app);
  } else seen = true;

  // The phone shows the visitor's own time
  var showTime = function () {
    put(find("now"), new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }).replace(/\s?[AP]\.?M\.?/i, ""));
  };
  showTime();
  setInterval(showTime, 5000);

  measure();
  setSound(true);
  open("home");
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(showHome);
})();
