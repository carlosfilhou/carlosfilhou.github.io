/* NearBuy home: plays each feature card's loop while the card is on screen.
   The still image underneath stays when the loop can't play (old browser, no connection). */
(function () {
  var shots = document.querySelectorAll(".shot[data-clip]");
  if (!shots.length || !window.IntersectionObserver) return;

  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var saving = !!(navigator.connection && navigator.connection.saveData);
  var clips = [];

  function label(clip) {
    var key = clip.stopped ? "clipPlay" : "clipPause";
    var lang = document.documentElement.lang.indexOf("pt") === 0 ? "pt" : "en";
    clip.button.setAttribute("data-i18n-label", key);
    clip.button.setAttribute("aria-label", window.PAGE_T[lang][key]);
  }

  function stop(clip, stopped) {
    if (clip.stopped === stopped) return;
    clip.stopped = stopped;
    clip.shot.classList.toggle("stopped", stopped);
    label(clip);
  }

  // Plays or pauses to match what the card needs now.
  function update(clip) {
    var video = clip.video;
    if (clip.stopped || !clip.visible || document.hidden) {
      if (!video.paused) video.pause();
      return;
    }
    if (!video.paused) return;
    if (video.error) video.load();
    var started = video.play();
    if (started) started.catch(function (error) {
      // iPhone in Low Power Mode refuses to start on its own: offer the play button.
      if (error.name === "NotAllowedError") stop(clip, true);
    });
  }

  function updateAll() { clips.forEach(update); }

  shots.forEach(function (shot, index) {
    var video = shot.querySelector("video");
    var title = shot.parentNode.querySelector("h3");
    var button = document.createElement("button");
    button.type = "button";
    button.className = "clip-toggle";
    button.innerHTML = '<svg class="pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.5" height="14" rx="1.2"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.2"/></svg>' +
      '<svg class="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.3v13.4a1 1 0 0 0 1.5.9l11-6.7a1 1 0 0 0 0-1.8l-11-6.7a1 1 0 0 0-1.5.9z"/></svg>';
    // Two sizes: the small one fits computers and 2x phones, where shrinking the large one looks jagged.
    if (video.clientWidth * window.devicePixelRatio <= 468) video.src = video.getAttribute("src").replace(".mp4", "-468.mp4");
    title.id = "clip-" + (index + 1);
    button.setAttribute("aria-describedby", title.id);
    shot.appendChild(button);

    var clip = { shot: shot, video: video, button: button, visible: false, stopped: null };
    clips.push(clip);
    stop(clip, motion.matches || saving);

    // Every loop opens on the still image, so swapping to it after it has started can't be seen.
    video.addEventListener("timeupdate", function () {
      if (video.currentTime > 0) video.classList.add("on");
    });
    shot.addEventListener("click", function () {
      stop(clip, !clip.stopped);
      update(clip);
    });
  });

  function watch(options, change) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        clips.forEach(function (clip) { if (clip.shot === entry.target) change(clip, entry.isIntersecting); });
      });
    }, options);
    clips.forEach(function (clip) { observer.observe(clip.shot); });
  }

  // Download a little before the card shows up; play once about a third of it is on screen.
  watch({ rootMargin: "400px 0px" }, function (clip, near) {
    if (near && !clip.stopped) clip.video.preload = "auto";
  });
  watch({ threshold: 0.35 }, function (clip, visible) {
    clip.visible = visible;
    update(clip);
  });

  document.addEventListener("visibilitychange", updateAll);
  window.addEventListener("pageshow", updateAll);
  if (motion.addEventListener) motion.addEventListener("change", function () {
    clips.forEach(function (clip) { stop(clip, motion.matches); });
    updateAll();
  });
})();
