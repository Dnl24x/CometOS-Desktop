const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const toast = $("#toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2400);
}

// Clock face
for (let i = 0; i < 60; i++) {
  const tick = document.createElement("span");
  tick.className = `clock-tick${i % 5 === 0 ? " major" : ""}`;
  tick.style.transform = `rotate(${i * 6}deg)`;
  $("#clockTicks").appendChild(tick);
}

for (let i = 1; i <= 12; i++) {
  const angle = (i * 30 - 90) * Math.PI / 180;
  const number = document.createElement("span");
  number.className = "clock-number";
  number.textContent = i;
  number.style.left = `${50 + Math.cos(angle) * 40}%`;
  number.style.top = `${50 + Math.sin(angle) * 40}%`;
  $("#clockNumbers").appendChild(number);
}

const pad = value => String(value).padStart(2, "0");

function updateClock() {
  const now = new Date();
  const h = now.getHours();
  const m = now.getMinutes();
  const s = now.getSeconds();
  const ms = now.getMilliseconds();

  $("#hourHand").style.transform = `rotate(${((h % 12) + m / 60) * 30}deg)`;
  $("#minuteHand").style.transform = `rotate(${(m + s / 60) * 6}deg)`;
  $("#secondHand").style.transform = `rotate(${(s + ms / 1000) * 6}deg)`;

  const time = `${pad(h)}:${pad(m)}`;
  const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(now);
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "long" }).format(now);

  $("#digitalTime").textContent = time;
  $("#topTime").textContent = time;
  $("#clockDate").textContent = date;
  $("#topDate").textContent = `${weekday}, ${date}`;
  $("#dayLabel").textContent = weekday.toUpperCase();
}

updateClock();
setInterval(updateClock, 100);

// Widgets: always draggable, no Edit mode required
const editButton = $("#editButton");
const widgetTray = $("#widgetTray");
const workspace = $("#workspace");
const placedWidgets = $("#placedWidgets");
const storageKey = "cometos.widgets.v1";

const widgetInfo = {
  focus: {
    title: "Focus",
    body: "<p>It’s never too late to</p><p><strong>lock in.</strong></p><p>Choose one thing and start.</p>"
  },
  tasks: {
    title: "Quick tasks",
    body: `<p class="task-line">◯ Buy groceries</p>
           <p class="task-line">◯ Walk the dog</p>
           <p class="task-line">◯ Watch Netflix</p>`
  },
  schedule: {
    title: "Today",
    body: "<p><strong>11:30 — 12:30</strong></p><p>Design review</p><p>Business meeting</p>"
  },
  stocks: {
    title: "Activity",
    body: `<p>Sample activity</p>
      <svg class="mini-chart" viewBox="0 0 180 36" preserveAspectRatio="none">
        <polyline fill="none" stroke="white" stroke-width="2"
          points="0,26 18,20 35,25 52,12 69,18 87,8 105,22 123,14 140,19 158,7 180,12"/>
      </svg>`
  }
};

function saveWidgets() {
  const widgets = $$(".placed-widget", placedWidgets).map(card => ({
    id: card.dataset.id,
    kind: card.dataset.kind,
    x: parseFloat(card.style.left) || 0,
    y: parseFloat(card.style.top) || 0
  }));

  localStorage.setItem(storageKey, JSON.stringify(widgets));
}

function addWidget(kind, x, y, id = `widget-${Date.now()}-${Math.random().toString(16).slice(2)}`) {
  const info = widgetInfo[kind];
  if (!info) return null;

  const card = document.createElement("article");
  card.className = "placed-widget glass-panel";
  card.dataset.id = id;
  card.dataset.kind = kind;
  card.style.left = `${x}px`;
  card.style.top = `${y}px`;
  card.draggable = true;

  card.innerHTML = `
    <button class="widget-close" type="button" aria-label="Remove widget">×</button>
    <h3>${info.title}</h3>
    <div>${info.body}</div>
  `;

  $(".widget-close", card).addEventListener("click", event => {
    event.stopPropagation();
    card.remove();
    saveWidgets();
  });

  card.addEventListener("dragstart", event => {
    if (event.target.closest(".widget-close")) {
      event.preventDefault();
      return;
    }

    event.dataTransfer.setData("cometos-widget-id", card.dataset.id);
    event.dataTransfer.effectAllowed = "move";
    card.classList.add("dragging");
  });

  card.addEventListener("dragend", () => {
    card.classList.remove("dragging");
  });

  placedWidgets.appendChild(card);
  return card;
}

