import { describe, expect, it } from 'vitest'
import {
  bonusFor,
  documentError,
  fractionToPercent,
  percentToFraction,
  rateError,
  toBonusRanges,
  validateRanges,
  type EditableRange,
} from './parameters.rules'

const reference: EditableRange[] = [
  { minPrice: 0, maxPrice: 200000, bonus: 26400 },
  { minPrice: 200000, maxPrice: 300000, bonus: 18200 },
  { minPrice: 300000, maxPrice: 400000, bonus: 10000 },
]

describe('parameter rules (same as the API)', () => {
  it('converts the percentage of the screen to the fraction of the API and back', () => {
    expect(percentToFraction(8.85)).toBe(0.0885)
    expect(percentToFraction(9.1234)).toBe(0.091234)
    expect(fractionToPercent(0.0885)).toBe(8.85)
  })

  it.each([
    [null, 'parameters.errors.rateRequired'],
    [0, 'parameters.errors.rateRange'],
    [-1, 'parameters.errors.rateRange'],
    [100.01, 'parameters.errors.rateRange'],
    [0.01, null],
    [100, null],
  ])('checks a rate of %s %%', (percent, expected) => {
    expect(rateError(percent)).toBe(expected)
  })

  it('asks for a supporting document of 3 to 300 characters', () => {
    expect(documentError('')).not.toBeNull()
    expect(documentError('  ab  ')).not.toBeNull()
    expect(documentError('RM 001')).toBeNull()
    expect(documentError('x'.repeat(301))).not.toBeNull()
  })

  it('accepts the reference table, whose ranges share boundary prices', () => {
    expect(validateRanges(reference).valid).toBe(true)
  })

  it('rejects ranges that overlap', () => {
    const result = validateRanges([
      { minPrice: 0, maxPrice: 250000, bonus: 20000 },
      { minPrice: 200000, maxPrice: 300000, bonus: 18000 },
    ])
    expect(result.valid).toBe(false)
    expect(result.table).toBe('parameters.errors.overlap')
  })

  it('marks each wrong field of a range', () => {
    const { rows, valid } = validateRanges([{ minPrice: 300000, maxPrice: 200000, bonus: null }])
    expect(valid).toBe(false)
    expect(rows[0]).toEqual({
      minPrice: null,
      maxPrice: 'parameters.errors.maxAboveMin',
      bonus: 'parameters.errors.bonus',
    })
  })

  it('rejects a bonus that is not lower than the maximum price', () => {
    const { rows } = validateRanges([{ minPrice: 0, maxPrice: 1000, bonus: 1000 }])
    expect(rows[0]!.bonus).toBe('parameters.errors.bonusBelowMax')
  })

  it('needs from 1 to 10 ranges', () => {
    expect(validateRanges([]).table).toBe('parameters.errors.rangeCount')
    const eleven = Array.from({ length: 11 }, (_, i) => ({ minPrice: i * 10, maxPrice: i * 10 + 10, bonus: 1 }))
    expect(validateRanges(eleven).table).toBe('parameters.errors.rangeCount')
  })

  it('sends the table sorted by minimum price', () => {
    expect(toBonusRanges([reference[2]!, reference[0]!]).map((r) => r.minPrice)).toEqual([0, 300000])
  })

  it('gives a boundary price the bonus of the lower range, and nothing outside every range', () => {
    const ranges = toBonusRanges(reference)
    expect(bonusFor(200000, ranges)).toBe(26400)
    expect(bonusFor(280000, ranges)).toBe(18200)
    expect(bonusFor(450000, ranges)).toBe(0)
  })
})
