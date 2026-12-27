/**
 * M7 deterministic net-worth scenario (not a trained model or forecast).
 * Net worth = investments + cash + home + other assets - mortgage - other debts.
 * Do not enter retirement accounts twice: include them in invested balance only.
 * Monthly additions to investments and cash, and principal reductions, are
 * modeled separately (do not enter the same contribution twice). They are
 * assumed to be funded from income outside the starting balances and feasible
 * within the user's own budget. Property appreciation is a fixed assumption.
 * No transaction costs, tax, fees, purchases, loan interest, or inflation.
 */
import type { ProjectionResult, Scenario } from './projection'

export type WealthSnapshot = {
  cash: number
  homeValue: number
  mortgage: number
  otherAssets: number
  otherDebts: number
}

export type WealthAssumptions = {
  monthlyCashSaving: number
  monthlyMortgagePrincipal: number
  monthlyOtherDebtPrincipal: number
  homeAnnualGrowthPercent: number
}

export const DEFAULT_WEALTH_ASSUMPTIONS: WealthAssumptions = {
  monthlyCashSaving: 0,
  monthlyMortgagePrincipal: 0,
  monthlyOtherDebtPrincipal: 0,
  homeAnnualGrowthPercent: 0,
}

export const WEALTH_KEYS = ['cash','homeValue','mortgage','otherAssets','otherDebts'] as const
export type WealthKey = typeof WEALTH_KEYS[number]
export type WealthDraft = Record<WealthKey, string>
export const EMPTY_WEALTH_DRAFT: WealthDraft = { cash: '', homeValue: '', mortgage: '', otherAssets: '', otherDebts: '' }

export function parseWealthDraft(draft: WealthDraft): WealthSnapshot | null {
  const numbers = WEALTH_KEYS.map(key => {
    if (draft[key].trim() === '') return 0
    const number = Number(draft[key].replaceAll(',', ''))
    return number
  })
  if (numbers.some(value => !Number.isFinite(value) || value < 0 || value > 1_000_000_000)) return null
  return Object.fromEntries(WEALTH_KEYS.map((key, index) => [key, numbers[index]])) as WealthSnapshot
}

export function currentNetWorth(investedBalance: number, w: WealthSnapshot): number {
  return investedBalance + w.cash + w.homeValue + w.otherAssets - w.mortgage - w.otherDebts
}

export type NetWorthBreakdown = {
  invested: number
  cash: number
  housing: number
  otherAssets: number
  mortgage: number
  otherDebts: number
  netWorth: number
}

export type NetWorthProjection = ProjectionResult & {
  startingNetWorth: number
  breakdownAt40: NetWorthBreakdown
}

const TARGET = 1_000_000
const MAX_MONTHS = 80 * 12

export function calculateNetWorthProjection(
  scenario: Pick<Scenario, 'startingBalance' | 'monthlyInvestment' | 'annualReturnPercent'>,
  wealth: WealthSnapshot,
  assumptions: WealthAssumptions = DEFAULT_WEALTH_ASSUMPTIONS,
): NetWorthProjection | null {
  const { startingBalance, monthlyInvestment, annualReturnPercent } = scenario
  const all = [startingBalance, monthlyInvestment, annualReturnPercent, ...WEALTH_KEYS.map(key => wealth[key]),
    assumptions.monthlyCashSaving, assumptions.monthlyMortgagePrincipal, assumptions.monthlyOtherDebtPrincipal, assumptions.homeAnnualGrowthPercent]
  if (all.some(value => value === null || !Number.isFinite(value))) return null
  if (startingBalance === null || startingBalance < 0 || monthlyInvestment < 0 ||
    annualReturnPercent <= -100 || annualReturnPercent > 100 ||
    WEALTH_KEYS.some(key => wealth[key] < 0) ||
    assumptions.monthlyCashSaving < 0 || assumptions.monthlyMortgagePrincipal < 0 ||
    assumptions.monthlyOtherDebtPrincipal < 0 ||
    assumptions.homeAnnualGrowthPercent < -20 || assumptions.homeAnnualGrowthPercent > 20) return null

  const investmentMonthly = (1 + annualReturnPercent / 100) ** (1 / 12) - 1
  const propertyMonthly = (1 + assumptions.homeAnnualGrowthPercent / 100) ** (1 / 12) - 1
  let investments = startingBalance
  let cash = wealth.cash
  let home = wealth.homeValue
  let mortgage = wealth.mortgage
  let otherDebts = wealth.otherDebts

  const breakdown = (): NetWorthBreakdown => ({
    invested: investments, cash, housing: home, otherAssets: wealth.otherAssets,
    mortgage, otherDebts,
    netWorth: investments + cash + home + wealth.otherAssets - mortgage - otherDebts,
  })
  const initial = breakdown()
  const series: { year: number; balance: number }[] = [{ year: 0, balance: initial.netWorth }]
  let reachedAt: number | null = initial.netWorth >= TARGET ? 0 : null
  let at40 = initial
  for (let month = 1; month <= MAX_MONTHS; month++) {
    investments = investments * (1 + investmentMonthly) + monthlyInvestment
    cash += assumptions.monthlyCashSaving
    home *= 1 + propertyMonthly
    mortgage = Math.max(0, mortgage - assumptions.monthlyMortgagePrincipal)
    otherDebts = Math.max(0, otherDebts - assumptions.monthlyOtherDebtPrincipal)
    const state = breakdown()
    if (reachedAt === null && state.netWorth >= TARGET) reachedAt = month
    if (month % 12 === 0) series.push({ year: month / 12, balance: state.netWorth })
    if (month === 40 * 12) at40 = state
  }
  return {
    reached: reachedAt !== null,
    monthsToTarget: reachedAt,
    yearsToTarget: reachedAt !== null ? reachedAt / 12 : null,
    valueAt40Years: at40.netWorth,
    series,
    startingNetWorth: initial.netWorth,
    breakdownAt40: at40,
  }
}
