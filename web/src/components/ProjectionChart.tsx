import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { animate, motion, useReducedMotion } from 'motion/react'
import { TARGET_AMOUNT, type ProjectionResult } from '../data/projection'
import { formatMoney, currencySymbol, type Currency } from '../data/currency'

const HORIZON = 40
const W = 640
const H = 240
const PAD = { top: 17, right: 18, bottom: 28, left: 56 }
const INNER_W = W - PAD.left - PAD.right
const INNER_H = H - PAD.top - PAD.bottom

type Point = readonly [number, number]
const toPath = (points: readonly Point[]) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)}`).join(' ')

/** Draw once, then smoothly interpolate the y coordinates as assumptions change. */
function LivingLine({ points, color, width, dashed = false }: {
  points: readonly Point[]
  color: string
  width: number
  dashed?: boolean
}) {
  const reduceMotion = Boolean(useReducedMotion())
  const [visible, setVisible] = useState<readonly Point[]>(points)
  const latest = useRef<readonly Point[]>(points)
  const nextPoints = useMemo(() => points, [points])

  useEffect(() => {
    const previous = latest.current
    if (reduceMotion || previous.length !== nextPoints.length) {
      latest.current = nextPoints
      setVisible(nextPoints)
      return
    }
    const controls = animate(0, 1, {
      duration: .64,
      ease: [0.18, 0.7, 0.22, 1],
      onUpdate: t => {
        const blended = nextPoints.map((to, i) => [to[0], previous[i][1] + (to[1] - previous[i][1]) * t] as Point)
        latest.current = blended
        setVisible(blended)
      },
      onComplete: () => { latest.current = nextPoints; setVisible(nextPoints) },
    })
    return () => controls.stop()
  }, [nextPoints, reduceMotion])

  return <motion.path
    d={toPath(visible)}
    fill="none"
    stroke={color}
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeDasharray={dashed ? '7 5' : undefined}
    initial={reduceMotion ? false : dashed ? { opacity: 0 } : { pathLength: 0, opacity: .3 }}
    animate={dashed ? { opacity: 1 } : { pathLength: 1, opacity: 1 }}
    transition={{ duration: reduceMotion ? 0 : 1.05, ease: [.22, 1, .36, 1] }}
    vectorEffect="non-scaling-stroke"
  />
}

/**
 * Actual investment projections, not ML forecasts. The baseline and what-if
 * series deliberately share a single scale and are accessible without hover.
 */
export default function ProjectionChart({ baseline, scenario, currency, overview = false }: {
  baseline: ProjectionResult | null
  scenario: ProjectionResult | null
  currency: Currency
  overview?: boolean
}) {
  const reduceMotion = Boolean(useReducedMotion())
  const [inspectYear, setInspectYear] = useState<number | null>(null)
  const chart = useRef<SVGSVGElement>(null)

  const baseBalances = baseline?.series.filter(p => p.year <= HORIZON).map(p => p.balance) ?? []
  const whatIfBalances = scenario?.series.filter(p => p.year <= HORIZON).map(p => p.balance) ?? []
  const maxBalance = Math.max(TARGET_AMOUNT, ...baseBalances, ...whatIfBalances)
  const maxY = Math.max(TARGET_AMOUNT, Math.ceil(maxBalance / 500_000) * 500_000)
  const x = (year: number) => PAD.left + year / HORIZON * INNER_W
  const y = (balance: number) => PAD.top + (1 - balance / maxY) * INNER_H

  const baselinePoints = useMemo<readonly Point[]>(() => baseBalances.map((balance, year) => [x(year), y(balance)]), [baseline, maxY]) // eslint-disable-line react-hooks/exhaustive-deps
  const scenarioPoints = useMemo<readonly Point[]>(() => whatIfBalances.map((balance, year) => [x(year), y(balance)]), [scenario, maxY]) // eslint-disable-line react-hooks/exhaustive-deps
  const pathsOverlap = Boolean(baseline && scenario && baseline.series.every((point, index) => Math.abs(point.balance - scenario.series[index].balance) < .01))
  const differenceAt40 = baseline && scenario ? scenario.valueAt40Years - baseline.valueAt40Years : null

  if (!baseline && !scenario) return <div className="chart-empty">Enter an invested balance (0 is fine) to see a projection.</div>

  const clampYear = (n: number) => Math.min(HORIZON, Math.max(0, Math.round(n)))
  const updatePointer = (event: PointerEvent<SVGSVGElement>) => {
    const rect = chart.current?.getBoundingClientRect()
    if (!rect) return
    const svgX = (event.clientX - rect.left) * W / rect.width
    setInspectYear(clampYear((svgX - PAD.left) / INNER_W * HORIZON))
  }
  const keyboardInspect = (event: KeyboardEvent<SVGSVGElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      setInspectYear(year => clampYear((year ?? 0) + (event.key === 'ArrowRight' ? 1 : -1)))
    }
    if (event.key === 'Escape') setInspectYear(null)
  }

  const inspectedBase = inspectYear === null ? null : baseline?.series[inspectYear]?.balance ?? null
  const inspectedWhatIf = inspectYear === null ? null : scenario?.series[inspectYear]?.balance ?? null
  const milestoneMonths = (scenario ?? baseline)?.monthsToTarget ?? null
  const milestoneYear = milestoneMonths !== null && milestoneMonths <= HORIZON * 12 ? milestoneMonths / 12 : null

  return <div className="projection-figure projection-figure--living">
    <div className="chart-legend">
      {overview ? <span><i className="legend-scenario"/> Your investment path</span> : <><span><i className="legend-base"/> Starting path</span><span><i className="legend-scenario"/> With changes</span></>}
      <small>40 years · {currency}</small>
    </div>
    <svg
      ref={chart}
      viewBox={`0 0 ${W} ${H}`}
      role="group"
      aria-label="Investment projection over 40 years. Use the left and right arrow keys to inspect each year. The lines are illustrations using your assumptions, not forecasts."
      tabIndex={0}
      onPointerMove={updatePointer}
      onPointerLeave={() => setInspectYear(null)}
      onKeyDown={keyboardInspect}
      preserveAspectRatio="xMidYMid meet"
    >
      {[0, .25, .5, .75, 1].map(t => <g key={t}>
        <line x1={PAD.left} x2={W-PAD.right} y1={y(t*maxY)} y2={y(t*maxY)} stroke="currentColor" strokeOpacity=".11" strokeDasharray="2 7" />
        <text x={PAD.left-10} y={y(t*maxY)+4} textAnchor="end" fontSize="11" fill="currentColor" opacity=".73">{currencySymbol(currency)}{(t*maxY/1e6).toFixed(t*maxY%1e6===0 ? 0 : 2)}m</text>
      </g>)}
      {[0,10,20,30,40].map(year => <text key={year} x={x(year)} y={H-8} textAnchor="middle" fontSize="11" fill="currentColor" opacity=".73">{year}y</text>)}
      <line x1={PAD.left} x2={W-PAD.right} y1={y(TARGET_AMOUNT)} y2={y(TARGET_AMOUNT)} stroke="var(--secondary)" strokeOpacity=".65" strokeDasharray="4 6" />
      <text x={W-PAD.right-2} y={y(TARGET_AMOUNT)-8} textAnchor="end" fontSize="11" fill="var(--secondary)">{currencySymbol(currency)}1M milestone</text>
      {baseline && <LivingLine points={baselinePoints} color={overview ? 'var(--signal)' : 'var(--muted)'} width={overview ? 3 : 2.2} dashed={!overview} />}
      {scenario && <LivingLine points={scenarioPoints} color="var(--signal)" width={3.3} />}
      {milestoneYear !== null && <motion.circle
        cx={x(milestoneYear)} cy={y(TARGET_AMOUNT)} r={4.5}
        fill="var(--signal)" stroke="var(--bg)" strokeWidth={2}
        initial={reduceMotion ? false : { scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ delay: reduceMotion ? 0 : .75, duration: reduceMotion ? 0 : .35 }}
      />}
      {inspectYear !== null && <g className="chart-inspection-guides" aria-hidden="true">
        <line x1={x(inspectYear)} x2={x(inspectYear)} y1={PAD.top} y2={H-PAD.bottom} stroke="var(--signal)" strokeOpacity=".35" strokeDasharray="3 5" />
        {inspectedBase !== null && <circle cx={x(inspectYear)} cy={y(inspectedBase)} r={3.5} fill={overview ? 'var(--signal)' : 'var(--muted)'} stroke="var(--bg)" strokeWidth={2} />}
        {inspectedWhatIf !== null && <circle cx={x(inspectYear)} cy={y(inspectedWhatIf)} r={4} fill="var(--signal)" stroke="var(--bg)" strokeWidth={2} />}
      </g>}
    </svg>
    <div className="chart-inspection-readout" aria-live="off">
      {inspectYear === null
        ? <span>Move over the line or use ← → to inspect a year.</span>
        : <span>Year {inspectYear} {inspectedBase !== null && <>· Starting: <strong>{formatMoney(inspectedBase, currency)}</strong></>}{inspectedWhatIf !== null && <> · With changes: <strong>{formatMoney(inspectedWhatIf, currency)}</strong></>}</span>}
    </div>
    {!overview && pathsOverlap && <p className="chart-caveat" role="status"><strong>The paths currently overlap.</strong> Change your monthly investment, starting balance, or assumed return to see a different route.</p>}
    {!overview && !pathsOverlap && differenceAt40 !== null && <p className="chart-caveat" role="status"><strong>Difference after 40 years:</strong> {differenceAt40 >= 0 ? '+' : '−'}{formatMoney(Math.abs(differenceAt40), currency)} compared with your starting path.</p>}
    {!overview && <p className="chart-caveat">{formatMoney(scenario?.valueAt40Years ?? baseline?.valueAt40Years ?? 0, currency)} after 40 years if the assumptions hold.</p>}
  </div>
}
