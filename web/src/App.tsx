import { useEffect, useMemo, useRef, useState } from 'react'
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

type Mode = 'build' | 'explore'
type ResultView = 'overview' | 'experiment' | 'reference'
type Status = 'idle' | 'loading' | 'ready' | 'error'
type ScenarioKey = keyof Scenario

const FEATURE_LABELS: Record<string, string> = {
  total_annual_income: 'Annual income', savings_rate: 'Savings rate',
  age: 'Age', monthly_investment_amount: 'Monthly investment',
}
const inputMap: Partial<Record<ModuleId, ResultView>> = { income: 'experiment', savings: 'experiment', investing: 'experiment', horizon: 'experiment' }

const makeScenario = (answers: Answers): Scenario => {
  const ml = toM1Inputs(answers)
  const projection = toProjectionSeed(answers)
  return {
    annualIncome: ml?.total_annual_income ?? 0,
    savingsRatePercent: (ml?.savings_rate ?? 0) * 100,
    monthlyInvestment: projection.monthly_investment_usd ?? 0,
    startingBalance: projection.starting_invested_balance_usd ?? 0,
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
  return <label className="control-row" htmlFor={id}>
    <span className="control-heading">{label}<small>{hint}</small></span>
    <span className="control-input"><input id={id} type="number" inputMode="decimal" min={min} max={max} step={step}
      value={value ?? ''} onChange={event => {
        const valueString = event.currentTarget.value
        if (valueString === '') return onChange(null)
        const parsed = Number(valueString)
        if (Number.isFinite(parsed)) onChange(Math.max(min, Math.min(max, parsed)))
      }} /><span>{suffix}</span></span>
  </label>
}

function NumericSummary({ label, value, note, pending }: { label: string; value: string; note: string; pending?: boolean }) {
  return <div className="summary-metric"><span className="technical-label">{label}</span>
    {pending ? <span className="data-skeleton" role="status" aria-label="Calculating result" /> : <strong className="metric-value">{value}</strong>}
    <span className="metric-note">{note}</span>
  </div>
}

export default function App() {
  const [mode, setMode] = useState<Mode>('build')
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const [view, setView] = useState<ResultView>('overview')
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const [selectedId, setSelectedId] = useState<ModuleId>('income')
  const [showValidation, setShowValidation] = useState(false)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [modelStatus, setModelStatus] = useState<Status>('idle')
  const [modelResult, setModelResult] = useState<ModelResponse | null>(null)
  const [modelError, setModelError] = useState('')
  const reducedMotion = useReducedMotion()
  const smallScreen = useSmallScreen()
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
  const baselineModel = useMemo(() => toM1Inputs(answers), [answers])
  const baselineSeed = useMemo(() => toProjectionSeed(answers), [answers])
  const scenarioModel = useMemo(() => baselineModel && scenario ? scenarioToModel(baselineModel, scenario) : null, [baselineModel, scenario])
  const baselineProjection = useMemo(() => calculateProjection({
    startingBalance: baselineSeed.starting_invested_balance_usd ?? 0,
    monthlyInvestment: baselineSeed.monthly_investment_usd ?? 0,
    annualReturnPercent: DEFAULT_RETURN_PERCENT,
  }), [baselineSeed])
  const scenarioProjection = useMemo(() => scenario ? calculateProjection(scenario) : null, [scenario])
  const rangeNotices = getRangeNotices(answers)
  const hasScenarioChange = Boolean(scenario && (
    scenario.annualIncome !== baselineModel?.total_annual_income ||
    scenario.savingsRatePercent !== (baselineModel?.savings_rate ?? 0) * 100 ||
    scenario.monthlyInvestment !== (baselineSeed.monthly_investment_usd ?? 0) ||
    scenario.startingBalance !== (baselineSeed.starting_invested_balance_usd ?? 0) ||
    scenario.annualReturnPercent !== DEFAULT_RETURN_PERCENT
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
    if (!isComplete(answers)) return
    setScenario(makeScenario(answers))
    setSelectedId('income')
    setView('overview')
    setMode('explore')
  }
  const next = () => {
    const issue = validateAnswer(current, currentAnswer)
    if (issue) { setShowValidation(true); return }
    setShowValidation(false)
    if (step === TOTAL_QUESTIONS - 1) enterExplore()
    else setStep(n => n + 1)
  }
  const previous = () => { setShowValidation(false); setStep(n => Math.max(0, n - 1)) }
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
    const data = {
      schema: 'millionaire-blueprint-m5-v1', exported_at: new Date().toISOString(),
      disclaimer: 'Synthetic model does not estimate future millionaire probability. Investment math is hypothetical.',
      answers, baseline_classifier_inputs: baselineModel, scenario_classifier_inputs: scenarioModel,
      synthetic_model_result: modelResult,
      projections: { baseline: baselineProjection, scenario: scenarioProjection, assumptions: scenario },
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'millionaire-blueprint-results.json'; anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className={`site ${mode === 'explore' ? 'experience--explore' : 'experience--build'}`}>
    <header className="site-header">
      <a href="#main" className="identity" aria-label="Millionaire Blueprint, jump to experience"><span className="identity-mark" aria-hidden="true">M<span>∕</span>B</span><span>millionaire blueprint</span></a>
      <div className="header-progress"><span className="technical-label">{mode === 'build' ? 'ASSESSMENT' : 'EXPLORATION'}</span><strong>{mode === 'build' ? `${String(step + 1).padStart(2, '0')} / ${String(TOTAL_QUESTIONS).padStart(2, '0')}` : 'COMPLETE'}</strong></div>
    </header>

    <main id="main" className="journey-window">
      <motion.div className="journey-track" initial={false}
        animate={{ x: smallScreen ? '0%' : mode === 'explore' ? '-33.333333%' : '0%' }}
        transition={{ duration: reducedMotion || smallScreen ? 0 : 0.9, ease: [0.22, 1, 0.36, 1] }}>
        <section className="journey-pane question-pane" aria-label="Assessment" aria-hidden={mode === 'explore'} inert={mode === 'explore'}>
          <div className="pane-content assessment-content">
            <div className="section-index"><span>01 / BUILD</span><span>{Math.round(step / TOTAL_QUESTIONS * 100)}% COMPLETE</span></div>
            <div className="thin-progress" role="progressbar" aria-label="Assessment progress" aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={step}><span style={{ width: `${step / TOTAL_QUESTIONS * 100}%` }} /></div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={current.id} className="question-content" initial={reducedMotion ? false : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: reducedMotion ? 0 : .18 }}>
                <div className="context-label">{MODULES.find(m => m.id === current.moduleId)?.name}</div>
                <h1>{current.title}</h1>
                <p className="question-help">{current.help}</p>
                <QuestionField key={current.id} question={current} value={currentAnswer} error={error} onChange={updateAnswer}/>
              </motion.div>
            </AnimatePresence>
            <div className="assessment-footer"><button type="button" className="quiet-action" onClick={previous} disabled={step === 0}>Back</button>
              <button type="button" className="primary-action" onClick={next}>{step === TOTAL_QUESTIONS - 1 ? 'Explore your blueprint' : 'Continue'} <span aria-hidden="true">→</span></button></div>
            <p className="privacy-line">Amounts in USD for the model. Your answers stay in this tab; the four model inputs are sent to your configured inference API after completion.</p>
          </div>
        </section>

        <section className="journey-pane object-pane" aria-label="Living blueprint visualization">
          <Blueprint revealedCount={revealedCount} selectedId={mode === 'explore' ? selectedId : null} onSelect={id => { setSelectedId(id); setView('overview') }} interactive={mode === 'explore'} />
          <div className="object-footline" aria-hidden="true"><span>FINANCIAL SYSTEM / 07 MODULES</span><span>{mode === 'build' ? 'ASSEMBLING' : 'INTERACTIVE'}</span></div>
        </section>

        <section className="journey-pane results-pane" aria-label="Results and exploration" aria-hidden={mode === 'build'} inert={mode === 'build'}>
          <div className="pane-content results-content">
            <div className="section-index"><span>02 / EXPLORE</span><button type="button" onClick={() => editModule(selectedId)}>Edit answers</button></div>
            <div className="tab-list" aria-label="Explore your results">
              {([['overview','Explore'], ['experiment','What if'], ['reference','Real data']] as const).map(([key,label]) =>
                <button key={key} type="button" aria-pressed={view === key} className={view === key ? 'tab-active' : ''} onClick={() => setView(key)}>{label}</button>)}
            </div>
            {view === 'overview' && <div className="result-tab" >
              <h2 tabIndex={-1} ref={resultHeadingRef}>Your financial picture, in pieces.</h2>
              <p className="body-note">Select a component on the blueprint or below to see what it represents.</p>
              <div className="metric-pair">
                <NumericSummary label="SYNTHETIC MODEL MATCH" value={modelResult ? `${modelResult.scenario_score.toFixed(1)}%` : '—'}
                  pending={modelStatus === 'loading' || (modelStatus === 'idle' && !modelResult)}
                  note="Pattern within generated profiles—not future odds" />
                <NumericSummary label="PROJECTED PATH · $1M INVESTED" value={formatTargetTime(scenarioProjection?.monthsToTarget ?? null)}
                  note="Constant-return scenario; not total net worth" />
              </div>
              {modelStatus === 'error' && <div className="status-error" role="alert"><strong>Model offline.</strong> {modelError}. The investment projection still works. <span>Start the local FastAPI server to restore this result.</span></div>}
              {modelResult?.scenario_notices.length ? <p className="model-caution" role="note">Model coverage: {modelResult.scenario_notices.join(' ')}</p> : null}
              <div className="module-picker" aria-label="Select a blueprint module">
                {MODULES.map((m, index) => <button key={m.id} type="button" aria-pressed={selectedId === m.id} onClick={() => setSelectedId(m.id)}>{String(index+1).padStart(2,'0')}<span>{m.shortName}</span></button>)}
              </div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.section className="selected-detail" key={selectedId} initial={reducedMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .16 }}>
                  <span className="technical-label">SELECTED COMPONENT / {String(MODULES.indexOf(selected)+1).padStart(2,'0')}</span>
                  <h3>{selected.name}</h3><p>{selected.description}</p>
                  <div className="answer-lines">{selectedQuestions.map(question => <div key={question.id}><span>{question.title}</span><strong>{displayAnswer(question, answers[question.id as QuestionId])}</strong></div>)}</div>
                  {inputMap[selectedId] && <button type="button" className="inline-action" onClick={() => setView('experiment')}>Experiment with this factor <span aria-hidden="true">→</span></button>}
                  {!inputMap[selectedId] && <p className="fine-print">This component is descriptive in v1; it doesn't independently change the model or calculator.</p>}
                </motion.section>
              </AnimatePresence>
              <p className="model-caution">The model describes existing millionaire labels in synthetic profiles. Adjusting an input doesn't establish cause and effect.</p>
            </div>}

            {view === 'experiment' && scenario && <div className="result-tab" >
              <h2>Try a different set of assumptions.</h2><p className="body-note">Change one number. The model and projection update independently; the dotted path is your original baseline.</p>
              <div className="scenario-readout">
                <NumericSummary label="PATH TO $1M INVESTED" value={formatTargetTime(scenarioProjection?.monthsToTarget ?? null)} note={`Starting scenario: ${formatTargetTime(baselineProjection?.monthsToTarget ?? null)}`} />
                <NumericSummary label="SYNTHETIC PATTERN" value={modelResult ? `${modelResult.scenario_score.toFixed(1)}%` : '—'}
                  pending={modelStatus === 'loading' && !modelResult}
                  note={modelStatus === 'loading' ? 'Recalculating…' : modelResult ? `${modelResult.delta_percentage_points >= 0 ? '+' : ''}${modelResult.delta_percentage_points.toFixed(1)} points from baseline` : 'Model not available'} />
              </div>
              <div className="scenario-controls">
                <ControlledNumber id="whatif-monthly" label="Invest each month" value={scenario.monthlyInvestment} min={0} max={100000} step={50} suffix="USD" hint="Changes model + investment path" onChange={n => adjust('monthlyInvestment', n, 'investing')} />
                <ControlledNumber id="whatif-balance" label="Already invested" value={scenario.startingBalance} min={0} max={20000000} step={1000} suffix="USD" hint="Changes investment path only" onChange={n => adjust('startingBalance', n, 'investing')} />
                <ControlledNumber id="whatif-return" label="Assumed annual return" value={scenario.annualReturnPercent} min={-5} max={12} step={.5} suffix="%" hint="Hypothetical, constant rate" onChange={n => adjust('annualReturnPercent', n, 'horizon')} />
                <details className="secondary-controls"><summary>More model inputs</summary>
                  <ControlledNumber id="whatif-income" label="Annual income" value={scenario.annualIncome} min={0} max={2000000} step={1000} suffix="USD" hint="Synthetic model only" onChange={n => adjust('annualIncome', n, 'income')} />
                  <ControlledNumber id="whatif-saving" label="Savings rate" value={scenario.savingsRatePercent} min={-20} max={100} step={1} suffix="%" hint="Synthetic model only; doesn't automatically add to investments" onChange={n => adjust('savingsRatePercent', n, 'savings')} />
                </details>
              </div>
              <ProjectionChart baseline={baselineProjection} scenario={scenarioProjection}/>
              <div className="experiment-actions"><span>{hasScenarioChange ? 'Modified scenario' : 'Showing your original answers'}</span><button type="button" className="quiet-action" onClick={() => setScenario(makeScenario(answers))}>Reset scenario</button></div>
              <p className="method-footnote">Calculations use end-of-month contributions and an assumed constant return. No inflation, taxes, fees, withdrawals or market volatility. Returns aren't guaranteed; figures are nominal USD.</p>
            </div>}

            {view === 'reference' && <div  className="result-tab"><ReferencePanel />
              <details className="secondary-controls method-detail"><summary>How does the synthetic model work?</summary>
                <p className="body-note">A random forest was trained on generated financial profiles. Its output estimates the share of trees voting for the existing millionaire label in that synthetic distribution—not your chance of future wealth.</p>
                {modelResult && <div className="importance-table"><span className="technical-label">GLOBAL PERMUTATION IMPORTANCE / SYNTHETIC VALIDATION DATA</span>
                  {modelResult.model.global_importance.map(item => <div key={item.feature}><span>{FEATURE_LABELS[item.feature] ?? item.feature}</span><strong>{item.brier_increase.toFixed(4)}</strong></div>)}</div>}
                <p className="fine-print">Feature importance is global, not a personalized recommendation or evidence of causation.</p>
              </details>
              {rangeNotices.length > 0 && <p className="model-caution">Your initial answers lie outside some synthetic training ranges: {rangeNotices.join(' ')}</p>}
            </div>}
            <div className="end-actions"><button type="button" className="quiet-action" onClick={exportResults}>Export my results (JSON)</button><button type="button" className="quiet-action" onClick={() => { setMode('build'); setStep(0); setAnswers({}); setScenario(null); setModelResult(null); setModelStatus('idle') }}>Start again</button></div>
          </div>
        </section>
      </motion.div>
    </main>
  </div>
}
