import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Blueprint from './components/Blueprint'
import QuestionField from './components/QuestionField'
import ProjectionChart from './components/ProjectionChart'
import ReferencePanel from './components/ReferencePanel'
import { MODULES, type ModuleId } from './data/modules'
import {
  QUESTIONS, TOTAL_QUESTIONS, completedModuleCount, displayAnswer, getRangeNotices,
  isComplete, toM1Inputs, toProjectionSeed, validateAnswer, type Answers, type QuestionId,
} from './data/assessment'
import { requestPatternAnalysis, type ModelResponse, type ModelInputs } from './data/modelApi'
import { calculateProjection, DEFAULT_RETURN_PERCENT, formatTargetTime, type Scenario } from './data/projection'
import { convertedEntry, convertAmount, formatMoney, moneyQuestionIds, requestExchangeRate, type Currency, type ExchangeRate } from './data/currency'

type Mode = 'build' | 'explore'
type ResultView = 'journey' | 'reference'
type Status = 'idle' | 'loading' | 'ready' | 'error'
type ScenarioKey = keyof Scenario

const makeScenario = (answers: Answers, currency: Currency, usdToCad: number): Scenario => {
  const ml = toM1Inputs(answers, currency, usdToCad)
  const projection = toProjectionSeed(answers)
  return {
    annualIncome: Number(answers.total_annual_income) || 0,
    savingsRatePercent: (ml?.savings_rate ?? 0) * 100,
    monthlyInvestment: projection.monthly_investment ?? 0,
    startingBalance: projection.starting_invested_balance ?? 0,
    annualReturnPercent: DEFAULT_RETURN_PERCENT,
  }
}

const scenarioToModel = (baseline: ModelInputs, scenario: Scenario): ModelInputs => ({
  age: baseline.age,
  total_annual_income: scenario.annualIncome,
  savings_rate: scenario.savingsRatePercent / 100,
  monthly_investment_amount: scenario.monthlyInvestment,
})

function useSmallScreen() {
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px)').matches)
  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)')
    const update = () => setSmall(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return small
}

function ControlledNumber({ id, label, value, min, max, step, suffix, hint, onChange }: {
  id: string; label: string; value: number | null; min: number; max: number; step: number; suffix: string; hint: string;
  onChange: (n: number | null) => void
}) {
  // Keep a local draft so people can clear the field or type 7.5 without the
  // calculator repeatedly replacing an unfinished entry.
  const [draft, setDraft] = useState(value === null ? '' : String(value))
  useEffect(() => setDraft(value === null ? '' : String(value)), [value])
  const commit = (raw: string) => {
    const parsed = Number(raw)
    if (raw.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(value === null ? '' : String(value))
      return
    }
    const result = Math.max(min, Math.min(max, parsed))
    setDraft(String(result)); onChange(result)
  }
  const nudge = (direction: -1 | 1) => {
    const base = value ?? 0
    const next = Math.round((base + direction * step) * 10000) / 10000
    commit(String(next))
  }
  return <div className="control-row">
    <label className="control-heading" htmlFor={id}>{label}<small>{hint}</small></label>
    <div className="control-stepper">
      <button type="button" aria-label={`Decrease ${label}`} disabled={value !== null && value <= min} onClick={() => nudge(-1)}>−</button>
      <span className="control-input"><input id={id} type="text" inputMode="decimal" autoComplete="off" aria-label={`${label} in ${suffix}`}
        value={draft}
        onChange={event => {
          const raw = event.currentTarget.value.replace(/,/g, '')
          if (!/^-?\d*\.?\d*$/.test(raw)) return
          setDraft(raw)
          if (raw === '' || raw === '-' || raw.endsWith('.')) return
          const parsed = Number(raw)
          if (Number.isFinite(parsed) && parsed >= min && parsed <= max) onChange(parsed)
        }} onBlur={() => commit(draft)}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }} /><span>{suffix}</span></span>
      <button type="button" aria-label={`Increase ${label}`} disabled={value !== null && value >= max} onClick={() => nudge(1)}>+</button>
    </div>
  </div>
}

