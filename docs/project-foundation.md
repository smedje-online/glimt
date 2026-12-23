# Glimt — Project Foundation and Working Instructions

**Revision:** 23 December 2026 — DP-01 documentation adoption
**Status:** Functional prototype with Presenter View and Audience View synchronization; no public release
**Project:** Glimt
**Working tagline:** *Present freely.*
**Project type:** Personal learning and experimentation project, with a possible future open-source release
**Repository:** `smedje-online/glimt` on GitHub

> This document describes the project's agreed principles, implemented prototype, and future plans. Planned features must not be described as implemented. Repository code and tests are authoritative for actual behavior.

## 1. Background

Glimt began with a practical problem in Marp HTML presentations: during two-screen teaching, some controls are in the audience window while the presenter primarily works in **Presenter View**. The original request was for an extensible toolbar in Presenter View.

After discussions with the Marp team, a standalone interface on top of Marp Core was considered. The project then developed into an **independent, Markdown-first presentation engine**. Marp is an inspiration, not a technical requirement. The prototype's original Marp Core dependency has been removed.

## 2. Vision and principles

**Glimt explores how open, text-based content can become flexible, browser-based presentations without binding the content to a particular presentation tool or Markdown renderer.**

The core principle is: **The content belongs to the author, not the presentation software.**

Glimt treats presentation as code: Markdown for content and structure, CSS for presentation, TypeScript for logic and interaction, HTML/browser technologies for execution, and Git for version control.

Established design principles:

- **Standard Markdown first:** A document should remain meaningful without Glimt; avoid mandatory tool-specific directives.
- **Separate responsibilities:** Document interpretation, HTML rendering, presentation state, views, and future distribution are distinct layers.
- **Replaceable components:** Use an existing Markdown engine behind a bounded adapter, not a custom general-purpose Markdown parser.
- **Simplicity over feature count:** Prefer small, testable experiments; avoid unnecessary frameworks and abstractions.
- **Presenter experience is central:** Two screens, navigation, and later extensible controls are the original motivation.
- **Portability and offline use:** Core features should not require a CDN, cloud service, or account. This is a distribution goal, not a verified property of exported presentations.
- **Personal project first:** Development should be useful, educational, and enjoyable. A larger open-source project is an option, not a requirement.

## 3. Current status: v0.3.0

### Implemented and tested

Milestones v0.1 and v0.2 remain in place. The v0.3 milestone adds:

- **Presenter View** with a two-column (2:1) layout, current/next slide previews, clock, speaker-notes area, progress bar with slide counter, and persistent toolbar.
- **Audience View** synchronized through `BroadcastChannel`, with a clean slide display, slide counter, and fullscreen support with an auto-hiding toolbar.
- **Presenter Toolbar** with previous/next navigation, visibility toggle, Slide Overview, and Open Audience View controls.
- **Slide Overview:** Scrollable grid of 16:9 thumbnails, per-slide visibility toggles, overflow indicators, and keyboard navigation.
- **Presentation Mode:** Local fullscreen presentation in the Presenter window using `F`, independent of Audience View.
- **Start Presentation dialog:** Display selection through the Window Management API (Chromium) or manual placement as a fallback; opened with `P` or the toolbar.
- **Keyboard Shortcuts Help:** Modal listing shortcuts grouped by category and context.
- **Slide visibility and blackout:** Individual slides can be hidden from Presenter View; a hidden active slide produces a black Audience View, and navigation skips hidden slides.
- **Overflow detection:** Detects content exceeding 16:9 slide bounds and distinguishes no overflow, detected overflow, and incomplete measurement.
- **Audience Window Opener:** Opens and reuses an Audience View window and handles popup blocking.
- **Display discovery:** Uses `window.getScreenDetails()` where supported, with manual placement as a fallback.
- **Resource cleanup:** Components support idempotent `dispose()` cleanup of subscriptions, listeners, and DOM elements.
- **Historical test record:** The v0.3 audit reports **735 Vitest unit tests** (23 files) and **57 Playwright E2E tests** (5 files). These are recorded historical results, not tests run during DP-01.

### Known limitations

- **Presentation loading:** The presentation is selected by a hardcoded Markdown import in `main.ts`; general file loading is not implemented.
- **Speaker notes:** Presenter View shows placeholder notes rather than extracting notes from Markdown.
- **Session handling:** The session ID (`dev-session`) is hardcoded; production session management is deferred.
- **Audience window management:** One locally managed Audience View is supported. Multiple managed views are deferred; display duplication is the practical way to show the same presentation on more screens.
- **Browser behavior:** Chromium is the primary tested browser. Firefox supports manual placement. Brave may report incomplete screen information. Vivaldi has a known Fullscreen API focus-loss limitation. Newly opened Audience windows may take focus, requiring a manual switch back to Presenter View.

