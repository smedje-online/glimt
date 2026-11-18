# Architecture

The prototype has a small pipeline: `main.ts` loads one Markdown source, the document layer splits it into slides, the renderer converts each slide to HTML, and the audience view connects the rendered elements to presentation state. Synchronization between Presenter and Audience tabs is handled by the sync layer (`sync.ts`) using the `BroadcastChannel` transport.

```mermaid
flowchart LR
    Markdown["src/demos/demo-images.md"] --> Main["main.ts"]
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
    Runtime -->|"PresenterSync (role=presenter)"| Sync["Sync Layer<br/>sync.ts"]
    Sync -->|"BroadcastChannelTransport"| Transport["Transport<br/>transport.ts"]
    Transport -->|"SyncMessage"| Channel["BroadcastChannel"]
    Channel -->|"SyncMessage"| Transport2["Transport<br/>transport.ts"]
    Transport2 -->|"AudienceSync (role=audience)"| Sync2["Sync Layer<br/>sync.ts"]
    Sync2 -->|state updates| Runtime2["Presentation Runtime<br/>runtime.ts"]
```

## Components

- **Document Layer (`document.ts`)** — Uses `markdown-it` block tokens to identify top-level slide boundaries. `parseDocument` returns slide objects containing an index and the Markdown source for that slide. It does not render slides or manipulate the page DOM.
- **Markdown renderer adapter (`renderer.ts`)** — `MarkdownItRenderer` converts a slide's Markdown into HTML using `markdown-it`. HTML input is disabled; linkification is enabled. It is separate from the slide-boundary and navigation logic.
- **Presentation Runtime (`runtime.ts`)** — Stores the current slide index and slide count, bounds-checks navigation, and notifies subscribers when the active index changes. It does not parse Markdown or access the DOM.
- **Synchronization Protocol (`protocol.ts`)** — Defines message types, type guards, and payload interfaces for synchronization between Presenter and Audience Views without depending on browser or DOM APIs.
- **BroadcastChannel Transport (`transport.ts`)** — Wraps the browser's `BroadcastChannel` API to send and receive `SyncMessage` objects across tabs and windows. It validates messages via the protocol's type guards, filters by session ID, and manages subscriptions. It is role-agnostic and does not depend on Presenter or Audience View logic.
- **Sync Layer (`sync.ts`)** — Connects `PresentationRuntime` to `BroadcastChannelTransport` with role-specific behavior. `PresenterSync` broadcasts state changes and responds to requests; `AudienceSync` requests state on join and applies updates. The sync layer does not parse Markdown, access the DOM, or manage navigation.
- **Audience View (`audience-view.ts`)** — Receives the runtime, slide container, and status element. It shows the active slide, hides the others, and updates the current/total count when notified by the runtime. Each slide is rendered at a fixed logical size (1280×720px, 16:9) and scaled via CSS `transform: scale()` to fit the responsive `#slides` container. A `ResizeObserver` watches the container and rescales on window resize, ensuring text, images, and spacing all scale uniformly. Supports `dispose()` for proper cleanup of runtime subscriptions, the `ResizeObserver`, and pending animation frames.
- **Presentation Mode Coordinator (`presentation-mode.ts`)** — Manages switching between Presenter View and full-screen Presentation Mode within a single Presenter window. Reuses `AudienceView` for Presentation Mode display. Handles keyboard shortcuts (`F` to toggle, `O` to toggle Slide Overview in Presenter Mode, `Escape` to return to Presenter Mode, standard navigation keys in both modes), requests and exits fullscreen via the Fullscreen API, and ensures only one local view is mounted at a time. When the Slide Overview overlay is open, the coordinator's keyboard handler yields to the overview's handler, preventing navigation key conflicts. The authoritative `PresentationRuntime` and `PresenterSync` remain alive during mode switches. Fullscreen rejection is handled gracefully — Presentation Mode works without fullscreen. If the user exits fullscreen via the browser, the window automatically returns to Presenter Mode. Fullscreen ownership is verified by checking whether the fullscreen element is a descendant of the application container, so unrelated fullscreen elements are not affected. A monotonically increasing sequence number (`fullscreenSeq`) guards against stale asynchronous fullscreen operations during rapid mode switching — if the sequence changes while a fullscreen request is pending, the `.finally()` callback reconciles the browser's fullscreen state with the application's current display mode by calling `exitFullscreen()` when the app is no longer in Presentation Mode. The fullscreen target element is captured by reference so reconciliation works even after the element has been removed from the DOM. After returning to Presenter Mode, `PresenterView.refreshLayout()` is called to ensure slide previews are correctly scaled immediately. On `dispose()`, fullscreen is exited only when Glimt owns the fullscreen element.
- **Presenter Toolbar (`presenter-toolbar.ts`, `presenter-view.css`)** — A persistent toolbar anchored to the bottom of the right column in Presenter View, providing navigation controls and placeholder buttons for future features. No slide counter — that information is displayed in the Progress Bar. Connected to `PresentationRuntime` via subscription — updates disabled button states on navigation. Previous and Next buttons call `runtime.previous()` and `runtime.next()`. Previous is disabled on the first slide; Next is disabled on the last slide. The Slide Overview button is enabled and wired to `PresenterView.toggleOverview()` by PresenterView. Uses inline SVG outline icons (chevron-left, chevron-right, layout-grid, maximize, ellipsis) with consistent 2px stroke width. Buttons have transparent backgrounds, relying on the toolbar's `#505D70` background. Includes disabled placeholder buttons for Fullscreen and a secondary-actions menu that are visually dimmed until implemented in future iterations. Uses semantic HTML `<button>` elements with accessible labels (`aria-label`, `aria-disabled`) and keyboard focus indicators (`:focus-visible`). On `dispose()`, unsubscribes from the runtime and removes its DOM elements. Styled with a light blue-gray background (`#505D70`), rounded corners, and high-contrast SVG icons.
- **Presenter View (`presenter-view.ts`, `presenter-view.css`)** — Functional Presenter View connected to `PresentationRuntime`. Subscribes to runtime slide changes and updates two slide preview panels (current and next), a live clock, a speaker notes placeholder, a progress bar with slide counter, and a `PresenterToolbar`. Slide previews render actual presentation content using the shared `SlideRenderer` and scale it via CSS transform to fit the preview panels while maintaining 16:9 aspect ratio. At the final slide, the next-slide panel shows an "End of Presentation" placeholder. Accepts an optional `OverflowResultStore` to display overflow warning badges on slide previews and a global overflow summary in the header. Per-slide warning badges show direction (H, V, or both) and approximate overflow amount in CSS pixels. The global summary is positioned next to the Glimt brand and displays as a compact red badge with dark text when overflow is detected (e.g., "3 slides with overflow"), or as neutral gray text ("Checking slides…") while measurements are pending. The badge style is toggled via the `pv-overflow-badge` CSS class. Warnings update on navigation and when async overflow results arrive. Slides without overflow and slides awaiting measurement do not display a warning. Exports pure calculation functions (`calculateProgress`, `formatSlideCounter`, `nextSlideIndex`) for unit testing. Exposes `refreshLayout()` for external callers (e.g., `PresentationModeCoordinator`) to force a preview rescale after mode transitions. Provides `toggleOverview()`, `openOverview()`, and `closeOverview()` to manage the Slide Overview overlay. On `dispose()`, pending animation frames are cancelled, overflow subscriptions are released, the toolbar is disposed, and any open overview is closed. Accessible via `?role=presenter`.
- **Slide Overview (`slide-overview.ts`, `presenter-view.css`)** — A scrollable grid overlay within Presenter View displaying all slides as 16:9 thumbnails. Each thumbnail shows rendered slide content scaled to fit, with a slide number badge positioned below the thumbnail. The currently active slide is highlighted with a green border; the keyboard-selected thumbnail with a blue border. Selection state is local to the component — `PresentationRuntime` remains the single source of truth. Supports keyboard navigation (arrows, Enter, Escape, Page Up/Down, Home/End) and click navigation. Opening and closing does not change the active slide. Uses `role="dialog"` with accessible labels and `aria-current` on thumbnails. On `dispose()`, keyboard listeners are detached and the overlay is removed from the DOM.
- **Application initialization (`main.ts`)** — Imports `demo-images.md` as raw text, configures `parseDocument` with `both` and H2, renders the slide HTML, mounts the elements, creates the runtime, and detects the role via query parameter to wire up the correct mode. Roles: `?role=presenter` (Presentation Mode Coordinator with Presenter View, keyboard navigation, fullscreen toggle, and sync), `?role=audience` (read-only follower with sync), and no parameter (local mode without sync). Each mode creates an `OverflowChecker` that checks all slides for overflow after initial render. On `beforeunload`, all modes dispose their resources: `OverflowChecker`, `AudienceView` (or `PresentationModeCoordinator`), `AudienceSync`/`PresenterSync`, and keyboard event listeners.
- **Overflow Detection (`overflow.ts`)** — Detects when rendered slide content exceeds the physical slide boundaries (1280×720px). Uses an offscreen measurement surface at the fixed logical slide dimensions with the same CSS styling as displayed slides. Waits for images to finish loading before measuring, with a per-image timeout (5 seconds) that prevents a missing or broken image from blocking detection indefinitely. Uses `getBoundingClientRect()` on all descendants (measured relative to the physical slide origin) and `scrollWidth`/`scrollHeight` as secondary signals. Content that enters the padding area but remains within the physical slide boundary is not reported as overflow. Reports overflow through `console.warn` with slide number, direction, and approximate pixel amount. Deduplicates warnings so the same slide does not produce repeated output. Overflow results have three distinguishable outcomes: (1) successfully checked with no overflow, (2) successfully checked with overflow detected, and (3) measurement failed or was incomplete (e.g., image timeout, DOM error). Incomplete results are reported with `incomplete: true` so the Presenter View can distinguish them from successful no-overflow checks. `checkSlides()` continues checking remaining slides even if one fails. Exports `SLIDE_WIDTH` and `SLIDE_HEIGHT` constants (shared with `audience-view.ts`), `detectOverflow()` (synchronous, for visible elements), `measureSlideOverflow()` (async, with image loading and timeout), `OverflowChecker` (orchestrator with lifecycle management), `ConsoleOverflowReporter` (deduplicating console reporter that handles incomplete results), `OverflowResultStore` (observable store that implements `OverflowReporter` and holds the latest result per slide index with subscription support), and `MultiReporter` (forwards results to multiple reporters). A custom `OverflowReporter` can be injected for testing.
- **Overflow Result Store (`overflow.ts`)** — `OverflowResultStore` is a minimal observable store for overflow results. It implements `OverflowReporter` so it can receive results directly from `OverflowChecker`. It stores the latest result per slide index, provides `getResult()` and `hasResult()` to distinguish between "no overflow", "incomplete", and "not yet checked", and supports `subscribe()` / unsubscribe for UI components to observe changes. Global summary methods — `getOverflowCount()`, `getIncompleteCount()`, `getTotalChecked()`, and `hasPendingResults(totalSlides)` — enable presentation-wide overflow counting for the Presenter View header summary. `getOverflowCount()` excludes incomplete results so they are not counted as overflow. `PresentationModeCoordinator` owns the store and passes it to `PresenterView`. On disposal, the store clears results and subscribers.

