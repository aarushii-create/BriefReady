import type { BriefItem, BriefTopic } from './types'

export const BRIEF_TOPICS: readonly BriefTopic[] = [
  'audience_goal',
  'pages',
  'features',
  'content',
  'deadline',
  'done',
  'budget',
  'revisions',
]

const missingQuestions: Record<BriefTopic, string> = {
  audience_goal: 'Who is the intended audience, and what is the primary goal?',
  pages: 'Which pages should the project include?',
  features: 'Which features are required?',
  content: 'Who will provide the content and assets?',
  deadline: 'What is the target deadline?',
  done: 'What will define a successful completed project?',
  budget: 'What budget should we plan for?',
  revisions: 'How many revision rounds are expected?',
}

const tentativePattern = /\b(?:maybe|might|possibly|if\s+possible|not\s+sure|ideally)\b/i
const vaguePattern = /\b(?:modern|simple|clean|quickly|asap|soon|professional|user-friendly)\b/gi
const audienceOrGoalPattern = /\b(?:audience|target(?:ed)?\s+(?:at|for)|intended\s+for|designed\s+for|for\s+(?:local\s+)?(?:families|artists|donors|customers|clients|users|readers|hikers|naturalists|students|members|residents|business owners|restaurant owners)|goal|aim|objective|purpose|to\s+(?:increase|attract|improve|grow|boost|reduce|help|enable|support|drive))\b/i
const featurePhrasePattern = /\b(?:contact form|booking form|registration form|newsletter signup|event calendar|calendar integration|search bar|donation link|payment processing)\b/gi

export type VagueWordFlag = { word: string; index: number }

export function resultsAreStale(request: string, analyzedText: string | null): boolean {
  return analyzedText !== null && request !== analyzedText
}

export function isExactQuote(quote: string | null, analyzedText: string | null): boolean {
  return Boolean(quote && analyzedText?.includes(quote))
}

export function filterItemsWithExactQuotes(items: BriefItem[], source: string): BriefItem[] {
  return items.filter(item => {
    if (item.label === 'missing') return true
    return Boolean(item.quote) && source.includes(item.quote!)
  })
}

function sentenceAroundQuote(source: string, quote: string): string | null {
  const quoteStart = source.indexOf(quote)
  if (quoteStart < 0) return null

  const quoteEnd = quoteStart + quote.length
  const before = source.slice(0, quoteStart)
  const after = source.slice(quoteEnd)
  const startBoundary = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n'))
  const endMatch = /[.!?\n]/.exec(after)
  const end = endMatch ? quoteEnd + endMatch.index : source.length
  return source.slice(startBoundary + 1, end)
}

export function markTentativeItemsUnclear(items: BriefItem[], source: string): BriefItem[] {
  return items.map(item => {
    if (item.label !== 'confirmed' || !item.quote) return item
    const sentence = sentenceAroundQuote(source, item.quote)
    if (!sentence || !tentativePattern.test(sentence)) return item
    return {
      ...item,
      label: 'unclear',
      question: item.question ?? 'Could you confirm this detail?',
    }
  })
}

export function flagVagueWords(text: string): VagueWordFlag[] {
  const flags: VagueWordFlag[] = []
  for (const match of text.matchAll(vaguePattern)) {
    flags.push({ word: match[0], index: match.index ?? 0 })
  }
  return flags
}

export function requireAudienceGoalEvidence(items: BriefItem[]): BriefItem[] {
  return items.map(item => {
    if (item.topic !== 'audience_goal' || item.label !== 'confirmed' || (item.quote && audienceOrGoalPattern.test(item.quote))) return item
    return {
      ...item,
      label: 'missing',
      text: 'To be confirmed',
      quote: null,
      question: missingQuestions.audience_goal,
    }
  })
}

export function moveFeatureDetailsFromPages(items: BriefItem[]): BriefItem[] {
  const result = [...items]
  const pageIndexes = result.map((item, index) => item.topic === 'pages' ? index : -1).filter(index => index >= 0)
  let extraId = 0

  for (const pageIndex of pageIndexes) {
    const page = result[pageIndex]
    if (page.label === 'missing' || !page.quote) continue
    const matches = [...page.text.matchAll(featurePhrasePattern)]
    if (matches.length === 0) continue
    const features = [...new Set(matches.map(match => match[0]))]
    const pageText = page.text
      .replace(featurePhrasePattern, '')
      .replace(/\b(?:and|&|pages?:)\s*$/i, '')
      .replace(/^\s*(?:pages?:\s*)/i, '')
      .replace(/\s*[,;|]\s*[,;|]\s*/g, ', ')
      .replace(/^\s*[,;|]+\s*|\s*[,;|]+\s*$/g, '')
      .trim()
    result[pageIndex] = pageText
      ? { ...page, text: pageText }
      : { ...page, label: 'missing', text: 'To be confirmed', quote: null, question: missingQuestions.pages }

    for (const featureText of features) {
      const existingFeature = result.find(item => item.topic === 'features' && item.label === 'missing')
      const featureItem: BriefItem = {
        id: existingFeature?.id ?? `features-from-pages-${extraId++}`,
        topic: 'features',
        label: page.label,
        text: featureText,
        quote: page.quote,
        question: page.question,
        status: page.status,
      }
      if (existingFeature) {
        const featureIndex = result.indexOf(existingFeature)
        result[featureIndex] = featureItem
      } else {
        result.push(featureItem)
      }
    }
  }
  return result
}

export function completeMissingTopics(items: BriefItem[]): BriefItem[] {
  const present = new Set(items.map(item => item.topic))
  const missing = BRIEF_TOPICS.filter(topic => !present.has(topic)).map(topic => ({
    id: topic,
    topic,
    label: 'missing' as const,
    text: 'To be confirmed',
    quote: null,
    question: missingQuestions[topic],
    status: 'proposed' as const,
  }))
  return [...items, ...missing]
}

export function readiness(items: BriefItem[]): string {
  const settled = BRIEF_TOPICS.filter(topic => {
    const topicItems = items.filter(item => item.topic === topic)
    const activeItems = topicItems.filter(item => item.status !== 'rejected')
    return activeItems.some(item => item.label === 'confirmed')
      && activeItems.every(item => item.label !== 'unclear' && item.label !== 'missing')
  }).length
  return `${settled} of 8 essentials settled`
}
