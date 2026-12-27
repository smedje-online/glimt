import type { DocumentDiagnostic } from './document'
import type { Role } from './role-detection'

export function reportDocumentWarnings(diagnostics: readonly DocumentDiagnostic[], role: Role): void {
    if (role !== 'presenter') return

    for (const diagnostic of diagnostics) {
        if (diagnostic.severity !== 'warning') continue
        const location = diagnostic.location ? ` (line ${diagnostic.location.line})` : ''
        console.warn(`[${diagnostic.code}] ${diagnostic.message}${location}`)
    }
}

export function renderNoSlidesState(container: HTMLElement, role: Role): void {
    renderDocumentErrorState(container, role, [{
        code: 'EMPTY_DOCUMENT',
        severity: 'error',
        message: 'This document contains no slides. Add Markdown content and reload.'
    }])
}

export function renderDocumentErrorState(
    container: HTMLElement,
    role: Role,
    diagnostics: readonly DocumentDiagnostic[]
): void {
    if (role !== 'presenter') {
        container.innerHTML = '<main id="presentation" aria-label="Presentation unavailable"></main>'
        return
    }

    const errors = diagnostics.filter(diagnostic => diagnostic.severity === 'error')
    const main = document.createElement('main')
    main.className = 'startup-error'
    const alert = document.createElement('section')
    alert.setAttribute('role', 'alert')
    alert.setAttribute('aria-labelledby', 'startup-error-title')
    const title = document.createElement('h1')
    title.id = 'startup-error-title'
    title.textContent = 'Presentation could not start'
    alert.appendChild(title)

    const list = document.createElement('ul')
    for (const diagnostic of errors) {
        const item = document.createElement('li')
        const location = diagnostic.location ? ` (line ${diagnostic.location.line})` : ''
        item.textContent = `${diagnostic.message}${location}`
        list.appendChild(item)
    }
    alert.appendChild(list)
    main.appendChild(alert)
    container.replaceChildren(main)
    console.error('Presentation could not start because the document contains blocking errors.')
}