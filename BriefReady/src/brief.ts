import { flagVagueWords } from './rules'
import type { BriefItem, BriefTopic } from './types'

export const fieldLabels: Record<BriefTopic, string> = {
  audience_goal: 'Audience & goal', pages: 'Pages', features: 'Features', content: 'Content & assets',
  deadline: 'Deadline', done: 'Definition of done', budget: 'Budget', revisions: 'Revisions',
}

export function buildBrief(sourceText: string, items: BriefItem[], editedIds: ReadonlySet<string>): string {
  const active = items.filter(item => item.status !== 'rejected')
  const withLabel = (label: BriefItem['label']) => active.filter(item => item.label === label)
  const source = (item: BriefItem) => item.quote ? ` [${editedIds.has(item.id) ? 'edited by you; client wrote' : 'client wrote'}: "${item.quote}"]` : ''
  const bullets = (entries: BriefItem[], render: (item: BriefItem) => string) => entries.length ? entries.map(item => `- ${render(item)}`).join('\n') : '- None identified'
  const deliverables = withLabel('confirmed').filter(item => item.topic === 'pages' || item.topic === 'features')
  const vague = [...new Set(flagVagueWords(sourceText).map(flag => flag.word.toLowerCase()))]
  return [
    '# Project brief', '',
    '## Original request', sourceText, '',
    '## Confirmed requirements',
    bullets(withLabel('confirmed'), item => `${fieldLabels[item.topic]}: ${item.text}${source(item)}`), '',
    '## Unclear points',
    bullets(withLabel('unclear'), item => `${fieldLabels[item.topic]}: ${item.text}${source(item)}${item.question ? ` Question: ${item.question}` : ''}`), '',
    '## Vague wording to clarify',
    vague.length ? vague.map(word => `- "${word}"`).join('\n') : '- None found by the word list', '',
    '## Missing decisions',
    bullets(withLabel('missing'), item => `${fieldLabels[item.topic]}: To be confirmed.${item.question ? ` ${item.question}` : ''}`), '',
    '## Deliverables checklist',
    deliverables.length ? deliverables.map(item => `- [ ] ${item.topic === 'pages' ? 'Page' : 'Feature'}: ${item.text}`).join('\n') : '- No confirmed pages or features yet',
  ].join('\n')
}
