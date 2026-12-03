# Wippix Desktop roadmap

Wippix Desktop is a fan-made browser desktop concept. The website simulates a desktop experience; it does not replace Windows or control Windows system settings. It is not affiliated with Apple or Microsoft.

## Browser experience

1. **Stabilisation** — resolve layout, asset, startup, wallpaper, storage, and rendering bugs; verify desktop, phone, and tablet layouts.
2. **Desktop interactions** — finish window focus and lifecycle, dock behavior, launcher, icons, context menus, keyboard access, notifications, quick settings, and search.
3. **Demo apps and widgets** — make Notes, Files, Photos, Music, Browser, Recycling Bin, Settings, calendar, and weather behave consistently with clear demo-data boundaries.
4. **Setup and personalisation** — make setup skippable, keep lock-screen choices configurable, and provide predictable wallpaper, pinned-item, dock, theme, and accessibility settings.
5. **Responsive finish** — check phone and tablet sizes in portrait and landscape, with touch-sized controls and no clipped content.
6. **Project website** — add a responsive introduction, feature tour, real screenshots, FAQ, privacy/about information, honest preview links, and fan-project notice.
7. **Release readiness** — document supported browsers, known limits, accessibility and performance checks, versioning, and rollback steps.

Changes should be made in small reviewable steps. The Test Hub's preview workflow should be used to review a proposed GitHub `main` change before applying it. Do not publish GitHub Pages as part of this work.

## Later Windows shell phase

The native phase begins only after the browser experience has a stable release and a separate design and safety review. A supported Windows application can provide a companion shell first, using C#/.NET (WinUI 3 or WPF) and WebView2 only for selected presentation surfaces. Native features should use documented Windows APIs and request only the access they need.

The first native milestone is a normal, user-launched companion app: launch approved applications, browse files with explicit user selection, and show optional system information. It must not alter Explorer, startup configuration, registry shell values, or system policy.

Any later Explorer integration requires all of the following before implementation: a signed and reversible installer, an explicit opt-in, a tested restore path that works without Wippix, a documented uninstall, and recovery testing in a disposable Windows environment. Explorer replacement is out of scope until those checks are complete and separately approved.

## Current checkpoint

- The live `main` optical-glass cascade was repaired on an isolated review branch; the Start menu's viewport positioning was also fixed and visually checked.
- A phone app-window overlap was fixed and visually checked.
- First-run setup now has a skip path that uses the default theme and wallpaper and leaves the lock screen off.
- Music and Photos now release temporary file previews when replacing a selection, switching apps, closing the app, or leaving the page.
- The app window now receives keyboard focus when opened, traps Tab navigation while modal, and returns focus to its launcher when closed or minimized.
- The Settings dialog now traps Tab navigation, returns focus to its opener, and Escape closes only the topmost surface.
- Dock settings are now reachable from the View menu for touch and keyboard use; closing restores focus. Settings and the dock-settings popover now use the shared optical lens styling, with visual review pending.
- The Browser launcher now uses a Wippix-made browser mark and the brand-neutral “Browser” label.
- Lock-screen calendar, reminder, activity and weather examples identify themselves as sample data; the privacy page distinguishes these from user-entered Calendar widget events.
- Quick Tasks sample reminders are checkable and persist with the widget through page reload and Recycling Bin restore.
- The Calendar widget shows the current local date and supports adding and removing up to 100 events stored in this browser only.
- Pinned Settings now opens the Settings panel instead of falling through to the Files demo.
- Files demo folder names are escaped before rendering, and saved folder trees are bounded and normalized before use.
- Browser storage access now fails safely: the desktop can use session defaults when storage is blocked, and the optional demo PIN reports when it cannot be saved.
- Added a data note covering browser-local storage, selected-file previews, the non-secure demo PIN, Google Fonts, and external sites opened by the Browser demo.
- The public Pages site has not been deployed or changed.
- The introduction page is now the public entry point at `index.html`; the interactive desktop is available at `desktop.html`. Its preview is an illustration, and visual review with real screenshots remains pending.
- A privacy and data page is drafted and its local links are checked; visual review remains pending.
- A QA matrix records prior focused visual checks, current static checks, and the desktop, phone, tablet, keyboard, storage, accessibility, and performance runs still needed.
- Broader browser QA and the native companion remain future roadmap work.
