# Wippix Desktop — Native Windows Shell Roadmap

The current Wippix Desktop is a browser-based prototype. The browser cannot replace Explorer, control Windows hardware settings, install native applications, or update the Windows shell.

## Native shell milestones

1. **Architecture spike**
   - Choose the native host and shell integration model.
   - Keep the web experience as the visual layer while moving privileged operations into a signed native service.
   - Define a strict IPC boundary and permission model.

2. **Windows integration**
   - Read-only system information and real display/audio/network status.
   - Native file-system access with explicit user permissions.
   - Launch and track ordinary Win32/UWP applications.
   - Window enumeration, activation, minimize/maximize and task switching.

3. **Shell mode**
   - Optional shell launch on sign-in, behind an explicit opt-in.
   - Preserve Explorer and the Windows taskbar as a recovery fallback.
   - Provide a tested restore-to-Explorer path before enabling shell replacement.

4. **Installer and recovery**
   - Signed installer and updater.
   - Versioned backups, rollback and safe uninstall.
   - Never replace system files or disable Windows recovery mechanisms.

5. **Release readiness**
   - Test on clean Windows 11 virtual machines.
   - Verify multi-monitor, scaling, touch, keyboard navigation, sleep/resume and recovery.
   - Publish known limitations and checksums for every release.

## Current prototype boundary

The browser version stores demo preferences and files in browser-local storage. Its connectivity switches and power menu are UI simulations, not actual Windows device controls. The native milestones above require a Windows host and cannot be honestly marked complete from the website prototype alone.
