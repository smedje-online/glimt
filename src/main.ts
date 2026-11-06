
import { parseDocument } from './document'
import { MarkdownItRenderer } from './renderer'
import { PresentationRuntime } from './runtime'
import { AudienceView } from './audience-view'
import { PresenterSync, AudienceSync } from './sync'
import { PresenterView } from './presenter-view'
import markdown from './demos/demo-images.md?raw'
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
    slideBreak: 'both',
    headingLevel: 2
})

// Render slides
const renderer = new MarkdownItRenderer()

const slidesHtml = documentModel.slides
    .map(slide => `
    <section class="glimt-slide" hidden>
      ${renderer.render(slide.markdown)}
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
    // Presenter: render PresenterView with runtime, slides, and renderer
    const presenterView = new PresenterView(app, runtime, documentModel.slides, renderer)

    // Presenter sync — broadcasts state changes and responds to audience requests
    const presenterSync = new PresenterSync(runtime, DEV_SESSION_ID)

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        presenterSync.dispose()
        presenterView.dispose()
    })

    // Keyboard navigation
    document.addEventListener('keydown', event => {
        switch (event.key) {
            case 'ArrowRight':
            case 'PageDown':
            case ' ':
                event.preventDefault()
                runtime.next()
                break

            case 'ArrowLeft':
            case 'PageUp':
                event.preventDefault()
                runtime.previous()
                break

            case 'Home':
                event.preventDefault()
                runtime.goTo(0)
                break

            case 'End':
                event.preventDefault()
                runtime.goTo(runtime.totalSlides - 1)
                break
        }
    })

} else if (role === 'audience') {
    // Audience: render standard presentation slides
    app.innerHTML = `
  <main id="presentation">
    <div id="slides">
      ${slidesHtml}
    </div>
  </main>
  <div id="status"></div>
`

    const slideContainer =
        document.querySelector<HTMLElement>('#slides')!

    const statusElement =
        document.querySelector<HTMLElement>('#status')!

    // Initialize Audience View
    new AudienceView(
        runtime,
        slideContainer,
        statusElement
    )

    // Audience: read-only, follows presenter
    const audienceSync = new AudienceSync(DEV_SESSION_ID)

    audienceSync.onStateChange = index => {
        // Validate against actual slide count before applying
        if (index >= 0 && index < runtime.totalSlides) {
            runtime.goTo(index)
        }
    }

    // Clean up on page unload
    window.addEventListener('beforeunload', () => {
        audienceSync.dispose()
    })

    // No keyboard navigation for audience

} else {
    // Local mode: render standard presentation slides, no sync
    app.innerHTML = `
  <main id="presentation">
    <div id="slides">
      ${slidesHtml}
    </div>
  </main>
  <div id="status"></div>
`

    const slideContainer =
        document.querySelector<HTMLElement>('#slides')!

    const statusElement =
        document.querySelector<HTMLElement>('#status')!

    // Initialize Audience View
    new AudienceView(
        runtime,
        slideContainer,
        statusElement
    )

    // Local mode: no sync, keyboard navigation enabled (legacy behavior)
    document.addEventListener('keydown', event => {
        switch (event.key) {
            case 'ArrowRight':
            case 'PageDown':
            case ' ':
                event.preventDefault()
                runtime.next()
                break

            case 'ArrowLeft':
            case 'PageUp':
                event.preventDefault()
                runtime.previous()
                break

            case 'Home':
                event.preventDefault()
                runtime.goTo(0)
                break

            case 'End':
                event.preventDefault()
                runtime.goTo(runtime.totalSlides - 1)
                break
        }
    })
}

