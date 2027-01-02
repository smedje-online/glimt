export type FragmentTargetType =
    | 'heading'
    | 'paragraph'
    | 'list'
    | 'item'
    | 'code'
    | 'image'
    | 'quote'
    | 'table'

export type FragmentSelectorSegment = {
    type: FragmentTargetType
    plural: boolean
    index?: string
}

export interface ParsedFragmentSelector {
    source: string
    segments: FragmentSelectorSegment[]
}

const singularTypes = new Set<FragmentTargetType>([
    'heading', 'paragraph', 'list', 'item', 'code', 'image', 'quote', 'table'
])
const slideChildren = new Set([...singularTypes].filter(type => type !== 'item'))

const pluralTypes: Readonly<Record<string, FragmentTargetType>> = {
    headings: 'heading',
    paragraphs: 'paragraph',
    lists: 'list',
    items: 'item',
    codes: 'code',
    images: 'image',
    quotes: 'quote',
    tables: 'table'
}

const allowedChildren: Readonly<Record<FragmentTargetType | 'slide', ReadonlySet<FragmentTargetType>>> = {
    slide: slideChildren,
    heading: new Set(),
    paragraph: new Set(),
    list: new Set(['item']),
    item: slideChildren,
    code: new Set(),
    image: new Set(),
    quote: slideChildren,
    table: new Set()
}

function positiveIndex(value: string): string | null {
    if (/^0+$/.test(value)) return null
    return value.replace(/^0+/, '')
}

export function parseFragmentSelector(source: string): ParsedFragmentSelector | null {
    if (!source) return null
    const names = source.split('.')
    const segments: FragmentSelectorSegment[] = []
    let parent: FragmentTargetType | 'slide' = 'slide'

    for (const name of names) {
        const match = /^([a-zA-Z]+)(?:\[(\d+)\])?$/.exec(name)
        if (!match) return null
        const rawType = match[1]
        const pluralType = pluralTypes[rawType]
        const singularType = singularTypes.has(rawType as FragmentTargetType)
            ? rawType as FragmentTargetType
            : undefined
        const type = singularType ?? pluralType
        if (!type || !allowedChildren[parent].has(type)) return null
        if (pluralType && match[2] !== undefined) return null
        const index = match[2] === undefined ? undefined : positiveIndex(match[2])
        if (match[2] !== undefined && index === null) return null
        segments.push({ type, plural: pluralType !== undefined, index: index ?? undefined })
        parent = type
    }

    return { source, segments }
}