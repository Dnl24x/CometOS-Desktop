/* Stable macOS-style dock magnification using untransformed layout centres. */
(() => {
  const dock = document.querySelector(".desktop-shell .dock");
  if (!dock) return;

  const icons = Array.from(dock.querySelectorAll(".dock-app"));
  if (icons.length !== 6) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = window.matchMedia("(hover: none), (pointer: coarse)");
  let pointerX = null;
  let frameId = 0;
  let centres = [];

  const clearMagnification = () => {
    for (const icon of icons) {
      icon.style.removeProperty("--dock-scale");
      icon.style.removeProperty("--dock-lift");
      icon.style.zIndex = "";
    }
  };

  const reset = () => {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
    pointerX = null;
    clearMagnification();
  };

  // Read the real layout once, before applying any transforms. These centres
  // remain stable while icons scale, so the magnification cannot feed back.
  const measureCentres = () => {
    reset();
    centres = icons.map(icon => {
      const rect = icon.getBoundingClientRect();
      return rect.left + rect.width / 2;
    });
  };

  const render = () => {
    frameId = 0;
    if (
      pointerX === null ||
      reducedMotion.matches ||
      coarsePointer.matches ||
      document.body.classList.contains("reduce-motion")
    ) {
      reset();
      return;
    }

    const radius = window.matchMedia("(max-width: 620px)").matches ? 92 : 152;

    icons.forEach((icon, index) => {
      const distance = Math.abs(pointerX - centres[index]);
      const proximity = Math.max(0, 1 - distance / radius);
      const eased = proximity * proximity * (3 - 2 * proximity);
      const scale = 1 + 0.60 * eased;
      const lift = 18 * eased;

      icon.style.setProperty("--dock-scale", scale.toFixed(3));
      icon.style.setProperty("--dock-lift", (-lift).toFixed(1) + "px");
      icon.style.zIndex = String(20 + Math.round(eased * 20));
    });
  };

  dock.addEventListener("pointermove", event => {
    if (
      event.pointerType !== "mouse" ||
      reducedMotion.matches ||
      coarsePointer.matches ||
      document.body.classList.contains("reduce-motion")
    ) {
      reset();
      return;
    }

    pointerX = event.clientX;
    if (!frameId) frameId = window.requestAnimationFrame(render);
  }, { passive: true });

  dock.addEventListener("pointerleave", reset, { passive: true });
  dock.addEventListener("pointercancel", reset, { passive: true });
  window.addEventListener("blur", reset);
  window.addEventListener("resize", measureCentres, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
    else measureCentres();
  });

  measureCentres();
})();
