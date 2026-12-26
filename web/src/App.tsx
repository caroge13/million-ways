import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import Blueprint from './components/Blueprint'
import QuestionField from './components/QuestionField'
import ProjectionChart from './components/ProjectionChart'
import { MODULES, type ModuleId } from './data/modules'
import {
  QUESTIONS, TOTAL_QUESTIONS, completedModuleCount, displayAnswer, getRangeNotices,
  isComplete, toM1Inputs, toProjectionSeed, validateAnswer, type Answers, type QuestionId,
} from './data/assessment'
import { requestPatternAnalysis, type ModelResponse, type ModelInputs } from './data/modelApi'
import { calculateProjection, DEFAULT_RETURN_PERCENT, formatTargetTime, money, type Scenario } from './data/projection'

type Mode = 'build' | 'explore'
type Status = 'idle' | 'loading' | 'ready' | 'error'
type ScenarioKey = keyof Scenario

const FEATURE_LABELS: Record<string, string> = {
  total_annual_income: 'Annual income', savings_rate: 'Savings rate',
  age: 'Age', monthly_investment_amount: 'Monthly investment',
}

function makeScenario(answers: Answers): Scenario {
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
  age: baseline.age, // age is background context, never a 'habit' lever
  total_annual_income: scenario.annualIncome,
  savings_rate: scenario.savingsRatePercent / 100,
  monthly_investment_amount: scenario.monthlyInvestment,
})

function Lever({ label, value, min, max, step, note, onChange, id }:
  { label: string; value: number | null; min: number; max: number; step: number; note: string; id: string; onChange: (value: number | null) => void }) {
  return <label className="lever" htmlFor={id}>
    <span className="lever-label">{label}</span>
    <input id={id} type="number" inputMode="decimal" value={value ?? ''} min={min} max={max} step={step}
      placeholder={value === null ? 'Enter an amount' : undefined}
      onChange={event => {
        const raw = event.currentTarget.value
        if (raw.trim() === '') { onChange(null); return }
        const numeric = Number(raw)
        if (Number.isFinite(numeric)) onChange(Math.max(min, Math.min(max, numeric)))
      }} />
    <span className="lever-note">{note}</span>
  </label>
}

