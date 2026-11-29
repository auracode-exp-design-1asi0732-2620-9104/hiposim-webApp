/** Financial parameters the platform administrator can change (US09 and US10). */
export const parameterKeys = ['annualEffectiveRate', 'goodPayerBonusRanges'] as const
export type ParameterKey = (typeof parameterKeys)[number]

export interface BonusRange {
  minPrice: number
  maxPrice: number
  bonus: number
}

/** A stored value, already read for display. A shape the web does not know is shown as its JSON text. */
export type ParameterValue =
  | { kind: 'rate'; rate: number }
  | { kind: 'bonusRanges'; ranges: BonusRange[] }
  | { kind: 'raw'; text: string }

/** One entry of the parameter history (US12). */
export interface ParameterChange {
  id: string
  /** The key as the API sends it, also when the web does not know it. */
  parameterKey: string
  /** Null for the first value of a parameter. */
  previousValue: ParameterValue | null
  newValue: ParameterValue
  changedBy: { fullName: string; email: string }
  changedAtUtc: string
  supportingDocument: string
}
