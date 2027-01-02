# Getting started

This guide covers local development through [0.4C](../STATUS.md#04c-acceptance).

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

Append a query to the Vite URL. Presenter is the default role (`role=presenter`).

| URL | Role | Description |
|---|---|---|
| `/` | Presenter | Introducing Glimt with its sibling definition |
| `/?presentation=five.md` | Presenter | Press `F`, then Right to reach slide 2. Right reveals A then B on successive presses. Left reverses them. |
| `/?presentation=course/deck.md&definition=variants/alt.yaml` | Presenter | Use an explicit definition in place of the sibling |
| `/?plain` | Presenter | Introducing Glimt without any definition |
| `/?plain&role=audience` | Audience | Read-only follower for the same plain deck |

`presentation` and `definition` are paths relative to the bundled `src/demos/` collection. Stay within that collection. Supply each parameter once at most. Missing explicit files, empty paths, repeated options, a nonempty `plain` value or combining `plain` with `definition` block startup. `plain` bypasses YAML only.

**Temporary restriction (C.16, C.19):** One effective step anywhere in the deck, even on a hidden or fully revealed slide, makes playback local only. Presenter explains the restriction when you try to open Audience. Neither role sends or receives synchronization state; a direct Audience URL displays no presentation content. An older Audience window may keep showing its last slide. Zero-step decks retain normal synchronization.

## Edit the example presentation

Edit `src/demos/introducing-glimt.md` and its [optional YAML definition](markdown.md#external-fragment-definitions). Vite bundles Markdown and YAML files. There is no browser-based file selector.

Separate slides with a top-level `---` thematic break. Leave a blank line before it after prose to avoid a Setext heading. Use [fenced notes](markdown.md#private-notes) for material to omit from public slides. HTML comments can appear on screen. Anyone with the source can read the notes.

If startup fails, check the Presenter error for an empty document or the opening line of a nested or unclosed notes fence. A skipped heading rank produces a Presenter console warning and allows startup.

## Start a presentation

1. For a separate Audience window, open Presenter with `?plain` or another zero-step selection.
2. Press `P` or click the **Open Audience View** button (monitor icon) in the toolbar.
3. The **Start Presentation** dialog appears:
   - **Automatic placement** (Chromium): Select a target display from the list.
   - **Manual placement** (all browsers): Opens a window that you manually position on your second display.
4. The Audience View opens and synchronizes with the Presenter.
5. Use the Audience View's auto-hiding toolbar to enter fullscreen.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `ArrowRight`, `PageDown`, or `Space` | Reveal one group, then when exhausted visit the next visible slide |
| `ArrowLeft` or `PageUp` | Reverse one group, then at step zero visit the previous visible slide |
| `ArrowDown` / `ArrowUp` | Next / previous visible section root, relative to the containing root |
| `Home` / `End` | First / last visible section root |
| `F` | Toggle Presentation Mode (fullscreen in Presenter window) |
| `O` | Toggle Slide Overview |
| `P` | Open/Close Audience View |
| `Escape` | Close Slide Overview or return to Presenter Mode |

Navigation works in Presenter View and local Presentation Mode. The Presenter toolbar's Previous and Next buttons follow Left and Right. In Slide Overview, arrows move the grid selection; Enter visits the selected visible slide. Audience View follows the Presenter. Click `?` in the Presenter View header for **Keyboard Shortcuts Help**.

Press `F` to see fragment playback. Presenter previews and Overview show complete content. Section jumps and Overview visits retain each slide's progress in memory. Home moves to the first visible root without resetting progress. Blackout preserves steps; navigation while blacked out skips hidden slides without stepping through them.

## Slide visibility and blackout

Hide a slide from the Presenter toolbar or Slide Overview to hide its entire subtree. A descendant you hide explicitly stays hidden when you show its parent again. Hiding the active slide or an ancestor keeps the position and blacks out Audience View and the local slide display. Presenter View retains the current preview.

Navigation skips hidden destinations. If there is no eligible destination, the position stays put. You can hide every root. Return to Presenter View, press `O` and use **Show All** to clear every visibility flag. A normal blank slide remains visible on a white background.

## Browser recommendations

- **Chromium** is the recommended browser for development and multi-display presentations.
- In **Firefox**, use Manual placement in the Start Presentation dialog.
- In **Vivaldi**, use F11 in the Audience View window instead of Glimt's fullscreen button (browser-specific focus-loss limitation).
- Newly opened Audience View windows may receive focus — switch back to the Presenter View manually.

See [Architecture](architecture.md) for how the app is assembled.
