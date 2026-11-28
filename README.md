# CometOS Desktop

CometOS is a web-based desktop environment with a custom interface, glass-inspired visuals, widgets, and a growing collection of desktop features. This repository contains the CometOS frontend and an experimental Tauri wrapper for running it as a Windows desktop application.

## Overview

CometOS is designed to feel like its own desktop environment while running as a web app. The project is actively being developed, so some apps and system controls are currently visual demos or simulations rather than full operating-system integrations.

## Features

- Custom desktop interface with windows, dock, desktop icons, and a system menu
- Liquid Glass-inspired surfaces and icon styling
- Control Centre with appearance controls
- Widgets and a customisable desktop experience
- First-run welcome and personalisation flow
- Optional PIN/password lock screen
- Animated startup sequence and CometOS credits
- Experimental Tauri 2 wrapper for Windows

## Getting started

### Run the web version

1. Download or clone this repository.
2. Open the project folder.
3. Open `index.html` in a modern browser.

Some browser features may behave differently depending on how the page is opened. If something does not work from a local file, try serving the folder with a local development server.

### Run the Windows desktop version (Tauri)

The Tauri wrapper is an experimental desktop build. It opens CometOS in its own application window; it does not replace Windows Explorer or change your Windows shell.

**Requirements**

- Windows 10 or Windows 11
- Node.js LTS (includes npm)
- Rust stable, installed with rustup
- Microsoft Edge WebView2 Runtime (normally included with Windows 11)
- Microsoft C++ Build Tools with the Desktop development with C++ workload and a Windows SDK

**Development build**

Open PowerShell in the repository folder and run:

```powershell
npm install
npm run dev
```

The first run may take a few minutes while Tauri compiles its Rust components.

**Build an installer**

```powershell
npm run build
```

Installer files are generated under `src-tauri/target/release/bundle/` (NSIS and/or MSI).

For more detail, see [TAURI-TEST.md](TAURI-TEST.md).

## Project status

CometOS is a work in progress. The Tauri version is currently a proof of concept, and native Windows integration is not complete.

Examples of features that are currently simulated or use demo data include:

- Wi-Fi and Bluetooth switches
- Brightness control
- Calendar and activity-widget data
- Comet AI responses
- Sleep and shutdown screens

These controls do not currently manage the equivalent Windows system features. The Files app and Browser experience also have limitations compared with full native applications.

## Roadmap

Planned areas of development include:

- More complete desktop and window management
- A fuller application launcher and notification centre
- A functional file manager
- More complete Calendar and widget functionality
- Native Windows integrations for system controls
- Further visual polish, themes, and personalisation

The roadmap may change as development continues.

## Credits

- **Idea:** ʜᴇʟᴘᴇʀ|𝙳𝚁𝙰𝙶𝙾𝙽𝚂𝙲𝙾𝚁𝙴 (Discord)
- **Coder and maker:** Dnl24x
- **Owner of CometOS Launcher and CEO of Comet Tech:** ᴏᴡɴᴇʀ | Jxvk (Discord)

## Community and links

- **Official Discord server:** [discord.gg/cometos](https://discord.gg/cometos)
- **Official CometOS website:** [usecomet.dev](https://usecomet.dev/)

## License

There is currently no license file in this repository. Please contact the project owner before redistributing or reusing the code.
