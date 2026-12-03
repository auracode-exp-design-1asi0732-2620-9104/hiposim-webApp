import type { BonusRange, ParameterChange, ParameterValue } from './parameter-history.types'

/**
 * Shape returned by GET /api/admin/parameters/history of hiposim-backEnd
 * (src/HipoSim.Api/Admin/ParameterChangeLog.cs, branch develop). This file is the only place that knows it.
 */
export interface ApiParameterChange {
  id: string
  parameterKey: string
  previousValue: unknown
  newValue: unknown
  changedBy: { id: string; fullName: string; email: string }
  changedAt: string
  supportingDocument: string
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function isBonusRange(value: unknown): value is BonusRange {
  if (typeof value !== 'object' || value === null) return false
  const range = value as Record<string, unknown>
  return isNumber(range.minPrice) && isNumber(range.maxPrice) && isNumber(range.bonus)
}

/** Reads a stored value by its parameter. A value with another shape is kept as text, never dropped. */
export function valueFromApi(parameterKey: string, value: unknown): ParameterValue {
  if (parameterKey === 'annualEffectiveRate' && isNumber(value)) return { kind: 'rate', rate: value }
  if (parameterKey === 'goodPayerBonusRanges' && Array.isArray(value) && value.every(isBonusRange)) {
    return {
      kind: 'bonusRanges',
      ranges: value.map(({ minPrice, maxPrice, bonus }) => ({ minPrice, maxPrice, bonus })),
    }
  }
  return { kind: 'raw', text: JSON.stringify(value) }
}

export function changeFromApi(dto: ApiParameterChange): ParameterChange {
  return {
    id: dto.id,
    parameterKey: dto.parameterKey,
    previousValue:
      dto.previousValue === null || dto.previousValue === undefined
        ? null
        : valueFromApi(dto.parameterKey, dto.previousValue),
    newValue: valueFromApi(dto.parameterKey, dto.newValue),
    changedBy: { fullName: dto.changedBy.fullName, email: dto.changedBy.email },
    changedAtUtc: dto.changedAt,
    supportingDocument: dto.supportingDocument,
  }
}
