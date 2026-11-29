(function () {
  const intro = document.getElementById("peel-intro");
  if (!intro) return;

  const strip = intro.querySelector(".peel-intro__strip");
  const pull = intro.querySelector(".peel-intro__pull");
  const skip = intro.querySelector(".peel-intro__skip");
  const forced = new URLSearchParams(location.search).has("peel");
  let seen = false;

  try {
    seen = sessionStorage.getItem("minesa-peel-intro") === "seen";
  } catch {}

  if (seen && !forced) {
    intro.remove();
    return;
  }

  intro.hidden = false;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const openDuration = reducedMotion ? 30 : 720;
  let startX = 0;
  let drag = 0;
  let direction = 1;
  let dragging = false;
  let moved = false;
  let opening = false;
  let suppressClickUntil = 0;

  function focusIntro() {
    if (!opening && document.contains(intro) && !document.querySelector("dialog[open]")) {
      pull.focus({ preventScroll: true });
    }
  }

  if (document.getElementById("loader")) document.addEventListener("loader:done", focusIntro, { once: true });
  else focusIntro();

  document.getElementById("feedback")?.addEventListener("close", focusIntro);

  function markSeen() {
    try {
      sessionStorage.setItem("minesa-peel-intro", "seen");
    } catch {}
  }

  function render() {
    const progress = Math.min(1, Math.abs(drag) / 150);
    intro.style.setProperty("--drag", `${drag}px`);
    intro.style.setProperty("--progress", progress.toFixed(3));
  }

  function finish() {
    markSeen();
    intro.hidden = true;
    intro.remove();
    document.dispatchEvent(new Event("peel-intro:opened"));
  }

  function open() {
    if (opening) return;
    opening = true;
    intro.classList.remove("is-dragging");
    intro.classList.add("is-open");
    intro.style.setProperty("--drag", `${direction * Math.max(Math.abs(drag), innerWidth * 0.36)}px`);
    intro.style.setProperty("--progress", "1");
    setTimeout(finish, openDuration);
  }

  function reset() {
    intro.classList.remove("is-dragging");
    drag = 0;
    render();
  }

  strip.addEventListener("pointerdown", (event) => {
    if (opening) return;
    dragging = true;
    moved = false;
    startX = event.clientX;
    drag = 0;
    intro.classList.add("is-dragging");
    strip.setPointerCapture(event.pointerId);
  });

  strip.addEventListener("pointermove", (event) => {
    if (!dragging || opening) return;
    drag = event.clientX - startX;
    if (Math.abs(drag) > 4) moved = true;
    if (drag !== 0) direction = drag > 0 ? 1 : -1;
    render();
  });

  function release(event) {
    if (!dragging || opening) return;
    dragging = false;
    if (strip.hasPointerCapture(event.pointerId)) strip.releasePointerCapture(event.pointerId);
    if (moved) suppressClickUntil = performance.now() + 350;
    Math.abs(drag) > 92 ? open() : reset();
  }

  strip.addEventListener("pointerup", release);
  strip.addEventListener("pointercancel", release);

  function clickOpen() {
    if (performance.now() >= suppressClickUntil) open();
  }

  strip.addEventListener("click", clickOpen);
  pull.addEventListener("click", clickOpen);

  skip.addEventListener("click", open);

  addEventListener("keydown", (event) => {
    if (!document.contains(intro) || opening) return;
    if (document.querySelector("dialog[open]")) return;

    if (event.key === "Tab") {
      const active = document.activeElement;
      if (event.shiftKey && (active === pull || !intro.contains(active))) {
        event.preventDefault();
        skip.focus();
      } else if (!event.shiftKey && (active === skip || !intro.contains(active))) {
        event.preventDefault();
        pull.focus();
      }
      return;
    }

    if (event.key === "Escape" && !document.getElementById("loader")) open();
  });
})();
