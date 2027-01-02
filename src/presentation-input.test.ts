import { describe, expect, it } from 'vitest'
import {
    normalizeCollectionPath,
    parsePresentationParameters,
    selectPresentation,
    type PresentationFiles
} from './presentation-input'

const files: PresentationFiles = {
    markdown: {
        'introducing-glimt.md': '# Introducing Glimt',
        'course/deck.md': '# Deck',
        'course/other.md': '# Other'
    },
    definitions: {
        'introducing-glimt.glimt.yaml': 'source: introducing-glimt.md',
        'course/deck.glimt.yaml': 'source: deck.md',
        'variants/alternative.yaml': 'source: ../course/./deck.md'
    }
}

function selectFromSearch(fileSet: PresentationFiles, search: string) {
    return selectPresentation(fileSet, parsePresentationParameters(search))
}

describe('demo path normalization', () => {
    it.each([
        ['course/./deck.md', 'course/deck.md'],
        ['course/a/../deck.md', 'course/deck.md'],
        ['../course/deck.md', null],
        ['/course/deck.md', null],
        ['https://example.test/deck.md', null],
        ['course\\deck.md', null]
    ])('normalizes %s to %s', (value, expected) => {
        expect(normalizeCollectionPath(value)).toBe(expected)
    })

    it('resolves a source relative to its definition while enforcing collection containment', () => {
        expect(normalizeCollectionPath('../course/./deck.md', 'variants')).toBe('course/deck.md')
        expect(normalizeCollectionPath('../../outside.md', 'variants')).toBeNull()
    })
})

describe('presentation input selection', () => {
    it('defaults to Introducing Glimt and discovers a sibling definition', () => {
        const selected = selectFromSearch(files, '')

        expect(selected.presentation).toMatchObject({
            presentationPath: 'introducing-glimt.md',
            source: '# Introducing Glimt',
            definitionPath: 'introducing-glimt.glimt.yaml',
            definitionSource: 'source: introducing-glimt.md',
            plain: false
        })
        expect(selected.diagnostics).toEqual([])
    })

    it('selects a nested Markdown file and an explicit alternative YAML file', () => {
        const selected = selectFromSearch(files, '?presentation=course%2F.%2Fdeck.md&definition=variants%2Falternative.yaml')

        expect(selected.presentation).toMatchObject({
            presentationPath: 'course/deck.md',
            definitionPath: 'variants/alternative.yaml',
            definitionSource: 'source: ../course/./deck.md'
        })
        expect(selected.diagnostics).toEqual([])
    })

    it('selects from occurrence-preserving values without requiring URL parsing', () => {
        const selected = selectPresentation(files, {
            presentationValues: ['course/deck.md'],
            definitionValues: ['variants/alternative.yaml'],
            plainValues: []
        })

        expect(selected.presentation).toMatchObject({
            presentationPath: 'course/deck.md',
            definitionPath: 'variants/alternative.yaml',
            definitionSource: 'source: ../course/./deck.md'
        })
        expect(selected.diagnostics).toEqual([])
    })

    it('discovers a sibling definition when no explicit definition is given', () => {
        const selected = selectFromSearch(files, '?presentation=course/deck.md')

        expect(selected.presentation?.definitionPath).toBe('course/deck.glimt.yaml')
    })

    it('plain mode bypasses even a malformed sibling definition', () => {
        const selected = selectFromSearch({
            ...files,
            definitions: { ...files.definitions, 'course/deck.glimt.yaml': 'broken: [' }
        }, '?presentation=course/deck.md&plain=')

        expect(selected.presentation).toMatchObject({ presentationPath: 'course/deck.md', plain: true })
        expect(selected.presentation?.definitionSource).toBeUndefined()
    })

    it.each([
        '?presentation',
        '?presentation=',
        '?presentation=missing.md',
        '?presentation=%2Fcourse%2Fdeck.md',
        '?presentation=../outside.md',
        '?presentation=https%3A%2F%2Fexample.test%2Fdeck.md',
        '?definition',
        '?definition=missing.yaml',
        '?presentation=course%2Fdeck.md&definition=missing.yaml',
        '?presentation=course%2Fdeck.md&plain&definition=course%2Fdeck.glimt.yaml',
        '?plain=true',
        '?plain=false',
        '?plain=1',
        '?presentation=course%2Fdeck.md&presentation=course%2Fdeck.md',
        '?definition=variants%2Falternative.yaml&definition=variants%2Falternative.yaml',
        '?plain&plain='
    ])('blocks invalid selection %s', search => {
        expect(selectFromSearch(files, search).presentation).toBeUndefined()
    })

    it('accepts a missing automatic sibling and plain with a valid Markdown selection', () => {
        expect(selectFromSearch(files, '?presentation=course/other.md').presentation?.definitionPath).toBeUndefined()
        expect(selectFromSearch(files, '?presentation=course/other.md&plain').presentation?.plain).toBe(true)
    })
})