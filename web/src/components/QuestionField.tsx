import { useId } from 'react'
import type { Question } from '../data/assessment'
import { SKIPPED } from '../data/assessment'

type Props = {
  question: Question
  value: string | undefined
  error?: string | null
  onChange: (value: string) => void
}

export default function QuestionField({ question, value, error, onChange }: Props) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  if (question.kind === 'choice') {
    return <>
      <div className="options" role="radiogroup" aria-label={question.title}>
        {question.choices?.map((choice, index) => <button
          key={choice.value}
          type="button"
          className={`option ${value === choice.value ? 'selected' : ''}`}
          role="radio"
          aria-checked={value === choice.value}
          onClick={() => onChange(choice.value)}
        ><span className="option-index">{String.fromCharCode(65 + index)}</span><span>{choice.label}</span><span className="option-tick" aria-hidden="true">{value === choice.value ? '✓' : ''}</span></button>)}
      </div>
      {error && <p className="input-error" role="alert">{error}</p>}
    </>
  }
  return <div className="number-field-wrap">
    <label className="number-field-label" htmlFor={inputId}>YOUR ANSWER <span>{question.unit}</span></label>
    <input
      id={inputId}
      className={`number-field ${error ? 'has-error' : ''}`}
      type="number"
      inputMode="decimal"
      min={question.min}
      max={question.max}
      step={question.step ?? 'any'}
      value={value === SKIPPED ? '' : (value ?? '')}
      placeholder={question.placeholder}
      onChange={event => onChange(event.target.value)}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? errorId : undefined}
    />
    {error && <p id={errorId} className="input-error" role="alert">{error}</p>}
    {question.note && <p className="field-note">{question.note}</p>}
    {!question.required && <button type="button" className="skip-field" onClick={() => onChange(SKIPPED)}>{value === SKIPPED ? '✓ Skipped — you can go back and edit' : 'I don’t know / Skip this question'}</button>}
  </div>
}
