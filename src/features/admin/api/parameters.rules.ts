import type { BonusRange } from './parameters.types'

/**
 * The same rules the API applies (hiposim-backEnd, ParameterRules and ParameterChangeLog), checked before sending
 * so the administrator sees the problem next to the field. The API stays the one that decides: a 400 is also shown.
 * Every function returns the i18n key of the message, or null when the value is valid.
 */
export const MIN_DOCUMENT_LENGTH = 3
export const MAX_DOCUMENT_LENGTH = 300
export const MAX_BONUS_RANGES = 10

/** The screen shows the rate as a percentage (8.85); the API takes a fraction (0.0885). */
export const percentToFraction = (percent: number) => Number((percent / 100).toFixed(6))
export const fractionToPercent = (fraction: number) => Number((fraction * 100).toFixed(4))

const isValidNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** The TEA must be greater than 0% and at most 100%. */
export function rateError(percent: number | null | undefined): string | null {
  if (!isValidNumber(percent)) return 'parameters.errors.rateRequired'
  if (percent <= 0 || percent > 100) return 'parameters.errors.rateRange'
  return null
}

export function documentError(document: string | null | undefined): string | null {
  const length = document?.trim().length ?? 0
  return length < MIN_DOCUMENT_LENGTH || length > MAX_DOCUMENT_LENGTH ? 'parameters.errors.document' : null
}

/** A range being edited: a field the administrator cleared is null. */
export interface EditableRange {
  minPrice: number | null
  maxPrice: number | null
  bonus: number | null
}

export interface RangeErrors {
  minPrice: string | null
  maxPrice: string | null
  bonus: string | null
}

export interface RangesValidation {
  /** Error of the whole table: none, too many, or two ranges that overlap. */
  table: string | null
  rows: RangeErrors[]
  valid: boolean
}

export function validateRanges(ranges: EditableRange[]): RangesValidation {
  const rows = ranges.map((range): RangeErrors => {
    const { minPrice: min, maxPrice: max, bonus } = range
    const minPrice = !isValidNumber(min) || min < 0 ? 'parameters.errors.minPrice' : null
    let maxPrice: string | null = null
    if (!isValidNumber(max) || max <= 0) maxPrice = 'parameters.errors.maxPrice'
    else if (minPrice === null && max <= (min as number)) maxPrice = 'parameters.errors.maxAboveMin'
    let bonusError: string | null = null
    if (!isValidNumber(bonus) || bonus <= 0) bonusError = 'parameters.errors.bonus'
    else if (maxPrice === null && bonus >= (max as number)) bonusError = 'parameters.errors.bonusBelowMax'
    return { minPrice, maxPrice, bonus: bonusError }
  })

  let table: string | null = null
  if (ranges.length === 0 || ranges.length > MAX_BONUS_RANGES) {
    table = 'parameters.errors.rangeCount'
  } else {
    // Two ranges may share a boundary price (it goes to the lower range) but nothing more.
    const complete = ranges
      .filter((_, index) => rows[index]!.minPrice === null && rows[index]!.maxPrice === null)
      .map((range) => ({ min: range.minPrice as number, max: range.maxPrice as number }))
      .sort((a, b) => a.min - b.min || a.max - b.max)
    if (complete.some((range, index) => index > 0 && range.min < complete[index - 1]!.max)) {
      table = 'parameters.errors.overlap'
    }
  }

  const valid = table === null && rows.every((row) => !row.minPrice && !row.maxPrice && !row.bonus)
  return { table, rows, valid }
}

/** Only for ranges that passed validation: the table as the API stores it, sorted by minimum price. */
export const toBonusRanges = (ranges: EditableRange[]): BonusRange[] =>
  ranges
    .map((range) => ({ minPrice: range.minPrice!, maxPrice: range.maxPrice!, bonus: range.bonus! }))
    .sort((a, b) => a.minPrice - b.minPrice)

/** The bonus a price gets with a table: the first range that contains it, by minimum price. Zero outside all. */
export function bonusFor(price: number, ranges: BonusRange[]): number {
  const range = [...ranges].sort((a, b) => a.minPrice - b.minPrice).find((r) => price >= r.minPrice && price <= r.maxPrice)
  return range?.bonus ?? 0
}
