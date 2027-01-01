import { describe, expect, it } from 'vitest'
import type { BriefItem, BriefTopic } from './types'
import {
  BRIEF_TOPICS,
  completeMissingTopics,
  filterItemsWithExactQuotes,
  flagVagueWords,
  isExactQuote,
  markTentativeItemsUnclear,
  moveFeatureDetailsFromPages,
  readiness,
  requireAudienceGoalEvidence,
  resultsAreStale,
} from './rules'

function item(topic: BriefTopic, changes: Partial<BriefItem> = {}): BriefItem {
  return {
    id: topic,
    topic,
    label: 'confirmed',
    text: 'A stated detail',
    quote: 'A stated detail',
    question: null,
    status: 'proposed',
    ...changes,
  }
}

describe('filterItemsWithExactQuotes', () => {
  it('removes invented confirmed and unclear quotes but keeps exact and missing items', () => {
    const items = [
      item('pages'),
      item('features', { quote: 'The client never said this' }),
      item('content', { label: 'unclear', quote: 'also invented' }),
      item('deadline', { label: 'missing', quote: null, text: 'To be confirmed' }),
    ]

    expect(filterItemsWithExactQuotes(items, 'A stated detail')).toEqual([items[0], items[3]])
  })
})

describe('analysed source tracking', () => {
  it('marks changed or cleared requests stale and checks quotes only against analysed text', () => {
    const analyzed = 'Please build a site for local artists.'
    expect(resultsAreStale(analyzed, analyzed)).toBe(false)
    expect(resultsAreStale('Edited request', analyzed)).toBe(true)
    expect(resultsAreStale('', analyzed)).toBe(true)
    expect(resultsAreStale('New request', null)).toBe(false)
    expect(isExactQuote('local artists', analyzed)).toBe(true)
    expect(isExactQuote('local artists', 'Edited request')).toBe(false)
  })
})

describe('markTentativeItemsUnclear', () => {
  it('changes confirmed items to unclear when their surrounding sentence is tentative', () => {
    const source = 'We might launch the site by September. The page will include a contact form.'
    const items = [
      item('deadline', { text: 'Launch by September', quote: 'launch the site by September' }),
      item('features', { text: 'Contact form', quote: 'a contact form' }),
    ]

    const result = markTentativeItemsUnclear(items, source)
    expect(result[0]).toMatchObject({ label: 'unclear', question: 'Could you confirm this detail?' })
    expect(result[1].label).toBe('confirmed')
  })
})

describe('flagVagueWords', () => {
  it('flags each vague word case-insensitively, including the hyphenated phrase', () => {
    const text = 'Modern, SIMPLE, clean; quickly, ASAP, soon, professional, user-friendly.'
    expect(flagVagueWords(text).map(flag => flag.word)).toEqual([
      'Modern', 'SIMPLE', 'clean', 'quickly', 'ASAP', 'soon', 'professional', 'user-friendly',
    ])
    expect(flagVagueWords(text).map(flag => flag.index)).toEqual([
      0, 8, 16, 23, 32, 38, 44, 58,
    ])
    // The rule is applied to every verified quote, including confirmed items.
    expect(flagVagueWords('We need a modern homepage.')).toEqual([{ word: 'modern', index: 10 }])
  })
})

describe('moveFeatureDetailsFromPages', () => {
  it('moves a contact form out of pages and preserves the same exact quote', () => {
    const quote = 'We need a home page and a contact form.'
    const result = moveFeatureDetailsFromPages([
      item('pages', { text: 'Home page and contact form', quote }),
      item('features', { label: 'missing', text: 'To be confirmed', quote: null }),
    ])
    expect(result.find(candidate => candidate.topic === 'pages')?.text).toBe('Home page')
    expect(result.find(candidate => candidate.topic === 'features')).toMatchObject({
      text: 'contact form', quote,
    })
  })
})

describe('completeMissingTopics', () => {
  it('adds every absent topic as a missing item with a fixed question', () => {
    const result = completeMissingTopics([item('pages')])
    expect(result).toHaveLength(BRIEF_TOPICS.length)
    expect(result.find(candidate => candidate.topic === 'budget')).toEqual({
      id: 'budget',
      topic: 'budget',
      label: 'missing',
      text: 'To be confirmed',
      quote: null,
      question: 'What budget should we plan for?',
      status: 'proposed',
    })
    expect(result.filter(candidate => candidate.topic === 'pages')).toHaveLength(1)
  })
})

describe('readiness', () => {
  it('counts only confirmed topics with no unclear or missing sibling item', () => {
    const items = [
      item('pages'),
      item('budget', { label: 'confirmed' }),
      item('budget', { label: 'unclear', quote: 'around $4,000', question: 'Can you confirm the amount?' }),
      item('deadline', { label: 'missing', quote: null, text: 'To be confirmed' }),
    ]
    expect(readiness(items)).toBe('1 of 8 essentials settled')
  })

  it('does not count rejected items toward settlement', () => {
    expect(readiness([
      item('pages', { status: 'rejected' }),
      item('features'),
    ])).toBe('1 of 8 essentials settled')
  })
})

describe('requireAudienceGoalEvidence', () => {
  it('downgrades audience and goal claims without a stated audience or goal', () => {
    const result = requireAudienceGoalEvidence([
      item('audience_goal', { text: 'A beautiful website', quote: 'We need a beautiful website.' }),
      item('pages'),
    ])
    expect(result[0]).toMatchObject({ label: 'missing', text: 'To be confirmed', quote: null })
  })

  it('keeps a stated audience or goal confirmed', () => {
    const result = requireAudienceGoalEvidence([
      item('audience_goal', { text: 'For local artists', quote: 'The site is for local artists.' }),
    ])
    expect(result[0].label).toBe('confirmed')
  })
})
