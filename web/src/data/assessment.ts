/** M3: Single source of truth for the assessment and its data contract.
 * The saved M1 classifier was trained on just four synthetic-data predictors.
 * Extra answers support descriptive modules and a separate projection.
 * Once complete, the four ML inputs are sent to the local Python API.
 * No accounts, persistence, or analytics are implemented.
 */
import type { ModuleId } from './modules'
import { toUsd, type Currency } from './currency'

export const SKIPPED = '__skipped__' as const
export type Answers = Partial<Record<QuestionId, string>>
export type Choice = { value: string; label: string }
export type Question = {
  id: string
  moduleId: ModuleId
  title: string
  help: string
  kind: 'number' | 'choice'
  required: boolean
  choices?: readonly Choice[]
  min?: number
  max?: number
  step?: number
  unit?: string
  placeholder?: string
  note?: string
}

const yesNo = [{ value: '1', label: 'Yes' }, { value: '0', label: 'No' }]
export const QUESTIONS = [
  {
    id: 'age', moduleId: 'income', title: 'How old are you?',
    help: 'Time affects current wealth comparisons. Your age is context, not a habit to improve.',
    kind: 'number', required: true, min: 18, max: 100, step: 1, unit: 'years', placeholder: 'e.g. 25',
  },
  {
    id: 'total_annual_income', moduleId: 'income', title: 'Roughly how much do you earn each year?',
    help: 'Your income before taxes. An estimate is fine, including zero.',
    kind: 'number', required: true, min: 0, max: 2000000, step: 100, unit: 'USD / year', placeholder: 'e.g. 65000',
  },
  {
    id: 'employment_status', moduleId: 'income', title: 'What best describes your employment?',
    help: 'Choose the closest fit for your situation right now.',
    kind: 'choice', required: true, choices: [
      { value: 'Employed Full-time', label: 'Full-time employed' },
      { value: 'Employed Part-time', label: 'Part-time employed' },
      { value: 'Self-employed', label: 'Self-employed / freelance' },
      { value: 'Business Owner', label: 'Business owner' },
      { value: 'Student', label: 'Student' },
      { value: 'Unemployed', label: 'Not currently employed' },
      { value: 'Retired', label: 'Retired' },
    ],
  },
  {
    id: 'savings_rate', moduleId: 'savings', title: 'What percentage of income do you save?',
    help: 'About how much of your income do you usually put aside? Enter 15 for 15%.',
    kind: 'number', required: true, min: -20, max: 100, step: 0.5, unit: '% of income', placeholder: 'e.g. 15',
  },
  {
    id: 'automatic_savings', moduleId: 'savings', title: 'Do you automatically transfer money into savings?',
    help: 'A habitual saving mechanism, even if the amount is small.',
    kind: 'choice', required: true, choices: yesNo,
  },
  {
    id: 'monthly_investment_amount', moduleId: 'investing', title: 'How much do you invest each month?',
    help: 'Include money you put into investments each month. Not investing yet? Enter 0.',
    kind: 'number', required: true, min: 0, max: 100000, step: 10, unit: 'USD / month', placeholder: 'e.g. 350',
  },
  {
    id: 'investment_frequency', moduleId: 'investing', title: 'How often do you invest?',
    help: 'Select the pattern closest to what you currently do.', kind: 'choice', required: true,
    choices: ['Never','Rarely','Monthly','Weekly','Daily'].map(value => ({value,label:value})),
  },
  {
    id: 'starting_invested_balance', moduleId: 'investing', title: 'What is your current invested balance?',
    help: 'How much do you have invested so far? We’ll use this to show one possible path to $1 million.',
    kind: 'number', required: false, min: 0, max: 20000000, step: 100, unit: 'USD currently invested', placeholder: 'e.g. 5000',
    note: 'It is okay not to know this yet.',
  },
  {
    id: 'high_interest_debt', moduleId: 'debt', title: 'How much high-interest debt do you have?',
    help: 'Think credit-card balances or other expensive loans. Enter 0 if none; skip if you do not know.',
    kind: 'number', required: false, min: 0, max: 2000000, step: 100, unit: 'USD', placeholder: 'e.g. 0',
  },
  {
    id: 'credit_card_payment_behavior', moduleId: 'debt', title: 'How do you usually pay your credit card?',
    help: 'Choose what you typically do. No credit card? That’s an option too.',
    kind: 'choice', required: true, choices: [
      { value: 'Always Full', label: 'Pay the full statement balance' },
      { value: 'Sometimes Full', label: 'Sometimes pay in full' },
      { value: 'Minimum Only', label: 'Pay the minimum' },
      { value: 'Late', label: 'Sometimes pay late' },
      { value: 'Not Applicable', label: 'I do not use a credit card' },
    ],
  },
  {
    id: 'emergency_fund_months', moduleId: 'stability', title: 'How long could your emergency fund cover expenses?',
    help: 'Approximate months of essential expenses you could cover without new income.',
    kind: 'number', required: false, min: 0, max: 60, step: 0.5, unit: 'months', placeholder: 'e.g. 3',
  },
  {
    id: 'budgeting_frequency', moduleId: 'habits', title: 'How often do you review your budget?',
    help: 'There’s no right answer—just choose the closest fit.',
    kind: 'choice', required: true,
    choices: ['Never','Rarely','Monthly','Weekly','Daily'].map(value => ({value,label:value})),
  },
  {
    id: 'financial_goal_setting', moduleId: 'horizon', title: 'Do you have a financial goal in mind?',
    help: 'This could be financial security, more autonomy over your time, or a particular money milestone.',
    kind: 'choice', required: true, choices: yesNo,
  },
] as const satisfies readonly Question[]