// Restore previously placed widgets
try {
  const savedWidgets = JSON.parse(localStorage.getItem(storageKey) || "[]");

  savedWidgets.forEach(item => {
    addWidget(item.kind, item.x, item.y, item.id);
  });
} catch {
  localStorage.removeItem(storageKey);
}

// Tray cards are always draggable
$$(".tray-card", widgetTray).forEach(card => {
  card.draggable = true;
});

widgetTray.addEventListener("dragstart", event => {
  const card = event.target.closest(".tray-card");
  if (!card) return;

  event.dataTransfer.setData("cometos-widget-kind", card.dataset.widget);
  event.dataTransfer.effectAllowed = "copy";
});

function getDropPosition(event) {
  const bounds = workspace.getBoundingClientRect();

  const x = Math.max(
    10,
    Math.min(event.clientX - bounds.left - 100, bounds.width - 220)
  );

  const y = Math.max(
    10,
    Math.min(event.clientY - bounds.top - 35, bounds.height - 145)
  );

  return { x, y };
}

workspace.addEventListener("dragover", event => {
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
});

workspace.addEventListener("drop", event => {
  event.preventDefault();

  const { x, y } = getDropPosition(event);

  // Moving an existing widget
  const widgetId = event.dataTransfer.getData("cometos-widget-id");

  if (widgetId) {
    const card = $$(".placed-widget", placedWidgets)
      .find(item => item.dataset.id === widgetId);

    if (card) {
      card.style.left = `${x}px`;
      card.style.top = `${y}px`;
      saveWidgets();
    }

    return;
  }

  // Adding a new widget from the tray
  const kind = event.dataTransfer.getData("cometos-widget-kind");

  if (kind && addWidget(kind, x, y)) {
    saveWidgets();
    showToast(`${widgetInfo[kind].title} added.`);
  }
});

// Recycling Bin: deleted widgets are recoverable until permanently cleared.
const trashStorageKey = "cometos.recycle-bin.v1";
let recycledWidgets = [];
try { recycledWidgets = JSON.parse(localStorage.getItem(trashStorageKey) || "[]"); }
catch { recycledWidgets = []; }
function saveTrash() {
  try { localStorage.setItem(trashStorageKey, JSON.stringify(recycledWidgets)); }
  catch (error) { console.warn("CometOS could not save Recycling Bin.", error); }
}
function recycleWidget(card) {
  if (!card) return;
  recycledWidgets.push({
    id: card.dataset.id,
    kind: card.dataset.kind,
    x: parseFloat(card.style.left) || 0,
    y: parseFloat(card.style.top) || 0,
    recycledAt: Date.now()
  });
  card.classList.add("recycling-out");
  saveTrash();
  setTimeout(() => {
    card.remove();
    saveWidgets();
  }, 260);
  showToast("Moved to Recycling Bin.");
}
function openRecycleBin() {
  appTitle.textContent = "Recycling Bin";
  appBackdrop.hidden = false;
  if (!recycledWidgets.length) {
    appContent.innerHTML = '<div class="bin-empty"><span>♲</span><h3>Bin is empty</h3><p>Items you remove from the desktop will appear here.</p></div>';
    return;
  }
  appContent.innerHTML = `
    <div class="bin-toolbar"><span>${recycledWidgets.length} item${recycledWidgets.length === 1 ? "" : "s"}</span><button type="button" id="emptyBinButton">Empty Bin</button></div>
    <div class="bin-items">${recycledWidgets.map((item,index) => {
      const title = widgetInfo[item.kind]?.title || "Widget";
      return `<div class="bin-item"><span class="bin-item-icon">▤</span><span><strong>${title}</strong><small>Desktop widget</small></span><button type="button" data-restore-bin="${index}">Restore</button></div>`;
    }).join("")}</div>`;
  $("#emptyBinButton").addEventListener("click", () => {
    recycledWidgets = [];
    saveTrash();
    openRecycleBin();
    showToast("Recycling Bin emptied.");
  });
  $(".bin-item [data-restore-bin]").forEach(button => button.addEventListener("click", () => {
    const item = recycledWidgets[Number(button.dataset.restoreBin)];
    if (!item) return;
    addWidget(item.kind, item.x, item.y, item.id);
    recycledWidgets.splice(Number(button.dataset.restoreBin), 1);
    saveTrash();
    saveWidgets();
    openRecycleBin();
    showToast("Widget restored to desktop.");
  }));
}
$("#recycleBin").addEventListener("click", openRecycleBin);
$("#dockBinButton").addEventListener("click", openRecycleBin);
$("#recycleBin").addEventListener("dragover", event => {
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";
});
$("#recycleBin").addEventListener("drop", event => {
  event.preventDefault();
  const id = event.dataTransfer.getData("cometos-widget-id");
  const card = $(".placed-widget", placedWidgets).find(item => item.dataset.id === id);
  if (card) recycleWidget(card);
});

