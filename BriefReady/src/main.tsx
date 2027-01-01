import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowRight, Check, ChevronDown, CircleHelp, Clipboard, FileText, LoaderCircle, LockKeyhole, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react'
import { samples } from './samples'
import { flagVagueWords, isExactQuote, readiness, resultsAreStale } from './rules'
import type { BriefItem, BriefTopic } from './types'
import './style.css'

const fieldLabels: Record<BriefTopic, string> = {
  audience_goal: 'Audience & goal', pages: 'Pages', features: 'Features', content: 'Content & assets',
  deadline: 'Deadline', done: 'Definition of done', budget: 'Budget', revisions: 'Revisions',
}

const draftStorageKey = 'briefready-draft-v1'
type SavedDraft = {
  sampleIndex: number | 'custom'
  request: string
  items: BriefItem[]
  analyzedText: string | null
  briefText: string
  editedItemIds: string[]
  briefEdited: boolean
  hasUserEdits: boolean
  saved: boolean
}

function readSavedDraft(): Partial<SavedDraft> | null {
  try {
    const raw = localStorage.getItem(draftStorageKey)
    if (!raw) return null
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== 'object') return null
    const draft = value as Partial<SavedDraft>
    return typeof draft.request === 'string' && Array.isArray(draft.items) ? draft : null
  } catch {
    return null
  }
}

function buildBrief(sourceText: string, items: BriefItem[]): string {
  const active = items.filter(item => item.status !== 'rejected')
  const confirmed = active.filter(item => item.label === 'confirmed')
  const unclear = active.filter(item => item.label === 'unclear')
  const missing = active.filter(item => item.label === 'missing')
  const deliverables = confirmed.filter(item => item.topic === 'pages' || item.topic === 'features')
  const bullets = (entries: BriefItem[], render: (item: BriefItem) => string) => entries.length ? entries.map(item => `- ${render(item)}`).join('\n') : '- None identified'
  return [
    '# Project brief',
    '',
    '## Original request',
    sourceText,
    '',
    '## Confirmed requirements',
    bullets(confirmed, item => `${fieldLabels[item.topic]}: ${item.text}`),
    '',
    '## Unclear points',
    bullets(unclear, item => `${fieldLabels[item.topic]}: ${item.text}${item.question ? ` — Question: ${item.question}` : ''}`),
    '',
    '## Missing decisions',
    bullets(missing, item => `${fieldLabels[item.topic]}: ${item.question || item.text}`),
    '',
    '## Deliverables checklist',
    deliverables.length ? deliverables.map(item => `- [ ] ${item.topic === 'pages' ? 'Page' : 'Feature'}: ${item.text}`).join('\n') : '- No confirmed pages or features yet',
  ].join('\n')
}