The runtime is independent of Markdown parsing and DOM manipulation so navigation state can be handled without knowing the source format or how a view displays slides. In this prototype, `main.ts` connects those responsibilities directly. The Presenter View (`presenter-view.ts`) is implemented and accessible via `?role=presenter`.

## Shared Slide Dimensions

Logical slide dimensions (1280×720px, 16:9) are defined once in `overflow.ts` as exported constants (`SLIDE_WIDTH`, `SLIDE_HEIGHT`) and imported by `audience-view.ts`. CSS custom properties (`--glimt-slide-width`, `--glimt-slide-height`) in `:root` (defined in `style.css`) are used by both `style.css` (`.glimt-slide`) and `presenter-view.css` (`.pv-slide-content`) to ensure identical dimensions across Audience View, Presenter View, and overflow detection.

## Synchronization Protocol

Glimt 0.2 introduces a synchronization protocol (`src/protocol.ts`) enabling cross-window communication between a Presenter and one or more Audience Views.

### Roles and Responsibilities

- **Presenter (Authoritative Owner):** Instantiates the browser-independent `PresentationRuntime`, controls navigation state, and broadcasts authoritative state updates.
- **Audience Views (Followers):** Read-only views that follow presentation state received from the Presenter. Audience Views do not independently modify or advance the presentation.