// Widget sidebar hide/show controls, with an animated compact desktop state.
const hideWidgetsButton = $("#hideWidgetsButton");
const showWidgetsButton = $("#showWidgetsButton");
function setWidgetsHidden(hidden) {
  document.body.classList.toggle("widgets-hidden", hidden);
  hideWidgetsButton.setAttribute("aria-expanded", String(!hidden));
  showWidgetsButton.setAttribute("aria-hidden", String(!hidden));
}
hideWidgetsButton.addEventListener("click", () => setWidgetsHidden(true));
showWidgetsButton.addEventListener("click", () => setWidgetsHidden(false));

// Wi-Fi and Control Centre are local desktop UI toggles (not hardware controls).
const wifiButton = $("#wifiButton");
const controlWifiToggle = $("#controlWifiToggle");
const controlCentreButton = $("#controlCentreButton");
const controlCentre = $("#controlCentre");
let wifiEnabled = localStorage.getItem("cometos.wifi") !== "off";
let bluetoothEnabled = localStorage.getItem("cometos.bluetooth") !== "off";
function renderWifi() {
  [wifiButton, controlWifiToggle].forEach(button => {
    button.classList.toggle("active", wifiEnabled);
    button.setAttribute("aria-pressed", String(wifiEnabled));
  });
  $("#wifiStatus").textContent = wifiEnabled ? "Wi-Fi" : "Offline";
  $("#controlWifiLabel").textContent = wifiEnabled ? "Connected" : "Off";
}
function renderBluetooth() {
  $("#bluetoothToggle").classList.toggle("active", bluetoothEnabled);
  $("#bluetoothToggle").setAttribute("aria-pressed", String(bluetoothEnabled));
  $("#bluetoothLabel").textContent = bluetoothEnabled ? "On" : "Off";
}
function toggleWifi() {
  wifiEnabled = !wifiEnabled;
  localStorage.setItem("cometos.wifi", wifiEnabled ? "on" : "off");
  renderWifi();
}
wifiButton.addEventListener("click", toggleWifi);
controlWifiToggle.addEventListener("click", toggleWifi);
$("#bluetoothToggle").addEventListener("click", () => {
  bluetoothEnabled = !bluetoothEnabled;
  localStorage.setItem("cometos.bluetooth", bluetoothEnabled ? "on" : "off");
  renderBluetooth();
});
renderWifi();
renderBluetooth();
controlCentreButton.addEventListener("click", event => {
  event.stopPropagation();
  const opening = controlCentre.hidden;
  controlCentre.hidden = !opening;
  controlCentreButton.setAttribute("aria-expanded", String(opening));
});
controlCentre.addEventListener("click", event => event.stopPropagation());
document.addEventListener("click", event => {
  if (!controlCentre.hidden && !controlCentre.contains(event.target) && event.target !== controlCentreButton) {
    controlCentre.hidden = true;
    controlCentreButton.setAttribute("aria-expanded", "false");
  }
});
$("#brightnessSlider").addEventListener("input", event => {
  document.documentElement.style.setProperty("--desktop-brightness", Number(event.target.value) / 100);
});
$("#soundSlider").addEventListener("input", event => {
  const volume = Number(event.target.value) / 100;
  document.querySelectorAll("audio, video").forEach(media => { media.volume = volume; });
  $("#soundSlider").style.setProperty("--sound-level", `${event.target.value}%`);
});

// Edit now only controls the visual editing state
editButton.addEventListener("click", () => {
  const editing = document.body.classList.toggle("editing");

  editButton.setAttribute("aria-pressed", String(editing));
  editButton.textContent = editing ? "Done" : "Edit";

  showToast(editing ? "Desktop editing enabled." : "Desktop editing finished.");
});

// In-page CometOS apps
const appBackdrop = $("#appWindowBackdrop");
const appTitle = $("#appWindowTitle");
const appContent = $("#appWindowContent");
const appWindow = $(".app-window");
let activeAppName = null;
let appOriginElement = null;
let appIsMinimized = false;
let appWindowBusy = false;

