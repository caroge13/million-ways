import { useEffect, useState } from 'react'
import { REFERENCES, type ReferenceCountry } from '../data/benchmarks'
import type { Currency } from '../data/currency'

const format = (n: number, currency: 'USD' | 'CAD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

/** Published, age-group household medians. These are context, never personalized forecasts. */
export default function ReferencePanel({ currency = 'USD', age }: { currency?: Currency; age?: number }) {
  const [country, setCountry] = useState<ReferenceCountry>(currency === 'CAD' ? 'ca' : 'us')
  useEffect(() => setCountry(currency === 'CAD' ? 'ca' : 'us'), [currency])
  const source = REFERENCES[country]
  const group = source.ageMedians.find(entry => age !== undefined && age >= entry.minAge && age <= entry.maxAge)
  return <section className="reference-content" aria-label="Published household net-worth surveys">
    <h2>What does wealth look like for people your age?</h2>
    <p className="body-note">These are actual survey results for families and people living independently. They're useful context—not predictions of where you'll end up.</p>
    <div className="reference-switch" role="group" aria-label="Country for wealth survey">
      <button type="button" onClick={() => setCountry('us')} aria-pressed={country === 'us'}>United States</button>
      <button type="button" onClick={() => setCountry('ca')} aria-pressed={country === 'ca'}>Canada</button>
    </div>
    <div className="reference-figure">
      <span className="technical-label">MEDIAN HOUSEHOLD NET WORTH · {group?.label.toUpperCase() ?? 'UNDER 35'} · {source.year}</span>
      <strong className="hero-number">{format(group?.median ?? source.under35, source.currency)}</strong>
      <span className="fine-print">{group ? `For family units where the ${country === 'ca' ? 'main income earner' : 'reference person'} is ${group.label.toLowerCase()}.` : source.under35Description}</span>
    </div>
    <div className="reference-comparison"><span>Median net worth · all ages</span><strong>{format(source.overall, source.currency)}</strong></div>
    <details className="reference-age-details">
      <summary>See all age groups</summary>
      <div className="age-reference-list">
        {source.ageMedians.map(row => <div key={row.label} className={row === group ? 'age-reference-current' : ''}>
          <span>{row.label}{row === group ? ' · your age group' : ''}</span><strong>{format(row.median, source.currency)}</strong>
        </div>)}
      </div>
    </details>
    <a className="source-link" href={source.sourceUrl} target="_blank" rel="noopener noreferrer">Source: {source.sourceName} <span aria-hidden="true">↗</span></a>
    <p className="method-footnote">These are <strong>median family-unit net worth</strong> figures, not typical individual investment balances. They include cash, investments, property, and debts. They aren't directly comparable to a single person's net worth, and the U.S. and Canadian surveys use different populations, years, and currencies. We're not using these survey medians to forecast your future.</p>
  </section>
}
