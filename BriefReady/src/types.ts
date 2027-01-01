export type BriefTopic =
  | 'audience_goal'
  | 'pages'
  | 'features'
  | 'content'
  | 'deadline'
  | 'done'
  | 'budget'
  | 'revisions'

export type BriefItem = {
  id: string
  topic: BriefTopic
  label: 'confirmed' | 'unclear' | 'missing'
  text: string
  quote: string | null
  question: string | null
  status: 'proposed' | 'accepted' | 'locked' | 'rejected'
}
