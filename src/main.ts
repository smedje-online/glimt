
import { parseDocument } from './document'
import { MarkdownItRenderer } from './renderer'
import { PresentationRuntime } from './runtime'
import { AudienceView } from './audience-view'
import markdown from './demos/demo3.md?raw'
import './style.css'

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

// Mount presentation
const app = document.querySelector<HTMLDivElement>('#app')!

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

// Initialize Glimt runtime
const runtime = new PresentationRuntime(
    documentModel.slides.length
)

// Initialize Audience View
new AudienceView(
    runtime,
    slideContainer,
    statusElement
)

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
