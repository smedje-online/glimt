import { isAlias, isMap, isScalar, isSeq, parseDocument, type Node, type ScalarTag } from 'yaml'
import type { Diagnostic } from './diagnostics'

export interface YamlScalarValue {
    kind: 'scalar'
    tag: string
    value: unknown
    location?: Diagnostic['location']
}

export interface YamlSequenceValue {
    kind: 'sequence'
    items: YamlValue[]
    location?: Diagnostic['location']
}

export interface YamlMappingEntry {
    key: YamlValue
    value: YamlValue
    location?: Diagnostic['location']
}

export interface YamlMappingValue {
    kind: 'mapping'
    entries: YamlMappingEntry[]
    location?: Diagnostic['location']
}

export interface YamlOtherValue {
    kind: 'other'
    location?: Diagnostic['location']
}

export type YamlValue = YamlScalarValue | YamlSequenceValue | YamlMappingValue | YamlOtherValue

export interface YamlReadResult {
    value?: YamlValue
    diagnostics: Diagnostic[]
}

type LocationAt = (offset: number | undefined) => Diagnostic['location']

function createLocationResolver(source: string): LocationAt {
    const lineStarts = [0]
    for (let offset = 0; offset < source.length; offset++) {
        if (source.charCodeAt(offset) === 10) lineStarts.push(offset + 1)
    }

    return offset => {
        if (offset === undefined) return undefined
        let low = 0
        let high = lineStarts.length
        while (low < high) {
            const middle = Math.floor((low + high) / 2)
            if (lineStarts[middle] <= offset) low = middle + 1
            else high = middle
        }
        const lineIndex = Math.max(0, low - 1)
        return { line: lineIndex + 1, column: offset - lineStarts[lineIndex] + 1 }
    }
}

function nodeLocation(locationAt: LocationAt, node: Node | undefined): Diagnostic['location'] {
    return locationAt(node?.range?.[0])
}

interface ScalarSemantics {
    tag: string
    value: unknown
}

function scalarSemantics(
    node: Extract<Node, { value: unknown }>,
    document: ReturnType<typeof parseDocument>
): ScalarSemantics {
    let tag: string
    if (node.tag === '!') {
        tag = 'tag:yaml.org,2002:str'
    } else if (node.tag !== undefined) {
        tag = node.tag
    } else if (node.type !== 'PLAIN') {
        tag = 'tag:yaml.org,2002:str'
    } else {
        tag = document.schema.tags.find(candidate =>
            !('collection' in candidate) && candidate.default === true && candidate.test?.test(node.source ?? '')
        )?.tag ?? 'tag:yaml.org,2002:str'
    }

    let value = node.value
    if (tag === 'tag:yaml.org,2002:float' && node.tag !== undefined && typeof value === 'string') {
        const source = node.source ?? ''
        const integerTag = document.schema.tags.find((candidate): candidate is ScalarTag =>
            candidate.collection === undefined &&
            candidate.tag === 'tag:yaml.org,2002:int' &&
            candidate.default === true &&
            candidate.test?.test(source) === true
        )
        const integerValue = integerTag?.resolve(source, () => {}, document.options)
        if (typeof integerValue === 'bigint' || typeof integerValue === 'number') value = Number(integerValue)
    }

    return { tag, value }
}

function canonicalScalar({ tag, value }: ScalarSemantics): string {
    let normalizedValue: string
    if (typeof value === 'string') {
        normalizedValue = JSON.stringify(value)
    } else if (typeof value === 'bigint') {
        normalizedValue = value.toString()
    } else if (typeof value === 'number' && Object.is(value, -0)) {
        normalizedValue = '0'
    } else if (value instanceof Date && Number.isFinite(value.getTime())) {
        normalizedValue = value.toISOString()
    } else {
        normalizedValue = String(value)
    }
    return `scalar:${tag}:${normalizedValue}`
}

function canonicalNode(
    node: Node | null | undefined,
    document: ReturnType<typeof parseDocument>,
    active = new Set<Node>(),
    cycleIds = new WeakMap<Node, number>(),
    nextCycleId = { value: 0 }
): string | undefined {
    if (!node) return 'null'
    if (isAlias(node)) {
        try {
            const resolved = node.resolve(document)
            return resolved ? canonicalNode(resolved, document, active, cycleIds, nextCycleId) : undefined
        } catch {
            return undefined
        }
    }
    if (active.has(node)) {
        let cycleId = cycleIds.get(node)
        if (cycleId === undefined) {
            cycleId = nextCycleId.value++
            cycleIds.set(node, cycleId)
        }
        return `cycle:${cycleId}`
    }

    active.add(node)
    let result: string
    if (isScalar(node)) {
        result = canonicalScalar(scalarSemantics(node, document))
    } else if (isSeq(node)) {
        const items = node.items.map(item => canonicalNode(item as Node | null, document, active, cycleIds, nextCycleId))
        const tag = node.tag ?? 'tag:yaml.org,2002:seq'
        result = items.some(item => item === undefined)
            ? `sequence:${tag}:${node.range?.[0] ?? ''}`
            : `sequence:${tag}:${JSON.stringify(items)}`
    } else if (isMap(node)) {
        const entries = node.items.map(pair => [
            canonicalNode(pair.key as Node | null, document, active, cycleIds, nextCycleId),
            canonicalNode(pair.value as Node | null, document, active, cycleIds, nextCycleId)
        ])
        const tag = node.tag ?? 'tag:yaml.org,2002:map'
        if (entries.some(([key, value]) => key === undefined || value === undefined)) {
            result = `mapping:${tag}:${node.range?.[0] ?? ''}`
        } else {
            entries.sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
            result = `mapping:${tag}:${JSON.stringify(entries)}`
        }
    } else {
        result = 'node'
    }
    active.delete(node)
    return result
}

