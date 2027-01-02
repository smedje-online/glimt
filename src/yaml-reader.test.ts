import { describe, expect, it, vi } from 'vitest'
import { readYaml, type YamlMappingValue, type YamlScalarValue, type YamlSequenceValue } from './yaml-reader'

function mapping(value: YamlMappingValue, name: string): YamlMappingValue {
    const entry = value.entries.find(candidate => candidate.key.kind === 'scalar' && candidate.key.value === name)
    expect(entry?.value.kind).toBe('mapping')
    return entry!.value as YamlMappingValue
}

describe('YAML source locations', () => {
    it('projects effective scalar tags and values for duplicate identity and application validation', () => {
        const result = readYaml('source: !!str deck.md\nslides: {!!float 1: {}}', 'deck.glimt.yaml')
        const root = result.value as YamlMappingValue
        const source = root.entries.find(entry => entry.key.kind === 'scalar' && entry.key.value === 'source')?.value as YamlScalarValue
        const slides = mapping(root, 'slides')
        const slideReference = slides.entries[0].key as YamlScalarValue

        expect(source).toMatchObject({ tag: 'tag:yaml.org,2002:str', value: 'deck.md' })
        expect(slideReference).toMatchObject({ tag: 'tag:yaml.org,2002:float', value: 1 })
        expect(result.diagnostics.map(item => item.code)).toContain('YAML_WARNING')
    })

    it('reports an alias-equivalent duplicate exactly once at the later key', () => {
        const result = readYaml('&s source: deck.md\n*s : wrong.md', 'deck.glimt.yaml')

        expect(result.value).toBeUndefined()
        expect(result.diagnostics).toHaveLength(1)
        expect(result.diagnostics[0]).toMatchObject({
            code: 'INVALID_YAML',
            severity: 'error',
            location: { line: 2, column: 1 }
        })
    })

    it('resolves many locations with work proportional to the source size', () => {
        const actions = 250
        const source = `source: deck.md\nslides:\n  "1":\n    fragments:\n${'      - show: paragraph\n'.repeat(actions)}`
        const originalMatch = String.prototype.match
        let scannedCharacters = 0
        vi.spyOn(String.prototype, 'match').mockImplementation(function (pattern) {
            if (pattern instanceof RegExp && pattern.source === '\\n' && pattern.global) {
                scannedCharacters += this.length
            }
            return originalMatch.call(this, pattern)
        })

        const result = readYaml(source, 'deck.glimt.yaml')
        const slides = mapping(result.value as YamlMappingValue, 'slides')
        const slide = slides.entries[0].value as YamlMappingValue
        const fragments = slide.entries.find(entry => entry.key.kind === 'scalar' && entry.key.value === 'fragments')?.value as YamlSequenceValue
        const finalSelector = (fragments.items.at(-1) as YamlMappingValue).entries[0].value

        expect(result.diagnostics).toEqual([])
        expect(finalSelector.location?.line).toBe(actions + 4)
        expect(scannedCharacters).toBeLessThan(source.length * 10)
    })
})