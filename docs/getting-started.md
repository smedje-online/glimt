# Getting started

This guide covers the current local prototype workflow. Glimt does not yet have a command-line presentation importer or an in-app presentation picker.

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

The project also provides `npm test` to run the Vitest suite and `npm run build` to type-check and create a production build.

## Edit the example presentation

The example Markdown documents are in `src/demos/` (`demo1.md`, `demo2.md`, and `demo3.md`). The app currently loads `demo3.md` through this import in `src/main.ts`:

```ts
import markdown from './demos/demo3.md?raw'
```

Vite's `?raw` import supplies the Markdown file as a string. Edit `demo3.md` to change the currently displayed presentation. To load another included demo, change the imported filename to `demo1.md` or `demo2.md`. This selection is made in TypeScript; there is no external presentation configuration file or browser-based file selector.

The current initialization also configures slide separation in `src/main.ts` as `slideBreak: 'both'` and `headingLevel: 2`. The available strategies and their differences are described in [Markdown and slide boundaries](markdown.md).

## Navigate slides

Use these keys while the page is open:

| Key | Action |
|---|---|
| `ArrowRight`, `PageDown`, or `Space` | Next slide |
| `ArrowLeft` or `PageUp` | Previous slide |
| `Home` | First slide |
| `End` | Last slide |

Navigation stops at the first and last slide; it does not wrap around. The audience view displays one slide and a current/total slide count. Presenter View and cross-window synchronization are not part of this prototype.

See [Architecture](architecture.md) for how the app is assembled.