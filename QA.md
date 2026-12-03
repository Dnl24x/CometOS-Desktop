# Wippix Desktop QA matrix

This is a working review record, not release approval. The feature branch has not been deployed. Browser-runtime checks still need to be completed before calling the website ready.

## Current branch checks

| Check | Evidence | Status |
|---|---|---|
| JavaScript syntax | `node --check` on the repository's JavaScript files | Passed |
| Patch formatting | `git diff --check` | Passed on the latest edits |
| Local pages and assets | Static scan of HTML links and referenced assets; generated app-icon filenames checked separately | Pending current-branch scan |
| App-window glass | Local preview showed clear window material with the lens layer and pointer-safe canvas | Visually checked on the focused Notes window |
| Start menu placement | Local preview showed the menu fully inside a 1280 × 720 viewport | Visually checked |
| Phone app-window overlap | 390 × 844 preview showed Notes filling the phone without desktop chrome over its controls | Visually checked |
| Storage-blocked behavior | Safe storage helpers added; syntax checks passed | Runtime simulation pending |
| Settings keyboard focus | Tab trap, focus return, and topmost Escape handling added | Runtime keyboard check pending |
| Dock settings access | Added View menu entry for mouse, touch, and keyboard access; focus returns on close | Runtime interaction check pending |
| Settings and dock-settings material | Added the optical lens layer to Settings and reduced dock-settings blur to a thin fallback | Visual review pending |
| Browser app identity | Removed the Safari label and icon from its launcher; added a Wippix browser mark for dock, launcher and pinned app | Static references checked; visual review pending |
| Sample data disclosure | Lock-screen widgets, reminders, activity and weather carry visible sample labels; privacy page separates these from local Calendar events | Source checked; visual review pending |
| Quick Tasks widget | Sample tasks can be checked, saved with widget state, and restored from Recycling Bin | Syntax check passed; interaction run pending |
| Calendar widget | Shows the current local date and supports adding/removing up to 100 browser-local events | Syntax check passed; interaction and storage-failure runs pending |
| Homepage and privacy layout | Static links and page code checked | Visual review pending |
| Console, network, WebGL and GPU use | No complete post-change run recorded | Pending |

## Regression runs still needed

Run these against the current review branch after opening `desktop.html` from the homepage:

| Form factor | Suggested viewport | Required checks | Status |
|---|---:|---|---|
| Desktop | 1280 × 720 | Start menu, system menu, Settings, Control Centre, window focus/order, drag, close/minimize/maximize/restore, dock, icons, widgets, wallpaper, Notes, Files, Photos, Music, Browser and Recycling Bin | Partial visual checks only |
| Small laptop | 1366 × 768 | No clipping or menu overflow; app windows remain usable when resized | Pending |
| Phone portrait | 390 × 844 | Drawer, app open/close/minimize/restore, dock touch targets, icon rail, lock screen and orientation changes | Partial Notes-window visual check only |
| Small phone | 360 × 740 | No overlap or horizontal scrolling; AI pill and dock remain reachable | Pending |
| Tablet portrait | 768 × 1024 | Sidebar, touch targets, app windows and wallpaper crop | Pending |
| Tablet landscape | 1024 × 768 | Tablet classification, dock and sidebar balance, app window bounds | Pending |
| Keyboard only | Desktop and phone keyboard emulation | Dialog focus traps, return focus, Escape order, menu navigation, visible focus and shortcut conflicts | Code added; runtime check pending |
| Storage unavailable | Browser storage disabled or denied | Desktop starts with session defaults; setup can be skipped; save failures are reported truthfully | Pending |

## Release checks

- Open every homepage, privacy, roadmap and demo link; verify local assets load and no console or network errors appear.
- Exercise every app and widget, including empty, populated and repeated open/close states.
- Check reduced-motion behavior, keyboard reachability, focus visibility, contrast and touch target sizes.
- Measure startup time, WebGL context count, frame pacing and memory on a desktop and a phone-sized device.
- Review the branch in Website Test Hub against the intended GitHub source. The Hub currently syncs public `main`, so do not apply a `main` sync to the isolated feature checkout.
- Record the tested commit and browser versions before a release review.

## Browser access limitation

The in-app browser blocked the local preview URL under its URL security policy. The current review therefore records static checks and earlier focused visual observations separately; the pending rows above require an allowed browser preview before release readiness can be assessed.

## Release boundary

The public GitHub Pages site and Desktop `main` remain unchanged. No Windows shell integration is included. The later Windows companion phase needs its own test plan for install, upgrade, recovery, backup/restore and uninstall before native implementation begins.