### Message Types

All messages are typed as a discriminated union (`SyncMessage`) using the `type` field and carry a `sessionId` string to isolate concurrent presentation sessions:

1. **`STATE_REQUEST` (`StateRequestMessage`):**
   - Sent by an Audience View when mounting or reconnecting to query the current presentation state.
   - Payload: `{ type: 'STATE_REQUEST', sessionId: string }`

2. **`STATE_UPDATE` (`StateUpdateMessage`):**
   - Broadcast by the Presenter in response to requests or runtime state transitions.
   - Payload: `{ type: 'STATE_UPDATE', sessionId: string, state: { activeIndex: number } }`

3. **`PRESENTER_CLOSED` (`PresenterClosedMessage`):**
   - Broadcast by the Presenter upon controlled shutdown or disconnect.
   - Payload: `{ type: 'PRESENTER_CLOSED', sessionId: string }`

## BroadcastChannel Transport

The transport layer (`src/transport.ts`) sits between the protocol and the browser, providing a concrete mechanism for sending and receiving `SyncMessage` objects across browser tabs and windows.

### Design

- **`BroadcastChannelTransport`** — A session-scoped transport that wraps the browser's `BroadcastChannel` API. It uses a session-specific channel name (`glimt:{sessionId}`) to isolate concurrent presentation sessions.
- **`BroadcastChannelProvider`** — A minimal interface (`createChannel(name: string): BroadcastChannel`) that abstracts the channel factory. Production code uses the native `BroadcastChannel` constructor; tests inject a fake implementation.
- **`channelNameFor(sessionId)`** — A helper that builds the channel name string.

### Responsibilities

The transport is responsible for:

- Sending `SyncMessage` objects to all peers sharing the same session.
- Validating incoming messages via `isSyncMessage()` from the protocol module.
- Filtering out messages whose `sessionId` does not match the transport's session.
- Managing a subscription model (`subscribe` / returned unsubscribe function).
- Closing the channel and clearing subscribers (`close()`), idempotently.

### What the transport does not do

- It does not know whether it is used by a Presenter or an Audience View.
- It does not implement heartbeat, reconnect, timeouts, or fallback transports.
- It does not distribute session IDs via URLs or query parameters.
- `PRESENTER_CLOSED` is a best-effort notification; the transport does not guarantee delivery.

## Sync Layer

The sync layer (`src/sync.ts`) sits between the runtime (state) and transport (messaging), providing role-specific synchronization behavior.

### PresenterSync

`PresenterSync` connects an authoritative `PresentationRuntime` to a `BroadcastChannelTransport`:

- Subscribes to runtime slide changes and broadcasts `STATE_UPDATE` messages.
- Responds to `STATE_REQUEST` messages with the current state, including when the Presenter has not navigated yet.
- Sends `PRESENTER_CLOSED` on disposal (best-effort notification).
- Keeps synchronization logic outside `PresentationRuntime`.
- Disposal is idempotent and stops all communication.

### AudienceSync

`AudienceSync` connects a read-only Audience view to a Presenter:

- Requests the current state via `STATE_REQUEST` when joining a session.
- Applies valid `STATE_UPDATE` messages through the `onStateChange` callback.
- Ignores invalid indices (negative or non-integer).
- Preserves the last displayed slide if the Presenter disconnects.
- Never becomes authoritative — no method to change presentation state.
- The caller (e.g., `main.ts`) validates indices against the actual slide count before applying them.

### Role Detection

`main.ts` detects the role via query parameter:

- `?role=presenter` — Presenter View with keyboard navigation and sync. Displays the functional Presenter View layout with slide previews, clock, and progress.
- `?role=audience` — Read-only Audience following the Presenter; keyboard navigation disabled.
- No role parameter — Legacy local mode: keyboard navigation without sync.

A fixed development session ID (`dev-session`) is used for the prototype. Session ID distribution via URLs or automatic window management is future work.