function getWindowFlight(sourceElement) {
  if (!sourceElement) return { x: 0, y: 0, sx: .88, sy: .88 };
  const source = sourceElement.getBoundingClientRect();
  const target = appWindow.getBoundingClientRect();
  return {
    x: source.left + source.width / 2 - (target.left + target.width / 2),
    y: source.top + source.height / 2 - (target.top + target.height / 2),
    sx: Math.max(.04, source.width / Math.max(target.width, 1)),
    sy: Math.max(.04, source.height / Math.max(target.height, 1))
  };
}

function playWindowArrival(sourceElement) {
  appBackdrop.hidden = false;
  appBackdrop.classList.remove("is-closing", "is-minimizing", "is-maximized");
  appWindow.classList.remove("is-closing", "is-minimizing", "is-opening", "is-origin-opening", "is-maximized");
  appWindow.getAnimations().forEach(animation => animation.cancel());

  // Measure only after the hidden backdrop is back in layout.
  requestAnimationFrame(() => {
    const flight = getWindowFlight(sourceElement);
    appWindow.animate([
      {
        opacity: .18,
        transform: `translate3d(${flight.x}px,${flight.y}px,0) scale(${flight.sx},${flight.sy})`,
        borderRadius: "18px",
        filter: "blur(3px)"
      },
      {
        opacity: 1,
        transform: "translate3d(0,0,0) scale(1)",
        borderRadius: "24px",
        filter: "blur(0)"
      }
    ], {
      duration: 560,
      easing: "cubic-bezier(.16,1,.3,1)",
      fill: "both"
    });
  });
}

function restoreMinimizedApp() {
  if (!appIsMinimized || !activeAppName) return;
  appIsMinimized = false;
  playWindowArrival(appOriginElement);
}

