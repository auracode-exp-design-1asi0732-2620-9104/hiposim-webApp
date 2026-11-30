import { http } from '@/shared/api/http'
import { useMockApi } from '@/shared/api/config'
import { parameterHistoryMock } from './parameter-history.mock'
import { changeFromApi, type ApiParameterChange } from './parameter-history.mapper'
import type { ParameterChange, ParameterKey } from './parameter-history.types'

/**
 * Administrator endpoint of hiposim-backEnd (US12, branch develop):
 *  GET /api/admin/parameters/history?parameterKey=&limit=   newest change first; 401 without a token,
 *                                                           403 for buyers and advisors
 */
export const parameterHistoryApi = {
  async list(parameterKey?: ParameterKey): Promise<ParameterChange[]> {
    if (useMockApi) return parameterHistoryMock.list(parameterKey)
    const { data } = await http.get<ApiParameterChange[]>('/api/admin/parameters/history', {
      params: parameterKey ? { parameterKey } : undefined,
    })
    return data.map(changeFromApi)
  },
}
