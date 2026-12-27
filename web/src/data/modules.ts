// Presentation metadata, deliberately separate from calculations and model inputs.
// The seven pieces use one neutral material and one cyan selection accent.
// Geometry belongs in soma.ts, not here; financial logic stays independent.

export type ModuleId =
  | 'income' | 'savings' | 'investing' | 'debt'
  | 'stability' | 'habits' | 'horizon'

export type BlueprintModule = {
  id: ModuleId
  name: string
  shortName: string
  label: string
  description: string
  prompt: string
}

export const MODULES: BlueprintModule[] = [
  {
    id: 'income', name: 'Income Engine', shortName: 'Income', label: 'Earning & cash flow',
    description: 'Income is money coming in. Your investment path depends on how much of it you choose to invest.',
    prompt: 'In What-if, adjust annual income to see how the synthetic pattern score responds. Other projections do not change automatically.',
  },
  {
    id: 'savings', name: 'Savings Core', shortName: 'Savings', label: 'Reserve & security',
    description: 'Savings give you breathing room. The path on your chart changes when you invest more, not just when you save more.',
    prompt: 'Try changing your savings rate and observe the synthetic pattern score. Investment projections change only when contributions or assumptions change.',
  },
  {
    id: 'investing', name: 'Investment Growth', shortName: 'Investing', label: 'Growth & compounding',
    description: 'This is the money you put to work. Your monthly contribution directly shapes the path on your chart.',
    prompt: 'Change your monthly investment or assumed annual return to compare projected $1M invested timelines.',
  },
  {
    id: 'debt', name: 'Debt Load', shortName: 'Debt', label: 'Obligations & leverage',
    description: 'Debt is money you still owe. It matters for your overall net worth, which we’ll explore in a future version.',
    prompt: 'Review your debt answers here; a debt-specific simulator is out of scope for this version.',
  },
  {
    id: 'stability', name: 'Stability Base', shortName: 'Stability', label: 'Buffers & resilience',
    description: 'An emergency fund can help cover surprises without needing to sell your investments.',
    prompt: 'Review how many months of expenses you could cover; our model does not assign a made-up stability score.',
  },
  {
    id: 'habits', name: 'Habit System', shortName: 'Habits', label: 'Patterns & consistency',
    description: 'Small routines—checking spending, saving regularly—can help you stay consistent over time.',
    prompt: 'Consider whether your budget-review routine supports your goals; this module does not change the ML result.',
  },
  {
    id: 'horizon', name: 'Time Horizon', shortName: 'Time', label: 'Goals & future options',
    description: 'Time makes compounding possible. Your chart shows what could happen with the assumptions you choose.',
    prompt: 'Try a different hypothetical annual return and explore its effect on the investment milestone timeline.',
  },
]
