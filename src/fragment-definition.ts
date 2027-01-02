import type { Diagnostic } from './diagnostics'
import type { PublicSlide } from './document'
import { parseFragmentSelector, type ParsedFragmentSelector } from './fragment-selector'
import { normalizeCollectionPath } from './presentation-input'
import { readYaml, type YamlMappingEntry, type YamlMappingValue, type YamlValue } from './yaml-reader'

export interface FragmentSelectorInput {
    selector: ParsedFragmentSelector
    location?: Diagnostic['location']
}

export interface FragmentAction {
    mode: 'show' | 'showEach'
    selectors: FragmentSelectorInput[]
    location?: Diagnostic['location']
}

export interface FragmentDefinition {
    sourcePath: string
    definitionPath: string
    actionsBySlide: ReadonlyMap<string, readonly FragmentAction[]>
}

export interface FragmentDefinitionResult {
    definition?: FragmentDefinition
    diagnostics: Diagnostic[]
}

const YAML_STRING_TAG = 'tag:yaml.org,2002:str'

function error(code: string, message: string, path: string, location?: Diagnostic['location']): Diagnostic {
    return { code, severity: 'error', message, path, location }
}

function warning(code: string, message: string, path: string, location?: Diagnostic['location']): Diagnostic {
    return { code, severity: 'warning', message, path, location }
}

function stringValue(value: YamlValue | undefined): string | undefined {
    return value?.kind === 'scalar' && value.tag === YAML_STRING_TAG && typeof value.value === 'string'
        ? value.value
        : undefined
}

function displayValue(value: YamlValue): string {
    if (value.kind !== 'scalar') return value.kind
    if (typeof value.value === 'string') return value.value
    if (value.value === null) return 'null'
    return String(value.value)
}

function stringEntry(entry: YamlMappingEntry): string | undefined {
    return stringValue(entry.key)
}

function findEntry(mapping: YamlMappingValue, name: string): YamlMappingEntry | undefined {
    return mapping.entries.find(entry => stringEntry(entry) === name)
}

function normalizeReference(reference: string): string | null {
    if (!/^\d+(?:\.\d+)*$/.test(reference)) return null
    const components = reference.split('.')
    if (components.some(component => /^0+$/.test(component))) return null
    return components.map(component => component.replace(/^0+/, '')).join('.')
}

function validateActionValue(
    mode: 'show' | 'showEach',
    value: YamlValue,
    path: string,
    diagnostics: Diagnostic[],
    actionLocation?: Diagnostic['location']
): FragmentAction | undefined {
    let values: YamlValue[]
    if (stringValue(value) !== undefined) {
        values = [value]
    } else if (value.kind === 'sequence') {
        values = value.items
        if (values.length === 0) {
            diagnostics.push(error('EMPTY_SELECTOR_SEQUENCE', `${mode} requires a selector or a nonempty sequence of selectors.`, path, value.location ?? actionLocation))
            return undefined
        }
    } else {
        diagnostics.push(error('INVALID_SELECTOR_VALUE', `${mode} must be a selector string or a nonempty sequence of selector strings.`, path, value.location ?? actionLocation))
        return undefined
    }

    const selectors: FragmentSelectorInput[] = []
    let invalid = false
    for (const selectorValue of values) {
        const source = stringValue(selectorValue)
        const selector = source === undefined ? null : parseFragmentSelector(source)
        if (!selector) {
            diagnostics.push(error(
                'INVALID_SELECTOR',
                `Invalid ${mode} selector: ${displayValue(selectorValue)}.`,
                path,
                selectorValue.location ?? actionLocation
            ))
            invalid = true
        } else {
            selectors.push({ selector, location: selectorValue.location })
        }
    }
    if (invalid) return undefined
    return { mode, selectors, location: actionLocation }
}

function validateSlideConfiguration(
    reference: string,
    value: YamlValue,
    path: string,
    diagnostics: Diagnostic[]
): FragmentAction[] | undefined {
    if (value.kind !== 'mapping') {
        diagnostics.push(error('INVALID_SLIDE_CONFIGURATION', `Slide ${reference} must have a configuration mapping.`, path, value.location))
        return undefined
    }

    const fragmentsEntry = findEntry(value, 'fragments')
    for (const entry of value.entries) {
        const property = stringEntry(entry)
        if (property !== 'fragments') {
            diagnostics.push(error('UNKNOWN_SLIDE_PROPERTY', `Unknown property '${property ?? displayValue(entry.key)}' on slide ${reference}.`, path, entry.location))
        }
    }
    if (!fragmentsEntry) return []
    if (fragmentsEntry.value.kind !== 'sequence') {
        diagnostics.push(error('INVALID_FRAGMENTS', `The fragments property on slide ${reference} must be a sequence.`, path, fragmentsEntry.value.location ?? fragmentsEntry.location))
        return undefined
    }

    const actions: FragmentAction[] = []
    for (const [index, entry] of fragmentsEntry.value.items.entries()) {
        if (entry.kind !== 'mapping') {
            diagnostics.push(error('INVALID_FRAGMENT_ACTION', `Fragment ${index + 1} on slide ${reference} must be a mapping with one action.`, path, entry.location))
            continue
        }

        const actionEntries: { mode: 'show' | 'showEach'; entry: YamlMappingEntry }[] = []
        let invalidProperty = false
        for (const property of entry.entries) {
            const name = stringEntry(property)
            if (name === 'show' || name === 'showEach') {
                actionEntries.push({ mode: name, entry: property })
            } else {
                diagnostics.push(error('UNKNOWN_FRAGMENT_PROPERTY', `Unknown fragment action or property '${name ?? displayValue(property.key)}' on slide ${reference}.`, path, property.location))
                invalidProperty = true
            }
        }
        if (actionEntries.length !== 1) {
            diagnostics.push(error(
                actionEntries.length === 0 ? 'MISSING_FRAGMENT_ACTION' : 'MULTIPLE_FRAGMENT_ACTIONS',
                `Fragment ${index + 1} on slide ${reference} must contain exactly one of 'show' or 'showEach'.`,
                path,
                entry.location
            ))
        }

        for (const actionEntry of actionEntries) {
            const action = validateActionValue(actionEntry.mode, actionEntry.entry.value, path, diagnostics, actionEntry.entry.location)
            if (action && !invalidProperty && actionEntries.length === 1) actions.push(action)
        }
    }
    return actions
}

