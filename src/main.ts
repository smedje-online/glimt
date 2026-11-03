
import { Marp } from '@marp-team/marp-core'
import { browser } from '@marp-team/marp-core/browser'
import { PresentationRuntime } from './runtime'
import { AudienceView } from './audience-view'
import markdown from './demo.md?raw'
import './style.css'

const marp = new Marp({
    script: false,
    inlineSVG: true
})

const { html, css } = marp.render(markdown)

const app = document.querySelector<HTMLDivElement>('#app')!

app.innerHTML = `
  <style>${css}</style>
  <main id="presentation">
    <div id="slides">${html}</div>
  </main>
  <div id="status"></div>
`

const slideContainer = document.querySelector<HTMLElement>('#slides')!
const statusElement = document.querySelector<HTMLElement>('#status')!

browser(slideContainer)

const slides = slideContainer.querySelectorAll(
    'svg[data-marpit-svg]'
)

const runtime = new PresentationRuntime(slides.length)

new AudienceView(runtime, slideContainer, statusElement)

document.addEventListener('keydown', (event: KeyboardEvent) => {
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
            runtime.goTo(0)
            break

        case 'End':
            runtime.goTo(runtime.totalSlides - 1)
            break
    }
})