## Presenter View (Functional)

The Presenter View (`src/presenter-view.ts`, `src/presenter-view.css`) is a functional component connected to `PresentationRuntime`, displaying live slide previews, clock, and presentation progress. Accessible via `?role=presenter`.

### Layout

The layout uses a two-column CSS Grid with a **2:1 width ratio** (left column 2/3, right column 1/3), plus a header above and progress bar below.

1. **Header** — Glimt branding on the left with the global overflow summary positioned immediately to its right, and controls on the far right. The Overview button (⊞) is interactive and toggles the Slide Overview overlay. The remaining controls (minimize, maximize/restore, close, end) are non-interactive placeholders with reduced opacity. The overflow summary appears as a compact red badge with dark text when overflow is detected, or as neutral gray text ("Checking slides…") while measurements are pending.
2. **Left Column (2/3 width)** — Two components stacked vertically:
   - **Current Slide** at the top, constrained to approximately 55% of the left column height using `flex-basis` and `max-height`. The preview content area fills the available space without forcing a 16:9 aspect ratio — the actual slide (1280×720px, 16:9) is scaled proportionally by JavaScript (`Math.min(scaleX, scaleY)`) to fit within both the available width and height, then centered horizontally and vertically via flexbox (`.pv-slide-wrapper`). This ensures no slide content is cropped even when the viewport has a different aspect ratio. Horizontally centered within its available area.
   - **Speaker Notes** below the current slide, filling the remaining vertical space with `flex: 1`. Notes are scrollable when content exceeds the available height. Placeholder text at 26px with vertical scrolling.
3. **Right Column (1/3 width)** — Three components stacked vertically:
   - **Next Slide** at the top, using the full column width with a fixed 16:9 aspect ratio. Its height is determined independently by its own width, not by the Current Slide's height. At the final slide, shows an "End of Presentation" placeholder.
   - **Clock** directly below Next Slide, showing the current local time in `HH:mm` format at 48px bold typography with tabular numerals.
   - **Presenter Toolbar** anchored to the bottom of the right column, horizontally centered. Previous and Next navigation buttons using inline SVG outline icons (chevron-left, chevron-right), an enabled Slide Overview button (layout-grid icon) wired to `toggleOverview()`, and disabled placeholder buttons for Fullscreen (maximize icon) and secondary actions (ellipsis icon). No slide counter — that information is displayed in the Progress Bar. Buttons use transparent backgrounds, relying on the toolbar's `#505D70` background. Styled with rounded corners, consistent 2px stroke SVG icons, and clear hover/focus states. Uses semantic HTML `<button>` elements with accessible labels and keyboard focus indicators.
4. **Progress Bar** — A prominent horizontal progress bar (20px height) with a large numerical slide counter (e.g., `3 / 8`, 24px bold). Progress is calculated as `(activeIndex + 1) / totalSlides * 100` and updates live with navigation. Empty presentations are handled safely.

### Slide Preview Scaling

Slide content is rendered at a fixed logical size (1280×720px, 16:9) then scaled down using CSS `transform: scale()` to fit inside the preview panel. This preserves the original layout, typography, and proportions without clipping or distorting content. The scale factor is computed as `min(containerWidth / slideWidth, containerHeight / slideHeight)` using `offsetWidth`/`offsetHeight` (not `getBoundingClientRect()`) so that CSS transforms are not included in the measurement, making scaling idempotent — repeated calls with unchanged container dimensions produce the same scale value. Both preview panels are rescaled together in a single coalesced `requestAnimationFrame` callback, so repeated scheduling (e.g., from `ResizeObserver` or `refreshLayout()`) collapses into one frame. A `ResizeObserver` watches both preview panels and triggers rescaling on window resize. Pending animation frames are cancelled on dispose to prevent mutations of disposed views. The public `refreshLayout()` method allows external callers to force a rescale, for example after returning from fullscreen Presentation Mode.

### Graphical Content

Both Audience View and Presenter View support standard Markdown image syntax (`![alt](url)`) for common image formats: PNG, JPEG, WebP, and SVG.

- **Image rendering:** The `MarkdownItRenderer` (using `markdown-it`) converts image references to `<img>` tags. Inline HTML is disabled, so SVG must be referenced via Markdown image syntax rather than embedded directly.
- **CSS constraints:** Images are constrained by `max-width: 100%` and `max-height: 65%` with `object-fit: contain`. This preserves the image's native aspect ratio while preventing it from overflowing the slide's padding area. The 65% height limit leaves room for headings, text, and lists on the same slide.
- **Responsive scaling:** Both Audience View and Presenter View use a fixed logical slide canvas (1280×720px) scaled uniformly via CSS `transform: scale()`. This ensures images scale proportionally with text and spacing when the browser window is resized. The Audience View uses a `ResizeObserver` on the `#slides` container; the Presenter View uses `ResizeObserver` on each preview panel. The scale factor is `min(containerWidth / 1280, containerHeight / 720)`, preserving the 16:9 aspect ratio.
- **SVG handling:** SVG images referenced via `![alt](svg-url)` are rendered as `<img>` tags and scale uniformly with the CSS transform applied to slide previews. Vector graphics retain their quality at any scale.
- **Consistent rendering:** The Presenter View's `.pv-slide-content` uses the same image CSS rules and fixed logical dimensions as the Audience View's `.glimt-slide`, ensuring visual consistency between the full-size audience display and the scaled-down presenter previews.
- **Demo file:** `src/demos/demo-images.md` provides a test presentation covering PNG, JPEG, WebP, SVG, and combined text+image slides.