function validateYamlStructure(
    node: Node | null | undefined,
    document: ReturnType<typeof parseDocument>,
    path: string,
    locationAt: LocationAt,
    diagnostics: Diagnostic[],
    reportedLocations: Set<string>,
    visited = new Set<Node>()
): void {
    if (!node || visited.has(node)) return

    if (isAlias(node)) {
        visited.add(node)
        let resolved: Node | undefined
        try {
            resolved = node.resolve(document) ?? undefined
        } catch {
            resolved = undefined
        }
        if (!resolved) {
            const location = nodeLocation(locationAt, node)
            const key = location ? `${location.line}:${location.column ?? 1}` : ''
            if (!reportedLocations.has(key)) {
                diagnostics.push({
                    code: 'INVALID_YAML',
                    severity: 'error',
                    message: `Unresolved YAML alias '*${node.source}'.`,
                    location,
                    path
                })
                reportedLocations.add(key)
            }
            return
        }
        validateYamlStructure(resolved, document, path, locationAt, diagnostics, reportedLocations, visited)
        return
    }

    visited.add(node)
    if (isSeq(node)) {
        for (const item of node.items) {
            validateYamlStructure(item as Node | null, document, path, locationAt, diagnostics, reportedLocations, visited)
        }
        return
    }
    if (!isMap(node)) return

    const keys = new Map<string, Node | null>()
    for (const pair of node.items) {
        const keyNode = pair.key as Node | null
        const keyIdentity = canonicalNode(keyNode, document)
        if (keyIdentity !== undefined && keys.has(keyIdentity)) {
            const location = nodeLocation(locationAt, keyNode ?? undefined)
            const locationKey = location ? `${location.line}:${location.column ?? 1}` : ''
            if (!reportedLocations.has(locationKey)) {
                diagnostics.push({
                    code: 'INVALID_YAML',
                    severity: 'error',
                    message: 'Duplicate YAML mapping key after alias and structural resolution.',
                    location,
                    path
                })
                reportedLocations.add(locationKey)
            }
        } else if (keyIdentity !== undefined) {
            keys.set(keyIdentity, keyNode)
        }
        validateYamlStructure(keyNode, document, path, locationAt, diagnostics, reportedLocations, visited)
        validateYamlStructure(pair.value as Node | null, document, path, locationAt, diagnostics, reportedLocations, visited)
    }
}

function convertNode(locationAt: LocationAt, node: Node | null | undefined, document: ReturnType<typeof parseDocument>, seen = new Set<Node>()): YamlValue {
    if (!node) return { kind: 'scalar', tag: 'tag:yaml.org,2002:null', value: null }
    if (isAlias(node)) {
        if (seen.has(node)) return { kind: 'other', location: nodeLocation(locationAt, node) }
        seen.add(node)
        const resolved = node.resolve(document)
        return resolved ? convertNode(locationAt, resolved, document, seen) : { kind: 'other', location: nodeLocation(locationAt, node) }
    }
    if (isScalar(node)) {
        return { kind: 'scalar', ...scalarSemantics(node, document), location: nodeLocation(locationAt, node) }
    }
    if (isSeq(node)) {
        return {
            kind: 'sequence',
            items: node.items.map(item => convertNode(locationAt, item as Node | null, document, new Set(seen))),
            location: nodeLocation(locationAt, node)
        }
    }
    if (isMap(node)) {
        return {
            kind: 'mapping',
            entries: node.items.map(pair => ({
                key: convertNode(locationAt, pair.key as Node | null, document, new Set(seen)),
                value: convertNode(locationAt, pair.value as Node | null, document, new Set(seen)),
                location: nodeLocation(locationAt, pair.key as Node | undefined)
            })),
            location: nodeLocation(locationAt, node)
        }
    }
    return { kind: 'other', location: nodeLocation(locationAt, node) }
}

export function readYaml(source: string, path: string): YamlReadResult {
    let document: ReturnType<typeof parseDocument>
    try {
        document = parseDocument(source, { version: '1.2', schema: 'core', intAsBigInt: true, uniqueKeys: false })
    } catch (cause) {
        return {
            diagnostics: [{
                code: 'INVALID_YAML',
                severity: 'error',
                message: cause instanceof Error ? cause.message : 'The YAML document could not be parsed.',
                path
            }]
        }
    }

    const diagnostics: Diagnostic[] = [
        ...document.errors.map(problem => ({
            code: 'INVALID_YAML',
            severity: 'error' as const,
            message: problem.message,
            location: problem.linePos?.[0]
                ? { line: problem.linePos[0].line, column: problem.linePos[0].col }
                : undefined,
            path
        })),
        ...document.warnings.map(problem => ({
            code: 'YAML_WARNING',
            severity: 'warning' as const,
            message: problem.message,
            location: problem.linePos?.[0]
                ? { line: problem.linePos[0].line, column: problem.linePos[0].col }
                : undefined,
            path
        }))
    ]

    const locationAt = createLocationResolver(source)
    const reportedLocations = new Set(document.errors.flatMap(problem => problem.linePos?.[0]
        ? [`${problem.linePos[0].line}:${problem.linePos[0].col}`]
        : []))
    if (document.contents !== null) {
        validateYamlStructure(document.contents, document, path, locationAt, diagnostics, reportedLocations)
    }

    if (diagnostics.some(diagnostic => diagnostic.severity === 'error')) return { diagnostics }
    if (document.contents === null) {
        return {
            diagnostics: [...diagnostics, {
                code: 'EMPTY_YAML',
                severity: 'error',
                message: 'The YAML definition is empty.',
                path
            }]
        }
    }
    return { value: convertNode(locationAt, document.contents, document), diagnostics }
}