import { TARGET_AMOUNT, type ProjectionResult } from '../data/projection'
import { formatMoney, currencySymbol, type Currency } from '../data/currency'

/** SVG chart with baseline and scenario using the same scales. */
export default function ProjectionChart({ baseline, scenario, currency, overview = false }: { baseline: ProjectionResult | null; scenario: ProjectionResult | null; currency: Currency; overview?: boolean }) {
  if (!baseline && !scenario) return <div className="chart-empty">Enter an invested balance (0 is fine) to see a projection.</div>
  const horizon = 40
  const width = 640; const height = 240
  const pad = { top: 17, right: 18, bottom: 28, left: 53 }
  const iw = width - pad.left - pad.right, ih = height - pad.top - pad.bottom
  const baselineBalances = baseline?.series.filter(p => p.year <= horizon).map(p => p.balance) ?? []
  const scenarioBalances = scenario?.series.filter(p => p.year <= horizon).map(p => p.balance) ?? []
  const maxBalance = Math.max(TARGET_AMOUNT, ...baselineBalances, ...scenarioBalances)
  const maxY = Math.ceil(maxBalance / 250_000) * 250_000
  const x = (year: number) => pad.left + year / horizon * iw
  const y = (balance: number) => pad.top + (1 - balance / maxY) * ih
  const d = (result: ProjectionResult | null) => result?.series.filter(p => p.year <= horizon).map((p, i) => `${i ? 'L' : 'M'}${x(p.year).toFixed(1)},${y(p.balance).toFixed(1)}`).join(' ') ?? ''
  const pathsOverlap = !!(baseline && scenario && baseline.series.every((point, index) => Math.abs(point.balance - scenario.series[index].balance) < 0.01))
  const differenceAt40 = baseline && scenario ? scenario.valueAt40Years - baseline.valueAt40Years : null

  return <div className="projection-figure">
    <div className="chart-legend">{overview ? <span><i className="legend-scenario" /> Your investment path</span> : <><span><i className="legend-base" /> Starting path</span><span><i className="legend-scenario" /> What-if path</span></>}<small>40 years · {currency}</small></div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Line chart comparing baseline and what-if invested balances over 40 years, using hypothetical constant annual growth assumptions" preserveAspectRatio="xMidYMid meet">
      {[0, .25, .5, .75, 1].map(t => <g key={t}><line x1={pad.left} x2={width - pad.right} y1={y(t * maxY)} y2={y(t * maxY)} stroke="currentColor" strokeOpacity=".13" strokeDasharray="3 6"/><text x={pad.left-9} y={y(t*maxY)+4} textAnchor="end" fontSize="11" fill="currentColor" opacity=".55">{currencySymbol(currency)}{(t*maxY/1e6).toFixed(t*maxY%1e6===0 ? 0 : 2)}m</text></g>)}
      {[0, 10, 20, 30, 40].map(year => <text key={year} x={x(year)} y={height-8} textAnchor="middle" fontSize="11" fill="currentColor" opacity=".55">{year}y</text>)}
      <line x1={pad.left} x2={width-pad.right} y1={y(TARGET_AMOUNT)} y2={y(TARGET_AMOUNT)} stroke="var(--secondary)" strokeOpacity=".75" strokeDasharray="5 5"/>
      <text x={width-pad.right-3} y={y(TARGET_AMOUNT)-7} textAnchor="end" fontSize="11" fill="var(--secondary)">{currencySymbol(currency)}1M</text>
      {baseline && <path d={d(baseline)} fill="none" stroke={overview ? 'var(--signal)' : 'var(--muted)'} strokeWidth={overview ? '3.1' : '2.4'} strokeDasharray={overview ? undefined : '7 5'} strokeLinecap="round" strokeLinejoin="round"/>}
      {scenario && <path d={d(scenario)} fill="none" stroke="var(--signal)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>}
    </svg>
    {!overview && pathsOverlap && <p className="chart-caveat" role="status"><strong>The two paths currently overlap.</strong> Change monthly investment, current invested balance, or assumed annual return to move the what-if line. Income and savings rate affect the simulated-profile comparison, not this chart.</p>}
    {!overview && !pathsOverlap && differenceAt40 !== null && <p className="chart-caveat" role="status"><strong>What-if difference at year 40:</strong> {differenceAt40 >= 0 ? '+' : '−'}{formatMoney(Math.abs(differenceAt40), currency)} versus your starting path.</p>}
    {!overview && <p className="chart-caveat">{formatMoney(scenario?.valueAt40Years ?? baseline?.valueAt40Years ?? 0, currency)} at year 40 if these assumptions hold.</p>}
  </div>
}
