
import { parseDocument, projectPublicSlides } from './document'
import { resolveFragmentDefinition } from './fragment-definition'
import { resolveFragmentPlans } from './fragment-resolution'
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
import { parsePresentationParameters, selectPresentation, type PresentationFiles } from './presentation-input'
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

const role = detectRole()
const app = document.querySelector<HTMLDivElement>('#app')!
const markdownCollection = import.meta.glob(['./demos/**/*.md', '!./demos/introducing-glimt-colleagues.md'], {
    eager: true,
    query: '?raw',
    import: 'default'
}) as Record<string, string>
const yamlCollection = import.meta.glob('./demos/**/*.yaml', {
    eager: true,
    query: '?raw',
    import: 'default'
}) as Record<string, string>
const ymlCollection = import.meta.glob('./demos/**/*.yml', {
    eager: true,
    query: '?raw',
    import: 'default'
}) as Record<string, string>

function collectionFiles(files: Readonly<Record<string, string>>): Record<string, string> {
    return Object.fromEntries(Object.entries(files).map(([path, source]) => [
        path.replace(/^\.\/demos\//, ''),
        source
    ]))
}

const presentationFiles: PresentationFiles = {
    markdown: collectionFiles(markdownCollection),
    definitions: {
        ...collectionFiles(yamlCollection),
        ...collectionFiles(ymlCollection)
    }
}

// ---------------------------------------------------------------------------
// Application setup
// ---------------------------------------------------------------------------

const selection = selectPresentation(presentationFiles, parsePresentationParameters(window.location.search))

if (!selection.presentation) {
    renderDocumentErrorState(app, role, selection.diagnostics)
} else {
    const selected = selection.presentation
    const documentModel = parseDocument(selected.source)
    const documentSlides = documentModel.diagnostics.some(diagnostic => diagnostic.severity === 'error')
        ? undefined
        : documentModel.slides
    const definitionResult = !selected.plain && selected.definitionSource !== undefined
        ? resolveFragmentDefinition(
            selected.definitionSource,
            selected.definitionPath!,
            selected.presentationPath,
            documentSlides
        )
        : undefined
    const publicSlides = projectPublicSlides(documentModel.slides)
    const fragmentResolution = resolveFragmentPlans(publicSlides, definitionResult?.definition)
    const diagnostics = [
        ...selection.diagnostics,
        ...documentModel.diagnostics,
        ...(definitionResult?.diagnostics ?? []),
        ...fragmentResolution.diagnostics
    ]
    const blockingDiagnostics = diagnostics.filter(diagnostic => diagnostic.severity === 'error')
    reportDocumentWarnings(diagnostics, role)

    if (blockingDiagnostics.length > 0) {
        renderDocumentErrorState(app, role, blockingDiagnostics)
    } else if (documentModel.slides.length === 0) {
        renderNoSlidesState(app, role)
    } else {
        const renderer = new MarkdownItRenderer()
        const renderSlidesHtml = (includeFragmentTargets: boolean) => publicSlides
            .map(slide => `
    <section class="glimt-slide" hidden>
      ${renderPublicSlide(renderer, slide, includeFragmentTargets)}
    </section>
  `)
            .join('')
        const slidesHtml = renderSlidesHtml(false)
        const fragmentSlidesHtml = renderSlidesHtml(true)
        const fragmentPlans = fragmentResolution.plans
        const hasActiveFragmentPlayback = fragmentResolution.effectiveStepCount > 0
        const navigation: SlideNavigation[] = publicSlides.map(slide => ({
            parentIndex: slide.parentIndex,
            reference: slide.reference
        }))
        const runtime = new PresentationRuntime(
            documentModel.slides.length,
            navigation,
            fragmentPlans.map(plan => plan.groups.length)
        )

        if (role === 'presenter') {
            const presenterSync = hasActiveFragmentPlayback
                ? null
                : new PresenterSync(runtime, DEV_SESSION_ID)

            const coordinator = new PresentationModeCoordinator(
                app,
                runtime,
                publicSlides,
                renderer,
                slidesHtml,
                fragmentPlans,
                fragmentSlidesHtml
            )

            window.addEventListener('beforeunload', () => {
                coordinator.dispose()
                presenterSync?.dispose()
            })
        } else if (role === 'audience' && hasActiveFragmentPlayback) {
            renderDocumentErrorState(app, role, [])
        } else if (role === 'audience') {
            app.innerHTML = `
  <main id="presentation">
    <div id="slides">
      ${slidesHtml}
    </div>
    <div id="status"></div>
  </main>
`

            const slideContainer = document.querySelector<HTMLElement>('#slides')!

            const statusElement = document.querySelector<HTMLElement>('#status')!

            const audienceView = new AudienceView(runtime, slideContainer, statusElement, fragmentPlans)

            const presentationEl = document.getElementById('presentation')
            const fullscreenControl = presentationEl
                ? new AudienceViewFullscreen(presentationEl)
                : null

            const overflowChecker = new OverflowChecker()
            const audienceSync = new AudienceSync(DEV_SESSION_ID)

            audienceSync.onStateChange = (index, hiddenIndices) => {
                if (index >= 0 && index < runtime.totalSlides) {
                    runtime.applyState(hiddenIndices, index)
                }
            }

            const slidesToCheck = publicSlides.map(slide => ({
                html: renderPublicSlide(renderer, slide),
                index: slide.index
            }))
            overflowChecker.checkSlides(slidesToCheck)

            window.addEventListener('beforeunload', () => {
                overflowChecker.dispose()
                audienceSync.dispose()
                audienceView.dispose()
                fullscreenControl?.dispose()
            })
        }
    }
}

