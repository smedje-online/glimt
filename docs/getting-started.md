# Getting started

This guide covers the current local development workflow for Glimt v0.3.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` (required by the installed Vite 8 release)
- npm

## Install and run

From the repository root, install the dependencies and start Vite:

```sh
npm install
npm run dev
```

Open the local address printed in the terminal. Vite serves the app and updates it during development when source files change.

The project also provides `npm test` to run the Vitest suite, `npx playwright test` for end-to-end tests, and `npm run build` to type-check and create a production build.

## Roles and URLs

Glimt uses query parameters to determine the display role:

| URL | Role | Description |
|---|---|---|
| `http://localhost:5173/` (default) | Presenter | Full Presenter View with keyboard navigation and sync |
| `http://localhost:5173/?role=presenter` | Presenter | Same as default — explicit Presenter View |
| `http://localhost:5173/?role=audience` | Audience | Read-only slide display, follows the Presenter |

Open the Presenter URL first, then use the **Start Presentation** dialog (`P` key or toolbar button) to open a synchronized Audience View on a second display.

## Edit the example presentation

The example Markdown documents are in `src/demos/`. The app currently loads `09-slides-HTTP-API-glimt.md` through this import in `src/main.ts`:

```ts
import markdown from './demos/09-slides-HTTP-API-glimt.md?raw'
```

Vite's `?raw` import supplies the Markdown file as a string. Edit `09-slides-HTTP-API-glimt.md` to change the currently displayed presentation. To load another included demo, change the imported filename. This selection is made in TypeScript; there is no external presentation configuration file or browser-based file selector.

The current initialization configures slide separation in `src/main.ts` as `slideBreak: 'separator'`. The available strategies and their differences are described in [Markdown and slide boundaries](markdown.md).

## Start a presentation

1. Open the Presenter View (default URL).
2. Press `P` or click the **Open Audience View** button (monitor icon) in the toolbar.
3. The **Start Presentation** dialog appears:
   - **Automatic placement** (Chromium): Select a target display from the list.
   - **Manual placement** (all browsers): Opens a window that you manually position on your second display.
4. The Audience View opens and synchronizes with the Presenter.
5. Use the Audience View's auto-hiding toolbar to enter fullscreen.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `ArrowRight`, `PageDown`, or `Space` | Next slide |
| `ArrowLeft` or `PageUp` | Previous slide |
| `Home` | First slide |
| `End` | Last slide |
| `F` | Toggle Presentation Mode (fullscreen in Presenter window) |
| `O` | Toggle Slide Overview |
| `P` | Open/Close Audience View |
| `Escape` | Close Slide Overview or return to Presenter Mode |

Press `?` in the Presenter View header to open the **Keyboard Shortcuts Help** dialog, which shows all available shortcuts grouped by category.

## Slide visibility and blackout

From the Presenter View toolbar or Slide Overview, you can hide individual slides. Hidden slides trigger a black screen in the Audience View without changing the active slide index. Navigation automatically skips hidden slides. At least one slide must always remain visible.

## Browser recommendations

- **Chromium** is the recommended browser for development and multi-display presentations.
- In **Firefox**, use Manual placement in the Start Presentation dialog.
- In **Vivaldi**, use F11 in the Audience View window instead of Glimt's fullscreen button (browser-specific focus-loss limitation).
- Newly opened Audience View windows may receive focus — switch back to the Presenter View manually.

See [Architecture](architecture.md) for how the app is assembled.