function openApp(name, sourceElement) {
  if (appWindowBusy) return;
  if (appIsMinimized && activeAppName === name) {
    restoreMinimizedApp();
    return;
  }
  if (!appBackdrop.hidden && activeAppName === name) return;

  activeAppName = name;
  appOriginElement = sourceElement || null;
  appIsMinimized = false;
  appTitle.textContent = name;
  playWindowArrival(appOriginElement);

  if (name === "Notes") {
    appContent.innerHTML = `<textarea class="notes-area" id="notesArea" placeholder="Write a note..."></textarea>`;
    const notes = $("#notesArea");
    notes.value = localStorage.getItem("cometos.notes") || "";
    notes.addEventListener("input", () => localStorage.setItem("cometos.notes", notes.value));
  } else if (name === "Music") {
    appContent.innerHTML = `
      <div class="app-empty-state">
        <div class="app-large-symbol">♫</div>
        <h3>Comet Music</h3>
        <p>Choose an audio file from your device to play it here.</p>
        <input type="file" id="audioFile" accept="audio/*">
        <audio id="audioPlayer" controls></audio>
      </div>`;
    $("#audioFile").addEventListener("change", event => {
      const file = event.target.files[0];
      if (file) $("#audioPlayer").src = URL.createObjectURL(file);
    });
  } else if (name === "Gallery") {
    appContent.innerHTML = `
      <div class="app-empty-state">
        <div class="app-large-symbol">◈</div>
        <h3>Gallery</h3>
        <p>Select an image to preview it.</p>
        <input type="file" id="imageFile" accept="image/*">
        <img class="gallery-preview" id="galleryPreview" alt="Selected image preview" hidden>
      </div>`;
    $("#imageFile").addEventListener("change", event => {
      const file = event.target.files[0];
      if (!file) return;
      const preview = $("#galleryPreview");
      preview.src = URL.createObjectURL(file);
      preview.hidden = false;
    });
  } else if (name === "Browser") {
    appContent.innerHTML = `
      <form class="browser-form" id="browserForm">
        <h3>Open a website</h3>
        <p>Enter a web address to open it in a new tab.</p>
        <input id="websiteAddress" type="text" inputmode="url" autocomplete="url" placeholder="example.com" required>
        <button type="submit">Open website ↗</button>
      </form>`;
    $("#browserForm").addEventListener("submit", event => {
      event.preventDefault();
      let address = $("#websiteAddress").value.trim();
      if (!/^https?:\/\//i.test(address)) address = `https://${address}`;
      try {
        const parsed = new URL(address);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Unsupported address");
        window.open(parsed.href, "_blank", "noopener,noreferrer");
      } catch {
        showToast("Enter a valid website address.");
      }
    });
  } else {
    appContent.innerHTML = `
      <div class="files-view">
        <p class="files-path">CometOS / Home</p>
        <button type="button" class="file-row">📁 Documents</button>
        <button type="button" class="file-row">📁 Downloads</button>
        <button type="button" class="file-row">📁 Pictures</button>
        <p class="files-note">This is a visual file-browser concept.</p>
      </div>`;
  }
}

$$("[data-open]").forEach(button => {
  button.addEventListener("click", () => openApp(button.dataset.open, button));
});

function dismissAppWindow(mode = "close") {
  if (appBackdrop.hidden || appWindowBusy) return;
  appWindowBusy = true;
  appWindow.classList.remove("is-maximized", "is-origin-opening", "is-opening", "is-closing", "is-minimizing");
  appBackdrop.classList.remove("is-maximized", "is-closing", "is-minimizing");
  appWindow.getAnimations().forEach(animation => animation.cancel());

  if (mode === "minimize") {
    // Animate the live window back into the exact icon that launched it.
    const flight = getWindowFlight(appOriginElement);
    appIsMinimized = true;
    appBackdrop.classList.add("is-minimizing");
    const animation = appWindow.animate([
      {
        opacity: 1,
        transform: "translate3d(0,0,0) scale(1)",
        borderRadius: "24px",
        filter: "blur(0)"
      },
      {
        opacity: .12,
        transform: `translate3d(${flight.x}px,${flight.y}px,0) scale(${flight.sx},${flight.sy})`,
        borderRadius: "18px",
        filter: "blur(2px)"
      }
    ], {
      duration: 560,
      easing: "cubic-bezier(.72,0,.84,.22)",
      fill: "both"
    });
    animation.onfinish = () => {
      appBackdrop.hidden = true;
      appBackdrop.classList.remove("is-minimizing");
      animation.cancel();
      appWindowBusy = false;
    };
  } else {
    appIsMinimized = false;
    appBackdrop.classList.add("is-closing");
    const animation = appWindow.animate([
      { opacity: 1, transform: "translateY(0) scale(1)", filter: "blur(0)" },
      { opacity: 0, transform: "translateY(10px) scale(.88)", filter: "blur(5px)" }
    ], {
      duration: 300,
      easing: "cubic-bezier(.4,0,.8,.25)",
      fill: "both"
    });
    animation.onfinish = () => {
      appBackdrop.hidden = true;
      appBackdrop.classList.remove("is-closing");
      animation.cancel();
      activeAppName = null;
      appOriginElement = null;
      appWindowBusy = false;
    };
  }
}

$(".window-lights").addEventListener("click", event => {
  const control = event.target.closest("[data-window-action]");
  if (!control) return;
  const action = control.dataset.windowAction;
  if (action === "close") dismissAppWindow("close");
  if (action === "minimize") dismissAppWindow("minimize");
  if (action === "maximize") {
    const maximized = appWindow.classList.toggle("is-maximized");
    appBackdrop.classList.toggle("is-maximized", maximized);
    control.title = maximized ? "Restore window" : "Full screen";
    control.setAttribute("aria-label", maximized ? "Restore window" : "Toggle full screen");
  }
});

appBackdrop.addEventListener("click", event => {
  if (event.target === appBackdrop) dismissAppWindow("close");
});

// CometOS system menu
const brandButton = $("#brandButton");

let systemMenu = null;
let systemMenuClosing = false;
function closeSystemMenu() {
  if (!systemMenu || systemMenuClosing) return;
  systemMenuClosing = true;
  const closingMenu = systemMenu;
  systemMenu = null;
  closingMenu.classList.add("is-closing");
  window.setTimeout(() => {
    closingMenu.remove();
    systemMenuClosing = false;
  }, 220);
}

brandButton.addEventListener("click", event => {
  event.stopPropagation();

  if (systemMenu) {
    closeSystemMenu();
    return;
  }

  systemMenu = document.createElement("div");
  systemMenu.className = "comet-system-menu glass-panel";

  systemMenu.innerHTML = `
    <div class="system-menu-heading">
      <strong>CometOS</strong>
      <small>System menu</small>
    </div>
    <button data-action="settings">⚙ Settings</button>
    <button data-action="sleep">☾ Sleep</button>
    <button data-action="restart">↻ Restart</button>
    <button data-action="shutdown" class="shutdown-option">⏻ Shut down</button>
  `;

  document.body.appendChild(systemMenu);

  systemMenu.addEventListener("click", event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;

    if (action === "settings") {
      $("#openSettings").click();
    }

    if (action === "sleep") {
      showToast("CometOS is going to sleep...");
      document.body.classList.add("sleeping");
    }

    if (action === "restart") {
      showToast("Restarting CometOS...");
      setTimeout(() => location.reload(), 1000);
    }

    if (action === "shutdown") {
      showToast("CometOS has shut down.");
      document.body.classList.add("shutdown-screen");
    }

    closeSystemMenu();
  });
});

