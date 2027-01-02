import { describe, expect, it } from 'vitest'
import { resolveFragmentDefinition } from './fragment-definition'

const slides = [{ reference: '1' }, { reference: '2.1' }]

function resolve(yaml: string, options: { definitionPath?: string; presentationPath?: string; slides?: typeof slides } = {}) {
    return resolveFragmentDefinition(
        yaml,
        options.definitionPath ?? 'course/deck.glimt.yaml',
        options.presentationPath ?? 'course/deck.md',
        options.slides ?? slides
    )
}

describe('YAML fragment definition validation', () => {
    it('uses YAML 1.2 and retains only string slide keys', () => {
        const result = resolve(`source: deck.md
slides:
  "2.1": { fragments: [{ show: heading }] }
  2: { fragments: [] }
`)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toContain('NON_STRING_SLIDE_REFERENCE')
    })

    it('rejects duplicate YAML keys, including duplicates nested under ignored slide values', () => {
        const result = resolve(`source: deck.md
slides:
  "9":
    typo: 1
    typo: 2
`)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toContain('INVALID_YAML')
        expect(result.diagnostics.some(item => item.code === 'UNKNOWN_SLIDE_PROPERTY')).toBe(false)
    })

    it.each([
        ['duplicate root alias key', '&s source: deck.md\n*s : wrong.md'],
        ['duplicate nested alias key', 'source: deck.md\nslides: {"9": {&a foo: 1, *a : 2}}'],
        ['duplicate complex keys', 'source: deck.md\nslides: {"9": {[foo]: 1, [foo]: 2}}'],
        ['duplicate explicit integer tags', 'source: deck.md\nslides: {"9": {[1]: a, [!!int 1]: b}}'],
        ['duplicate explicit string tags', 'slides: {"9": &s !!str source}\nsource: deck.md\n*s : wrong.md'],
        ['duplicate explicit string tags inside an ignored slide', 'source: deck.md\nslides: {"9": {[foo]: 1, [!!str foo]: 2}}'],
        ['equivalent reordered mapping keys inside an ignored slide', 'source: deck.md\nslides: {"9": {{a: 1, b: 2}: 1, {b: 2, a: 1}: 2}}'],
        ['unresolved alias in ignored slide', 'source: deck.md\nslides: {"9": *missing}']
    ])('rejects %s before applying ignored-slide semantics', (_name, yaml) => {
        const result = resolve(yaml)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.some(item => item.code === 'INVALID_YAML' && item.severity === 'error')).toBe(true)
    })

    it.each([
        { name: 'implicit and non-specific string tags', yaml: 'source: deck.md\n! source: wrong.md', duplicate: true },
        { name: 'implicit and explicit string tags', yaml: 'source: deck.md\n!!str source: wrong.md', duplicate: true },
        { name: 'leading-zero and decimal integers', keys: '01: a, 1: b', duplicate: true },
        { name: 'leading-zero and explicit decimal integers', keys: '[01]: a, [!!int 1]: b', duplicate: true },
        { name: 'hexadecimal and decimal integers', keys: '0x10: a, 16: b', duplicate: true },
        { name: 'octal and decimal integers', keys: '0o10: a, 8: b', duplicate: true },
        { name: 'implicit and explicit booleans', keys: '[true]: a, [!!bool true]: b', duplicate: true },
        { name: 'explicit integer-form float and implicit float', keys: '[!!float 2]: a, [2.0]: b', duplicate: true },
        { name: 'explicit and implicit sequence tags', keys: '!!seq [foo]: a, [foo]: b', duplicate: true },
        { name: 'alias keys', keys: '&a foo: a, *a : b', duplicate: true },
        { name: 'reordered mapping keys', keys: '{a: 1, b: 2}: a, {b: 2, a: 1}: b', duplicate: true },
        { name: 'leading-zero integer and float', keys: '01: a, 1.0: b', duplicate: false },
        { name: 'integer and float', keys: '1: a, 1.0: b', duplicate: false },
        { name: 'integer and quoted string', keys: '1: a, "1": b', duplicate: false },
        { name: 'distinct large integers', keys: '9007199254740992: a, 9007199254740993: b', duplicate: false }
    ])('uses YAML semantic key identity for $name', ({ yaml, keys, duplicate }) => {
        const definition = yaml ?? `source: deck.md\nslides: {"9": {${keys}}}`
        const result = resolve(definition)

        if (duplicate) {
            expect(result.definition).toBeUndefined()
            expect(result.diagnostics.some(item => item.code === 'INVALID_YAML' && item.severity === 'error')).toBe(true)
        } else {
            expect(result.definition).toBeDefined()
            expect(result.diagnostics.map(item => item.code)).toContain('IGNORED_MISSING_SLIDE')
            expect(result.diagnostics.every(item => item.severity === 'warning')).toBe(true)
        }
    })

    it('keeps distinct YAML key types and exact large integer keys distinct', () => {
        const result = resolve(`source: deck.md
slides:
  "9": {[1]: a, [1.0]: b, [!!int 2]: c, [!!float 2]: d, [9007199254740992]: e, [9007199254740993]: f, [a]: g, [b]: h}
        `)

        expect(result.definition).toBeDefined()
        expect(result.diagnostics.map(item => item.code)).toContain('IGNORED_MISSING_SLIDE')
        expect(result.diagnostics.every(item => item.severity === 'warning')).toBe(true)
    })

    it.each([
        { name: 'existing', reference: '1' },
        { name: 'absent', reference: '9' }
    ])('rejects an explicit float slide reference before missing-slide handling ($name)', ({ reference }) => {
        const result = resolve(`source: deck.md\nslides: {!!float ${reference}: {}}`)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toContain('NON_STRING_SLIDE_REFERENCE')
        expect(result.diagnostics.map(item => item.code)).not.toContain('IGNORED_MISSING_SLIDE')
    })

    it.each([
        { name: 'source value', yaml: 'source: !!float deck.md\nslides: {}', code: 'INVALID_SOURCE' },
        { name: 'root property name', yaml: 'source: deck.md\n!!float slides: {"1": {}}', code: 'UNKNOWN_DEFINITION_PROPERTY' },
        { name: 'slide property name', yaml: 'source: deck.md\nslides: {"1": {!!float fragments: []}}', code: 'UNKNOWN_SLIDE_PROPERTY' },
        { name: 'action name', yaml: 'source: deck.md\nslides: {"1": {fragments: [{!!float show: heading}]}}', code: 'UNKNOWN_FRAGMENT_PROPERTY' },
        { name: 'selector value', yaml: 'source: deck.md\nslides: {"1": {fragments: [{show: !!float heading}]}}', code: 'INVALID_SELECTOR_VALUE' }
    ])('requires effective YAML strings for the $name', ({ yaml, code }) => {
        const result = resolve(yaml)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toContain(code)
    })

    it('accepts explicit YAML strings across definition fields and detects equivalent string keys', () => {
        const accepted = resolve(`!!str source: !!str deck.md
!!str slides:
  !!str "1":
    !!str fragments:
      - {!!str show: !!str heading}`)
        const duplicate = resolve('source: deck.md\nslides: {!!str "1": {}, "1": {}}')

        expect(accepted.definition?.actionsBySlide.get('1')).toHaveLength(1)
        expect(accepted.diagnostics.map(item => item.code)).not.toContain('NON_STRING_SLIDE_REFERENCE')
        expect(duplicate.definition).toBeUndefined()
        expect(duplicate.diagnostics.map(item => item.code)).toContain('INVALID_YAML')
    })

    it('does not infer missing slides when document structure is unavailable', () => {
        const result = resolveFragmentDefinition(
            `source: deck.md
unknown: true
slides: {"1": {fragments: []}, "2..1": {fragments: []}}
`,
            'course/deck.glimt.yaml',
            'course/deck.md',
            undefined
        )

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toEqual([
            'UNKNOWN_DEFINITION_PROPERTY',
            'INVALID_SLIDE_REFERENCE'
        ])
    })

    it('does not report missing slides when document structure is unavailable', () => {
        const result = resolveFragmentDefinition(
            'source: deck.md\nslides: {"1": {fragments: []}}',
            'course/deck.glimt.yaml',
            'course/deck.md',
            undefined
        )

        expect(result.definition).toBeDefined()
        expect(result.diagnostics).toEqual([])
    })

    it('reports missing slides when an available slide set is empty', () => {
        const result = resolveFragmentDefinition(
            'source: deck.md\nslides: {"1": {fragments: []}}',
            'course/deck.glimt.yaml',
            'course/deck.md',
            []
        )

        expect(result.diagnostics.map(item => item.code)).toEqual(['IGNORED_MISSING_SLIDE'])
    })

    it('normalizes numeric reference components as strings and preserves large distinct identities', () => {
        const result = resolve(`source: deck.md
slides:
  "02.01": { fragments: [{ show: heading }] }
  "9007199254740992": {}
  "9007199254740993": {}
`)

        expect(result.definition?.actionsBySlide.get('2.1')).toHaveLength(1)
        expect(result.diagnostics.filter(item => item.code === 'IGNORED_MISSING_SLIDE')).toHaveLength(2)
        expect(result.diagnostics.some(item => item.message.includes('9007199254740992') && item.message.includes('9007199254740993'))).toBe(false)
    })

    it.each([
        ['"2.00"', 'INVALID_SLIDE_REFERENCE'],
        ['"2..1"', 'INVALID_SLIDE_REFERENCE']
    ])('rejects invalid reference %s', (reference, code) => {
        const result = resolve(`source: deck.md\nslides:\n  ${reference}: {}\n`)
        expect(result.diagnostics.map(item => item.code)).toContain(code)
    })

    it('rejects duplicate references after normalization even when absent from the document', () => {
        const result = resolve('source: deck.md\nslides:\n  "02.01": {}\n  "2.1": {}\n')
        expect(result.diagnostics.map(item => item.code)).toContain('DUPLICATE_SLIDE_REFERENCE')
        expect(result.diagnostics.some(item => item.code === 'IGNORED_MISSING_SLIDE')).toBe(false)
    })

    it.each([
        ['', 'EMPTY_YAML'],
        ['[]', 'INVALID_DEFINITION'],
        ['source: ""', 'INVALID_SOURCE'],
        ['source: 42', 'INVALID_SOURCE'],
        ['source: ../../outside.md', 'INVALID_SOURCE_PATH'],
        ['source: ../course/other.md', 'SOURCE_MISMATCH'],
        ['source: deck.md\nunknown: true', 'UNKNOWN_DEFINITION_PROPERTY'],
        ['source: deck.md\nslides: []', 'INVALID_SLIDES']
    ])('reports %s as %s', (yaml, code) => {
        expect(resolve(yaml).diagnostics.map(item => item.code)).toContain(code)
    })

    it('warns and skips every Glimt validation inside an absent slide configuration', () => {
        const result = resolve(`source: deck.md
slides:
  "9": null
  "10": { typo: true, fragments: [{ show: picture }] }
`)

        expect(result.definition?.actionsBySlide.size).toBe(0)
        expect(result.diagnostics.map(item => item.code)).toEqual([
            'IGNORED_MISSING_SLIDE', 'IGNORED_MISSING_SLIDE'
        ])
    })

    it('collects independent errors for applicable configuration fields', () => {
        const result = resolve(`source: deck.md
slides:
  "1":
    expect: []
    fragments:
      - { shwo: image }
      - { show: image, mode: each }
      - { show: [image, 2] }
      - { show: "list.item[0]" }
      - { showEach: [] }
`)

        expect(result.definition).toBeUndefined()
        expect(result.diagnostics.map(item => item.code)).toEqual(expect.arrayContaining([
            'UNKNOWN_SLIDE_PROPERTY', 'UNKNOWN_FRAGMENT_PROPERTY', 'MISSING_FRAGMENT_ACTION',
            'INVALID_SELECTOR', 'EMPTY_SELECTOR_SEQUENCE'
        ]))
        expect(result.diagnostics.every(item => item.path === 'course/deck.glimt.yaml')).toBe(true)
        expect(result.diagnostics.some(item => item.location !== undefined)).toBe(true)
    })

    it('permits empty definitions and empty fragment sequences as zero-step plans', () => {
        const result = resolve('source: deck.md\nslides: { "1": {}, "2.1": { fragments: [] } }')

        expect(result.definition?.actionsBySlide.size).toBe(2)
        expect(result.diagnostics).toEqual([])
    })

    it('rejects schema extras including expect and action aliases', () => {
        const result = resolve(`source: deck.md
slides:
  "1": { expect: [], fragments: [{ show: blockquote }] }
`)
        expect(result.diagnostics.map(item => item.code)).toContain('UNKNOWN_SLIDE_PROPERTY')
        expect(result.diagnostics.map(item => item.code)).toContain('INVALID_SELECTOR')
    })
})