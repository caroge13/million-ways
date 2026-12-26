// Node 22+ can load this pure TypeScript logic with --experimental-strip-types.
// Run from repository root: node --experimental-strip-types --test tests/projection.test.mjs
import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateProjection, formatTargetTime } from '../web/src/data/projection.ts'

test('already at the goal', () => {
  const result = calculateProjection({startingBalance: 1_000_000, monthlyInvestment: 0, annualReturnPercent: 0})
  assert.equal(result?.monthsToTarget, 0)
  assert.equal(formatTargetTime(result?.monthsToTarget ?? null), 'Already reached')
})

test('0% growth with 2k monthly takes exactly 500 months', () => {
  const result = calculateProjection({startingBalance: 0, monthlyInvestment: 2000, annualReturnPercent: 0})
  assert.equal(result?.monthsToTarget, 500)
  assert.equal(result?.valueAt40Years, 960000)
})

test('no investment or growth does not reach goal within 80y', () => {
  const result = calculateProjection({startingBalance: 0, monthlyInvestment: 0, annualReturnPercent: 0})
  assert.equal(result?.monthsToTarget, null)
})

test('skipped starting balance remains unknown, never silently zero', () => {
  const result = calculateProjection({startingBalance: null, monthlyInvestment: 300, annualReturnPercent: 5})
  assert.equal(result, null)
})

test('higher growth shortens the modeled path for fixed contributions', () => {
  const low = calculateProjection({startingBalance: 5000, monthlyInvestment: 1200, annualReturnPercent: 0})
  const high = calculateProjection({startingBalance: 5000, monthlyInvestment: 1200, annualReturnPercent: 6})
  assert.ok(high?.monthsToTarget !== null && low?.monthsToTarget !== null)
  assert.ok(high.monthsToTarget < low.monthsToTarget)
})
