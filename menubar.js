/* Isolated menu-bar controller. It handles only menu triggers and menu items. */
(() => {
  const menuBar = document.getElementById("desktopMenuBar");
  if (!menuBar) return;

  const definitions = {
    File: [
      { label: "Open Files", action: "file.files" },
      { label: "Open Browser", action: "file.browser" },
      { label: "Open Photos", action: "file.photos" },
      { label: "Open Notes", action: "file.notes" },
      { separator: true },
      { label: "Close Window", action: "window.close", shortcut: "⌘W", window: true }
    ],
    Edit: [
      { label: "Undo", action: "edit.undo", shortcut: "⌘Z" },
      { label: "Redo", action: "edit.redo", shortcut: "⇧⌘Z" },
      { separator: true },
      { label: "Cut", action: "edit.cut", shortcut: "⌘X" },
      { label: "Copy", action: "edit.copy", shortcut: "⌘C" },
      { label: "Paste", action: "edit.paste", shortcut: "⌘V" },
      { label: "Select All", action: "edit.select-all", shortcut: "⌘A" }
    ],
    View: [
      { label: "Hide / Show Widgets", action: "view.widgets" },
      { label: "Hide / Show Desktop Icons", action: "view.icons" },
      { label: "Dock Settings", action: "view.dock-settings" },
      { separator: true },
      { label: "Toggle Full Screen", action: "view.fullscreen", shortcut: "⌃⌘F" },
      { label: "Reload Desktop", action: "view.reload", shortcut: "⌘R" }
    ],
    Go: [
      { label: "Desktop", action: "go.desktop" },
      { label: "Start Menu", action: "go.start" },
      { label: "Files", action: "go.files" },
      { label: "Recycling Bin", action: "go.bin" },
      { label: "Settings", action: "go.settings" }
    ],
    Window: [
      { label: "Minimize", action: "window.minimize", shortcut: "⌘M", window: true },
      { label: "Zoom", action: "window.zoom", window: true },
      { separator: true },
      { label: "Close Window", action: "window.close", shortcut: "⌘W", window: true }
    ],
    Help: [
      { label: "Keyboard Shortcuts", action: "help.shortcuts" },
      { separator: true },
      { label: "About Desktop", action: "help.about" }
    ]
  };

  let openEntry = null;

  const notify = message => {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(() => toast.classList.remove("visible"), 2400);
  };

  const hasWindow = () => {
    const backdrop = document.getElementById("appWindowBackdrop");
    return !!backdrop && !backdrop.hidden;
  };

  const closeEntry = entry => {
    if (!entry) return;
    const trigger = entry.querySelector(".desktop-menu-trigger");
    const panel = entry.querySelector(".desktop-menubar-dropdown");
    trigger?.setAttribute("aria-expanded", "false");
    if (panel) {
      panel.classList.remove("is-open");
      panel.hidden = true;
    }
    if (openEntry === entry) openEntry = null;
  };

  const closeAll = () => {
    menuBar.querySelectorAll(".desktop-menu-item").forEach(closeEntry);
  };

  const openEntryFor = trigger => {
    const entry = trigger.closest(".desktop-menu-item");
    if (!entry) return;
    const panel = entry.querySelector(".desktop-menubar-dropdown");
    if (!panel) return;
    if (openEntry === entry && !panel.hidden) {
      closeEntry(entry);
      return;
    }
    closeAll();
    panel.querySelectorAll("[data-menubar-action]").forEach(button => {
      const definition = (definitions[trigger.dataset.desktopMenu] || [])
        .find(item => item.action === button.dataset.menubarAction);
      button.disabled = !!definition?.window && !hasWindow();
    });
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    openEntry = entry;
    requestAnimationFrame(() => panel.classList.add("is-open"));
  };

  const activeEditor = () => {
    const active = document.activeElement;
    if (!active) return null;
    if (active.matches("textarea")) return active;
    if (active.matches("input") && /^(text|search|url|tel|email|password)$/i.test(active.type)) return active;
    if (active.isContentEditable) return active;
    return null;
  };

  const runEdit = async action => {
    const target = activeEditor();
    if (action === "edit.select-all") {
      if (target && typeof target.select === "function") {
        target.focus();
        target.select();
      } else if (target?.isContentEditable) {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        target.focus();
      } else notify("Select a text field first.");
      return;
    }

    if (action === "edit.undo" || action === "edit.redo") {
      if (!target) { notify("Focus a text field first."); return; }
      target.focus();
      const command = action.endsWith("undo") ? "undo" : "redo";
      if (!document.execCommand(command)) notify("There is nothing to " + command + ".");
      return;
    }

    if (action === "edit.copy" || action === "edit.cut") {
      let selected = "";
      let start = 0, end = 0;
      if (target && typeof target.selectionStart === "number") {
        start = target.selectionStart;
        end = target.selectionEnd;
        selected = target.value.slice(start, end);
      } else selected = window.getSelection()?.toString() || "";
      if (!selected) { notify("Select some text first."); return; }

      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(selected);
        else if (!document.execCommand(action.endsWith("copy") ? "copy" : "cut")) throw new Error("blocked");
      } catch {
        if (target) target.focus();
        try {
          if (!document.execCommand(action.endsWith("copy") ? "copy" : "cut")) {
            notify("Clipboard access was blocked by the browser.");
            return;
          }
        } catch { notify("Clipboard access was blocked by the browser."); return; }
      }

      if (action === "edit.cut" && target && typeof target.setRangeText === "function") {
        target.setRangeText("", start, end, "start");
        target.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return;
    }

    if (action === "edit.paste") {
      if (!target || typeof target.setRangeText !== "function") {
        notify("Focus a text field first.");
        return;
      }
      try {
        const text = await navigator.clipboard.readText();
        const start = target.selectionStart ?? target.value.length;
        const end = target.selectionEnd ?? start;
        target.setRangeText(text, start, end, "end");
        target.dispatchEvent(new Event("input", { bubbles: true }));
        target.focus();
      } catch { notify("The browser did not allow clipboard access."); }
    }
  };

  const runWindow = action => {
    const selector = action === "window.minimize" ? '[data-window-action="minimize"]'
      : action === "window.zoom" ? '[data-window-action="maximize"]'
      : '[data-window-action="close"]';
    const control = document.querySelector("#appWindowBackdrop " + selector);
    if (control) control.click();
    else notify("There is no open window to control.");
  };

  const runAction = async action => {
    closeAll();
    switch (action) {
      case "file.files":
      case "go.files":
        document.querySelector('.desktop-icon[data-open="Files"]')?.click();
        break;
      case "file.browser":
        document.querySelector('.dock-app[data-open="Browser"]')?.click();
        break;
      case "file.photos":
        document.querySelector('.dock-app[data-open="Gallery"]')?.click();
        break;
      case "file.notes":
        document.querySelector('.dock-app[data-open="Notes"]')?.click();
        break;
      case "window.close":
      case "window.minimize":
      case "window.zoom":
        runWindow(action);
        break;
      case "edit.undo":
      case "edit.redo":
      case "edit.cut":
      case "edit.copy":
      case "edit.paste":
      case "edit.select-all":
        await runEdit(action);
        break;
      case "view.widgets":
        (document.body.classList.contains("widgets-hidden")
          ? document.getElementById("showWidgetsButton")
          : document.getElementById("hideWidgetsButton"))?.click();
        break;
      case "view.icons": {
        const layer = document.querySelector(".desktop-icons");
        if (!layer) break;
        layer.style.display = layer.style.display === "none" ? "" : "none";
        try { localStorage.setItem("desktop.menubar.icons-hidden.v1", String(layer.style.display === "none")); } catch {}
        break;
      }
      case "view.dock-settings":
        window.dispatchEvent(new CustomEvent("wippix:open-dock-settings", {
          detail: { returnFocus: menuBar.querySelector('[data-desktop-menu="View"]') }
        }));
        break;
      case "view.fullscreen":
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else notify("Full screen is not supported in this browser.");
        } catch { notify("The browser blocked full screen mode."); }
        break;
      case "view.reload":
        window.location.reload();
        break;
      case "go.desktop":
        if (hasWindow()) runWindow("window.close");
        break;
      case "go.start":
        document.getElementById("startMenuButton")?.click();
        break;
      case "go.bin":
        document.getElementById("recycleBin")?.click();
        break;
      case "go.settings":
        document.getElementById("openSettings")?.click();
        break;
      case "help.shortcuts":
        notify("Shortcuts: ⌘C copy · ⌘V paste · ⌘X cut · ⌘Z undo · ⌘A select all.");
        break;
      case "help.about":
        document.getElementById("brandButton")?.click();
        requestAnimationFrame(() => document.querySelector('#cometSystemMenu [data-comet-action="credits"]')?.click());
        break;
    }
  };

  const buildPanel = (entry, name) => {
    const panel = document.createElement("div");
    panel.className = "desktop-menubar-dropdown";
    panel.hidden = true;
    panel.setAttribute("role", "menu");
    panel.setAttribute("aria-label", name + " menu");

    const heading = document.createElement("div");
    heading.className = "desktop-menubar-heading";
    heading.textContent = name;
    panel.appendChild(heading);

    for (const definition of definitions[name] || []) {
      if (definition.separator) {
        const divider = document.createElement("div");
        divider.className = "desktop-menubar-separator";
        divider.setAttribute("role", "separator");
        panel.appendChild(divider);
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "desktop-menubar-item";
      button.setAttribute("role", "menuitem");
      button.dataset.menubarAction = definition.action;
      button.disabled = !!definition.window && !hasWindow();

      const label = document.createElement("span");
      label.textContent = definition.label;
      button.appendChild(label);
      if (definition.shortcut) {
        const shortcut = document.createElement("span");
        shortcut.className = "menu-shortcut";
        shortcut.textContent = definition.shortcut;
        button.appendChild(shortcut);
      }

      button.addEventListener("click", () => runAction(definition.action));
      panel.appendChild(button);
    }
    entry.appendChild(panel);
  };

  menuBar.querySelectorAll("[data-desktop-menu]").forEach(trigger => {
    const entry = trigger.closest(".desktop-menu-item");
    if (entry) buildPanel(entry, trigger.dataset.desktopMenu);
  });

  // Capture only the six menu triggers. This prevents the former #editButton
  // click handler from toggling an obsolete editing mode; all other clicks pass.
  document.addEventListener("click", event => {
    const trigger = event.target.closest?.("#desktopMenuBar [data-desktop-menu]");
    if (!trigger) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    openEntryFor(trigger);
  }, true);

  document.addEventListener("click", event => {
    if (!openEntry) return;
    if (!openEntry.contains(event.target)) closeAll();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && openEntry) {
      const entry = openEntry;
      closeEntry(entry);
      entry.querySelector(".desktop-menu-trigger")?.focus();
    }
  });

  try {
    const hidden = localStorage.getItem("desktop.menubar.icons-hidden.v1") === "true";
    const layer = document.querySelector(".desktop-icons");
    if (layer && hidden) layer.style.display = "none";
  } catch {}
})();
