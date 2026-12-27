import { useEffect, useState } from 'react'
import { REFERENCES, type ReferenceCountry } from '../data/benchmarks'
import type { Currency } from '../data/currency'

const format = (n: number, currency: 'USD' | 'CAD') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

export default function ReferencePanel({ currency = 'USD' }: { currency?: Currency }) {
  const [country, setCountry] = useState<ReferenceCountry>(currency === 'CAD' ? 'ca' : 'us')
  useEffect(() => setCountry(currency === 'CAD' ? 'ca' : 'us'), [currency])
  const source = REFERENCES[country]
  return <section className="reference-content" aria-label="Real world household wealth surveys">
    <h2>What do real financial surveys show?</h2>
    <p className="body-note">Explore wealth figures from real families in the U.S. and Canada. These surveys count assets and debts, not just investments.</p>
    <div className="reference-switch" role="group" aria-label="Reference country">
      <button type="button" onClick={() => setCountry('us')} aria-pressed={country === 'us'}>United States</button>
      <button type="button" onClick={() => setCountry('ca')} aria-pressed={country === 'ca'}>Canada</button>
    </div>
    <div className="reference-figure"><span className="technical-label">MEDIAN NET WORTH · UNDER 35 · {source.year}</span><strong className="hero-number">{format(source.under35, source.currency)}</strong><span className="fine-print">{source.under35Description}</span></div>
    <div className="reference-comparison"><span>All ages, median net worth</span><strong>{format(source.overall, source.currency)}</strong></div>
    <p className="body-note">{source.detail}</p>
    <a className="source-link" href={source.sourceUrl} target="_blank" rel="noopener noreferrer">Read the {source.sourceName} report <span aria-hidden="true">↗</span></a>
    <div className="method-footnote"><strong>Important context.</strong> These are family-unit net-worth statistics, including housing and debts—not individual investment balances. U.S. and Canadian surveys use different definitions, years and currencies. The figures are not directly comparable, nor are they personalized targets.</div>
  </section>
}
