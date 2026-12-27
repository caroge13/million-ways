/**
 * A deliberately transparent, deterministic projection: not an ML model.
 * We project an INVESTMENT BALANCE, not a person's total net worth.
 * Growth is a user-selected hypothetical constant effective annual rate.
 * Contributions arrive at the end of each month. No inflation, fees, taxes,
 * volatility, or withdrawals are modeled. All values are nominal in the user-selected currency.
 */
export const TARGET_AMOUNT = 1_000_000
export const MAX_YEARS = 80
export const DEFAULT_RETURN_PERCENT = 5

export type Scenario = {
  annualIncome: number
  savingsRatePercent: number
  monthlyInvestment: number
  startingBalance: number | null
  annualReturnPercent: number
}

export type Point = { year: number; balance: number }
export type ProjectionResult = {
  reached: boolean
  monthsToTarget: number | null
  yearsToTarget: number | null
  valueAt40Years: number
  series: Point[]
}

export function calculateProjection(input: Pick<Scenario, 'startingBalance' | 'monthlyInvestment' | 'annualReturnPercent'>): ProjectionResult | null {
  const { startingBalance, monthlyInvestment, annualReturnPercent } = input
  if (startingBalance === null || !Number.isFinite(startingBalance) || startingBalance < 0 ||
    !Number.isFinite(monthlyInvestment) || monthlyInvestment < 0 ||
    !Number.isFinite(annualReturnPercent) || annualReturnPercent <= -100 || annualReturnPercent > 100) return null

  const monthlyRate = Math.pow(1 + annualReturnPercent / 100, 1 / 12) - 1
  let balance = startingBalance
  let reachedAt: number | null = balance >= TARGET_AMOUNT ? 0 : null
  const series: Point[] = [{ year: 0, balance }]
  let valueAt40Years = startingBalance
  for (let month = 1; month <= MAX_YEARS * 12; month++) {
    balance = balance * (1 + monthlyRate) + monthlyInvestment
    if (reachedAt === null && balance >= TARGET_AMOUNT) reachedAt = month
    if (month % 12 === 0) series.push({ year: month / 12, balance })
    if (month === 40 * 12) valueAt40Years = balance
  }
  return {
    reached: reachedAt !== null,
    monthsToTarget: reachedAt,
    yearsToTarget: reachedAt !== null ? reachedAt / 12 : null,
    valueAt40Years,
    series,
  }
}

export function formatTargetTime(months: number | null): string {
  if (months === null) return 'Not within 80 years'
  if (months === 0) return 'Already reached'
  const years = Math.floor(months / 12)
  const remainder = months % 12
  if (!years) return `${remainder} mo`
  return remainder ? `${years} yr ${remainder} mo` : `${years} yr`
}

export function money(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}
