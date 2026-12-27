# Getting started

This guide covers local development on the branch with [0.4B completed](../STATUS.md#04b-acceptance).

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

The example Markdown documents are in `src/demos/`. Both windows load **Introducing Glimt** through this import in `src/main.ts`:

```ts
import markdown from './demos/introducing-glimt.md?raw'
```

Vite's `?raw` import supplies the Markdown file as a string. Edit `introducing-glimt.md` or change the import to another demo. There is no browser-based file selector.

Separate slides with a top-level `---` thematic break. Leave a blank line before it after prose to avoid a Setext heading. Use [fenced notes](markdown.md#private-notes) for material to omit from public slides. HTML comments can appear on screen. Anyone with the source can read the notes.

If startup fails, check the Presenter error for an empty document or the opening line of a nested or unclosed notes fence. A skipped heading rank produces a Presenter console warning and allows startup.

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
| `ArrowRight`, `PageDown`, or `Space` | Next visible slide in document order, including descendants |
| `ArrowLeft` or `PageUp` | Previous visible slide in document order |
| `ArrowDown` / `ArrowUp` | Next / previous visible section root, relative to the containing root |
| `Home` / `End` | First / last visible section root |
| `F` | Toggle Presentation Mode (fullscreen in Presenter window) |
| `O` | Toggle Slide Overview |
| `P` | Open/Close Audience View |
| `Escape` | Close Slide Overview or return to Presenter Mode |

Navigation works in Presenter View and local Presentation Mode. The Presenter toolbar's Previous and Next buttons follow Left and Right. In Slide Overview, arrows move the grid selection; Enter visits the selected visible slide. Audience View follows the Presenter. Click `?` in the Presenter View header for **Keyboard Shortcuts Help**.

## Slide visibility and blackout

Hide a slide from the Presenter toolbar or Slide Overview to hide its entire subtree. A descendant you hide explicitly stays hidden when you show its parent again. Hiding the active slide or an ancestor keeps the position and blacks out Audience View and the local slide display. Presenter View retains the current preview.

Navigation skips hidden destinations. If there is no eligible destination, the position stays put. You can hide every root. Return to Presenter View, press `O` and use **Show All** to clear every visibility flag. A normal blank slide remains visible on a white background.

## Browser recommendations

- **Chromium** is the recommended browser for development and multi-display presentations.
- In **Firefox**, use Manual placement in the Start Presentation dialog.
- In **Vivaldi**, use F11 in the Audience View window instead of Glimt's fullscreen button (browser-specific focus-loss limitation).
- Newly opened Audience View windows may receive focus — switch back to the Presenter View manually.

See [Architecture](architecture.md) for how the app is assembled.