function App() {
  const [initialDraft] = useState(readSavedDraft)
  const [sampleIndex, setSampleIndex] = useState<number | 'custom'>(initialDraft?.sampleIndex ?? 4)
  const [request, setRequest] = useState(initialDraft?.request ?? samples[4].request)
  const [items, setItems] = useState<BriefItem[]>(initialDraft?.items ?? [])
  const [analyzedText, setAnalyzedText] = useState<string | null>(initialDraft?.analyzedText ?? null)
  const [briefText, setBriefText] = useState(initialDraft?.briefText ?? '')
  const [briefEdited, setBriefEdited] = useState(initialDraft?.briefEdited ?? false)
  const [showAnalyzedText, setShowAnalyzedText] = useState(false)
  const [hasUserEdits, setHasUserEdits] = useState(initialDraft?.hasUserEdits ?? false)
  const [editedItemIds, setEditedItemIds] = useState<Set<string>>(() => new Set(initialDraft?.editedItemIds ?? []))
  const [showAllQuestions, setShowAllQuestions] = useState(false)
  const [questionsCopied, setQuestionsCopied] = useState(false)
  const [saved, setSaved] = useState(initialDraft?.saved ?? false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const groups = useMemo(() => ([
    { label: 'Confirmed' as const, key: 'confirmed' as const, items: items.filter(item => item.status !== 'rejected' && item.label === 'confirmed') },
    { label: 'Unclear' as const, key: 'unclear' as const, items: items.filter(item => item.status !== 'rejected' && item.label === 'unclear') },
    { label: 'Missing' as const, key: 'missing' as const, items: items.filter(item => item.status !== 'rejected' && item.label === 'missing') },
  ]), [items])
  const counts = { confirmed: groups[0].items.length, unclear: groups[1].items.length, missing: groups[2].items.length }
  const topicOrder: BriefTopic[] = ['pages', 'features', 'deadline', 'content', 'done', 'budget', 'revisions', 'audience_goal']
  const questions = useMemo(() => items
    .filter(item => item.status !== 'rejected' && (item.label === 'unclear' || item.label === 'missing') && item.question?.trim())
    .sort((a, b) => topicOrder.indexOf(a.topic) - topicOrder.indexOf(b.topic)), [items])
  const stale = resultsAreStale(request, analyzedText)

  useEffect(() => {
    try {
      const draft: SavedDraft = { sampleIndex, request, items, analyzedText, briefText, editedItemIds: [...editedItemIds], briefEdited, hasUserEdits, saved }
      localStorage.setItem(draftStorageKey, JSON.stringify(draft))
    } catch {
      // Storage can be unavailable or full; the in-memory draft remains usable.
    }
  }, [sampleIndex, request, items, analyzedText, briefText, editedItemIds, briefEdited, hasUserEdits, saved])

  async function analyze() {
    if (hasUserEdits && !window.confirm('This will replace your current brief and edits. Continue?')) return
    setError('')
    setSaved(false)
    if (!request.trim()) { setError('Paste a client request before analyzing.'); return }
    if (request.length > 5000) { setError('Please keep the request under 5000 characters.'); return }
    const sourceText = request
    setLoading(true)
    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sourceText }),
      })
      const result = await response.json() as { items?: BriefItem[]; error?: string }
      if (!response.ok || !result.items) throw new Error(result.error || 'Analysis failed. Please try again.')
      setItems(result.items)
      setAnalyzedText(sourceText)
      setBriefText(buildBrief(sourceText, result.items))
      setBriefEdited(false)
      setShowAnalyzedText(false)
      setHasUserEdits(false)
      setEditedItemIds(new Set())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Analysis failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }
  function selectSample(index: number) { setSampleIndex(index); setRequest(samples[index].request); setError(''); setSaved(false) }
  function handleRequestEdit(text: string) { setSampleIndex('custom'); setRequest(text); setSaved(false); setError('') }
  function updateItem(id: string, patch: Partial<BriefItem>) {
    setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item))
    if (Object.hasOwn(patch, 'text')) setEditedItemIds(current => new Set(current).add(id))
    setHasUserEdits(true)
    setSaved(false)
  }
  async function copyQuestions() {
    const text = questions.map(item => item.question?.trim()).filter(Boolean).join('\n')
    try { await navigator.clipboard.writeText(text); setQuestionsCopied(true); window.setTimeout(() => setQuestionsCopied(false), 1800) } catch { setError('Could not copy questions. Check clipboard permissions and try again.') }
  }
  async function copyBrief() {
    try { await navigator.clipboard.writeText(briefText) } catch { setError('Could not copy the brief. Check clipboard permissions and try again.') }
  }
  function clearAll() {
    if ((hasUserEdits || briefText) && !window.confirm('Clear the request, brief, and your edits? This cannot be undone.')) return
    setSampleIndex('custom')
    setRequest('')
    setItems([])
    setAnalyzedText(null)
    setBriefText('')
    setBriefEdited(false)
    setEditedItemIds(new Set())
    setHasUserEdits(false)
    setSaved(false)
    setShowAnalyzedText(false)
    setError('')
  }
  function exportBrief() {
    const content = ['PROJECT BRIEF', '', ...items.filter(item => item.status !== 'rejected').flatMap(item => [`${fieldLabels[item.topic]} · ${item.label.toUpperCase()} · ${item.status.toUpperCase()}`, item.text, item.quote && analyzedText?.includes(item.quote) ? `Source: “${item.quote}”` : '', item.question ? `Question: ${item.question}` : '', ''])].join('\n')
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain' })); link.download = 'briefready-project-brief.txt'; link.click(); URL.revokeObjectURL(link.href)
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#top" aria-label="BriefReady home"><span className="brand-mark"><FileText size={18} strokeWidth={2.2} /></span><span>brief<span className="brand-heavy">ready</span></span></a>
      <div className="top-note"><span className="privacy-dot" />Request text is sent to Gemini when analyzed</div>
      <button className="export-button" onClick={exportBrief}><ArrowDownToLine size={16} /> Export brief</button>
    </header>

    <main id="top">
      <section className="intro">
        <div className="eyebrow"><span /> THE CLARITY WORKSPACE</div>
        <h1>Good projects start<br className="desktop-break" /> with <span>a clear brief.</span></h1>
        <p>Paste what your client sent. We’ll sort what’s known, flag what’s fuzzy, and help you ask the right questions.</p>
      </section>

      <div className="workspace">
        <section className="panel source-panel" aria-labelledby="request-title">
          <div className="panel-heading">
            <div className="step-icon source-icon"><span>01</span></div>
            <div><div className="panel-kicker">START HERE</div><h2 id="request-title">The request</h2></div>
            <span className="panel-utility"><span className="live-dot" /> SOURCE TEXT</span>
          </div>
          <div className="sample-wrap">
            <label htmlFor="sample-select">Try a sample</label>
            <div className="select-wrap"><select id="sample-select" value={sampleIndex} onChange={event => { if (event.target.value !== 'custom') selectSample(Number(event.target.value)) }}>{samples.map((sample, i) => <option value={i} key={sample.name}>{sample.name} · {sample.level}</option>)}<option value="custom" disabled>Custom request</option></select><ChevronDown size={15} /></div>
          </div>
          <div className="textarea-wrap"><div className="textarea-label"><span>CLIENT MESSAGE</span><span>{request.length} / 5000 characters</span></div><textarea maxLength={5000} value={request} onChange={event => handleRequestEdit(event.target.value)} aria-label="Original client request" placeholder="Paste the client request here…" /><div className="textarea-foot"><span><LockKeyhole size={13} /> Sent only when you analyze</span><span>Paste or type a request</span></div></div>
          <button className="analyze-button" onClick={analyze} disabled={loading || !request.trim()}><>{loading ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={17} />}{loading ? 'Analyzing request…' : 'Analyse request'}<ArrowRight size={16} /></></button>
          <div className="source-hint"><CircleHelp size={14} /> Your text is sent to Gemini for analysis. Don’t include sensitive information.</div>
          {error && <div className="analysis-error" role="alert">{error}</div>}
        </section>

        <section className="panel review-panel" aria-labelledby="review-title">
          <div className="panel-heading review-heading">
            <div className="step-icon review-icon"><span>02</span></div>
            <div><div className="panel-kicker">MAKE IT YOURS</div><h2 id="review-title">Review the brief</h2></div>
            <button className="reset-button" title="Rebuild from source" onClick={analyze} disabled={loading}><RotateCcw size={15} /><span>Refresh</span></button>
          </div>
          <div className="summary-strip">
            <div className="summary-count"><strong>{readiness(items)}</strong></div><div className="summary-separator" />
            <div className="summary-pills"><span className="mini-count green"><i />{counts.confirmed} clear</span><span className="mini-count amber"><i />{counts.unclear} check</span><span className="mini-count gray"><i />{counts.missing} missing</span></div>
          </div>
          {stale && <div className="stale-notice" role="status"><span>The request has changed. These results are for the earlier text.</span><button onClick={() => setShowAnalyzedText(value => !value)}>{showAnalyzedText ? 'Hide text' : 'View that text'}</button>{showAnalyzedText && <pre>{analyzedText}</pre>}</div>}
          <section className="brief-editor" aria-labelledby="brief-editor-title"><div className="brief-editor-heading"><div><h3 id="brief-editor-title">Editable project brief</h3>{briefEdited && <span className="edited-label">Edited by you</span>}</div><div><button className="copy-questions" onClick={copyBrief} disabled={!briefText.trim()}><Clipboard size={14} />Copy brief</button><button className="clear-all" onClick={clearAll} disabled={!request && items.length === 0 && !briefText}><Trash2 size={14} />Clear all</button></div></div><textarea aria-label="Editable project brief" value={briefText} onChange={event => { setBriefText(event.target.value); setBriefEdited(true); setHasUserEdits(true); setSaved(false) }} placeholder="Analyze a request to generate an editable project brief…" rows={11} /></section>
          <div className="brief-list">{items.length ? groups.map(group => <section className={`item-group group-${group.key}`} key={group.key} aria-labelledby={`group-${group.key}`}><h3 id={`group-${group.key}`}><span className="group-marker" />{group.label}<span className="group-count">{group.items.length}</span></h3>{group.items.length ? group.items.map(item => <BriefCard key={item.id} item={item} sourceText={analyzedText} editedByUser={editedItemIds.has(item.id)} onChange={patch => updateItem(item.id, patch)} onAccept={() => updateItem(item.id, { status: 'accepted' })} onReject={() => updateItem(item.id, { status: 'rejected' })} />) : <p className="group-empty">No {group.label.toLowerCase()} items.</p>}</section>) : <div className="empty-review"><span><Sparkles size={17} /></span><strong>Your brief will take shape here</strong><p>Choose a sample or paste a request, then analyse it to get started.</p></div>}</div>
          {items.length > 0 && <button className="add-button" onClick={() => { const id = `custom-${Date.now()}`; setItems(current => [...current, { id, topic: 'features', label: 'missing', text: 'To be confirmed', quote: null, question: 'What else should be included?', status: 'proposed' }]); setHasUserEdits(true) }}><Plus size={15} /> Add a brief point</button>}
          {questions.length > 0 && <section className="questions-panel" aria-labelledby="questions-title"><div className="questions-heading"><div><div className="panel-kicker">NEXT STEPS</div><h3 id="questions-title">Questions to ask</h3></div><button className="copy-questions" onClick={copyQuestions}><Clipboard size={14} />{questionsCopied ? 'Copied' : 'Copy questions'}</button></div><ol>{(showAllQuestions ? questions : questions.slice(0, 5)).map(item => <li key={`${item.id}-question`}><span>{fieldLabels[item.topic]}</span><input aria-label={`Question for ${fieldLabels[item.topic]}`} value={item.question ?? ''} onChange={event => updateItem(item.id, { question: event.target.value })} /></li>)}</ol>{questions.length > 5 && <button className="show-questions" onClick={() => setShowAllQuestions(value => !value)}>{showAllQuestions ? 'Show top 5' : `Show all ${questions.length} questions`}</button>}</section>}
          <div className={`save-bar ${saved ? 'is-saved' : ''}`}><span className="save-indicator">{saved ? <Check size={15} /> : <span />}</span><span>{saved ? 'Brief marked ready for sharing' : 'Review each point, then mark the brief ready.'}</span><button onClick={() => setSaved(true)}>{saved ? 'Ready' : 'Mark ready'} <ArrowRight size={14} /></button></div>
        </section>
      </div>
      <footer><span>BRIEFREADY</span><span>Clarity before the kickoff.</span><span>NO ACCOUNTS · NO DATABASE</span></footer>
    </main>
  </div>
}

