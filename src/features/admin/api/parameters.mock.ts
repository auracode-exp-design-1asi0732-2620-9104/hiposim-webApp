import { ApiError } from '@/shared/api/http'
import { bonusFor, documentError, fractionToPercent, rateError, validateRanges } from './parameters.rules'
import type {
  BonusRange,
  FinancialParameters,
  ParameterPreview,
  ParameterPreviewRequest,
  PreviewResult,
  StandardSimulation,
} from './parameters.types'

// Sample data for VITE_USE_MOCK=true. The starting values are the ones of the AddAdminParameters migration
// (8.85% and the three bonus ranges); changes live in memory until the page is reloaded.
const delay = () => new Promise((resolve) => setTimeout(resolve, 250))

const initial = (): FinancialParameters => ({
  annualEffectiveRate: 0.0885,
  goodPayerBonusRanges: [
    { minPrice: 0, maxPrice: 200000, bonus: 26400 },
    { minPrice: 200000, maxPrice: 300000, bonus: 18200 },
    { minPrice: 300000, maxPrice: 400000, bonus: 10000 },
  ],
  effectiveFrom: { annualEffectiveRate: null, goodPayerBonusRanges: null },
})

let state = initial()

const copy = (value: FinancialParameters): FinancialParameters => structuredClone(value)

/** The same example the API calculates (StandardSimulation.Reference). */
const standard: StandardSimulation = { propertyPrice: 280000, downPayment: 42000, termInMonths: 240, applyGoodPayerBonus: true }

/** French method installment, capital and interest only, as POST /api/simulations without insurance. */
function previewWith(rate: number, ranges: BonusRange[]): PreviewResult {
  const bonus = bonusFor(standard.propertyPrice, ranges)
  const financed = standard.propertyPrice - standard.downPayment - bonus
  if (financed <= 0) return { annualEffectiveRate: rate, goodPayerBonus: bonus, financedAmount: null, monthlyInstallment: null }
  const monthly = Math.pow(1 + rate, 1 / 12) - 1
  const installment = (financed * monthly) / (1 - Math.pow(1 + monthly, -standard.termInMonths))
  return {
    annualEffectiveRate: rate,
    goodPayerBonus: bonus,
    financedAmount: financed,
    monthlyInstallment: Math.round(installment * 100) / 100,
  }
}

function invalid(): never {
  throw new ApiError(400, 'One or more validation errors occurred.')
}

export const parametersMock = {
  async get(): Promise<FinancialParameters> {
    await delay()
    return copy(state)
  },

  async updateRate(rate: number, document: string): Promise<FinancialParameters> {
    await delay()
    if (rateError(fractionToPercent(rate)) || documentError(document)) invalid()
    state = { ...state, annualEffectiveRate: rate, effectiveFrom: { ...state.effectiveFrom, annualEffectiveRate: new Date().toISOString() } }
    return copy(state)
  },

  async updateBonusRanges(ranges: BonusRange[], document: string): Promise<FinancialParameters> {
    await delay()
    if (!validateRanges(ranges).valid || documentError(document)) invalid()
    state = {
      ...state,
      goodPayerBonusRanges: [...ranges].sort((a, b) => a.minPrice - b.minPrice),
      effectiveFrom: { ...state.effectiveFrom, goodPayerBonusRanges: new Date().toISOString() },
    }
    return copy(state)
  },

  async preview(request: ParameterPreviewRequest): Promise<ParameterPreview> {
    await delay()
    if (request.annualEffectiveRate === undefined && request.goodPayerBonusRanges === undefined) invalid()
    return {
      standardSimulation: standard,
      current: previewWith(state.annualEffectiveRate, state.goodPayerBonusRanges),
      proposed: previewWith(
        request.annualEffectiveRate ?? state.annualEffectiveRate,
        request.goodPayerBonusRanges ?? state.goodPayerBonusRanges,
      ),
    }
  },

  /** Tests start from the values of the migration. */
  reset() {
    state = initial()
  },
}
