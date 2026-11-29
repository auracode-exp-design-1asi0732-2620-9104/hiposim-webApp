import { changeFromApi, type ApiParameterChange } from './parameter-history.mapper'
import type { ParameterChange, ParameterKey } from './parameter-history.types'

// Sample data for VITE_USE_MOCK=true, in the same shape the API sends. The starting values are the ones of the
// AddAdminParameters migration (8.85% and the three bonus ranges).
const delay = () => new Promise((resolve) => setTimeout(resolve, 250))

const admin = { id: '8dc291a5-e3c0-4ddd-b065-34c5bc9cfdb8', fullName: 'HipoSim Admin', email: 'admin.demo@hiposim.test' }

const history: ApiParameterChange[] = [
  {
    id: 'c3',
    parameterKey: 'goodPayerBonusRanges',
    previousValue: [
      { minPrice: 0, maxPrice: 200000, bonus: 26400 },
      { minPrice: 200000, maxPrice: 300000, bonus: 18200 },
      { minPrice: 300000, maxPrice: 400000, bonus: 10000 },
    ],
    newValue: [
      { minPrice: 0, maxPrice: 200000, bonus: 27000 },
      { minPrice: 200000, maxPrice: 300000, bonus: 18200 },
      { minPrice: 300000, maxPrice: 400000, bonus: 10000 },
    ],
    changedBy: admin,
    changedAt: '2026-11-28T15:10:00+00:00',
    supportingDocument: 'https://www.mivivienda.com.pe',
  },
  {
    id: 'c2',
    parameterKey: 'annualEffectiveRate',
    previousValue: 0.0885,
    newValue: 0.09,
    changedBy: admin,
    changedAt: '2026-11-28T14:05:00+00:00',
    supportingDocument: 'RM N° 001-2026-VIVIENDA',
  },
  {
    id: 'c1',
    parameterKey: 'annualEffectiveRate',
    previousValue: null,
    newValue: 0.0885,
    changedBy: admin,
    changedAt: '2026-11-27T10:00:00+00:00',
    supportingDocument: 'Acta del equipo HipoSim, 27/11/2026',
  },
]

export const parameterHistoryMock = {
  async list(parameterKey?: ParameterKey): Promise<ParameterChange[]> {
    await delay()
    return history.filter((c) => !parameterKey || c.parameterKey === parameterKey).map(changeFromApi)
  },
}