function BriefCard({ item, sourceText, editedByUser, onChange, onAccept, onReject }: { item: BriefItem; sourceText: string | null; editedByUser: boolean; onChange: (patch: Partial<BriefItem>) => void; onAccept: () => void; onReject: () => void }) {
  const label = fieldLabels[item.topic] ?? 'Additional point'
  const verifiedQuote = isExactQuote(item.quote, sourceText) ? item.quote : null
  const vagueWords = verifiedQuote ? flagVagueWords(verifiedQuote).map(flag => flag.word) : []
  return <article className={`brief-card state-${item.label}`}>
    <div className="card-top"><span className="card-topic">{label}</span><span className={`status-tag ${item.label}`}><i />{item.label === 'confirmed' ? 'CLEAR' : item.label === 'unclear' ? 'CHECK' : 'MISSING'}</span><select aria-label={`${label} status`} value={item.status} onChange={event => onChange({ status: event.target.value as BriefItem['status'] })}><option value="proposed">Proposed</option><option value="accepted">Accepted</option><option value="locked">Locked</option><option value="rejected">Rejected</option></select></div>
    <textarea className={`brief-text ${item.label === 'missing' ? 'placeholder-text' : ''}`} aria-label={`${label} brief text`} value={item.text} onChange={event => onChange({ text: event.target.value })} rows={Math.min(3, Math.max(1, Math.ceil(item.text.length / 64)))} />
    {editedByUser && <span className="edited-label">Edited by you</span>}
    {verifiedQuote && <div className="quote-box"><span className="quote-glyph">“</span><div><span className="quote-caption">FROM THE ANALYSED REQUEST</span><p>“{verifiedQuote}”</p>{vagueWords.length > 0 && <span className="vague-flag">Vague wording: {vagueWords.join(', ')}</span>}</div></div>}
    <div className="card-bottom"><span className="evidence-note">{verifiedQuote ? <><Check size={12} /> Quote verified against analysed text</> : <><CircleHelp size={12} /> {item.label === 'missing' ? 'No source detail found' : 'No verified quote in analysed text'}</>}</span><div className="card-actions"><button onClick={onAccept} disabled={item.status === 'accepted'} aria-label={`Accept ${label}`}><Check size={13} />Accept</button><button onClick={onReject} aria-label={`Reject ${label}`}><X size={13} />Reject</button></div></div>
  </article>
}

createRoot(document.getElementById('root')!).render(<App />)
