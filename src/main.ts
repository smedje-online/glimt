
import { parseDocument } from './document'
import { MarkdownItRenderer } from './renderer'
import { PresentationRuntime } from './runtime'
import { AudienceView } from './audience-view'
import { AudienceViewFullscreen } from './audience-view-fullscreen'
import { PresenterSync, AudienceSync } from './sync'
import { PresentationModeCoordinator } from './presentation-mode'
import { OverflowChecker } from './overflow'
import { SHORTCUT_REGISTRY, matchesShortcut } from './keyboard-shortcuts'
import markdown from './demos/09-slides-HTTP-API-glimt.md?raw'
import './style.css'
import './presenter-view.css'

// ---------------------------------------------------------------------------
// Development configuration
// ---------------------------------------------------------------------------

/**
 * Fixed session ID for development testing.
 * Open multiple tabs with the same session ID to test synchronization.
 *
 * Role is determined by query parameter:
 * - `?role=presenter` — Presenter View with keyboard navigation and sync
 * - `?role=audience` — Read-only Audience (keyboard navigation disabled)
 * - No role parameter — Legacy mode: local navigation only, no sync
 */
const DEV_SESSION_ID = 'dev-session'

type Role = 'presenter' | 'audience' | 'local'

function detectRole(): Role {
    const params = new URLSearchParams(window.location.search)
    const role = params.get('role')
    if (role === 'presenter' || role === 'audience') {
        return role
    }
    return 'local'
}

// ---------------------------------------------------------------------------
// Document parsing and rendering
// ---------------------------------------------------------------------------

// Parse the Markdown document
const documentModel = parseDocument(markdown, {
    slideBreak: 'separator'
})

// Render slides
const renderer = new MarkdownItRenderer()

const slidesHtml = documentModel.slides
    .map(slide => `
    <section class="glimt-slide" hidden>
      ${renderer.render(slide.renderedMarkdown)}
    </section>
  `)
    .join('')

const role = detectRole()

// ---------------------------------------------------------------------------
// Application setup
// ---------------------------------------------------------------------------

const app = document.querySelector<HTMLDivElement>('#app')!

// Initialize Glimt runtime
const runtime = new PresentationRuntime(
    documentModel.slides.length
)

if (role === 'presenter') {
    // Presenter sync — broadcasts state changes and responds to audience requests
    const presenterSync = new PresenterSync(runtime, DEV_SESSION_ID)

    // Presentation mode coordinator handles view switching, keyboard, and fullscreen
    const coordinator = new PresentationModeCoordinator(
        app,
        runtime,
        documentModel.slides,
        renderer,
        slidesHtml
    )

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        coordinator.dispose()
        presenterSync.dispose()
    })

} else if (role === 'audience') {
    // Audience: render standard presentation slides
    app.innerHTML = `
  <main id="presentation">
    <div id="slides">
      ${slidesHtml}
    </div>
    <div id="status"></div>
  </main>
`

    const slideContainer =
        document.querySelector<HTMLElement>('#slides')!

    const statusElement =
        document.querySelector<HTMLElement>('#status')!

    // Initialize Audience View
    const audienceView = new AudienceView(
        runtime,
        slideContainer,
        statusElement
    )

    // Initialize fullscreen control for audience mode
    const presentationEl = document.getElementById('presentation')
    const fullscreenControl = presentationEl
        ? new AudienceViewFullscreen(presentationEl)
        : null

    // Initialize overflow checker for audience mode
    const overflowChecker = new OverflowChecker()

    // Audience: read-only, follows presenter
    const audienceSync = new AudienceSync(DEV_SESSION_ID)

    audienceSync.onStateChange = (index, hiddenIndices) => {
        // Validate against actual slide count before applying
        if (index >= 0 && index < runtime.totalSlides) {
            // Atomically apply visibility state and active index
            // applyState allows setting active index to a hidden slide for blackout
            runtime.applyState(hiddenIndices, index)
        }
    }

    // Check all slides for overflow after initial render
    const slidesToCheck = documentModel.slides.map(slide => ({
        html: renderer.render(slide.renderedMarkdown),
        index: slide.index
    }))
    overflowChecker.checkSlides(slidesToCheck)

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        overflowChecker.dispose()
        audienceSync.dispose()
        audienceView.dispose()
        fullscreenControl?.dispose()
    })

    // No keyboard navigation for audience

} else {
    // Local mode: render standard presentation slides, no sync
    app.innerHTML = `
  <main id="presentation">
    <div id="slides">
      ${slidesHtml}
    </div>
    <div id="status"></div>
  </main>
`

    const slideContainer =
        document.querySelector<HTMLElement>('#slides')!

    const statusElement =
        document.querySelector<HTMLElement>('#status')!

    // Initialize Audience View
    const audienceView = new AudienceView(
        runtime,
        slideContainer,
        statusElement
    )

    // Initialize overflow checker for local mode
    const overflowChecker = new OverflowChecker()

    // Check all slides for overflow after initial render
    const slidesToCheck = documentModel.slides.map(slide => ({
        html: renderer.render(slide.renderedMarkdown),
        index: slide.index
    }))
    overflowChecker.checkSlides(slidesToCheck)

    // Local mode: no sync, keyboard navigation enabled (legacy behavior)
    // Use the shared shortcut registry for navigation shortcuts only
    const navigationShortcuts = SHORTCUT_REGISTRY.filter(s => s.context === 'both' && s.actionId.startsWith('navigate-'))
    const keydownHandler = (event: KeyboardEvent) => {
        for (const shortcut of navigationShortcuts) {
            if (matchesShortcut(event, shortcut)) {
                event.preventDefault()
                switch (shortcut.actionId) {
                    case 'navigate-next':
                        runtime.next()
                        break
                    case 'navigate-previous':
                        runtime.previous()
                        break
                    case 'navigate-first':
                        // Find the first visible slide
                        for (let i = 0; i < runtime.totalSlides; i++) {
                            if (!runtime.isSlideHidden(i)) {
                                runtime.goTo(i)
                                break
                            }
                        }
                        break
                    case 'navigate-last':
                        // Find the last visible slide
                        for (let i = runtime.totalSlides - 1; i >= 0; i--) {
                            if (!runtime.isSlideHidden(i)) {
                                runtime.goTo(i)
                                break
                            }
                        }
                        break
                }
                break
            }
        }
    }
    document.addEventListener('keydown', keydownHandler)

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        overflowChecker.dispose()
        audienceView.dispose()
        document.removeEventListener('keydown', keydownHandler)
    })
}

