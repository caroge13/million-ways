import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Blueprint from './components/Blueprint'
import QuestionField from './components/QuestionField'
import ProjectionChart from './components/ProjectionChart'
import ReferencePanel from './components/ReferencePanel'
import WealthEditor from './components/WealthEditor'
import { MODULES, type ModuleId } from './data/modules'
import {
  QUESTIONS, TOTAL_QUESTIONS, completedModuleCount, displayAnswer, getRangeNotices,
  isComplete, toM1Inputs, toProjectionSeed, validateAnswer, type Answers, type QuestionId,
} from './data/assessment'
import { requestPatternAnalysis, type ModelResponse, type ModelInputs } from './data/modelApi'
import { calculateProjection, DEFAULT_RETURN_PERCENT, formatTargetTime, type Scenario } from './data/projection'
import { convertedEntry, convertAmount, formatMoney, moneyQuestionIds, requestExchangeRate, type Currency, type ExchangeRate } from './data/currency'
import { calculateNetWorthProjection, currentNetWorth, EMPTY_WEALTH_DRAFT, WEALTH_KEYS, DEFAULT_WEALTH_ASSUMPTIONS,
  type WealthSnapshot, type WealthDraft, type WealthAssumptions } from './data/netWorth'

type Mode = 'build' | 'explore'
type ResultView = 'journey' | 'reference'
type Goal = 'investments' | 'networth'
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
  const [goal, setGoal] = useState<Goal>('investments')
  const [showWealthEditor, setShowWealthEditor] = useState(false)
  const [wealthDraft, setWealthDraft] = useState<WealthDraft>({ ...EMPTY_WEALTH_DRAFT })
  const [wealthSnapshot, setWealthSnapshot] = useState<WealthSnapshot | null>(null)
  const [wealthAssumptions, setWealthAssumptions] = useState<WealthAssumptions>({ ...DEFAULT_WEALTH_ASSUMPTIONS })
  const [visitedResults, setVisitedResults] = useState(false)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const transitionTimerRef = useRef<number | null>(null)
  const [view, setView] = useState<ResultView>('journey')
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const [selectedId, setSelectedId] = useState<ModuleId>('investing')
  const [showValidation, setShowValidation] = useState(false)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [modelExperimentEnabled, setModelExperimentEnabled] = useState(false)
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
    setWealthDraft(old => Object.fromEntries(WEALTH_KEYS.map(key => [key, convertedEntry(old[key], prior, next, fxRate.usd_to_cad) ?? ''])) as WealthDraft)
    setWealthSnapshot(old => old ? Object.fromEntries(WEALTH_KEYS.map(key => [key, convertAmount(old[key], prior, next, fxRate.usd_to_cad)])) as WealthSnapshot : null)
    setWealthAssumptions(old => ({
      ...old,
      monthlyCashSaving: convertAmount(old.monthlyCashSaving, prior, next, fxRate.usd_to_cad),
      monthlyMortgagePrincipal: convertAmount(old.monthlyMortgagePrincipal, prior, next, fxRate.usd_to_cad),
      monthlyOtherDebtPrincipal: convertAmount(old.monthlyOtherDebtPrincipal, prior, next, fxRate.usd_to_cad),
    }))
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
  const netWorthBaseline = useMemo(() => wealthSnapshot ? calculateNetWorthProjection({
    startingBalance: baselineSeed.starting_invested_balance ?? 0,
    monthlyInvestment: baselineSeed.monthly_investment ?? 0,
    annualReturnPercent: DEFAULT_RETURN_PERCENT,
  }, wealthSnapshot, DEFAULT_WEALTH_ASSUMPTIONS) : null, [wealthSnapshot, baselineSeed])
  const netWorthScenario = useMemo(() => wealthSnapshot && scenario ? calculateNetWorthProjection(scenario, wealthSnapshot, wealthAssumptions) : null,
    [wealthSnapshot, wealthAssumptions, scenario])
  const isNetWorth = goal === 'networth' && wealthSnapshot !== null
  const activeBaseline = isNetWorth ? netWorthBaseline : baselineProjection
  const activeScenario = isNetWorth ? netWorthScenario : scenarioProjection
  const currentWorth = wealthSnapshot ? currentNetWorth(baselineSeed.starting_invested_balance ?? 0, wealthSnapshot) : null
  const rangeNotices = getRangeNotices(answers, currency, usdToCad)
  // Only the three investment inputs affect the chart. Model-only changes
  // must not make the chart display a pointless overlapping "what-if" line.
  // Currency conversions round cents, so compare monetary amounts with tolerance.
  const hasInvestmentChange = Boolean(scenario && (
    Math.abs(scenario.monthlyInvestment - (baselineSeed.monthly_investment ?? 0)) > 0.05 ||
    Math.abs((scenario.startingBalance ?? 0) - (baselineSeed.starting_invested_balance ?? 0)) > 0.05 ||
    Math.abs(scenario.annualReturnPercent - DEFAULT_RETURN_PERCENT) > 0.0001
  ))
  const hasWealthChange = isNetWorth && (Object.keys(DEFAULT_WEALTH_ASSUMPTIONS) as (keyof WealthAssumptions)[])
    .some(key => Math.abs(wealthAssumptions[key] - DEFAULT_WEALTH_ASSUMPTIONS[key]) > 0.00001)
  const hasPathChange = hasInvestmentChange || hasWealthChange
  const hasScenarioChange = Boolean(scenario && (
    hasInvestmentChange ||
    Math.abs(scenario.annualIncome - (Number(answers.total_annual_income) || 0)) > 0.05 ||
    Math.abs(scenario.savingsRatePercent - (baselineModel?.savings_rate ?? 0) * 100) > 0.0001
  ))

  useEffect(() => {
    if (mode !== 'explore' || !modelExperimentEnabled || !baselineModel || !scenarioModel) return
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
  }, [mode, modelExperimentEnabled, baselineModel, scenarioModel])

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
    // Returning after editing answers should pan back without replaying the reveal.
    if (reducedMotion || visitedResults) { setMode('explore'); return }
    setTransitioning(true)
    transitionTimerRef.current = window.setTimeout(() => {
      setMode('explore'); setTransitioning(false)
    }, 1800)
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
  const monthsToMilestone = activeScenario?.monthsToTarget ?? null
  const currentAge = Number(answers.age) || 25
  const milestoneMessage = monthsToMilestone === null
    ? `This plan doesn't reach ${targetLabel} ${isNetWorth ? 'in net worth' : 'invested'} within 80 years.`
    : monthsToMilestone === 0
      ? `You've already reached ${targetLabel} ${isNetWorth ? 'in net worth' : 'invested'}.`
      : `You could reach ${targetLabel} ${isNetWorth ? 'in net worth' : 'invested'} around age ${Math.round(currentAge + monthsToMilestone / 12)}.`
  const baselineMonths = activeBaseline?.monthsToTarget ?? null
  const milestoneChange = baselineMonths !== null && monthsToMilestone !== null ? baselineMonths - monthsToMilestone : null
  const openWealthEditor = () => {
    if (!wealthSnapshot && Object.values(wealthDraft).every(value => value === '')) {
      const debt = answers.high_interest_debt
      if (debt && debt !== '__skipped__') setWealthDraft(old => ({ ...old, otherDebts: debt }))
    }
    setShowWealthEditor(true)
  }
  const saveWealth = (value: WealthSnapshot) => {
    setWealthSnapshot(value)
    setGoal('networth')
    setShowWealthEditor(false)
  }
  const resetEverything = () => {
    if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current)
    setTransitioning(false); setMode('build'); setStep(0); setAnswers({})
    setScenario(null); setModelResult(null); setModelStatus('idle'); setModelExperimentEnabled(false); setVisitedResults(false)
    setSelectedId('investing'); setView('journey'); setShowOtherFactors(false)
    setGoal('investments'); setShowWealthEditor(false); setWealthSnapshot(null)
    setWealthDraft({ ...EMPTY_WEALTH_DRAFT }); setWealthAssumptions({ ...DEFAULT_WEALTH_ASSUMPTIONS })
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
                {step === 0 && <details className="definition-popover"><summary>What counts as a millionaire?</summary><p>Net worth means everything you own minus everything you owe. A million doesn't have to be sitting in your bank account. We'll start with <strong>$1 million invested</strong>. Afterward, you can add cash, property and debts to explore your net worth too.</p></details>}
              </motion.div>
            </AnimatePresence>
            <div className="assessment-footer"><button type="button" className="quiet-action" onClick={previous} disabled={step === 0}>← Back</button>
              <div className="continue-group"><span className="keyboard-hint">{current.kind === 'choice' ? 'Select an option · Enter to continue' : '↵ Enter to continue'}</span><button type="button" className="primary-action" onClick={next}>{step === TOTAL_QUESTIONS - 1 ? 'See my blueprint' : 'Continue'} <span aria-hidden="true">→</span></button></div></div>
            <p className="privacy-line">No account needed. Your financial answers stay in this tab unless you open the optional model experiment, which sends four inputs to the Python server.</p>
          </div>
        </section>

        <section className="journey-pane object-pane" aria-label="Living blueprint visualization">
          {mode === 'explore' && <button type="button" className="return-assessment" onClick={() => editModule(selectedId)}>← Edit my answers</button>}
          <Blueprint revealedCount={revealedCount} selectedId={mode === 'explore' ? selectedId : null} onSelect={id => { setSelectedId(id); setView('journey') }} interactive={mode === 'explore'} finishing={transitioning} />
        </section>

        <section className="journey-pane results-pane" aria-label="Results and exploration" aria-hidden={mode === 'build'} inert={mode === 'build'}>
          <div className="pane-content results-content">
            {view === 'reference' ? <div className="reference-layer">
              <button type="button" className="back-to-path" onClick={() => setView('journey')}>← Back to your path</button>
              <ReferencePanel currency={currency} age={currentAge}/>
            </div> : <div className="journey-results">
              <div className="section-index"><span>YOUR FINANCIAL JOURNEY</span><button type="button" onClick={() => setView('reference')}>See real-world benchmarks ↗</button></div>
              <div className="goal-switch" role="group" aria-label="Financial milestone to explore">
                <button type="button" aria-pressed={!isNetWorth} onClick={() => setGoal('investments')}>$1M invested</button>
                <button type="button" aria-pressed={isNetWorth} onClick={() => wealthSnapshot ? setGoal('networth') : openWealthEditor()}>
                  $1M net worth {wealthSnapshot ? '' : '· Add my assets & debts'}
                </button>
              </div>
              <h2 tabIndex={-1} ref={resultHeadingRef} className="journey-headline">{milestoneMessage}</h2>
              <p className="journey-lede">
                {monthsToMilestone === null
                  ? `Try a different monthly amount below to explore another path.`
                  : monthsToMilestone === 0
                    ? 'You can still experiment with how your wealth might grow from here.'
                    : `About ${formatTargetTime(monthsToMilestone)} from now, assuming you invest ${formatMoney(scenario?.monthlyInvestment ?? 0, currency)} each month and earn ${scenario?.annualReturnPercent ?? DEFAULT_RETURN_PERCENT}% a year.${isNetWorth ? ' Your other assets and debts also count.' : ''}`}
              </p>
              <details className="scope-definition"><summary>What do we mean by a million?</summary>
                <p>{isNetWorth ? 'Net worth means investments, cash, property and other assets minus mortgages and other debts. This milestone does not mean having a million in cash.' : 'Your investment balance is only part of your wealth. Net worth means everything you own minus everything you owe. Add your assets and debts to explore that milestone too.'}</p>
              </details>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={selected.id} className="selected-caption" initial={reducedMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: reducedMotion ? 0 : .18 }} aria-live="polite">
                  <span className="technical-label">FROM YOUR BLUEPRINT · {selected.name.toUpperCase()}</span>
                  <p>{selected.description}</p>
                </motion.div>
              </AnimatePresence>
              {showWealthEditor && <WealthEditor draft={wealthDraft} setDraft={setWealthDraft}
                assumptions={wealthAssumptions} setAssumptions={setWealthAssumptions} currency={currency}
                alreadyInvested={baselineSeed.starting_invested_balance ?? 0} investedBalanceMissing={baselineSeed.starting_invested_balance === null}
                onSave={saveWealth} onCancel={() => setShowWealthEditor(false)} />}
              {isNetWorth && currentWorth !== null && <p className="wealth-baseline" role="status">Your estimated net worth today: <strong>{formatMoney(currentWorth, currency)}</strong>
                <button type="button" className="inline-text-button" onClick={openWealthEditor}>Edit amounts</button></p>}
              <section className="journey-chart-section" aria-label={isNetWorth ? 'Projected net-worth path' : 'Projected investment path'}>
                <div className="section-heading"><h3>{isNetWorth ? 'Your net-worth path' : 'Your investment path'}</h3><span>Next 40 years</span></div>
                <ProjectionChart baseline={activeBaseline} scenario={hasPathChange ? activeScenario : null} currency={currency} overview={!hasPathChange} subject={isNetWorth ? 'networth' : 'investments'}/>
                {monthsToMilestone !== null && monthsToMilestone > 480 && <p className="chart-caveat">Your estimated milestone falls beyond the 40-year window shown here.</p>}
              </section>

              <section className="journey-whatif" aria-label="Explore changes to your investment plan">
                <div className="section-heading"><h3>What if you invested a little more?</h3></div>
                <p className="body-note">Change your monthly amount and watch the line move. You can type a number or use − and +.</p>
                {scenario && <>
                  <ControlledNumber id="journey-monthly" label="Put into investments each month" value={scenario.monthlyInvestment} min={0} max={100000} step={50} suffix={currency} hint="Your regular monthly contribution" onChange={n => adjust('monthlyInvestment', n, 'investing')}/>
                  <button type="button" className="single-suggestion" disabled={scenario.monthlyInvestment > 99900} onClick={() => adjust('monthlyInvestment', Math.min(scenario.monthlyInvestment + 100,100000), 'investing')}>Try another {formatMoney(100, currency)} per month <span aria-hidden="true">↗</span></button>
                  {hasPathChange && <div className="scenario-feedback" role="status" aria-live="polite">
                    {milestoneChange === null ? 'The updated path uses your new assumptions.' : milestoneChange > 0 ? `That moves the milestone about ${formatTargetTime(milestoneChange)} earlier.` : milestoneChange < 0 ? `That moves the milestone about ${formatTargetTime(-milestoneChange)} later.` : 'The estimated milestone stays the same with this change.'}
                    <button type="button" className="inline-text-button" onClick={() => { setScenario(makeScenario(answers, currency, usdToCad)); setWealthAssumptions({ ...DEFAULT_WEALTH_ASSUMPTIONS }) }}>Reset changes</button>
                  </div>}
                  <details className="more-assumptions"><summary>Adjust your starting balance and growth assumptions</summary>
                    <ControlledNumber id="journey-start" label="Already invested" value={scenario.startingBalance} min={0} max={20000000} step={1000} suffix={currency} hint="Starting amount in your investments" onChange={n => adjust('startingBalance', n, 'investing')}/>
                    <ControlledNumber id="journey-growth" label="Annual growth assumption" value={scenario.annualReturnPercent} min={-5} max={12} step={.5} suffix="%" hint="Hypothetical average; real returns vary" onChange={n => adjust('annualReturnPercent', n, 'horizon')}/>
                  </details>
                </>}
              </section>

              {isNetWorth && <p className="wealth-model-note">Net worth includes your investments, cash, property and other assets, minus debts. The starting path holds non-investment amounts constant; the adjusted path uses any cash saving, loan principal reduction or home growth assumptions you've entered. This illustration omits fees, taxes, new borrowing and inflation.</p>}
              <section className="piece-inspection" aria-label="Selected blueprint piece">
                <span className="technical-label">THE PIECE YOU SELECTED</span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div key={selected.id} initial={reducedMotion ? false : { opacity: 0, y: 13 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: reducedMotion ? 0 : .19 }}>
                    <h3>{selected.name}</h3>
                    <p className="piece-summary">{selected.description}</p>
                    <p className="piece-hint">What you told us</p>
                    <div className="answer-lines">{selectedQuestions.map(question => <div key={question.id}><span>{question.title}</span><strong>{displayAnswer(question, answers[question.id as QuestionId], currency)}</strong></div>)}</div>
                    {selectedId === 'investing' && <p className="piece-hint">The monthly amount above directly changes your investment path.</p>}
                    {selectedId === 'savings' && <p className="piece-hint">Saving and investing aren't necessarily the same: this chart changes when you adjust the amount you invest.</p>}
                  </motion.div>
                </AnimatePresence>
              </section>

              <details className="model-lab" onToggle={event => setModelExperimentEnabled(event.currentTarget.open)}><summary>See our experimental data analysis</summary>
                <p>We trained a model on <strong>computer-generated financial profiles</strong> to explore patterns linked to already having US$1 million in net worth. It does not predict when you will be a millionaire. Opening this section sends only age, income, savings rate and monthly investing amount to our model endpoint—not your cash, home or debt figures.</p>
                {modelStatus === 'loading' && <p role="status">Running the model comparison…</p>}
                {modelStatus === 'error' && <p role="alert">The model experiment is offline: {modelError}. Your investment chart still works.</p>}
                {modelStatus === 'ready' && modelResult && <p>The model assigns this combination of inputs a <strong>{modelResult.scenario_score.toFixed(1)}% match to its existing-millionaire label</strong> within the generated data. It does not estimate your future chances.</p>}
                <button type="button" className="inline-action" aria-expanded={showOtherFactors} onClick={() => setShowOtherFactors(old => !old)}>{showOtherFactors ? 'Hide' : 'Try'} the model-only inputs</button>
                {showOtherFactors && scenario && <div className="model-only-controls">
                  <p>These affect the synthetic model result, <strong>not</strong> the investment chart.</p>
                  <ControlledNumber id="model-income" label="Annual income" value={scenario.annualIncome} min={0} max={2000000} step={1000} suffix={currency} hint="Used by the model experiment" onChange={n => adjust('annualIncome', n, 'income')}/>
                  <ControlledNumber id="model-savings" label="Percentage saved" value={scenario.savingsRatePercent} min={-20} max={100} step={1} suffix="%" hint="Used by the model experiment" onChange={n => adjust('savingsRatePercent', n, 'savings')}/>
                  {hasScenarioChange && <button type="button" className="quiet-action" onClick={() => setScenario(makeScenario(answers, currency, usdToCad))}>Reset the experiment</button>}
                </div>}
                {rangeNotices.length > 0 && <p className="model-caution">Some answers fall outside the range used to train this model: {rangeNotices.join(' ')}</p>}
              </details>
              <button className="real-world-link" type="button" onClick={() => setView('reference')}>See wealth figures from real families <span aria-hidden="true">↗</span></button>
            </div>}

            {currency === 'CAD' && fxRate && <p className="currency-note" role="note">CAD amounts are converted to USD only for the optional model experiment. Exchange rate published {fxRate.date}. Your chart's goal is C$1 million.</p>}
            <div className="end-actions"><button type="button" className="quiet-action" onClick={exportResults}>Save a PDF</button><button type="button" className="quiet-action" onClick={resetEverything}>Start again</button></div>
          </div>
        </section>
      </motion.div>
    </main>
    <section className="print-report" aria-label="Printable financial summary">
      <h1>million ways</h1><p>YOUR FINANCIAL BLUEPRINT · {new Date().toLocaleDateString()}</p>
      <h2>A possible path to {targetLabel} {isNetWorth ? 'in net worth' : 'invested'}</h2>
      <div className="print-time">{formatTargetTime(activeScenario?.monthsToTarget ?? null)}</div>
      <p>Based on monthly investments of {formatMoney(scenario?.monthlyInvestment ?? 0, currency)} and a hypothetical {scenario?.annualReturnPercent ?? DEFAULT_RETURN_PERCENT}% average annual return.</p>
      <ProjectionChart baseline={activeBaseline} scenario={hasPathChange ? activeScenario : null} currency={currency} overview={!hasPathChange} subject={isNetWorth ? 'networth' : 'investments'}/>
      {isNetWorth && wealthSnapshot && <><h3>Your net-worth snapshot</h3>
        <p>Investments: {formatMoney(baselineSeed.starting_invested_balance ?? 0, currency)}. Cash: {formatMoney(wealthSnapshot.cash, currency)}. Property: {formatMoney(wealthSnapshot.homeValue, currency)}. Other assets: {formatMoney(wealthSnapshot.otherAssets, currency)}. Mortgage: −{formatMoney(wealthSnapshot.mortgage, currency)}. Other debts: −{formatMoney(wealthSnapshot.otherDebts, currency)}.</p>
        <p>Starting net worth: {formatMoney(currentWorth ?? 0, currency)}. Annual home-price assumption: {wealthAssumptions.homeAnnualGrowthPercent}%. Monthly cash saved: {formatMoney(wealthAssumptions.monthlyCashSaving, currency)}. Monthly mortgage principal paid: {formatMoney(wealthAssumptions.monthlyMortgagePrincipal, currency)}. Monthly other-debt principal paid: {formatMoney(wealthAssumptions.monthlyOtherDebtPrincipal, currency)}.</p>
      </>}
      <h3>Your answers</h3>
      {QUESTIONS.map(q => <div className="print-row" key={q.id}><span>{q.title}</span><strong>{displayAnswer(q, answers[q.id as QuestionId], currency)}</strong></div>)}
      <p className="print-source">This is an illustrative scenario, not a forecast. Investment growth and contributions are hypothetical; the net-worth view additionally assumes any entered cash saving, home growth and principal repayment. It excludes taxes, fees, withdrawals, inflation, loan interest and market volatility. The separate ML experiment uses synthetic profiles.</p>
      {fxRate && currency === 'CAD' && <p className="print-source">FX rate: Bank of Canada USD/CAD {fxRate.usd_to_cad.toFixed(4)}, published {fxRate.date}.</p>}
      <p className="print-source">Generated in your browser. No user account or persistent storage.</p>
    </section>
  </div>
}