#### Limitations

- Inline HTML is disabled in the Markdown renderer, so inline SVG (`<svg>...</svg>`) is not supported.
- No image positioning, floating, or advanced layout controls (e.g., side-by-side images).
- No Mermaid or other diagram-to-image rendering.
- No lazy loading or image preload strategies.
- The fixed logical slide size (1280×720) assumes a 16:9 aspect ratio; configurable aspect ratios are future work.
- Images are loaded from the same origin or absolute URLs; relative paths in Markdown resolve against the page URL.

### Runtime Integration

PresenterView subscribes to `PresentationRuntime` slide-change notifications and updates all visual elements (both previews, progress bar, slide counter) on each change. On `dispose()`, it unsubscribes from the runtime, clears the clock interval, and removes its DOM elements.

### Pure Calculation Functions

Three pure functions are exported for unit testing without DOM dependencies:

- `calculateProgress(activeIndex, totalSlides)` — Returns progress percentage (0–100). Handles empty presentations.
- `formatSlideCounter(activeIndex, totalSlides)` — Returns one-based slide counter string (e.g., `"3 / 8"`).
- `nextSlideIndex(activeIndex, totalSlides)` — Returns the next slide index or `-1` at the end.

### Responsive Behavior

The layout uses CSS Grid and Flexbox with three breakpoints:

- **Desktop (>1024px):** Two-column layout (2:1 ratio) with 48px bold clock and 26px notes.
- **Laptop (768–1024px):** Reduced clock (40px) and notes (22px) font sizes; two-column layout maintained.
- **Tablet (<768px):** Columns stack vertically into a single column. Notes panel uses fixed min-height (150px) instead of flex-fill. Reduced clock (40px) and notes (20px) font sizes.
- **Mobile (<480px):** Further reduced typography (32px clock, 18px notes).

### What the Presenter View does not do yet

- It does not parse or display speaker notes from Markdown.
- The header controls (minimize, maximize/restore, close, end) are non-interactive placeholders.
- The toolbar buttons for Fullscreen and secondary actions are visible but disabled until future iterations.
- It does not manage session state or window lifecycle.

### What the sync layer does not do

- It does not implement heartbeat, reconnect, or automatic Presenter election.
- It does not manage the final Presenter View UI or speaker notes.
- It does not distribute session IDs via URLs or query parameters in production.

### Verified Lifecycle Behavior (0.2.5)

The following lifecycle scenarios have been verified and tested:

1. **Audience joining:** An Audience View joining an existing presentation sends `STATE_REQUEST` and receives the authoritative active slide index, even when the Presenter is not on the first slide. It continues receiving subsequent `STATE_UPDATE` messages.

2. **Audience reload:** Reloading an Audience window (dispose-and-recreate of `AudienceSync`) causes it to re-synchronize correctly. The old instance's resources are released, and the new instance requests and receives the current state. No duplicate subscriptions or callbacks are created.

3. **Multiple Audience Views:** Multiple independent Audience Views can join the same session. Closing or disposing one releases its `BroadcastChannel` resources without affecting the Presenter or other Audience Views.

4. **Presenter closure:** Disposing `PresenterSync` unsubscribes from the runtime, sends a best-effort `PRESENTER_CLOSED` notification, and closes the transport. Audience Views do not crash or reset; they retain their last displayed slide. `PRESENTER_CLOSED` delivery is **not guaranteed** during actual browser shutdown (e.g., force-close, tab kill) — it is a best-effort notification sent during controlled disposal.

5. **Presenter reopening:** When a new Presenter opens with the same session ID, an existing Audience can resume synchronization. The audience receives `STATE_UPDATE` messages when the new Presenter navigates. The audience can also explicitly call `requestState()` to obtain the current state immediately. **Limitation:** If the new Presenter never navigates and the audience never calls `requestState()`, the audience will not know the new Presenter's current slide — it will retain the last slide from the previous Presenter. This is a known limitation of the current protocol, which has no automatic state broadcast on join.

6. **Resource cleanup:** All `dispose()` and `close()` methods are idempotent. Calling them multiple times is safe and produces no side effects. After disposal, no further messages are sent or received, and no callbacks are invoked.

### Remaining Limitations

- **No guaranteed PRESENTER_CLOSED delivery:** The `beforeunload` event is used for cleanup, but browsers may not fire it reliably (e.g., force-close, crash, power loss). Audience Views should treat `PRESENTER_CLOSED` as a hint, not a guarantee.
- **No automatic state broadcast on Presenter join:** When a new Presenter replaces a closed one, it does not broadcast its initial state. The audience must either wait for the Presenter to navigate or explicitly call `requestState()`.
- **No heartbeat or connection monitoring:** There is no mechanism to detect whether a Presenter is still alive. An audience that loses its Presenter has no way to know until it explicitly requests state.
- **No automatic window creation or role detection:** The developer must manually open `?role=presenter` and `?role=audience` URLs.
- **Fixed development session ID:** All tabs must use the same hardcoded session ID (`dev-session`). Production session ID distribution is future work.

### Current Scope vs. Future Synchronization

