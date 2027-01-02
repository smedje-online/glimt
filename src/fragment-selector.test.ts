import { describe, expect, it } from 'vitest'
import { parseFragmentSelector } from './fragment-selector'

describe('fragment selector grammar', () => {
    it.each([
        'heading', 'headings', 'paragraph[2]', 'lists.items', 'list.item[02].list.items',
        'quotes.paragraphs', 'table', 'list[2].items', 'lists.item[1]'
    ])('accepts %s', selector => {
        expect(parseFragmentSelector(selector)).not.toBeNull()
    })

    it.each([
        '', 'h2', 'blockquote', 'ol', 'ul', 'item', 'list.item[1].item', 'paragraph.items', 'list.paragraph',
        'lists[1]', 'list.item[0]', 'list.item[-1]', 'list.*', 'list..items',
        'li:first-child'
    ])('rejects %s', selector => {
        expect(parseFragmentSelector(selector)).toBeNull()
    })

    it('normalizes leading zeros without converting a selector index to a number', () => {
        expect(parseFragmentSelector('list.item[0003]')?.segments[1].index).toBe('3')
        expect(parseFragmentSelector('list.item[9007199254740993]')?.segments[1].index).toBe('9007199254740993')
    })
})