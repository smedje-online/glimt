# Glimt — Present freely.

Glimt is an experimental, independent presentation engine built with open web technologies. It starts with ordinary Markdown: content stays readable, editable, reusable, and version-controlled independently of the software that presents it. Glimt explores how that content can become a browser-based presentation while keeping the author in control.

## What Glimt does

This branch includes [0.4C](STATUS.md#04c-acceptance). Use local Presentation Mode for fragments. For two screens, use `?plain` or a deck with no effective reveal steps.

- **Presenter View** — Two-column layout with current and next slide previews, clock, placeholder speaker-notes area, progress bar, and a persistent toolbar with navigation and visibility controls.
- **Audience View** — Clean, full-window slide display synchronized with the Presenter via `BroadcastChannel`. Supports fullscreen with an auto-hiding toolbar.
- **Slide Overview** — Grid of all slides as thumbnails, with per-slide visibility toggles and keyboard navigation.
- **Presentation Mode** — Toggle fullscreen presentation in the Presenter window (`F` key), independent of the managed Audience View.
- **Display selection** — Choose a target display for the Audience View via the Start Presentation dialog (`P` key), with automatic screen discovery (Chromium) or manual placement fallback.
- **Keyboard Shortcuts Help** — Modal dialog (`?` button) showing all available shortcuts grouped by context.
- **Local fragments** — Define reveals in [external YAML](docs/markdown.md#external-fragment-definitions). Right reveals the next group and Left reverses it. Each slide remembers its progress.
- **Hierarchical navigation** — Once no step remains in that direction, Right and Left visit visible slides in document order. Down and Up jump between section roots. Headings determine hierarchy; a top-level `---` thematic break separates slides.
- **Slide visibility and blackout** — Hiding a slide also hides its descendants. A hidden active slide blacks out Audience View. Use **Show All** in Slide Overview to restore every slide.
- **Overflow detection** — Automatically detects when slide content exceeds the 16:9 slide boundaries and reports warnings.

Choose a bundled presentation [by URL](docs/getting-started.md#roles-and-urls). General file loading and CLI are not yet implemented.

## Quick Start

You need Node.js `^20.19.0` or `>=22.12.0` and npm. From the project root, run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite for **Introducing Glimt**. For a short example, append `?presentation=five.md`, press `F`, then press Right three times to visit slide 2 and reveal A and B. For synchronized Audience View, load `?plain` and press `P`.

Edit `src/demos/introducing-glimt.md` and its optional sibling `introducing-glimt.glimt.yaml`. Run `npm test` for the test suite or `npm run build` to type-check and build the app.

**Privacy:** HTML comments may appear publicly. Glimt excludes [private fenced notes](docs/markdown.md#private-notes) from public slides. Both windows load the Markdown source, so anyone with source access can read the notes. Presenter notes display is still a placeholder.

## Technology

Glimt uses TypeScript, Vite, `markdown-it` for Markdown parsing and rendering, Vitest for unit tests, and Playwright for end-to-end tests.

## Roadmap

Glimt is developed through small, testable milestones. Planned work includes:

- **v0.4** — [Hierarchical Navigation & Fragments](docs/design/v0.4.md) is in progress. Next: 0.4D — Synchronization & Recovery planning.
- **v0.5** — Transitions & Animations
- Later, in order: Themes and advanced layouts (formerly v0.5), then CLI, local server, and offline HTML distribution (formerly v0.6). Revised numbers await owner approval.

These are directions, not release commitments.

## Project status

v0.3.0 remains the last completed version of this experimental prototype. No public release is authorized.

## Browser Compatibility

Glimt's multi-screen and fullscreen features depend on browser-specific APIs. The following reflects manual testing on Linux Mint; results may vary by browser version and operating system.

| Browser | Screen selection | Fullscreen API |
|---|---|---|
| **Chromium** | ✓ Automatic placement via Window Management API | ✓ Works reliably |
| **Vivaldi** | ✓ Automatic placement via Window Management API | ⚠ Exits fullscreen when the window loses focus (e.g., Alt+Tab to Presenter View). Use F11 for persistent fullscreen. |
| **Brave** | ⚠ May report incomplete screen geometry (e.g., zero dimensions). Manual placement is the fallback. | ✓ Works reliably |
| **Firefox** | ✗ Window Management API not supported. Manual placement only. | ✓ Works reliably |

### Recommendations

- **Chromium** is the recommended browser for development and multi-display presentations.
- In **Firefox**, use the Manual placement option in the Start Presentation dialog to position the Audience View window on your second display.
- In **Brave**, if automatic placement options appear incomplete, use Manual placement.
- In **Vivaldi**, if fullscreen exits when you switch focus back to Presenter View, press F11 in the Audience View window instead of using Glimt's fullscreen button.
- Newly opened Audience View windows may receive focus, requiring the presenter to switch focus back to the Presenter View manually.

These observations are based on current browser behavior and may change as browser support evolves. Glimt does not guarantee universal support across all browsers or configurations.

## Documentation

- [Getting started](docs/getting-started.md)
- [Markdown and slide boundaries](docs/markdown.md)
- [Architecture](docs/architecture.md)
- [Project foundation](docs/project-foundation.md)
- [Project status](STATUS.md)
- [Changelog](CHANGELOG.md)

The source repository is hosted on [GitHub](https://github.com/smedje-online/glimt). The project is personal and open-source-oriented; public release and contribution arrangements are not yet settled.
