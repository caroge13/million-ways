/** All model training monetary amounts are USD; questionnaire monetary amounts
 * are in the currently selected currency. BoC reference rate is CAD per USD.
 */
export type Currency = 'USD' | 'CAD'
export type ExchangeRate = { usd_to_cad: number; date: string; source: string }
export const moneyQuestionIds = [
  'total_annual_income', 'monthly_investment_amount',
  'starting_invested_balance', 'high_interest_debt',
] as const
export const currencySymbol = (currency: Currency) => currency === 'CAD' ? 'C$' : 'US$'
export const formatMoney = (value: number, currency: Currency) =>
  `${currencySymbol(currency)}${new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 }).format(value)}`
/** USD → CAD multiply; CAD → USD divide. Neutral for equal currencies. */
export function convertAmount(value: number, from: Currency, to: Currency, usdToCad: number): number {
  if (from === to) return value
  if (!(usdToCad > 0) || !Number.isFinite(usdToCad)) throw Error('A valid exchange rate is required to convert currencies.')
  return from === 'USD' ? value * usdToCad : value / usdToCad
}
export const toUsd = (amount: number, currency: Currency, usdToCad: number) =>
  convertAmount(amount, currency, 'USD', usdToCad)
/** Keep up to two decimal places on currency conversions. */
export const convertedEntry = (raw: string | undefined, from: Currency, to: Currency, rate: number) => {
  if (!raw || raw === '__skipped__') return raw
  const n = Number(raw)
  return Number.isFinite(n) ? String(Math.round(convertAmount(n, from, to, rate) * 100) / 100) : raw
}

export async function requestExchangeRate(signal?: AbortSignal): Promise<ExchangeRate> {
  const response = await fetch('/api/fx', { signal })
  if (!response.ok) throw Error('The Bank of Canada rate is temporarily unavailable.')
  const payload = await response.json() as ExchangeRate
  if (!Number.isFinite(payload.usd_to_cad) || payload.usd_to_cad <= 0 || !payload.date) throw Error('The exchange rate response was invalid.')
  return payload
}