export function resolveFragmentDefinition(
    source: string,
    definitionPath: string,
    presentationPath: string,
    slides: readonly Pick<PublicSlide, 'reference'>[] | undefined
): FragmentDefinitionResult {
    const yaml = readYaml(source, definitionPath)
    const diagnostics = [...yaml.diagnostics]
    if (!yaml.value || diagnostics.some(item => item.severity === 'error')) return { diagnostics }

    if (yaml.value.kind !== 'mapping') {
        diagnostics.push(error('INVALID_DEFINITION', 'The YAML definition must be a mapping.', definitionPath, yaml.value.location))
        return { diagnostics }
    }

    const root = yaml.value
    const sourceEntry = findEntry(root, 'source')
    const slidesEntry = findEntry(root, 'slides')
    for (const entry of root.entries) {
        const property = stringEntry(entry)
        if (property !== 'source' && property !== 'slides') {
            diagnostics.push(error('UNKNOWN_DEFINITION_PROPERTY', `Unknown definition property '${property ?? displayValue(entry.key)}'.`, definitionPath, entry.location))
        }
    }

    const sourceValue = stringValue(sourceEntry?.value)
    let sourceIsValid = true
    if (sourceValue === undefined || sourceValue.trim().length === 0) {
        diagnostics.push(error('INVALID_SOURCE', 'The definition requires a nonblank string source.', definitionPath, sourceEntry?.value.location ?? sourceEntry?.location))
        sourceIsValid = false
    } else {
        const sourcePath = normalizeCollectionPath(sourceValue, definitionPath.includes('/')
            ? definitionPath.slice(0, definitionPath.lastIndexOf('/'))
            : '')
        if (sourcePath === null) {
            diagnostics.push(error('INVALID_SOURCE_PATH', 'The source must be a relative path inside the demo collection.', definitionPath, sourceEntry?.value.location ?? sourceEntry?.location))
            sourceIsValid = false
        } else if (sourcePath !== presentationPath) {
            diagnostics.push(error('SOURCE_MISMATCH', `The definition source '${sourcePath}' does not match '${presentationPath}'.`, definitionPath, sourceEntry?.value.location ?? sourceEntry?.location))
            sourceIsValid = false
        }
    }

    if (slidesEntry && slidesEntry.value.kind !== 'mapping') {
        diagnostics.push(error('INVALID_SLIDES', 'The slides property must be a mapping.', definitionPath, slidesEntry.value.location ?? slidesEntry.location))
    }

    const actionsBySlide = new Map<string, readonly FragmentAction[]>()
    if (slidesEntry?.value.kind === 'mapping') {
        const existingReferences = slides === undefined
            ? undefined
            : new Set(slides.map(slide => slide.reference))
        const normalizedReferences = new Map<string, YamlMappingEntry>()
        let referencesAreValid = true
        for (const entry of slidesEntry.value.entries) {
            const original = stringEntry(entry)
            if (original === undefined) {
                diagnostics.push(error('NON_STRING_SLIDE_REFERENCE', `Slide reference keys must be strings; received '${displayValue(entry.key)}'.`, definitionPath, entry.location))
                referencesAreValid = false
                continue
            }
            const normalized = normalizeReference(original)
            if (normalized === null) {
                diagnostics.push(error('INVALID_SLIDE_REFERENCE', `Invalid slide reference '${original}'.`, definitionPath, entry.location))
                referencesAreValid = false
                continue
            }
            const duplicate = normalizedReferences.get(normalized)
            if (duplicate) {
                diagnostics.push(error('DUPLICATE_SLIDE_REFERENCE', `Slide references '${stringEntry(duplicate)}' and '${original}' normalize to the same value '${normalized}'.`, definitionPath, entry.location))
                referencesAreValid = false
                continue
            }
            normalizedReferences.set(normalized, entry)
        }

        if (sourceIsValid && referencesAreValid && existingReferences !== undefined) {
            for (const [reference, entry] of normalizedReferences) {
                if (!existingReferences.has(reference)) {
                    diagnostics.push(warning('IGNORED_MISSING_SLIDE', `Configuration for nonexistent slide ${reference} was ignored.`, definitionPath, entry.location))
                    continue
                }
                const actions = validateSlideConfiguration(reference, entry.value, definitionPath, diagnostics)
                if (actions) actionsBySlide.set(reference, actions)
            }
        }
    }

    if (!sourceIsValid || diagnostics.some(item => item.severity === 'error')) return { diagnostics }
    return {
        definition: { sourcePath: presentationPath, definitionPath, actionsBySlide },
        diagnostics
    }
}