Milestone **v0.3.0 is functionally achieved for the prototype**, not a production-ready or publicly released product.

## 4. Document model and slide boundaries

`parseDocument(source, options?)` returns a `PresentationDocument` with `slides`. A slide currently contains a zero-based `index` and a `markdown` string. The model contains neither browser DOM nor rendered HTML.

Current TypeScript API:

```ts
export interface DocumentOptions {
  slideBreak?: 'separator' | 'heading' | 'both'
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
}
```

| Strategy | Current behavior |
|---|---|
| `separator` | Top-level Markdown *thematic breaks* (`---`, `***`, `___`) create slide boundaries. **Default strategy.** |
| `heading` | Top-level headings at the selected level create slide boundaries; the heading is retained in the new slide. |
| `both` | Both rules apply; **experimental** and may be removed if it provides no practical value. |

- `headingLevel` is used only with `heading` or `both`; **H2 is the default** when omitted.
- `headingLevel` is ignored with `separator`, even if explicitly supplied.
- Only relevant top-level tokens count: a Setext underline, code block, or nested construct must not be misinterpreted as a separator.
- With `heading`, ordinary thematic breaks remain in slide content. With `separator` and `both`, breaks used as slide boundaries are removed.
- Empty slides are ignored; consecutive or overlapping boundaries do not create empty slides.
- Non-empty content before the first matching heading becomes a slide of its own.
- Indices are zero-based internally; the UI displays slide numbers starting at one.
- The document parser supports LF and CRLF.

Examples:

```ts
parseDocument(markdown) // separator
parseDocument(markdown, { slideBreak: 'heading' }) // H2
parseDocument(markdown, { slideBreak: 'heading', headingLevel: 1 })
parseDocument(markdown, { slideBreak: 'both', headingLevel: 2 })
```

**Known limitation:** Source text is split into separate Markdown strings and rendered slide by slide. Document-wide constructs, such as reference links defined on another slide, can therefore be lost. The document parser and renderer also create separate `markdown-it` instances; their syntax rules must remain consistent if plugins are introduced later.

## 5. Current architecture

```mermaid
flowchart TD
    A[Markdown .md] --> B[main.ts: composition root]
    B --> C[Document Layer: document.ts]
    C --> D[Slide model: Markdown per slide]
    D --> E[Renderer adapter: renderer.ts]
    E --> F[HTML slide elements]
    B --> G[PresentationRuntime: runtime.ts]
    F --> H[AudienceView: audience-view.ts]
    G -->|state changes| H
    H --> I[Browser DOM: active slide + counter]
    G -->|PresenterSync| J[Sync Layer: sync.ts]
    J --> K[BroadcastChannel Transport: transport.ts]
    K --> L[BroadcastChannel]
    L --> K2[BroadcastChannel Transport: transport.ts]
    K2 --> J2[AudienceSync: sync.ts]
    J2 --> G2[PresentationRuntime (audience)]
    B --> M[PresentationModeCoordinator]
    M --> N[PresenterView]
    N --> O[PresenterToolbar]
    N --> P[SlideOverview]
    N --> Q[KeyboardShortcutsHelp]
    M --> R[AudienceWindowOpener]
    M --> S[StartPresentationDialog]
    M --> T[OverflowChecker]
    J3[Keyboard input] --> M
```

Responsibilities:

- **Document Layer:** Interprets syntactic slide boundaries through `markdown-it` tokens and returns a renderer-independent document object.
- **Renderer (`MarkdownItRenderer`):** Converts each slide's Markdown to HTML through a `SlideRenderer` interface. Raw HTML is disabled in the current configuration.
- **Presentation Runtime:** Manages slide state and navigation without knowing Markdown or the DOM. Supports visibility management and blackout.
- **Audience View:** Updates DOM element visibility and the slide counter from runtime events. Supports responsive scaling and blackout.
- **PresentationModeCoordinator:** Manages transitions between Presenter View and local Presentation Mode, keyboard shortcuts, fullscreen lifecycle, and the Audience Window Opener.
- **Presenter View:** Two-column layout with slide previews, clock, speaker-notes area, progress bar, and toolbar.
- **Presenter Toolbar:** Navigation, visibility toggle, Slide Overview, and Open Audience View.
- **Slide Overview:** Grid of slide thumbnails with per-slide visibility and keyboard navigation.
- **Keyboard Shortcuts Help:** Modal listing keyboard shortcuts.
- **Sync Layer (`PresenterSync`/`AudienceSync`):** Role-based synchronization between Presenter and Audience through `BroadcastChannel`.
- **Overflow Detection:** Detects slide content exceeding 16:9 bounds.
- **`main.ts`:** Loads Markdown, configures parse options, composes components, and initializes a role based on the query parameter.

