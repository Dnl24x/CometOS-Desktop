/* Cursor-only dock magnification. The buttons keep their flex positions. */
(() => {
  const dock = document.querySelector(".desktop-shell .dock");
  if (!dock) return;

  const icons = Array.from(dock.querySelectorAll(".dock-app"));
  if (!icons.length) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = window.matchMedia("(hover: none), (pointer: coarse)");
  let pointerX = null;
  let frameId = 0;

  const reset = () => {
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
    pointerX = null;
    for (const icon of icons) {
      icon.style.setProperty("--dock-scale", "1");
      icon.style.setProperty("--dock-lift", "0px");
      icon.style.zIndex = "";
    }
  };

  const renderMagnification = () => {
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

    const radius = window.matchMedia("(max-width: 620px)").matches ? 94 : 148;
    for (const icon of icons) {
      const rect = icon.getBoundingClientRect();
      // Scaling is centred, so the horizontal centre stays fixed and never jitters.
      const centreX = rect.left + rect.width / 2;
      const proximity = Math.max(0, 1 - Math.abs(pointerX - centreX) / radius);
      const eased = proximity * proximity * (3 - 2 * proximity);
      const scale = 1 + 0.64 * eased;
      const lift = 17 * eased;
      icon.style.setProperty("--dock-scale", scale.toFixed(3));
      icon.style.setProperty("--dock-lift", (-lift).toFixed(1) + "px");
      icon.style.zIndex = String(10 + Math.round(eased * 20));
    }
  };

  dock.addEventListener("pointermove", event => {
    if (
      (event.pointerType && event.pointerType !== "mouse" && event.pointerType !== "pen") ||
      reducedMotion.matches ||
      coarsePointer.matches ||
      document.body.classList.contains("reduce-motion")
    ) {
      reset();
      return;
    }
    pointerX = event.clientX;
    if (!frameId) frameId = window.requestAnimationFrame(renderMagnification);
  }, { passive: true });

  dock.addEventListener("pointerleave", reset, { passive: true });
  dock.addEventListener("pointercancel", reset, { passive: true });
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
})();
