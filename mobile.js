/* Automatically classify the current Wippix viewport/input as mobile or desktop. */
(() => {
  const mobileQuery = window.matchMedia("(max-width: 760px), (pointer: coarse)");
  const applyDeviceMode = () => {
    const mode = mobileQuery.matches ? "mobile" : "desktop";
    document.body.dataset.device = mode;
    document.documentElement.dataset.device = mode;
  };

  applyDeviceMode();
  if (typeof mobileQuery.addEventListener === "function") {
    mobileQuery.addEventListener("change", applyDeviceMode);
  } else {
    mobileQuery.addListener(applyDeviceMode);
  }

  const widgetButton = document.getElementById("mobileWidgetsButton");
  const sidebar = document.getElementById("widgetSidebar");
  const hideButton = document.getElementById("hideWidgetsButton");

  if (widgetButton && sidebar) {
    const setWidgetsOpen = open => {
      document.body.classList.toggle("mobile-widgets-open", open);
      widgetButton.setAttribute("aria-expanded", String(open));
      widgetButton.textContent = open ? "Close widgets" : "Widgets";
    };

    widgetButton.addEventListener("click", () => {
      setWidgetsOpen(!document.body.classList.contains("mobile-widgets-open"));
    });
    hideButton?.addEventListener("click", () => setWidgetsOpen(false));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setWidgetsOpen(false);
    });
    document.addEventListener("pointerdown", event => {
      if (
        document.body.classList.contains("mobile-widgets-open") &&
        !sidebar.contains(event.target) &&
        !widgetButton.contains(event.target)
      ) setWidgetsOpen(false);
    });
    mobileQuery.addEventListener?.("change", () => setWidgetsOpen(false));
  }
})();