export default function App() {
  const [mode, setMode] = useState<Mode>('build')
  const [currency, setCurrency] = useState<Currency>('USD')
  const [fxRate, setFxRate] = useState<ExchangeRate | null>(null)
  const [fxError, setFxError] = useState(false)
  const [transitioning, setTransitioning] = useState(false)
  const [showOtherFactors, setShowOtherFactors] = useState(false)
  const [visitedResults, setVisitedResults] = useState(false)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const transitionTimerRef = useRef<number | null>(null)
  const [view, setView] = useState<ResultView>('journey')
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const [selectedId, setSelectedId] = useState<ModuleId>('investing')
  const [showValidation, setShowValidation] = useState(false)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [modelStatus, setModelStatus] = useState<Status>('idle')
  const [modelResult, setModelResult] = useState<ModelResponse | null>(null)
  const [modelError, setModelError] = useState('')
  const reducedMotion = useReducedMotion()
  const smallScreen = useSmallScreen()
  const usdToCad = fxRate?.usd_to_cad ?? 1
  useEffect(() => {
    const controller = new AbortController()
    requestExchangeRate(controller.signal).then(rate => {
      if (!controller.signal.aborted) { setFxRate(rate); setFxError(false) }
    }).catch(() => { if (!controller.signal.aborted) setFxError(true) })
    return () => controller.abort()
  }, [])
  useEffect(() => () => { if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current) }, [])
  const setMoneyCurrency = (next: Currency) => {
    if (next === currency) return
    if (!fxRate) return // CAD can only be enabled after an authoritative rate arrives
    const prior = currency
    setAnswers(old => {
      const updated = { ...old }
      moneyQuestionIds.forEach(id => { if (old[id] !== undefined) updated[id] = convertedEntry(old[id], prior, next, fxRate.usd_to_cad) })
      return updated
    })
    setScenario(old => old ? {
      ...old,
      annualIncome: Math.round(convertAmount(old.annualIncome, prior, next, fxRate.usd_to_cad) * 100) / 100,
      monthlyInvestment: Math.round(convertAmount(old.monthlyInvestment, prior, next, fxRate.usd_to_cad) * 100) / 100,
      startingBalance: old.startingBalance === null ? null : Math.round(convertAmount(old.startingBalance, prior, next, fxRate.usd_to_cad) * 100) / 100,
    } : old)
    setCurrency(next)
  }
  useEffect(() => {
    if (mode !== 'explore') return
    const timer = window.setTimeout(() => resultHeadingRef.current?.focus(), smallScreen || reducedMotion ? 40 : 950)
    return () => window.clearTimeout(timer)
  }, [mode, smallScreen, reducedMotion])
  const current = QUESTIONS[step]
  const revealedCount = mode === 'explore' ? MODULES.length : completedModuleCount(answers)
  const currentAnswer = answers[current.id as QuestionId]
  const error = showValidation ? validateAnswer(current, currentAnswer) : null
  const selected = MODULES.find(item => item.id === selectedId) ?? MODULES[0]
  const selectedQuestions = QUESTIONS.filter(q => q.moduleId === selectedId)
  const baselineModel = useMemo(() => toM1Inputs(answers, currency, usdToCad), [answers, currency, usdToCad])
  const baselineSeed = useMemo(() => toProjectionSeed(answers), [answers])
  const scenarioModel = useMemo(() => baselineModel && scenario ? scenarioToModel(baselineModel, { ...scenario, annualIncome: currency === 'CAD' ? scenario.annualIncome / usdToCad : scenario.annualIncome, monthlyInvestment: currency === 'CAD' ? scenario.monthlyInvestment / usdToCad : scenario.monthlyInvestment }) : null, [baselineModel, scenario, currency, usdToCad])
  const baselineProjection = useMemo(() => calculateProjection({
    startingBalance: baselineSeed.starting_invested_balance ?? 0,
    monthlyInvestment: baselineSeed.monthly_investment ?? 0,
    annualReturnPercent: DEFAULT_RETURN_PERCENT,
  }), [baselineSeed])
  const scenarioProjection = useMemo(() => scenario ? calculateProjection(scenario) : null, [scenario])
  const rangeNotices = getRangeNotices(answers, currency, usdToCad)
  // Only the three investment inputs affect the chart. Model-only changes
  // must not make the chart display a pointless overlapping "what-if" line.
  // Currency conversions round cents, so compare monetary amounts with tolerance.
  const hasInvestmentChange = Boolean(scenario && (
    Math.abs(scenario.monthlyInvestment - (baselineSeed.monthly_investment ?? 0)) > 0.05 ||
    Math.abs((scenario.startingBalance ?? 0) - (baselineSeed.starting_invested_balance ?? 0)) > 0.05 ||
    Math.abs(scenario.annualReturnPercent - DEFAULT_RETURN_PERCENT) > 0.0001
  ))
  const hasScenarioChange = Boolean(scenario && (
    hasInvestmentChange ||
    Math.abs(scenario.annualIncome - (Number(answers.total_annual_income) || 0)) > 0.05 ||
    Math.abs(scenario.savingsRatePercent - (baselineModel?.savings_rate ?? 0) * 100) > 0.0001
  ))

  useEffect(() => {
    if (mode !== 'explore' || !baselineModel || !scenarioModel) return
    const controller = new AbortController()
    setModelStatus('loading')
    setModelResult(null) // never show a previous scenario's score as current
    setModelError('')
    const timer = window.setTimeout(() => {
      requestPatternAnalysis(baselineModel, scenarioModel, controller.signal)
        .then(result => { if (!controller.signal.aborted) { setModelResult(result); setModelStatus('ready') } })
        .catch(cause => {
          if (controller.signal.aborted) return
          setModelStatus('error')
          setModelError(cause instanceof Error ? cause.message : 'The local model could not be reached.')
        })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [mode, baselineModel, scenarioModel])

  const updateAnswer = (value: string) => {
    setAnswers(previous => ({ ...previous, [current.id]: value }))
    setShowValidation(false)
  }
  const enterExplore = () => {
    if (!isComplete(answers) || transitioning) return
    setScenario(makeScenario(answers, currency, usdToCad))
    setSelectedId('investing')
    setView('journey')
    setVisitedResults(true)
    if (reducedMotion) { setMode('explore'); return }
    setTransitioning(true)
    transitionTimerRef.current = window.setTimeout(() => {
      setMode('explore'); setTransitioning(false)
    }, 650)
  }
  const next = () => {
    const issue = validateAnswer(current, currentAnswer)
    if (issue) { setShowValidation(true); return }
    setShowValidation(false)
    if (step === TOTAL_QUESTIONS - 1) enterExplore()
    else setStep(n => n + 1)
  }
  const previous = () => { setShowValidation(false); setStep(n => Math.max(0, n - 1)) }
  const handleAssessmentKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    if (current.kind === 'choice' && /^[1-9]$/.test(event.key)) {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, [contenteditable]')) return
      const choice = current.choices?.[Number(event.key) - 1]
      if (choice) { event.preventDefault(); updateAnswer(choice.value) }
      return
    }
    if (event.key !== 'Enter') return
    if (event.nativeEvent.isComposing) return
    const target = event.target as HTMLElement
    const button = target.closest('button')
    // Preserve native keyboard activation on Back, Continue and Skip.
    if (button && !button.classList.contains('answer-option')) return
    // On a choice button, first Enter picks that answer. A subsequent Enter continues.
    if (button?.classList.contains('answer-option') && button.dataset.choiceValue !== currentAnswer) return
    event.preventDefault()
    next()
  }
  const editModule = (module: ModuleId) => {
    setStep(Math.max(0, QUESTIONS.findIndex(q => q.moduleId === module)))
    setShowValidation(false)
    setMode('build')
  }
  const adjust = (key: ScenarioKey, value: number | null, module: ModuleId) => {
    setScenario(previous => previous ? { ...previous, [key]: value ?? (key === 'startingBalance' ? null : previous[key]) } : previous)
    setSelectedId(module)
  }
  const exportResults = () => {
    // Native browser PDF workflow: print stylesheet isolates the report.
    // Select "Save as PDF" as the destination in the print dialog.
    window.print()
  }

  const targetLabel = `${currency === 'CAD' ? 'C$' : 'US$'}1 million`
  const monthsToMilestone = scenarioProjection?.monthsToTarget ?? null
  const currentAge = Number(answers.age) || 25
  const milestoneMessage = monthsToMilestone === null
    ? `This plan doesn't reach ${targetLabel} invested in the projection.`
    : monthsToMilestone === 0
      ? `You've already reached ${targetLabel} invested.`
      : `Your investments could reach ${targetLabel} around age ${Math.round(currentAge + monthsToMilestone / 12)}.`
  const baselineMonths = baselineProjection?.monthsToTarget ?? null
  const milestoneChange = baselineMonths !== null && monthsToMilestone !== null ? baselineMonths - monthsToMilestone : null
  const resetEverything = () => {
    if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current)
    setTransitioning(false); setMode('build'); setStep(0); setAnswers({})
    setScenario(null); setModelResult(null); setModelStatus('idle'); setVisitedResults(false)
    setSelectedId('investing'); setView('journey'); setShowOtherFactors(false)
  }
  return <div className={`site ${mode === 'explore' ? 'experience--explore' : 'experience--build'}`}>
    <header className="site-header">
      <a href="#main" className="identity" aria-label="million ways, jump to experience"><span className="identity-mark" aria-hidden="true">m<span>∕</span>w</span><span>million ways</span></a>
      <div className="header-actions">
        {mode === 'build' && <span className="header-question-count">{step + 1} of {TOTAL_QUESTIONS}</span>}
        <div className="currency-picker" role="group" aria-label="Financial input currency" title={fxRate ? `Bank of Canada rate: US$1 = C$${fxRate.usd_to_cad.toFixed(4)} (${fxRate.date})` : 'Live exchange rate required for CAD'}>
          {(['USD', 'CAD'] as const).map(unit => <button key={unit} type="button" aria-pressed={currency === unit} disabled={unit === 'CAD' && !fxRate} onClick={() => setMoneyCurrency(unit)}>{unit}</button>)}
        </div>
        {fxError && <span className="fx-status" title="The exchange-rate source could not be reached. USD remains available.">CAD unavailable</span>}
      </div>
    </header>

    <main id="main" className="journey-window">
      <motion.div className="journey-track" initial={false}
        animate={{ x: smallScreen ? '0%' : mode === 'explore' ? '-33.333333%' : '0%' }}
        transition={{ duration: reducedMotion || smallScreen ? 0 : 1.25, ease: [0.22, 1, 0.36, 1] }}>
        <section className="journey-pane question-pane" aria-label="Assessment" aria-hidden={mode === 'explore'} inert={mode === 'explore'} onKeyDown={handleAssessmentKeyDown}>
          <div className="pane-content assessment-content">
            <div className="section-index"><span>QUESTION {String(step + 1).padStart(2,'0')} / {TOTAL_QUESTIONS}</span>{visitedResults && isComplete(answers) ? <button type="button" onClick={enterExplore}>Back to my results →</button> : <span>{Math.round(step / TOTAL_QUESTIONS * 100)}%</span>}</div>
            <div className="thin-progress" role="progressbar" aria-label="Assessment progress" aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={step}><span style={{ width: `${step / TOTAL_QUESTIONS * 100}%` }} /></div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={current.id} className="question-content" initial={reducedMotion ? false : { opacity: 0, x: 44, filter: 'blur(3px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }} exit={{ opacity: 0, x: -44, filter: 'blur(3px)' }} transition={{ duration: reducedMotion ? 0 : .26, ease: [0.22, 1, 0.36, 1] }}>
                <div className="context-label">{MODULES.find(m => m.id === current.moduleId)?.name}</div>
                <h1>{current.title}</h1>
                <p className="question-help">{current.help}</p>
                <QuestionField key={current.id} question={current} value={currentAnswer} error={error} onChange={updateAnswer} currency={currency}/>
                {step === 0 && <details className="definition-popover"><summary>What counts as a millionaire?</summary><p>Net worth means everything you own minus everything you owe. A million doesn't have to be sitting in your bank account. This first version explores <strong>$1 million invested</strong>; we're adding a wider net-worth view later.</p></details>}
              </motion.div>
            </AnimatePresence>
            <div className="assessment-footer"><button type="button" className="quiet-action" onClick={previous} disabled={step === 0}>← Back</button>
              <div className="continue-group"><span className="keyboard-hint">{current.kind === 'choice' ? `1–${current.choices?.length ?? 9} choose · Enter continues` : '↵ Enter continues'}</span><button type="button" className="primary-action" onClick={next}>{step === TOTAL_QUESTIONS - 1 ? 'See my blueprint' : 'Continue'} <span aria-hidden="true">→</span></button></div></div>
            <p className="privacy-line">No account needed. Your answers stay in this tab; four numbers are shared only for the optional model experiment.</p>
          </div>
        </section>

        <section className="journey-pane object-pane" aria-label="Living blueprint visualization">
          {mode === 'explore' && <button type="button" className="return-assessment" onClick={() => editModule(selectedId)}>← Edit my answers</button>}
          <Blueprint revealedCount={revealedCount} selectedId={mode === 'explore' ? selectedId : null} onSelect={id => { setSelectedId(id); setView('journey') }} interactive={mode === 'explore'} />
        </section>

        <section className="journey-pane results-pane" aria-label="Results and exploration" aria-hidden={mode === 'build'} inert={mode === 'build'}>
          <div className="pane-content results-content">
            {view === 'reference' ? <div className="reference-layer">
              <button type="button" className="back-to-path" onClick={() => setView('journey')}>← Back to your path</button>
              <ReferencePanel currency={currency}/>
            </div> : <div className="journey-results">
              <div className="section-index"><span>YOUR FINANCIAL JOURNEY</span><button type="button" onClick={() => setView('reference')}>See real-world benchmarks ↗</button></div>
              <h2 tabIndex={-1} ref={resultHeadingRef} className="journey-headline">{milestoneMessage}</h2>
              <p className="journey-lede">
                {monthsToMilestone === null
                  ? `Try a different monthly amount below to explore another path.`
                  : monthsToMilestone === 0
                    ? 'You can still experiment with how your investments might grow from here.'
                    : `About ${formatTargetTime(monthsToMilestone)} from now, assuming you invest ${formatMoney(scenario?.monthlyInvestment ?? 0, currency)} each month and earn ${scenario?.annualReturnPercent ?? DEFAULT_RETURN_PERCENT}% a year.`}
              </p>
              <details className="scope-definition"><summary>What do we mean by a million?</summary>
                <p>This chart tracks your <strong>invested money</strong>—not $1 million sitting in cash and not your full net worth. Net worth means what you own (including investments, cash and property) minus what you owe. We're adding a full net-worth view later.</p>
              </details>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={selected.id} className="selected-caption" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: reducedMotion ? 0 : .18 }} aria-live="polite">
                  <span className="technical-label">FROM YOUR BLUEPRINT · {selected.name.toUpperCase()}</span>
                  <p>{selected.description}</p>
                </motion.div>
              </AnimatePresence>
              <section className="journey-chart-section" aria-label="Projected investment path">
                <div className="section-heading"><h3>Your investment path</h3><span>Next 40 years</span></div>
                <ProjectionChart baseline={baselineProjection} scenario={hasInvestmentChange ? scenarioProjection : null} currency={currency} overview={!hasInvestmentChange}/>
                {monthsToMilestone !== null && monthsToMilestone > 480 && <p className="chart-caveat">Your estimated milestone falls beyond the 40-year window shown here.</p>}
              </section>

              <section className="journey-whatif" aria-label="Explore changes to your investment plan">
                <div className="section-heading"><h3>What if you invested a little more?</h3></div>
                <p className="body-note">Change your monthly amount and watch the line move. You can type a number or use − and +.</p>
                {scenario && <>
                  <ControlledNumber id="journey-monthly" label="Put into investments each month" value={scenario.monthlyInvestment} min={0} max={100000} step={50} suffix={currency} hint="Your regular monthly contribution" onChange={n => adjust('monthlyInvestment', n, 'investing')}/>
                  <button type="button" className="single-suggestion" disabled={scenario.monthlyInvestment > 99900} onClick={() => adjust('monthlyInvestment', Math.min(scenario.monthlyInvestment + 100,100000), 'investing')}>Try another {formatMoney(100, currency)} per month <span aria-hidden="true">↗</span></button>
                  {hasInvestmentChange && <div className="scenario-feedback" role="status" aria-live="polite">
                    {milestoneChange === null ? 'The updated path uses your new assumptions.' : milestoneChange > 0 ? `That moves the milestone about ${formatTargetTime(milestoneChange)} earlier.` : milestoneChange < 0 ? `That moves the milestone about ${formatTargetTime(-milestoneChange)} later.` : 'The estimated milestone stays the same with this change.'}
                    <button type="button" className="inline-text-button" onClick={() => setScenario(makeScenario(answers, currency, usdToCad))}>Reset to my answers</button>
                  </div>}
                  <details className="more-assumptions"><summary>Adjust your starting balance and growth assumptions</summary>
                    <ControlledNumber id="journey-start" label="Already invested" value={scenario.startingBalance} min={0} max={20000000} step={1000} suffix={currency} hint="Starting amount in your investments" onChange={n => adjust('startingBalance', n, 'investing')}/>
                    <ControlledNumber id="journey-growth" label="Annual growth assumption" value={scenario.annualReturnPercent} min={-5} max={12} step={.5} suffix="%" hint="Hypothetical average; real returns vary" onChange={n => adjust('annualReturnPercent', n, 'horizon')}/>
                  </details>
                </>}
              </section>

              <section className="piece-inspection" aria-label="Selected blueprint piece">
                <span className="technical-label">SELECT A PIECE OF YOUR BLUEPRINT TO EXPLORE</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={selected.id} initial={reducedMotion ? false : { opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: reducedMotion ? 0 : .19 }}>
                    <h3>{selected.name}</h3>
                    <p className="piece-summary">Your answers for this piece:</p>
                    <div className="answer-lines">{selectedQuestions.map(question => <div key={question.id}><span>{question.title}</span><strong>{displayAnswer(question, answers[question.id as QuestionId], currency)}</strong></div>)}</div>
                    {selectedId === 'investing' && <p className="piece-hint">The monthly amount above directly changes your investment path.</p>}
                    {selectedId === 'savings' && <p className="piece-hint">Saving and investing aren't necessarily the same: this chart changes when you adjust the amount you invest.</p>}
                  </motion.div>
                </AnimatePresence>
              </section>

              <details className="model-lab"><summary>Behind the numbers: our model experiment</summary>
                <p>We trained a machine-learning model using <strong>synthetic financial profiles</strong>—computer-generated examples created for learning. It classifies whether a generated profile resembles others labelled as <strong>already having US$1 million in net worth</strong>.</p>
                <p>That is different from predicting whether or when a real person will become a millionaire. The investment chart above uses a separate growth calculation.</p>
                {modelStatus === 'loading' && <p role="status">Running the model comparison…</p>}
                {modelStatus === 'error' && <p role="alert">The model experiment is offline: {modelError}. Your investment chart still works.</p>}
                {modelStatus === 'ready' && modelResult && <p>The model assigns this combination of inputs a <strong>{modelResult.scenario_score.toFixed(1)}% synthetic classification score</strong>. It is <strong>not</strong> your real chance of becoming wealthy.</p>}
                <button type="button" className="inline-action" aria-expanded={showOtherFactors} onClick={() => setShowOtherFactors(old => !old)}>{showOtherFactors ? 'Hide' : 'Try'} the model-only inputs</button>
                {showOtherFactors && scenario && <div className="model-only-controls">
                  <p>These affect the synthetic model result, <strong>not</strong> the investment chart.</p>
                  <ControlledNumber id="model-income" label="Annual income" value={scenario.annualIncome} min={0} max={2000000} step={1000} suffix={currency} hint="Used by the model experiment" onChange={n => adjust('annualIncome', n, 'income')}/>
                  <ControlledNumber id="model-savings" label="Percentage saved" value={scenario.savingsRatePercent} min={-20} max={100} step={1} suffix="%" hint="Used by the model experiment" onChange={n => adjust('savingsRatePercent', n, 'savings')}/>
                  {hasScenarioChange && <button type="button" className="quiet-action" onClick={() => setScenario(makeScenario(answers, currency, usdToCad))}>Reset the experiment</button>}
                </div>}
                {rangeNotices.length > 0 && <p className="model-caution">Some answers are outside the generated training range: {rangeNotices.join(' ')}</p>}
              </details>
              <button className="real-world-link" type="button" onClick={() => setView('reference')}>See wealth figures from real families <span aria-hidden="true">↗</span></button>
            </div>}

            {currency === 'CAD' && fxRate && <p className="currency-note" role="note">CAD amounts are converted to USD only for the optional model experiment. Exchange rate published {fxRate.date}. Your chart's goal is C$1 million.</p>}
            <div className="end-actions"><button type="button" className="quiet-action" onClick={exportResults}>Save a PDF</button><button type="button" className="quiet-action" onClick={resetEverything}>Start again</button></div>
          </div>
        </section>
      </motion.div>
    </main>
    <AnimatePresence>
      {transitioning && <motion.div className="journey-bridge" role="status" aria-live="polite" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}><span className="bridge-line" /><p>Finishing your blueprint</p><span className="bridge-progress" /></motion.div>}
    </AnimatePresence>
    <section className="print-report" aria-label="Printable financial summary">
      <h1>million ways</h1><p>YOUR FINANCIAL BLUEPRINT · {new Date().toLocaleDateString()}</p>
      <h2>A possible path to {targetLabel} invested</h2>
      <div className="print-time">{formatTargetTime(scenarioProjection?.monthsToTarget ?? null)}</div>
      <p>Based on monthly investments of {formatMoney(scenario?.monthlyInvestment ?? 0, currency)} and a hypothetical {scenario?.annualReturnPercent ?? DEFAULT_RETURN_PERCENT}% average annual return.</p>
      <ProjectionChart baseline={baselineProjection} scenario={hasInvestmentChange ? scenarioProjection : null} currency={currency} overview={!hasInvestmentChange}/>
      <h3>Your answers</h3>
      {QUESTIONS.map(q => <div className="print-row" key={q.id}><span>{q.title}</span><strong>{displayAnswer(q, answers[q.id as QuestionId], currency)}</strong></div>)}
      <p className="print-source">This illustration tracks investment balances, not total net worth; it assumes constant contributions and returns and excludes taxes, fees, withdrawals, inflation and volatility. The optional model experiment uses synthetic profiles.</p>
      {fxRate && currency === 'CAD' && <p className="print-source">FX rate: Bank of Canada USD/CAD {fxRate.usd_to_cad.toFixed(4)}, published {fxRate.date}.</p>}
      <p className="print-source">Generated in your browser. No user account or persistent storage.</p>
    </section>
  </div>
}
