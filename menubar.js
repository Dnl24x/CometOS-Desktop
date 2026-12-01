/* Native-style File, Edit, View, Go, Window and Help menus. */
(() => {
  const menuBar = document.getElementById("desktopMenuBar");
  if (!menuBar) return;

  const menuDefinitions = {
    File: [
      { label: "New Window", action: "file.new-window", shortcut: "⌘N" },
      { label: "Open Files", action: "file.files" },
      { label: "Open Browser", action: "file.browser" },
      { label: "Open Photos", action: "file.photos" },
      { label: "Open Notes", action: "file.notes" },
      { separator: true },
      { label: "Close Window", action: "window.close", shortcut: "⌘W", requiresWindow: true }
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
      { label: "Show / Hide Widgets", action: "view.widgets" },
      { label: "Show / Hide Desktop Icons", action: "view.desktop-icons" },
      { separator: true },
      { label: "Toggle Full Screen", action: "view.fullscreen", shortcut: "⌃⌘F" },
      { label: "Reload Desktop", action: "view.reload", shortcut: "⌘R" }
    ],
    Go: [
      { label: "Desktop", action: "go.desktop" },
      { label: "Start Menu", action: "go.start-menu" },
      { label: "Files", action: "go.files" },
      { label: "Recycling Bin", action: "go.bin" },
      { label: "Settings", action: "go.settings" }
    ],
    Window: [
      { label: "Minimize", action: "window.minimize", shortcut: "⌘M", requiresWindow: true },
      { label: "Zoom", action: "window.zoom", requiresWindow: true },
      { separator: true },
      { label: "Close Window", action: "window.close", shortcut: "⌘W", requiresWindow: true }
    ],
    Help: [
      { label: "Keyboard Shortcuts", action: "help.shortcuts" },
      { separator: true },
      { label: "About Desktop", action: "help.about" }
    ]
  };

  let openItem = null;

  const notify = message => {
    if (typeof window.showToast === "function") window.showToast(message);
  };

  const click = selector => {
    const target = document.querySelector(selector);
    if (target) {
      target.click();
      return true;
    }
    notify("That action is not available right now.");
    return false;
  };

  const appWindowBackdrop = () => document.getElementById("appWindowBackdrop");
  const hasWindow = () => {
    const backdrop = appWindowBackdrop();
    return !!backdrop && !backdrop.hidden;
  };

  const closeMenu = (item = openItem) => {
    if (!item) return;
    const trigger = item.querySelector(".desktop-menu-trigger");
    const panel = item.querySelector(".desktop-menubar-dropdown");
    trigger?.setAttribute("aria-expanded", "false");
    if (panel) {
      panel.classList.remove("is-open");
      panel.hidden = true;
    }
    if (openItem === item) openItem = null;
  };

  const closeAllMenus = () => {
    menuBar.querySelectorAll(".desktop-menu-item").forEach(closeMenu);
  };

  const insertIntoEditor = (target, text) => {
    if (!target || typeof target.setRangeText !== "function") return false;
    const start = Number.isInteger(target.selectionStart) ? target.selectionStart : target.value.length;
    const end = Number.isInteger(target.selectionEnd) ? target.selectionEnd : start;
    target.setRangeText(text, start, end, "end");
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    target.focus();
    return true;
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
        return;
      }
      if (target?.isContentEditable) {
        const range = document.createRange();
        range.selectNodeContents(target);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        target.focus();
        return;
      }
      notify("Select a text field first.");
      return;
    }

    if (action === "edit.undo" || action === "edit.redo") {
      if (!target) {
        notify("Focus a text field first.");
        return;
      }
      target.focus();
      const command = action.endsWith("undo") ? "undo" : "redo";
      const ok = document.execCommand(command);
      if (!ok) notify("There is nothing to " + command + ".");
      return;
    }

    if (action === "edit.copy" || action === "edit.cut") {
      let text = "";
      let start = 0, end = 0;
      if (target && typeof target.selectionStart === "number") {
        start = target.selectionStart;
        end = target.selectionEnd;
        text = target.value.slice(start, end);
      } else {
        text = window.getSelection()?.toString() || "";
      }
      if (!text) {
        notify("Select some text first.");
        return;
      }
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
        else if (!document.execCommand(action.split(".")[1])) throw new Error("Clipboard unavailable");
      } catch {
        try {
          target?.focus();
          if (!document.execCommand(action.split(".")[1])) throw new Error("Copy failed");
        } catch {
          notify("Clipboard access was blocked by the browser.");
          return;
        }
      }
      if (action === "edit.cut") {
        if (target && typeof target.setRangeText === "function") {
          target.setRangeText("", start, end, "start");
          target.dispatchEvent(new Event("input", { bubbles: true }));
          target.focus();
        } else {
          document.execCommand("delete");
        }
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
        if (!insertIntoEditor(target, text)) notify("Paste is not supported in this field.");
      } catch {
        notify("The browser did not allow clipboard access.");
      }
    }
  };

  const runWindowAction = action => {
    if (!hasWindow()) {
      notify("There is no open window to control.");
      return;
    }
    const selector = action === "window.minimize"
      ? '[data-window-action="minimize"]'
      : action === "window.zoom"
        ? '[data-window-action="maximize"]'
        : '[data-window-action="close"]';
    click("#appWindowBackdrop " + selector);
  };

  const toggleDesktopIcons = () => {
    const layer = document.querySelector(".desktop-icons");
    if (!layer) return;
    const hidden = layer.style.display === "none";
    layer.style.display = hidden ? "" : "none";
    try { localStorage.setItem("desktop.menubar.icons-hidden.v1", String(!hidden)); } catch {}
  };

  const runAction = async action => {
    closeAllMenus();
    switch (action) {
      case "file.new-window":
      case "file.files":
      case "go.files":
        click('.desktop-icon[data-open="Files"]');
        break;
      case "file.browser":
        click('.dock-app[data-open="Browser"]');
        break;
      case "file.photos":
        click('.dock-app[data-open="Gallery"]');
        break;
      case "file.notes":
        click('.dock-app[data-open="Notes"]');
        break;
      case "window.close":
      case "window.minimize":
      case "window.zoom":
        runWindowAction(action);
        break;
      case "edit.undo":
      case "edit.redo":
      case "edit.cut":
      case "edit.copy":
      case "edit.paste":
      case "edit.select-all":
        await runEdit(action);
        break;
      case "view.widgets": {
        const hidden = document.body.classList.contains("widgets-hidden");
        click(hidden ? "#showWidgetsButton" : "#hideWidgetsButton");
        break;
      }
      case "view.desktop-icons":
        toggleDesktopIcons();
        break;
      case "view.fullscreen":
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else notify("Full screen is not supported in this browser.");
        } catch {
          notify("The browser blocked full screen mode.");
        }
        break;
      case "view.reload":
        window.location.reload();
        break;
      case "go.desktop":
        if (hasWindow()) runWindowAction("window.close");
        document.querySelector(".workspace")?.focus?.();
        break;
      case "go.start-menu":
        click("#startMenuButton");
        break;
      case "go.bin":
        click("#recycleBin");
        break;
      case "go.settings":
        click("#openSettings");
        break;
      case "help.shortcuts":
        notify("Shortcuts: ⌘C copy · ⌘V paste · ⌘X cut · ⌘Z undo · ⌘A select all.");
        break;
      case "help.about":
        click("#brandButton");
        requestAnimationFrame(() => click('#cometSystemMenu [data-comet-action="credits"]'));
        break;
    }
  };

  const buildMenu = (item, name, definitions) => {
    const panel = document.createElement("div");
    panel.className = "desktop-menubar-dropdown";
    panel.hidden = true;
    panel.setAttribute("role", "menu");
    panel.setAttribute("aria-label", name + " menu");

    const heading = document.createElement("div");
    heading.className = "desktop-menubar-heading";
    heading.textContent = name;
    panel.appendChild(heading);

    for (const definition of definitions) {
      if (definition.separator) {
        const separator = document.createElement("div");
        separator.className = "desktop-menubar-separator";
        separator.setAttribute("role", "separator");
        panel.appendChild(separator);
        continue;
      }
      const button = document.createElement("button");
      button.type = "button";
      button.className = "desktop-menubar-item";
      button.setAttribute("role", "menuitem");
      button.dataset.menubarAction = definition.action;
      button.disabled = !!definition.requiresWindow && !hasWindow();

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

    item.appendChild(panel);
    return panel;
  };

  const refreshMenuState = (panel, definitions) => {
    const items = definitions.filter(definition => !definition.separator);
    panel.querySelectorAll("[data-menubar-action]").forEach(button => {
      const definition = items.find(item => item.action === button.dataset.menubarAction);
      if (!definition) return;
      button.disabled = !!definition.requiresWindow && !hasWindow();
      if (definition.action === "view.widgets") {
        const label = button.querySelector("span");
        if (label) {
          label.textContent = document.body.classList.contains("widgets-hidden")
            ? "Show Widgets"
            : "Hide Widgets";
        }
      }
      if (definition.action === "view.desktop-icons") {
        const label = button.querySelector("span");
        const layer = document.querySelector(".desktop-icons");
        if (label && layer) {
          label.textContent = layer.style.display === "none"
            ? "Show Desktop Icons"
            : "Hide Desktop Icons";
        }
      }
    });
  };

  for (const trigger of menuBar.querySelectorAll("[data-desktop-menu]")) {
    const item = trigger.closest(".desktop-menu-item");
    if (!item) continue;
    const name = trigger.dataset.desktopMenu;
    const panel = buildMenu(item, name, menuDefinitions[name] || []);

    trigger.addEventListener("click", event => {
      event.stopPropagation();
      if (openItem === item && panel.classList.contains("is-open")) {
        closeMenu(item);
        return;
      }
      closeAllMenus();
      refreshMenuState(panel, menuDefinitions[name] || []);
      panel.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      openItem = item;
      requestAnimationFrame(() => panel.classList.add("is-open"));
    });
  }

  document.addEventListener("pointerdown", event => {
    if (openItem && !openItem.contains(event.target)) closeAllMenus();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && openItem) {
      const item = openItem;
      closeMenu(item);
      item.querySelector(".desktop-menu-trigger")?.focus();
    }
  });

  try {
    const hidden = localStorage.getItem("desktop.menubar.icons-hidden.v1") === "true";
    const layer = document.querySelector(".desktop-icons");
    if (layer && hidden) layer.style.display = "none";
  } catch {}
})();
