
import { parseDocument, projectPublicSlides } from './document'
import { MarkdownItRenderer, renderPublicSlide } from './renderer'
import { PresentationRuntime } from './runtime'
import type { SlideNavigation } from './runtime'
import { AudienceView } from './audience-view'
import { AudienceViewFullscreen } from './audience-view-fullscreen'
import { PresenterSync, AudienceSync } from './sync'
import { PresentationModeCoordinator } from './presentation-mode'
import { OverflowChecker } from './overflow'
import { detectRole } from './role-detection'
import { renderDocumentErrorState, renderNoSlidesState, reportDocumentWarnings } from './document-startup'
import markdown from './demos/introducing-glimt.md?raw'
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
 * - No role parameter — Default: Presenter View (same as `?role=presenter`)
 */
const DEV_SESSION_ID = 'dev-session'

// ---------------------------------------------------------------------------
// Document parsing and rendering
// ---------------------------------------------------------------------------

// Parse the Markdown document
const documentModel = parseDocument(markdown)

// Render slides
const renderer = new MarkdownItRenderer()

const publicSlides = projectPublicSlides(documentModel.slides)
const slidesHtml = publicSlides
    .map(slide => `
    <section class="glimt-slide" hidden>
      ${renderPublicSlide(renderer, slide)}
    </section>
  `)
    .join('')

const role = detectRole()
const app = document.querySelector<HTMLDivElement>('#app')!

// ---------------------------------------------------------------------------
// Application setup
// ---------------------------------------------------------------------------

const blockingDiagnostics = documentModel.diagnostics.filter(diagnostic => diagnostic.severity === 'error')

if (blockingDiagnostics.length > 0) {
    renderDocumentErrorState(app, role, blockingDiagnostics)
} else if (documentModel.slides.length === 0) {
    renderNoSlidesState(app, role)
} else {
    reportDocumentWarnings(documentModel.diagnostics, role)

    const navigation: SlideNavigation[] = publicSlides.map(slide => ({
        parentIndex: slide.parentIndex,
        reference: slide.reference
    }))
    const runtime = new PresentationRuntime(documentModel.slides.length, navigation)

    if (role === 'presenter') {
        // Presenter sync — broadcasts state changes and responds to audience requests
        const presenterSync = new PresenterSync(runtime, DEV_SESSION_ID)

        // Presentation mode coordinator handles view switching, keyboard, and fullscreen
        const coordinator = new PresentationModeCoordinator(
            app,
            runtime,
            publicSlides,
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
                // applyState allows setting the active index to a hidden slide for blackout
                runtime.applyState(hiddenIndices, index)
            }
        }

        // Check all slides for overflow after initial render
        const slidesToCheck = publicSlides.map(slide => ({
            html: renderPublicSlide(renderer, slide),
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
    }
}

