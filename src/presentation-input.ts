import type { Diagnostic } from './diagnostics'

export interface PresentationFiles {
    markdown: Readonly<Record<string, string>>
    definitions: Readonly<Record<string, string>>
}

export interface SelectedPresentation {
    presentationPath: string
    source: string
    definitionPath?: string
    definitionSource?: string
    plain: boolean
}

export interface PresentationSelection {
    presentation?: SelectedPresentation
    diagnostics: Diagnostic[]
}

export interface PresentationParameters {
    presentationValues: readonly string[]
    definitionValues: readonly string[]
    plainValues: readonly string[]
}

export const DEFAULT_PRESENTATION_PATH = 'introducing-glimt.md'

export function normalizeCollectionPath(value: string, basePath = ''): string | null {
    if (!value || value.startsWith('/') || value.includes('\\') || value.includes('\0') ||
        value.includes('?') || value.includes('#') || /^[a-z][a-z\d+.-]*:/i.test(value)) {
        return null
    }

    const parts = basePath ? basePath.split('/') : []
    for (const part of value.split('/')) {
        if (!part || part === '.') continue
        if (part === '..') {
            if (parts.length === 0) return null
            parts.pop()
        } else {
            parts.push(part)
        }
    }
    return parts.length > 0 ? parts.join('/') : null
}

export function parsePresentationParameters(search: string): PresentationParameters {
    const parameters = new URLSearchParams(search)
    return {
        presentationValues: parameters.getAll('presentation'),
        definitionValues: parameters.getAll('definition'),
        plainValues: parameters.getAll('plain')
    }
}

function error(code: string, message: string): Diagnostic {
    return { code, severity: 'error', message }
}

function siblingDefinitionPath(presentationPath: string): string {
    return `${presentationPath.slice(0, -'.md'.length)}.glimt.yaml`
}

export function selectPresentation(files: PresentationFiles, parameters: PresentationParameters): PresentationSelection {
    const { presentationValues, definitionValues, plainValues } = parameters
    const diagnostics: Diagnostic[] = []

    if (presentationValues.length > 1) {
        diagnostics.push(error('REPEATED_PRESENTATION', 'The presentation parameter may be supplied only once.'))
    }
    if (definitionValues.length > 1) {
        diagnostics.push(error('REPEATED_DEFINITION', 'The definition parameter may be supplied only once.'))
    }
    if (plainValues.length > 1) {
        diagnostics.push(error('REPEATED_PLAIN', 'The plain parameter may be supplied only once.'))
    }
    if (presentationValues.length === 1 && presentationValues[0] === '') {
        diagnostics.push(error('EMPTY_PRESENTATION', 'The presentation parameter requires a nonempty path.'))
    }
    if (definitionValues.length === 1 && definitionValues[0] === '') {
        diagnostics.push(error('EMPTY_DEFINITION', 'The definition parameter requires a nonempty path.'))
    }
    if (plainValues.some(value => value !== '')) {
        diagnostics.push(error('VALUED_PLAIN', 'The plain parameter is a presence flag and cannot have a value.'))
    }
    if (plainValues.length > 0 && definitionValues.length > 0) {
        diagnostics.push(error('PLAIN_WITH_DEFINITION', 'The plain and definition parameters cannot be used together.'))
    }

    const requestedPresentation = presentationValues.length === 1 && presentationValues[0] !== ''
        ? presentationValues[0]
        : DEFAULT_PRESENTATION_PATH
    const presentationPath = normalizeCollectionPath(requestedPresentation)
    if (presentationPath === null) {
        diagnostics.push(error('INVALID_PRESENTATION_PATH', 'The presentation path must be a relative path inside the demo collection.'))
    } else if (!Object.hasOwn(files.markdown, presentationPath)) {
        diagnostics.push(error('MISSING_PRESENTATION', `The presentation file was not found: ${presentationPath}`))
    }

    const explicitDefinition = definitionValues.length === 1 && definitionValues[0] !== ''
    const definitionPath = explicitDefinition ? normalizeCollectionPath(definitionValues[0]) : null
    if (explicitDefinition && definitionPath === null) {
        diagnostics.push(error('INVALID_DEFINITION_PATH', 'The definition path must be a relative path inside the demo collection.'))
    } else if (explicitDefinition && definitionPath !== null && !Object.hasOwn(files.definitions, definitionPath)) {
        diagnostics.push(error('MISSING_DEFINITION', `The definition file was not found: ${definitionPath}`))
    }

    if (diagnostics.some(diagnostic => diagnostic.severity === 'error')) return { diagnostics }

    const selectedPath = presentationPath!
    const plain = plainValues.length === 1
    const selectedDefinitionPath = plain
        ? undefined
        : explicitDefinition
            ? definitionPath!
            : siblingDefinitionPath(selectedPath)
    const definitionSource = selectedDefinitionPath === undefined
        ? undefined
        : files.definitions[selectedDefinitionPath]

    return {
        presentation: {
            presentationPath: selectedPath,
            source: files.markdown[selectedPath],
            definitionPath: definitionSource === undefined ? undefined : selectedDefinitionPath,
            definitionSource,
            plain
        },
        diagnostics
    }
}