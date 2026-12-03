/* Wippix automatic device layout detection.
   Prefer device identity as well as viewport width so mobile browsers using
   "Desktop site" still receive the phone layout. */
(() => {
  const mobileUserAgent = /Android|iPhone|iPad|iPod|Mobile|Windows Phone|IEMobile/i;
  const widthQuery = window.matchMedia("(max-width: 760px)");
  const coarseQuery = window.matchMedia("(pointer: coarse)");
  const mobileQuery = window.matchMedia("(max-width: 760px), (pointer: coarse)");
  const previewMode = new URLSearchParams(window.location.search).get("wippix-preview-device");
  const isMobileDevice = () => {
    if (previewMode === "mobile") return true;
    if (previewMode === "desktop") return false;
    const ua = navigator.userAgent || "";
    const uaDataMobile = navigator.userAgentData?.mobile === true;
    const phoneOrTabletUA = mobileUserAgent.test(ua);
    const compactViewport = widthQuery.matches;
    const touchSizedViewport = coarseQuery.matches && window.innerWidth <= 1024;
    return uaDataMobile || phoneOrTabletUA || compactViewport || touchSizedViewport;
  };

  const applyDeviceMode = () => {
    const mode = isMobileDevice() ? "mobile" : "desktop";
    document.documentElement.dataset.device = mode;
    document.body.dataset.device = mode;
  };

  applyDeviceMode();
  const refreshLayout = () => {
    applyDeviceMode();
    window.dispatchEvent(new Event("resize"));
  };

  [widthQuery, coarseQuery].forEach(query => {
    if (typeof query.addEventListener === "function") query.addEventListener("change", refreshLayout);
    else query.addListener(refreshLayout);
  });
  window.addEventListener("orientationchange", refreshLayout);
  window.visualViewport?.addEventListener("resize", refreshLayout);

  const widgetButton = document.getElementById("mobileWidgetsButton");
  const sidebar = document.getElementById("widgetSidebar");
  const hideButton = document.getElementById("hideWidgetsButton");

  if (widgetButton && sidebar) {
    const setWidgetsOpen = open => {
      if (open) document.body.classList.remove("widgets-hidden");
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
    [widthQuery, coarseQuery].forEach(query => {
      if (typeof query.addEventListener === "function") query.addEventListener("change", () => setWidgetsOpen(false));
      else query.addListener(() => setWidgetsOpen(false));
    });
    window.addEventListener("wippix:widget-added", () => setWidgetsOpen(false));
  }
})();