- **Implemented (0.2.1):** Pure TypeScript contract types, discriminated union `SyncMessage`, message factory functions, and runtime type guards (`isSyncMessage`, `isStateUpdateMessage`, etc.). The protocol is completely independent of DOM, browser APIs, or transport layers.
- **Implemented (0.2.2):** `BroadcastChannelTransport` with session isolation, message validation, subscription management, and resource cleanup. Unit-tested with a fake `BroadcastChannel` implementation.
- **Implemented (0.2.3):** Sync layer (`PresenterSync` and `AudienceSync`) connecting runtime to transport. Role-based integration in `main.ts` with query parameter detection. Cross-tab synchronization demonstrated with a fixed development session ID. Outgoing message validation in transport rejects mismatched session IDs.
- **Implemented (0.2.4a):** Presenter View visual prototype with layout tuning (progress bar 20px, counter 24px bold, clock bolded and repositioned, clock panel structured with spacer).
- **Implemented (0.2.4b):** Functional Presenter View connected to `PresentationRuntime`. Slide previews render actual content via shared `SlideRenderer` and scale via CSS transform using a fixed logical size (1280×720px). Live progress bar with one-based slide counter. `ResizeObserver` for automatic rescaling on window resize. Runtime subscription cleanup on dispose. Pure calculation functions (`calculateProgress`, `formatSlideCounter`, `nextSlideIndex`) for unit testing. The `?role=presenter-view` prototype route was removed; `?role=presenter` now displays the functional Presenter View with keyboard navigation and sync.
- **Implemented (0.2.4c):** Graphical content support verified for PNG, JPEG, WebP, and SVG images via standard Markdown syntax. Consistent image CSS rules (`max-width: 100%`, `max-height: 65%`, `object-fit: contain`) across Audience and Presenter views. Demo file (`src/demos/demo-images.md`) with sample images in `public/`.
- **Implemented (0.2.4d):** Single-screen Presentation Mode. The presenter window can toggle between Presenter View and a clean slide-only Presentation Mode using the `F` key. `Escape` returns to Presenter Mode. Presentation Mode reuses the existing `AudienceView` component and requests fullscreen via the Fullscreen API. Fullscreen rejection is handled gracefully — Presentation Mode works without fullscreen. If the user exits fullscreen via the browser, the window returns to Presenter Mode. The `PresentationModeCoordinator` in `src/presentation-mode.ts` manages view switching, keyboard shortcuts, and fullscreen lifecycle. Only one local view is mounted at a time; the authoritative `PresentationRuntime` and `PresenterSync` remain alive throughout. `AudienceView` supports `dispose()` for proper cleanup. Fullscreen ownership is correctly verified by checking whether the fullscreen element is a descendant of the application container. `PresenterView.refreshLayout()` ensures slide previews are correctly scaled immediately after returning from fullscreen, without requiring additional navigation. Pending `requestAnimationFrame` callbacks are cancelled on dispose to prevent mutations of disposed views.
- **Implemented (0.2.4e):** Fixed competing animation frames in `PresenterView` — `rescalePreviews()` now schedules one coalesced `requestAnimationFrame` that scales both previews together, instead of two separate calls where the second cancelled the first. Made scaling idempotent by using `offsetWidth`/`offsetHeight` instead of `getBoundingClientRect()` so CSS transforms are not included in measurements. Completed fullscreen lifecycle handling: added `fullscreenSeq` guard in `PresentationModeCoordinator` so stale asynchronous fullscreen operations during rapid mode switching are detected and reconciled — when a stale `requestFullscreen()` succeeds after the app has returned to Presenter Mode, the `.finally()` callback calls `exitFullscreen()` to restore consistency. The fullscreen target element is captured by reference so reconciliation works even after the element has been removed from the DOM. Fixed `dispose()` to exit fullscreen only when Glimt owns the fullscreen element and to check ownership before unmounting views. Added focused tests for both-preview rescaling, scaling idempotency with mocked dimensions, animation frame cancellation, stale fullscreen reconciliation, and disposal behavior.
- **Implemented (0.2.5):** Window lifecycle stabilization. Verified and tested all six lifecycle scenarios: (1) Audience joining — an audience requesting state after the presenter has navigated receives the correct current slide. (2) Audience reload — disposing and recreating an `AudienceSync` causes it to re-synchronize correctly without duplicate subscriptions. (3) Multiple audience views — closing one audience releases its resources without affecting the presenter or other audiences. (4) Presenter closure — `PresenterSync.dispose()` sends a best-effort `PRESENTER_CLOSED` notification, unsubscribes from the runtime, and closes the transport; audience views retain their last displayed slide. (5) Presenter reopening — when a new presenter opens with the same session ID, an existing audience resumes synchronization when the new presenter broadcasts state; the audience can also explicitly call `requestState()` to obtain the current state immediately. (6) Resource cleanup — all `dispose()` and `close()` methods are idempotent. Fixed `main.ts` so that the Audience role stores the `AudienceView` reference and disposes it on `beforeunload`, and so that the Presenter role disposes the coordinator before the sync manager. Added 17 focused lifecycle tests covering all scenarios.
- **Future Work (0.2.x+):** Speaker note extraction from Markdown, header control implementation, inter-window lifecycle management, session ID distribution via URLs, automatic window role detection, configurable aspect ratios (currently fixed at 16:9), inline SVG support (requires enabling HTML in the Markdown renderer), Mermaid/diagram rendering, and optional fallback transports for environments where `BroadcastChannel` is unavailable (e.g., some `file://` contexts).

