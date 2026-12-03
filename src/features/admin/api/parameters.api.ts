import { http } from '@/shared/api/http'
import { useMockApi } from '@/shared/api/config'
import { parametersMock } from './parameters.mock'
import type { BonusRange, FinancialParameters, ParameterPreview, ParameterPreviewRequest } from './parameters.types'

/**
 * Parameter endpoints of hiposim-backEnd (develop):
 *  GET  /api/parameters                                  public, values in force
 *  PUT  /api/admin/parameters/annualEffectiveRate        US09, needs a supporting document
 *  PUT  /api/admin/parameters/goodPayerBonusRanges       US10, replaces the whole table, needs a supporting document
 *  POST /api/admin/parameters/preview                    US11, saves nothing
 * The admin routes answer 400 with problem details, 401 without a token and 403 for buyers and advisors.
 */
export const parametersApi = {
  async get(): Promise<FinancialParameters> {
    if (useMockApi) return parametersMock.get()
    const { data } = await http.get<FinancialParameters>('/api/parameters')
    return data
  },

  async updateRate(annualEffectiveRate: number, supportingDocument: string): Promise<FinancialParameters> {
    if (useMockApi) return parametersMock.updateRate(annualEffectiveRate, supportingDocument)
    const { data } = await http.put<FinancialParameters>('/api/admin/parameters/annualEffectiveRate', {
      annualEffectiveRate,
      supportingDocument,
    })
    return data
  },

  async updateBonusRanges(goodPayerBonusRanges: BonusRange[], supportingDocument: string): Promise<FinancialParameters> {
    if (useMockApi) return parametersMock.updateBonusRanges(goodPayerBonusRanges, supportingDocument)
    const { data } = await http.put<FinancialParameters>('/api/admin/parameters/goodPayerBonusRanges', {
      goodPayerBonusRanges,
      supportingDocument,
    })
    return data
  },

  async preview(request: ParameterPreviewRequest): Promise<ParameterPreview> {
    if (useMockApi) return parametersMock.preview(request)
    const { data } = await http.post<ParameterPreview>('/api/admin/parameters/preview', request)
    return data
  },
}