The runtime remains independent of Markdown, the DOM, and a server. Presenter View and Audience View are implemented and synchronized.

## 6. Technology stack and development environment

| Area | Current choice |
|---|---|
| Language | TypeScript |
| Development server and frontend build | Vite |
| Markdown parsing | `markdown-it` |
| HTML rendering | `MarkdownItRenderer` through `SlideRenderer` |
| UI | Vanilla TypeScript, HTML, and CSS; no UI framework |
| Tests | Vitest (unit tests) and Playwright (E2E tests) |
| Package manager | npm |
| IDE | WebStorm |
| Version control and hosting | Git and GitHub |
| Node.js | Node 26 is used in the current development environment through nvm |

The current demo is in `src/demos/` and is selected in `src/main.ts` through a raw Markdown import. It is `09-slides-HTTP-API-glimt.md` and uses the `separator` strategy. The parser default is also `separator`.

Local development:

```sh
npm install
npm run dev
npm test
npm run build
```

The exact Node.js requirements follow the installed Vite version and `package.json`; Glimt has no global installation procedure.

## 7. Distribution and offline use (planned)

The preferred direction is a CLI with two future commands:

```sh
# Planned — not implemented
glimt present slides.md

# Planned — not implemented
glimt build slides.md
```

- **`glimt present`:** Starts a local HTTP server on loopback, serves the presentation and assets, and opens the browser. Presenter and Audience Views should use the same origin. The server must not own runtime state.
- **`glimt build`:** Generates a portable HTML presentation usable offline without installing Glimt. A single HTML file is preferred where practical; a directory of local assets may be needed.
- **No required external services:** Core assets should be bundled locally or embedded. Images, fonts, and other dependencies need a future asset strategy.
- **`file://` and synchronization:** Basic viewing/navigation should work. Do not assume Presenter synchronization works or fails solely based on the URL scheme; test the actual handshake and provide a clear fallback on failure.
- **Future local-server security:** Bind to `127.0.0.1` by default, restrict served files, avoid path traversal, and treat raw HTML/JavaScript as a separate trust concern.

The CLI, HTTP server, export format, packaging, and synchronization approach are **not yet selected or implemented** in concrete form.

## 8. Development roadmap

Milestones indicate direction, not release commitments.

| Milestone | Focus | Status / success criterion |
|---|---|---|
| **0.1** | Markdown parsing, rendering, and runtime | **Functionally achieved:** Markdown → slides → HTML → navigation; tests and documentation |
| **0.2** | Presenter View and synchronization | **Functionally achieved:** Presenter View, Audience View, `BroadcastChannel` synchronization, slide visibility, blackout, and overflow detection |
| **0.3** | Presenter toolbar, slide overview, and presentation controls | **Functionally achieved:** Toolbar, Slide Overview, Keyboard Shortcuts Help, Presentation Mode, Start Presentation display selection, and Audience fullscreen |
| **0.4** | Transitions, fragments, and animations | Planned exploration of progressive slide-content presentation |
| **0.5** | Themes and advanced layouts | CSS-based themes and layout options |
| **0.6** | CLI, local server, and offline HTML | `present` and `build` with portable execution |

Possible future ideas include extracting real speaker notes from Markdown, a timer, non-linear navigation, interactive slides, and optional Marp import. These are not requirements for v0.3.

**Important principle:** Glimt may use its own JavaScript for animations without automatically allowing arbitrary JavaScript embedded in presentation content.

## 9. Open questions and technical debt

### Resolved questions

1. **~~Presenter synchronization~~** — **Resolved (v0.2):** `BroadcastChannel` provides synchronization on localhost. Presenter owns state; Audience is read-only. The protocol uses a `sessionId` for isolation.
2. **~~Presenter View~~** — **Resolved (v0.2–v0.3):** Implemented with toolbar, Slide Overview, Keyboard Shortcuts Help, and Presentation Mode.
3. **~~Slide Overview~~** — **Resolved (v0.3):** Implemented with per-slide visibility and keyboard navigation.
4. **~~Overflow detection~~** — **Resolved (v0.2):** Three-state model supports incomplete measurement results.