- **Implemented (0.2.6):** Slide overflow detection. `OverflowChecker` checks all slides after initial render using an offscreen measurement surface at 1280×720px logical dimensions. The surface uses `opacity: 0` (not `visibility: hidden`) so descendants remain measurable while the surface is invisible. Detects horizontal, vertical, and combined overflow by measuring descendant bounding rectangles and scroll dimensions. Reports warnings via `console.warn` with deduplication. Handles image loading by waiting for `decode()` before measuring. `checkSlides()` processes slides sequentially to guarantee deterministic reporting order. Async lifecycle includes disposal guards: if `dispose()` is called while a measurement is pending, the result is discarded and no warning is emitted. Pending entries are cleaned up in `try/finally` blocks even if measurement fails. Integrated into all three modes (presenter, audience, local). Does not modify slide content, dimensions, or navigation. Known limitations: does not detect overflow from CSS animations/transitions, dynamically injected content, or web components. jsdom cannot perform real layout — tests mock geometry explicitly.
- **Implemented (0.2.7):** Responsive image scaling fix. The Audience View previously used container query units (`cqw`) for font scaling and percentage-based `max-height` for images — two independent scaling systems that diverged when the browser window was resized. Fixed by switching to a unified scaling strategy: each slide is rendered at a fixed logical size (1280×720px) and scaled uniformly via CSS `transform: scale()` to fit the responsive `#slides` container. A `ResizeObserver` watches the container and rescales on window resize. This matches the Presenter View's approach, ensuring text, images, and spacing all scale proportionally. Added 11 focused tests covering scaling at 1:1, downscaling, aspect ratio mismatch, zero-dimension containers, navigation-triggered rescaling, disposal cleanup, and rAF coalescing.

- **Implemented (0.2.8):** Presenter overflow warnings with global summary. Overflow detection results are visible in Presenter View as small warning badges on slide previews and a presentation-wide summary in the header. `OverflowResultStore` is a minimal observable store that implements `OverflowReporter` and holds the latest overflow result per slide index. It distinguishes between a slide that has been checked with no overflow (stored result with `hasOverflow: false`) and a slide that has not yet been checked (no stored result). Global summary methods — `getOverflowCount()`, `getTotalChecked()`, and `hasPendingResults(totalSlides)` — enable presentation-wide overflow counting. `MultiReporter` forwards overflow results to multiple reporters simultaneously — used to send results to both `ConsoleOverflowReporter` (console warnings) and `OverflowResultStore` (UI display). `PresentationModeCoordinator` owns the `OverflowResultStore` and passes it to `PresenterView`. `PresenterView` subscribes to the store and displays a warning badge (`.pv-overflow-warning`) on the relevant preview panel when overflow is detected. The badge shows the direction (H, V, or both) and approximate overflow amount in CSS pixels. The global overflow summary (`.pv-overflow-summary`) is positioned next to the Glimt brand in the header. When overflow is detected, it appears as a compact red badge with dark text (e.g., "3 slides with overflow"), styled via the `pv-overflow-badge` CSS class. While measurements are pending, it shows neutral gray text ("Checking slides…") without the badge styling. When overflow is detected before all slides are checked, the count is shown immediately with a trailing "…" to indicate pending measurements. The summary disappears when all slides are checked and none overflow. Warnings update on navigation and when async overflow results arrive. Slides without overflow and slides awaiting measurement do not display a warning. Warnings appear only in Presenter View, not in Audience View or fullscreen Presentation Mode. On `dispose()`, `PresenterView` unsubscribes from the store; `PresentationModeCoordinator` disposes the store. No duplicate measurements are performed — all visible results come from the existing `OverflowChecker` measurement pipeline. Added focused tests covering result storage, subscription notifications, cleanup, warning display for all overflow directions, navigation updates, async result arrival, disposal, remounting, backwards compatibility, global summary counts, pending state, async count updates, and badge class toggling.

- **Implemented (0.2.9):** Three-state overflow result model. Overflow results now distinguish between three outcomes: (1) successfully checked with no overflow, (2) successfully checked with overflow detected, and (3) measurement failed or was incomplete. `OverflowResult` has an optional `incomplete` flag. Previously, failed measurements were incorrectly reported as `hasOverflow: false`, making them indistinguishable from content that fits. `waitForImages()` returns per-image load results distinguishing success, failure, and timeout. `measureSlideOverflow()` marks results incomplete when any image fails to decode, fires an `error` event, times out, or is broken (complete with `naturalWidth === 0`). `OverflowChecker.checkSlide` reports incomplete results on DOM errors. `OverflowResultStore` has `getIncompleteCount()` and `getOverflowCount()` excludes incomplete results. Presenter View displays incomplete slides with an amber "Could not check" badge and shows incomplete counts in the global summary. The global summary never shows a false all-clear when slides could not be checked. Added focused regression tests for the three-state model and image loading reliability.

- **Implemented (0.3):** Presenter Toolbar. A persistent toolbar with Previous and Next navigation buttons connected to `PresentationRuntime`, and disabled placeholder buttons for Slide Overview, Fullscreen, and secondary actions. Previous is disabled on the first slide; Next is disabled on the last slide. Implemented as a separate `PresenterToolbar` class in `presenter-toolbar.ts` that subscribes to runtime changes and updates button states independently. Uses semantic HTML `<button>` elements with accessible labels (`aria-label`, `aria-disabled`) and keyboard focus indicators (`:focus-visible`). Styled with a light blue-gray background (`#505D70`), rounded corners, and high-contrast icons. The toolbar is horizontally centered using `justify-self: center` and `width: fit-content`, occupying only the width of its contents. PresenterView creates and owns the toolbar, disposing it on cleanup. Added focused tests covering navigation clicks, disabled states at boundaries, placeholder buttons, accessibility, disposal (with verified subscription removal), and runtime subscription behavior.

