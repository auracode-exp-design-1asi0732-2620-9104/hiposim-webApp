import type { BonusRange } from './parameter-history.types'

export type { BonusRange }

/**
 * Financial parameters in force, as GET /api/parameters and the PUT routes of hiposim-backEnd return them
 * (src/HipoSim.Api/Parameters/AdminParameterStore.cs, ParametersResponse). Rates are fractions: 0.0885 is 8.85%.
 */
export interface FinancialParameters {
  annualEffectiveRate: number
  goodPayerBonusRanges: BonusRange[]
  /** When each value started to apply (US09). Null while the reference value of the migration is used. */
  effectiveFrom: {
    annualEffectiveRate: string | null
    goodPayerBonusRanges: string | null
  }
}

/** Values to try in POST /api/admin/parameters/preview (US11). A value that is not sent keeps the one in force. */
export interface ParameterPreviewRequest {
  annualEffectiveRate?: number
  goodPayerBonusRanges?: BonusRange[]
}

/** The fixed example every preview calculates. */
export interface StandardSimulation {
  propertyPrice: number
  downPayment: number
  termInMonths: number
  applyGoodPayerBonus: boolean
}

/** The standard simulation with one set of parameters. Null amounts mean there is nothing to finance. */
export interface PreviewResult {
  annualEffectiveRate: number
  goodPayerBonus: number
  financedAmount: number | null
  monthlyInstallment: number | null
}

export interface ParameterPreview {
  standardSimulation: StandardSimulation
  current: PreviewResult
  proposed: PreviewResult
}
