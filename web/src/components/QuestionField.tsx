import { useId, useState } from 'react'
import { SKIPPED, validateAnswer, type Question } from '../data/assessment'
import type { Currency } from '../data/currency'

type Props = {
  question: Question
  value: string | undefined
  error: string | null
  onChange: (answer: string) => void
  currency: Currency
}

const cleanInput = (text: string) => text.replace(/[,$%\s]/g, '').replace(/[^0-9.\-]/g, '')
const formatted = (raw: string) => {
  if (!raw || raw === '-' || raw === '.' || raw === '-.') return raw
  const num = Number(raw)
  return Number.isFinite(num) ? new Intl.NumberFormat('en-US', { maximumFractionDigits: 5 }).format(num) : raw
}

export default function QuestionField({ question, value, error, onChange, currency }: Props) {
  const [touched, setTouched] = useState(false)
  const [focused, setFocused] = useState(false)
  const id = useId()
  const issue = error || (touched ? validateAnswer(question, value) : null)
  const errorId = `${id}-error`
  const unit = question.unit?.includes('USD') ? currency : question.unit?.includes('%') ? '%' : question.unit ?? ''
  if (question.kind === 'choice') {
    return <div className="answer-group" role="group" aria-label={question.title}>
      {question.choices?.map((choice, index) => <button key={choice.value} type="button" data-choice-value={choice.value} aria-pressed={value === choice.value}
        className={`answer-option ${value === choice.value ? 'is-active' : ''}`} aria-keyshortcuts={String(index+1)}
        onClick={() => { onChange(choice.value); setTouched(true) }}>
        <span className="choice-indicator" aria-hidden="true">{index + 1}</span><span className="answer-option-label">{choice.label}</span>
      </button>)}
      {issue && <p id={errorId} className="form-error" role="alert">{issue}</p>}
    </div>
  }
  return <div className="numeric-group">
    <label className="field-label" htmlFor={id}>Your answer <span>{question.unit?.replaceAll('USD', currency)}</span></label>
    <div className={`numeric-shell ${issue ? 'invalid' : ''}`}>
      {question.unit?.includes('USD') && <span className="input-prefix">{currency === 'CAD' ? 'C$' : 'US$'}</span>}
      <input id={id} type="text" enterKeyHint="next" inputMode="decimal" autoComplete="off" spellCheck={false} placeholder={question.placeholder}
        aria-invalid={Boolean(issue)} aria-describedby={issue ? errorId : undefined}
        value={value === SKIPPED ? '' : focused ? (value ?? '') : formatted(value ?? '')}
        onFocus={() => setFocused(true)} onBlur={() => { setTouched(true); setFocused(false) }}
        onChange={e => { onChange(cleanInput(e.currentTarget.value)); setTouched(true) }} />
      <span className="input-unit">{unit}</span>
    </div>
    {issue && <p id={errorId} className="form-error" role="alert">{issue}</p>}
    {question.note && <p className="field-aside">{question.note}</p>}
    {!question.required && <button type="button" className="quiet-link" onClick={() => { onChange(SKIPPED); setTouched(true) }}>{value === SKIPPED ? 'Skipped · change answer' : 'I don’t know · skip'}</button>}
  </div>
}
