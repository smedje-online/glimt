/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseDocument } from './document'
import { renderDocumentErrorState, renderNoSlidesState, reportDocumentWarnings } from './document-startup'

afterEach(() => {
    vi.restoreAllMocks()
})

describe('document diagnostics and empty startup', () => {
    it('reports parser warnings only to the Presenter without source content', () => {
        const diagnostics = parseDocument('# Root\n---\n#### Deep\n~~~notes META\nprivate note\n~~~').diagnostics
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

        reportDocumentWarnings(diagnostics, 'presenter')

        expect(warn).toHaveBeenCalledTimes(1)
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('[RANK_GAP]'))
        expect(JSON.stringify(warn.mock.calls)).not.toContain('private note')
    })

    it('does not send parser diagnostics to the Audience console', () => {
        const diagnostics = parseDocument('# Root\n---\n#### Deep\n~~~notes META\nprivate note\n~~~').diagnostics
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})

        reportDocumentWarnings(diagnostics, 'audience')

        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
    })

    it('shows a useful Presenter error without creating an artificial slide', () => {
        const container = document.createElement('div')
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})

        renderNoSlidesState(container, 'presenter')

        expect(container.querySelector('[role="alert"]')?.textContent).toContain('contains no slides')
        expect(container.querySelector('.glimt-slide')).toBeNull()
        expect(error).toHaveBeenCalledWith(expect.stringContaining('blocking errors'))
    })

    it('keeps zero-slide Audience startup blank and silent', () => {
        const container = document.createElement('div')
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})

        renderNoSlidesState(container, 'audience')

        expect(container.querySelector('#presentation')).not.toBeNull()
        expect(container.querySelector('[role="alert"]')).toBeNull()
        expect(container.querySelector('.glimt-slide')).toBeNull()
        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
    })

    it('shows a blocking note error without publishing partial content or private text', () => {
        const documentModel = parseDocument('# Public\n---\n~~~notes\nPRIVATE')
        const container = document.createElement('div')
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})

        expect(documentModel.slides).toEqual([])
        renderDocumentErrorState(container, 'presenter', documentModel.diagnostics)

        expect(container.querySelector('[role="alert"]')?.textContent).toContain('line 3')
        expect(container.querySelector('[role="alert"]')?.textContent).not.toContain('PRIVATE')
        expect(container.querySelector('.glimt-slide')).toBeNull()
        expect(error).toHaveBeenCalledTimes(1)
        expect(JSON.stringify(error.mock.calls)).not.toContain('PRIVATE')
    })

    it('keeps an invalid note candidate silent and blank in the Audience', () => {
        const documentModel = parseDocument('~~~notes\nPRIVATE')
        const container = document.createElement('div')
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})

        renderDocumentErrorState(container, 'audience', documentModel.diagnostics)

        expect(container.querySelector('#presentation')).not.toBeNull()
        expect(container.querySelector('[role="alert"]')).toBeNull()
        expect(container.textContent).not.toContain('PRIVATE')
        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
    })
})