import { describe, expect, it } from 'vitest'
import { buildBrief } from './brief'
import type { BriefItem } from './types'

const page: BriefItem = { id: 'pages', topic: 'pages', label: 'confirmed', text: 'Menu page', quote: 'a menu page', question: null, status: 'proposed' }
const source = 'A modern site with a menu page.'

describe('buildBrief', () => {
  it('cites the quote, lists vague words and marks edits', () => {
    const brief = buildBrief(source, [{ ...page, text: 'Food menu' }], new Set(['pages']))
    expect(brief).toContain('edited by you; client wrote: "a menu page"')
    expect(brief).toContain('- "modern"')
    expect(brief).toContain('- [ ] Page: Food menu')
  })
  it('drops rejected items', () => {
    expect(buildBrief(source, [{ ...page, status: 'rejected' }], new Set())).not.toContain('Menu page')
  })
})