document.addEventListener("click", event => {
  if (systemMenu && !systemMenu.contains(event.target)) closeSystemMenu();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    dismissAppWindow("close");
    $("#settingsBackdrop").hidden = true;
    closeSystemMenu();
  }
});

// Settings
const settingsBackdrop = $("#settingsBackdrop");

$("#openSettings").addEventListener("click", () => {
  settingsBackdrop.hidden = false;
  $("#closeSettings").focus();
});

$("#closeSettings").addEventListener("click", () => {
  settingsBackdrop.hidden = true;
});

settingsBackdrop.addEventListener("click", event => {
  if (event.target === settingsBackdrop) settingsBackdrop.hidden = true;
});

$("#glassSlider").addEventListener("input", event => {
  const value = Number(event.target.value) / 100;
  document.documentElement.style.setProperty("--glass-power", value);
  document.documentElement.style.setProperty("--glass-blur", `${10 + value * 14}px`);
  window.dispatchEvent(new CustomEvent("comet:glass-power", { detail: value }));
});

$("#motionToggle").addEventListener("change", event => {
  document.body.classList.toggle("reduce-motion", event.target.checked);
});

$("#wallpaperSelect").addEventListener("change", event => {
  const midnight = event.target.value === "midnight";
  document.body.classList.toggle("midnight", midnight);
  window.dispatchEvent(new CustomEvent("comet:wallpaper", { detail: event.target.value }));
});

// Comet AI dock search expands/collapses into a compact pill.
const cometForm = $("#cometForm");
const cometInput = $("#cometInput");
const collapseCometButton = $("#collapseCometButton");
function setCometCollapsed(collapsed) {
  cometForm.classList.toggle("comet-collapsed", collapsed);
  cometForm.setAttribute("aria-label", collapsed ? "Comet AI collapsed" : "Comet AI");
  collapseCometButton.setAttribute("aria-label", collapsed ? "Expand Comet AI" : "Collapse Comet AI");
  collapseCometButton.textContent = collapsed ? "✦" : "−";
  if (!collapsed) setTimeout(() => cometInput.focus(), 280);
}
collapseCometButton.addEventListener("click", () => setCometCollapsed(!cometForm.classList.contains("comet-collapsed")));
cometForm.addEventListener("submit", event => {
  event.preventDefault();
  const prompt = cometInput.value.trim();
  if (!prompt) return;
  showToast(`Comet AI demo: “${prompt}”`);
  cometInput.value = "";
});

// Persist appearance settings between visits
const appearanceStorageKey = "cometos.appearance.v1";
function saveAppearance() {
  const appearance = {
    glass: $("#glassSlider").value,
    reduceMotion: $("#motionToggle").checked,
    wallpaper: $("#wallpaperSelect").value
  };
  try { localStorage.setItem(appearanceStorageKey, JSON.stringify(appearance)); }
  catch (error) { console.warn("CometOS could not save appearance settings.", error); }
}
try {
  const savedAppearance = JSON.parse(localStorage.getItem(appearanceStorageKey) || "null");
  if (savedAppearance) {
    if (Number.isFinite(Number(savedAppearance.glass))) {
      $("#glassSlider").value = String(Math.max(0, Math.min(100, Number(savedAppearance.glass))));
      $("#glassSlider").dispatchEvent(new Event("input", { bubbles: true }));
    }
    $("#motionToggle").checked = Boolean(savedAppearance.reduceMotion);
    $("#motionToggle").dispatchEvent(new Event("change", { bubbles: true }));
    if (["silver", "midnight"].includes(savedAppearance.wallpaper)) {
      $("#wallpaperSelect").value = savedAppearance.wallpaper;
      $("#wallpaperSelect").dispatchEvent(new Event("change", { bubbles: true }));
    }
  }
} catch (error) {
  console.warn("CometOS appearance settings could not be restored.", error);
}
$("#glassSlider").addEventListener("input", saveAppearance);
$("#motionToggle").addEventListener("change", saveAppearance);
$("#wallpaperSelect").addEventListener("change", saveAppearance);
