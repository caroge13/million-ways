/** Client-only request/response contract for the Python FastAPI server. */
export type ModelInputs = {
  age: number
  total_annual_income: number
  savings_rate: number
  monthly_investment_amount: number
}
export type ModelResponse = {
  baseline_score: number
  scenario_score: number
  delta_percentage_points: number
  baseline_notices: string[]
  scenario_notices: string[]
  model: {
    name: string
    label: string
    validation: { accuracy: number; roc_auc: number; brier: number }
    global_importance: { feature: string; brier_increase: number }[]
  }
  disclaimer: string
}

export async function requestPatternAnalysis(baseline: ModelInputs, scenario: ModelInputs, signal?: AbortSignal): Promise<ModelResponse> {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ baseline, scenario }),
    signal,
  })
  if (!response.ok) {
    let detail = `HTTP ${response.status}`
    try {
      const error = await response.json() as { detail?: string }
      if (typeof error.detail === 'string') detail = error.detail
    } catch { /* Proxy server might be offline and return a plain error. */ }
    throw new Error(detail)
  }
  return response.json() as Promise<ModelResponse>
}
