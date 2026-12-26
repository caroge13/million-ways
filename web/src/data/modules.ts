// Presentation metadata, deliberately separate from calculations and model inputs.
// Later geometry replacement will not require changes to the ML API or simulator.

export type ModuleId =
  | 'income' | 'savings' | 'investing' | 'debt'
  | 'stability' | 'habits' | 'horizon'

export type BlueprintModule = {
  id: ModuleId
  name: string
  shortName: string
  label: string
  color: string
  symbol: string
  description: string
  prompt: string
  // Coordinates in our CSS 3D sculpture (pixels / degrees)
  position: { x: number; y: number; z: number; twist: number }
}

export const MODULES: BlueprintModule[] = [
  {
    id: 'income', name: 'Income Engine', shortName: 'Income', label: 'Earning & cash flow',
    color: '#63ded2', symbol: '↗',
    description: 'Income is one of the four variables used by the synthetic classifier. It describes current circumstances, not a score of effort or potential.',
    prompt: 'In What-if, adjust annual income to see how the synthetic pattern score responds. Other projections do not change automatically.',
    position: { x: -112, y: -102, z: 64, twist: -18 },
  },
  {
    id: 'savings', name: 'Savings Core', shortName: 'Savings', label: 'Reserve & security',
    color: '#f3bd73', symbol: '◎',
    description: 'Savings rate is included in the synthetic classifier. For the investment timeline, contributions—not savings-rate percentages—drive the arithmetic.',
    prompt: 'Try changing your savings rate and observe the synthetic pattern score. Investment projections change only when contributions or assumptions change.',
    position: { x: 20, y: -115, z: 23, twist: 11 },
  },
  {
    id: 'investing', name: 'Investment Growth', shortName: 'Investing', label: 'Growth & compounding',
    color: '#b6a0ff', symbol: '✦',
    description: 'Monthly investing amount contributes to the experimental classifier and the transparent investment-balance projection. Assumed growth is hypothetical.',
    prompt: 'Change your monthly investment or assumed annual return to compare projected $1M invested timelines.',
    position: { x: 137, y: -40, z: 13, twist: 17 },
  },
  {
    id: 'debt', name: 'Debt Load', shortName: 'Debt', label: 'Obligations & leverage',
    color: '#ff9b95', symbol: '−',
    description: 'Different kinds of debt have different implications. This context module is not part of our current four-input classifier or investment calculation.',
    prompt: 'Review your debt answers here; a debt-specific simulator is out of scope for this version.',
    position: { x: -150, y: 17, z: -2, twist: 6 },
  },
  {
    id: 'stability', name: 'Stability Base', shortName: 'Stability', label: 'Buffers & resilience',
    color: '#82c4ff', symbol: '◇',
    description: 'An emergency fund represents resilience during unexpected expenses. This is contextual information, not an additional hidden predictor.',
    prompt: 'Review how many months of expenses you could cover; our model does not assign a made-up stability score.',
    position: { x: -5, y: -2, z: 118, twist: -6 },
  },
  {
    id: 'habits', name: 'Habit System', shortName: 'Habits', label: 'Patterns & consistency',
    color: '#a5e9a4', symbol: '⌁',
    description: 'Financial routines may help people follow plans; here they are descriptive, not a proven cause of future wealth.',
    prompt: 'Consider whether your budget-review routine supports your goals; this module does not change the ML result.',
    position: { x: 116, y: 100, z: 38, twist: 12 },
  },
  {
    id: 'horizon', name: 'Time Horizon', shortName: 'Time', label: 'Goals & future options',
    color: '#d9a9ee', symbol: '◌',
    description: 'The projection tracks an invested balance over time. It is not a net-worth forecast; you choose what financial goals mean to you.',
    prompt: 'Try a different hypothetical annual return and explore its effect on the investment milestone timeline.',
    position: { x: -57, y: 120, z: 0, twist: -15 },
  },
]