export type QuestionId = (typeof QUESTIONS)[number]['id']
export const TOTAL_QUESTIONS = QUESTIONS.length

export function getQuestion(id: QuestionId): Question {
  const question = QUESTIONS.find(q => q.id === id)
  if (!question) throw new Error(`Unknown question ${id}`)
  return question
}

export function validateAnswer(question: Question, raw: string | undefined): string | null {
  if (raw === SKIPPED) return question.required ? 'This question is required.' : null
  if (raw === undefined || raw.trim() === '') return question.kind === 'number' ? 'Enter an answer to continue.' : 'Choose an answer to continue.'
  if (question.kind === 'choice') {
    return question.choices?.some(choice => choice.value === raw) ? null : 'Choose a valid option.'
  }
  const numeric = Number(raw)
  if (!Number.isFinite(numeric)) return 'Enter a valid number.'
  if (question.min !== undefined && numeric < question.min) return `Enter at least ${question.min}.`
  if (question.max !== undefined && numeric > question.max) return `Enter at most ${question.max}.`
  if (question.step === 1 && !Number.isInteger(numeric)) return 'Enter a whole number.'
  return null
}

export function isAnswered(question: Question, answers: Answers): boolean {
  return validateAnswer(question, answers[question.id as QuestionId]) === null
}

export function completedModuleCount(answers: Answers): number {
  const ids: ModuleId[] = ['income','savings','investing','debt','stability','habits','horizon']
  let count = 0
  for (const id of ids) {
    if (!QUESTIONS.filter(q => q.moduleId === id).every(q => isAnswered(q, answers))) break
    count += 1
  }
  return count
}

export function isComplete(answers: Answers): boolean {
  return QUESTIONS.every(q => isAnswered(q, answers))
}

function num(answers: Answers, id: QuestionId): number | null {
  const raw = answers[id]
  if (raw === undefined || raw === SKIPPED || raw.trim() === '') return null
  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

/** The exact four column names and units expected by the M1 random-forest pipeline. */
export function toM1Inputs(answers: Answers, currency: Currency = 'USD', usdToCad = 1) {
  if (!isComplete(answers)) return null
  const age = num(answers, 'age')
  const income = num(answers, 'total_annual_income')
  const savings = num(answers, 'savings_rate')
  const investing = num(answers, 'monthly_investment_amount')
  if ([age,income,savings,investing].some(value => value === null)) return null
  return {
    age: age as number,
    total_annual_income: toUsd(income as number, currency, usdToCad),
    savings_rate: (savings as number) / 100,  // user inputs 15; M1 expects 0.15
    monthly_investment_amount: toUsd(investing as number, currency, usdToCad),
  }
}

/** M4 investment projection: returns are chosen by the user at runtime. */
export function toProjectionSeed(answers: Answers) {
  return {
    starting_invested_balance: num(answers, 'starting_invested_balance'),
    monthly_investment: num(answers, 'monthly_investment_amount'),
    annual_income: num(answers, 'total_annual_income'),
    reported_savings_rate_percent: num(answers, 'savings_rate'),
  }
}

export function getRangeNotices(answers: Answers, currency: Currency = 'USD', usdToCad = 1): string[] {
  const values = toM1Inputs(answers, currency, usdToCad)
  if (!values) return []
  const warnings: string[] = []
  if (values.age < 22 || values.age > 85) warnings.push('Your age is outside the range of the M1 synthetic sample (22–85).')
  if (values.total_annual_income < 6604 || values.total_annual_income > 1224144) warnings.push('Your income is outside the range of the M1 synthetic sample.')
  if (values.savings_rate < -0.165 || values.savings_rate > 0.744) warnings.push('Your savings rate is outside the range of the M1 synthetic sample.')
  if (values.monthly_investment_amount > 21495) warnings.push('Your monthly investing amount is above the range of the M1 synthetic sample.')
  return warnings
}

export function displayAnswer(question: Question, raw: string | undefined, currency: 'USD' | 'CAD' = 'USD'): string {
  if (raw === SKIPPED || raw === undefined || raw === '') return 'Not provided'
  if (question.kind === 'choice') return question.choices?.find(choice => choice.value === raw)?.label ?? raw
  const value = Number(raw)
  const formatted = Number.isFinite(value) ? value.toLocaleString('en-US') : raw
  if (question.unit?.startsWith('USD')) return `${currency === 'CAD' ? 'C$' : 'US$'}${formatted}`
  if (question.unit?.startsWith('%')) return `${formatted}%`
  if (question.unit === 'years') return `${formatted} years`
  if (question.unit === 'months') return `${formatted} months`
  return formatted
}