export default function App() {
  const [mode, setMode] = useState<Mode>('build')
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Answers>({})
  const [selectedId, setSelectedId] = useState<ModuleId>('income')
  const [showValidation, setShowValidation] = useState(false)
  const [scenario, setScenario] = useState<Scenario | null>(null)
  const [modelStatus, setModelStatus] = useState<Status>('idle')
  const [modelResult, setModelResult] = useState<ModelResponse | null>(null)
  const [modelError, setModelError] = useState('')
  const reducedMotion = useReducedMotion()

  const current = QUESTIONS[step]
  const ready = isComplete(answers)
  const revealedCount = mode === 'explore' ? MODULES.length : completedModuleCount(answers)
  const currentAnswer = answers[current.id as QuestionId]
  const error = showValidation ? validateAnswer(current, currentAnswer) : null
  const currentModule = MODULES.find(module => module.id === current.moduleId) ?? MODULES[0]
  const selected = MODULES.find(module => module.id === selectedId) ?? MODULES[0]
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

  useEffect(() => {
    if (mode !== 'explore' || !baselineModel || !scenarioModel) return
    const controller = new AbortController()
    setModelStatus('loading')
    setModelResult(null) // don't display stale data as if it belonged to the new scenario
    setModelError('')
    const timer = window.setTimeout(() => {
      requestPatternAnalysis(baselineModel, scenarioModel, controller.signal)
        .then(result => { if (!controller.signal.aborted) { setModelResult(result); setModelStatus('ready') } })
        .catch(cause => {
          if (controller.signal.aborted) return
          setModelStatus('error')
          setModelError(cause instanceof Error ? cause.message : 'The model API is unavailable.')
        })
    }, 300)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [mode, baselineModel, scenarioModel])

  const updateAnswer = (value: string) => {
    setAnswers(previous => ({ ...previous, [current.id]: value }))
    setShowValidation(false)
  }
  const enterExplore = () => {
    if (!ready) return
    setScenario(makeScenario(answers))
    setSelectedId('income')
    setMode('explore')
  }
  const next = () => {
    const issue = validateAnswer(current, currentAnswer)
    if (issue) { setShowValidation(true); return }
    setShowValidation(false)
    if (step === TOTAL_QUESTIONS - 1) enterExplore()
    else setStep(value => value + 1)
  }
  const previous = () => { setShowValidation(false); setStep(value => Math.max(0, value - 1)) }
  const reset = () => {
    setMode('build'); setStep(0); setAnswers({}); setSelectedId('income');
    setScenario(null); setShowValidation(false); setModelResult(null); setModelStatus('idle')
  }
  const editModule = (moduleId: ModuleId) => {
    setStep(Math.max(0, QUESTIONS.findIndex(q => q.moduleId === moduleId)))
    setMode('build'); setShowValidation(false)
  }
  const adjust = (key: ScenarioKey, value: number | null, moduleId: ModuleId) => {
    setScenario(previous => previous ? { ...previous, [key]: value } : previous)
    setSelectedId(moduleId)
  }
  const exportResults = () => {
    const record = {
      schema: 'millionaire-blueprint-m4-v1', generated_at: new Date().toISOString(),
      disclaimer: 'An educational experiment. Synthetic ML scores are not future wealth probabilities. Investment growth calculations are hypothetical.',
      answers, baseline_classifier_inputs: baselineModel, what_if_classifier_inputs: scenarioModel,
      synthetic_model_result: modelResult,
      projection_assumptions: { baseline: { ...baselineSeed, annual_return_percent: DEFAULT_RETURN_PERCENT }, scenario },
      projection_results: {
        baseline_months_to_1m_invested: baselineProjection?.monthsToTarget ?? null,
        scenario_months_to_1m_invested: scenarioProjection?.monthsToTarget ?? null,
      },
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a'); link.href = url; link.download = 'millionaire-blueprint-results.json'; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="app-shell" data-theme="dark">
    <div className="ambient ambient-left" aria-hidden="true" />
    <div className="ambient ambient-right" aria-hidden="true" />
    <div className="page-wrap">
      <header className="topbar">
        <div className="brand"><div className="brand-symbol" aria-hidden="true"><span /><span /><span /></div><div>
          <span className="brand-name">millionaire<span className="brand-light">/</span>blueprint</span>
          <span className="brand-caption">Your money. Your moving picture.</span>
        </div></div>
        <div className="topbar-actions"><span className="prototype-pill"><span className="live-dot" /> M4 · WORKING MODEL + SIMULATOR</span></div>
      </header>
      <div className="intro-row"><div>
        <div className="eyebrow"><span className="eyebrow-line" /> BUILD A FINANCIAL PROFILE · EXPLORE THE PARTS</div>
        <h1>Every choice adds <em>a piece.</em></h1>
        <p className="intro-description">Build a financial blueprint, inspect its modules, and experiment with what-if scenarios. The object is a metaphor—not a credit score.</p>
      </div><div className="mode-selector" role="group" aria-label="Assessment modes">
        <button type="button" className={mode === 'build' ? 'active' : ''} onClick={() => { setMode('build'); setShowValidation(false) }} aria-pressed={mode === 'build'}>01 · Build</button>
        <button type="button" disabled={!ready} title={ready ? 'Inspect your completed blueprint' : 'Finish the assessment to unlock exploration'} className={mode === 'explore' ? 'active' : ''} onClick={enterExplore} aria-pressed={mode === 'explore'}>02 · Explore</button>
      </div></div>

      <main className="experience-grid">
        <Blueprint revealedCount={revealedCount} selectedId={mode === 'explore' ? selectedId : null} onSelect={setSelectedId} interactive={mode === 'explore'} />
        <section className="detail-panel" aria-label={mode === 'build' ? 'Financial assessment' : 'Completed profile'}>
          <AnimatePresence mode="wait" initial={false}>
            {mode === 'build' ? <motion.div key={`build-${step}`} className="panel-content" initial={reducedMotion ? false : { opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.20 }}>
              <div className="panel-topline"><span className="mini-label">THE BUILD</span><span className="panel-step">QUESTION {String(step + 1).padStart(2, '0')} / {String(TOTAL_QUESTIONS).padStart(2, '0')}</span></div>
              <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL_QUESTIONS} aria-valuenow={step} aria-label="Assessment progress"><span style={{ width: `${(step / TOTAL_QUESTIONS) * 100}%` }} /></div>
              <span className="panel-module-label" style={{ color: currentModule.color }}>{currentModule.name.toUpperCase()}</span>
              <h2>{current.title}</h2>
              <p className="panel-helper">{current.help}</p>
              <QuestionField question={current} value={currentAnswer} error={error} onChange={updateAnswer} />
              <div className="panel-actions"><button type="button" className="text-button" onClick={previous} disabled={step === 0}>← Back</button>
                <button type="button" className="primary-button" onClick={next}>{step === TOTAL_QUESTIONS - 1 ? 'Explore my blueprint' : 'Next question'} <span aria-hidden="true">↗</span></button></div>
              <p className="prototype-note">Amounts are USD. Answers stay in this browser tab and are sent to your local model API only after completion.</p>
            </motion.div> : <motion.div key={`explore-${selected.id}`} className="panel-content" initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.18 }}>
              <div className="panel-topline"><span className="mini-label">YOUR COMPLETED PROFILE</span><span className="panel-step">MODULE {String(MODULES.indexOf(selected) + 1).padStart(2, '0')} / 07</span></div>
              <div className="complete-banner"><span className="complete-star">✳</span><div><strong>Seven modules. One financial picture.</strong><span>Rotate the blueprint, then select a component.</span></div></div>
              <span className="panel-module-label" style={{ color: selected.color }}>{selected.label.toUpperCase()}</span>
              <h2>{selected.name}<span className="selected-symbol" style={{ color: selected.color }}>{selected.symbol}</span></h2>
              <p className="panel-helper detail-description">{selected.description}</p>
              <div className="answers-review" aria-label={`${selected.name} answers`}>
                {selectedQuestions.map(question => <div className="answer-row" key={question.id}><span>{question.title}</span><strong>{displayAnswer(question, answers[question.id as QuestionId])}</strong></div>)}
              </div>
              <div className="insight-card"><span className="insight-kicker">EXPERIMENT · BEYOND THE MODEL</span><p>{selected.prompt}</p></div>
              <div className="panel-actions explore-actions"><button type="button" className="text-button" onClick={() => editModule(selectedId)}>✎ Edit this module</button><button type="button" className="text-button" onClick={reset}>↶ Restart</button></div>
            </motion.div>}
          </AnimatePresence>
        </section>
      </main>

      {mode === 'explore' && scenario && <>
        <section className="m4-section" aria-labelledby="results-title">
          <div className="m4-section-heading"><div><span className="mini-label">TWO DIFFERENT QUESTIONS. TWO DIFFERENT METHODS.</span><h2 id="results-title">Your blueprint, in context.</h2></div><button type="button" onClick={exportResults} className="contract-export">↓ Export results (JSON)</button></div>
          <div className="result-grid">
            <article className="result-card"><div className="result-topline"><span>01 / SYNTHETIC MODEL</span><span className="result-method">RANDOM FOREST</span></div><h3>Pattern score</h3>
              {modelStatus === 'ready' && modelResult ? <>
                <div className="result-number">{modelResult.scenario_score.toFixed(1)}<small>%</small></div>
                <p className="result-change">Starting profile: {modelResult.baseline_score.toFixed(1)}% · Change: {modelResult.delta_percentage_points > 0 ? '+' : ''}{modelResult.delta_percentage_points.toFixed(1)} percentage points</p>
              </> : <div className="result-pending" role="status">{modelStatus === 'loading' ? 'Calculating synthetic-model pattern…' : 'Model unavailable'}</div>}
              <p className="result-explainer">Likelihood of the <strong>existing millionaire label within this artificial dataset</strong>, not your odds of becoming a millionaire.</p>
              {modelStatus === 'error' && <p className="api-warning" role="alert">Python model API unavailable: {modelError}. Start the local API following <code>M4_SETUP.md</code>. The financial projection still works.</p>}
              {modelResult && modelResult.scenario_notices.length > 0 && <ul className="notice-list">{modelResult.scenario_notices.map(warning => <li key={warning}>{warning}</li>)}</ul>}
            </article>
            <article className="result-card"><div className="result-topline"><span>02 / FINANCIAL MATH</span><span className="result-method">HYPOTHETICAL</span></div><h3>Path to $1M invested</h3>
              <div className="result-number projection-number">{scenarioProjection ? formatTargetTime(scenarioProjection.monthsToTarget) : 'Needs a balance'}</div>
              <p className="result-change">Starting path: {baselineProjection ? formatTargetTime(baselineProjection.monthsToTarget) : 'Needs a balance'}</p>
              <p className="result-explainer">Time for your <strong>invested account balance</strong> to reach $1 million under constant growth assumptions. Not total net worth, not a guarantee.</p>
              {baselineSeed.starting_invested_balance_usd === null && <p className="result-explainer" role="note"><strong>Starting balance assumption:</strong> You skipped this question, so the calculator uses $0 invested initially. Edit “Current invested balance” below to change the what-if path.</p>}
            </article>
          </div>
          {rangeNotices.length > 0 && <div className="range-notice"><strong>Baseline data coverage</strong><ul>{rangeNotices.map(item => <li key={item}>{item}</li>)}</ul></div>}
        </section>

        <section className="m4-section what-if-section" aria-labelledby="whatif-title">
          <div className="m4-section-heading"><div><span className="mini-label">THE INTERACTIVE PART</span><h2 id="whatif-title">What if you changed a piece?</h2><p>Adjust your starting profile to test scenarios. The baseline stays unchanged for comparison.</p></div><button type="button" className="text-button" onClick={() => setScenario(makeScenario(answers))}>↶ Reset to my answers</button></div>
          <div className="what-if-grid">
            <div className="levers-card"><div className="lever-group-title">Model and projection</div>
              <Lever id="lever-invest" label="Monthly investment (USD)" value={scenario.monthlyInvestment} min={0} max={100000} step={50} note="Updates both: model + investment projection" onChange={value => adjust('monthlyInvestment', value ?? 0, 'investing')} />
              <Lever id="lever-income" label="Annual income (USD)" value={scenario.annualIncome} min={0} max={2000000} step={1000} note="Updates synthetic model only" onChange={value => adjust('annualIncome', value ?? 0, 'income')} />
              <Lever id="lever-saving" label="Savings rate (%)" value={scenario.savingsRatePercent} min={-20} max={100} step={1} note="Updates synthetic model only; does not automatically change investing" onChange={value => adjust('savingsRatePercent', value ?? 0, 'savings')} />
              <div className="lever-group-title lever-group-second">Projection assumptions only</div>
              <Lever id="lever-start" label="Current invested balance (USD)" value={scenario.startingBalance} min={0} max={20000000} step={1000} note="If skipped earlier, enter a starting amount; 0 is valid" onChange={value => adjust('startingBalance', value, 'investing')} />
              <Lever id="lever-growth" label="Hypothetical annual return (%)" value={scenario.annualReturnPercent} min={-5} max={12} step={0.5} note="Constant annual growth assumption—not a prediction" onChange={value => adjust('annualReturnPercent', value ?? 0, 'horizon')} />
            </div>
            <div className="chart-card"><div className="chart-card-heading"><h3>Investment balance over time</h3><p>Baseline: your answers at 5% assumed annual growth · What-if: your edited scenario</p></div>
              <ProjectionChart baseline={baselineProjection} scenario={scenarioProjection} />
              <div className="formula-note"><strong>What moves the lines:</strong> Monthly investment, current invested balance, and assumed annual return. Income and savings rate change the synthetic model score only. <strong>How it works:</strong> Each month, invested balance grows by an effective monthly rate, then your contribution is added. Contributions stay constant. Returns are hypothetical, with no fees, taxes, withdrawals, inflation, or market volatility.</div>
            </div>
          </div>
        </section>

        <section className="m4-section" aria-labelledby="explain-title"><div className="m4-section-heading"><div><span className="mini-label">MODEL TRANSPARENCY</span><h2 id="explain-title">What's driving the model?</h2></div></div>
          <div className="model-explain-grid"><div className="model-explain-card"><p>Global permutation importance on the <strong>synthetic validation data</strong>. Larger values mean shuffling the feature harmed the model's Brier score more. These are <strong>not personalized causes</strong>, nor proof a habit will build wealth.</p>
            {modelResult ? <ol className="importance-list">{modelResult.model.global_importance.map(row => <li key={row.feature}><span>{FEATURE_LABELS[row.feature] ?? row.feature}</span><strong>+{row.brier_increase.toFixed(4)}</strong></li>)}</ol> : <p className="model-quiet">Start the Python API to see the fitted model's measured feature reliance.</p>}
          </div><div className="model-explain-card"><h3>Why two outputs?</h3><p><strong>Pattern score</strong> comes from a random forest trained on generated profiles, whose labels describe current millionaire status.</p><p><strong>Investment timeline</strong> is transparent compound-growth math; it does not use the ML model. This avoids pretending simulated associations prove future outcomes.</p><p className="model-quiet">No accounts. Inputs are only sent to the local API for the model request and aren't stored by this app.</p></div></div>
        </section>
      </>}

      <section className="modules-panel" aria-label="Blueprint modules">
        <div className="module-strip-heading"><div><span className="mini-label">THE COMPONENTS</span><h3>Your blueprint, piece by piece.</h3></div><div className="modules-count">{revealedCount} <span>/ 7 REVEALED</span></div></div>
        <div className="module-strip">{MODULES.map((module, index) => {
          const active = index < revealedCount
          const selectedModule = mode === 'explore' && selectedId === module.id
          return <button key={module.id} type="button" disabled={mode !== 'explore'} className={`module-tile ${active ? 'unlocked' : ''} ${selectedModule ? 'selected' : ''}`} style={{ '--module-accent': module.color } as CSSProperties} aria-label={`${module.name}: ${mode === 'explore' ? 'view details' : active ? 'revealed' : 'not yet revealed'}`} aria-pressed={mode === 'explore' ? selectedModule : undefined} onClick={() => setSelectedId(module.id)}><span className="tile-sigil">{active ? module.symbol : '·'}</span><span className="tile-label">{module.shortName}</span><span className="tile-marker">{active ? '●' : '○'}</span></button>
        })}</div>
      </section>
      <footer className="page-footer"><span>MAKING FINANCIAL JOURNEYS FEEL LESS COMPLICATED.</span><span>Educational experiment · Synthetic model + hypothetical math · No accounts</span></footer>
    </div>
  </div>
}
