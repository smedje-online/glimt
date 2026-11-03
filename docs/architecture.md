# Architecture

The prototype has a small pipeline: `main.ts` loads one Markdown source, the document layer splits it into slides, the renderer converts each slide to HTML, and the audience view connects the rendered elements to presentation state.

```mermaid
flowchart LR
    Markdown["src/demos/demo3.md"] --> Main["main.ts"]
    Main -->|"parseDocument(source, options)"| Document["Document Layer<br/>document.ts"]
    Document -->|slides| Main
    Main -->|render each slide's Markdown| Renderer["Markdown renderer adapter<br/>renderer.ts"]
    Renderer -->|HTML strings| Main
    Main -->|mount slide sections and status| DOM["Audience DOM"]
    Main -->|slide count| Runtime["Presentation Runtime<br/>runtime.ts"]
    Keyboard["Keyboard events"] --> Runtime
    DOM --> Audience["Audience View<br/>audience-view.ts"]
    Runtime -->|slide-change notifications| Audience
    Audience -->|show active slide and update count| DOM
```

## Components

- **Document Layer (`document.ts`)** — Uses `markdown-it` block tokens to identify top-level slide boundaries. `parseDocument` returns slide objects containing an index and the Markdown source for that slide. It does not render slides or manipulate the page DOM.
- **Markdown renderer adapter (`renderer.ts`)** — `MarkdownItRenderer` converts a slide's Markdown into HTML using `markdown-it`. HTML input is disabled; linkification is enabled. It is separate from the slide-boundary and navigation logic.
- **Presentation Runtime (`runtime.ts`)** — Stores the current slide index and slide count, bounds-checks navigation, and notifies subscribers when the active index changes. It does not parse Markdown or access the DOM.
- **Audience View (`audience-view.ts`)** — Receives the runtime, slide container, and status element. It shows the active slide, hides the others, and updates the current/total count when notified by the runtime.
- **Application initialization (`main.ts`)** — Imports `demo3.md` as raw text, configures `parseDocument` with `both` and H2, renders the slide HTML, mounts the elements, creates the runtime and audience view, and maps keyboard events to runtime navigation.

The runtime is independent of Markdown parsing and DOM manipulation so navigation state can be handled without knowing the source format or how a view displays slides. In this prototype, `main.ts` connects those responsibilities directly; no separate application framework or presenter view is implemented.

Marp was an early inspiration for Glimt's Markdown-first direction, but it is no longer a dependency. The current implementation uses `markdown-it` for parsing and rendering.