<p align="center">
  <img src="public/logo.svg" width="72" alt="Dquseter logo" />
</p>
<h1 align="center">Dquseter</h1>

<p align="center">
  <b>English</b> · <a href="README.ko.md">한국어</a>
</p>

> Discord Quests and game badges, made easy. Based on [Discord Quest Completer](https://github.com/markterence/discord-quest-completer) (MIT).

Dquseter is a Windows desktop app that makes Discord think you are playing a game without installing it.
It creates a tiny dummy executable with the same name and folder path that Discord's detectable-games list expects, then runs it.

## Features

- **Quests**: Browse games as cards styled like Discord's Quests page. Search by name, alias or executable, filter by genre, and keep favorites and recents. One click on **Start quest** picks the executable, creates the dummy, launches it, runs a timer (15 min by default) and stops it when time is up.
- **Badge mission: Game Variety**: Automatically runs games you haven't played yet, each for a set number of minutes, until you reach your goal (100 by default). You choose how many run at once and the order (popular or random).
- **Badge mission: Game Time**: Keep-running mode. Keeps the games you choose running, relaunches them if they close, and keeps the PC awake.
- **Game window mode**: Background (tray icon only), minimized, or a visible window. Asked on first launch and changeable in Settings.
- **Korean / English** UI and **dark / light / system** theme.

> [!WARNING]
> Progress shown in the app is tracked locally by Dquseter. Check your real badge progress on your Discord profile.
> The Game Variety / Game Time badges are a Discord experiment and only visible to some accounts.
> This approach may violate Discord's Terms of Service; any risk to your account is your own.

## Does it only work as an app?

Yes. Dquseter has to run as the desktop app (Tauri). Creating and launching dummy executables is done by the app's Rust backend.
If you open the dev server (`pnpm dev`, http://localhost:1420) in a normal browser, you only get a **UI preview**: the app shows a yellow banner and disables the launch buttons.

Requirements:

1. The **Discord desktop app** must be running. Discord in a web browser can't detect games.
2. Discord Settings → Activity Privacy → **Share your detected activities** must be on.
3. For the badges, analytics and activity detection must be on under Discord Settings → Data & Privacy.

## How it works

1. **Game list**: Fetches Discord's list of detectable games (`/api/applications/detectable`), trying a GitHub mirror, then the Discord API, then the bundled `src/assets/gamelist.json`. Each game lists the executable names Discord looks for (e.g. `overwatch.exe`, `_retail_/wow.exe`).
2. **Dummy executable**: Copies the tiny Win32 runner (`src-win`, about 6 KB, no CRT) to `games/<appId>/<path>/<exe name>` next to the app.
3. **Launch**: Runs it with `--title "<game name>"` and `--hidden` / `--minimized`. Discord scans running processes and shows you as playing that game.
4. **Stop / health check**: The backend keeps each process handle by PID, so it can stop one game precisely, check whether it's still alive (keep-running mode relaunches it), and stop everything when Dquseter exits.

## Installation

Download a build from Releases, or build it yourself (below).

> [!IMPORTANT]
> Put the app in a folder you can write to. It creates dummy game files under `games/` next to the exe.
> Avoid folders that need admin rights, such as `C:\Program Files\`.

> [!NOTE]
> WebView2 is required (preinstalled on Windows 11). On older Windows, install it from [Microsoft](https://developer.microsoft.com/en-us/microsoft-edge/webview2).

To uninstall, delete the app folder. You can also delete the `games/` folder at any time to clean up dummy files.

## Development

Requirements: [Tauri prerequisites](https://tauri.app/start/prerequisites/) (Rust, MSVC), Node.js 20+, pnpm.

```bash
pnpm install
pnpm sync:runner      # build src-win and copy it to src-tauri/resources
pnpm tauri dev        # run the app in development mode
pnpm tauri build      # release build
```

Project layout:

| Path | What it is |
| --- | --- |
| `src/` | Vue 3 + Tailwind 4 UI (`pages/`, `components/`, `composables/`, `i18n/`) |
| `src/composables/sessions.ts` | Running games, timers, Game Variety batch, keep-running mode |
| `src/i18n/` | Korean / English strings |
| `src-tauri/` | Tauri 2 Rust backend (create / launch / stop dummies, keep-awake) |
| `src-win/` | Tiny Win32 dummy runner (C++) |

## Credits and license

Dquseter is a fork of [Discord Quest Completer](https://github.com/markterence/discord-quest-completer) by Mark Terence Tiglao.
If you find the original useful, consider [sponsoring its author](https://github.com/sponsors/markterence).

Discord is a registered trademark of Discord Inc. This project is not affiliated with or endorsed by Discord Inc.
This tool is intended for educational and personal use. The maintainers are not liable for account suspensions or other consequences.

[MIT License](LICENSE) © Mark Terence Tiglao - 2025
