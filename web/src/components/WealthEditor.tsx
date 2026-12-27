import { useState, type ChangeEvent } from 'react'
import { currencySymbol, formatMoney, type Currency } from '../data/currency'
import {
  parseWealthDraft, type WealthDraft,
  type WealthSnapshot, type WealthAssumptions,
} from '../data/netWorth'

const FIELDS: readonly { key: keyof WealthDraft; title: string; help: string }[] = [
  { key: 'cash', title: 'Cash and savings', help: 'Money not already counted in investments.' },
  { key: 'homeValue', title: 'Value of property you own', help: 'Current estimated market value; enter 0 if you rent.' },
  { key: 'mortgage', title: 'Mortgage still owed', help: 'The amount you owe, not your monthly payment.' },
  { key: 'otherAssets', title: 'Other assets', help: 'Vehicle or business value, excluding investments and property above.' },
  { key: 'otherDebts', title: 'Other debts', help: 'Student, car, credit card, or other loans—excluding your mortgage.' },
]

export default function WealthEditor({ draft, setDraft, assumptions, setAssumptions, currency, alreadyInvested, investedBalanceMissing, onSave, onCancel }: {  draft: WealthDraft
  setDraft: (update: (prev: WealthDraft) => WealthDraft) => void
  assumptions: WealthAssumptions
  setAssumptions: (update: (prev: WealthAssumptions) => WealthAssumptions) => void
  currency: Currency
  alreadyInvested: number
  investedBalanceMissing: boolean
  onSave: (snapshot: WealthSnapshot) => void
  onCancel: () => void
}) {
  const [attempted, setAttempted] = useState(false)
  const parsed = parseWealthDraft(draft)
  const handleSave = () => {
    if (!parsed) { setAttempted(true); return }
    onSave(parsed)
  }
  const formatRaw = (value: string) => value.replace(/,/g, '')
  const changeDraft = (key: keyof WealthDraft, event: ChangeEvent<HTMLInputElement>) => {
    const raw = formatRaw(event.target.value)
    if (!/^\d*\.?\d*$/.test(raw)) return
    setDraft(prev => ({ ...prev, [key]: raw }))
  }
  const changeAssumption = (key: keyof WealthAssumptions, raw: string, min: number, max: number) => {
    if (raw === '') { setAssumptions(prev => ({ ...prev, [key]: 0 })); return }
    const value = Number(raw)
    if (Number.isFinite(value) && value >= min && value <= max) setAssumptions(prev => ({ ...prev, [key]: value }))
  }
  return <section className="wealth-editor" aria-label="Add your assets and debts">
    <h3>What do you own—and what do you owe?</h3>
    <p className="body-note">Add a few amounts to see your net worth. Blank fields count as zero, so fill in anything you own or owe that matters. Don't count the same money twice.</p>
    <p className="body-note">Already counted from your assessment: <strong>{formatMoney(alreadyInvested, currency)} invested</strong>{investedBalanceMissing ? ' (assumed $0 because you skipped that question)' : ''}. To correct that amount, use <strong>Edit my answers</strong> beside the blueprint.</p>
    <div className="wealth-rows">
      {FIELDS.map(field => <label className="wealth-row" key={field.key}>
        <span><strong>{field.title}</strong><small>{field.help}</small></span>
        <span className="wealth-entry"><span>{currencySymbol(currency)}</span>
          <input type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={draft[field.key]}
            onChange={event => changeDraft(field.key, event)} aria-label={`${field.title}, ${currency}`}/>
        </span>
      </label>)}
    </div>
    {attempted && !parsed && <p className="wealth-error" role="alert">Please use positive amounts or zero; leave a field empty if it doesn't apply.</p>}
    <details className="wealth-extra">
      <summary>Adjust how your net worth might change</summary>
      <p className="body-note">These start at zero. Enter extra cash saved each month (separate from investment contributions), and only loan principal repaid—not interest or the whole monthly payment. These additions should fit your budget.</p>
      <div className="wealth-rows">
        {([
          ['monthlyCashSaving','Additional cash saved each month', 0, 100000, currencySymbol(currency)],
          ['monthlyMortgagePrincipal','Mortgage principal paid down monthly', 0, 100000, currencySymbol(currency)],
          ['monthlyOtherDebtPrincipal','Other debt principal paid down monthly', 0, 100000, currencySymbol(currency)],
          ['homeAnnualGrowthPercent','Yearly change in property value', -20, 20, '%'],
        ] as const).map(([key, label, min, max, unit]) => <label className="wealth-row" key={key}>
          <span><strong>{label}</strong></span>
          <span className="wealth-entry"><span>{unit}</span>
            <input type="number" inputMode="decimal" min={min} max={max} step={key === 'homeAnnualGrowthPercent' ? .5 : 100}
              value={assumptions[key]} onChange={event => changeAssumption(key, event.target.value, min, max)} aria-label={label}/>
          </span>
        </label>)}
      </div>
    </details>
    <p className="wealth-fine">This is a what-if calculation, not a forecast. It excludes taxes, fees, new borrowing, inflation, interest charges and market swings. These amounts stay in your browser and aren't sent to the optional ML model.</p>
    <div className="wealth-actions">
      <button type="button" className="primary-action" onClick={handleSave}>Show my net-worth path →</button>
      <button type="button" className="quiet-action" onClick={onCancel}>Not now</button>
    </div>
  </section>
}