### Open questions

1. **Speaker notes:** How can notes be represented without making standard Markdown depend on Glimt-specific directives?
2. **Configuration:** Where and how should slide boundaries, themes, and future presentation settings be stored externally? TypeScript options exist; the file format is undecided.
3. **`both`:** Is the combined strategy useful, or does it make authoring less predictable?
4. **Markdown context:** How should reference definitions and other document-wide constructs work across slides?
5. **Parser/renderer consistency:** How can the two `markdown-it` instances avoid acquiring different plugins or rules?
6. **Layout:** The current layout is 16:9; automatic fitting for overflowing slides, responsive formats, and accessibility need separate evaluation.
7. **Offline assets and distribution:** When should single-file HTML be preferred over local asset directories, and how should content be packaged safely?
8. **Security:** How should raw HTML and future interactive user content be handled?
9. **Open source:** License, publication, package identity, and contribution model are not settled.
10. **Dynamic session ID:** Should hardcoded `DEV_SESSION_ID` be replaced with a UUID for production readiness?
11. **File loading:** A CLI-first workflow (`glimt present slides.md`) is the primary direction. A graphical file picker is a possible future option, not a requirement.
12. **Fragment representation:** No representation or Markdown authoring syntax has been selected for v0.4.
13. **Navigation state:** It is undecided whether active-fragment state belongs in `PresentationRuntime` and the synchronization protocol or elsewhere.

### Technical debt

- **Slide Overview styling:** `SlideOverview` maintains its own slide-styling rules (`.so-thumbnail-content`), duplicating parts of the shared styles (`.glimt-slide` and `.pv-slide-content`). Future theme work may consolidate these under one source of truth.
- **`window.opener` nullification:** Deferred pending compatibility analysis of the managed-window lifecycle.

## 10. Documentation and Git workflow

The repository is the **source of truth**. Use repository discussions and review for design work; external chat content does not synchronize to Git automatically.

Repository documentation:

```text
README.md                       Project introduction and Quick Start
AGENTS.md                       Project-specific assistant instructions
CHANGELOG.md                    Completed milestones and unreleased changes
STATUS.md                       Current milestone, limitations, decisions, and next action
docs/project-foundation.md      Vision, decisions, status, and roadmap
docs/getting-started.md         Local development and demo workflow
docs/markdown.md                Slide-boundary strategies and Markdown semantics
docs/architecture.md            Current components and responsibilities
```

Update relevant documentation alongside significant code changes. Describe current functionality concretely and keep it separate from plans. Follow the [Smedje Development Guide](https://github.com/smedje-online/development-practices/blob/main/DEVELOPMENT-GUIDE.md) for shared development and review practices; no separate formal ADR process is required by this project document.

## 11. Working with the developer

- Use this foundation together with current repository code and tests. Investigate implementation when behavior conflicts with documentation, then record the discrepancy rather than silently reconciling it.
- Communicate with the developer in Danish. Technical documentation, code, comments, prompts, and commit messages follow the shared English-language convention.
- The product owner controls product direction, scope, architectural decisions, and acceptance. Follow the shared guide for implementation and independent review responsibilities.
- Define behavior, contracts, and acceptance criteria before substantial implementation. Select verification appropriate to the change; report only checks actually performed.
- Preserve the Markdown-first principle and technical independence from Marp.
- Work in small steps and avoid speculative abstractions. Explain significant trade-offs and make limitations clear.
- Keep the renderer, Document Layer, runtime, views, and future server/build components separate.
- Do not describe planned features as implemented.
- Update repository documentation when an approved decision is implemented; do not assume discussion automatically changes repository files.
- Prioritize open standards, offline portability, and minimal external dependencies without overstating what the prototype currently supports.

## 12. Next actions

1. **DP-01 adoption:** Prepare the repository changes and review package for independent review; implementation completion is not approval or acceptance.
2. **v0.4 — Transitions, fragments, and animations:** Before implementation, agree on scope, fragment representation, navigation-state ownership, and acceptance criteria.
3. **v0.5 — Themes and advanced layouts:** Explore CSS-based themes and possible consolidation of slide styling.
4. **v0.6 — CLI, local server, and offline HTML:** Consider `glimt present` and `glimt build` with portable execution.

---

*Glimt — Present freely.*