- **Implemented (0.3A.1):** Presenter View two-column layout. Redesigned from a vertical 5-row grid to a two-column layout with a 2:1 width ratio. Left column (2/3): Current Slide at top with fixed 16:9 aspect ratio via CSS `aspect-ratio`, Speaker Notes below filling remaining vertical space with `flex: 1` and scrollable overflow. Right column (1/3): Next Slide at top with independent 16:9 aspect ratio, Clock below at 48px, and Presenter Toolbar centered below clock. Each slide preview maintains its aspect ratio independently — no shared grid rows force equal height. Toolbar moved from root grid into the right column (`pv-column-right`) as its container. Responsive fallback: columns stack vertically at 768px with notes panel using fixed min-height. Header and progress bar remain unchanged. No new dependencies or presentation state introduced.

- **Implemented (0.3A.2):** Presenter View layout refinement. Constrained Current Slide to approximately 55% of left column height using `flex-basis: 55%` and `max-height: 55%` so Speaker Notes occupies the remaining ~45% and displays multiple lines without immediate scrolling. Slide content scales proportionally within the constraint, preserving 16:9 aspect ratio. Removed the slide counter from the Presenter Toolbar — the information is already displayed in the Progress Bar. Updated `PresenterToolbar` to no longer create or update the counter DOM element. Anchored the toolbar to the bottom of the right column using `margin-top: auto` in the flex container. Removed 2 counter-specific tests and rewrote the disposal test and runtime subscription tests to verify button disabled states instead of counter text. Test count reduced from 22 to 20 toolbar tests.

- **Implemented (0.3A.3):** Final review corrections. Replaced Unicode toolbar icons with inline SVG outline icons: chevron-left (Previous), chevron-right (Next), layout-grid (Overview), maximize (Fullscreen), and ellipsis (secondary actions). All SVGs use consistent 24×24 viewBox, 2px stroke width, `stroke-linecap="round"`, and `stroke-linejoin="round"`. Removed permanent dark backgrounds (`#3a4456`) from individual toolbar buttons — buttons now use `transparent` background, relying on the toolbar's `#505D70` background. Updated CSS: `.pv-toolbar-icon` styled with explicit `width`/`height` (20px default, 24px for nav buttons) instead of `font-size`. Strengthened the `runtime.previous()` subscription test to verify that navigating from slide 2 (index 1) to slide 1 (index 0) causes the Previous button's disabled state to change from `false` to `true`.

- **Implemented (0.3A.4):** Fixed Current Slide preview cropping. The CSS previously forced `.pv-column-left > .pv-preview > .pv-preview-content` to `width: 100%` with `aspect-ratio: 16/9`, which at wider viewports produced a content height exceeding the 55% container constraint, causing `overflow: hidden` to crop the bottom of the slide. Fixed by removing `aspect-ratio: 16/9` from the content container and using `flex: 1 1 auto` with `min-height: 0` so the content fills the bounded 55% height space. The existing JavaScript `scalePreviewPanel()` method then scales the 1280×720px slide to fit within both the actual container width and height using `Math.min(scaleX, scaleY)`, centered by the flexbox `.pv-slide-wrapper`. No changes to Next Slide scaling, column proportions, toolbar, runtime, or synchronization.

- **Implemented (0.3B.1):** Slide Overview. A scrollable grid overlay within Presenter View displaying all slides as 16:9 thumbnails. Opened via the Overview toolbar button, the header Overview button, or the `O` keyboard shortcut. Each thumbnail shows the slide's rendered content scaled to fit, with a slide number badge positioned below the thumbnail. The currently active slide is highlighted with a green border; the keyboard-selected thumbnail is highlighted with a blue border. Arrow keys move selection through the grid without changing the active presentation slide. Enter navigates to the selected slide and closes the overlay. Escape closes without navigation. Page Up/Page Down jump through larger groups of slides. Home/End jump to first/last thumbnail. Clicking a thumbnail navigates to that slide and closes the overlay. Opening and closing the overview does not change the active slide. Selection state is local to the `SlideOverview` component — `PresentationRuntime` remains the single source of truth for the active slide. When the overview is open, the `PresentationModeCoordinator` keyboard handler yields to the overview's handler, preventing navigation key conflicts. The overlay uses `role="dialog"` with accessible labels, `aria-current` on thumbnails, and visible focus indicators. On `dispose()`, keyboard listeners are detached and the overlay is removed from the DOM. Implemented as a separate `SlideOverview` class in `slide-overview.ts` with styles in `presenter-view.css`. PresenterView provides `toggleOverview()`, `openOverview()`, and `closeOverview()` methods. The toolbar's Overview button is enabled and wired to `toggleOverview()`. Added 29 focused tests covering construction, opening/closing, click navigation, keyboard navigation (arrows, Enter, Escape, Home, End, Page Up/Down), active highlight updates, accessibility, large presentations (50 slides), and disposal cleanup.

- **Technical Debt — Slide Overview styling:** The Slide Overview maintains its own set of slide styling rules (`.so-thumbnail-content` in `presenter-view.css`) that duplicate portions of the shared slide styles (`.glimt-slide` in `style.css` and `.pv-slide-content` in `presenter-view.css`). Properties such as `font-size`, `line-height`, `padding`, `text-align`, heading sizes, paragraph margins, pre formatting, and image constraints are defined independently. Future shared styling or theme work should consolidate these into a single source of truth so that changes to slide typography, spacing, or image handling automatically apply to Audience View, Presenter View previews, and Slide Overview thumbnails.

Marp was an early inspiration for Glimt's Markdown-first direction, but it is no longer a dependency. The current implementation uses `markdown-it` for parsing and rendering.