# Glimt — Present freely.

Glimt is an experimental, independent presentation engine built with open web technologies. It starts with ordinary Markdown: content stays readable, editable, reusable, and version-controlled independently of the software that presents it. Glimt explores how that content can become a browser-based presentation while keeping the author in control.

## The v0.1 prototype

The current prototype can:

- Split a Markdown document into slides using thematic-break separators, configured headings, or both.
- Render slide Markdown to HTML with `markdown-it`.
- Display one audience-facing slide at a time with a current/total slide count.
- Navigate slides with the keyboard.

The app loads one example Markdown file selected in `src/main.ts`; it does not yet include a presentation picker or Presenter View. Slide separation is configured in TypeScript: `separator` is the default strategy, and `heading` and `both` use H2 by default. The prototype explicitly selects `both` with H2; `both` is experimental.

## Quick Start

You need Node.js `^20.19.0` or `>=22.12.0` and npm. From the project root, run:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Edit the selected example in `src/demos/` to change the presentation. Run `npm test` for the test suite or `npm run build` to type-check and build the app.

## Technology

The current prototype uses TypeScript, Vite, `markdown-it` for Markdown parsing and rendering, and Vitest for tests.

## Roadmap

Glimt is developed through small experiments. Planned—not implemented—work includes a Presenter View with synchronization, a CLI workflow and portable HTML output, and further exploration of themes and transitions. These are directions, not release commitments.

## Project status

Glimt is an experimental 0.1 learning project under active development, not a production-ready presentation platform. Its implementation and workflow may change as the project develops.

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

These observations are based on current browser behavior and may change as browser support evolves. Glimt does not guarantee universal support across all browsers or configurations.

## Documentation

- [Getting started](docs/getting-started.md)
- [Markdown and slide boundaries](docs/markdown.md)
- [Architecture](docs/architecture.md)
- [Project foundation](docs/project-foundation.md)

The project is personal and open-source-oriented; a public release and contribution arrangements are not yet settled.
